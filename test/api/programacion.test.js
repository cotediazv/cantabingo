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
  // un evento del lunes no se pega al domingo (Duet, 11 dic: el lunes 7 cayó en el domingo 6 en Frida)
  await j('POST', '/api/prog/importar', { mes: '2026-12', entretencion: 'Dom 6\nFrida: Oscar - Priss - Gonzalo\nLun 7\nFrida: Evento - Andres - Lore' }, tok);
  const m3 = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  const f6 = m3.fechas.find((x) => x.fecha === '2026-12-06').locales.FRIDA;
  assert.deepEqual([f6.dj, f6.cantante, f6.animador], ['Oscar', 'Priss', 'Gonzalo']);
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

// Desde el 11 dic manda la nota (Cote: «el que manda es… la nota… Tanto show como turnos»): la plataforma ya no toma los
// shows de la GLOSA y los envía (sin monto ni «a nombre de»), solo con el script versión 15
test('manda la nota: los shows van a la GLOSA sin montos, con quien cobra, y solo con el script v15', async () => {
  const http = require('http');
  let glosaVersion = 14; let recibido = null;
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/glosa')) return res.end(JSON.stringify({ pestana: 'DICIEMBRE26 MASTER TOTAL', cartelera: [{ dia: 'VIERNES 4', show: 'ESPECIAL DIVAS "LORETTO CANALES" (LORETO CANALES)' }], horarios: [] }));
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
    await j('POST', '/api/prog/celda', { fecha: '2026-12-04', local: 'MK', celda: { show: { tipo: 'piano', persona: 'X', monto: 100 } } }, tok);
    await j('POST', '/api/prog/celda', { fecha: '2026-12-05', local: 'MK', celda: { show: { tipo: 'tributo', nombre: 'Bon Jovi', banda: true, persona: 'Productora' } } }, tok);
    // la GLOSA ya no cambia los shows de la plataforma
    assert.equal((await (await j('POST', '/api/prog/glosa/shows', { mes: '2026-12' }, tok)).json()).cambiados, 0);
    const d = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
    assert.equal(d.fechas.find((x) => x.fecha === '2026-12-04').locales.MK.show.tipo, 'piano');
    const est = async () => { let e; for (let i = 0; i < 50; i++) { e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); } return e; };
    // con un script anterior a la versión 15 no se envía
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
    let e = await est();
    assert.equal(e.estado, 'error'); assert.match(e.error, /versión 15/); assert.equal(recibido, null);
    glosaVersion = 15;
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12' }, tok);
    assert.equal((await est()).estado, 'listo');
    const sh = recibido.filas.filter((f) => f[2] === 'SHOW');
    // quien cobra va entre paréntesis (Cote, 11 dic: Azúcar Producciones); el monto nunca
    assert.ok(sh.some((f) => f[0] === '4' && f[3] === 'PIANO MAN (X)'));
    assert.ok(sh.some((f) => f[0] === '5' && f[3] === 'BON JOVI (PRODUCTORA)' && f[4] === 'BANDA'));
    assert.deepEqual(recibido.shows, []);
    assert.doesNotMatch(JSON.stringify(recibido.filas), /100/);
    // cambia el show en la plataforma: «solo los cambios» lo manda con lo que había antes
    const c5 = d.fechas.find((x) => x.fecha === '2026-12-05').locales.MK;
    await j('POST', '/api/prog/celda', { fecha: '2026-12-05', local: 'MK', celda: { ...c5, show: { tipo: 'doble', nombre: 'Chayanne' } } }, tok);
    recibido = null;
    await j('POST', '/api/prog/glosa/enviar', { mes: '2026-12', soloCambios: true }, tok);
    assert.equal((await est()).estado, 'listo');
    assert.deepEqual(recibido.cambios.shows, [{ dia: 5, local: 'MK', nombre: 'CHAYANNE', antes: 'BON JOVI (PRODUCTORA)' }]);
    assert.ok(recibido.cambios.presupuesto.some((p) => p.dia === 5 && !p.banda && p.antes.banda)); // sin batería
    assert.equal(recibido.origen, 'Programación');
  } finally { mock.close(); }
});

