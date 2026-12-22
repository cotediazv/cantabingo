// Horarios de la cartelera de enero 2027 (Cote por Code 0, 21 dic): mandan por sobre los de la GLOSA en la cartelera,
// el GC en vivo y el «A continuación». Fuera de enero 2027, nada cambia.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer } = require('../helpers');
const { horasFijas } = require('../../cartelera-2027');

let resp = {};
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(resp)); });
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });
const GLOSA_HORAS = [{ dia: 'JUEVES', hora: '21:45', actividad: 'Karaoke' }, { dia: 'VIERNES', hora: '20:00', actividad: 'Show' }, { dia: 'SABADO', hora: '20:00', actividad: 'Show' }];
const ENE = { pestana: 'ENERO27 MASTER TOTAL', horarios: GLOSA_HORAS, cartelera: [{ dia: 'VIERNES 8', show: 'ESPECIAL BALADA ITALIANA' }, { dia: 'SABADO 9', show: 'TRIBUTO A JULIETA VENEGAS' }] };
const lbl = (l) => l.map((b) => `${b.label} ${b.time}`).join(' · ');

test('la tabla de enero 2027: los días y horas de cada local', () => {
  assert.equal(lbl(horasFijas('kennedy', { y: 2027, m: 1, d: 8 })), 'Música 19:00 · Previa 20:30 · Especial 21:00 · Karaoke 22:00 · Fiesta 00:30');
  assert.equal(lbl(horasFijas('kennedy', { y: 2027, m: 1, d: 2 })), 'Música 19:00 · Previa 20:30 · Show 21:00 · Karaoke 22:00 · Fiesta 00:30');
  assert.deepEqual(horasFijas('kennedy', { y: 2027, m: 1, d: 7 }), [], 'en enero no hay jueves de juegos en Kennedy');
  assert.deepEqual(horasFijas('kennedy', { y: 2027, m: 1, d: 1 }), [], 'el viernes 1 está cerrado');
  assert.equal(lbl(horasFijas('tobalaba', { y: 2027, m: 1, d: 15 })), 'Música 18:30 · Previa 19:00 · Noche de Juegos XL 19:30 · Karaoke 21:15 · Cierre 22:30');
  assert.deepEqual(horasFijas('tobalaba', { y: 2027, m: 1, d: 1 }), []);
  assert.equal(lbl(horasFijas('frida', { y: 2027, m: 1, d: 22 })), 'Música 19:00 · Previa en vivo + karaoke 19:30 · Dobles 21:00 · Karaoke y Fiesta 22:00 · Cierre 00:00');
  assert.equal(lbl(horasFijas('frida', { y: 2027, m: 1, d: 30 })), 'Música 19:00 · Previa en vivo 19:30 · Juegos y despecho 20:00 · Karaoke y Fiesta 22:00 · Cierre 00:00');
  assert.equal(lbl(horasFijas('frida', { y: 2027, m: 1, d: 31 })), 'Música 13:30 · Juegos de Frida 14:15 · Cierre 16:15');
  assert.equal(horasFijas('kennedy', { y: 2026, m: 12, d: 26 }), null, 'fuera de enero 2027 manda la GLOSA');
  assert.equal(horasFijas('kennedy', { y: 2027, m: 2, d: 5 }), null);
});

test('en enero 2027 la cartelera y el «A continuación» usan esos horarios, no los de la GLOSA', async () => {
  await new Promise((r) => mock.listen(0, r));
  resp = { ...ENE };
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2027-01-08T20:45:00-03:00' } });
  srvs.push(srv);
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(lbl(c.blocks), 'Música 19:00 · Previa 20:30 · Especial 21:00 · Karaoke 22:00 · Fiesta 00:30');
  assert.equal(c.current.label, 'Previa');
  assert.equal(c.next.label, 'Especial');
  assert.equal(c.next.time, '21:00');
  assert.ok(!c.week.some((d) => d.month === 1 && d.date === 14 && d.hours.length), 'el jueves 14 no tiene horarios');
});

