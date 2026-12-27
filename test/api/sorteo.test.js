// Sorteo de concursantes (para El Rosco) y desempate del bingo.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid; let ana; let luis; let pedro; const lives = [];
before(async () => {
  srv = await startServer();
  ({ sid } = await srv.openRoom({ count: 30 }));
  ana = await srv.join(sid, 'ANA', 'PRUEBA');
  luis = await srv.join(sid, 'LUIS', 'PRUEBA');
  pedro = await srv.join(sid, 'PEDRO', 'PRUEBA');
  // Solo entran al sorteo los conectados: ANA y LUIS tienen el celular abierto, PEDRO no
  for (const p of [ana, luis]) { const l = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await l.next(); lives.push(l); }
});
after(async () => { for (const l of lives) await l.close(); await srv.stop(); });

test('sorteo de concursantes: solo conectados, corregir nombre, quitar y reiniciar', async () => {
  const people = await srv.admin.get('/api/people');
  assert.deepEqual(people.names, ['ANA PRUEBA', 'LUIS PRUEBA', 'PEDRO PRUEBA']);
  assert.deepEqual(people.connected, ['ANA PRUEBA', 'LUIS PRUEBA']);
  assert.equal((await srv.ok('GET', '/api/raffle')).pool, 2);

  const { winner, picked } = await srv.admin.post('/api/raffle/draw');
  assert.ok(['ANA PRUEBA', 'LUIS PRUEBA'].includes(winner));
  assert.deepEqual(picked, [winner]);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  const pub = await srv.ok('GET', '/api/raffle');
  assert.equal(pub.roll.winner, winner);
  assert.ok(pub.roll.names.includes(winner));
  assert.equal((await srv.admin.call('POST', '/api/raffle/draw')).status, 400); // la tómbola sigue girando

  await srv.admin.post('/api/people/rename', { from: winner, to: 'nombre corregido' });
  assert.deepEqual((await srv.ok('GET', '/api/raffle')).picked, ['NOMBRE CORREGIDO']);
  assert.deepEqual(await srv.admin.post('/api/raffle/remove', { name: 'NOMBRE CORREGIDO' }), { picked: [] });
  await srv.admin.post('/api/people/remove', { name: 'PEDRO PRUEBA' });
  assert.equal((await srv.admin.get('/api/people')).names.length, 2);
  await srv.admin.post('/api/raffle/reset');
  assert.deepEqual((await srv.ok('GET', '/api/raffle')).picked, []);
});

test('desempate del bingo: con dos ganadores, la tómbola elige uno y solo ese queda confirmado', async () => {
  await srv.admin.post('/api/stage', { show: 'bingo' });
  for (let i = 0; i < 75; i++) {
    if (i === 8) await srv.admin.post(`/api/sessions/${sid}/host/publico`); // «Anda al público» después de 8 números
    await srv.admin.post(`/api/sessions/${sid}/host/draw`, {});
  }
  const st = await lives[0].next((m) => m.results.length >= 2);
  assert.ok(st.celebrate);
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/confirmwin`)).status, 400); // empate sin desempatar
  const { winner } = await srv.admin.post('/api/raffle/tiebreak', { sid });
  assert.ok(['ANA PRUEBA', 'NOMBRE CORREGIDO', 'LUIS PRUEBA'].includes(winner));
  assert.equal((await srv.ok('GET', '/api/raffle')).mode, 'tie');
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  const final = await lives[0].next((m) => m.winConfirmed);
  assert.equal(final.results.length, 1);
  assert.equal(final.results[0].name, winner);
});

// ¿Quién quiere ser ganador? (pedido de Cote, 25 nov): el mismo sorteo, para 2 (principal y suplente). Cambiar de juego
// deja el sorteo en blanco: los elegidos de un juego no pasan al otro
test('sorteo de ¿Quién quiere ser ganador?: juego propio y vuelve a El Rosko en blanco', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  let pub = await srv.ok('GET', '/api/raffle');
  assert.equal(pub.game, 'desafio');
  assert.deepEqual(pub.picked, []);
  const { picked } = await srv.admin.post('/api/raffle/draw');
  assert.equal(picked.length, 1);
  assert.deepEqual((await srv.admin.get('/api/sessions/' + sid + '/host/state')).current, { game: 'desafio' }); // «Volver al juego en curso» va al panel del juego
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  pub = await srv.ok('GET', '/api/raffle');
  assert.equal(pub.game, 'rosco');
  assert.deepEqual(pub.picked, []);
});

// Sonido de tómbola en cada tómbola (Cote, 27 dic: «cada vez que hay una tómbola, tiene que tener sonido de tómbola. Taca,
// taca, taca, taca»): el sorteo de concursantes y el desempate, la tómbola de los inscritos (El Festival, El Rosko,
// ¿Quién quiere ser ganador?), el sorteo de pilotos, el sorteo de juegos y la tómbola del ganador de las Trivias
test('todas las tómbolas suenan con sfx.tombola (no con el redoble)', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const rd = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
  const app = rd('app.js');
  assert.match(app, /const tombola = \(on\) =>/);
  assert.match(app, /return \{ unlock, ready, play, roll, tombola, tombolando/);
  assert.match(app, /if \(!sfx\.tombolando\(\)\) sfx\.tombola\(true\); \/\/ sonido de tómbola mientras gira/); // sorteo de juegos
  assert.match(rd('raffle-ui.js'), /sfx\.tombola\(true\)/); // concursantes y desempate
  assert.match(rd('vote-ui.js'), /sfx\.tombola\(true\)/); // inscritos
  assert.match(rd('carrera-ui.js'), /sfx\.tombola\(true\)/); // pilotos
  assert.match(rd('wheel-ui.js'), /sfx\.tombola\(true\)/); // Trivia del Rosko
  assert.match(rd('desafio-ui.js'), /sfx\.tombola\(true\)/); // Trivia del Ganador
  for (const f of ['carrera-ui.js', 'wheel-ui.js', 'desafio-ui.js']) assert.doesNotMatch(rd(f), /sfx\.roll\(true\)/, f);
  assert.doesNotMatch(rd('raffle-ui.js'), /sfx\.play\('ratchet'\)/);
});
