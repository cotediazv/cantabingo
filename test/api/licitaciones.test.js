// Licitaciones y Compra Ágil de Mercado Público (Cote por Code 0, 24 dic). La API de Mercado Público y la de Render son
// simuladas: la clave sale del grupo «licitaciones» de Render, nunca se muestra ni se guarda, y las consultas van de a una.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { startServer, ADMIN } = require('../helpers');
const { fechaApi } = require('../../licitaciones.js');

const TICKET = 'TICKET-SECRETO-1234';
const srvs = [];
const mocks = [];
after(async () => { for (const s of srvs) await s.stop(); for (const m of mocks) m.close(); });
const basic = (u, p) => ({ authorization: 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64') });
const AUTH = basic(ADMIN.user, ADMIN.pass);
const futuro = (d) => new Date(Date.now() + d * 864e5).toISOString();
// Como la entrega la v1: hora de Chile, sin zona
const chileSinZona = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() + d * 864e5)).replace(' ', 'T');
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-lic-')), 'licitaciones.json');
const buscar = async (srv) => (await fetch(`${srv.url}/licitaciones/buscar`, { method: 'POST', headers: { ...AUTH, accept: 'application/json' } })).json();
const api = async (srv) => (await fetch(`${srv.url}/api/licitaciones`, { headers: AUTH })).json();

function mockApis({ agil = 'ok' } = {}) {
  const log = { mp: 0, mp2: 0, mp2det: [], render: 0, maxJuntas: 0, malTicket: 0 };
  let juntas = 0;
  const lic = [
    { CodigoExterno: '1111-1-LE26', Nombre: 'Producción de eventos de verano 2027', CodigoEstado: 5, FechaCierre: '2027-01-15T15:00:00' },
    { CodigoExterno: '2222-2-LE26', Nombre: 'Compra de papel para oficinas', CodigoEstado: 5, FechaCierre: chileSinZona(5) },
    { CodigoExterno: '3997-73-LE26', Nombre: 'Verano en el Parque: karaoke, doble de Elvis y banda', CodigoEstado: 5, FechaCierre: chileSinZona(10) },
    { CodigoExterno: '4444-4-LP26', Nombre: 'Concierto de año nuevo', CodigoEstado: 5, FechaCierre: chileSinZona(8), _det: { Moneda: 'CLF', MontoEstimado: 500, Estimacion: 2, VisibilidadMonto: 1 } },
    { CodigoExterno: '5555-5-L126', Nombre: 'Shows para el aniversario comunal', CodigoEstado: 5, FechaCierre: chileSinZona(1), _det: { Moneda: 'CLP', MontoEstimado: 3000000, VisibilidadMonto: 0 } },
    { CodigoExterno: '6666-6-LE26', Nombre: 'Camioneta doble cabina 4x4', CodigoEstado: 5, FechaCierre: chileSinZona(5) },
    { CodigoExterno: '7777-7-LE26', Nombre: 'Iluminación pública LED y luminarias', CodigoEstado: 5, FechaCierre: chileSinZona(5) },
    { CodigoExterno: '8888-8-LE26', Nombre: 'Juegos infantiles para plaza', CodigoEstado: 5, FechaCierre: chileSinZona(5) },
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
        const { _det, ...x } = lic.find((l) => l.CodigoExterno === c);
        return send(200, { Cantidad: 1, Listado: [{ ...x, Descripcion: 'Shows y sonido', Moneda: 'CLP', MontoEstimado: 15600000, Estimacion: 1, VisibilidadMonto: 1, ..._det, Comprador: { NombreOrganismo: 'Municipalidad de La Pintana', RegionUnidad: 'Región Metropolitana de Santiago', ComunaUnidad: 'La Pintana' }, Fechas: { FechaCierre: x.FechaCierre } }] });
      }
      return send(200, { Cantidad: lic.length, Listado: lic.map(({ _det, ...x }) => x) });
    }
    if (u.pathname.startsWith('/v2/compra-agil')) {
      log.mp2 += 1;
      if (req.headers.ticket !== TICKET) { log.malTicket += 1; return send(403, { success: 'NOK', payload: null, errors: [{ codigo: '403', mensaje: 'Prohibido' }] }); }
      if (agil === '429') return send(429, { success: 'NOK', payload: null, errors: [{ codigo: '429', mensaje: 'Se ha alcanzado el límite de solicitudes permitido.' }] });
      if (agil === '403') return send(403, { success: 'NOK', payload: null, errors: [{ codigo: '403', mensaje: 'Prohibido' }] });
      const det = u.pathname.split('/')[3];
      if (det) {
        log.mp2det.push(det);
        const d = { '555-2-COT26': { descripcion: 'Animación con karaoke para el día del niño' }, '555-4-COT26': { descripcion: 'Traslado de apoderados' } }[det];
        return send(200, { success: 'OK', payload: { codigo: det, ...d, productos_solicitados: [] }, errors: null });
      }
      const q = u.searchParams.get('q');
      const items = q === 'karaoke' ? [
        { codigo: '555-1-COT26', nombre: 'Show de karaoke para aniversario', fechas: { fecha_publicacion: futuro(-1), fecha_cierre: futuro(3) }, montos: { monto_disponible_clp: 900000 }, institucion: { organismo_comprador: 'Liceo de Prueba', nombre_region: 'Valparaíso' } },
        { codigo: '555-2-COT26', nombre: 'Servicio general', fechas: { fecha_cierre: futuro(3) }, institucion: {} }, // la palabra está en la descripción
        { codigo: '555-3-COT26', nombre: 'Karaoke que ya cerró', fechas: { fecha_cierre: futuro(-2) }, institucion: {} },
        { codigo: '555-4-COT26', nombre: 'Arriendo de bus', fechas: { fecha_cierre: futuro(3) }, institucion: {} }, // no es del rubro
      ] : [];
      return send(200, { success: 'OK', payload: { items, paginacion: { total_paginas: 1, numero_pagina: 1, tamano_pagina: 50, total_resultados: items.length } }, errors: null });
    }
    return send(404, {});
  });
  mocks.push(srv);
  return new Promise((r) => srv.listen(0, () => r({ srv, log, url: `http://localhost:${srv.address().port}` })));
}

