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