// Atajo del iPhone (Cote, 10 dic): las notas llegan con la clave del atajo, se carga lo que cambió y se envían solo los cambios
test('atajo de las notas: carga lo que cambió y lo envía a la GLOSA', async () => {
  const http = require('http');
  const recibidos = []; const notasG = [];
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { const x = JSON.parse(b); if (x.nota) { notasG.push(x.nota); return res.end(JSON.stringify({ ok: true, version: 16, nota: true })); } recibidos.push(x); res.end(JSON.stringify({ ok: true, version: 16 })); }); return; }
    res.end(JSON.stringify({ ok: true, version: 15, filas: [] }));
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
    await j('POST', '/api/prog/tarifas', { tarifas: [{ persona: '*', rol: 'dj', local: '*', dia: '*', monto: 1000 }, { persona: '*', rol: 'cam', local: '*', dia: '*', monto: 1000 }] }, tok);
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Oscar' } }, tok);
    await j('POST', '/api/prog/glosa/base', { mes }, tok);
    const at = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    const k = at.url.split('k=')[1];
    const a = await (await j('GET', `/api/prog/archivos?m=${mes}`, null, tok)).json();
    // sin la clave, nada
    assert.equal((await fetch(srv.url + '/api/prog/notas?k=mala', { method: 'POST', body: a.entretencion })).status, 401);
    // Cote cambia en la nota a Oscar por Fer; la nota de otro texto no cuenta
    const nota = a.entretencion.replace(/Oscar/, 'Fer') + '\nTextos Publicaciones\nHola Oscar';
    // la primera nota queda como punto de partida, sin cargar nada (11 dic: se compara con la nota anterior)
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: a.entretencion })).text(), /punto de partida/);
    const r = await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: nota });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /los envío a la GLOSA/);
    let ok = false; for (let i = 0; i < 50 && !ok; i++) { ok = recibidos.some((x) => x.cambios); if (!ok) await new Promise((res) => setTimeout(res, 100)); }
    assert.ok(ok, 'se envió a la GLOSA');
    const env = recibidos.find((x) => x.cambios);
    assert.ok(env.cambios.personas.some((p) => p.codigo === 'FER' && p.monto > 0));
    assert.equal(env.origen, 'Atajo del iPhone');
    const d = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    assert.equal(d.fechas.find((x) => x.fecha === fecha).locales.MK.dj, 'Fer');
    // la misma nota otra vez: sin cambios
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: nota })).text(), /sin cambios/);
    // Dos notas con el mismo título (11 dic): manda la primera (la más reciente); la más antigua no tapa el cambio
    const t2 = await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: `${a.entretencion.replace(/Oscar/, 'Nico')}\n${a.entretencion}` })).text();
    assert.match(t2, /sale Fer, entra Nico/);
    assert.match(t2, /No usé esta nota repetida, más antigua/);
    const d2 = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    assert.equal(d2.fechas.find((x) => x.fecha === fecha).locales.MK.dj, 'Nico');
    // Nota con lista de checks (11 dic: «- [x] Frida: Nico - Kony»): el check no impide leer la línea
    const conCheck = a.entretencion.replace(/Oscar/, 'Lore').split('\n').map((s, i) => (i && s.trim() ? `- [${i % 2 ? 'x' : ' '}] ${s}` : s)).join('\n');
    const t3 = await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: conCheck })).text();
    assert.match(t3, /sale Nico, entra Lore/);
    const d3 = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    assert.equal(d3.fechas.find((x) => x.fecha === fecha).locales.MK.dj, 'Lore');
    // Lo que no cambió entre la nota anterior y esta no se toca, aunque Programación diga otra cosa (11 dic)
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Juan' } }, tok);
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: conCheck })).text(), /sin cambios/);
    const d4 = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    assert.equal(d4.fechas.find((x) => x.fecha === fecha).locales.MK.dj, 'Juan');
    // Caso de Cote (11 dic): la nota pasa de Danna a Kony, pero Programación ya tenía a Kony y la plataforma creía que
    // la GLOSA también; el cambio de la nota igual se envía (Kony con su monto y Danna en cero)
    const conDanna = a.entretencion.replace(/Oscar/, 'Danna');
    await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: conDanna });
    for (let i = 0; i < 50; i++) { const e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((res) => setTimeout(res, 100)); }
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Kony' } }, tok);
    await j('POST', '/api/prog/glosa/base', { mes }, tok);
    recibidos.length = 0;
    const t5 = await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: conDanna.replace('Danna', 'Kony') })).text();
    assert.match(t5, /sale Danna, entra Kony\); los envío a la GLOSA/);
    // Cada nota que llega queda copiada en la hoja NOTAS de la GLOSA (Cote, 11 dic), con la hora de Chile
    assert.match(t5, /Guardé la nota en la hoja NOTAS de la GLOSA/);
    const ng = notasG[notasG.length - 1];
    assert.ok(ng && /Kony/.test(ng.texto) && !/Danna/.test(ng.texto) && /\d{2}:\d{2}/.test(ng.cuando) && ng.origen === 'Atajo del iPhone', JSON.stringify(ng));
    let ok5 = false; for (let i = 0; i < 50 && !ok5; i++) { ok5 = recibidos.some((x) => x.cambios); if (!ok5) await new Promise((res) => setTimeout(res, 100)); }
    assert.ok(ok5, 'el cambio de la nota se envió');
    const pp = recibidos.find((x) => x.cambios).cambios.personas;
    assert.ok(pp.some((p) => p.codigo === 'KONY' && p.monto > 0), JSON.stringify(pp));
    assert.ok(pp.some((p) => p.codigo === 'DANNA' && p.monto === 0), JSON.stringify(pp));
    // después del envío ya no queda nada forzado
    for (let i = 0; i < 50; i++) { const e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((res) => setTimeout(res, 100)); }
    assert.equal((await (await j('GET', `/api/prog/glosa/cambios?m=${mes}`, null, tok)).json()).lista.length, 0);
    // Turno extra sin monto (Cote, 11 dic: «que esto sea automático»): el atajo envía igual lo demás y avisa cuál falta
    const fecha2 = `${mes}-${String(viernes + 7).padStart(2, '0')}`;
    await j('POST', '/api/prog/celda', { fecha: fecha2, local: 'MK', celda: { abierto: true, camH: 'Caro (Guille)' } }, tok);
    recibidos.length = 0;
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: conDanna.replace('Danna', 'Nico') })).text(), /los envío a la GLOSA/);
    let ok6 = false; for (let i = 0; i < 50 && !ok6; i++) { ok6 = recibidos.some((x) => x.cambios); if (!ok6) await new Promise((res) => setTimeout(res, 100)); }
    assert.ok(ok6, 'se envió aunque falte el monto del turno extra');
    const p6 = recibidos.find((x) => x.cambios).cambios.personas;
    assert.ok(p6.some((p) => p.codigo === 'NICO' && p.monto > 0) && !p6.some((p) => p.codigo === 'GUILLE'), JSON.stringify(p6));
    let ult = ''; for (let i = 0; i < 50 && !/No envié/.test(ult); i++) { ult = (await (await j('GET', '/api/prog/atajo', null, tok)).json()).ultimo.resumen; if (!/No envié/.test(ult)) await new Promise((res) => setTimeout(res, 100)); }
    assert.match(ult, /No envié el turno extra de Guille, Vie \d+ en [^:]+: falta el monto entre paréntesis/);
    // La notificación dice cómo terminó: «enviado a la GLOSA: N cambios»
    assert.match(ult, /enviado a la GLOSA: 1 cambio\./);
    // Mes nuevo (Cote, 11 dic): la primera nota de un mes que no está en la GLOSA se carga y se envía completa, sin freno
    const sig = new Date(Date.UTC(y, m, 1)); const mes2 = `${sig.getUTCFullYear()}-${String(sig.getUTCMonth() + 1).padStart(2, '0')}`;
    await j('POST', '/api/prog/celda', { fecha: `${mes2}-10`, local: 'MK', celda: { abierto: true, dj: 'Oscar', camH: 'Caro', camV: 'Liza' } }, tok);
    const a2 = await (await j('GET', `/api/prog/archivos?m=${mes2}`, null, tok)).json();
    await j('POST', '/api/prog/celda', { fecha: `${mes2}-10`, local: 'MK', celda: { abierto: false } }, tok);
    recibidos.length = 0;
    const t7 = await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: a2.entretencion })).text();
    assert.match(t7, /mes nuevo\. Lo cargué completo en Programación y lo envío completo a la GLOSA/);
    assert.match(t7, /enviado a la GLOSA completo/);
    const full = recibidos.find((x) => x.llenar);
    assert.ok(full && !full.cambios && full.detalle.some((p) => p.codigo === 'OSCAR'), 'se envió el mes completo');
    const d7 = await (await j('GET', `/api/prog/mes?m=${mes2}`, null, tok)).json();
    assert.equal(d7.fechas.find((x) => x.fecha === `${mes2}-10`).locales.MK.dj, 'Oscar');
    assert.ok(!d7.fechas.find((x) => x.fecha === `${mes2}-10`).locales.MK.camH, 'las cámaras aún no llegan');
    // Después llega la primera nota de cámaras de ese mes (Cote, 13 dic: «debería ser automático»): se carga entera y se
    // envía, no queda solo como punto de partida
    recibidos.length = 0;
    const t8 = await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: a2.camaras })).text();
    assert.match(t8, /primera nota de turnos de cámaras de este mes\. La cargué completa en Programación y la envío a la GLOSA/);
    assert.doesNotMatch(t8, /punto de partida/);
    const d8 = await (await j('GET', `/api/prog/mes?m=${mes2}`, null, tok)).json();
    assert.equal(d8.fechas.find((x) => x.fecha === `${mes2}-10`).locales.MK.camH, 'Caro');
    let ok8 = false; for (let i = 0; i < 50 && !ok8; i++) { ok8 = recibidos.some((x) => x.cambios); if (!ok8) await new Promise((res) => setTimeout(res, 100)); }
    assert.ok(ok8, 'las cámaras se enviaron a la GLOSA');
  } finally { mock.close(); }
});

