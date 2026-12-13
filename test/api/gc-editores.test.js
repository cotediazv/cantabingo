// GC en video para los editores (pedido de Cote por Duet, 13 dic): una pestaña para Meni y otra para Vero, con los shows
// de la cartelera; Vero edita los viernes de Frida y Tobalaba y Meni todo lo demás.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer } = require('../helpers');

const DIC = { pestana: 'DICIEMBRE26 MASTER TOTAL', cartelera: [
  { dia: 'JUEVES 10', show: 'BINGO + MIGUEL BOSE "JUAN PÉREZ" (X)' },
  { dia: 'VIERNES 11', show: 'ROMEO SANTOS (PAGO A X)' },
  { dia: 'DOMINGO 13', show: 'BINGO' },
  { dia: 'JUEVES 17', show: 'QUEEN' },
] };
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ...DIC, horarios: [] })); });
let srv;
after(async () => { if (srv) await srv.stop(); mock.close(); });

test('GC en video: los shows de la cartelera repartidos entre Meni y Vero', async () => {
  await new Promise((r) => mock.listen(0, r));
  srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-13T20:00:00-03:00' } });
  const r = await srv.ok('GET', '/api/gc-editores');
  const de = (v, d) => r.list.find((x) => x.venue === v && x.key === 20261200 + d);
  // viernes 11: en Frida y Tobalaba es de Vero; en Kennedy, de Meni
  assert.equal(de('frida', 11).editor, 'vero');
  assert.equal(de('tobalaba', 11).editor, 'vero');
  assert.equal(de('kennedy', 11).editor, 'meni');
  assert.equal(de('kennedy', 10).editor, 'meni');
  assert.equal(de('frida', 13).editor, 'meni');
  // la fecha y el show como en las pantallas, un GC por cada parte del show
  assert.equal(de('frida', 11).fecha, 'viernes 11 de diciembre');
  assert.deepEqual(de('frida', 11).partes, [{ title: 'ROMEO SANTOS', by: '' }]);
  assert.deepEqual(de('kennedy', 10).partes, [{ title: 'NOCHE DE JUEGOS', by: '' }, { title: 'MIGUEL BOSE', by: 'JUAN PÉREZ' }]);
  assert.equal(de('frida', 13).partes[0].title, 'TARDE DE JUEGOS');
  // los días que vienen quedan marcados; el más reciente va primero
  assert.equal(de('kennedy', 17).futuro, true);
  assert.equal(de('frida', 13).futuro, false);
  assert.ok(r.list[0].key >= r.list[r.list.length - 1].key);
  // la página
  const page = await fetch(`${srv.url}/gc-editores.html`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Meni[\s\S]*Vero/);
});
