// Canal 24/7 de prueba (Cote por Duet, 30 dic): una señal para todos los locales, que se interviene en lo macro (global)
// o en cada local («árbol por rama»)
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
after(async () => { if (srv) await srv.stop(); });

test('canal: programación por defecto, intervención global y por local', async () => {
  srv = await startServer();
  let k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'programacion'); assert.equal(k.rama, 'global'); assert.equal(k.video, '/vertical/kennedy-h.mp4');
  // en lo macro: todos los locales pasan a la señal en vivo de Kennedy
  await srv.admin.post('/api/canal', { global: 'vivo:kennedy' });
  const f = await srv.ok('GET', '/api/canal/frida');
  assert.equal(f.fuente, 'vivo'); assert.equal(f.senal, 'kennedy'); assert.match(f.hls, /\/manifest\/video\.m3u8$/);
  // en lo local: Tobalaba vuelve a su programación sin tocar a los demás
  await srv.admin.post('/api/canal', { local: 'tobalaba', fuente: 'programacion' });
  const t = await srv.ok('GET', '/api/canal/tobalaba');
  assert.equal(t.fuente, 'programacion'); assert.equal(t.rama, 'local');
  k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'vivo');
  // sin moderador no se interviene; fuente desconocida, rechazada
  assert.equal((await srv.call('POST', '/api/canal', { global: 'programacion' })).status, 401);
  assert.equal((await srv.admin.call('POST', '/api/canal', { global: 'otra' })).status, 400);
  // la página responde
  const r = await fetch(`${srv.url}/canal`); assert.equal(r.status, 200);
});
