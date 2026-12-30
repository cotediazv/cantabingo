// Canal 24/7 de prueba (Cote por Duet, 30 dic): una señal para todos los locales, que se interviene en lo macro (global)
// o en cada local («árbol por rama»), y que pasa los videos que Cote deja en una carpeta de Drive
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer } = require('../helpers');

const VIDEO = Buffer.alloc(2048, 7);
let lista = { ok: true, carpetas: { general: [{ id: 'a1', nombre: '01 intro.mp4', bytes: 2048, cambio: 1 }, { id: 'b2', nombre: '02 show.mp4', bytes: 2048, cambio: 1 }], kennedy: [], frida: [{ id: 'f9', nombre: 'frida.mp4', bytes: 2048, cambio: 5 }], tobalaba: [] } };
const mock = http.createServer((req, res) => {
  if (req.url.startsWith('/lista')) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(lista)); }
  if (req.url.startsWith('/dl')) { res.setHeader('content-type', 'video/mp4'); return res.end(VIDEO); }
  res.statusCode = 404; res.end();
});
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });

test('canal: sin carpeta, video del local; intervención global y por local', async () => {
  const srv = await startServer(); srvs.push(srv);
  let k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'programacion'); assert.equal(k.rama, 'global'); assert.equal(k.video, '/vertical/kennedy-h.mp4');
  await srv.admin.post('/api/canal', { global: 'vivo:kennedy' });
  const f = await srv.ok('GET', '/api/canal/frida');
  assert.equal(f.fuente, 'vivo'); assert.equal(f.senal, 'kennedy'); assert.match(f.hls, /\/manifest\/video\.m3u8$/);
  await srv.admin.post('/api/canal', { local: 'tobalaba', fuente: 'programacion' });
  const t = await srv.ok('GET', '/api/canal/tobalaba');
  assert.equal(t.fuente, 'programacion'); assert.equal(t.rama, 'local');
  k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'vivo');
  assert.equal((await srv.call('POST', '/api/canal', { global: 'programacion' })).status, 401);
  assert.equal((await srv.admin.call('POST', '/api/canal', { global: 'otra' })).status, 400);
  assert.equal((await srv.admin.call('POST', '/api/canal', { driveUrl: 'https://otra.cosa/exec' })).status, 400);
  assert.equal((await fetch(`${srv.url}/canal`)).status, 200);
});

test('canal: videos de la carpeta de Drive, bajados una vez y en orden', async () => {
  await new Promise((r) => mock.listen(0, r));
  const base = `http://localhost:${mock.address().port}`;
  const srv = await startServer({ env: { CANAL_DRIVE_TEST: '1', CANAL_DESCARGA: `${base}/dl?id=` } }); srvs.push(srv);
  await srv.admin.post('/api/canal', { driveUrl: `${base}/lista` });
  await srv.admin.post('/api/canal/actualizar');
  const k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'carpeta'); assert.deepEqual(k.lista.map((x) => x.nombre), ['01 intro.mp4', '02 show.mp4']);
  const v = await fetch(srv.url + k.lista[0].url); assert.equal(v.status, 200); assert.equal((await v.arrayBuffer()).byteLength, 2048);
  // Frida con su propia carpeta (rama local)
  await srv.admin.post('/api/canal', { local: 'frida', fuente: 'carpeta:frida' });
  const f = await srv.ok('GET', '/api/canal/frida');
  assert.equal(f.rama, 'local'); assert.deepEqual(f.lista.map((x) => x.nombre), ['frida.mp4']);
  // Kennedy pide su carpeta, que está vacía: vuelve al video del local
  await srv.admin.post('/api/canal', { local: 'kennedy', fuente: 'carpeta:kennedy' });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).fuente, 'programacion');
  // Se saca un video de la carpeta: deja de salir
  lista = { ok: true, carpetas: { general: [lista.carpetas.general[1]], kennedy: [], frida: [], tobalaba: [] } };
  await srv.admin.post('/api/canal/actualizar');
  assert.deepEqual((await srv.ok('GET', '/api/canal/tobalaba')).lista.map((x) => x.nombre), ['02 show.mp4']);
});
