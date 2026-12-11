// Programación KRB (Code 3): la cartelera de solo lectura para Code 2 (orden de Code 0, 28 nov) y el respaldo
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, ADMIN } = require('../helpers');

const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); });

test('cartelera de solo lectura: show y artista, nunca personas ni a quién se paga', async () => {
  const srv = await startServer();
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  assert.ok(tok);
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial 80s', artista: 'Marcelo Durán', persona: 'Productora XYZ' }, dj: 'Oscar' } }, tok);
  const r = await j('GET', '/api/prog/cartelera?m=2026-12');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const c = await r.json();
  const tob = c.locales.find((l) => l.local === 'TOB');
  assert.deepEqual(tob.dias.map((d) => [d.fecha, d.show, d.artista]), [['2026-12-04', 'Especial 80s', 'Marcelo Durán']]);
  const txt = await (await j('GET', '/api/prog/cartelera?m=2026-12&formato=texto')).text();
  assert.match(txt, /Vier 04 - Noche de juegos \+ Especial 80s \(Marcelo Durán\)/);
  assert.doesNotMatch(txt, /bingo/i);
  assert.doesNotMatch(JSON.stringify(c) + txt, /XYZ|Oscar|monto/i);
  // el respaldo sí pide la clave
  assert.equal((await j('GET', '/api/prog/respaldo')).status, 401);
  assert.equal((await j('GET', '/api/prog/respaldo', null, tok)).status, 200);
});

test('revisar turnos: avisos y cambios sin montos, y pide la clave', async () => {
  const srv = await startServer();
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  assert.equal((await j('GET', '/api/prog/revisar?m=2026-12')).status, 401);
  // viernes 4 en Tobalaba: show, sin DJ (la semana tipo tiene a Oscar)
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial 80s' }, cantante: 'Andrés' } }, tok);
  const r = await (await j('GET', '/api/prog/revisar?m=2026-12', null, tok)).json();
  assert.ok(r.avisos.some((a) => a.fecha === '2026-12-04' && a.local === 'TOB' && /Falta DJ/.test(a.texto)));
  assert.ok(r.avisos.some((a) => a.fecha === '2026-12-05' && a.local === 'MK' && /Falta el show/.test(a.texto)));
  assert.equal(r.sinFoto, true);
  // con punto de partida, un cambio sale en palabras
  await j('POST', '/api/prog/glosa/base', { mes: '2026-12' }, tok);
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial 80s' }, cantante: 'Priss' } }, tok);
  const r2 = await (await j('GET', '/api/prog/revisar?m=2026-12', null, tok)).json();
  assert.ok(r2.cambios.some((c) => /Andr.s → Priss/i.test(c.texto)), JSON.stringify(r2.cambios));
  assert.doesNotMatch(JSON.stringify([r2.avisos, r2.cambios, r2.personas]).replace(/\d{4}-\d{2}-\d{2}/g, ''), /\$|\d{4,}/);
});

test('turnos extra entre paréntesis: el monto va a mano y sin él no se envía', async () => {
  const srv = await startServer({ env: { PROG_GLOSA_TEST_URL: 'http://127.0.0.1:9/no-hay' } });
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  // «Caro (Guille)» en la cámara en vivo y «Priss (Kony)» de cantante: los dos entre paréntesis quedan como turno extra
  const c = (await (await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial' }, camH: 'Caro (Guille)', cantante: 'Priss (Kony)' } }, tok)).json()).celda;
  assert.equal(c.camHx, 'Guille'); assert.equal(c.cantantex, 'Kony');
  // una tarifa general de cámara no se usa para el turno extra
  await j('POST', '/api/prog/tarifas', { tarifas: [{ persona: '*', rol: 'cam', local: '*', dia: '*', monto: 1000 }] }, tok);
  const r = await (await j('GET', '/api/prog/revisar?m=2026-12', null, tok)).json();
  assert.ok(r.avisos.some((a) => /Falta el monto de Guille \(turno extra/.test(a.texto)), JSON.stringify(r.avisos));
  assert.ok(r.avisos.some((a) => /Falta el monto de Kony/.test(a.texto)));
  const e = await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
  assert.equal(e.status, 409);
  const ej = await e.json();
  assert.deepEqual(ej.faltanExtras.map((x) => [x.fecha, x.local, x.rol, x.nombre]).sort(), [['2026-12-04', 'TOB', 'camHx', 'Guille'], ['2026-12-04', 'TOB', 'cantantex', 'Kony']]);
  // con los montos a mano ya no se detiene
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { ...c, montos: { camHx: 1, cantantex: 2 } } }, tok);
  const r2 = await (await j('GET', '/api/prog/revisar?m=2026-12', null, tok)).json();
  assert.ok(!r2.avisos.some((a) => /turno extra/.test(a.texto)));
  assert.notEqual((await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok)).status, 409);
});

