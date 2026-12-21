// Revisión de tomas del video de números (Cote por Duet, 19 dic: «publica la weá en KR Stage»): la página /tomas con los
// 30 clips y las marcas de Cote guardadas en el servidor, para que el hilo del video las lea en /api/tomas.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

test('Tomas: la página, los clips, las marcas guardadas y la instrucción pendiente hasta que se aplica', async () => {
  const srv = await startServer();
  try {
    const page = await fetch(`${srv.url}/tomas`); assert.equal(page.status, 200); const html = await page.text();
    assert.match(html, /Revisión de <b>tomas<\/b>/); assert.match(html, /playsinline/); assert.match(html, /\/api\/tomas/);
    const clip = await fetch(`${srv.url}/tomas/bandas_1.mp4`); assert.equal(clip.status, 200); assert.match(clip.headers.get('content-type'), /video\/mp4/);
    let d = await srv.ok('GET', '/api/tomas'); assert.equal(d.ids.length, 30); assert.equal(d.marcas.panoramico_1.estado, 'no', 'lo que Cote ya había marcado');
    for (const id of d.ids) assert.ok(fs.existsSync(path.join(__dirname, '../../public/tomas', `${id}.mp4`)) && fs.existsSync(path.join(__dirname, '../../public/tomas', `${id}.jpg`)), id);
    let r = await srv.ok('POST', '/api/tomas/humor_2', { estado: 'ok' }); assert.equal(r.marca.estado, 'ok');
    r = await srv.ok('POST', '/api/tomas/humor_2', { desde: 2, comentario: 'sin el cartel' }); assert.equal(r.marca.estado, 'ok'); assert.equal(r.marca.desde, 2); assert.equal(r.marca.aplicado, false);
    r = await srv.ok('POST', '/api/tomas/humor_2', { aplicado: true, nota: 'cortado desde el 2' }); assert.equal(r.marca.aplicado, true);
    r = await srv.ok('POST', '/api/tomas/humor_2', { comentario: 'otra cosa' }); assert.equal(r.marca.aplicado, false, 'una instrucción nueva vuelve a quedar pendiente');
    d = await srv.ok('GET', '/api/tomas'); assert.equal(d.marcas.humor_2.comentario, 'otra cosa');
    const bad = await fetch(`${srv.url}/api/tomas/otro`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(bad.status, 404);
  } finally { await srv.stop(); }
});
