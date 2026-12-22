// Grand Prix: la repetición del photo finish y los mejores momentos (Cote, 22 dic, por Code 0): el servidor guarda dónde va
// cada auto 10 veces por segundo, interpola el cruce de la meta al milisegundo, arma los dos videos (los últimos 20 s con
// cámara lenta en la meta; 4 a 6 momentos en orden, de 20 a 40 s) y los pasos «Repetición», «Mejores momentos» y «Volver al vivo».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const R = require('../../gp-repeticion.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('Tiempos al milisegundo: 1:23.456 y +0.012', () => {
  assert.equal(R.tiempo(83456), '1:23.456'); assert.equal(R.tiempo(5007), '0:05.007'); assert.equal(R.tiempo(600000), '10:00.000');
  assert.equal(R.brecha(12), '+0.012'); assert.equal(R.brecha(1500), '+1.500');
});

test('El cruce de la meta se interpola al milisegundo entre la última lectura antes de la meta y la de después', () => {
  const app = { get() {} }; const db = { carrera: null };
  const m = R({ app, db, changed() {}, snap: () => [], cfgOf: () => ({ modo: 'gp', metaToques: 60, vueltas: 3 }), HORSES: [] });
  const s = { gen: 1, race: 1, run: { start: 0, reach: {} } };
  m.visto(s, [{ r: { horse: 0 }, d: 59 }, { r: { horse: 1 }, d: 58.5 }], 1000);
  assert.equal(m.cruce(s, 0, 61, 1100, 0), 1050, 'de 59 a 61 en 100 ms: la meta (60) a los 50 ms');
  assert.equal(m.cruce(s, 1, 60.5, 1100, 1), 1075.001, 'de 58,5 a 60,5: a los 75 ms (y el desempate en la misma revisión, al milésimo)');
  assert.equal(m.cruce(s, 2, 61, 1100, 0), 1100, 'sin lectura anterior: la hora de la revisión');
});

// Una carrera inventada: 3 autos, 3 vueltas de 100; el 2 pasa al 0 en la vuelta 2, el 1 enciende el turbo, el 0 choca y el 1 gana por poco
const carrera = () => {
  const fr = []; const meta = 300;
  for (let t = 0; t <= 30000; t += 100) {
    const s = t / 1000;
    const d0 = Math.min(meta, s * 10.4); const d1 = Math.min(meta, s * 10.3 + (s > 20 ? (s - 20) * 0.4 : 0)); const d2 = Math.min(meta, s < 12 ? s * 10.5 : 126 - (s - 12) * 0.3 + (s - 12) * 9.9);
    fr.push({ t, c: { 0: [d0, -0.4, 10, 0, s > 10 ? 1 : 0], 1: [d1, 0, 10, s > 5 && s < 8 ? 1 : 0, 0], 2: [d2, 0.4, 10, 0, 0] } });
  }
  // choque fuerte del 0 a los 10 s: pierde velocidad
  for (const f of fr) if (f.t >= 10000 && f.t <= 11000) f.c[0][2] = 4;
  const reach = {}; for (const h of [0, 1, 2]) { const f = fr.find((x) => x.c[h][0] >= meta); if (f) reach[h] = f.t; }
  return { fr, meta, reach };
};

test('Los mejores momentos: adelantamientos, turbo, choque, vuelta rápida y la llegada; de 4 a 6, en orden y de 20 a 40 s', () => {
  const { fr, meta, reach } = carrera();
  const names = { 0: 'Rojo', 1: 'Celeste', 2: 'Verde' };
  const todos = R.momentos({ fr, meta, laps: 3, reach, roces: [], names, fin: Math.max(...Object.values(reach)) });
  const ks = new Set(todos.map((x) => x.k));
  for (const k of ['pasa', 'turbo', 'choque', 'rapida', 'llegada']) assert.ok(ks.has(k), `detecta ${k}: ${[...ks]}`);
  assert.ok(todos.some((x) => x.k === 'pasa' && /^(Rojo|Celeste|Verde) pasa a (Rojo|Celeste|Verde)/.test(x.lb)), 'rótulo «Rojo pasa a Celeste»');
  const sel = R.elegir(todos, -500, 32000);
  assert.ok(sel.length >= 4 && sel.length <= 6, `entre 4 y 6 (${sel.length})`);
  for (let i = 1; i < sel.length; i++) { assert.ok(sel[i].t >= sel[i - 1].t, 'en orden'); assert.ok(sel[i].w[0] >= sel[i - 1].w[1] - 500, 'sin pisarse'); }
  assert.equal(sel[sel.length - 1].k, 'llegada', 'la llegada al final');
  const dur = sel.reduce((a, x) => a + x.w[1] - x.w[0], 0);
  assert.ok(dur >= 18000 && dur <= 40000, `dura ${dur} ms`);
});

