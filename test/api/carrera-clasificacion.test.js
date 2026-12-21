// El Gran Premio (Cote por Duet, 19 dic): con muchos empatados, el desempate se corre en carreras de clasificación de
// máximo 8 («Si hay 9… 4 y 5… Si hay 16, 2 de 8. Si hay 17… lo más equitativamente dividido en 3»; «tiene que ser
// equitativo») y después la gran final. Y lo que se arregló el mismo día: el celular que se sale a mitad de carrera,
// los autos que retrocedían y el sonido del final.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const { tbPlan } = require('../../carrera.js');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let sid = '';

test('Clasificación: máximo 8 por carrera, repartidos parejo, y cuántos pasan a la gran final', () => {
  const p = (n) => { const x = tbPlan(n); return [x.sizes.join('/'), x.adv, x.sizes.length * x.adv]; };
  assert.deepEqual(p(9), ['4/5', 3, 6], '9: dos de 4 y 5, pasan los 3 primeros, final de 6');
  assert.deepEqual(p(16), ['8/8', 3, 6]);
  assert.deepEqual(p(17), ['5/6/6', 2, 6], '17: tres carreras, pasan 2 de cada una, final de 6');
  assert.deepEqual(p(24), ['8/8/8', 2, 6]);
  assert.deepEqual(p(25), ['6/6/6/7', 2, 8], '4 carreras: pasan 2 de cada una, final de 8');
  assert.deepEqual(p(32), ['8/8/8/8', 2, 8]);
  for (let n = 9; n <= 60; n++) { const x = tbPlan(n); assert.ok(Math.max(...x.sizes) <= 8 && Math.max(...x.sizes) - Math.min(...x.sizes) <= 1, `${n}: parejo y de máximo 8`); assert.equal(x.sizes.reduce((a, b) => a + b, 0), n); }
});

