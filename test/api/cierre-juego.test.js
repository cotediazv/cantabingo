// Cierre automático por hora con un juego en curso (Code 0, 22 dic, opción 1): a la hora de cierre (Frida domingo 16:15,
// Tobalaba viernes 22:30), si hay un juego en curso la sala espera a que termine esa ronda y se entregue el premio, con tope
// (Frida 17:00, Tobalaba 22:45). Sin juego en curso se cierra a la hora exacta (eso ya lo prueban horarios.test.js y
// cartelera-oficial.test.js). autoSala corre a los 5 s de arrancar y después cada 30 s.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); });
const abiertas = async (srv) => (await srv.ok('GET', '/api/current')).sessions.length;
const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(500); } };
// Sala de Frida con Ana conectada y un bingo empezado (números de su primera fila, sin completarla)
const conBingo = async (fecha, cuantos) => {
  const srv = await startServer({ env: { KRB_FECHA: fecha } }); srvs.push(srv);
  const { sid } = await srv.openRoom({ theme: 'frida', count: 30 });
  const ana = await srv.join(sid, 'ana', 'pérez');
  const live = srv.sse(`/api/sessions/${sid}/events?token=${ana.token}`);
  await live.next();
  const fila = ana.cards[0].cells.slice(0, 5);
  for (const v of fila.slice(0, cuantos)) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  return { srv, sid, fila, live };
};

// Un servidor nuevo con los datos con que quedó el anterior, a otra hora (como si el reloj hubiera avanzado)
const despues = async (srv, fecha) => { const data = await srv.stop(); srvs.splice(srvs.indexOf(srv), 1); const s2 = await startServer({ env: { KRB_FECHA: fecha }, data }); srvs.push(s2); return s2; };

test('Frida, domingo 16:15 con un bingo en juego: sigue abierta; ganador confirmado a las 16:16 → abierta a las 16:17, se cierra a las 16:19', async () => {
  const { srv, sid, fila, live } = await conBingo('2026-12-27T16:15:50-03:00', 3);
  await sleep(7000); // ya pasó la revisión de las 16:15:55
  assert.equal(await abiertas(srv), 1, 'a las 16:15 con el bingo en juego, la sala sigue abierta');
  // Termina la ronda: sale el resto de la fila, gana Ana y se confirma (a las 16:16)
  for (const v of fila.slice(3)) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  await live.next((m) => m.celebrate);
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  await live.close();
  await sleep(6000); // queda anotado el fin de la ronda
  let s2 = await despues(srv, '2026-12-27T16:17:00-03:00');
  await sleep(7000); // revisión de las 16:17:05
  assert.equal(await abiertas(s2), 1, 'a las 16:17 sigue abierta: margen de 3 minutos para entregar el premio');
  s2 = await despues(s2, '2026-12-27T16:19:10-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 16:19, pasados los 3 minutos, se cierra');
});

test('Frida, domingo 16:15 con El Rosko empatado y sin desempatar: sigue abierta; ya desempatado, se cierra', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-27T16:14:40-03:00' } }); srvs.push(srv);
  await srv.openRoom({ theme: 'frida', count: 30 });
  const act = (id, action) => srv.admin.post(`/api/wheels/${id}/act`, { action });
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  for (let i = 0; i < 10; i++) { // los dos fallan todo: empate
    if ((await srv.admin.get(`/api/wheels/${id}`)).rankDue) await act(id, 'rank');
    await act(id, 'start'); await act(id, 'miss');
  }
  const w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.finished, true); assert.ok(w.tie && !w.winner, 'terminó en empate, sin ganador');
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'a las 16:15 con el empate sin resolver, la sala sigue abierta');
  await srv.admin.post(`/api/wheels/${id}/tiebreak`);
  await sleep(13000); // la tómbola termina, queda el ganador y se anota el fin de la ronda
  assert.ok((await srv.admin.get(`/api/wheels/${id}`)).winner, 'desempatado');
  const s2 = await despues(srv, '2026-12-27T16:19:30-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'ya desempatado (y pasado el margen del premio), se cierra');
});

