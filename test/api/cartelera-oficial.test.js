// Cartelera oficial de enero 2027 (Cote por Code 0, 22 dic: «Lo que está en la cartelera que te envié es lo oficial. El resto,
// todo tiene que cambiar en base a eso»): el nombre de cada noche, «Próximos shows» con las próximas 2 semanas, el cierre de
// Frida a las 16:15, el karaoke de Tobalaba hasta las 22:30, «Grand Prix» y el GC a mano de la sala light (máximo 3 minutos).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, sleep } = require('../helpers');
const { nocheDe } = require('../../cartelera-2027');

let resp = {};
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(resp)); });
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });
const listo = new Promise((r) => mock.listen(0, r));
const conGlosa = async (fecha, extra = {}) => { await listo; const s = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: fecha, ...extra } }); srvs.push(s); return s; };
const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(250); } };
const ENE = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [
  { dia: 'SABADO 2', show: 'TRIBUTO A AEROSMITH "CRAZY"' },
  { dia: 'VIERNES 8', show: 'KARAOKE NIGHT SHOW + PIANO MAN' },
  { dia: 'SABADO 9', show: 'TRIBUTO A JULIETA VENEGAS "DANNA"' },
  { dia: 'VIERNES 15', show: 'ESPECIAL SALSA "MIGUEL ÁNGEL CABALLERO"' },
  { dia: 'SABADO 16', show: 'JUEGOS Y DESPECHO' },
  { dia: 'DOMINGO 17', show: 'EL BINGO DE FRIDA' },
  { dia: 'VIERNES 22', show: 'SALSA BRAVA "LOS DEL BARRIO"' },
] };

test('la tabla trae el nombre oficial de cada noche y el bloque del show', () => {
  assert.deepEqual(nocheDe('kennedy', { y: 2027, m: 1, d: 15 }), { nombre: 'KARAOKE NIGHT SHOW', bloque: 'Especial' });
  assert.deepEqual(nocheDe('kennedy', { y: 2027, m: 1, d: 16 }), { nombre: '', bloque: 'Tributo' });
  assert.deepEqual(nocheDe('frida', { y: 2027, m: 1, d: 15 }), { nombre: 'NOCHE DE DIVAS', bloque: 'Dobles' });
  assert.deepEqual(nocheDe('frida', { y: 2027, m: 1, d: 16 }), { nombre: 'CANTA Y GANA', bloque: '' });
  assert.deepEqual(nocheDe('frida', { y: 2027, m: 1, d: 17 }), { nombre: 'TARDE DE JUEGOS', bloque: '' });
  assert.deepEqual(nocheDe('tobalaba', { y: 2027, m: 1, d: 15 }), { nombre: 'VIERNES ENTRETENIDOS', bloque: '' });
  assert.equal(nocheDe('kennedy', { y: 2027, m: 1, d: 14 }), null, 'jueves de enero en Kennedy: cerrado');
  assert.equal(nocheDe('kennedy', { y: 2026, m: 12, d: 26 }), null, 'fuera de enero 2027 no cambia nada');
});

test('el nombre de la noche manda sobre la GLOSA; nunca queda «Show», «Especial» ni «Dobles» suelto', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-15T20:45:00-03:00');
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(k.show, 'KARAOKE NIGHT SHOW + ESPECIAL SALSA (MIGUEL ÁNGEL CABALLERO)');
  const dia = (c, d) => c.week.find((x) => x.date === d) || {};
  assert.equal(dia(k, 16).show, 'TRIBUTO', 'sábado de Kennedy: la GLOSA trae «Juegos y despecho» (no es un tributo): sin show, «Tributo»');
  assert.equal(dia(k, 22).show, 'KARAOKE NIGHT SHOW + ESPECIAL SALSA BRAVA (LOS DEL BARRIO)', 'sin «Especial» en la GLOSA, se antepone');
  const f = await srv.ok('GET', '/api/light/cartelera?local=frida');
  assert.equal(f.show, 'NOCHE DE DIVAS + ESPECIAL SALSA (MIGUEL ÁNGEL CABALLERO)');
  assert.equal(dia(f, 16).show, 'CANTA Y GANA');
  assert.equal(dia(f, 17).show, 'TARDE DE JUEGOS');
  assert.equal(dia(f, 22).show, 'NOCHE DE DIVAS + SALSA BRAVA (LOS DEL BARRIO)', 'viernes de Frida: el show de la GLOSA va como el del bloque Dobles');
  const t = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.equal(t.show, 'VIERNES ENTRETENIDOS');
  for (const c of [k, f, t]) for (const d of c.week) assert.ok(!/^(SHOW|ESPECIAL|DOBLES)$/i.test(d.show), `${c.venue} ${d.date}: ${d.show}`);
  // el «A continuación» del bloque Especial dice solo el especial y su cantante
  await srv.openRoom({ theme: 'kennedy' });
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.next.label, 'Especial Salsa por Miguel Ángel Caballero');
});