test('Una carrera de verdad: lecturas de 10 por segundo, cruce al milisegundo, los dos videos y los botones', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '300', CARRERA_MIN_META: '10', CARRERA_REPE_PAUSA_MS: '200', CARRERA_REPE_RAPIDO: '20' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 12 });
    const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) ps.push(await srv.join(sid, n, 'REPE'));
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 90, largadaToques: 0, vueltas: 3 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const T = st.horses.map((h) => h.token);
    await host('open'); st = await host('go', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 50);
    const th = [1, 0.99, 0.97, 0.94, 0.9];
    for (let i = 0; i < 400; i++) {
      await Promise.all(T.map((t, k) => srv.call('POST', '/api/carrera/drive', { sid, token: t, th: th[k], br: 0, hit: i > 30 && k === 3 && i < 33 ? 1 : 0, lat: Math.round(((-0.8 + 0.4 * k) / 0.82) * 100) / 100 })));
      await wait(90);
      if (i % 10 === 9) { st = await srv.admin.get('/api/carrera/host'); if (st.phase !== 'race') break; }
    }
    assert.notEqual(st.phase, 'race', 'la carrera terminó sola (bandera a cuadros)');
    assert.ok(st.repe && st.repe.ok, 'hay repetición');
    assert.equal(st.repe.paso, 'repe', 'después de la llegada va la repetición'); assert.equal(st.repe.auto, true);
    const tb = st.repe.tabla; assert.equal(tb.length, 5);
    assert.match(tb[0].t, /^\d+:\d\d\.\d{3}$/, `1.º con su tiempo: ${tb[0].t}`); assert.match(tb[1].t, /^\+\d+\.\d{3}$/, `2.º con la diferencia: ${tb[1].t}`);
    assert.equal(tb[0].h, st.last.order[0].horse, 'la tabla es el orden oficial');
    for (let i = 1; i < tb.length; i++) if (tb[i].ms != null) assert.ok(tb[i].ms >= tb[i - 1].ms, 'los tiempos van en orden');
    for (const x of tb.filter((y) => y.ms == null)) assert.match(x.t, /^(no llegó|\+\d+ vueltas?)$/, `el que no cruzó no se lee como error: ${x.t}`);
    assert.equal(st.repe.foto, tb[1].ms != null && tb[1].ms - tb[0].ms < 1500, 'photo finish solo si el 2.º llega a menos de 1,5 s');
    // lo que bajan las pantallas
    const P = await srv.ok('GET', `/api/carrera/repe?id=${encodeURIComponent(st.repe.id)}`);
    const dts = []; for (let i = 1; i < P.fr.length; i++) dts.push(P.fr[i][0] - P.fr[i - 1][0]);
    const ten = dts.filter((d) => d >= 90 && d <= 130).length / dts.length; assert.ok(ten > 0.8, `10 lecturas por segundo (${ten})`);
    assert.equal(P.fr[0].length, 1 + 4 * 5, 'cada lectura: t y [d, lat, v, turbo] de los 5');
    const w = tb[0].h; const tW = P.reach[w];
    // el cruce oficial es el interpolado entre las lecturas (al milisegundo, no la hora de una revisión)
    for (const x of tb.filter((y) => y.ms != null)) {
      const j = 1 + P.cars.findIndex((c) => c.h === x.h) * 4; const i = P.fr.findIndex((f) => f[j] >= P.meta);
      const a = P.fr[i - 1]; const b = P.fr[i]; const t = a[0] + ((P.meta - a[j]) / (b[j] - a[j])) * (b[0] - a[0]);
      assert.ok(Math.abs(t - x.ms) <= 25, `auto ${x.h}: lecturas ${Math.round(t)} ms, oficial ${x.ms} ms`);
    }
    const lento = P.repe.filter((x) => x.k === 'lento'); assert.ok(lento.length && lento.some((x) => x.r0 <= tW && x.r1 >= tW - 1), 'cámara lenta en el cruce del ganador');
    assert.ok(lento.every((x) => Math.abs((x.w1 - x.w0) * 0.3 - (x.r1 - x.r0)) < 2), 'a 0,3 de velocidad');
    const foto = P.repe.find((x) => x.k === 'foto'); assert.ok(foto && foto.r0 === tW, 'la foto, justo cuando cruza el ganador');
    assert.equal(P.repe[P.repe.length - 1].k, 'tabla'); assert.equal(P.mom[P.mom.length - 1].k, 'tabla', 'al final, la tabla con milisegundos');
    const span = P.repe.filter((x) => x.k !== 'tabla'); assert.ok(span[span.length - 1].r1 - span[0].r0 <= 22500, 'los últimos ~20 s');
    assert.equal(P.foto, st.repe.foto);
    assert.ok(P.mom.filter((x) => x.k2 === 'llegada' && x.k === 'play').every((x) => x.cam === 'llega'), 'la llegada muestra al ganador y la meta');
    const lbs = P.mom.filter((x) => x.lb).map((x) => x.lb); assert.ok(lbs.every((l) => /^Vuelta \d · /.test(l)), lbs.join(' | '));
    assert.ok(/gana/.test(lbs[lbs.length - 1]), 'el último momento es la llegada');
    // el celular del público y el del piloto también lo saben
    const pub = await srv.ok('GET', `/api/carrera?token=${ps[6].token}`); assert.equal(pub.repe.paso, 'repe');
    // los botones: Volver al vivo, Repetición, Mejores momentos; cualquier otro paso la corta
    st = await host('vivo'); assert.equal(st.repe.paso, null);
    st = await host('momentos'); assert.equal(st.repe.paso, 'momentos'); assert.equal(st.repe.auto, false);
    st = await host('repe'); assert.equal(st.repe.paso, 'repe');
    st = await host('baterias'); assert.equal(st.repe.paso, null, 'el animador avanza: se corta');
    st = await host('repe'); assert.equal(st.repe.paso, 'repe');
    // la repetición pedida a mano termina sola y vuelve al vivo (en esta prueba, 20 veces más rápido)
    for (let i = 0; i < 60 && st.repe.paso; i++) { await wait(100); st = await srv.admin.get('/api/carrera/host'); }
    assert.equal(st.repe.paso, null);
  } finally { await srv.stop(); }
});