test('Frida, domingo: si la ronda no termina, la sala se cierra igual a las 17:00 (tope)', async () => {
  const { srv, live } = await conBingo('2026-12-27T16:59:52-03:00', 2);
  await sleep(7000); // revisión de las 16:59:57: bingo en juego, antes del tope
  assert.equal(await abiertas(srv), 1, 'antes de las 17:00 sigue abierta');
  await live.close();
  assert.equal(await until(async () => (await abiertas(srv)) === 0, 40000), true, 'a las 17:00 se cierra aunque el bingo siga');
});

// Operación (consejo, ronda 8): a la hora de cierre se anota qué ronda estaba en curso y solo esa retiene la sala. En la
// prueba del consejo (simulada, Frida domingo; no pasó en el local), con el ganador a las 16:16 y «Iniciar la ronda 2» a las
// 16:16:10, la sala seguía abierta a las 16:45
test('Frida, domingo: «Iniciar la ronda 2» dentro del margen no retiene la sala; se cierra pasados los 3 minutos, no a las 17:00', async () => {
  const { srv, sid, fila, live } = await conBingo('2026-12-27T16:15:50-03:00', 3);
  await sleep(7000); // revisión de las 16:15:55: se anota la ronda 1 en curso
  assert.equal(await abiertas(srv), 1, 'a las 16:15 con la ronda 1 en juego, sigue abierta');
  for (const v of fila.slice(3)) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  await live.next((m) => m.celebrate);
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  await live.close();
  await sleep(6000); // queda anotado el fin de la ronda 1
  await srv.admin.post(`/api/sessions/${sid}/host/restart`, {}); // «Iniciar la ronda 2», sin sacar bolas
  assert.equal((await srv.ok('GET', '/api/current')).sessions[0].round, 2, 'empezó la ronda 2');
  let s2 = await despues(srv, '2026-12-27T16:17:00-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:17 sigue abierta: margen para entregar el premio de la ronda 1');
  s2 = await despues(s2, '2026-12-27T16:19:10-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 16:19 se cierra, con la ronda 2 empezada después de la hora de cierre');
});

// Abogado (consejo, ronda 8): el fin de El Rosko se anota cada vez que hay un ganador, también si el rosko se reinicia y se
// vuelve a ganar, con sus 3 minutos
test('Frida, domingo: El Rosko reiniciado y vuelto a ganar anota su nuevo fin y la sala espera sus 3 minutos', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-27T16:05:00-03:00' } }); srvs.push(srv);
  await srv.openRoom({ theme: 'frida', count: 30 });
  const act = (id, action) => srv.admin.post(`/api/wheels/${id}/act`, { action });
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  const gana = async () => { await act(id, 'start'); for (let i = 0; i < 5; i++) await act(id, 'hit'); assert.ok((await srv.admin.get(`/api/wheels/${id}`)).winner, 'ganó ANA'); };
  await gana(); // primer ganador a las 16:05
  await sleep(6000);
  let s2 = await despues(srv, '2026-12-27T16:14:30-03:00');
  await s2.admin.post(`/api/wheels/${id}/act`, { action: 'reset' });
  assert.ok(!(await s2.admin.get(`/api/wheels/${id}`)).winner, 'reiniciado');
  await s2.admin.post(`/api/wheels/${id}/act`, { action: 'start' });
  for (let i = 0; i < 5; i++) await s2.admin.post(`/api/wheels/${id}/act`, { action: 'hit' });
  assert.ok((await s2.admin.get(`/api/wheels/${id}`)).winner, 'ganó otra vez a las 16:14:30');
  await sleep(6000);
  s2 = await despues(s2, '2026-12-27T16:16:30-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:16 sigue abierta: 3 minutos desde el segundo ganador');
  s2 = await despues(s2, '2026-12-27T16:17:50-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'pasados los 3 minutos del segundo ganador, se cierra');
});

// Operación (consejo, ronda 9): solo el rosko más reciente de la sala (el último creado o el último con jugadas) puede
// retenerla. Uno viejo a medio jugar y abandonado, o un empate viejo sin desempatar, no la retiene hasta las 17:00
const roscos = (srv) => {
  const act = (id, action) => srv.admin.post(`/api/wheels/${id}/act`, { action });
  const nuevo = async () => (await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 })).id;
  const gana = async (id) => { await act(id, 'start'); for (let i = 0; i < 5; i++) await act(id, 'hit'); assert.ok((await srv.admin.get(`/api/wheels/${id}`)).winner, 'ganó ANA'); };
  return { act, nuevo, gana };
};