test('licitaciones: las fechas sin zona de la v1 son hora de Chile', () => {
  assert.equal(fechaApi('2027-01-15T15:00:00'), '2027-01-15T18:00:00.000Z'); // verano: UTC-3
  assert.equal(fechaApi('2027-07-15T15:00:00'), '2027-07-15T19:00:00.000Z'); // invierno: UTC-4
  assert.equal(fechaApi('2027-01-15T15:00:00Z'), '2027-01-15T15:00:00.000Z');
  assert.equal(fechaApi(''), null);
});

test('licitaciones: la página pide la clave de Programación', async () => {
  const srv = await startServer({ env: { LICIT_FILE: tmpFile() } });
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
  // Un botón apretado desde otro sitio no vale
  r = await fetch(`${srv.url}/licitaciones/buscar`, { method: 'POST', headers: { ...AUTH, origin: 'https://otro-sitio.example' }, redirect: 'manual' });
  assert.equal(r.status, 403);
  // Desde la misma página sí: con su dirección, o «null» que manda Chrome en un formulario del mismo sitio
  const host = new URL(srv.url).host;
  r = await fetch(`${srv.url}/licitaciones/ocultar`, { method: 'POST', headers: { ...AUTH, origin: `http://${host}`, 'content-type': 'application/x-www-form-urlencoded' }, body: 'codigo=x', redirect: 'manual' });
  assert.equal(r.status, 303);
  r = await fetch(`${srv.url}/licitaciones/ocultar`, { method: 'POST', headers: { ...AUTH, origin: 'null', 'sec-fetch-site': 'same-origin', 'content-type': 'application/x-www-form-urlencoded' }, body: 'codigo=x', redirect: 'manual' });
  assert.equal(r.status, 303);
  r = await fetch(`${srv.url}/licitaciones/ocultar`, { method: 'POST', headers: { ...AUTH, origin: 'null', 'sec-fetch-site': 'cross-site', 'content-type': 'application/x-www-form-urlencoded' }, body: 'codigo=x', redirect: 'manual' });
  assert.equal(r.status, 403);
});

