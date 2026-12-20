// La estrella del público como un generador (Cote por Duet, 19 dic: «si en 10 segundos tocaste 10 veces por segundo, se
// manda la estrella»; «si baja el ritmo, también baja la carga… es como un generador… se mantiene ahí en 70%, 60%. 80%»),
// las estrellas de cada persona al final de la carrera y +200 al equipo que mandó más (Cote: «En cada carrera»).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const { starCharge } = require('../../carrera.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('La batería: a 10 por segundo se llena en unos 10 s; más lento se queda a medio camino; si afloja, baja', () => {
  const run = (rate, s, from = 0) => { let c = from; let t = 0; while (t < s * 1000) { c = starCharge(c, rate, 500, 10); if (c >= 1) return { full: t + 500, c }; t += 500; } return { full: 0, c }; };
  const a = run(10, 30); assert.ok(a.full >= 8000 && a.full <= 12000, `a 10 por segundo, lleno a los ${a.full / 1000} s`);
  const b = run(7, 60); assert.equal(b.full, 0, 'a 7 por segundo nunca llega'); assert.ok(b.c > 0.75 && b.c < 0.85, `se queda cerca del 80 % (${b.c.toFixed(2)})`);
  const c = run(5, 60); assert.ok(c.c > 0.5 && c.c < 0.62, `a 5 por segundo, cerca del 57 % (${c.c.toFixed(2)})`);
  const d = run(2, 5, 0.8); assert.ok(d.c < 0.5, `si afloja, la carga baja (${d.c.toFixed(2)})`);
});

test('Al final de la carrera: cuántas estrellas mandó cada persona y +200 para cada persona del equipo que mandó más', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_STAR_TAU: '300' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
    const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS']) ps.push(await srv.join(sid, n, 'PRUEBA'));
    const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); let st = await host('cfg', { cfg: { apuestaSeg: 0, metaToques: 400, estrellaTps: 3 } });
    assert.equal(st.cfg.estrellaBono, 200);
    st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const R = st.horses.map((h) => h.token); const fans = ps.filter((p) => !R.includes(p.token));
    st = await host('open'); st = await host('go'); await wait(Math.max(0, st.run.start - st.now) + 50);
    const team = {}; for (const f of fans) team[f.token] = (await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n: 0 })).horse;
    const a = fans[0]; const mate = fans.find((f) => f !== a && team[f.token] === team[a.token]); const other = fans.find((f) => team[f.token] !== team[a.token]);
    await wait(1200);
    let r = await srv.ok('POST', '/api/carrera/tap', { sid, token: a.token, n: 12 }); assert.equal(r.star, true);
    await wait(1200); r = await srv.ok('POST', '/api/carrera/tap', { sid, token: a.token, n: 24 }); assert.equal(r.star, true); assert.equal(r.stars, 2);
    r = await srv.ok('POST', '/api/carrera/tap', { sid, token: other.token, n: 12 }); assert.equal(r.star, true, 'otro equipo, una estrella');
    const me = async (p) => (await srv.ok('GET', `/api/carrera?token=${p.token}`)).me;
    const before = { a: (await me(a)).pts, mate: mate ? (await me(mate)).pts : 0, other: (await me(other)).pts };
    st = await host('stop');
    assert.equal(st.last.stars.total, 3); assert.deepEqual(st.last.stars.teams, [team[a.token]]); assert.equal(st.last.stars.bono, 200);
    assert.equal(st.last.stars.top[0].n, 2); assert.match(st.last.stars.top[0].name, /PRUEBA/);
    const ma = await me(a); assert.equal(ma.stars, 2, 'su celular dice cuántas mandó'); assert.equal(ma.starBono, 200);
    const rowA = st.last.order.find((o) => o.horse === team[a.token]).pts; const rowO = st.last.order.find((o) => o.horse === team[other.token]).pts;
    assert.equal(ma.pts - before.a, rowA + 200, '+200 por las estrellas de su equipo');
    if (mate) assert.equal((await me(mate)).pts - before.mate, rowA + 200, 'también su compañero, aunque no mandó');
    const mo = await me(other); assert.equal(mo.stars, 1); assert.equal(mo.starBono, 0); assert.equal(mo.pts - before.other, rowO);
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});
