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
