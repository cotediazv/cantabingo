// El Rosco y la Trivia del Rosco (el público responde desde el celular con 3 alternativas).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let srv; let sid; let ana; let luis;
before(async () => {
  srv = await startServer({ env: { DESAFIO_RANK_AFTER_MS: '300' } });
  ({ sid } = await srv.openRoom());
  ana = await srv.join(sid, 'ANA', 'PRUEBA');
  luis = await srv.join(sid, 'LUIS', 'PRUEBA');
});
after(async () => { await srv.stop(); });

const act = (id, action, b = {}) => srv.admin.post(`/api/wheels/${id}/act`, { action, ...b });

test('rosco: preguntas del banco, la respuesta no sale al público, prioridad en pantalla y ganador', async () => {
  assert.equal((await srv.admin.call('POST', '/api/wheels', { letters: 'ABC' })).status, 400);
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'rueda');
  assert.equal((await srv.call('GET', `/api/wheels/${id}`)).status, 401);
  const full = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(full.questions.length, 2);
  assert.deepEqual(full.letters, ['A', 'B', 'C', 'D', 'E']);
  assert.ok(full.questions[0].every((x) => x.q && x.a));
  assert.deepEqual((await srv.ok('GET', '/api/wheel-current')).wheels.map((w) => w.id), [id]);

  const live = srv.sse(`/api/wheels/${id}/events`);
  const first = await live.next();
  assert.equal(first.question, '');
  assert.equal(first.players[0].name, 'ANA');

  // El público responde la pregunta en juego
  await act(id, 'start');
  const st = await live.next((m) => m.question);
  assert.equal(st.crowdSolved['0:0'], undefined); // la respuesta solo se conoce al resolverse la letra
  assert.equal(st.crowd.options.length, 3);
  assert.ok(st.crowd.options.includes(full.questions[0][0].a));
  const answer = { sid, token: ana.token, key: st.crowd.key, choice: full.questions[0][0].a };
  assert.deepEqual(await srv.ok('POST', `/api/wheels/${id}/crowd`, answer), { ok: true, correct: true });
  assert.equal((await srv.call('POST', `/api/wheels/${id}/crowd`, answer)).status, 409);
  assert.equal((await srv.call('POST', `/api/wheels/${id}/crowd`, { ...answer, token: 'extraño' })).status, 403);
  const wrong = st.crowd.options.find((o) => o !== full.questions[0][0].a);
  assert.deepEqual(await srv.ok('POST', `/api/wheels/${id}/crowd`, { ...answer, token: luis.token, choice: wrong }), { ok: true, correct: false });

  // Con el rosco en juego, una pantalla que no es juego (el QR) no lo saca de pantalla (otro juego sí lo cierra: salir-juego.test.js)
  assert.equal((await srv.admin.call('POST', '/api/stage', { show: 'qr' })).status, 409);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'rueda');

  // ANA acierta las 5 letras → gana con rosco completo. Ya no hay «Aceptar ganador» (Cote, 27 nov): queda
  // aceptado solo y parte la celebración (momento de las luces al tiro)
  const { seq } = await srv.ok('GET', '/api/momentos');
  for (let i = 0; i < 5; i++) await act(id, 'hit');
  const won = await live.next((m) => m.winner);
  assert.equal(won.winner.name, 'ANA');
  assert.equal(won.winner.full, true);
  assert.equal(won.winAccepted, true);
  const moms = (await srv.ok('GET', `/api/momentos?desde=${seq}`)).momentos.map((x) => x.nombre || x.name);
  assert.equal(moms.filter((x) => x === 'rosko_ganador').length, 1);
  assert.equal(won.crowdSolved['0:0'], full.questions[0][0].a);
  await live.close();

  // Trivia: puntaje y ranking
  const me = await srv.ok('GET', `/api/wheels/${id}/crowd?sid=${sid}&token=${ana.token}`);
  assert.equal(me.me.rank, 1);
  assert.ok(me.me.score >= 40);
  assert.equal(me.mine[st.crowd.key].ok, true);
  const rk = await srv.ok('GET', `/api/wheels/${id}/ranking`);
  assert.equal(rk.players, 2);
  assert.equal(rk.list[0].name, 'ANA PRUEBA');
  assert.deepEqual(rk.people.sort(), ['ANA PRUEBA', 'LUIS PRUEBA']);
  await act(id, 'rank');
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).rank[0].name, 'ANA PRUEBA');
  // Ganador de la Trivia como en El Festival (Cote, 27 dic): el ranking se recoge, primero el 2.º lugar y después el
  // ganador (6 s en pantalla); la tabla vuelve sola después del ganador
  const capa0 = (await srv.ok('GET', '/api/capa?local=kennedy')).id || 0;
  await act(id, 'crowdwin');
  let cw = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(cw.rank, null);
  if (cw.crowdPodium) { // LUIS sumó puntos: primero su lugar
    assert.equal(cw.crowdWinner, null);
    assert.equal(cw.crowdPodium.places[0].name, 'LUIS PRUEBA');
    await act(id, 'crowdwin');
    cw = await srv.admin.get(`/api/wheels/${id}`);
  }
  assert.equal(cw.crowdWinner.name, 'ANA PRUEBA');
  assert.equal(cw.crowdWinner.holdMs, 6000);
  assert.equal(cw.crowdWinner.rollMs, 0); // sin empate, sin tómbola
  await sleep(100);
  const cf = await srv.ok('GET', '/api/capa?local=kennedy'); // papelitos en el GC con el ganador de la Trivia
  assert.equal(cf.kind, 'confeti'); assert.ok(cf.id > capa0);
  await sleep(800);
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).rank[0].name, 'ANA PRUEBA');

  // Terminó la partida: la pantalla vuelve a obedecer
  assert.deepEqual(await srv.admin.post('/api/stage', { show: 'bingo' }), { show: 'bingo' });
  await srv.admin.del(`/api/wheels/${id}`);
});

