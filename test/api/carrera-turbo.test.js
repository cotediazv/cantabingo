// El Gran Premio: el turbo del público lo junta cada equipo, no solo el que va último (Cote, 12 dic: «el público le va
// dando potencia extra a los participantes… a todos, no solamente al último»). Lo que hay que juntar crece con el equipo.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const okAll = async (host) => { let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse }); return st; }; // los pilotos confirman (Cote, 13 dic)
test('El Gran Premio: todos los equipos juntan su turbo, según su tamaño', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
  const people = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS', 'MARA', 'NICO', 'OLGA', 'PAZ']) people.push(await srv.join(sid, n, 'PRUEBA'));
  const conns = people.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); // conectados: la Sala los reparte en los equipos
  await Promise.all(conns.map((c) => c.next()));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  await host('cfg', { cfg: { metaToques: 400, turboToques: 40, turboPorPersona: 20, turbosPorCarrera: 1 } });
  let st = await okAll(host);
  const R = st.horses.map((h) => h.token);
  const all = people.filter((p) => !R.includes(p.token));
  assert.equal(all.length, 11);
  st = await host('open');
  // 11 personas repartidas por la Sala: 3, 2, 2, 2, 2
  const tm = (await srv.admin.get('/api/carrera/host')).teams;
  const big = all.filter((p) => tm[p.token] === 0); const small = all.filter((p) => tm[p.token] === 2);
  assert.equal(big.length, 3); assert.equal(small.length, 2);
  const fans = [...big, small[0]];
  st = await host('go');
  await wait(Math.max(0, st.run.start - st.now) + 4500); // el servidor no acepta más toques de los que caben en el tiempo
  // El N°1 va primero (no último): igual junta su turbo
  await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0], n: 30 });
  for (const t of R.slice(1)) await srv.ok('POST', '/api/carrera/tap', { sid, token: t, n: 5 });
  st = await srv.ok('GET', '/api/carrera');
  const h0 = st.horses.find((h) => h.horse === 0); const h2 = st.horses.find((h) => h.horse === 2);
  assert.notEqual(st.run.last, 0, 'el N°1 no va último');
  assert.equal(h0.need, 60, 'equipo de 3: 3 × 20 toques'); assert.equal(h2.need, 40, 'equipo de 2: el mínimo, 40');
  let r = await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[0].token, n: 25 });
  r = await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[1].token, n: 25 });
  assert.equal(r.tp, 50); assert.equal(r.need, 60);
  r = await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[2].token, n: 12 });
  st = await srv.ok('GET', '/api/carrera');
  assert.equal(st.horses.find((h) => h.horse === 0).turbos, 1, 'el que va primero también recibe su turbo');
  assert.match(st.run.say.text, /Turbo para Equipo Rojo/);
  // Un solo turbo por equipo y carrera
  await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[0].token, n: 120 });
  assert.equal((await srv.ok('GET', '/api/carrera')).horses.find((h) => h.horse === 0).turbos, 1);
  // El equipo chico junta el suyo con 40
  await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[3].token, n: 40 });
  assert.equal((await srv.ok('GET', '/api/carrera')).horses.find((h) => h.horse === 2).turbos, 1);
  await host('stop');
  for (const c of conns) await c.close();
});
