// Historias de los shows en las pantallas verticales (pedido de Cote por Code 0, 14 dic): las de hoy y los próximos días
// de cada local, la copia liviana si está al día y, si no, la original.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); });

test('historias: de hoy en adelante, por local, livianas y en orden', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-17T12:00:00-03:00' } });
  srvs.push(srv);
  const k = (await srv.ok('GET', '/api/historias?local=kennedy')).historias;
  assert.deepEqual(k.map((h) => h.fecha), ['2026-12-17', '2026-12-17', '2026-12-19', '2026-12-26']); // las del 3 al 12 ya pasaron; el 17 tiene Noche de juegos y Bee Gees
  assert.ok(k.some((h) => h.url === '/historias/2026-12/2026-12-17_mercado-kennedy_tributo-a-bee-gees.jpg'));
  assert.ok(k.some((h) => h.url === '/historias/2026-12/2026-12-17_mercado-kennedy_noche-de-juegos.jpg'));
  assert.ok(k.every((h) => h.liviana));
  const img = await fetch(srv.url + k[0].url);
  assert.equal(img.status, 200);
  assert.ok(Number(img.headers.get('content-length')) < 300000); // liviana para el decodificador
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  assert.ok(f.length >= 3 && f.every((h) => h.url.includes('frida-kahlo')));
  const t = (await srv.ok('GET', '/api/historias?local=tobalaba-v')).historias; // la vertical de Tobalaba
  assert.deepEqual(t.map((h) => h.show), ['rock-a-la-carta']);
  assert.deepEqual((await srv.ok('GET', '/api/historias?local=otro')).historias, []);
});
