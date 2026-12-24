// La voz del conejo por la pantalla (Cote por Code 0, 24 dic: «No suena en la tele»; «que por el sistema salga mi voz,
// independiente de dónde yo esté y de con qué red esté conectado»): el servidor pasa solo el saludo de WebRTC (oferta y
// respuesta) y da los servidores para conectar; con CF_TURN_KEY_ID y CF_TURN_KEY_TOKEN, el TURN de Cloudflare.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer } = require('../helpers');

const SDP = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n';

test('voz del conejo: sin TURN configurado, solo el STUN de Google', async () => {
  const srv = await startServer();
  try {
    const r = await srv.ok('GET', '/api/conejo/ice');
    assert.equal(r.turn, false);
    assert.deepEqual(r.iceServers, [{ urls: 'stun:stun.l.google.com:19302' }]);
  } finally { await srv.stop(); }
});

test('voz del conejo: con TURN, pide credenciales a Cloudflare y las reusa', async () => {
  let pedidos = 0; let auth = ''; let ruta = '';
  const cf = http.createServer((req, res) => {
    pedidos++; auth = req.headers.authorization; ruta = req.url;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ iceServers: [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' }] }));
  });
  await new Promise((r) => cf.listen(0, r));
  const srv = await startServer({ env: { CF_TURN_KEY_ID: 'llave1', CF_TURN_KEY_TOKEN: 'secreto-prueba', CF_TURN_API: `http://localhost:${cf.address().port}/v1/turn/keys` } });
  try {
    const r = await srv.ok('GET', '/api/conejo/ice');
    assert.equal(r.turn, true);
    assert.equal(r.iceServers.length, 2);
    assert.equal(r.iceServers[1].username, 'u');
    assert.equal(auth, 'Bearer secreto-prueba');
    assert.equal(ruta, '/v1/turn/keys/llave1/credentials/generate-ice-servers');
    await srv.ok('GET', '/api/conejo/ice');
    assert.equal(pedidos, 1); // reusa las credenciales
  } finally { await srv.stop(); cf.close(); }
});

test('voz del conejo: oferta del celular, respuesta de la pantalla de la voz y aviso de que suena', async () => {
  const srv = await startServer();
  try {
    const { v } = await srv.admin.get('/api/conejo/enlace');
    // el permiso de la tele solo sirve para la voz: no es una sesión de moderador ni hace hablar al conejo
    assert.equal((await srv.call('GET', '/api/me', undefined, { headers: { 'x-admin': v } })).body.admin, false);
    assert.equal((await srv.call('GET', '/api/deco', undefined, { headers: { 'x-admin': v } })).status, 401);
    assert.equal((await srv.call('POST', '/api/conejo/oferta', { id: 'cel1', sdp: SDP }, { headers: { 'x-admin': v } })).status, 401);
    // y una sesión de moderador no sirve como permiso de la tele
    const malo = srv.sse(`/api/conejo/vivo?voz=${encodeURIComponent(srv.adminToken())}&p=mod`); await malo.next();
    // sin la clave del animador no se puede mandar la voz ni pedir el enlace de la tele
    assert.equal((await srv.call('POST', '/api/conejo/oferta', { id: 'cel1', sdp: SDP })).status, 401);
    assert.equal((await srv.call('GET', '/api/conejo/enlace')).status, 401);
    // una pantalla sin el permiso no recibe la voz
    const falsa = srv.sse('/api/conejo/vivo?voz=1&p=falsa'); await falsa.next();
    // sin pantalla marcada para la voz, el celular sabe que no hay dónde sonar
    const obs = srv.sse('/api/conejo/vivo'); await obs.next();
    const sin = await srv.admin.call('POST', '/api/conejo/oferta', { id: 'cel1', sdp: SDP });
    assert.equal(sin.status, 409);
    const tv = srv.sse(`/api/conejo/vivo?voz=${encodeURIComponent(v)}&p=tv1`); await tv.next();
    assert.equal((await srv.admin.call('POST', '/api/conejo/oferta', { id: 'cel1', sdp: 'nada' })).status, 400);
    const o = await srv.admin.post('/api/conejo/oferta', { id: 'cel1', sdp: SDP });
    assert.equal(o.pantallas, 1);
    const m = await tv.next((x) => x.s === 'oferta');
    assert.equal(m.n, o.n); assert.equal(m.sdp, SDP);
    let r = await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`);
    assert.equal(r.sdp, null); assert.equal(r.vigente, true);
    // una pantalla que no es la de la voz no puede responder
    assert.equal((await srv.call('POST', '/api/conejo/respuesta', { n: o.n, p: 'otra', v, sdp: SDP })).status, 404);
    await srv.ok('POST', '/api/conejo/respuesta', { n: o.n, p: 'tv1', v, sdp: SDP + 'a=respuesta\r\n' });
    assert.equal((await srv.call('POST', '/api/conejo/respuesta', { n: o.n, p: 'tv1', v, sdp: SDP })).status, 409); // una sola vez
    r = await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`);
    assert.match(r.sdp, /a=respuesta/); assert.equal(r.pide, false);
    assert.equal(r.sonando, false); // el celular sigue sonando hasta que la tele avise
    assert.equal((await srv.call('POST', '/api/conejo/sonando', { n: o.n, p: 'tv1', sonando: true })).status, 404); // sin permiso
    await srv.ok('POST', '/api/conejo/sonando', { n: o.n, p: 'tv1', v, sonando: true, jb: 37.6 });
    r = await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`);
    assert.equal(r.sonando, true);
    assert.equal(r.jb, 38); // el búfer de la tele llega al celular para mostrar el retraso (24 dic)
    // otra pestaña u OBS que se abre no corta la voz
    const obs2 = srv.sse('/api/conejo/vivo?fondo=transparente'); await obs2.next();
    r = await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`);
    assert.equal(r.pide, false);
    // se recarga la tele: el celular debe volver a ofrecer
    await tv.close(); await new Promise((res) => setTimeout(res, 100));
    r = await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`);
    assert.equal(r.pide, true);
    await obs.close(); await obs2.close(); await falsa.close(); await malo.close();
  } finally { await srv.stop(); }
});

test('voz del conejo: dos celulares a la vez, el que tiene la voz la conserva', async () => {
  const srv = await startServer();
  try {
    const { v } = await srv.admin.get('/api/conejo/enlace');
    const tv = srv.sse(`/api/conejo/vivo?voz=${encodeURIComponent(v)}&p=tv1`); await tv.next();
    const o = await srv.admin.post('/api/conejo/oferta', { id: 'cel1', sdp: SDP });
    await srv.ok('POST', '/api/conejo/respuesta', { n: o.n, p: 'tv1', v, sdp: SDP });
    // el primero está conectado y callado: el segundo no puede quitarle la voz ni la boca
    const b = await srv.admin.call('POST', '/api/conejo/oferta', { id: 'cel2', sdp: SDP });
    assert.equal(b.status, 409);
    assert.equal((await srv.admin.call('POST', '/api/conejo/boca', { id: 'cel2', habla: true, nivel: 0.5 })).status, 409);
    // el primero sigue vivo (avisa) y sigue siendo el dueño
    assert.equal((await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`)).vigente, true);
    assert.equal((await srv.admin.call('POST', '/api/conejo/oferta', { id: 'cel2', sdp: SDP })).status, 409);
    // el primero suelta: ahora entra el segundo
    await srv.admin.post('/api/conejo/soltar', { id: 'cel1' });
    const o2 = await srv.admin.post('/api/conejo/oferta', { id: 'cel2', sdp: SDP });
    assert.ok(o2.n > o.n);
    assert.equal((await srv.ok('GET', `/api/conejo/respuesta?id=cel1&n=${o.n}`)).vigente, false);
    await tv.close();
  } finally { await srv.stop(); }
});