test('Clasificación: las carreras, el que pasa, el que espera, el que queda fuera y la gran final', async () => {
  ({ sid } = await srv.openRoom({ theme: 'kennedy', count: 60 }));
  const people = [];
  for (let i = 0; i < 40; i++) people.push(await srv.join(sid, `PERSONA${i}`, 'PRUEBA'));
  const conns = people.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`));
  await Promise.all(conns.map((c) => c.next()));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  const me = async (t) => (await srv.ok('GET', `/api/carrera?token=${t}`)).me;
  await host('new');
  await host('cfg', { cfg: { metaToques: 400, desempateToques: 6, largadaToques: 1, tabla: '0 / 0 / 400,250,100' } }); // la tabla de antes (solo la final): así empatan muchos
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const R = st.horses.map((h) => h.token);
  const race = async (order) => {
    await host('open'); st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 1200);
    for (const [i, h] of order.entries()) await srv.ok('POST', '/api/carrera/tap', { sid, token: R[h], n: (order.length - i) * 3 });
    return host('stop');
  };
  await race([0, 1, 2, 3, 4]); await race([0, 1, 2, 3]); st = await race([0, 1, 2]);
  assert.equal(st.phase, 'done');
  const tied = st.all.filter((x) => x.pts === 400).map((x) => x.token);
  assert.ok(tied.length > 8, `más de 8 empatados (${tied.length})`);
  const plan = tbPlan(tied.length);
  st = await host('publico');
  assert.equal(st.reveal, 'tb');
  assert.equal(st.tb.heat, 1); assert.equal(st.tb.heats, plan.sizes.length); assert.equal(st.tb.adv, plan.adv); assert.equal(st.tb.final, false);
  assert.equal(st.tb.n, plan.sizes[0], 'la primera carrera, con los de su grupo');
  assert.equal(st.tb.wait, true, 'cada carrera larga con el botón');
  const heat1 = st.tb.all.length; assert.ok(heat1 <= 8);
  // quién está en cada carrera: los del celular lo dicen
  const tbOf = async () => { const r = {}; for (const t of tied) { const m = await me(t); r[t] = m.tb ? 'corre' : m.tbq; } return r; };
  let who = await tbOf();
  const run1 = tied.filter((t) => who[t] === 'corre');
  assert.equal(run1.length, plan.sizes[0]);
  assert.ok(tied.filter((t) => who[t] !== 'corre').every((t) => who[t] === 'espera'), 'los demás esperan su carrera');
  // la primera carrera: llegan a la meta los que pasan, en orden
  st = await host('tbgo'); await wait(Math.max(0, st.tb.start - st.now) + 700);
  const go1 = run1.slice(0, plan.adv);
  const meta = st.tb.meta || 6;
  for (const t of go1) { await srv.ok('POST', '/api/carrera/tap', { sid, token: t, n: meta }); }
  st = await srv.admin.get('/api/carrera/host');
  assert.equal(st.tb.heat, 2, 'llegaron los que pasan: sigue la carrera 2'); assert.equal(st.tb.wait, true);
  assert.equal(st.tb.qual.length, plan.adv);
  who = await tbOf();
  assert.ok(go1.every((t) => who[t] === 'clasificado'), 'los que llegaron: clasificados a la gran final');
  assert.ok(run1.slice(plan.adv).every((t) => who[t] === 'fuera'), 'los demás de la carrera 1 quedan fuera');
  // las que siguen: el animador las corta (pasan los que más tocaron)
  while (st.tb.heat) {
    const h = st.tb.heat; st = await host('tbgo'); await wait(Math.max(0, st.tb.start - st.now) + 500);
    const run = tied.filter((t) => st.tb.all.some((x) => x.nm === st.all.find((a) => a.token === t).name));
    for (const t of run.slice(0, plan.adv)) await srv.ok('POST', '/api/carrera/tap', { sid, token: t, n: 2 });
    st = await host('tbstop');
    if (h < plan.sizes.length) assert.equal(st.tb.heat, h + 1); else assert.equal(st.tb.final, true, 'después de la última, la gran final');
  }
  assert.equal(st.tb.n, plan.sizes.length * plan.adv, 'la gran final con todos los clasificados');
  assert.equal(st.tb.wait, true);
  st = await host('tbgo'); await wait(Math.max(0, st.tb.start - st.now) + 700);
  const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: go1[0], n: meta });
  assert.equal(r.winner, true, 'gana la gran final quien llega primero');
  st = await srv.admin.get('/api/carrera/host');
  assert.match(st.best.why, new RegExp(`ganó la gran final \\(después de ${plan.sizes.length} carreras de clasificación\\)`));
  for (const c of conns) await c.close();
});

test('El celular que recarga a mitad de carrera sigue contando desde lo que ya mandó', async () => {
  const people = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO']) people.push(await srv.join(sid, n, 'RECARGA'));
  const conns = people.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new'); await host('cfg', { cfg: { metaToques: 400 } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const R = st.horses.map((h) => h.token); const fan = people.find((p) => !R.includes(p.token)).token;
  await host('open'); st = await host('go'); await wait(Math.max(0, st.run.start - st.now) + 800);
  await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0], n: 9 });
  await srv.ok('POST', '/api/carrera/tap', { sid, token: fan, n: 4 }); await srv.ok('POST', '/api/carrera/tap', { sid, token: fan, n: 7 });
  const mr = (await srv.ok('GET', `/api/carrera?token=${R[0]}`)).me; assert.equal(mr.rider.sent, 9, 'el piloto: lo que ya mandó');
  const mf = (await srv.ok('GET', `/api/carrera?token=${fan}`)).me; assert.equal(mf.tsent, 7, 'el público: lo que ya mandó');
  await host('stop'); for (const c of conns) await c.close();
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /taps = me\.rider && !me\.rider\.out \? me\.rider\.sent/, 'al recargar, el celular parte desde lo mandado');
});

test('El celular no se sale a mitad de carrera, los autos no retroceden y el sonido del final se apaga solo', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(ui, /addEventListener\('beforeunload'/, 'pregunta antes de cerrar o recargar');
  assert.match(ui, /history\.pushState\(\{ crLock: 1 \}/, 'el botón atrás no saca de la página');
  assert.match(css, /html\.pcr-lock a, html\.pcr-lock iframe, html\.pcr-lock video \{ pointer-events: none; \}/, 'los enlaces y la transmisión no se abren');
  assert.match(ui, /_crBack/, 'cuenta si un auto se dibujó hacia atrás');
  assert.match(ui, /\(err > 0 \|\| !run\)/, 'al reconectar, el salto nunca es hacia atrás');
  assert.match(ui, /const celBus = /, 'el festejo va por un canal que se apaga solo');
  assert.ok(!/const shouts = /.test(ui), 'sin los gritos sintéticos');
  assert.match(ui, /if \(t - celAt < 6\) return;/, 'nunca dos festejos encima');
});

test('Los motores suenan a carrera, no a enjambre: graves, roncos y solo los 3 de adelante', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.ok(!/f0 \* 1\.012/.test(ui), 'sin los dos dientes de sierra desafinados (el zumbido)');
  assert.match(ui, /createWaveShaper\(\)/, 'saturado como un escape');
  assert.match(ui, /c\.o2\.frequency\.setTargetAtTime\(f0 \/ 2/, 'medio tono abajo, grave');
  assert.match(ui, /const ENG_VOL = \[0\.06, 0\.04, 0\.03\]/, 'solo suenan los 3 que van adelante');
  assert.match(ui, /if \(c\.rpm > 1\) c\.rpm = 0\.3/, 'sube de revoluciones y cambia de marcha');
});
