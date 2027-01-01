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
  // desde el 1 ene también están las de enero (public/flyers/2027-01): después de las de diciembre, hasta 8 en total
  assert.deepEqual(k.map((h) => h.fecha).filter((d) => d < '2027'), ['2026-12-17', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-26']); // las del 3 al 12 ya pasaron; el 17 tiene Noche de juegos y Bee Gees; el 18, Piano Man (flyer del 11 y 18)
  assert.equal(k.filter((h) => h.show === 'noche-de-juegos').length, 1); // la Noche de juegos del 17 tiene su propio flyer: no se repite la del 3, 10 y 17
  assert.ok(k.some((h) => h.url === '/historias/2026-12/2026-12-17_mercado-kennedy_tributo-a-bee-gees.jpg'));
  assert.ok(k.every((h) => h.liviana));
  const img = await fetch(srv.url + k[0].url);
  assert.equal(img.status, 200);
  assert.ok(Number(img.headers.get('content-length')) < 300000); // liviana para el decodificador
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  assert.ok(f.length >= 3 && f.every((h) => h.url.includes('frida-kahlo')));
  const t = (await srv.ok('GET', '/api/historias?local=tobalaba-v')).historias.filter((h) => h.fecha < '2027'); // la vertical de Tobalaba (diciembre)
  assert.deepEqual(t.map((h) => h.show), ['noche-de-juegos', 'rock-a-la-carta']); // la Noche de juegos del 4, 11 y 18 sale el 18
  assert.deepEqual(t.map((h) => h.fecha), ['2026-12-18', '2026-12-18']);
  assert.deepEqual((await srv.ok('GET', '/api/historias?local=otro')).historias, []);
});

// Flyers de varias fechas (Code 0, 14 dic): el archivo lleva la primera fecha y las demás salen del texto de la galería
test('historias: un flyer de varias fechas sale en cada una, una vez y con su fecha más cercana', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-14T12:00:00-03:00' } });
  srvs.push(srv);
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  const tj = f.filter((h) => h.show === 'tarde-de-juegos' && h.fecha < '2027'); // (las de enero tienen su propio flyer por domingo)
  assert.equal(tj.length, 1); // el 20 y el 27: una vez en la lista
  assert.equal(tj[0].fecha, '2026-12-20');
  assert.equal(tj[0].url, '/historias/2026-12/2026-12-06_frida-kahlo_tarde-de-juegos.jpg');
  const k = (await srv.ok('GET', '/api/historias?local=kennedy')).historias;
  assert.ok(k.some((h) => h.show === 'piano-man' && h.fecha === '2026-12-18'));
  assert.deepEqual(k.map((h) => h.fecha), k.map((h) => h.fecha).slice().sort()); // en orden de fecha
});
test('historias: pasada la última fecha del flyer, ya no sale', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-28T12:00:00-03:00' } });
  srvs.push(srv);
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  assert.ok(!f.some((h) => h.show === 'tarde-de-juegos' && h.fecha < '2027')); // la de enero (domingo 3) sí sale
});
