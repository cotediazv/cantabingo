// ¿Quién quiere ser ganador? entra a los juegos disponibles (Cote, 26 nov, respuesta 34.1): Manual, Por sorteo y Por votación
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid; let ana;
before(async () => {
  srv = await startServer();
  ({ sid } = await srv.openRoom());
  ana = await srv.join(sid, 'ANA', 'PRUEBA');
});
after(async () => { await srv.stop(); });

test('¿Quién quiere ser ganador? se elige a mano, sale en el sorteo y en la votación', async () => {
  assert.ok((await srv.ok('GET', '/api/gamedraw')).games.includes('desafio'));
  // Manual: tocarlo lo deja elegido; una partida terminada queda en blanco para empezar otra
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/desafio/host', { action: 'new', player: 'Carla Soto' });
  await srv.admin.post('/api/desafio/host', { action: 'next' });
  await srv.admin.post('/api/desafio/host', { action: 'retire' });
  assert.equal((await srv.admin.get('/api/desafio/host')).phase, 'end');
  await srv.admin.post('/api/gamedraw/free', { game: 'desafio' });
  assert.equal((await srv.admin.get('/api/desafio/host')).phase, 'setup');
  // Una partida en curso no se borra al volver a tocarlo
  await srv.admin.post('/api/desafio/host', { action: 'new', player: 'Carla Soto' });
  await srv.admin.post('/api/gamedraw/free', { game: 'desafio' });
  assert.equal((await srv.admin.get('/api/desafio/host')).phase, 'intro');
  await srv.admin.post('/api/desafio/host', { action: 'reset' });
  // Por sorteo: se puede elegir directo y entra en la tómbola
  await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
  const r = await srv.admin.post('/api/gamedraw/ready');
  assert.ok(r.ready.pool.includes('desafio'));
  const p = await srv.admin.post('/api/gamedraw/pick', { game: 'desafio' });
  assert.equal(p.last.game, 'desafio');
  // Por votación: la presentación tiene 8 láminas (reglas, 6 juegos y «¡A votar!»; El Gran Premio desde el 13 dic) y se puede votar por él
  await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
  let v = await srv.admin.post('/api/gamevote/intro');
  for (let i = 0; i < 9; i++) v = await srv.admin.post('/api/gamevote/next');
  assert.equal(v.intro.current, 7);
  v = await srv.admin.post('/api/gamevote/start');
  assert.ok(v.options.includes('desafio'));
  assert.equal(v.options.length, 6);
  assert.ok(v.options.includes('carrera'));
  await srv.ok('POST', '/api/gamevote/vote', { sid, token: ana.token, game: 'desafio' });
  assert.equal((await srv.ok('GET', '/api/gamevote')).counts.desafio, 1);
});

// El Gran Premio entra a los juegos disponibles (Cote por Duet, 13 dic: «agregar a los juegos disponibles el Gran Premio»)
test('El Gran Premio se elige a mano, sale en el sorteo y un juego terminado queda en blanco', async () => {
  const old = await startServer({ data: { projects: {}, sessions: {}, carrera: { tb3: true, r13: true, r13b: true, r13c: true, rev: 1, gen: 1, phase: 'done', reveal: 'publico', race: 4, races: 4, riders: [], vols: {}, wallets: {}, team: {}, results: [], cfg: {} } } });
  try {
    await old.openRoom();
    const g = await old.ok('GET', '/api/gamedraw');
    assert.ok(g.games.includes('carrera'));
    assert.equal((await old.admin.get('/api/carrera/host')).phase, 'lobby', 'al abrir la sala, el juego anterior queda en blanco (Code 0, 13 dic)');
    // Manual: tocarlo deja un juego nuevo en blanco si el anterior terminó
    await old.admin.post('/api/gamedraw/mode', { how: 'manual' });
    await old.admin.post('/api/gamedraw/free', { game: 'carrera' });
    let st = await old.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'lobby'); assert.equal(st.race, 0);
    assert.equal(st.cfg.metaToques, 600); // 19 dic: con la velocidad base y sin tope de 12
    // Uno en curso no se borra al volver a tocarlo
    const gen = st.gen;
    await old.admin.post('/api/gamedraw/free', { game: 'carrera' });
    assert.equal((await old.admin.get('/api/carrera/host')).gen, gen);
    // Por sorteo: entra en la tómbola y se puede elegir directo
    await old.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
    const r = await old.admin.post('/api/gamedraw/ready');
    assert.ok(r.ready.pool.includes('carrera'));
    const p = await old.admin.post('/api/gamedraw/pick', { game: 'carrera' });
    assert.equal(p.last.game, 'carrera');
  } finally { await old.stop(); }
});