test('en diciembre 2026 siguen los horarios de la GLOSA', async () => {
  resp = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: GLOSA_HORAS, cartelera: [{ dia: 'SABADO 12', show: 'X' }] };
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-12T19:00:00-03:00' } });
  srvs.push(srv);
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(lbl(c.blocks), 'Show 20:00');
});

// Arreglos del consejo (21 dic) y punto 8 (Cote por Code 2: el especial va «por» su cantante)
const ENE2 = { pestana: 'ENERO27 MASTER TOTAL', horarios: GLOSA_HORAS, cartelera: [
  { dia: 'JUEVES 7', show: 'DOBLE DE MARC ANTHONY' },
  { dia: 'VIERNES 8', show: 'ESPECIAL BALADA ITALIANA MATIAS FAJARDO "MATIAS FAJARDO"' },
] };
const conGlosa = (fecha, extra = {}) => startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: fecha, ...extra } }).then((s) => { srvs.push(s); return s; });

test('viernes 8 en Kennedy a las 20:45: «A continuación · Especial Balada Italiana por Matias Fajardo», como show', async () => {
  resp = { ...ENE2 };
  const srv = await conGlosa('2027-01-08T20:45:00-03:00');
  await srv.openRoom({ theme: 'kennedy' });
  await srv.ok('GET', '/api/light/cartelera?local=kennedy'); // la GLOSA ya leída
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.venue, 'kennedy');
  assert.equal(a.next.time, '21:00');
  assert.equal(a.next.isShow, true);
  assert.equal(a.next.label, 'Especial Balada Italiana por Matias Fajardo');
  assert.equal(a.current.label, 'Previa');
});

test('a las 00:45 del sábado 9 sigue la noche del viernes 8: «Fiesta» ahora', async () => {
  resp = { ...ENE2 };
  const srv = await conGlosa('2027-01-09T00:45:00-03:00');
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(c.hoy.d, 8);
  assert.equal(c.current.label, 'Fiesta');
  assert.equal(c.next, null);
});

test('Tobalaba: «Cierre» nunca es «A continuación» ni «Ahora»; «Noche de Juegos XL» llega escrito como lo escribió Cote', async () => {
  resp = { ...ENE2 };
  let srv = await conGlosa('2027-01-08T22:10:00-03:00');
  let c = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.equal(c.current.label, 'Karaoke');
  assert.equal(c.next, null);
  assert.ok(c.blocks.some((b) => b.label === 'Cierre'), 'el Cierre sigue en la lista de horarios');
  const xl = c.blocks.find((b) => b.time === '19:30');
  assert.equal(xl.label, 'Noche de Juegos XL'); assert.equal(xl.fijo, true);
  srv = await conGlosa('2027-01-08T23:30:00-03:00');
  c = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.equal(c.current, null);
  await srv.openRoom({ theme: 'tobalaba' });
  const a = await srv.ok('GET', '/api/agenda');
  assert.ok(a.blocks.some((b) => b.label === 'Noche de Juegos XL'), 'en los juegos también, sin cambiar las mayúsculas');
});

test('jueves 7 en Kennedy: sin horarios, sin show y sin el texto pegado de noviembre', async () => {
  resp = { ...ENE2 };
  const srv = await conGlosa('2027-01-07T20:40:00-03:00');
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.deepEqual(c.blocks, []); assert.equal(c.show, ''); assert.equal(c.next, null);
  assert.ok(!c.week.some((d) => d.month === 1 && d.date === 7), 'el jueves 7 no sale en la semana');
  await srv.openRoom({ theme: 'kennedy' });
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.source, 'tabla');
  assert.deepEqual(a.blocks, []); assert.equal(a.next, null);
});

test('con la GLOSA caída, enero usa igual la tabla de Cote', async () => {
  const srv = await startServer({ env: { GLOSA_TEST_URL: 'http://localhost:1/nada', KRB_FECHA: '2027-01-08T20:45:00-03:00' } });
  srvs.push(srv);
  await srv.openRoom({ theme: 'kennedy' });
  await srv.call('GET', '/api/light/cartelera?local=kennedy');
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.source, 'tabla');
  assert.equal(a.next.time, '21:00');
  assert.ok(!a.blocks.some((b) => /Piano/.test(b.label)), 'nada del texto pegado de noviembre');
});