test('rosco: fallo pasa el turno, deshacer, empate y desempate por sorteo', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  await act(id, 'start');
  await act(id, 'miss');
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.turn, 1);
  assert.equal(w.players[0].status[0], 'miss');
  assert.equal(w.canUndo, true);
  await act(id, 'undo');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.turn, 0);
  assert.equal(w.players[0].status[0], 'pending');
  // «Un paso atrás» tras una Correcta por error (Cote, 27 nov): vuelve a la letra con el tiempo pausado
  await act(id, 'start');
  await act(id, 'hit');
  assert.ok((await srv.admin.get(`/api/wheels/${id}`)).runningSince); // con Correcta el reloj sigue
  await act(id, 'undo');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.runningSince, null);
  assert.equal(w.players[0].status[0], 'pending');
  assert.equal(w.players[0].current, 0);
  // Los dos fallan todo → empate. Cada 2 rondas hay que desplegar el ranking de la Trivia antes de seguir
  let rankings = 0;
  for (let i = 0; i < 10; i++) {
    if ((await srv.admin.get(`/api/wheels/${id}`)).rankDue) {
      const r = await srv.admin.call('POST', `/api/wheels/${id}/act`, { action: 'start' });
      assert.equal(r.status, 400); // sin ranking no se puede iniciar la pregunta
      await act(id, 'rank'); rankings++;
    }
    await act(id, 'start'); await act(id, 'miss'); // el turno se alterna solo
  }
  assert.ok(rankings >= 1);
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.finished, true);
  assert.deepEqual(w.tie && w.tie.names, ['ANA', 'BETO']);
  await srv.admin.post(`/api/wheels/${id}/tiebreak`);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).winAccepted, false); // mientras gira la tómbola, todavía no
  const r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.mode, 'tie');
  assert.ok(['ANA', 'BETO'].includes(r.roll.winner));
  await srv.admin.post(`/api/wheels/${id}/newquestions`);
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.ok(w.players.every((c) => c.status.every((x) => x === 'pending')));
  await srv.admin.del(`/api/wheels/${id}`);
});