test('Noche de juegos en Tobalaba y Tarde de juegos en Frida (Cote, 28 nov): nada escribe «Bingo» solo', async () => {
  const srv = await startServer();
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial Rock' }, editor: 'Vero' } }, tok);
  await j('POST', '/api/prog/celda', { fecha: '2026-12-06', local: 'FRIDA', celda: { show: { tipo: 'bingo' }, editor: 'Meni' } }, tok);
  await j('POST', '/api/prog/celda', { fecha: '2026-12-03', local: 'MK', celda: { show: { tipo: 'bingo' } } }, tok);
  const c = await (await j('GET', '/api/prog/cartelera?m=2026-12')).json();
  assert.equal(c.locales.find((l) => l.local === 'TOB').dias[0].cartelera, 'Noche de juegos + Especial Rock');
  assert.equal(c.locales.find((l) => l.local === 'MK').dias[0].cartelera, 'Noche de juegos');
  assert.equal(c.locales.find((l) => l.local === 'FRIDA').dias[0].cartelera, 'Tarde de juegos');
  const a = await (await j('GET', '/api/prog/archivos?m=2026-12', null, tok)).json();
  assert.match(a.cartelera, /Dom 6 - Tarde de juegos/);
  assert.match(a.camaras, /Frida Tarde de juegos: Meni/);
  assert.ok(a.filas.some((f) => f[1] === 'FRIDA' && f[2] === 'SHOW' && f[3] === 'Tarde de juegos'));
  assert.ok(a.filas.some((f) => f[1] === 'MK' && f[2] === 'SHOW' && f[3] === 'Noche de juegos'));
  assert.doesNotMatch(JSON.stringify(a.filas), /los juegos de/i);
  assert.doesNotMatch(a.cartelera + a.camaras + a.entretencion + a.turnos, /bingo/i);
});

test('cargar un mes ya hecho: primero muestra las diferencias y no cambia nada', async () => {
  const srv = await startServer();
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'TOB', celda: { show: { tipo: 'otro', nombre: 'Especial Rock' } } }, tok);
  const a = await (await j('GET', '/api/prog/archivos?m=2026-12', null, tok)).json();
  const nuevo = a.cartelera.replace('Especial Rock', 'Especial Pop');
  assert.equal((await j('POST', '/api/prog/importar/previa', { mes: '2026-12', cartelera: nuevo })).status, 401);
  const r = await (await j('POST', '/api/prog/importar/previa', { mes: '2026-12', cartelera: nuevo }, tok)).json();
  const d = r.lista.find((x) => x.fecha === '2026-12-04' && x.local === 'TOB');
  assert.ok(d && /Especial Rock → .*Especial Pop/.test(d.texto), JSON.stringify(r.lista));
  // nada se guardó
  const m = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  assert.equal(m.fechas.find((x) => x.fecha === '2026-12-04').locales.TOB.show.nombre, 'Especial Rock');
  // al aceptar, queda el nuevo
  await j('POST', '/api/prog/importar', { mes: '2026-12', cartelera: nuevo }, tok);
  const m2 = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  assert.equal(m2.fechas.find((x) => x.fecha === '2026-12-04').locales.TOB.show.nombre, 'Especial Pop');
});