test('salas automáticas: no se abren el jueves 7 en Kennedy ni el viernes 1 en Tobalaba', async () => {
  for (const f of ['2027-01-07T18:31:00-03:00', '2027-01-01T18:01:00-03:00']) {
    const srv = await conGlosa(f);
    await new Promise((r) => setTimeout(r, 6500));
    assert.deepEqual((await srv.ok('GET', '/api/current')).sessions, [], f);
  }
  const srv = await conGlosa('2027-01-08T18:01:00-03:00');
  let s = [];
  for (let i = 0; i < 20 && !s.length; i++) { await new Promise((r) => setTimeout(r, 500)); s = (await srv.ok('GET', '/api/current')).sessions; }
  assert.equal(s.length, 1, 'el viernes 8 Tobalaba sí abre');
  assert.equal(s[0].theme, 'tobalaba');
});

test('GC en vivo: el especial va con «por» su cantante; «Desde las» del karaoke usa el bloque que empieza con Karaoke; etiquetas fijas sin cap()', () => {
  const fs = require('fs');
  const ui = fs.readFileSync(require('path').join(__dirname, '../../public/light-ui.js'), 'utf8');
  assert.match(ui, /\(BANDA TRIBUTO A\|TRIBUTO A\|DOBLE DE\|ESPECIAL\)/);
  assert.match(ui, /por: art \? `por \$\{cap\(art\)\}` : ''/, '«por» en minúscula, sin pasar por cap()');
  assert.match(ui, /\/\^\\s\*karaoke\/i\.test\(b\.label/);
  assert.match(ui, /c\.next\.fijo \? c\.next\.label : cap\(c\.next\.label\)/);
});

// Cote por Code 2 (21 dic): «por <intérprete>» en la MISMA línea del tipo, al lado contrario, con la misma letra y tamaño
test('«por» va en la línea del tipo (GC en vivo y GC chicos), sin cap() y sin línea «por» abajo', () => {
  const fs = require('fs');
  const ui = fs.readFileSync(require('path').join(__dirname, '../../public/light-ui.js'), 'utf8');
  assert.match(ui, /const gvFila = \(p, cls\) =>.*<small class="gv-kind gv-por">\$\{esc\(p\.por\)\}<\/small>/);
  assert.match(ui, /<div class="gv-txt">\$\{gvFila\(p, 'gv-fila'\)\}<b class="gv-name"/);
  assert.match(ui, /window\.gcVivo\.fila\(p, 'lvg-fila'\)/);
  assert.doesNotMatch(ui, /esc\(cap\(p\.by\)\)/, 'el «por …» no pasa por cap()');
  const css = fs.readFileSync(require('path').join(__dirname, '../../public/tema-light.css'), 'utf8');
  assert.match(css, /\.gv-fila, html\.t2 #lv \.lvg-fila \{[^}]*justify-content: space-between/);
});

test('pv.html: etiquetas de la tabla sin cap(), ESPECIAL y «por» en la línea del tipo', () => {
  const fs = require('fs');
  const pv = fs.readFileSync(require('path').join(__dirname, '../../public/pv.html'), 'utf8');
  assert.match(pv, /function lbl\(b\) \{ return b && b\.fijo \? String\(b\.label \|\| ''\) : cap/);
  for (const x of ['h(lbl(cart.current))', 'h(lbl(cart.next))', 'h(lbl(d.hours[j]))', 'h(lbl(blocks[i]))', 'h(lbl((week[i].hours || [])[0]))']) assert.ok(pv.includes(x), x);
  assert.ok(!/h\(cap\([^)]*\.label\)\)/.test(pv), 'ninguna etiqueta de horario pasa directo por cap()');
  assert.match(pv, /\(BANDA TRIBUTO A\|TRIBUTO A\|DOBLE DE\|ESPECIAL\)/);
  assert.match(pv, /por = 'por ' \+ cap\(/);
  assert.match(pv, /'<span class="lvg-fila"><small>' \+ h\(cap\(kind\)\) \+ '<\/small>' \+ \(por \? '<small class="lvg-por">' \+ h\(por\) \+ '<\/small>'/);
});

// Abogado del diablo del consejo (21 dic): en la agenda de los juegos «Cierre» nunca es «Ahora»
test('agenda: pasado el Cierre no hay «Ahora» (Tobalaba vie 8 22:35, Frida dom 3 16:20)', async () => {
  resp = { ...ENE2 };
  for (const [fecha, theme] of [['2027-01-08T22:35:00-03:00', 'tobalaba'], ['2027-01-03T16:20:00-03:00', 'frida']]) {
    const srv = await conGlosa(fecha);
    await srv.ok('GET', `/api/light/cartelera?local=${theme}`);
    await srv.openRoom({ theme });
    const a = await srv.ok('GET', '/api/agenda');
    assert.equal(a.venue, theme);
    assert.ok(a.blocks.some((b) => b.label === 'Cierre'), `${theme}: el Cierre sigue en la lista`);
    assert.equal(a.current, null, `${theme}: sin «Cierre · Ahora»`);
    assert.equal(a.next, null);
  }
});

// Los pedidos de karaoke por horario no se abren en un día sin actividad (enero 2027) ni en un día cerrado
test('karaoke de Kennedy: cerrado el jueves 7 y el viernes 1 (y su madrugada); abierto el viernes 8 y su madrugada', async () => {
  resp = { ...ENE2 };
  const casos = [['2027-01-07T22:00:00-03:00', false], ['2027-01-08T00:15:00-03:00', false], ['2027-01-01T22:00:00-03:00', false],
    ['2027-01-08T22:00:00-03:00', true], ['2027-01-09T00:15:00-03:00', true]];
  for (const [fecha, abierto] of casos) {
    const srv = await conGlosa(fecha);
    const k = await srv.ok('GET', '/api/karaoke?local=kennedy');
    assert.equal(k.phone, abierto, fecha);
  }
});

// Pedido de Code 3 (vía Code 0, 21 dic): server.js mira Programación, no solo la tabla de enero. Kennedy marcado cerrado en
// Programación (la celda con abierto: false, el mismo dato que guarda el tablero) → la sala no se abre sola, el karaoke del
// jueves no corre y los pedidos de karaoke no se abren por horario. Un jueves de enero (además sin actividad en la tabla) y
// uno de febrero 2027 (sin tabla: solo Programación). El jueves 11 de febrero, sin cerrar, sí abre y sí pasa a Karaoke.
test('jueves con Kennedy cerrado en Programación (7 ene y 4 feb 2027): sin sala automática ni karaoke del jueves; el 11 feb sí', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await new Promise((r) => setTimeout(r, 500)); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-'));
  const progFile = (n) => { const f = path.join(dir, `prog-${n}.json`); fs.writeFileSync(f, JSON.stringify({ dias: { '2027-01-07': { MK: { abierto: false } }, '2027-02-04': { MK: { abierto: false } } } })); return f; };
  const caso = async (fecha, cerrado, n) => {
    const srv = await startServer({ env: { KRB_FECHA: `${fecha}T21:44:50-03:00`, PROG_FILE: progFile(n), GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa` } });
    srvs.push(srv);
    if (cerrado) {
      await new Promise((r) => setTimeout(r, 8000));
      assert.deepEqual((await srv.ok('GET', '/api/current')).sessions, [], `${fecha}: la sala de Kennedy no se abre sola`);
      await srv.openRoom({ theme: 'kennedy' }); // abierta a mano: igual el karaoke automático no corre
      await new Promise((r) => setTimeout(r, 25000));
      assert.notEqual((await srv.ok('GET', '/api/stage')).show, 'karaoke', `${fecha}: el karaoke del jueves no corre`);
      assert.equal((await srv.ok('GET', '/api/karaoke?local=kennedy')).phone, false, `${fecha}: sin pedidos de karaoke por horario`);
    } else {
      const cur = await until(async () => (await srv.ok('GET', '/api/current')).sessions[0], 8000);
      assert.equal(cur && cur.theme, 'kennedy', `${fecha}: la sala de Kennedy se abre sola`);
      const show = await until(async () => ((await srv.ok('GET', '/api/stage')).show === 'karaoke' ? 'karaoke' : ''), 25000);
      assert.equal(show, 'karaoke', `${fecha}: pasa sola a Karaoke`);
      assert.equal((await srv.ok('GET', '/api/karaoke?local=kennedy')).phone, true, `${fecha}: pedidos de karaoke abiertos`);
    }
  };
  resp = { ...ENE2 };
  await Promise.all([caso('2027-01-07', true, 1), caso('2027-02-04', true, 2), caso('2027-02-11', false, 3)]);
});

// Consejo, ronda 3 (21 dic): investigador y sistemas. Días cerrados de Programación leídos por server.js (progCerrado)
// con los cerrados del mes en «Prellenar» (asist[mes].cerrados) y una celda abierto:true que reabre un cerrado fijo (31 dic)
test('progCerrado: cerrados del mes en Prellenar (vie 5 feb 2027) y celda abierto:true el 31 dic (Kennedy, karaoke por horario)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog3-'));
  const prog = (n, P) => { const f = path.join(dir, `p-${n}.json`); fs.writeFileSync(f, JSON.stringify(P)); return f; };
  const PRE = { dias: {}, asist: { '2027-02': { cerrados: ['2027-02-05'] } } };
  const casos = [
    ['2027-02-05T22:00:00-03:00', prog(1, PRE), false, 'vie 5 feb, cerrado en Prellenar'],
    ['2027-02-12T22:00:00-03:00', prog(2, PRE), true, 'vie 12 feb, no está en los cerrados del mes'],
    ['2026-12-31T22:00:00-03:00', prog(3, { dias: {} }), false, 'jue 31 dic, cerrado fijo'],
    ['2026-12-31T22:00:00-03:00', prog(4, { dias: { '2026-12-31': { MK: { abierto: true } } } }), true, 'jue 31 dic con la celda abierta: manda la celda'],
  ];
  resp = { ...ENE2 };
  for (const [fecha, file, abierto, msg] of casos) {
    const srv = await startServer({ env: { KRB_FECHA: fecha, PROG_FILE: file, GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa` } });
    srvs.push(srv);
    assert.equal((await srv.ok('GET', '/api/karaoke?local=kennedy')).phone, abierto, msg);
  }
});

test('PROG_ABRE de server.js es igual a ABRE de programacion.js (se lee como texto; programacion.js no se toca)', () => {
  const fs = require('fs'); const path = require('path');
  const lee = (f, re) => { const m = fs.readFileSync(path.join(__dirname, '../../', f), 'utf8').match(re); assert.ok(m, `${f}: ${re}`); return Function(`return (${m[1]});`)(); };
  assert.deepEqual(lee('server.js', /const PROG_ABRE = (\{[^}]*\})/), lee('programacion.js', /const ABRE = (\{[^}]*\})/));
});

// Operación (consejo, 21 dic): la foto se elige por fecha y local, pero si el archivo trae el nombre del show y no calza con el
// show de ese día, no va (comparación sin tildes ni mayúsculas, tolerante)
test('fotoDe: un archivo con otro show no pone foto; uno que calza (sin tildes, con el intérprete) sí', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcv3-'));
  for (const d of ['foto', 'circ']) fs.mkdirSync(path.join(dir, d));
  for (const f of ['2027-01-09_frida_doble-de-david-bisbal.png', '2027-01-08_frida_doble-de-julieta-venegas.png', '2027-01-08_frida_doble-de-marc-anthony.png',
    '2027-01-15_frida_doble-de-celia-cruz.png', '2027-01-15_kennedy_especial-salsa.png', '2027-01-16_kennedy.png']) fs.writeFileSync(path.join(dir, 'foto', f), 'x');
  resp = { pestana: 'ENERO27 MASTER TOTAL', horarios: GLOSA_HORAS, cartelera: [
    { dia: 'VIERNES 8', show: 'DOBLE DE MARC ANTHONY "GASPAR MONDACA"' }, { dia: 'SABADO 9', show: 'CANTA Y GANA' },
    { dia: 'VIERNES 15', show: 'DOBLE DE CÉLIA CRUZ "NURYS FELIZOLA"' }, { dia: 'SABADO 16', show: 'TRIBUTO A CREEDENCE' }] };
  const at = async (fecha, local) => {
    const srv = await startServer({ env: { KRB_FECHA: fecha, GC_VIVO_DIR: dir, GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa` } });
    srvs.push(srv);
    return srv.ok('GET', `/api/light/cartelera?local=${local}`);
  };
  let c = await at('2027-01-08T20:40:00-03:00', 'frida');
  assert.match(c.foto, /2027-01-08_frida_doble-de-marc-anthony\.png/, 'entre dos archivos del día, el que calza');
  assert.equal(c.week.find((d) => d.date === 9).foto, '', 'sáb 9: el archivo de Bisbal no calza con «Canta y gana»');
  assert.match([...c.week, ...(c.month || [])].find((d) => d.date === 15 && d.foto).foto, /celia-cruz/, 'sin tildes ni mayúsculas, con el intérprete');
  c = await at('2027-01-15T20:40:00-03:00', 'kennedy');
  assert.equal(c.foto, '', 'Kennedy vie 15: «especial-salsa» no calza con el show de ese día en esta GLOSA');
  c = await at('2027-01-16T20:40:00-03:00', 'kennedy');
  assert.match(c.foto, /2027-01-16_kennedy\.png/, 'un archivo sin nombre de show vale para ese día');
});

// Consejo, ronda 3 (diseñador y abogado del diablo): «por <intérprete>» siempre en una sola línea, también con el caso largo
// «DANA SÁNCHEZ JUNTO A KARAROCK BAND». La medida con navegador está en test/e2e/una-linea.spec.js; aquí, lo que lo asegura
test('«por <intérprete>» en una sola línea: nowrap y achicar en GC en vivo, GC chicos (lv y pv) y la cabecera de light-v', () => {
  const fs = require('fs'); const path = require('path');
  const rd = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
  const css = rd('tema-light.css');
  const ult = [...css.matchAll(/([^{}]*\.gv-por[^{}]*)\{([^}]*)\}/g)].pop();
  assert.ok(ult && /white-space: nowrap/.test(ult[2]) && /#lg \.lg-vivo/.test(ult[1]) && /#lv \.lvg-fila/.test(ult[1]), 'la última regla de .gv-por es nowrap (GC en vivo y lv)');
  assert.match(css, /#lv \.lv-show \{[^}]*white-space: nowrap/);
  assert.match(css, /#lv \.lvg:not\(\.lvg-con-foto\) \.lvg-txt \{ padding-right: calc\(1\.4vh \+ 13vh\)/, 'mismo eje con o sin foto');
  const ui = rd('light-ui.js');
  assert.match(ui, /const fila = root\.querySelector\('\.gv-fila'\)/, 'gvFit ajusta la línea del tipo');
  assert.match(ui, /ls > 0\.12/, 'primero junta el espaciado hasta .12em');
  assert.match(ui, /const fitFilas = \(\) =>/);
  assert.match(ui, /const s = \$\('\.lv-show'\)/, 'fitTop achica la cabecera');
  const pv = rd('pv.html');
  assert.match(pv, /\.t2 \.lvg-fila \.lvg-por \{[^}]*white-space: nowrap/);
  assert.match(pv, /function fitFilas\(\) \{[^}]*querySelectorAll\('\.lvg-fila'\)[^}]*fitLine/);
  assert.match(pv, /\.t2 \.lvg \.lvg-txt \{ padding-right: 11em; \}/);
  assert.match(pv, /sh\.className = 'fit'; [^;]*; fitLine\(sh\)/, 'la cabecera de pv ya va en una línea (.fit)');
});