test('Frida, domingo: un rosko viejo abandonado (una letra y un fallo) y después uno nuevo ya ganado: se cierra a la hora, no a las 17:00', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-27T16:05:00-03:00' } }); srvs.push(srv);
  await srv.openRoom({ theme: 'frida', count: 30 });
  const { act, nuevo, gana } = roscos(srv);
  const viejo = await nuevo();
  await act(viejo, 'start'); await act(viejo, 'hit'); await act(viejo, 'miss'); // queda a medio jugar
  const w = await srv.admin.get(`/api/wheels/${viejo}`);
  assert.ok(!w.winner && !w.finished, 'el viejo quedó a medio jugar');
  await gana(await nuevo()); // ganado a las 16:05
  await sleep(6000);
  const s2 = await despues(srv, '2026-12-27T16:15:10-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 16:15 se cierra: el rosko viejo abandonado no la retiene');
});

test('Frida, domingo: un empate viejo sin desempatar y después un rosko ganado: se cierra al terminar los 3 minutos del último ganador', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-27T16:14:20-03:00' } }); srvs.push(srv);
  await srv.openRoom({ theme: 'frida', count: 30 });
  const { act, nuevo, gana } = roscos(srv);
  const viejo = await nuevo();
  for (let i = 0; i < 10; i++) { // los dos fallan todo: empate, que nadie desempata
    if ((await srv.admin.get(`/api/wheels/${viejo}`)).rankDue) await act(viejo, 'rank');
    await act(viejo, 'start'); await act(viejo, 'miss');
  }
  const w = await srv.admin.get(`/api/wheels/${viejo}`);
  assert.ok(w.tie && !w.winner, 'empate sin desempatar');
  await gana(await nuevo()); // ganado a las 16:14:20
  await sleep(6000);
  let s2 = await despues(srv, '2026-12-27T16:16:40-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:16 sigue abierta: margen del premio del rosko ganado');
  s2 = await despues(s2, '2026-12-27T16:17:40-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'pasados los 3 minutos se cierra, no a las 17:00: el empate viejo no la retiene');
});

// Operación (consejo, ronda 10): un rosko retiene la sala solo si (a) tuvo una jugada real en los 10 minutos antes de la
// hora de cierre (o sigue con el reloj corriendo) y (b) esa jugada es posterior al último movimiento de cualquier otro juego
// de la sala (bingo: inicio de ronda o bola; El último en pie, Grand Prix, ¿Quién quiere ser ganador?: su inicio o su última
// acción). Crear el rosko, el ranking, «en pantalla» y las acciones rechazadas no son jugadas
const salaCon = async (fecha) => {
  const srv = await startServer({ env: { KRB_FECHA: fecha } }); srvs.push(srv);
  const { sid } = await srv.openRoom({ theme: 'frida', count: 30 });
  const ana = await srv.join(sid, 'ana', 'pérez');
  const bingo = async () => { // una ronda de bingo completa: Ana completa su primera fila y se confirma
    const live = srv.sse(`/api/sessions/${sid}/events?token=${ana.token}`);
    await live.next();
    for (const v of ana.cards[0].cells.slice(0, 5)) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
    await live.next((m) => m.celebrate);
    await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
    await live.close();
  };
  return { srv, sid, bingo, ...roscos(srv) };
};
const empata = async (srv, act, id) => {
  for (let i = 0; i < 10; i++) {
    if ((await srv.admin.get(`/api/wheels/${id}`)).rankDue) await act(id, 'rank');
    await act(id, 'start'); await act(id, 'miss');
  }
  const w = await srv.admin.get(`/api/wheels/${id}`); assert.ok(w.tie && !w.winner, 'empate sin desempatar');
};

test('D. Un solo rosko a medio jugar y después una ronda de bingo terminada: se cierra a las 16:15', async () => {
  const { srv, bingo, act, nuevo } = await salaCon('2026-12-27T16:10:00-03:00');
  const id = await nuevo();
  await act(id, 'start'); await act(id, 'hit'); await act(id, 'pause'); // se pasó al bingo
  await bingo(); // ronda terminada a las 16:10
  await sleep(6000);
  const s2 = await despues(srv, '2026-12-27T16:15:10-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 16:15 se cierra: el bingo se movió después del rosko');
});