test('viernes 8 de Kennedy: «KARAOKE NIGHT SHOW + PIANO MAN» de la GLOSA queda «KARAOKE NIGHT SHOW + ESPECIAL» (sin piano)', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-08T19:30:00-03:00');
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(k.show, 'KARAOKE NIGHT SHOW + ESPECIAL');
  assert.ok(!JSON.stringify(k).includes('PIANO'), 'nada del piano');
});

test('«Próximos shows»: hoy y los 13 días siguientes (2 semanas)', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-08T19:30:00-03:00');
  const f = await srv.ok('GET', '/api/light/cartelera?local=frida');
  assert.deepEqual(f.week.map((d) => d.date), [8, 9, 10, 15, 16, 17], 'vie 8 → jue 21');
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.deepEqual(k.week.map((d) => d.date), [8, 9, 15, 16]);
  const fs = require('fs'); const path = require('path');
  for (const f2 of ['light-ui.js', 'pv.html']) {
    const src = fs.readFileSync(path.join(__dirname, '../../public', f2), 'utf8');
    assert.ok(src.includes('Próximos shows'), f2);
    assert.ok(!/<h[23]>(📅 )?Esta semana/.test(src), `${f2} ya no dice «Esta semana»`);
    assert.match(src, /laminas\(/, `${f2}: si no caben, en varias láminas`);
  }
});

test('Frida, domingo: la sala se cierra sola a las 16:15 (cartelera oficial; antes 17:00)', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-17T16:14:57-03:00');
  await srv.openRoom({ theme: 'frida' });
  assert.equal((await srv.ok('GET', '/api/current')).sessions.length, 1);
  assert.equal(await until(async () => (await srv.ok('GET', '/api/current')).sessions.length === 0, 8000), true);
});

test('Tobalaba: los pedidos de karaoke siguen abiertos hasta el cierre de las 22:30', async () => {
  resp = ENE;
  let srv = await conGlosa('2027-01-15T22:25:00-03:00');
  assert.equal((await srv.ok('GET', '/api/karaoke?local=tobalaba')).phone, true, '22:25 abierto');
  srv = await conGlosa('2027-01-15T22:31:00-03:00');
  assert.equal((await srv.ok('GET', '/api/karaoke?local=tobalaba')).phone, false, '22:31 cerrado');
});

test('«Grand Prix» en la lista de juegos (pv.html, la presentación y el nombre del escenario)', () => {
  const fs = require('fs'); const path = require('path');
  const rd = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
  assert.match(rd('public/pv.html'), /carrera: \['🏎️', 'Grand Prix'\]/);
  assert.match(rd('public/gameintro.js'), /key: 'carrera', icon: '🏎️', title: 'Grand Prix'/);
  assert.match(rd('server.js'), /carrera: 'Grand Prix', desafio/);
});

test('GC a mano en la sala light: como mucho 3 minutos (aquí, 2 s) y vuelve solo al automático', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-16T20:40:00-03:00', { LIGHT_MANUAL_MS: '2000' });
  await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  const r = await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'cartelera' });
  assert.equal(r.stage, 'cartelera');
  assert.ok(r.manualMs > 0 && r.manualMs <= 2000, `cuánto le queda: ${r.manualMs}`);
  const vuelto = await until(async () => (await srv.ok('GET', '/api/light?local=kennedy')).stage === 'info', 6000);
  assert.equal(vuelto, true, 'volvió a la información que va cambiando');
  assert.equal((await srv.ok('GET', '/api/light?local=kennedy')).manualMs, 0);
  // «INFO GRAL» es el automático: no vence
  const i = await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'info' });
  assert.equal(i.manualMs, 0);
});

test('GC a mano: si cambia el bloque del horario antes de los 3 minutos, vuelve antes', async () => {
  resp = ENE;
  // sábado 16 en Kennedy, 20:59:57: a las 21:00 empieza el Show
  const srv = await conGlosa('2027-01-16T20:59:56-03:00');
  await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'qr' });
  const vuelto = await until(async () => (await srv.ok('GET', '/api/light?local=kennedy')).stage === 'info', 15000);
  assert.equal(vuelto, true);
});

