// Salir de un juego sin que nada quede trabado (Cote, 27 dic, tras El Rosko trabado en Frida: se cargó un rosko nuevo
// encima del que estaba en juego y la pantalla quedó pegada hasta cerrar la sala).
// Palabras de Cote: «si yo quiero salir del rosco, simplemente voy y elijo otro juego y en teoría se cierra»; «tiene que
// haber un pop-up que advierta, seguro que quiere salir del juego, esto va a borrar el juego»; «la idea es que no se vuelva
// a trabar».
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => {
  srv = await startServer();
  await srv.openRoom();
});
after(async () => { await srv.stop(); });

// Un rosko empezado (en juego): sin ganador y con el reloj corriendo
const roscoEnJuego = async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  await srv.admin.post(`/api/wheels/${id}/act`, { action: 'start' });
  return id;
};
const roskos = async () => (await srv.ok('GET', '/api/wheel-current')).wheels;

test('no se puede cargar un rosko nuevo encima de uno en juego, y el sorteo no lo ofrece', async () => {
  await roscoEnJuego();
  const r = await srv.admin.call('POST', '/api/wheels', { players: ['carla', 'dani'], letters: 'ABCDE' });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /El Rosko ya está en juego/);
  assert.equal((await roskos()).length, 1); // sigue el mismo, no hay uno nuevo
  assert.equal((await srv.ok('GET', '/api/raffle')).roscoEnJuego, true);
  // el panel del sorteo (plataforma y /cc) no muestra «Cargar El Rosko» con un rosko en juego
  const ui = await (await fetch(`${srv.url}/raffle-ui.js`)).text();
  assert.ok(ui.includes("$('#rf-create').hidden = true; $('#rf-alt').hidden = true;"));
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(cc.includes("(r.roscoEnJuego ? btn('Volver a ' + GN + ' en juego', 'goRosco', '', 'big primary paso') :"));
  assert.ok(cc.includes("var GN = r.frida ? 'La Corona de Frida' : 'El Rosko';")); // «Volver a El Rosko en juego» (sala mexicana: La Corona de Frida, 1 ene)
  assert.ok(cc.includes('if (picked.length >= 2 && !full && !bt && !r.roscoEnJuego && !toR)')); // (con los tres botones, el verde ya carga; Cote, 1 ene)
  // terminado (aquí: borrado), se puede cargar otro
  await srv.admin.post('/api/juego/salir', {});
  assert.equal((await srv.ok('GET', '/api/raffle')).roscoEnJuego, false);
  assert.equal((await srv.admin.call('POST', '/api/wheels', { players: ['carla', 'dani'], letters: 'ABCDE' })).status, 200);
  await srv.admin.post('/api/juego/salir', {});
  for (const w of await roskos()) await srv.admin.del(`/api/wheels/${w.id}`);
});

test('el panel sabe qué juego tiene una partida en curso, y «salir» la borra', async () => {
  assert.deepEqual((await srv.admin.get('/api/gamedraw')).enCurso, []);
  await roscoEnJuego();
  assert.deepEqual((await srv.admin.get('/api/gamedraw')).enCurso, ['rosco']);
  // elegir El Rosko mismo no lo borra (keep)
  assert.deepEqual((await srv.admin.post('/api/juego/salir', { keep: 'rosco' })).borrados, []);
  assert.equal((await roskos()).length, 1);
  const r = await srv.admin.post('/api/juego/salir', { keep: 'carrera' });
  assert.deepEqual(r.borrados, ['rosco']);
  assert.deepEqual(r.enCurso, []);
  assert.deepEqual(await roskos(), []);
  assert.equal((await srv.call('POST', '/api/juego/salir', {})).status, 401); // solo el moderador
});

test('elegir otro juego (Manual) cierra El Rosko a medias y la pantalla ya no queda trabada', async () => {
  await roscoEnJuego();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
  assert.deepEqual(await roskos(), []);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'voto');
  assert.deepEqual((await srv.admin.get('/api/gamedraw')).enCurso, []);
});

test('Por sorteo: «Iniciar sorteo de juegos» cierra El Rosko a medias (antes respondía «El Rosko está en juego»)', async () => {
  await roscoEnJuego();
  await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
  const r = await srv.admin.call('POST', '/api/gamedraw/ready');
  assert.equal(r.status, 200);
  assert.deepEqual(await roskos(), []);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'juego');
});

test('Por votación: la presentación cierra El Rosko a medias (antes respondía «El Rosko está en juego»)', async () => {
  await roscoEnJuego();
  await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
  assert.equal((await srv.admin.call('POST', '/api/gamevote/intro')).status, 200);
  assert.deepEqual(await roskos(), []);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'votojuego');
  await srv.admin.post('/api/gamevote/reset');
});