// Respuestas de Cote (11 dic): freno con más de 2 cambios, «Cerrado» borra el día y la GLOSA de prueba para noviembre
test('atajo: freno con más de 2 cambios, día cerrado y GLOSA de prueba', async () => {
  const http = require('http');
  const recibidos = [];
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { const x = JSON.parse(b); if (x.nota) return res.end(JSON.stringify({ ok: true, version: 16, nota: true })); recibidos.push({ url: req.url, ...x }); res.end(JSON.stringify({ ok: true, version: 16 })); }); return; }
    res.end(JSON.stringify({ ok: true, version: 15, filas: [] }));
  });
  await new Promise((r) => mock.listen(0, r));
  const port = mock.address().port;
  const srv = await startServer({ env: { PROG_GLOSA_TEST_URL: `http://127.0.0.1:${port}/script` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    const h = new Date(Date.now() - 3 * 3600e3); const y = h.getUTCFullYear(); const m = h.getUTCMonth() + 1; const mes = `${y}-${String(m).padStart(2, '0')}`;
    const viernes = [...Array(28)].map((_, i) => new Date(Date.UTC(y, m - 1, i + 1))).find((d) => d.getUTCDay() === 5).getUTCDate();
    const fecha = `${mes}-${String(viernes).padStart(2, '0')}`;
    await j('POST', '/api/prog/tarifas', { tarifas: [{ persona: '*', rol: 'ent', local: '*', dia: '*', monto: 1000 }] }, tok);
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Oscar', cantante: 'Priss', animador: 'Gonzalo', show: { tipo: 'doble', nombre: 'Chayanne' } } }, tok);
    const fecha2 = `${mes}-${String(viernes + 7).padStart(2, '0')}`;
    await j('POST', '/api/prog/celda', { fecha: fecha2, local: 'MK', celda: { abierto: true, dj: 'Lore', cantante: 'Dani', animador: 'Rafa' } }, tok);
    await j('POST', '/api/prog/glosa/base', { mes }, tok);
    const k = (await (await j('GET', '/api/prog/atajo', null, tok)).json()).url.split('k=')[1];
    const a = await (await j('GET', `/api/prog/archivos?m=${mes}`, null, tok)).json();
    const nota = (t) => fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: t }).then((r) => r.text());
    assert.match(await nota(a.entretencion), /punto de partida/);
    // 6 personas cambian (Cote, 11 dic: freno en 5): no se envía, queda pendiente
    const t1 = await nota(a.entretencion.replace('Oscar', 'Fer').replace('Priss', 'Kony').replace('Gonzalo', 'Nico').replace('Lore', 'Mati').replace('Dani', 'Sofi').replace('Rafa', 'Tomi'));
    assert.match(t1, /más de 5/);
    assert.match(t1, /sale Oscar, entra Fer/);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(recibidos.length, 0);
    let at = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    assert.equal(at.pendientes.length, 1); assert.ok(at.pendientes[0].lista.length > 5);
    // Cote lo confirma
    assert.equal((await j('POST', '/api/prog/atajo/enviar', { mes }, tok)).status, 200);
    for (let i = 0; i < 50 && !recibidos.length; i++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(recibidos[0].cambios.personas.some((p) => p.codigo === 'KONY'));
    for (let i = 0; i < 50; i++) { const e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); }
    at = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    assert.equal(at.pendientes.length, 0);
    // «MK: Cerrado» en la cartelera: sin personas, sin show y sin presupuesto
    const dia = 'Vie';
    const c2 = await (await j('GET', `/api/prog/archivos?m=${mes}`, null, tok)).json();
    const cart = c2.cartelera.replace(new RegExp(`(${dia} ${viernes}) - .*Chayanne.*`), '$1 - Cerrado');
    assert.notEqual(cart, c2.cartelera);
    assert.match(await nota(c2.cartelera), /punto de partida/);
    recibidos.length = 0;
    assert.match(await nota(cart), /1 cambio \(Vie 4 MK: cerrado\); los envío/); // cerrar un día cuenta como un cambio
    for (let i = 0; i < 50 && !recibidos.length; i++) await new Promise((r) => setTimeout(r, 100));
    const cc = recibidos[0].cambios;
    assert.ok(cc.presupuesto.some((p) => !p.activo)); assert.deepEqual(cc.shows.map((x) => x.nombre), ['']);
    assert.ok(cc.personas.length >= 3 && cc.personas.every((p) => p.monto === 0));
    for (let i = 0; i < 50; i++) { const e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r) => setTimeout(r, 100)); }
    const d = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    const cel = d.fechas.find((x) => x.fecha === fecha).locales.MK;
    assert.equal(cel.abierto, false); assert.ok(!cel.dj && !cel.show);
    // descartar el aviso: los cambios quedan cargados para el próximo envío
    await nota(c2.entretencion.replace('Fer', 'Oscar').replace('Kony', 'Priss').replace('Nico', 'Gonzalo').replace(/\n\S+ \d+\n/, '\n'));
    at = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    if (at.pendientes.length) { await j('POST', '/api/prog/atajo/descartar', { mes }, tok); at = await (await j('GET', '/api/prog/atajo', null, tok)).json(); }
    assert.equal(at.pendientes.length, 0);
    // GLOSA de prueba: otra dirección, su propia foto y acepta noviembre de 2026
    assert.equal((await j('POST', '/api/prog/glosa/prueba', { url: `http://127.0.0.1:${port}/prueba/`, activa: true }, tok)).status, 200);
    await j('POST', '/api/prog/celda', { fecha: '2026-11-06', local: 'TOB', celda: { abierto: true, dj: 'Oscar' } }, tok);
    await j('POST', '/api/prog/glosa/base', { mes: '2026-11' }, tok);
    const nov = await (await j('GET', '/api/prog/archivos?m=2026-11', null, tok)).json();
    assert.match(await nota(nov.entretencion), /punto de partida/);
    recibidos.length = 0;
    assert.match(await nota(nov.entretencion.replace('Oscar', 'Fer')), /\(prueba\) Noviembre 2026: 1 cambio \([^)]*sale Oscar, entra Fer\); los envío a la GLOSA de prueba/);
    for (let i = 0; i < 50 && !recibidos.length; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(recibidos[0].url, '/prueba/');
    // al apagar la prueba, noviembre ya no se toca
    await j('POST', '/api/prog/glosa/prueba', { activa: false }, tok);
    assert.match(await nota(nov.entretencion.replace('Oscar', 'Nico')), /No encontré.*Llegaron 1 nota: 11 Turnos/);
    assert.match(await nota('solo un texto cualquiera'), /sin títulos de notas reconocibles; empieza con «solo un texto/);
    const at2 = await (await j('GET', '/api/prog/atajo', null, tok)).json();
    assert.match(at2.ultimo.resumen, /sin títulos de notas reconocibles/);
  } finally { mock.close(); }
});