test('viernes y sábados de Kennedy: la Fiesta de las 00:30 no se anuncia antes; esa noche, el GC en vivo la muestra cuando toca', async () => {
  // en enero la cartelera de Programación no trae Fiesta en Kennedy; la regla vale igual cuando un horario la trae (aquí, la GLOSA
  // de diciembre)
  const H = (dia) => [['19:00', 'Música'], ['21:00', 'Show'], ['22:00', 'Karaoke'], ['00:30', 'Fiesta']].map(([hora, actividad]) => ({ dia, hora, actividad }));
  resp = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [...H('VIERNES'), ...H('SABADO')], cartelera: [{ dia: 'VIERNES 11', show: 'ESPECIAL SALSA' }, { dia: 'SABADO 12', show: 'TRIBUTO A QUEEN' }, { dia: 'VIERNES 18', show: 'ESPECIAL 90S' }, { dia: 'SABADO 19', show: 'TRIBUTO A ABBA' }] };
  const esFiesta = (b) => /^fiesta/i.test((b && b.label) || '');
  let srv = await conGlosa('2026-12-11T20:40:00-03:00');
  let c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.ok(c.week.length >= 4, 'viernes y sábados en «Próximos shows»');
  for (const d of c.week) assert.ok(d.hours.length && !d.hours.some(esFiesta), `${d.day} ${d.date} sin Fiesta: ${d.hours.map((b) => b.label)}`);
  assert.ok(!c.blocks.some(esFiesta), 'viernes: Horarios de hoy sin Fiesta');
  // la misma regla para el viernes 11 y el sábado 12: antes de la hora no sale; «A continuación» sí; ya en la Fiesta, «Ahora»
  for (const [antes, durante] of [['2026-12-11T23:10:00-03:00', '2026-12-12T00:40:00-03:00'], ['2026-12-12T23:10:00-03:00', '2026-12-13T00:40:00-03:00']]) {
    srv = await conGlosa(antes);
    c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
    assert.ok(!c.blocks.some(esFiesta), `${antes}: Horarios de hoy sin Fiesta`);
    assert.ok(!c.week[0].hours.some(esFiesta));
    assert.ok(esFiesta(c.next), `${antes}: a continuación ${c.next && c.next.label}`);
    srv = await conGlosa(durante);
    c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
    assert.ok(esFiesta(c.current), `${durante}: ahora ${c.current && c.current.label}`);
    assert.ok(!c.blocks.some(esFiesta), 'ya en la Fiesta, tampoco sale en los horarios de hoy (Code 0, 22 dic)');
  }
  // Tobalaba (mismos horarios) no cambia
  const t = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.ok(t.week.some((d) => d.hours.some(esFiesta)));
});

// Consejero de sistemas (ronda 5): un día sin show nunca sale vacío, «Cierre» ni con un bloque suelto
test('«Próximos shows»: un día sin show lleva el nombre oficial de la noche; solo Música y Cierre no sale', async () => {
  resp = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [] };
  const srv = await conGlosa('2027-01-08T19:30:00-03:00');
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  const dia = (c, d) => c.week.find((x) => x.date === d) || {};
  assert.equal(dia(k, 8).show, 'KARAOKE NIGHT SHOW + ESPECIAL', 'viernes de Kennedy sin show: nunca «Especial» suelto');
  assert.equal(dia(k, 9).show, 'TRIBUTO');
  const t = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.equal(dia(t, 8).show, 'VIERNES ENTRETENIDOS');
  for (const c of [k, t]) for (const d of c.week) assert.ok(d.show, `${c.venue} ${d.date} con nombre`);
  // fuera de enero, un día con solo Música y Cierre no sale; con Karaoke, sí
  resp = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [{ dia: 'JUEVES', hora: '20:00', actividad: 'Música' }, { dia: 'JUEVES', hora: '23:00', actividad: 'Cierre' }, { dia: 'VIERNES', hora: '21:00', actividad: 'Karaoke' }], cartelera: [] };
  const s2 = await conGlosa('2026-12-02T15:00:00-03:00');
  const k2 = await s2.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.ok(!k2.week.some((d) => d.day === 'JUEVES'), 'jueves con solo Música y Cierre: no sale');
  assert.ok(k2.week.some((d) => d.day === 'VIERNES'));
});