// El rosko sale del GC con Pasa y con «Cambiar turno» (Cote, 13 dic: «después de pasar, el rosco desaparece de pantalla»);
// la sala de juegos sigue mandando en el GC Light mientras la partida está en juego.
test('rosco: sale del GC al pasar o cambiar turno, vuelve con Iniciar pregunta y sale con el ganador', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.onGC, false); // antes de empezar: no sale en el GC
  await act(id, 'start');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.onGC, true);
  // El «QR GRANDE» del GC Light sabe que hay un juego en curso (Cote, 10 dic) y qué juego es
  const c = await srv.ok('GET', '/api/carton');
  assert.equal(c.juego, true);
  assert.equal(c.title, 'El Rosko');
  // Un botón del GC Light tocado en plena pregunta no saca al rosko del GC (regla del 20 nov, Cote 10 dic)
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'karaoke' });
  assert.equal((await srv.ok('GET', '/api/light?local=kennedy')).sala, true);
  await act(id, 'pass');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.turn, 1);
  assert.equal(w.onScreen, false); // el panel vuelve al paso «Poner rosko en pantalla»
  assert.equal(w.onGC, false); // y el rosko sale del GC al instante (queda el marcador)
  assert.equal((await srv.ok('GET', '/api/light?local=kennedy')).sala, true); // el GC Light sigue en la sala de juegos
  await act(id, 'start');
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).onGC, true); // «Iniciar pregunta» lo vuelve a poner
  await act(id, 'miss');
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).onGC, false); // Incorrecta lo saca
  await act(id, 'start');
  await act(id, 'turn');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.onGC, false); // «Cambiar turno» también lo saca
  await act(id, 'turn'); // de vuelta a Ana
  // Ana acierta todo → ganadora: el rosko deja el GC a la felicitación
  await act(id, 'start'); for (let i = 0; i < 5; i++) await act(id, 'hit');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.ok(w.winner);
  assert.equal(w.onGC, false);
  await act(id, 'reset');
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.onGC, false);
  assert.equal((await srv.ok('GET', '/api/light?local=kennedy')).sala, false); // sin rosko en juego, vuelve a mandar lo último que se tocó
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'sala' });
  await srv.admin.del(`/api/wheels/${id}`);
});

// Sin «Reiniciar» en El Rosko (Cote, 27 dic, tras El Rosko trabado en Frida: «Hay que quitar esos botones, no son necesarios
// ni reiniciar el rosco»): ni en el panel (ni en el modo animador) ni en /cc (/ca). Para salir, se elige otro juego
test('rosko: sin el botón «Reiniciar», en el panel y en /cc', async () => {
  const ui = await (await fetch(`${srv.url}/wheel-ui.js`)).text();
  assert.ok(!ui.includes('w-reset') && !ui.includes('RESET_Q'));
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(!cc.includes('roscoReset') && !cc.includes("btn('Reiniciar'"));
  const an = await (await fetch(`${srv.url}/animador-ui.js`)).text();
  assert.ok(!an.includes('#w-reset'));
});

