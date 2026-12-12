// Inscripción antes del sorteo (pedido de Cote, 12 dic: «antes de sortear los participantes, preguntarle a todas las
// personas en su celular ¿te gustaría participar en nuestro escenario? ¿Sí o no?»; aprobó lo recomendado): el sorteo
// es solo entre los del Sí, que quedan confirmados al salir; la pregunta se cierra al sortear; si no quedan del Sí, se
// completa entre todos menos los del No (con la confirmación de siempre). Igual en ¿Quién quiere ser ganador? (mismo
// sorteo) y en El Gran Premio (los pilotos).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid; const P = {}; const lives = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
before(async () => {
  srv = await startServer();
  ({ sid } = await srv.openRoom({ count: 30 }));
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI']) {
    P[n] = await srv.join(sid, n, 'PRUEBA');
    const l = srv.sse(`/api/sessions/${sid}/events?token=${P[n].token}`); await l.next(); lives.push(l);
  }
});
after(async () => { for (const l of lives) await l.close(); await srv.stop(); });
const mine = async (n) => (await srv.ok('GET', `/api/raffle?sid=${sid}&token=${P[n].token}`)).ask.mine;
const want = (n, yes) => srv.call('POST', '/api/raffle/want', { sid, token: P[n].token, yes });

test('El Rosko: se pregunta a todos, se sortea entre los del Sí y quedan confirmados', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  assert.equal((await srv.ok('GET', '/api/raffle')).ask, null);
  assert.equal((await want('ANA', true)).status, 409); // sin la pregunta abierta no se contesta
  await srv.admin.post('/api/raffle/ask');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  assert.equal((await want('ANA', true)).status, 200);
  assert.equal((await want('BETO', false)).status, 200);
  assert.equal((await want('BETO', true)).status, 200); // se puede cambiar hasta el sorteo
  assert.equal((await want('CATA', false)).status, 200);
  assert.equal(await mine('ANA'), 'yes');
  assert.equal(await mine('CATA'), 'no');
  assert.equal(await mine('DANI'), null);
  let pub = await srv.ok('GET', '/api/raffle');
  assert.equal(pub.ask.open, true);
  assert.equal(pub.ask.yes, 2);

  const first = await srv.admin.post('/api/raffle/draw');
  assert.ok(['ANA PRUEBA', 'BETO PRUEBA'].includes(first.winner), 'sale uno de los que dijeron que sí');
  pub = await srv.ok('GET', '/api/raffle');
  assert.equal(pub.confirm[first.winner], 'ok', 'queda confirmado sin el «¿Quieres jugar?»');
  assert.equal(pub.ask.open, false, 'la pregunta se cierra al sortear');
  assert.equal((await want('DANI', true)).status, 409);

  await wait(6700);
  const second = await srv.admin.post('/api/raffle/draw');
  assert.deepEqual([first.winner, second.winner].sort(), ['ANA PRUEBA', 'BETO PRUEBA']);
  await wait(6700);
  // Ya no quedan del Sí: se completa entre todos menos los del No (CATA), con la confirmación de siempre
  const third = await srv.admin.post('/api/raffle/draw');
  assert.equal(third.winner, 'DANI PRUEBA');
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm['DANI PRUEBA'], 'pending');
  await srv.admin.post('/api/raffle/reset');
  assert.equal((await srv.ok('GET', '/api/raffle')).ask, null, 'Empezar de nuevo borra la pregunta');
});

test('sin pregunta, el sorteo sigue como antes (con la confirmación en el celular)', async () => {
  const { winner } = await srv.admin.post('/api/raffle/draw');
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm[winner], 'pending');
  await srv.admin.post('/api/raffle/reset');
});

test('¿Quién quiere ser ganador? usa la misma pregunta', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  await srv.admin.post('/api/raffle/ask');
  await want('CATA', true);
  const { winner } = await srv.admin.post('/api/raffle/draw');
  assert.equal(winner, 'CATA PRUEBA');
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm[winner], 'ok');
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  assert.equal((await srv.ok('GET', '/api/raffle')).ask, null, 'cambiar de juego deja el sorteo en blanco');
});

test('El Gran Premio: ¿quieres ser piloto? Sí o No; los del No no salen de piloto', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  const vol = (n, on) => srv.ok('POST', '/api/carrera/vol', { sid, token: P[n].token, on });
  assert.equal((await vol('ANA', false)).nvol, true);
  assert.equal((await vol('ANA', true)).vol, true); // se puede cambiar
  await vol('BETO', false);
  const me = (await srv.ok('GET', `/api/carrera?token=${P.BETO.token}`)).me;
  assert.equal(me.nvol, true);
  assert.equal((await srv.ok('GET', '/api/carrera')).vols, 1);
  const st = await host('riders');
  const names = st.horses.map((h) => h.name);
  assert.ok(names[0].startsWith('ANA'), 'quien dijo que sí sale primero');
  assert.ok(!names.some((n) => n.startsWith('BETO')), 'quien dijo que no, no sale de piloto');
  assert.equal(names.length, 3);
});