test('ningún botón que cambie la pantalla borra El Rosko en juego sin el aviso (GC Master, bingo, karaoke): solo /api/juego/salir', async () => {
  await roscoEnJuego();
  for (const show of ['karaoke', 'bingo', 'voto', 'desafio']) {
    assert.equal((await srv.admin.call('POST', '/api/stage', { show })).status, 409, show);
    assert.equal((await srv.ok('GET', '/api/stage')).show, 'rueda');
    assert.equal((await roskos()).length, 1, show);
  }
  await srv.admin.post('/api/juego/salir', { keep: '' });
  assert.deepEqual(await roskos(), []);
  assert.equal((await srv.admin.call('POST', '/api/stage', { show: 'bingo' })).status, 200);
});

test('vale para todos los juegos: una partida a medias de otro juego también se avisa y se borra', async () => {
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/desafio/host', { action: 'new', player: 'Carla Soto' });
  assert.deepEqual((await srv.admin.get('/api/gamedraw')).enCurso, ['desafio']);
  await srv.admin.post('/api/gamedraw/free', { game: 'desafio' }); // el mismo juego: sigue la partida
  assert.equal((await srv.admin.get('/api/desafio/host')).phase, 'intro');
  await srv.admin.post('/api/gamedraw/free', { game: 'bingo' }); // otro juego: se borra
  assert.equal((await srv.admin.get('/api/desafio/host')).phase, 'setup');
  assert.deepEqual((await srv.admin.get('/api/gamedraw')).enCurso, []);
});

test('el aviso «¿Seguro que quieres salir del juego?» está en el panel, en la votación y en /cc', async () => {
  const Q = '¿Seguro que quieres salir del juego? Esto va a borrar el juego en curso: ';
  const app = await (await fetch(`${srv.url}/app.js`)).text();
  assert.ok(app.includes(`confirm(\`${Q}\${window.yJoin(nm)}.\`)`));
  assert.ok(app.includes("if (!(await window.salirDelJuego(el.dataset.game))) return;")); // menú de juegos
  assert.ok(app.includes("if (!(await window.salirDelJuego(''))) { b.disabled = false; return; }")); // iniciar sorteo de juegos
  const gv = await (await fetch(`${srv.url}/gamevote-ui.js`)).text();
  assert.equal(gv.split("!(await window.salirDelJuego(''))").length - 1, 3); // presentación (botón y al entrar) e iniciar votación
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(cc.includes(`window.confirm('${Q}' + yJoin(nm) + '.')`));
  assert.ok(cc.includes('salirJuego(k, function () { gameGo(k); });'));
  assert.equal(cc.split("salirJuego('', ").length - 1, 4); // iniciar sorteo, iniciar votación, presentación (botón y al entrar)
});

test('un doble toque en «Cargar El Rosko» deja un solo rosko: el nuevo borra los anteriores sin empezar (consejo KRB)', async () => {
  for (const w of await roskos()) await srv.admin.del(`/api/wheels/${w.id}`);
  const a = await srv.admin.post('/api/wheels', { players: ['carla', 'dani'], letters: 'ABCDE' });
  const b = await srv.admin.post('/api/wheels', { players: ['carla', 'dani'], letters: 'ABCDE' });
  assert.deepEqual((await roskos()).map((w) => w.id), [b.id]);
  assert.notEqual(a.id, b.id);
  const ui = await (await fetch(`${srv.url}/raffle-ui.js`)).text();
  assert.ok(ui.includes('if (window.rfLoading) return;'));
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(cc.includes('A.loadRosco = function () { if (rfLoading) return;'));
  await srv.admin.del(`/api/wheels/${b.id}`);
});

test('sin conexión, el panel no sigue (nunca se borra una partida sin el aviso)', async () => {
  const app = await (await fetch(`${srv.url}/app.js`)).text();
  assert.ok(app.includes("if (!g) { toast('Sin conexión, prueba de nuevo'); return false; }"));
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(cc.includes("if (err || !g) { toast('Sin conexión, prueba de nuevo'); return; }"));
});

test('con un rosko en juego, el sorteo lleva de vuelta al rosko (el panel nunca queda sin salida)', async () => {
  const ui = await (await fetch(`${srv.url}/raffle-ui.js`)).text();
  assert.ok(ui.includes('`Volver a ${G.name} en juego`') && ui.includes('location.hash = `#/ruedactl/${w.id}`'));
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.ok(cc.includes("btn('Volver a ' + GN + ' en juego', 'goRosco'") && cc.includes("A.goRosco = function () { go('#/rosco'); };"));
});