// Inscripción como la de El Festival (Cote, 26 dic: «Sí, porque de la otra manera perdemos mucho tiempo llamando gente que
// no quiere participar»): la gente se inscribe sola desde el celular; si hay más inscritos que cupos (3), sorteo entre ellos
// con la tómbola de El Festival; si hay menos, entran todos; si nadie se inscribe, se reabre la inscripción (Cote, 1 ene:
// nunca el sorteo entre todos los conectados)
test('El Rosko: inscripción desde el celular, sorteo entre los inscritos, menos que los cupos y nadie inscrito', async () => {
  const more = [];
  for (const n of ['PEDRO', 'ROSA', 'IRMA']) more.push(await srv.join(sid, n, 'PRUEBA'));
  const all = [ana, luis, ...more];
  // todos con el celular abierto (solo salen los inscritos que siguen conectados; Cote, 26 dic)
  const conns = [];
  for (const p of all) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); }
  const until = async (f) => { for (let i = 0; i < 40; i++) { const x = await srv.ok('GET', '/api/raffle'); if (f(x)) return x; await new Promise((ok) => setTimeout(ok, 100)); } throw new Error('no llegó'); };
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  await srv.admin.post('/api/raffle/reset');
  let r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.signup, false); assert.deepEqual(r.signups, []); assert.equal(r.need, 3);
  assert.equal((await srv.call('POST', '/api/raffle/join', { sid, token: ana.token })).status, 409); // cerradas
  // Abrir inscripciones: 60 s (Cote, 26 dic: «Debe durar 60 segundos»; El Festival sigue en 90); la pantalla pasa al sorteo
  const op = await srv.admin.post('/api/raffle/signup', { on: true });
  assert.equal(op.signup, true);
  assert.ok(op.clockUntil - Date.now() > 55000 && op.clockUntil - Date.now() <= 60000);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  assert.equal((await srv.call('POST', '/api/raffle/join', { sid, token: 'no-existe' })).status, 403);
  for (const p of all) await srv.ok('POST', '/api/raffle/join', { sid, token: p.token });
  await srv.ok('POST', '/api/raffle/join', { sid, token: ana.token }); // dos veces: queda una sola
  r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.signups.length, 5); assert.equal(r.pending, 5); assert.deepEqual(r.away, []);
  assert.equal(r.overflow, false); // todavía abiertas
  // IRMA cierra el celular: sigue en la lista, pero no entra al sorteo
  await conns[4].close();
  r = await until((x) => x.pending === 4);
  assert.deepEqual(r.away, ['IRMA PRUEBA']); assert.equal(r.signups.length, 5);
  await srv.admin.post('/api/raffle/signup', { on: false });
  r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.signup, false); assert.equal(r.overflow, true); // «Inscripciones cerradas · Sorteamos a los 3 que participan»
  // Más inscritos que cupos: la tómbola de El Festival saca a los 3 entre los 4 inscritos conectados; se inscribieron
  // voluntariamente, así que quedan confirmados al salir, sin «¿Quieres jugar?» (Cote por Duet, 27 dic)
  const d = await srv.admin.post('/api/raffle/draw');
  assert.equal(d.drawn, true); assert.equal(d.picks.length, 3); assert.ok(!d.picks.includes('IRMA PRUEBA'));
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, d.picks);
  for (const n of d.picks) { assert.ok(r.signups.includes(n)); assert.equal(r.confirm[n], 'ok'); }
  assert.deepEqual(r.drawRoll.picks, d.picks); assert.equal(r.drawRoll.pool.length, 4); assert.ok(!r.drawRoll.pool.includes('IRMA PRUEBA'));
  await new Promise((ok) => setTimeout(ok, r.drawRoll.ms + 100));
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm[d.picks[0]], 'ok');
  assert.equal(r.drawRoll.ms, 3 * 1300 + 900);
  assert.equal(r.roll, null);
  assert.equal((await srv.ok('GET', '/api/raffle')).overflow, false); // ya están los 3
  // «uno más» (opcional): sale el inscrito conectado que quedaba, nunca IRMA (cerró el celular)
  const d1 = await srv.admin.post('/api/raffle/draw');
  assert.equal(d1.picks.length, 1); assert.ok(!d.picks.includes(d1.picks[0])); assert.notEqual(d1.picks[0], 'IRMA PRUEBA');
  // Menos inscritos que cupos: entran los que hay, sin tómbola
  await srv.admin.post('/api/raffle/reset');
  await srv.admin.post('/api/raffle/signup', { on: true });
  for (const p of [ana, luis]) await srv.ok('POST', '/api/raffle/join', { sid, token: p.token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.overflow, false); assert.equal(r.pending, 2);
  const d2 = await srv.admin.post('/api/raffle/draw');
  assert.equal(d2.drawn, false); assert.deepEqual([...d2.picks].sort(), ['ANA PRUEBA', 'LUIS PRUEBA']);
  r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.drawRoll, null); assert.equal(r.batch.names.length, 2); assert.equal(r.need, 1);
  assert.equal(r.confirm['ANA PRUEBA'], 'ok'); assert.equal(r.confirm['LUIS PRUEBA'], 'ok');
  // ya salieron los inscritos: no se sortea entre los conectados (Cote, 1 ene: «todos los juegos eran con inscripción
  // voluntaria. No por sorteo así a cualquiera»), aunque haya gente con el celular abierto; el paso es reabrir
  const r3 = await srv.admin.call('POST', '/api/raffle/draw');
  assert.equal(r3.status, 400); assert.match(r3.body.error, /No quedan inscritos por sortear: reabre la inscripción/);
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual([...r.picked].sort(), ['ANA PRUEBA', 'LUIS PRUEBA']); assert.equal(r.roll, null);
  // Nadie se inscribió: tampoco se sortea entre los conectados (antes, el sorteo de siempre con «¿Quieres jugar?»)
  await srv.admin.post('/api/raffle/reset');
  await srv.admin.post('/api/raffle/signup', { on: true });
  await srv.admin.post('/api/raffle/signup', { on: false });
  const d3 = await srv.admin.call('POST', '/api/raffle/draw');
  assert.equal(d3.status, 400); assert.match(d3.body.error, /No hay inscritos: abre la inscripción/);
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, []); assert.equal(r.roll, null); assert.ok(r.pool > 0); // había conectados y no salió nadie
  // se reabre la inscripción y entra quien se inscribe
  await srv.admin.post('/api/raffle/signup', { on: true });
  await srv.ok('POST', '/api/raffle/join', { sid, token: more[0].token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  const d4 = await srv.admin.post('/api/raffle/draw');
  assert.deepEqual(d4.picks, ['PEDRO PRUEBA']);
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm['PEDRO PRUEBA'], 'ok');
  for (const c of conns) await c.close();
  await srv.admin.post('/api/raffle/reset');
});