// Enchufe para la cartelera de Programación de Code 3 (acordado el 22 dic): primero progHoras, después la tabla de enero
// (cartelera-2027.js) y por último la GLOSA
test('horarios: progHoras (Programación) manda sobre la tabla de enero; sin él, la tabla', async () => {
  await listo;
  process.env.GLOSA_TEST_URL = `http://localhost:${mock.address().port}/glosa`;
  resp = ENE;
  const light = require('../../light');
  const stub = { get() {}, post() {}, put() {}, delete() {}, use() {} };
  const hacer = (progHoras) => light({ app: stub, db: { lights: {} }, save() {}, requireAdmin: (q, r, n) => n(), fail() {}, karaoke: {}, insta: {}, reloj: () => new Date('2027-01-15T20:40:00-03:00'), progHoras });
  const conProg = await hacer((v, y, m, dow) => (v === 'kennedy' && y === 2027 && m === 1 && dow === 5 ? [{ time: '19:30', label: 'MÚSICA' }, { time: '21:30', label: 'ESPECIAL' }] : null)).carteleraOf('kennedy');
  assert.deepEqual(conProg.blocks.map((b) => `${b.time} ${b.label}`), ['19:30 MÚSICA', '21:30 ESPECIAL']);
  const sinProg = await hacer(undefined).carteleraOf('kennedy');
  assert.deepEqual(sinProg.blocks.map((b) => b.time), ['19:00', '20:30', '21:00', '22:00'], 'la tabla de enero (la Fiesta de las 00:30 no se anuncia antes)');
  const tob = await hacer(() => null).carteleraOf('tobalaba');
  assert.equal(tob.blocks[0].time, '18:30', 'progHoras null: la tabla de enero');
});

// Diseñador del consejo (ronda 5): cap() deja «y», «e», «en», «de», «a» y «con» en minúscula en medio del texto
test('cap(): «Previa en vivo + karaoke» y «Karaoke y Fiesta», no «En Vivo» ni «Y Fiesta» (light-ui.js y pv.html)', () => {
  const fs = require('fs'); const path = require('path');
  const rd = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
  const ui = rd('light-ui.js');
  const defs = ui.match(/const cap = \(t\) => .*$/gm);
  assert.equal(defs.length, 3, 'las tres cap() de light-ui.js');
  const pv = Function(`${rd('pv.html').match(/function cap\(t\) \{.*\}/)[0]}; return cap;`)();
  for (const cap of [...defs.map((d) => Function(`${d.replace(/;\s*\/\/.*$/, ';')} return cap;`)()), pv]) {
    assert.equal(cap('PREVIA EN VIVO + KARAOKE'), 'Previa en Vivo + Karaoke');
    assert.equal(cap('KARAOKE Y FIESTA'), 'Karaoke y Fiesta');
    assert.equal(cap('TRIBUTO A JULIETA VENEGAS'), 'Tributo a Julieta Venegas');
    assert.equal(cap('CON GONZALO DE SANTA MARÍA'), 'Con Gonzalo de Santa María', 'al comienzo va con mayúscula');
    assert.equal(cap('ROCK E INDIE'), 'Rock e Indie');
    assert.equal(cap('ANA Y'), 'Ana Y', 'al final no se toca');
    // nombres de Cote por Code 2 (22 dic): «Creedence Show» (no «Creedence Show Oficial») y «Danna Sánchez & Kararock Band»
    assert.equal(cap('CREEDENCE SHOW'), 'Creedence Show');
    assert.equal(cap('DANNA SÁNCHEZ & KARAROCK BAND'), 'Danna Sánchez & Kararock Band');
  }
});

// La Fiesta de enero en Kennedy: la cartelera de Programación de Code 3 no la trae; esa misma noche sale igual (de la tabla de
// enero) en el GC en vivo y el «A continuación», y nunca en «Próximos shows» (Code 0, 22 dic)
test('enero: viernes 8 a las 00:00, «A continuación» es la Fiesta; «Próximos shows» no la muestra', async () => {
  resp = ENE;
  const srv = await conGlosa('2027-01-09T00:00:00-03:00');
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(c.hoy.d, 8);
  assert.match((c.next || {}).label || '', /^fiesta$/i, `a continuación: ${c.next && c.next.label}`);
  assert.equal(c.next.time, '00:30');
  for (const d of c.week) assert.ok(!d.hours.some((b) => /^fiesta/i.test(b.label)), `${d.day} ${d.date} sin Fiesta`);
  assert.ok(!c.blocks.some((b) => /^fiesta/i.test(b.label)), 'Horarios de hoy sin Fiesta antes de la hora');
  await srv.openRoom({ theme: 'kennedy' });
  const a = await srv.ok('GET', '/api/agenda');
  assert.match((a.next || {}).label || '', /fiesta/i, `«A continuación» de los juegos: ${a.next && a.next.label}`);
  assert.ok(!a.blocks.some((b) => /fiesta/i.test(b.label)), 'el horario del día de los juegos tampoco la muestra');
});

