// Sorteo de concursantes (para El Rosco) y desempate del bingo. Desde el 1 ene, solo entre los inscritos (Cote: «No por
// sorteo así a cualquiera»).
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

test('sorteo de concursantes: solo inscritos conectados (nunca a cualquiera), corregir nombre, quitar y reiniciar', async () => {
  const people = await srv.admin.get('/api/people');
  assert.deepEqual(people.names, ['ANA PRUEBA', 'LUIS PRUEBA', 'PEDRO PRUEBA']);
  assert.deepEqual(people.connected, ['ANA PRUEBA', 'LUIS PRUEBA']);
  assert.equal((await srv.ok('GET', '/api/raffle')).pool, 2);

  // Sin inscritos no se sortea entre todos los conectados (Cote, 1 ene: «todos los juegos eran con inscripción voluntaria.
  // No por sorteo así a cualquiera»): el servidor pide abrir la inscripción y no elige a nadie
  const sin = await srv.admin.call('POST', '/api/raffle/draw');
  assert.equal(sin.status, 400); assert.match(sin.body.error, /No hay inscritos: abre la inscripción/);
  let pub = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(pub.picked, []); assert.equal(pub.roll, null);

  // Se inscriben los tres; PEDRO no tiene el celular abierto: no entra
  await srv.admin.post('/api/raffle/signup', { on: true });
  for (const p of [ana, luis, pedro]) await srv.ok('POST', '/api/raffle/join', { sid, token: p.token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  const { winner, picks, picked } = await srv.admin.post('/api/raffle/draw');
  assert.deepEqual([...picks].sort(), ['ANA PRUEBA', 'LUIS PRUEBA']);
  assert.deepEqual(picked, picks); assert.ok(picks.includes(winner));
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  pub = await srv.ok('GET', '/api/raffle');
  for (const n of picks) assert.equal(pub.confirm[n], 'ok'); // se inscribieron: confirmados al salir
  assert.equal(pub.roll, null); // sin la tómbola de todos los conectados
  // ya salieron los inscritos conectados: tampoco cae a PEDRO ni a nadie más; pide reabrir
  const otra = await srv.admin.call('POST', '/api/raffle/draw');
  assert.equal(otra.status, 400); assert.match(otra.body.error, /No quedan inscritos por sortear: reabre la inscripción/);
  assert.deepEqual((await srv.ok('GET', '/api/raffle')).picked, picked);
  await srv.admin.post('/api/raffle/remove', { name: picks.find((n) => n !== winner) });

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
  assert.equal((await srv.admin.call('POST', '/api/raffle/draw')).status, 400); // sin inscritos, no sortea a cualquiera
  await srv.admin.post('/api/raffle/signup', { on: true });
  await srv.ok('POST', '/api/raffle/join', { sid, token: luis.token });
  await srv.admin.post('/api/raffle/signup', { on: false });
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

// Sin el botón «Sortear entre todos los conectados» (Cote, 1 ene: «habíamos dejado que los roscos, que todos los juegos eran
// con inscripción voluntaria. No por sorteo así a cualquiera»): ni en el panel web (también el modo animador, que usa el
// mismo panel) ni en /cc; sin inscritos, el botón verde (clase paso) reabre la inscripción, y las instrucciones lo dicen
test('paneles del sorteo: sin «Sortear entre todos los conectados»; sin inscritos, el botón verde reabre la inscripción', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const rd = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
  const ui = rd('raffle-ui.js'); const cc = rd('cc.html'); const app = rd('app.js');
  for (const [f, t] of [['raffle-ui.js', ui], ['cc.html', cc], ['app.js', app], ['animador-ui.js', rd('animador-ui.js')]]) {
    assert.doesNotMatch(t, /ortear entre todos los conectados/i, f);
    assert.doesNotMatch(t, /sin inscripciones\)/, f);
  }
  assert.doesNotMatch(ui, /api\('POST', '\/api\/raffle\/draw', \{ all: true \}\)/);
  // el botón verde de siempre (#rf-draw, clase paso) pasa a reabrir la inscripción
  assert.match(ui, /id="rf-draw">📲 Abrir inscripciones</);
  assert.match(ui, /`📲 \$\{ins\.length \? 'No quedan inscritos' : 'Nadie se inscribió'\}: reabrir inscripciones`/);
  assert.match(cc, /o\.main = btn\(r\.signupAt \? '📲 ' \+ \(ins\.length \? 'No quedan inscritos' : 'Nadie se inscribió'\) \+ ': reabrir inscripciones' : '📲 Abrir inscripciones', 'inscOn', '', 'big primary paso'\)/);
  // instrucciones del panel y de los celulares
  for (const t of [app, cc]) { assert.doesNotMatch(t, /Si nadie se inscribe, sorteo entre todos los conectados/); assert.match(t, /Si nadie se inscribe, reabrimos la inscripción\./); }
  assert.doesNotMatch(rd('gameintro.js'), /entre los conectados/);
});
