// Canal 24/7 de prueba (Cote por Duet, 30 dic): una señal para todos los locales, que se interviene en lo macro (global)
// o en cada local («árbol por rama»), y que pasa los videos que Cote deja en una carpeta de Drive
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, ADMIN } = require('../helpers');

const VIDEO = Buffer.alloc(2048, 7);
let lista = { ok: true, carpetas: { general: [{ id: 'a1', nombre: '01 intro.mp4', bytes: 2048, cambio: 1 }, { id: 'b2', nombre: '02 show.mp4', bytes: 2048, cambio: 1 }], kennedy: [], frida: [{ id: 'f9', nombre: 'frida.mp4', bytes: 2048, cambio: 5 }], tobalaba: [] } };
const mock = http.createServer((req, res) => {
  if (req.url.startsWith('/lista')) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(lista)); }
  if (req.url.startsWith('/dl')) {
    res.setHeader('content-type', 'video/mp4'); res.setHeader('accept-ranges', 'bytes');
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    if (m) { const a = Number(m[1]); const b = m[2] ? Number(m[2]) : VIDEO.length - 1; res.statusCode = 206; res.setHeader('content-range', `bytes ${a}-${b}/${VIDEO.length}`); return res.end(VIDEO.subarray(a, b + 1)); }
    return res.end(VIDEO);
  }
  if (req.url.startsWith('/vista?id=sub1')) { // subcarpeta «otra carpeta»: un video y una subcarpeta cerrada
    res.setHeader('content-type', 'text/html');
    return res.end('<div class="flip-entry" id="entry-s1v"><a href="https://drive.google.com/file/d/s1v/view"><div class="flip-entry-title">3 mix 720.mp4</div></a></div>' +
      '<div class="flip-entry" id="entry-cerr"><a href="https://drive.google.com/drive/folders/cerr"><div class="flip-entry-title">privada</div></a></div>');
  }
  if (req.url.startsWith('/vista?id=cerr')) { res.statusCode = 403; return res.end(); }
  if (req.url.startsWith('/vista')) {
    res.setHeader('content-type', 'text/html');
    return res.end('<div class="flip-entry" id="entry-zz2"><a href="https://drive.google.com/file/d/zz2/view"><div class="flip-entry-title">2 cierre.mp4</div></a></div>' +
      '<div class="flip-entry" id="entry-sub1"><a href="https://drive.google.com/drive/folders/sub1"><div class="flip-entry-title">otra carpeta</div></a></div>' +
      '<div class="flip-entry" id="entry-mix1"><a href="https://drive.google.com/file/d/mix1/view"><div class="flip-entry-title">1 Mix largo.mp4</div></a></div>');
  }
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
  assert.equal(f.fuente, 'vivo'); assert.equal(f.senal, 'kennedy'); assert.match(f.hls, /\/manifest\/video\.m3u8$/); assert.match(f.whep, /\/webRTC\/play$/); // vivo inmediato por WebRTC (31 dic)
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
  const srv = await startServer({ env: { CANAL_DRIVE_TEST: '1', CANAL_DESCARGA: `${base}/dl?id=`, CANAL_VISTA: `${base}/vista?id=` } }); srvs.push(srv);
  await srv.admin.post('/api/canal', { driveUrl: `${base}/lista` });
  await srv.admin.post('/api/canal/actualizar');
  const k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'carpeta'); assert.deepEqual(k.lista.map((x) => x.nombre), ['01 intro.mp4', '02 show.mp4']);
  // el video se pide directo a Drive (redirección) y llega por partes (streaming)
  const v = await fetch(srv.url + k.lista[0].url); assert.equal(v.status, 200); assert.equal((await v.arrayBuffer()).byteLength, 2048);
  const p = await fetch(srv.url + k.lista[0].url, { headers: { range: 'bytes=0-99' } });
  assert.equal(p.status, 206); assert.equal((await p.arrayBuffer()).byteLength, 100);
  // solo videos de la carpeta
  assert.equal((await fetch(`${srv.url}/canal-video/otro`)).status, 404);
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

