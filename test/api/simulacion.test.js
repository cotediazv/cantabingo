// Arreglos de la gran simulación del 26 nov (150 personas, todos los juegos)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid;
before(async () => {
  srv = await startServer();
  ({ sid } = await srv.openRoom());
  await srv.join(sid, 'ANA', 'PRUEBA');
});
after(async () => { await srv.stop(); });

// Antes, con El Rosko en juego, los otros juegos no partían (409). Desde el 27 dic (Cote: «si yo quiero salir del rosco,
// simplemente voy y elijo otro juego y en teoría se cierra»), otro juego lo cierra y parte
test('con El Rosko en juego, El último en pie parte y cierra El Rosko', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  await srv.admin.post(`/api/wheels/${id}/act`, { action: 'start' }); // El Rosko en juego
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'rueda');
  assert.equal((await srv.admin.call('POST', '/api/enpie/host', { action: 'new' })).status, 200);
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'enpie');
  assert.deepEqual((await srv.ok('GET', '/api/wheel-current')).wheels, []); // El Rosko quedó cerrado
});

test('cualquier paso de El último en pie y de ¿Quién quiere ser ganador? los vuelve a poner en pantalla', async () => {
  await srv.admin.post('/api/enpie/host', { action: 'new' });
  await srv.admin.post('/api/enpie/host', { action: 'next' }); // primera pregunta
  await srv.admin.post('/api/stage', { show: 'qr' });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'qr');
  await srv.admin.post('/api/enpie/host', { action: 'close' }); // el animador sigue desde su panel
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'enpie');
  await srv.admin.post('/api/desafio/host', { action: 'new', player: 'Carla Soto' });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'desafio');
  await srv.admin.post('/api/stage', { show: 'qr' });
  await srv.admin.post('/api/desafio/host', { action: 'next' }); // primera pregunta
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'desafio');
});

test('/sala y /animador entran directo a su vista, sin el aviso de cambio de dirección que dibujaba la portada', async () => {
  for (const [path, hash] of [['/sala', '#/master/movil'], ['/animador', '#/animador']]) {
    const html = await (await fetch(srv.url + path)).text();
    assert.ok(html.includes(`history.replaceState(null, "", location.pathname + location.search + "${hash}")`), path);
    assert.ok(!html.includes(`location.replace(location.pathname + location.search + "${hash}")`), path);
  }
});
