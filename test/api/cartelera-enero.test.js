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
  assert.match(ui, /by: esp && by\.trim\(\) \? `por \$\{cap\(by\.trim\(\)\)\}`/);
  assert.match(ui, /\/\^\\s\*karaoke\/i\.test\(b\.label/);
  assert.match(ui, /c\.next\.fijo \? c\.next\.label : cap\(c\.next\.label\)/);
});