// Regla de la Fiesta confirmada por Code 0 (22 dic): el horario del día y «Próximos shows» nunca la muestran, ni de día ni de
// noche; «A continuación» y el GC en vivo («Ahora») la muestran solo esa noche, cuando llega su momento (después del karaoke)
test('enero, Fiesta de Kennedy: de día no sale en ninguna parte; de noche solo en «A continuación» y «Ahora»', async () => {
  resp = ENE;
  const fiesta = (b) => /fiesta/i.test((b && b.label) || '');
  // de día (viernes 8, 20:00) y antes del karaoke (21:30): ni horario, ni «Próximos shows», ni «A continuación»
  for (const hora of ['2027-01-08T20:00:00-03:00', '2027-01-08T21:30:00-03:00', '2027-01-09T20:00:00-03:00']) {
    const srv = await conGlosa(hora);
    const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
    assert.ok(!c.blocks.some(fiesta) && !c.week.some((d) => d.hours.some(fiesta)), `${hora}: horario y Próximos shows sin Fiesta`);
    assert.ok(!fiesta(c.next) && !fiesta(c.current), `${hora}: ni «Ahora» ni «A continuación» (${c.next && c.next.label})`);
    await srv.openRoom({ theme: 'kennedy' });
    const a = await srv.ok('GET', '/api/agenda');
    assert.ok(!fiesta(a.next) && !a.blocks.some(fiesta), `${hora}: los juegos tampoco`);
  }
  // esa noche, ya en la Fiesta (sábado 9, 00:45): «Ahora» sí (GC en vivo); el horario y «Próximos shows», no
  const srv = await conGlosa('2027-01-09T00:45:00-03:00');
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.ok(fiesta(c.current), `ahora: ${c.current && c.current.label}`);
  assert.ok(!c.blocks.some(fiesta) && !c.week.some((d) => d.hours.some(fiesta)));
  await srv.openRoom({ theme: 'kennedy' });
  const a = await srv.ok('GET', '/api/agenda');
  assert.ok(fiesta(a.current), `los juegos, ahora: ${a.current && a.current.label}`);
  assert.ok(!a.blocks.some(fiesta));
});

// Cote por Code 2 (22 dic): el sábado 16 de enero en Kennedy la banda es «Creedence Show» (no «Creedence Show Oficial»), y el
// tributo a Julieta Venegas es «por Danna Sánchez & Kararock Band» (con «&», antes «junto a»). El «&» llega tal cual a las pantallas
// (light-ui y pv.html lo escapan una sola vez al armar el HTML; la prueba con navegador está en test/e2e/una-linea.spec.js)
test('enero: «Creedence Show» y «Danna Sánchez & Kararock Band» salen tal cual', async () => {
  resp = { ...ENE, cartelera: [{ dia: 'SABADO 9', show: 'TRIBUTO A JULIETA VENEGAS "DANNA SÁNCHEZ & KARAROCK BAND"' }, { dia: 'SABADO 16', show: 'TRIBUTO A CREEDENCE "CREEDENCE SHOW"' }] };
  const srv = await conGlosa('2027-01-09T20:40:00-03:00');
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  const todo = JSON.stringify([c.show, c.showSolo, c.week.map((d) => d.show)]);
  assert.match(todo, /DANNA SÁNCHEZ & KARAROCK BAND/i, todo);
  assert.match(todo, /CREEDENCE SHOW/i, todo);
  assert.doesNotMatch(todo, /OFICIAL|JUNTO A|&amp;/i, todo);
  const fs = require('fs'); const path = require('path');
  const fuentes = ['cartelera-2027.js', 'light.js', 'public/pv.html', 'public/light-ui.js'].map((f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8')).join('\n');
  assert.doesNotMatch(fuentes, /Creedence Show Oficial|junto a Kararock|\bDana Sánchez/i, 'ningún texto viejo en el código');
  assert.match(todo, /DANNA SÁNCHEZ/i, '«Danna» con dos N (Cote por Code 0, 22 dic)');
});
