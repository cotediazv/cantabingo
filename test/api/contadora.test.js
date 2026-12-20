// Informe para la contadora (Cote por Duet, 17 dic): /contadora pide la clave CONTADORA_CLAVE, no se indexa, y el
// informe se sube desde /contadora/subir y queda en el disco (nunca en el repositorio).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); });
const basic = (clave) => ({ authorization: 'Basic ' + Buffer.from(`eli:${clave}`).toString('base64') });

test('contadora: sin la variable de la clave, la ruta no abre', async () => {
  const srv = await startServer({ env: { CONTADORA_CLAVE: '' } });
  srvs.push(srv);
  const r = await fetch(`${srv.url}/contadora`);
  assert.equal(r.status, 503);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
});

test('contadora: pide clave, sube el informe al disco y lo muestra solo con la clave', async () => {
  const srv = await startServer({ env: { CONTADORA_CLAVE: 'clave-de-prueba' } });
  srvs.push(srv);
  let r = await fetch(`${srv.url}/contadora`);
  assert.equal(r.status, 401);
  assert.match(r.headers.get('www-authenticate'), /Basic/);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  r = await fetch(`${srv.url}/contadora`, { headers: basic('mala') });
  assert.equal(r.status, 401);
  r = await fetch(`${srv.url}/contadora`, { headers: basic('clave-de-prueba') });
  assert.equal(r.status, 404); // todavía no hay informe
  // subir sin clave: no
  r = await fetch(`${srv.url}/contadora/subir`, { method: 'POST', headers: { 'content-type': 'text/html' }, body: '<!doctype html><p>x</p>' });
  assert.equal(r.status, 401);
  // con clave pero sin HTML: no
  r = await fetch(`${srv.url}/contadora/subir`, { method: 'POST', headers: { ...basic('clave-de-prueba'), 'content-type': 'text/plain' }, body: 'hola' });
  assert.equal(r.status, 400);
  const html = '<!doctype html><html><body><h1>Informe 2026</h1></body></html>';
  r = await fetch(`${srv.url}/contadora/subir`, { method: 'POST', headers: { ...basic('clave-de-prueba'), 'content-type': 'text/html' }, body: html });
  assert.equal((await r.json()).ok, true);
  assert.equal(fs.readFileSync(path.join(path.dirname(srv.dataFile), 'contadora', 'informe.html'), 'utf8'), html);
  r = await fetch(`${srv.url}/contadora`, { headers: basic('clave-de-prueba') });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(await r.text(), /Informe 2026/);
  // la página de subir también pide clave
  assert.equal((await fetch(`${srv.url}/contadora/subir`)).status, 401);
  assert.equal((await fetch(`${srv.url}/contadora/subir`, { headers: basic('clave-de-prueba') })).status, 200);
});

test('contadora: tras 5 claves malas, espera', async () => {
  const srv = await startServer({ env: { CONTADORA_CLAVE: 'otra-clave' } });
  srvs.push(srv);
  for (let i = 0; i < 5; i++) assert.equal((await fetch(`${srv.url}/contadora`, { headers: basic('mal' + i) })).status, 401);
  assert.equal((await fetch(`${srv.url}/contadora`, { headers: basic('otra-clave') })).status, 429);
});