test('Por defecto: repetición → mejores momentos → el podio, solos', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '300', CARRERA_MIN_META: '10', CARRERA_REPE_PAUSA_MS: '200', CARRERA_REPE_RAPIDO: '25' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 12 });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI']) await srv.join(sid, n, 'REPE');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 60, largadaToques: 0, vueltas: 3 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const T = st.horses.map((h) => h.token);
    await host('open'); st = await host('go', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 50);
    for (let i = 0; i < 300 && st.phase === 'race'; i++) {
      await Promise.all(T.map((t, k) => srv.call('POST', '/api/carrera/drive', { sid, token: t, th: 1 - k * 0.03, br: 0, hit: 0, lat: Math.round(((-0.8 + 0.4 * k) / 0.82) * 100) / 100 })));
      await wait(90); if (i % 10 === 9) st = await srv.admin.get('/api/carrera/host');
    }
    st = await srv.admin.get('/api/carrera/host');
    const seen = [st.repe && st.repe.paso];
    for (let i = 0; i < 80; i++) { await wait(100); st = await srv.admin.get('/api/carrera/host'); const p = st.repe ? st.repe.paso : null; if (p !== seen[seen.length - 1]) seen.push(p); if (p === null && seen.length > 1) break; }
    assert.deepEqual(seen, ['repe', 'momentos', null]);
    assert.equal(st.rstep, 'podio', 'y queda el podio de siempre');
  } finally { await srv.stop(); }
});

test('Los ganchos en las pantallas, el celular, el panel y /cc', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /window\.GPRepeKit = \{/);
  assert.match(ui, /lane: kitLane, carW: kitCarW, carL: kitCarL, meta: kitMeta/, 'los carriles y el auto, desde la pista');
  assert.equal((ui.match(/window\.GPRepe\.mount\(box, '(full|gc)'\)/g) || []).length, 2, 'la tele y el GC');
  assert.match(ui, /window\.GPRepe\.phone\(st, me\)/); assert.match(ui, /window\.GPRepe\.panel\(st, step\)/);
  const cl = fs.readFileSync(path.join(__dirname, '../../public/gp-repeticion.js'), 'utf8');
  assert.match(cl, /REPETICIÓN · PHOTO FINISH/); assert.match(cl, /REPETICIÓN · LLEGADA/);
  assert.match(cl, /dibujaRepe: dibujaRepe/, 'el dibujo, cambiable por la vista 3D'); assert.match(cl, /¡MIRA LA PANTALLA!/); assert.match(cl, /data-cr="' \+ x/);
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  assert.match(cc, /'⏭ Mejores momentos', 'crAct', d\('x', 'momentos'\), 'big primary paso'/); assert.match(cc, /'📺 Volver al vivo'/); assert.match(cc, /'🔁 Repetición'/);
  const html = fs.readFileSync(path.join(__dirname, '../../public/index.html'), 'utf8'); assert.match(html, /<script src="gp-repeticion\.js"><\/script>/);
});