test('licitaciones: la clave sale de Render, filtra el rubro, muestra moneda y hora de Chile, y nunca muestra la clave', async () => {
  const m = await mockApis();
  const file = tmpFile();
  const srv = await startServer({ env: { TZ: 'UTC', MP_URL: m.url, MP2_URL: m.url, RENDER_API_URL: m.url, RENDER_API_KEY: 'k', MERCADOPUBLICO_TICKET: '', LICIT_FILE: file, LICIT_PAUSA_MS: '0' } });
  srvs.push(srv);
  const b = await buscar(srv);
  assert.equal(b.error, null);
  assert.equal(m.log.malTicket, 0);
  assert.equal(m.log.maxJuntas, 1, 'las consultas van de a una');
  assert.equal(m.log.render, 2);
  assert.ok(m.log.mp + m.log.mp2 < 100, 'pocas consultas al día');

  const a = await api(srv);
  const por = Object.fromEntries(a.items.map((x) => [x.codigo, x]));
  assert.equal(por['1111-1-LE26'].organismo, 'Municipalidad de La Pintana');
  assert.equal(por['1111-1-LE26'].cierre, '2027-01-15T18:00:00.000Z', 'las 15:00 de Chile, aunque el servidor esté en UTC');
  assert.equal(por['1111-1-LE26'].nueva, true);
  assert.equal(por['1111-1-LE26'].tramo, 'Licitación pública de 100 a 1.000 UTM');
  for (const c of ['2222-2-LE26', '6666-6-LE26', '7777-7-LE26', '8888-8-LE26']) assert.ok(!por[c], `${c} no es del rubro`);
  assert.ok(!por['3997-73-LE26'], 'la que ya vio Duet no se repite');
  assert.ok(a.ocultas.includes('3997-73-LE26'));
  assert.deepEqual(por['4444-4-LP26'].monto, { valor: 500, moneda: 'CLF', nombre: 'Precio referencial' });
  assert.equal(por['5555-5-L126'].monto, null, 'monto oculto por el organismo');
  assert.equal(por['555-1-COT26'].tipo, 'compra-agil');
  assert.equal(por['555-1-COT26'].monto.moneda, 'CLP');
  assert.ok(por['555-2-COT26'] && por['555-2-COT26'].porDescripcion, 'la que calza por la descripción se confirma con el detalle');
  assert.ok(!por['555-3-COT26'], 'lo cerrado no se muestra');
  assert.ok(!por['555-4-COT26'], 'el detalle no era del rubro');

  let html = await (await fetch(`${srv.url}/licitaciones`, { headers: AUTH })).text();
  assert.match(html, /Producción de eventos de verano 2027/);
  assert.match(html, /vie, 15 ene, 15:00/, 'hora de Chile en la página');
  assert.match(html, /Precio referencial: 500 UF/);
  assert.match(html, /Monto no publicado/);
  assert.match(html, /Presupuesto disponible: \$900\.000/);
  assert.match(html, /IVA: ver bases/);
  assert.match(html, /Nueva/);
  assert.match(html, /Municipalidad de La Pintana · Región Metropolitana/);
  assert.ok(!/La Pintana · La Pintana/.test(html), 'sin la comuna repetida');
  assert.match(html, /cierra mañana|cierra en \d+ h/);
  for (const t of [html, JSON.stringify(a), JSON.stringify(b), fs.readFileSync(file, 'utf8')]) assert.ok(!t.includes(TICKET), 'la clave no aparece');

  // «Nueva» sigue mientras Cote no la haya visto hace más de 12 horas (abrir la página otra vez no la apaga)
  html = await (await fetch(`${srv.url}/licitaciones`, { headers: AUTH })).text();
  assert.match(html, /Nueva/);

  // Segunda búsqueda: Render no se vuelve a pedir, los detalles tampoco, ni las de Compra Ágil ya rechazadas
  const antes = m.log.mp; const antesDet = m.log.mp2det.length;
  const b2 = await buscar(srv);
  assert.equal(b2.ultima.nuevas, 0);
  assert.equal(m.log.render, 2);
  assert.equal(m.log.mp - antes, 1, 'solo el listado: los detalles ya estaban (también el de la de Duet)');
  assert.equal(m.log.mp2det.length, antesDet, 'no se vuelve a pedir el detalle de Compra Ágil');

  // «No me sirve» la saca de la lista, y se puede volver a mostrar
  const form = { ...AUTH, 'content-type': 'application/x-www-form-urlencoded' };
  let r = await fetch(`${srv.url}/licitaciones/ocultar`, { method: 'POST', headers: form, body: 'codigo=1111-1-LE26', redirect: 'manual' });
  assert.equal(r.status, 303);
  assert.ok(!(await api(srv)).items.find((x) => x.codigo === '1111-1-LE26'));
  r = await fetch(`${srv.url}/licitaciones/mostrar`, { method: 'POST', headers: form, body: 'codigo=1111-1-LE26', redirect: 'manual' });
  assert.ok((await api(srv)).items.find((x) => x.codigo === '1111-1-LE26'));
  html = await (await fetch(`${srv.url}/licitaciones?ocultas=1`, { headers: AUTH })).text();
  assert.match(html, /Ya la revisó Duet/);
});

test('licitaciones: si Compra Ágil dice que se acabó la cuota, se deja de consultar ese día', async () => {
  const m = await mockApis({ agil: '429' });
  const srv = await startServer({ env: { MP_URL: m.url, MP2_URL: m.url, MERCADOPUBLICO_TICKET: TICKET, LICIT_FILE: tmpFile(), LICIT_PAUSA_MS: '0' } });
  srvs.push(srv);
  const b = await buscar(srv);
  assert.match(b.error, /consultas de hoy/);
  assert.equal(m.log.mp2, 1, 'una sola consulta a Compra Ágil');
  assert.equal(m.log.render, 0, 'con la variable puesta no se va a Render');
  const html = await (await fetch(`${srv.url}/licitaciones`, { headers: AUTH })).text();
  assert.ok(!html.includes(TICKET));
});

test('licitaciones: si Compra Ágil rechaza la clave (403), no se siguen gastando consultas', async () => {
  const m = await mockApis({ agil: '403' });
  const srv = await startServer({ env: { MP_URL: m.url, MP2_URL: m.url, MERCADOPUBLICO_TICKET: TICKET, LICIT_FILE: tmpFile(), LICIT_PAUSA_MS: '0' } });
  srvs.push(srv);
  const b = await buscar(srv);
  assert.match(b.error, /clave no es válida/);
  assert.equal(m.log.mp2, 1);
});
