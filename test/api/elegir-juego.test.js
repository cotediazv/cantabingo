// Correcciones de Cote del 26 dic en Elegir el juego y en el tablero de espera:
// 1) «Que el sorteo sea de una vez por vez»: sin «¿Cuántos juegos vamos a sortear?»; cada sorteo da un juego, sin límite.
// 2) «Agregar karaoke, lo lleva a la sesion de gc light del local en que se encuentre, una vez ahi un boton volver al juego».
// 3) Tablero con la sala abierta: «Agregar juegos… como en el GC».
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, ROOT } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });
const pub = (f) => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8');

test('sorteo de uno en uno: sin total fijado, cada sorteo da un juego y siempre se puede sortear otro', async () => {
  const { project, sid } = await srv.openRoom({ theme: 'tobalaba' });
  await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
  let g = await srv.ok('GET', '/api/gamedraw');
  assert.equal(g.total, 1);
  // ya no se pregunta cuántos juegos se van a sortear
  assert.equal((await srv.admin.call('POST', '/api/gamedraw/total', { total: 3 })).status, 404);
  for (let i = 1; i <= 8; i++) {
    g = await srv.admin.post('/api/gamedraw/ready');
    assert.ok(g.ready, `el ${i}.º sorteo se puede iniciar`);
    g = await srv.admin.post('/api/gamedraw');
    assert.equal(g.list.length, i); // un juego por cada vez que se aprieta
    assert.equal(g.total, i + 1); // y siempre queda el siguiente
    assert.ok(!g.ready);
  }
  assert.equal((await srv.ok('GET', '/api/gamedraw')).total, 9);
  // el panel, /cc y la pantalla liviana ya no muestran la pregunta ni los casilleros con candado
  assert.doesNotMatch(pub('app.js'), /Cuántos juegos vamos a sortear/);
  assert.doesNotMatch(pub('cc.html'), /Cuántos juegos vamos a sortear|gamedraw\/total/);
  assert.doesNotMatch(pub('app.js'), /\(de \$\{g\.total\}\)/);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  await srv.admin.del(`/api/projects/${project.id}`);
});

test('Manual › Karaoke: lleva a la sala light del local de la sala abierta, con «Volver al juego»', async () => {
  const { project, sid } = await srv.openRoom({ theme: 'frida' });
  // el local de la sala abierta es el de la sala light a la que lleva el karaoke
  assert.equal((await srv.ok('GET', '/api/gamedraw')).venue, 'frida');
  const l = await srv.ok('GET', '/api/light?local=frida');
  assert.equal(l.open, true);
  assert.equal(l.salaHoy, true);
  // el animador (su sesión sirve para los paneles) maneja los botones del GC Light de ese local
  await srv.admin.post('/api/animador/clave', { clave: 'mesa-larga' });
  const { token } = await srv.ok('POST', '/api/animador/login', { clave: 'mesa-larga' });
  const r = await srv.call('POST', '/api/light/stage', { show: 'karaoke', local: 'frida' }, { headers: { 'x-admin': token } });
  assert.equal(r.status, 200);
  assert.equal((await srv.ok('GET', '/api/light?local=frida')).stage, 'karaoke');
  // y «JUEGO EN VIVO» devuelve el GC a la sala de juegos
  await srv.call('POST', '/api/light/stage', { show: 'sala', local: 'frida' }, { headers: { 'x-admin': token } });
  assert.equal((await srv.ok('GET', '/api/light?local=frida')).sala, true);
  // la pantalla de la sala de juegos no cambia
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'qr');
  // plataforma (también /animador): Karaoke en la lista Manual, al panel de la sala light del local; ahí «Volver al juego»
  const app = pub('app.js');
  assert.match(app, /data-kar-light/);
  assert.match(app, /el\.href = `#\/karaokectl\/\$\{g\.venue\}`/);
  assert.match(app, /🎮 Volver al juego/);
  assert.match(pub('styles.css'), /\.games-nav:not\(\.g-free\) \.g-games > \.g-kar \{ display: none; \}/);
  // /cc (iPad viejo): lo mismo
  const cc = pub('cc.html');
  assert.match(cc, /'goLuz'/);
  assert.match(cc, /views\.luz = function/);
  assert.match(cc, /'backJuego'/);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  await srv.admin.del(`/api/projects/${project.id}`);
});

test('tablero de espera: con la sala recién abierta, los juegos como en el GC', async () => {
  const { project, sid } = await srv.openRoom({ theme: 'kennedy' });
  const st = await srv.ok('GET', '/api/stage');
  assert.equal(st.show, 'qr');
  assert.equal(st.invita, true); // la espera al abrir la sala: el GC muestra la franja con los juegos
  // el tablero usa la misma lista de juegos que el GC
  assert.match(pub('bingo-gc.js'), /window\.SALA_JUEGOS = \[/);
  assert.match(pub('bingo-gc.js'), /const juegos = window\.SALA_JUEGOS;/);
  assert.match(pub('board-full.js'), /views\.qrFull = async \(invita = false\)/);
  assert.match(pub('app.js'), /show === 'invita'\) stop = await views\.qrFull\(true\)/);
  // todos los juegos de la sala, también Las 500 Millas, y siempre que está la pantalla «Sala de juegos» con el QR: al abrir la
  // sala, con el QR puesto a mano (tablero y cartel grande del GC) y en la espera del bingo (Cote, 27 dic)
  assert.match(pub('bingo-gc.js'), /window\.SALA_JUEGOS = \['Bingo', 'El Rosko', 'El Festival', 'El objeto más extraño', '¿Quién quiere ser ganador\?', 'Las 500 Millas'\]/);
  assert.match(pub('board-full.js'), /const juegos = window\.SALA_JUEGOS \|\| \[\];/);
  assert.match(pub('board-full.js'), /fb-idle fb-invita fb-espera[\s\S]*fb-idle-games/);
  assert.match(pub('bingo-gc.js'), /gc-big-games">\$\{window\.SALA_JUEGOS\.map/);
  await srv.admin.post('/api/stage', { show: 'qr' });
  assert.equal((await srv.ok('GET', '/api/stage')).invita, false);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  await srv.admin.del(`/api/projects/${project.id}`);
});
