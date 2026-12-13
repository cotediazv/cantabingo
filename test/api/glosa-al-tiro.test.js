// Cambios de la GLOSA al GC «inmediatamente» (Cote, 13 dic): cuando Programación (el atajo del iPhone) termina de escribir
// en la GLOSA, la Sala la vuelve a leer al tiro, sin esperar su relectura de cada 2 minutos, y avisa a las pantallas.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, ADMIN } = require('../helpers');

let show = 'DOBLE DE JESSE & JOY';
const mock = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url.startsWith('/glosa')) return res.end(JSON.stringify({ pestana: 'DICIEMBRE26 MASTER TOTAL', cartelera: [{ dia: 'VIERNES 11', show }], horarios: [{ dia: 'VIERNES', hora: '20:15', actividad: 'Show' }] }));
  if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { show = 'TRIBUTO A JESSE & JOY'; res.end(JSON.stringify({ ok: true, version: 15 })); }); return; }
  res.end(JSON.stringify({ ok: true, version: 15, filas: [] }));
});
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });

test('GLOSA al tiro: al terminar el envío de Programación, la cartelera de los GC muestra el cambio en segundos', async () => {
  await new Promise((r) => mock.listen(0, r));
  const base = `http://localhost:${mock.address().port}`;
  const srv = await startServer({ env: { GLOSA_TEST_URL: `${base}/glosa`, PROG_GLOSA_TEST_URL: `${base}/script`, KRB_FECHA: '2026-12-11T20:00:00-03:00' } });
  srvs.push(srv);
  const hoy = async () => (await srv.ok('GET', '/api/light/cartelera?local=tobalaba')).show;
  assert.equal(await hoy(), 'DOBLE DE JESSE & JOY');
  // La GLOSA cambia por fuera: la Sala sigue con lo que leyó (su relectura es cada 2 minutos)
  show = 'OTRO NOMBRE';
  assert.equal(await hoy(), 'DOBLE DE JESSE & JOY');
  // Programación escribe en la GLOSA (el mock cambia el show al recibir el envío): la Sala la relee sola
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  await j('POST', '/api/prog/celda', { fecha: '2026-12-11', local: 'TOB', celda: { show: { tipo: 'tributo', nombre: 'Jesse & Joy' } } }, tok);
  await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
  let v = '';
  for (let i = 0; i < 50 && v !== 'TRIBUTO A JESSE & JOY'; i++) { await new Promise((r) => setTimeout(r, 100)); v = await hoy(); }
  assert.equal(v, 'TRIBUTO A JESSE & JOY');
});
