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
  assert.deepEqual(k.map((h) => h.fecha), ['2026-12-17', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-26']); // las del 3 al 12 ya pasaron; el 17 tiene Noche de juegos y Bee Gees; el 18, Piano Man (flyer del 11 y 18)
  assert.equal(k.filter((h) => h.show === 'noche-de-juegos').length, 1); // la Noche de juegos del 17 tiene su propio flyer: no se repite la del 3, 10 y 17
  assert.ok(k.some((h) => h.url === '/historias/2026-12/2026-12-17_mercado-kennedy_tributo-a-bee-gees.jpg'));
  assert.ok(k.every((h) => h.liviana));
  const img = await fetch(srv.url + k[0].url);
  assert.equal(img.status, 200);
  assert.ok(Number(img.headers.get('content-length')) < 300000); // liviana para el decodificador
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  assert.ok(f.length >= 3 && f.every((h) => h.url.includes('frida-kahlo')));
  const t = (await srv.ok('GET', '/api/historias?local=tobalaba-v')).historias; // la vertical de Tobalaba
  assert.deepEqual(t.map((h) => h.show), ['noche-de-juegos', 'rock-a-la-carta']); // la Noche de juegos del 4, 11 y 18 sale el 18
  assert.deepEqual(t.map((h) => h.fecha), ['2026-12-18', '2026-12-18']);
  assert.deepEqual((await srv.ok('GET', '/api/historias?local=otro')).historias, []);
});

// Flyers de varias fechas (Code 0, 14 dic): el archivo lleva la primera fecha y las demás salen del texto de la galería
test('historias: un flyer de varias fechas sale en cada una, una vez y con su fecha más cercana', async () => {
  const srv = await startServer({ env: { KRB_FECHA: '2026-12-14T12:00:00-03:00' } });
  srvs.push(srv);
  const f = (await srv.ok('GET', '/api/historias?local=frida')).historias;
  const tj = f.filter((h) => h.show === 'tarde-de-juegos');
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
  assert.ok(!f.some((h) => h.show === 'tarde-de-juegos'));
});

// Abogado (consejo, ronda 8): un día cerrado (sin actividades en la tabla de Cote, como los jueves de enero 2027 en Kennedy,
// o cerrado en Programación) no tiene historia, aunque alguien copie la carpeta entera del mes
test('historias: los días cerrados se saltan (jueves 7, 14, 21 y 28 de enero 2027 en Kennedy)', () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const { sinActividad } = require('../../cartelera-2027');
  const pub = fs.mkdtempSync(path.join(os.tmpdir(), 'hist-'));
  const dir = path.join(pub, 'flyers', '2027-01'); fs.mkdirSync(dir, { recursive: true });
  const dias = ['07', '08', '09', '14', '15', '21', '28'];
  for (const d of dias) fs.writeFileSync(path.join(dir, `2027-01-${d}_mercado-kennedy_show-${d}_historia.jpg`), 'x');
  let rutas = 0; const app = { get: () => { rutas++; } };
  const ahora = () => new Date('2027-01-05T12:00:00-03:00');
  const cerradoProg = (v, n) => v === 'kennedy' && n.d === 15; // cerrado en Programación
  const { lista } = require('../../historias.js')({ app, ahora, pub, cerrado: (v, n) => sinActividad(v, n) || cerradoProg(v, n) });
  assert.equal(rutas, 1);
  assert.deepEqual(lista('kennedy').map((h) => h.fecha), ['2027-01-08', '2027-01-09']);
  const sinFiltro = require('../../historias.js')({ app, ahora, pub }).lista('kennedy');
  assert.equal(sinFiltro.length, dias.length, 'sin la regla salían todas');
  fs.rmSync(pub, { recursive: true, force: true });
});