test('E. Un solo rosko empatado sin desempatar y después bingo: se cierra a los 3 minutos del ganador del bingo, no a las 17:00', async () => {
  const { srv, bingo, act, nuevo } = await salaCon('2026-12-27T16:14:00-03:00');
  await empata(srv, act, await nuevo());
  await bingo(); // ganador del bingo confirmado a las 16:14
  await sleep(6000);
  const s2 = await despues(srv, '2026-12-27T16:17:30-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'pasados los 3 minutos del ganador del bingo se cierra');
});

test('H. El rosko A en juego y el B creado sin jugar: A sigue reteniendo', async () => {
  const { srv, act, nuevo } = await salaCon('2026-12-27T16:14:40-03:00');
  const a = await nuevo();
  await act(a, 'start'); await act(a, 'hit'); // reloj corriendo
  await sleep(50);
  await nuevo(); // el productor prepara el B
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'A retiene la sala');
  assert.deepEqual(JSON.parse(require('fs').readFileSync(srv.dataFile, 'utf8')).cierreAuto.retiene, [`rosco:${a}`]);
});

test('I. Tocar «ranking» en un rosko viejo no cambia nada: el B en juego sigue reteniendo', async () => {
  const s0 = await salaCon('2026-12-27T16:08:00-03:00');
  const a = await s0.nuevo(); await s0.gana(a); // A ganado a las 16:08 (su margen ya pasó a las 16:15)
  await sleep(6000);
  const srv = await despues(s0.srv, '2026-12-27T16:14:40-03:00');
  const { act, nuevo } = roscos(srv);
  const b = await nuevo();
  await act(b, 'start'); await act(b, 'hit');
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'B retiene la sala');
  const r = await srv.admin.call('POST', `/api/wheels/${a}/act`, { action: 'rank', on: true }); // a las 16:15:20
  assert.ok(r.status < 500);
  await sleep(31000); // revisión de las 16:15:45
  assert.equal(await abiertas(srv), 1, 'B sigue reteniendo después de tocar «ranking» en A');
});

test('Un empate reciente sin desempatar, sin otro juego después, retiene la sala hasta el tope', async () => {
  const { srv, act, nuevo } = await salaCon('2026-12-27T16:14:20-03:00');
  await empata(srv, act, await nuevo());
  await sleep(6000);
  let s2 = await despues(srv, '2026-12-27T16:59:20-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:59 sigue abierta');
  s2 = await despues(s2, '2026-12-27T17:00:05-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 17:00 se cierra por el tope');
});

// Abogado (consejo, ronda 11): las condiciones (a) y (b) se revisan solo en la foto de la hora de cierre. Después, el rosko
// retenido sigue reteniendo mientras no tenga ganador (hasta el tope), aunque se toque otro juego: antes, «Iniciar la ronda N»
// del bingo, una bola o «reset» en ¿Quién quiere ser ganador? cerraban la sala en plena jugada
const rosRetenido = async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-27T16:14:40-03:00' } }); srvs.push(srv);
  const { sid } = await srv.openRoom({ theme: 'frida', count: 30 });
  const { act } = roscos(srv);
  const id = (await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 120 })).id;
  await act(id, 'start'); await act(id, 'hit'); // Ana en juego, reloj corriendo
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'el rosko retiene la sala a la hora de cierre');
  return { srv, sid, id, act };
};
const rosTermina = async (srv, id, act) => { // Ana acierta las letras que le faltan: gana
  for (let i = 0; i < 4; i++) await act(id, 'hit');
  assert.ok((await srv.admin.get(`/api/wheels/${id}`)).winner, 'ganó ANA');
};