test('canal: el enlace de la carpeta de Drive basta (sin script): sus videos, en orden', async () => {
  const srv = srvs[1];
  await srv.admin.post('/api/canal', { driveUrl: 'https://drive.google.com/drive/folders/1u95z27dq7V2WPQGW0Wp76z0YD6lyS2iz?usp=sharing' });
  await srv.admin.post('/api/canal/actualizar');
  const t = await srv.ok('GET', '/api/canal/tobalaba');
  // también lee las subcarpetas (Cote, 31 dic: «que lea todas las subcarpetas»); una cerrada no frena el resto
  assert.deepEqual(t.lista.map((x) => x.nombre), ['1 Mix largo.mp4', '2 cierre.mp4', 'otra carpeta/3 mix 720.mp4']);
});

test('canal: tv.krbstage.cl a secas abre el canal de Kennedy', async () => {
  const srv = srvs[0];
  const r = await new Promise((ok, ko) => http.get(`${srv.url}/`, { headers: { host: 'tv.krbstage.cl' } }, (x) => { x.resume(); ok(x); }).on('error', ko));
  assert.equal(r.statusCode, 302); assert.equal(r.headers.location, '/canal?l=kennedy');
});

// Copia automática Drive → R2 (Cote por Duet, 31 dic): lo nuevo de la carpeta se prepara para streaming (índice al
// principio, misma calidad) y se sube por partes al Worker de R2; lo que sale de la carpeta se borra de R2
const caja = (tipo, cuerpo) => { const b = Buffer.alloc(8); b.writeUInt32BE(8 + cuerpo.length, 0); b.write(tipo, 4, 'latin1'); return Buffer.concat([b, cuerpo]); };
function mp4FinalConIndice() {
  const ftyp = caja('ftyp', Buffer.from('isom\0\0\0\0isomavc1', 'latin1'));
  const free = caja('free', Buffer.alloc(0));
  const mdat = caja('mdat', Buffer.alloc(100, 9));
  const offMdat = ftyp.length + free.length + 8; // primer byte de los datos
  const stcoC = Buffer.alloc(12); stcoC.writeUInt32BE(1, 4); stcoC.writeUInt32BE(offMdat, 8);
  const moov = caja('moov', caja('trak', caja('mdia', caja('minf', caja('stbl', caja('stco', stcoC))))));
  return { buf: Buffer.concat([ftyp, free, mdat, moov]), ftyp, free, mdat, moovLen: moov.length, offMdat };
}

test('canal: copia automática de la carpeta de Drive a R2, preparada para streaming', async () => {
  const V = mp4FinalConIndice();
  const r2 = new Map([['viejo.mp4', Buffer.from('x')]]); const subidas = {};
  const m2 = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); const k = u.searchParams.get('k');
    const cuerpo = await new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });
    res.setHeader('content-type', 'application/json');
    if (u.pathname === '/lista') return res.end(JSON.stringify({ ok: true, carpetas: { general: [...r2.keys()].map((n) => ({ id: n, nombre: n, url: `https://krb-tv.krbstage.workers.dev/${encodeURIComponent(n)}` })) } }));
    if (req.headers['x-clave'] !== 'clave-r2') { res.statusCode = 401; return res.end('{}'); }
    if (u.pathname === '/subir/iniciar') { subidas.s1 = []; return res.end(JSON.stringify({ id: 's1' })); }
    if (u.pathname === '/subir/parte') { subidas.s1[Number(u.searchParams.get('n')) - 1] = cuerpo; return res.end(JSON.stringify({ partNumber: Number(u.searchParams.get('n')), etag: 'e' })); }
    if (u.pathname === '/subir/fin') { r2.set(k, Buffer.concat(subidas.s1)); return res.end(JSON.stringify({ ok: true })); }
    if (u.pathname === '/subir/borrar') { r2.delete(k); return res.end(JSON.stringify({ ok: true })); }
    res.statusCode = 404; res.end('{}');
  });
  const m3 = http.createServer((req, res) => {
    if (req.url.startsWith('/vista')) { res.setHeader('content-type', 'text/html'); return res.end('<div class="flip-entry" id="entry-mixA"><a href="https://drive.google.com/file/d/mixA/view"><div class="flip-entry-title">Mix nuevo.mp4</div></a></div>'); }
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''); const a = Number(m[1]); const b = m[2] ? Math.min(Number(m[2]), V.buf.length - 1) : V.buf.length - 1;
    res.writeHead(206, { 'content-range': `bytes ${a}-${b}/${V.buf.length}`, 'content-type': 'video/mp4' }); res.end(V.buf.subarray(a, b + 1));
  });
  await new Promise((r) => m2.listen(0, r)); await new Promise((r) => m3.listen(0, r));
  const srv = await startServer({ env: { CANAL_DRIVE_TEST: '1', CANAL_R2_CLAVE: 'clave-r2', CANAL_R2_WORKER: `http://localhost:${m2.address().port}`, CANAL_R2_CARPETA: 'carpetaX', CANAL_VISTA: `http://localhost:${m3.address().port}/vista?id=`, CANAL_DESCARGA: `http://localhost:${m3.address().port}/dl?id=`, CANAL_R2_CADA_MS: '3600000' } });
  srvs.push(srv);
  try {
    await srv.admin.post('/api/canal/actualizar');
    assert.deepEqual([...r2.keys()], ['Mix nuevo.mp4']); // el viejo, que no está en la carpeta, se sacó de R2
    const sub = r2.get('Mix nuevo.mp4');
    assert.equal(sub.length, V.buf.length);
    assert.equal(sub.toString('latin1', 4, 8), 'ftyp');
    assert.equal(sub.toString('latin1', V.ftyp.length + 4, V.ftyp.length + 8), 'moov'); // índice al principio
    // la posición de los datos quedó corrida en lo que mide el índice
    const stco = sub.indexOf(Buffer.from('stco', 'latin1'));
    assert.equal(sub.readUInt32BE(stco + 12), V.offMdat + V.moovLen);
    assert.deepEqual(sub.subarray(V.offMdat + V.moovLen, V.offMdat + V.moovLen + 100), Buffer.alloc(100, 9)); // los datos, intactos
  } finally { m2.close(); m3.close(); }
});

