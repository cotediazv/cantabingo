// El Gran Premio: gana el primero que da todas las vueltas y cruza la meta; el tope de segundos nunca decide al ganador
// (Cote, 19 dic: «acabo de ganar, pero no crucé la meta», «El ganador tiene que hacer las tres vueltas. Independiente de los
// toques que haga», «el que llega a la tercera vuelta y pasa la meta gana»).
const { test, before, after } = require('node:test'); const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
test('Con el tope de 1 s, la carrera sigue hasta que alguien cruza la meta, y gana el que la cruzó', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 60 });
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI']) await srv.join(sid, n, 'META');
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new'); await host('cfg', { cfg: { metaToques: 60, baseToques: 0, topeSeg: 1, apuestaSeg: 0 } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const R = st.horses.map((h) => h.token);
  await host('open'); st = await host('go'); await wait(Math.max(0, st.run.start - st.now) + 300);
  await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0], n: 5 }); // el que va adelante, sin llegar a la meta
  await wait(1800); // pasó el tope de 1 s
  st = await srv.admin.get('/api/carrera/host');
  assert.equal(st.phase, 'race', 'el tope no corta la carrera si nadie ha cruzado la meta');
  for (let i = 0; i < 20 && st.phase === 'race'; i++) { // otro da todas las vueltas y cruza la meta
    await srv.ok('POST', '/api/carrera/tap', { sid, token: R[1], n: 12 * (i + 1) }); await wait(700); // el total de toques
    st = await srv.admin.get('/api/carrera/host');
  }
  assert.notEqual(st.phase, 'race', 'ya cruzó alguien y pasó el tope: termina');
  assert.equal(st.last.order[0].horse, st.horses[1].horse, 'gana el que cruzó la meta, no el que iba adelante antes');
});
// Dos autos que cruzan la meta en la misma revisión del servidor (cada 250 ms): gana el que pasó más allá, no el equipo de número
// más bajo (consejo, 20 dic; Cote: «el rojo que iba cuarto pasó tercero»)
test('Si dos autos cruzan la meta en la misma revisión, va primero el que iba más adelante', async (t) => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); t.after(() => srv.stop()); // servidor propio: la sala de la prueba anterior sigue abierta
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 60 });
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI']) await srv.join(sid, n, 'EMPATE');
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new'); await host('cfg', { cfg: { metaToques: 60, baseToques: 10, topePiloto: 0, topeSeg: 1, apuestaSeg: 0, vueltas: 1 } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const R = st.horses.map((h) => h.token);
  await host('open'); st = await host('go'); await wait(Math.max(0, st.run.start - st.now) + 200);
  // los dos tocan lo mismo y el 5.º equipo, 1 toque más (el que se cree: el servidor solo acepta toques a ritmo humano); después la velocidad base los lleva a la meta
  for (let i = 1; i <= 6; i++) { await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0], n: i * 2 }); await srv.ok('POST', '/api/carrera/tap', { sid, token: R[4], n: i * 2 + 1 }); await wait(150); }
  { const x = await srv.admin.get('/api/carrera/host'); const d = Object.fromEntries(x.horses.map((h) => [h.horse, h.d])); assert.ok(d[st.horses[4].horse] > d[st.horses[0].horse] && d[st.horses[4].horse] - d[st.horses[0].horse] <= 1.5, JSON.stringify(d)); }
  for (let i = 0; i < 40 && st.phase === 'race'; i++) { await wait(200); st = await srv.admin.get('/api/carrera/host'); }
  assert.notEqual(st.phase, 'race');
  assert.equal(st.last.order[0].horse, st.horses[4].horse, 'gana el que pasó la meta más adelante');
  assert.equal(st.last.order[1].horse, st.horses[0].horse);
});
// La tele ordena a los que ya cruzaron por orden de llegada (las tarjetas decían «1.º» a uno y el letrero al otro)
test('La tele ordena por orden de llegada a los que ya cruzaron la meta', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(src, /const byPos = \(a, b\) => \(\(b\.fin \? 1 : 0\) - \(a\.fin \? 1 : 0\)\) \|\| \(\(a\.fin \|\| 0\) - \(b\.fin \|\| 0\)\) \|\| \(b\.d - a\.d\)/);
  assert.match(src, /st\.horses\.filter\(\(h\) => !h\.out\)\.slice\(\)\.sort\(byPos\)/);
});