test('órdenes de Cote del 1 dic: Fer entre paréntesis no se paga, sin aviso de monto del show, notas no son personas, «Noche de juegos +» se paga', async () => {
  const srv = await startServer();
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  await j('POST', '/api/prog/personas', { personas: [{ nombre: 'Fer', codigo: 'FER', roles: ['ent', 'cam'] }, { nombre: 'Caro', codigo: 'CARO', roles: ['cam'] }] }, tok);
  await j('POST', '/api/prog/celda', { fecha: '2026-12-03', local: 'MK', celda: { show: { tipo: 'otro', nombre: 'Noche de juegos + Doble de George Michael', persona: 'Rafa' }, camH: 'Caro (Fer)' } }, tok);
  const r = await (await j('GET', '/api/prog/revisar?m=2026-12', null, tok)).json();
  assert.ok(!r.avisos.some((a) => /Fer/.test(a.texto) && /turno extra/.test(a.texto)), JSON.stringify(r.avisos));
  const a = await (await j('GET', '/api/prog/archivos?m=2026-12', null, tok)).json();
  assert.ok(!a.faltan.some((t) => /monto del show/.test(t)));
  assert.ok(!a.detalle.some((d) => d.codigo === 'FER'));
  const m = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  assert.ok(m.pagadores.includes('Rafa'));
  // el show con «+» ya no es interno: su monto entra
  await j('POST', '/api/prog/celda', { fecha: '2026-12-03', local: 'MK', celda: { show: { tipo: 'otro', nombre: 'Noche de juegos + Doble de George Michael', persona: 'Rafa', monto: 5 }, camH: 'Caro (Fer)' } }, tok);
  const a2 = await (await j('GET', '/api/prog/archivos?m=2026-12', null, tok)).json();
  assert.ok(a2.shows.some((x) => x.local === 'MK' && x.dia === 3));
  // las notas no se cargan como personas
  await j('POST', '/api/prog/importar', { mes: '2026-12', entretencion: '12 Turnos Entretención Diciembre 2026\n\nDom 27\nFrida: ‼️ Jue 24 y Vier 25 Cerrado\n' }, tok);
  const m2 = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  assert.ok(!(m2.fechas.find((x) => x.fecha === '2026-12-27').locales.FRIDA.dj || '').includes('Cerrado'));
});

// Orden de Cote (4 dic, por Code 0): «esa parte donde están los shows escritos a mano no debería ir más y debería ser
// automático». La GLOSA manda en los shows: la plataforma los lee de ahí y nunca los envía (ni sus montos).
test('shows desde la GLOSA: se leen solos y no se envían', async () => {
  const http = require('http');
  let glosaVersion = 12; let recibido = null;
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/glosa')) return res.end(JSON.stringify({ pestana: 'DICIEMBRE26 MASTER TOTAL', cartelera: [{ dia: 'VIERNES 4', show: 'ESPECIAL DIVAS "LORETTO CANALES" (LORETO CANALES)' }, { dia: 'SABADO 5', show: 'BON JOVI (X)' }], horarios: [] }));
    if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { recibido = JSON.parse(b); res.end(JSON.stringify({ ok: true, version: glosaVersion })); }); return; }
    res.end(JSON.stringify({ ok: true, version: glosaVersion, filas: [] }));
  });
  await new Promise((r) => mock.listen(0, r));
  const base = `http://localhost:${mock.address().port}`;
  const srv = await startServer({ env: { GLOSA_TEST_URL: `${base}/glosa`, PROG_GLOSA_TEST_URL: `${base}/script` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    await j('POST', '/api/prog/glosa', { url: '' }, tok);
    await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'MK', celda: { show: { tipo: 'piano', persona: 'X', monto: 100 } } }, tok);
    await j('POST', '/api/prog/celda', { fecha: '2026-12-05', local: 'MK', celda: { show: { tipo: 'tributo', nombre: 'Bon Jovi', banda: true } } }, tok);
    const s = await (await j('POST', '/api/prog/glosa/shows', { mes: '2026-12' }, tok)).json();
    assert.ok(s.cambiados >= 1); // el simulador entrega la misma GLOSA a los tres locales
    const d = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
    const cel = (f) => d.fechas.find((x) => x.fecha === f).locales.MK.show;
    assert.equal(cel('2026-12-04').nombre, 'ESPECIAL DIVAS');
    assert.equal(cel('2026-12-04').artista, 'LORETTO CANALES');
    // el mismo show que en la GLOSA se queda como está (sabe que es banda tributo)
    assert.equal(cel('2026-12-05').tipo, 'tributo'); assert.equal(cel('2026-12-05').banda, true);
    // la cartelera de la Sala lo sigue diciendo con su tipo
    const c = await (await j('GET', '/api/light/cartelera?local=kennedy')).json();
    assert.ok(JSON.stringify(c).includes('BANDA TRIBUTO A BON JOVI') || !JSON.stringify(c).includes('BON JOVI'));
    // con un script anterior a la versión 14 no se envía (podría pisar lo escrito a mano)
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
    let e; for (let i = 0; i < 50; i++) { e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(e.estado, 'error'); assert.match(e.error, /versión anterior/); assert.equal(recibido, null);
    // con la versión 14: va sin nombres de shows ni montos
    glosaVersion = 14;
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
    for (let i = 0; i < 50; i++) { e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(e.estado, 'listo', JSON.stringify(e));
    assert.deepEqual(recibido.shows, []);
    const sh = recibido.filas.filter((f) => f[2] === 'SHOW');
    assert.ok(sh.length >= 2); assert.ok(sh.every((f) => f[3] === ''));
    assert.ok(sh.some((f) => f[0] === '5' && f[4] === 'BANDA'));
    assert.doesNotMatch(JSON.stringify(recibido), /DIVAS|Bon Jovi|PIANO/i);
    // «solo los cambios» manda también lo que había antes, para que el script no pise lo cambiado a mano en la GLOSA
    await j('POST', '/api/prog/tarifas', { tarifas: [{ persona: '*', rol: 'ent', local: '*', dia: '*', monto: 1000 }] }, tok);
    const est = async () => { for (let i = 0; i < 50; i++) { e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); } return e; };
    await j('POST', '/api/prog/glosa/base', { mes: '2026-12' }, tok);
    const c4 = d.fechas.find((x) => x.fecha === '2026-12-04').locales.MK;
    await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'MK', celda: { ...c4, dj: 'Oscar' } }, tok);
    recibido = null;
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12', soloCambios: true }, tok);
    assert.equal((await est()).estado, 'listo', JSON.stringify(e));
    assert.ok(recibido.cambios.personas.length >= 1);
    assert.ok(recibido.cambios.personas.every((p) => 'antes' in p), JSON.stringify(recibido.cambios));
    assert.deepEqual(recibido.cambios.shows, []);
    // con el script anterior, tampoco «solo los cambios»
    glosaVersion = 12; recibido = null;
    await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'MK', celda: { ...c4, dj: '' } }, tok);
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12', soloCambios: true }, tok);
    assert.equal((await est()).estado, 'error'); assert.equal(recibido, null);
  } finally { mock.close(); }
});