test('canal: Kennedy parte «En vivo: Mercado Kennedy», con la carpeta de respaldo (Cote por Duet, 31 dic)', async () => {
  const srv = await startServer({ env: { CANAL_INICIO_KENNEDY: 'vivo:kennedy' } }); srvs.push(srv);
  const k = await srv.ok('GET', '/api/canal/kennedy');
  assert.equal(k.fuente, 'vivo'); assert.equal(k.rama, 'local'); assert.match(k.whep, /c24ccde66ad7d935841dd934d9b3e1cf\/webRTC\/play$/);
  assert.equal((await srv.ok('GET', '/api/canal/frida')).rama, 'global');
  // se cambia en el panel y no se vuelve a imponer
  await srv.admin.post('/api/canal', { local: 'kennedy', fuente: 'global' });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).rama, 'global');
});

test('canal: al reiniciarse el sitio, sigue con la última lista de la carpeta desde el primer segundo (31 dic)', async () => {
  const ultimaLista = { general: [{ id: 'm1', nombre: '01 Mix.mp4', url: 'https://krb-tv.krbstage.workers.dev/01%20Mix.mp4' }] };
  const srv = await startServer({ env: { CANAL_CARPETA: 'https://krb-tv.krbstage.workers.dev/lista', CANAL_CADA_MS: '3600000' }, data: { projects: {}, sessions: {}, canal: { ultimaLista } } }); srvs.push(srv);
  const k = await srv.ok('GET', '/api/canal/kennedy'); // antes de la primera revisión de la carpeta
  assert.equal(k.fuente, 'carpeta'); assert.deepEqual(k.lista, [{ nombre: '01 Mix.mp4', url: 'https://krb-tv.krbstage.workers.dev/01%20Mix.mp4', dur: 0 }]);
});

test('canal: la copia a R2 no pasa del tope gratis (10 GB): lo que no cabe se avisa y no se sube', async () => {
  const V = mp4FinalConIndice(); let subio = false;
  const m2 = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/lista')) return res.end(JSON.stringify({ ok: true, carpetas: { general: [] } }));
    subio = true; res.end(JSON.stringify({ id: 'x' }));
  });
  const m3 = http.createServer((req, res) => {
    if (req.url.startsWith('/vista')) { res.setHeader('content-type', 'text/html'); return res.end('<div class="flip-entry" id="entry-big"><a href="https://drive.google.com/file/d/big/view"><div class="flip-entry-title">Mix enorme.mp4</div></a></div>'); }
    res.writeHead(206, { 'content-range': `bytes 0-0/${V.buf.length}` }); res.end(V.buf.subarray(0, 1));
  });
  await new Promise((r) => m2.listen(0, r)); await new Promise((r) => m3.listen(0, r));
  const srv = await startServer({ env: { CANAL_DRIVE_TEST: '1', CANAL_R2_CLAVE: 'clave-r2', CANAL_R2_TOPE_GB: '0.0000001', CANAL_R2_WORKER: `http://localhost:${m2.address().port}`, CANAL_R2_CARPETA: 'carpetaX', CANAL_VISTA: `http://localhost:${m3.address().port}/vista?id=`, CANAL_DESCARGA: `http://localhost:${m3.address().port}/dl?id=`, CANAL_R2_CADA_MS: '3600000' } });
  srvs.push(srv);
  try {
    await srv.admin.post('/api/canal/actualizar');
    assert.equal(subio, false);
    assert.match((await srv.ok('GET', '/api/canal/kennedy')).copia.error, /Mix enorme\.mp4: no cabe en los .* GB gratis de R2/);
  } finally { m2.close(); m3.close(); }
});