// Tablero del Smart TV de Cote (11 dic): 4 semanas con lo de Programación, sus días en dorado y la planilla de Duet
// Cote, 11 dic: Nico, DJ de medio turno los jueves en Kennedy, va entre paréntesis y cobra lo mismo; el show va a la
// GLOSA con quien cobra entre paréntesis (Azúcar Producciones)
test('turno extra con tarifa exacta y show con quien cobra: se envían solos', async () => {
  const http = require('http');
  const recibidos = [];
  const mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { const x = JSON.parse(b); if (x.nota) return res.end(JSON.stringify({ ok: true, version: 16, nota: true })); recibidos.push(x); res.end(JSON.stringify({ ok: true, version: 16 })); }); return; }
    res.end(JSON.stringify({ ok: true, version: 16, filas: [] }));
  });
  await new Promise((r) => mock.listen(0, r));
  const srv = await startServer({ env: { PROG_GLOSA_TEST_URL: `http://127.0.0.1:${mock.address().port}/script` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    const h = new Date(Date.now() - 3 * 3600e3); const y = h.getUTCFullYear(); const m = h.getUTCMonth() + 1; const mes = `${y}-${String(m).padStart(2, '0')}`;
    const jueves = [...Array(28)].map((_, i) => new Date(Date.UTC(y, m - 1, i + 1))).find((d) => d.getUTCDay() === 4).getUTCDate();
    const fecha = `${mes}-${String(jueves).padStart(2, '0')}`;
    const t0 = [{ persona: '*', rol: 'ent', local: '*', dia: '*', monto: 1000 }];
    await j('POST', '/api/prog/tarifas', { tarifas: t0 }, tok);
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Fer (Nico)', animador: 'Gonzalo', show: { tipo: 'otro', nombre: 'Especial Divas', artista: 'Nurys', persona: 'Prod Uno' } } }, tok);
    let r = await (await j('GET', `/api/prog/mes?m=${mes}`, null, tok)).json();
    const pg = r.fechas.find((x) => x.fecha === fecha).locales.MK.pagos;
    assert.ok(pg.some((p) => p.codigo === 'NICO' && p.extra && p.falta), JSON.stringify(pg)); // sin tarifa exacta, a mano
    await j('POST', '/api/prog/glosa/base', { mes }, tok);
    // la tarifa general no vale para el extra; la exacta (persona, local y día) sí, y se envía sola
    const t1 = await (await j('POST', '/api/prog/tarifas', { tarifas: [...t0, { persona: 'Nico', rol: 'ent', local: 'MK', dia: '4', monto: 600 }] }, tok)).json();
    assert.match(t1.glosa, /envío 1 cambio a la GLOSA/);
    for (let i = 0; i < 50 && !recibidos.length; i++) await new Promise((r2) => setTimeout(r2, 100));
    assert.deepEqual(recibidos[0].cambios.personas.map((p) => [p.codigo, p.monto]), [['NICO', 600]]);
    for (let i = 0; i < 50; i++) { const e = await (await j('GET', '/api/prog/glosa/estado', null, tok)).json(); if (e.estado !== 'enviando') break; await new Promise((r2) => setTimeout(r2, 100)); }
    // quien cobra el show cambia: va entre paréntesis después del artista
    recibidos.length = 0;
    await j('POST', '/api/prog/celda', { fecha, local: 'MK', celda: { abierto: true, dj: 'Fer (Nico)', animador: 'Gonzalo', show: { tipo: 'otro', nombre: 'Especial Divas', artista: 'Nurys', persona: 'Prod Dos' } } }, tok);
    assert.equal((await j('POST', '/api/prog/glosa/enviar', { mes, soloCambios: true }, tok)).status, 200);
    for (let i = 0; i < 50 && !recibidos.length; i++) await new Promise((r2) => setTimeout(r2, 100));
    assert.deepEqual(recibidos[0].cambios.shows.map((x) => [x.nombre, x.antes]), [['ESPECIAL DIVAS "NURYS" (PROD DOS)', 'ESPECIAL DIVAS "NURYS" (PROD UNO)']]);
  } finally { mock.close(); }
});

