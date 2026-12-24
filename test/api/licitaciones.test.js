// Licitaciones y Compra Ágil de Mercado Público (Cote por Code 0, 24 dic). La API de Mercado Público y la de Render son
// simuladas: la clave sale del grupo «licitaciones» de Render, nunca se muestra ni se guarda, y las consultas van de a una.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { startServer, ADMIN } = require('../helpers');

const TICKET = 'TICKET-SECRETO-1234';
const srvs = [];
const mocks = [];
after(async () => { for (const s of srvs) await s.stop(); for (const m of mocks) m.close(); });
const basic = (u, p) => ({ authorization: 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64') });
const AUTH = basic(ADMIN.user, ADMIN.pass);
const futuro = (d) => new Date(Date.now() + d * 864e5).toISOString();

function mockApis({ agil429 = false } = {}) {
  const log = { mp: 0, mp2: 0, render: 0, maxJuntas: 0, malTicket: 0 };
  let juntas = 0;
  const lic = [
    { CodigoExterno: '1111-1-LE26', Nombre: 'Producción de eventos de verano 2027', CodigoEstado: 5, FechaCierre: futuro(5) },
    { CodigoExterno: '2222-2-LE26', Nombre: 'Compra de papel para oficinas', CodigoEstado: 5, FechaCierre: futuro(5) },
    { CodigoExterno: '3997-73-LE26', Nombre: 'Verano en el Parque: karaoke, doble de Elvis y banda', CodigoEstado: 5, FechaCierre: futuro(10) },
  ];
  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    juntas += 1; log.maxJuntas = Math.max(log.maxJuntas, juntas);
    await new Promise((r) => setTimeout(r, 5));
    const send = (code, j) => { juntas -= 1; res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (u.pathname === '/v1/env-groups') { log.render += 1; return send(200, [{ envGroup: { id: 'evg-otro', name: 'otro' } }, { envGroup: { id: 'evg-lic', name: 'licitaciones' } }]); }
    if (u.pathname === '/v1/env-groups/evg-lic') { log.render += 1; return send(200, { id: 'evg-lic', name: 'licitaciones', envVars: [{ key: 'MERCADOPUBLICO_TICKET', value: TICKET }] }); }
    if (u.pathname === '/servicios/v1/publico/licitaciones.json') {
      log.mp += 1;
      if (u.searchParams.get('ticket') !== TICKET) { log.malTicket += 1; return send(200, { Codigo: 203, Mensaje: 'Ticket no válido.' }); }
      const c = u.searchParams.get('codigo');
      if (c) {
        const x = lic.find((l) => l.CodigoExterno === c);
        return send(200, { Cantidad: 1, Listado: [{ ...x, Descripcion: 'Shows y sonido', MontoEstimado: 15600000, Comprador: { NombreOrganismo: 'Municipalidad de Prueba', RegionUnidad: 'Región Metropolitana de Santiago', ComunaUnidad: 'La Pintana' }, Fechas: { FechaCierre: x.FechaCierre } }] });
      }
      return send(200, { Cantidad: lic.length, Listado: lic });
    }
    if (u.pathname === '/v2/compra-agil') {
      log.mp2 += 1;
      if (req.headers.ticket !== TICKET) { log.malTicket += 1; return send(403, { success: 'NOK', payload: null, errors: [{ codigo: '403', mensaje: 'El ticket no existe' }] }); }
      if (agil429) return send(429, { success: 'NOK', payload: null, errors: [{ codigo: '429', mensaje: 'Se ha alcanzado el límite de solicitudes permitido.' }] });
      const q = u.searchParams.get('q');
      const items = q === 'karaoke' ? [
        { codigo: '555-1-COT26', nombre: 'Show de karaoke para aniversario', fechas: { fecha_publicacion: futuro(-1), fecha_cierre: futuro(3) }, montos: { monto_disponible_clp: 900000 }, institucion: { organismo_comprador: 'Liceo de Prueba', nombre_region: 'Valparaíso' } },
        { codigo: '555-2-COT26', nombre: 'Servicio general', fechas: { fecha_cierre: futuro(3) }, institucion: {} }, // la palabra estaba solo en la descripción
        { codigo: '555-3-COT26', nombre: 'Karaoke que ya cerró', fechas: { fecha_cierre: futuro(-2) }, institucion: {} },
      ] : [];
      return send(200, { success: 'OK', payload: { items, paginacion: { total_paginas: 1, numero_pagina: 1, tamano_pagina: 50, total_resultados: items.length } }, errors: null });
    }
    return send(404, {});
  });
  mocks.push(srv);
  return new Promise((r) => srv.listen(0, () => r({ srv, log, url: `http://localhost:${srv.address().port}` })));
}

test('licitaciones: la página pide la clave de Programación', async () => {
  const srv = await startServer();
  srvs.push(srv);
  let r = await fetch(`${srv.url}/licitaciones`);
  assert.equal(r.status, 401);
  assert.match(r.headers.get('www-authenticate'), /Basic/);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  r = await fetch(`${srv.url}/licitaciones`, { headers: basic(ADMIN.user, 'mala') });
  assert.equal(r.status, 401);
  r = await fetch(`${srv.url}/licitaciones`, { headers: AUTH });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Todavía no se ha buscado/);
});