test('canal: control GC (GC, texto, flyer subido y logos) encima del video (Cote por Duet, 31 dic)', async () => {
  const srv = await startServer(); srvs.push(srv);
  let g = (await srv.ok('GET', '/api/canal/kennedy')).gc;
  assert.deepEqual(g, { logo: true, gc: { on: false, titulo: '', sub: '' }, texto: { on: false, texto: '' }, flyer: { on: false, url: '' }, juego: false, fondo: false, cartelera: false, desde: 'kennedy' });
  assert.equal((await srv.call('POST', '/api/canal/gc', { local: 'kennedy', gc: { on: true, titulo: 'x' } })).status, 401);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', gc: { on: true, titulo: 'Esta noche: karaoke', sub: 'Desde las 21:00' }, texto: { on: true, texto: 'Reserva tu mesa' }, logo: false });
  g = (await srv.ok('GET', '/api/canal/kennedy')).gc;
  assert.deepEqual(g.gc, { on: true, titulo: 'Esta noche: karaoke', sub: 'Desde las 21:00' }); assert.equal(g.texto.on, true); assert.equal(g.logo, false);
  assert.equal((await srv.ok('GET', '/api/canal/frida')).gc.gc.on, false); // cada local tiene el suyo
  // sacar el GC deja el texto
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', gc: { on: false } });
  g = (await srv.ok('GET', '/api/canal/kennedy')).gc; assert.equal(g.gc.on, false); assert.equal(g.gc.titulo, 'Esta noche: karaoke'); assert.equal(g.texto.on, true);
  // flyer: se sube la imagen y se pone
  const img = Buffer.alloc(2000, 7);
  const up = await fetch(`${srv.url}/api/canal/flyer?local=kennedy`, { method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-admin': (await srv.ok('POST', '/api/login', ADMIN)).token }, body: img });
  assert.equal(up.status, 200); const { url } = await up.json(); assert.match(url, /^\/canal-flyer\/kennedy-\d+\.jpg$/);
  assert.equal((await fetch(srv.url + url)).status, 200);
  assert.equal((await srv.admin.call('POST', '/api/canal/gc', { local: 'kennedy', flyer: { on: true, url: 'https://otro.sitio/x.jpg' } })).status, 400);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', flyer: { on: true, url } });
  assert.deepEqual((await srv.ok('GET', '/api/canal/kennedy')).gc.flyer, { on: true, url });
  assert.equal((await fetch(`${srv.url}/canal-flyer/..%2Fdata.json`)).status, 404);
  assert.equal((await fetch(`${srv.url}/canal-gc`)).status, 200);
});

test('canal: una sola señal para todas las pantallas; elegir un video mueve el ancla común (Cote, 31 dic)', async () => {
  // dos videos «en R2» (servidor simulado) con su índice al principio: 100 s y 50 s
  const mp4 = (seg) => { const b = Buffer.alloc(400); b.write('mvhd', 60, 'latin1'); b.writeUInt32BE(1000, 76); b.writeUInt32BE(seg * 1000, 80); return b; };
  const r2 = http.createServer((req, res) => { res.writeHead(206); res.end(mp4(/A\.mp4/.test(req.url) ? 100 : 50)); });
  await new Promise((r) => r2.listen(0, r));
  const base = `http://localhost:${r2.address().port}`;
  const lista = { ok: true, carpetas: { general: [{ id: 'A.mp4', nombre: 'A.mp4', url: 'https://krb-tv.krbstage.workers.dev/A.mp4' }, { id: 'B.mp4', nombre: 'B.mp4', url: 'https://krb-tv.krbstage.workers.dev/B.mp4' }] } };
  const m = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(lista)); });
  await new Promise((r) => m.listen(0, r));
  const srv = await startServer({ env: { CANAL_DRIVE_TEST: '1', CANAL_CARPETA: `http://localhost:${m.address().port}/lista`, CANAL_MEDIR_BASE: base } }); srvs.push(srv);
  try {
    await srv.admin.post('/api/canal/actualizar');
    const k = await srv.ok('GET', '/api/canal/kennedy');
    assert.deepEqual(k.lista.map((x) => x.dur), [100, 50]); // duración leída del índice
    assert.ok(Math.abs(k.ahora - Date.now()) < 5000); assert.equal(typeof k.ancla.at, 'number');
    assert.equal((await srv.call('POST', '/api/canal/video', { local: 'kennedy', url: k.lista[1].url })).status, 401);
    assert.equal((await srv.admin.call('POST', '/api/canal/video', { local: 'kennedy', url: 'https://otro/x.mp4' })).status, 400);
    await srv.admin.post('/api/canal/video', { local: 'kennedy', url: k.lista[1].url });
    const a = (await srv.ok('GET', '/api/canal/kennedy')).ancla; assert.equal(a.url, k.lista[1].url); assert.ok(Date.now() - a.at < 5000);
    await srv.admin.post('/api/canal/video', { local: 'kennedy', siguiente: true }); // B va al aire → el siguiente es A
    assert.equal((await srv.ok('GET', '/api/canal/kennedy')).ancla.url, k.lista[0].url);
    assert.equal((await srv.ok('GET', '/api/canal/frida')).ancla.url, ''); // cada local tiene la suya
  } finally { r2.close(); m.close(); }
});