// Atajo del iPhone (Cote, 10 dic): las notas llegan con la clave del atajo, se carga lo que cambió y se envían solo los cambios
test('atajo de las notas: carga lo que cambió y lo envía a la GLOSA', async () => {
  const http = require('http');
  const recibidos = [];
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { recibidos.push(JSON.parse(b)); res.end(JSON.stringify({ ok: true, version: 14 })); }); return; }
    res.end(JSON.stringify({ ok: true, version: 14, filas: [] }));
  });
  await new Promise((r) => mock.listen(0, r));
  const srv = await startServer({ env: { PROG_GLOSA_TEST_URL: `http://localhost:${mock.address().port}/script` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    const h = new Date(Date.now() - 3 * 3600e3); const y = h.getUTCFullYear(); const m = h.getUTCMonth() + 1; const mes = `${y}-${String(m).padStart(2, '0')}`;
    const viernes = [...Array(28)].map((_, i) => new Date(Date.UTC(y, m - 1, i + 1))).find((d) => d.getUTCDay() === 5).getUTCDate();
    const fecha = `${mes}-${String(viernes).padStart(2, '0')}`;
    await j('POST', '/api/prog/tarifas', { tarifas: [{ persona: '*', rol: 'dj', local: '*', dia: '*', monto: 1000 }] }, tok);
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Oscar' } }, tok);
    await j('POST', '/api/prog/glosa/base', { mes }, tok);
    const at = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    const k = at.url.split('k=')[1];
    const a = await (await j('GET', `/api/prog/archivos?m=${mes}`, null, tok)).json();
    // sin la clave, nada
    assert.equal((await fetch(srv.url + '/api/prog/notas?k=mala', { method: 'POST', body: a.entretencion })).status, 401);
    // Cote cambia en la nota a Oscar por Fer; la nota de otro texto no cuenta
    const nota = a.entretencion.replace(/Oscar/, 'Fer') + '\nTextos Publicaciones\nHola Oscar';
    const r = await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: nota });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /1 cambio cargado/);
    let ok = false; for (let i = 0; i < 50 && !ok; i++) { ok = recibidos.some((x) => x.cambios); if (!ok) await new Promise((res) => setTimeout(res, 100)); }
    assert.ok(ok, 'se envió a la GLOSA');
    const env = recibidos.find((x) => x.cambios);
    assert.ok(env.cambios.personas.some((p) => p.codigo === 'FER' && p.monto > 0));
    const d = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    assert.equal(d.fechas.find((x) => x.fecha === fecha).locales.MK.dj, 'Fer');
    // la misma nota otra vez: sin cambios
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: nota })).text(), /sin cambios/);
  } finally { mock.close(); }
});