test('licitaciones: la clave sale del grupo de Render, filtra por el rubro, marca lo nuevo y nunca muestra la clave', async () => {
  const m = await mockApis();
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-lic-')), 'licitaciones.json');
  const srv = await startServer({ env: { MP_URL: m.url, MP2_URL: m.url, RENDER_API_URL: m.url, RENDER_API_KEY: 'k', MERCADOPUBLICO_TICKET: '', LICIT_FILE: file, LICIT_PAUSA_MS: '0' } });
  srvs.push(srv);
  let r = await fetch(`${srv.url}/licitaciones/buscar`, { method: 'POST', headers: { ...AUTH, accept: 'application/json' } });
  const b = await r.json();
  assert.equal(b.error, null);
  assert.equal(m.log.malTicket, 0);
  assert.equal(m.log.maxJuntas, 1, 'las consultas van de a una');
  assert.equal(m.log.render, 2);
  assert.ok(m.log.mp + m.log.mp2 < 100, 'pocas consultas al día');

  const api = await (await fetch(`${srv.url}/api/licitaciones`, { headers: AUTH })).json();
  const por = Object.fromEntries(api.items.map((x) => [x.codigo, x]));
  assert.ok(por['1111-1-LE26'], 'la de eventos sale');
  assert.equal(por['1111-1-LE26'].organismo, 'Municipalidad de Prueba');
  assert.equal(por['1111-1-LE26'].nueva, true);
  assert.ok(!por['2222-2-LE26'], 'la de papel no es del rubro');
  assert.ok(por['3997-73-LE26'], 'la que ya vio Duet se muestra');
  assert.equal(por['3997-73-LE26'].nueva, false, 'pero no como nueva');
  assert.equal(por['555-1-COT26'].tipo, 'compra-agil');
  assert.equal(por['555-1-COT26'].nueva, true);
  assert.ok(!por['555-2-COT26'], 'la palabra tiene que estar en el nombre');
  assert.ok(!por['555-3-COT26'], 'lo cerrado no se muestra');

  const html = await (await fetch(`${srv.url}/licitaciones`, { headers: AUTH })).text();
  assert.match(html, /Producción de eventos de verano 2027/);
  assert.match(html, /Nueva/);
  for (const t of [html, JSON.stringify(api), JSON.stringify(b), fs.readFileSync(file, 'utf8')]) assert.ok(!t.includes(TICKET), 'la clave no aparece');

  // Segunda búsqueda: las del Render no se vuelven a pedir (queda en memoria) y no se repiten los detalles
  const antes = m.log.mp;
  r = await fetch(`${srv.url}/licitaciones/buscar`, { method: 'POST', headers: { ...AUTH, accept: 'application/json' } });
  assert.equal((await r.json()).ultima.nuevas, 0);
  assert.equal(m.log.render, 2);
  assert.equal(m.log.mp - antes, 1, 'solo el listado; los detalles ya estaban');

  // «No me sirve» la saca de la lista
  r = await fetch(`${srv.url}/licitaciones/ocultar`, { method: 'POST', headers: { ...AUTH, 'content-type': 'application/x-www-form-urlencoded' }, body: 'codigo=1111-1-LE26', redirect: 'manual' });
  assert.equal(r.status, 303);
  const api2 = await (await fetch(`${srv.url}/api/licitaciones`, { headers: AUTH })).json();
  assert.ok(!api2.items.find((x) => x.codigo === '1111-1-LE26'));
});

test('licitaciones: si Compra Ágil dice que se acabó la cuota, se deja de consultar ese día', async () => {
  const m = await mockApis({ agil429: true });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-lic-')), 'licitaciones.json');
  const srv = await startServer({ env: { MP_URL: m.url, MP2_URL: m.url, MERCADOPUBLICO_TICKET: TICKET, LICIT_FILE: file, LICIT_PAUSA_MS: '0' } });
  srvs.push(srv);
  const b = await (await fetch(`${srv.url}/licitaciones/buscar`, { method: 'POST', headers: { ...AUTH, accept: 'application/json' } })).json();
  assert.match(b.error, /consultas de hoy/);
  assert.equal(m.log.mp2, 1, 'una sola consulta a Compra Ágil');
  assert.equal(m.log.render, 0, 'con la variable puesta no se va a Render');
  const html = await (await fetch(`${srv.url}/licitaciones`, { headers: AUTH })).text();
  assert.ok(!html.includes(TICKET));
});