test('tablero del TV: clave propia, 4 semanas sin montos, agenda y recuadros de la planilla', async () => {
  const http = require('http');
  const pedidas = [];
  const mock = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); pedidas.push(u.searchParams.get('sheet'));
    const hoja = u.searchParams.get('sheet');
    res.setHeader('Content-Type', 'text/csv');
    if (hoja === 'Agenda') res.end('"Fecha","Qué","Color"\n"2026-12-15","Pistas","rojo"\n"17/12/2026","No voy",""\n"2026-12-16","Ensayo KRB",""\n"2026-12-15","Cartelera de enero","","final"\n');
    else if (hoja === 'Zonas') res.end('"Zona","Título","Texto"\n"1","En qué estamos","Prueba GLOSA\nTablero TV"\n"9","x","fuera"\n');
    else if (hoja === 'Mostrar') res.end('"Mostrar"\n"Kennedy vertical"\n');
    else res.end('"Fecha","Qué","Color"\n');
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const srv = await startServer({ env: { PROG_TV_HOJA_TEST: `http://127.0.0.1:${mock.address().port}`, KRB_FECHA: '2026-12-16T15:00:00-03:00' } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t, h) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '', ...(h || {}) }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    await j('POST', '/api/prog/celda', { fecha: '2026-12-17', local: 'MK', celda: { show: { tipo: 'tributo', nombre: 'Bon Jovi', persona: 'Productora XYZ', monto: 500 }, dj: 'Oscar', montos: { dj: 777 } } }, tok);
    assert.equal((await j('GET', '/api/prog/tv/datos')).status, 200); // sin clave por el momento (Cote, 11 dic)
    assert.equal((await j('POST', '/api/prog/tv', { hoja: 'https://example.com/x' }, tok)).status, 400);
    const cfg = await (await j('POST', '/api/prog/tv', { hoja: 'https://docs.google.com/spreadsheets/d/1c2DrRm4XHmo_ie8O4k2RAWkXVw_vDZ8lV0s/edit' }, tok)).json();
    const k = cfg.url.split('#k=')[1];
    assert.ok(k && k.length >= 20);
    assert.equal((await fetch(srv.url + '/tv')).status, 200);
    const r = await j('GET', '/api/prog/tv/datos', null, '', { 'x-tv': k });
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.dias.length, 28);
    assert.equal(d.dias[0].wd, 1); // empieza el lunes
    assert.ok(d.dias.some((x) => x.hoy));
    const txt = JSON.stringify(d);
    assert.doesNotMatch(txt, /XYZ|777|500|monto/i);
    const jue17 = d.dias.find((x) => x.fecha === '2026-12-17');
    const mk = jue17.locales.find((l) => l.local === 'MK');
    assert.equal(mk.show, 'BON JOVI'); // el show corto: solo el artista, en mayúsculas
    assert.deepEqual(mk.turnos[0], { rol: 'DJ', nombre: 'Oscar' });
    assert.equal(jue17.voy, ''); // «No voy» quita el dorado
    assert.equal(d.dias.find((x) => x.fecha === '2026-12-18').voy, 'TOB');
    assert.deepEqual(d.dias.find((x) => x.fecha === '2026-12-15').agenda, [{ fecha: '2026-12-15', que: 'Pistas', color: 'rojo' }, { fecha: '2026-12-15', que: 'Cartelera de enero', color: '', fin: true }]);
    assert.ok(d.dias.find((x) => x.fecha === '2026-12-24').cerrado);
    assert.deepEqual(d.zonas, [{ zona: 1, titulo: 'En qué estamos', texto: 'Prueba GLOSA\nTablero TV' }]);
    // «hacer switch»: la pestaña Mostrar pone la pantalla de un local en la tele
    assert.deepEqual(d.mostrar, { url: '/?mudo=1#/vertical-in/kennedy', tipo: 'v', nombre: 'Mercado Kennedy · pantalla vertical' });
  } finally { mock.close(); }
});