// GC de los juegos en la señal de TV (Cote, 31 dic: «poner en la transmisión… de la señal de TV… el GC de los juegos, y yo
// poder prender la cámara y poder hacer un rosco con la cámara del teléfono en cualquier lado»)
test('canal: el botón «GC del juego» pone el GC de OBS de los juegos encima de la cámara, sin taparse con lo demás', async () => {
  const srv = await startServer(); srvs.push(srv);
  assert.equal((await srv.call('POST', '/api/canal/gc', { local: 'kennedy', juego: true })).status, 401);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', gc: { on: true, titulo: 'Esta noche' }, texto: { on: true, texto: 'Reserva' } });
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', juego: true });
  let g = (await srv.ok('GET', '/api/canal/kennedy')).gc;
  assert.equal(g.juego, true);
  assert.equal(g.gc.on, false); assert.equal(g.texto.on, false); assert.equal(g.flyer.on, false); // no se tapan con el GC del juego
  assert.equal(g.gc.titulo, 'Esta noche'); // lo escrito queda, para volver a ponerlo
  assert.equal((await srv.ok('GET', '/api/canal/frida')).gc.juego, false); // cada local tiene el suyo
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', juego: false });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.juego, false);
  // la pantalla: el GC de OBS (#/escena) en una capa transparente, cargada solo mientras está al aire; sin logos duplicados
  const html = await (await fetch(`${srv.url}/canal`)).text();
  assert.match(html, /<iframe id="juego" class="capa fuera" src="about:blank" allowtransparency="true"/);
  assert.match(html, /#juego \{[^}]*color-scheme: dark;/);
  assert.match(html, /f\.setAttribute\('src', '\/index\.html#\/escena'\)/);
  // en tv.krbstage.cl «/» lleva a la señal; index.html no (así el GC no abre la señal dentro de sí misma)
  const tvGet = (ruta) => new Promise((ok, mal) => { const u = new URL(srv.url); require('http').get({ hostname: u.hostname, port: u.port, path: ruta, headers: { host: 'tv.krbstage.cl' } }, (r) => { r.resume(); ok(r.statusCode); }).on('error', mal); });
  assert.equal(await tvGet('/'), 302);
  assert.equal(await tvGet('/index.html'), 200);
  assert.match(html, /capa\('logos', g\.logo !== false && !g\.juego\)/);
  const ctl = await (await fetch(`${srv.url}/canal-gc`)).text();
  assert.match(ctl, /id="jg-on"[^>]*>Poner GC del juego</);
  assert.match(ctl, /mandar\(\{ juego: true \}/);
});

// Fondo de Kennedy en la señal (Cote, 31 dic: «es algo que ya habíamos hecho, que estaba listo… Pero eso es Kennedy… Y no
// pasa para los juegos»): la escena de Kennedy tal cual, solo en Kennedy
test('canal: «Fondo de Kennedy» pone la escena de Kennedy tal cual, encima de todo, y solo en Kennedy', async () => {
  const srv = await startServer(); srvs.push(srv);
  assert.equal((await srv.call('POST', '/api/canal/gc', { local: 'kennedy', fondo: true })).status, 401);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', fondo: true });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.fondo, true);
  await srv.admin.post('/api/canal/gc', { local: 'frida', fondo: true });
  assert.equal((await srv.ok('GET', '/api/canal/frida')).gc.fondo, false, 'solo en Kennedy');
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', fondo: false });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.fondo, false);
  const html = await (await fetch(`${srv.url}/canal`)).text();
  assert.match(html, /<iframe id="fondo" class="capa fuera" src="about:blank"/);
  assert.match(html, /'https:\/\/www\.krbstage\.cl\/\?obs=1&local=kennedy&prueba=semana#pantallas-kennedy'/); // tal cual, sin el GC de la sala
  assert.match(html, /body\.confondo #logos, body\.confondo #desde, body\.confondo #gcx/); // tapa lo demás
  assert.doesNotMatch(html, /body\.chico video/);
  const ctl = await (await fetch(`${srv.url}/canal-gc`)).text();
  assert.match(ctl, /id="fd-on"[^>]*>Poner fondo</);
  assert.match(ctl, /if \(LOCAL !== 'kennedy'\) \$\('b-fd'\)\.style\.display = 'none'/);
});

// Desde qué local y «Poner cartelera» (Cote, 31 dic: «poner desde qué local estamos»; «si yo pongo que es de Frida Kahlo,
// cambian los logos de Frida Kahlo»; «que haya un botón de poner cartelera… en formato historia… Y los GC van cambiando solos
// también con la información del flyer»)
test('canal: «Desde <local>» arriba con su logo, y «Poner cartelera» pasa los flyers en historia con su GC', async () => {
  const srv = await startServer(); srvs.push(srv);
  // desde: por defecto el mismo local; se cambia a otro
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.desde, 'kennedy');
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', desde: 'frida' });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.desde, 'frida');
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', desde: 'otro' });
  assert.equal((await srv.ok('GET', '/api/canal/kennedy')).gc.desde, 'frida', 'un local que no existe no cambia nada');
  // cartelera: saca el GC, el flyer y el GC del juego a mano; y al poner uno de esos, se saca la cartelera
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', gc: { on: true, titulo: 'Hola' }, juego: true });
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', cartelera: true });
  let g = (await srv.ok('GET', '/api/canal/kennedy')).gc;
  assert.equal(g.cartelera, true); assert.equal(g.gc.on, false); assert.equal(g.juego, false); assert.equal(g.flyer.on, false);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', juego: true });
  g = (await srv.ok('GET', '/api/canal/kennedy')).gc; assert.equal(g.cartelera, false); assert.equal(g.juego, true);
  // los flyers en historia del local, por fecha
  const fl = (await srv.ok('GET', '/api/canal/flyers?local=kennedy')).flyers;
  assert.ok(fl.length > 0);
  for (const f of fl) { assert.match(f.url, /^\/flyers\/\d{4}-\d{2}\/\d{4}-\d{2}-\d{2}_mercado-kennedy_.+_historia\.jpg$/); assert.match(f.fecha, /^\d{4}-\d{2}-\d{2}$/); }
  assert.deepEqual(fl.map((f) => f.fecha), fl.map((f) => f.fecha).slice().sort());
  assert.equal((await fetch(srv.url + fl[0].url)).status, 200);
  assert.equal((await srv.call('GET', '/api/canal/flyers?local=otro')).status, 400);
  // la pantalla: «DESDE» y el local en blanco arriba a la izquierda, el GC más chico y la hora y el artista en amarillo
  const html = await (await fetch(`${srv.url}/canal`)).text();
  assert.match(html, /<div id="desde" class="capa fuera"><small>DESDE<\/small>/);
  assert.match(html, /#gcx\.chica \.t \{ font-size: 54px;/);
  assert.match(html, /' «' \+ hora \+ ' hrs»'/);
  assert.match(html, /'\/logo-' \+ \(desde === 'frida' \? 'frida-h' : desde\) \+ '\.png'/);
  const ctl = await (await fetch(`${srv.url}/canal-gc`)).text();
  assert.match(ctl, /id="ct-on"[^>]*>Poner cartelera</);
  assert.match(ctl, /id="ds-frida"/);
});