test('El Rosko: la inscripción se cierra sola al terminar el tiempo y el celular ve sus instrucciones', async () => {
  const s2 = await startServer({ env: { RAFFLE_SIGNUP_MS: '1500' } });
  try {
    const { sid: id } = await s2.openRoom();
    const p = await s2.join(id, 'ANA', 'PRUEBA');
    const live = s2.sse(`/api/sessions/${id}/events?token=${p.token}`); await live.next();
    await s2.admin.post('/api/raffle/open', { game: 'rosco' });
    await s2.admin.post('/api/raffle/signup', { on: true });
    const st = await live.next((m) => m.stage === 'sorteo' && m.inscGen > 0); // el celular muestra las instrucciones de la inscripción
    assert.ok(st.inscGen > 0);
    await s2.ok('POST', '/api/raffle/join', { sid: id, token: p.token });
    await live.next((m) => !m.inscGen);
    const r = await s2.ok('GET', '/api/raffle');
    assert.equal(r.signup, false); assert.deepEqual(r.signups, ['ANA PRUEBA']);
    assert.equal((await s2.call('POST', '/api/raffle/join', { sid: id, token: p.token })).status, 409);
    await live.close();
  } finally { await s2.stop(); }
});

// (Cote, 27 dic: «El juego tiene que ir refrescando sus preguntas cada vez que se juega»): «Reiniciar» trae preguntas nuevas
// del banco (las menos usadas: no repite las que se acaban de jugar); «Preguntas nuevas» sigue
test('rosko: «Reiniciar» trae preguntas nuevas, distintas de las que se acaban de jugar', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  const qs = (w) => w.questions.flat().map((x) => x.q);
  const antes = qs(await srv.admin.get(`/api/wheels/${id}`));
  await act(id, 'reset');
  const despues = qs(await srv.admin.get(`/api/wheels/${id}`));
  assert.equal(despues.length, antes.length);
  assert.ok(despues.every((q) => !antes.includes(q)), 'ninguna repetida de las recién jugadas');
  await srv.admin.post(`/api/wheels/${id}/newquestions`);
  const nuevas = qs(await srv.admin.get(`/api/wheels/${id}`));
  assert.ok(nuevas.every((q) => !despues.includes(q)), '«Preguntas nuevas» sigue trayendo otras');
  await srv.admin.del(`/api/wheels/${id}`);
});

// (Cote, 27 dic: «el botón desplegar ranking de la trivia… tiene que aparecer una vez que se completaron dos rondas»)
test('rosko: «Desplegar ranking» aparece recién al completar 2 rondas (panel y /cc)', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.rankReady, false, 'al empezar, sin el botón');
  await act(id, 'start'); await act(id, 'miss'); await act(id, 'start'); await act(id, 'miss');
  w = await srv.admin.get(`/api/wheels/${id}`); assert.equal(w.rankReady, false, 'con 1 ronda, todavía no');
  await act(id, 'start'); await act(id, 'miss'); await act(id, 'start'); await act(id, 'miss');
  w = await srv.admin.get(`/api/wheels/${id}`); assert.equal(w.rankDue, true); assert.equal(w.rankReady, true, 'con 2 rondas, aparece');
  await act(id, 'rank'); await act(id, 'rank', { on: false });
  w = await srv.admin.get(`/api/wheels/${id}`); assert.equal(w.rankReady, true, 'y queda');
  await act(id, 'reset');
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).rankReady, false, 'al reiniciar, otra vez desde cero');
  const fs = require('fs'); const path = require('path');
  assert.match(fs.readFileSync(path.join(__dirname, '../../public/wheel-ui.js'), 'utf8'), /\$\('#w-rank'\)\.hidden = !st\.rankReady && !st\.rank;/);
  assert.match(fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8'), /if \(!\(w\.rankDue && !w\.rank\) && \(w\.rankReady \|\| w\.rank\)\) o \+= btn\(/);
  const ui = fs.readFileSync(path.join(__dirname, '../../public/wheel-ui.js'), 'utf8');
  assert.doesNotMatch(ui, /<h2>Pantalla del público|Paso a paso: 1\) Poner rosko|<b>Fuente de navegador para OBS/, 'sin la ayuda ni la «Pantalla del público» (Cote, 27 dic)');
  await srv.admin.del(`/api/wheels/${id}`);
});
