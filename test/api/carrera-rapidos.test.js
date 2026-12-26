// El Gran Premio, puntos rápidos del 13 dic (Code 0 por Cote): nunca se muestra el juego de otra sala, y la tarjeta del
// piloto cuenta los toques que hizo de verdad (el auto avanza con el tope de 16 por segundo).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEJO = { sid: 'sala-simulada', tb3: true, r13: true, r13b: true, r13c: true, r13d: true, rev: 9, gen: 1, phase: 'race', race: 3, races: 4, riders: [{ token: 'x', name: 'PRUEBA VIEJA', horse: 0, out: false }, { token: 'y', name: 'OTRA VIEJA', horse: 1, out: false }], vols: {}, wallets: {}, team: {}, betsUntil: 0, run: null, results: [], champion: null, best: null, reveal: null, tb: null, cfg: { metaToques: 333 } };

test('El Gran Premio: al abrir la sala, el juego de otra sala (la simulada) no aparece', async () => {
  const srv = await startServer({ data: { projects: {}, sessions: {}, carrera: VIEJO } });
  try {
    const { sid } = await srv.openRoom({ theme: 'frida', count: 10 });
    const st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'lobby'); assert.equal(st.horses.length, 0, 'sin los pilotos del juego viejo'); assert.equal(st.race, 0);
    assert.equal(st.cfg.metaToques, 333, 'la configuración se conserva');
    assert.ok(sid);
  } finally { await srv.stop(); }
});

test('El Gran Premio: 40 toques en un segundo no son humanos: el auto y la tarjeta van con el máximo de 23 (19 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
    for (const n of ['ANA', 'BETO', 'CATA']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await host('cfg', { cfg: { metaToques: 2000, apuestaSeg: 0 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    assert.equal(st.first, st.races, 'con 3 pilotos, la única carrera es la final (desde el 26 dic se cuenta como la carrera 3 de 3)');
    st = await host('open'); st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 1000);
    const tok = st.horses[0].token;
    // 40 toques en un segundo: el auto avanza solo hasta el máximo creíble (23 por segundo y 3 de holgura); desde el 19 dic la tarjeta tampoco muestra lo que no cuenta
    const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n: 40 });
    assert.ok(r.taps <= 27, `el auto avanza con el máximo (${r.taps})`);
    st = await srv.admin.get('/api/carrera/host');
    const h = st.horses.find((x) => x.token === tok);
    assert.ok(h.tps <= 27, `la tarjeta, sin los que no cuentan (${h.tps})`);
    assert.ok(h.d < 33);
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: el piloto tiene su tope de toques por segundo (12; 0 = el general de 16)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
    for (const n of ['ANA', 'BETO', 'CATA']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    const run = async (tope) => {
      await host('new'); let st = await host('cfg', { cfg: { metaToques: 2000, apuestaSeg: 0, topePiloto: tope } });
      assert.equal(st.cfg.topePiloto, tope);
      st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
      st = await host('open'); st = await host('go');
      await wait(Math.max(0, st.run.start - st.now) + 2000);
      const tok = st.horses[0].token;
      const pub = await srv.ok('GET', `/api/carrera?sid=${sid}&token=${tok}`);
      assert.equal(pub.cfg.topePiloto, tope, 'el celular conoce el tope');
      const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n: 60 });
      await host('stop');
      return r.taps;
    };
    const con12 = await run(12);
    assert.ok(con12 <= 2.2 * 12 + 3 && con12 >= 24, `con tope 12, unos 2 s × 12 (${con12})`);
    const sin = await run(0);
    assert.ok(sin > con12 + 5, `sin tope propio queda el general de 16 (${sin})`);
  } finally { await srv.stop(); }
});