// Modo presentación de la tele (Cote, 11 dic): láminas de la pestaña «Presentacion», solo con la clave de la tele
test('tele: modo presentación con láminas, también en el link corto', async () => {
  const http = require('http');
  let mostrar = 'presentacion';
  const mock = http.createServer((req, res) => {
    const hoja = new URL(req.url, 'http://x').searchParams.get('sheet');
    res.setHeader('Content-Type', 'text/csv');
    if (hoja === 'Mostrar') res.end(`"Mostrar"\n"${mostrar}"\n`);
    else if (hoja === 'Presentacion') res.end('"LAMINA","TIPO","TITULO","SUBTITULO","ETIQUETA","VALOR","MARCA","SEGUNDOS"\n"2","barras","Por local","","Kennedy","$1.000","",""\n"2","","","","Frida","500","proyectado",""\n"1","portada","Balance","Año","Total","$1.500","","5"\n');
    else if (hoja === 'Agenda') res.end('"Fecha","Qué","Color"\n');
    else res.end('"Zona","Título","Texto"\n');
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const srv = await startServer({ env: { PROG_TV_HOJA_TEST: `http://127.0.0.1:${mock.address().port}` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t, h) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '', ...(h || {}) }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    const k = (await (await j('POST', '/api/prog/tv', { hoja: 'https://docs.google.com/spreadsheets/d/1c2DrRm4XHmo_ie8O4k2RAWkXVw_vDZ8lV0s/edit' }, tok)).json()).url.split('#k=')[1];
    // sin clave también (Cote, 12 dic: la tele tiene el link corto)
    const sin = await (await j('GET', '/api/prog/tv/datos')).json();
    assert.equal(sin.pres.laminas.length, 2); assert.equal(sin.aviso, '');
    const con = await (await j('GET', '/api/prog/tv/datos', null, '', { 'x-tv': k })).json();
    assert.equal(con.mostrar, null);
    assert.deepEqual(con.pres.laminas.map((l) => [l.n, l.tipo, l.titulo, l.segundos]), [[1, 'portada', 'Balance', 5], [2, 'barras', 'Por local', 12]]);
    assert.deepEqual(con.pres.laminas[1].datos, [{ e: 'Kennedy', v: 1000, p: false }, { e: 'Frida', v: 500, p: true }]);
    assert.equal(con.aviso, '');
    assert.equal(con.pres.fija, undefined);
    // «lamina 2»: queda fija esa lámina (Cote por Duet, 12 dic)
    mostrar = 'Lámina 2';
    await new Promise((r) => setTimeout(r, 20500));
    const fi = await (await j('GET', '/api/prog/tv/datos')).json();
    assert.equal(fi.pres.fija, 2); assert.equal(fi.pres.laminas.length, 2);
  } finally { mock.close(); }
});

test('tele: modo libre muestra lo de la planilla a pantalla completa', async () => {
  const http = require('http');
  let fila = '"libre","<svg viewBox=""0 0 10 10""><circle r=""4""/></svg>"';
  const mock = http.createServer((req, res) => {
    const hoja = new URL(req.url, 'http://x').searchParams.get('sheet');
    res.setHeader('Content-Type', 'text/csv');
    if (hoja === 'Mostrar') res.end(`"Mostrar","Contenido"\n${fila}\n`);
    else if (hoja === 'Agenda') res.end('"Fecha","Qué","Color"\n');
    else res.end('"Zona","Título","Texto"\n');
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const srv = await startServer({ env: { PROG_TV_HOJA_TEST: `http://127.0.0.1:${mock.address().port}` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    await j('POST', '/api/prog/tv', { hoja: 'https://docs.google.com/spreadsheets/d/1c2DrRm4XHmo_ie8O4k2RAWkXVw_vDZ8lV0s/edit' }, tok);
    const d1 = await (await j('GET', '/api/prog/tv/datos')).json();
    assert.equal(d1.libre.tipo, 'html'); assert.match(d1.libre.v, /<circle r="4"\/>/);
    assert.equal(d1.mostrar, null);
    assert.equal(d1.lado, false);
    // Cote, 12 dic: links del sitio con «#», YouTube y videos; con «libre» la hoja se relee cada 4 s
    const ver = async (f) => { fila = f; await new Promise((r) => setTimeout(r, 4500)); return (await (await j('GET', '/api/prog/tv/datos')).json()).libre; };
    let l = await ver('"libre con audio","https://youtu.be/dQw4w9WgXcQ"');
    assert.equal(l.tipo, 'url'); assert.equal(l.yt, true); assert.equal(l.audio, true);
    assert.match(l.v, /^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?autoplay=1&mute=1/);
    l = await ver('"libre","#/tablero"');
    assert.deepEqual(l, { tipo: 'url', v: 'https://cantabingo.onrender.com/#/tablero' });
    l = await ver('"libre video","https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view"');
    assert.equal(l.v, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/preview');
    l = await ver('"libre","https://ejemplo.cl/v/show.mp4"');
    assert.equal(l.tipo, 'video');
    // Más en tiempo real (Cote, 13 dic): con la misma versión la respuesta es chiquita; un cambio en Mostrar se ve en ~2 s
    const r1 = await (await j('GET', '/api/prog/tv/datos')).json();
    assert.ok(r1.v && r1.dias);
    assert.deepEqual(await (await j('GET', `/api/prog/tv/datos?v=${r1.v}`)).json(), { v: r1.v, igual: true });
    fila = '"calendario con pendientes",""';
    await new Promise((r) => setTimeout(r, 2200));
    const r2 = await (await j('GET', `/api/prog/tv/datos?v=${r1.v}`)).json();
    assert.notEqual(r2.v, r1.v); assert.equal(r2.lado, true); assert.equal(r2.libre, null);
  } finally { mock.close(); }
});

// Mantención del 14 dic (Code 0): con Google lento, la tele no espera más de 1,2 s y nunca hay dos lecturas de la misma
// pestaña a la vez (medido antes: cada pedido esperaba 8 s y se juntaban 5 lecturas)
test('tele: con Google lento no se juntan lecturas y la tele no espera', async () => {
  const http = require('http');
  let lento = 0; const enCurso = {}; let maxMostrar = 0; let mostrar = 'calendario';
  const mock = http.createServer((req, res) => {
    const hoja = new URL(req.url, 'http://x').searchParams.get('sheet');
    enCurso[hoja] = (enCurso[hoja] || 0) + 1; if (hoja === 'Mostrar') maxMostrar = Math.max(maxMostrar, enCurso[hoja]);
    setTimeout(() => {
      enCurso[hoja]--;
      res.setHeader('Content-Type', 'text/csv');
      if (hoja === 'Mostrar') res.end(`"Mostrar","x"\n"${mostrar}",""\n`);
      else if (hoja === 'Agenda') res.end('"Fecha","Qué","Color"\n');
      else res.end('"Zona","Título","Texto"\n');
    }, lento);
  });
  await new Promise((r) => mock.listen(0, '127.0.0.1', r));
  const srv = await startServer({ env: { PROG_TV_HOJA_TEST: `http://127.0.0.1:${mock.address().port}` } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    await j('POST', '/api/prog/tv', { hoja: 'https://docs.google.com/spreadsheets/d/1c2DrRm4XHmo_ie8O4k2RAWkXVw_vDZ8lV0s/edit' }, tok);
    const d1 = await (await j('GET', '/api/prog/tv/datos')).json();
    assert.equal(d1.lado, false);
    lento = 5000; mostrar = 'calendario con pendientes';
    await new Promise((r) => setTimeout(r, 2100));
    const tiempos = [];
    for (let i = 0; i < 4; i++) { const t0 = Date.now(); const d = await (await j('GET', '/api/prog/tv/datos')).json(); tiempos.push(Date.now() - t0); if (i === 0) assert.equal(d.lado, false); await new Promise((r) => setTimeout(r, 700)); }
    assert.ok(Math.max(...tiempos) < 2500, `la tele esperó ${Math.max(...tiempos)} ms`);
    assert.equal(maxMostrar, 1);
    // Cuando Google contesta, lo nuevo llega en la pregunta siguiente
    lento = 0; await new Promise((r) => setTimeout(r, 4500));
    const d2 = await (await j('GET', '/api/prog/tv/datos')).json();
    const d3 = d2.lado ? d2 : await (await new Promise((r) => setTimeout(r, 2200)).then(() => j('GET', '/api/prog/tv/datos'))).json();
    assert.equal(d3.lado, true);
  } finally { mock.close(); }
});