test('Rosko retenido; después de la hora de cierre «Iniciar la ronda N» del bingo y una bola: sigue abierta hasta el ganador del rosko más 3 minutos', async () => {
  const { srv, sid, id, act } = await rosRetenido();
  const r1 = await srv.admin.call('POST', `/api/sessions/${sid}/host/restart`, {}); // «Iniciar la ronda 2» a las 16:15:20
  const r2 = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: 7 }); // y una bola
  assert.ok(r1.status < 400, `«Iniciar la ronda 2» aceptado (${r1.status})`);
  assert.ok(r2.status < 400, `bola aceptada (${r2.status})`);
  await sleep(31000); // revisión de las 16:15:45
  assert.equal(await abiertas(srv), 1, 'el rosko sigue en juego: la sala no se cierra');
  await rosTermina(srv, id, act); // ganador a las 16:15:50
  await sleep(6000);
  let s2 = await despues(srv, '2026-12-27T16:18:00-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:18 sigue abierta: margen del premio del rosko');
  s2 = await despues(s2, '2026-12-27T16:19:00-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'pasados los 3 minutos del ganador del rosko se cierra');
});

test('Rosko retenido; después de la hora de cierre «reset» en ¿Quién quiere ser ganador?: sigue abierta hasta el tope si el rosko no termina', async () => {
  const { srv } = await rosRetenido();
  const r = await srv.admin.call('POST', '/api/desafio/host', { action: 'reset' }); // a las 16:15:20
  assert.ok(r.status < 400, `reset aceptado (${r.status})`);
  await sleep(31000); // revisión de las 16:15:45
  assert.equal(await abiertas(srv), 1, 'el rosko sigue en juego: la sala no se cierra');
  let s2 = await despues(srv, '2026-12-27T16:59:20-03:00');
  await sleep(7000);
  assert.equal(await abiertas(s2), 1, 'a las 16:59, con el rosko sin ganador, sigue abierta');
  s2 = await despues(s2, '2026-12-27T17:00:05-03:00');
  assert.equal(await until(async () => (await abiertas(s2)) === 0, 15000), true, 'a las 17:00 se cierra por el tope');
});

// Operación (consejo, ronda 11): «otro rosko con una jugada posterior» cuenta solo si ese rosko tiene juego real; el
// movimiento de los otros juegos no se anota con El Rosko en juego; «start» es jugada solo si el reloj partió
test('P. El rosko A en juego; se crea B y se aprieta «Preguntas nuevas» en B: a las 16:15:15 la sala sigue abierta', async () => {
  const { srv, act, nuevo } = await salaCon('2026-12-27T16:14:40-03:00');
  const a = await nuevo(); await act(a, 'start'); await act(a, 'hit');
  await sleep(50);
  const b = await nuevo();
  const r = await srv.admin.call('POST', `/api/wheels/${b}/newquestions`, {});
  assert.ok(r.status < 500);
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'A sigue reteniendo');
  assert.deepEqual(JSON.parse(require('fs').readFileSync(srv.dataFile, 'utf8')).cierreAuto.retiene, [`rosco:${a}`]);
});

test('Q. El rosko A en juego y «reset» de ¿Quién quiere ser ganador? antes de la hora de cierre: la sala sigue abierta', async () => {
  const { srv, act, nuevo } = await salaCon('2026-12-27T16:14:40-03:00');
  const a = await nuevo(); await act(a, 'start'); await act(a, 'hit');
  const r = await srv.admin.call('POST', '/api/desafio/host', { action: 'reset' }); // a las 16:14:45
  assert.ok(r.status < 400, `reset aceptado (${r.status})`);
  await sleep(40000); // revisión de las 16:15:15
  assert.equal(await abiertas(srv), 1, 'A sigue reteniendo');
});

test('V. Un empate viejo con un «start» sin efecto (y un acierto rechazado): la sala se cierra a la hora', async () => {
  const s0 = await salaCon('2026-12-27T16:00:00-03:00');
  const viejo = await s0.nuevo();
  await empata(s0.srv, s0.act, viejo); // empate a las 16:00
  await sleep(6000);
  const srv = await despues(s0.srv, '2026-12-27T16:14:40-03:00');
  await srv.admin.call('POST', `/api/wheels/${viejo}/act`, { action: 'hit' });
  await srv.admin.call('POST', `/api/wheels/${viejo}/act`, { action: 'start' });
  assert.ok(!(await srv.admin.get(`/api/wheels/${viejo}`)).runningSince, 'el reloj no partió');
  assert.equal(await until(async () => (await abiertas(srv)) === 0, 45000), true, 'a las 16:15 se cierra: el empate viejo no retiene');
});
