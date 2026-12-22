// Grand Prix sin tap (22 dic; Cote por Code 0: «el TAP es algo que deberíamos quitar»; diseño único en
// docs/gran-premio-sin-tap.md): física (muro sin rebote, contactos entre autos), fases (práctica → vuelta lanzada con
// fantasmas → parrilla → carreras), turbo del piloto con el gesto de los dos pulgares, desafíos del público y la tabla única gp.tab.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const F = require('../../gp-fisica.js');
const GX = require('../../gp-sintap.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');

const ENV = { env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '8000', CARRERA_CARAVANA_MS: '1200', CARRERA_DES_ANTES_MS: '300', CARRERA_DES_CICLO_MS: '1500', CARRERA_DES_VENTANA_MS: '1500', CARRERA_CLAS_TOPE_MS: '4000', CARRERA_CLAS_MAX_MS: '12000' } };

const setup = async (srv, cfg) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 40 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'INÉS', 'JUAN', 'KIKE', 'LALO', 'MAJO', 'NICO', 'OLGA']) ps.push(await srv.join(sid, n, 'SINTAP'));
  const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', ...cfg } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const pil = st.horses.map((h) => h.token); const hOf = {}; for (const h of st.horses) hOf[h.token] = h.horse;
  const pub = ps.filter((p) => !pil.includes(p.token)).map((p) => p.token);
  return { sid, host, st, pil, hOf, pub, conns };
};
const until = async (fn, ms = 8000, step = 60) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) return null; await wait(step); } };

test('Las cuentas puras: lazos interpolados, orden de la clasificación (cortes, tope, desempate), parrilla F1, mitad mejor y 25 %', () => {
  // un cruce de meta entre dos avisos: la hora exacta interpolada (al milisegundo)
  assert.equal(GX.cruce(1000, 9, 1100, 11, 10), 1050);
  assert.deepEqual(GX.lazos(0, 9.5, 100, 10.5, 10), [[10, 50]], '10 lazos por vuelta: el lazo 10 es la meta de la 2.ª pasada');
  assert.deepEqual(GX.lazos(0, -0.5, 100, 1.5, 10).map((x) => x[0]), [0, 1], 'el lazo 0 al cruzar la meta por primera vez');
  // el orden: por tiempo (con los cortes ya sumados); empate → menos cortes → mejor vuelta de la práctica; sin vuelta, por distancia
  const ord = GX.clasOrden([{ horse: 0, t: 9000, cuts: 1, prac: 8000 }, { horse: 1, t: 9000, cuts: 0, prac: 9900 }, { horse: 2, t: null, d: 5 }, { horse: 3, t: 8500 }, { horse: 4, t: null, d: 8 }]);
  assert.deepEqual(ord, [3, 1, 0, 4, 2]);
  assert.deepEqual(GX.clasOrden([{ horse: 0, t: 9000, prac: 8100 }, { horse: 1, t: 9000, prac: 8000 }]), [1, 0], 'mismo tiempo y cortes: la mejor vuelta de la práctica');
  assert.equal(GX.clasTope(20000), 40000, 'tope: 2 × la más rápida'); assert.equal(GX.clasTope(0), GX.CLAS_TOPE_MIN, 'con mínimo');
  const p = GX.parrilla([4, 2, 0, 1, 3]);
  assert.deepEqual(p.map((x) => x.horse), [4, 2, 0, 1, 3]); assert.equal(p[0].adv, -1.64, 'la pole con la nariz en la línea (medio auto de 13,64 m)'); assert.equal(p[0].lat, -0.25, 'la pole en el carril 2 (de adentro de los del medio)'); assert.equal(p[1].lat, 0.25);
  assert.equal(Math.round((p[0].adv - p[2].adv) * 100) / 100, 4.9, 'dos del mismo lado: 1,5 largos de auto (no se tocan)');
  // los desafíos
  assert.equal(GX.mitadMejor([100, 80, 0, 0]), 90, 'el promedio de la mitad mejor');
  assert.equal(GX.mitadMejor([50, 70, 90]), 80, 'impar: la mitad mejor redondeada hacia arriba (2 de 3)');
  assert.equal(GX.mitadMejor([]), 0);
  assert.equal(GX.cargaDe(100), 25, 'un desafío perfecto: 25 % de batería'); assert.equal(GX.cargaDe(100, 3), 75, 'la caravana vale como 3');
  assert.equal(GX.sumaMejores([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]), 520, 'el puntaje personal: los 8 mejores');
  assert.equal(GX.ptsOk('rueda', 140), 100); assert.equal(GX.ptsOk('rueda', -3), 0); assert.equal(GX.ptsOk('semaforo', 99, 60), 0, 'semáforo en menos de 100 ms: adivinó');
  assert.equal(GX.ptsOk('rueda', 'x'), null);
  assert.equal(GX.gestoOk(80, 200), true); assert.equal(GX.gestoOk(350, 200), false, 'los dos pulgares a la vez'); assert.equal(GX.gestoOk(20, 60), false, 'apretados 0,15 s');
});

test('Física sin tap: 4 carriles y el auto de 7,81 × 13,64 m en la pista de 34,7 m, sin el 70 %/100 %, muro sin rebote con pérdida por ángulo y contactos entre autos', () => {
  assert.equal(F.GP_M.pista, 34.7); assert.equal(F.GP_M.carriles, 4, '4 carriles (Cote, 22 dic)'); assert.equal(F.GP_M.carril, 8.675); assert.equal(F.GP_M.autoAncho, 7.808, '0,9 × el carril (el del plano v5, public/gp-plano.json)'); assert.equal(F.GP_M.auto, 13.632, 'el largo del plano v5 (el GLB aprobado sin deformar)'); assert.equal(F.GP_LARGO, 3.271, 'el largo en toques'); assert.equal(F.GP_ANCHO, 0.45, 'el ancho en lat'); assert.equal(F.GP_LAT_MURO, 0.775, 'el centro del auto toca el muro a 0,775');
  assert.deepEqual([0, 1, 2, 3].map(F.gpCarrilLat), [-0.75, -0.25, 0.25, 0.75], 'los centros de los 4 carriles'); assert.equal(F.gpContacto(1, 0.5), '', 'dos autos en carriles vecinos no se tocan de lado'); assert.equal(F.gpContacto(1, 0.4), 'lado', 'medio carril corrido sí'); assert.equal(F.GP_BASE, 1, 'sin batería el auto anda al 100 %');
  assert.equal(F.GP_TURBO, 0.1, 'el turbo: +10 %'); assert.equal(F.GP_TURBO_MS, 3000);
  assert.ok(F.gpMuro(0.1, 4, 16) < 0.15, 'roce suave a poca velocidad: pierde poco'); assert.equal(F.gpMuro(1.5, 16, 16), 0.35, 'de frente y a fondo: 35 %');
  assert.ok(F.gpMuro(0.6, 12, 16) > F.gpMuro(0.3, 12, 16), 'más ángulo, más pérdida');
  assert.equal(F.gpContacto(0.5, 0.03), 'atras'); assert.equal(F.gpContacto(-0.5, 0.03), '', 'el de adelante no pega'); assert.equal(F.gpContacto(0.1, 0.3), 'lado'); assert.equal(F.gpContacto(0.3, 0.5), '', 'un carril de lado (más de un ancho): no se tocan'); assert.equal(F.gpContacto(3.4, 0), '', 'más de un largo (3,27 toques) adelante: no se tocan');
  assert.ok(F.GP_CHOQUE.pega > F.GP_CHOQUE.recibe, 'el que pega pierde más');
  // el celular del piloto: sin rebote (no hay S.rb = 0.6) y manda cuánto perdió (hl)
  const drv = ui.slice(ui.indexOf('const gpDriver'), ui.indexOf('const gpDriver') + 60000);
  assert.ok(!/S\.rb = 0\.6/.test(drv), 'el muro ya no rebota'); assert.match(drv, /hl:/, 'manda la pérdida del muro');
});

test('Fases: práctica (con su desafío y la caravana) → vuelta lanzada con fantasmas → parrilla F1 con pole → carrera; nadie toca', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, hOf, pub } = await setup(srv, { metaToques: 90, vueltas: 3, largadaToques: 6 }); // vueltas de 30 toques: cada curva dura más que los 0,3 s del corte
    let st = await host('open');
    assert.equal(st.gp.next, 'practica', 'lo que sigue: la práctica');
    const off = await srv.admin.call('POST', '/api/carrera/host', { action: 'practica' }); assert.equal(off.status, 409, 'con el volante apagado avisa');
    st = await host('practica', { forzar: 1 });
    assert.equal(st.gp.fase, 'practica'); assert.equal(st.run.kind, 'prac');
    const tp = await srv.ok('POST', '/api/carrera/tap', { sid, token: pub[0], n: 20 }); assert.equal(tp.ok, false); assert.equal(tp.sintap, true, 'en el Grand Prix nadie toca');
    await wait(Math.max(0, st.run.start - st.now) + 30);
    // la caravana sale primero en la práctica
    const d1 = await until(async () => { const x = await srv.ok('GET', `/api/carrera?token=${pub[0]}`); return x.gp && x.gp.des; });
    assert.ok(d1, 'el desafío llega a los celulares'); assert.equal(d1.tipo, 'caravana', 'en la práctica, primero la caravana del conejo'); assert.equal(d1.vale, 3);
    const early = await srv.ok('POST', '/api/carrera/des', { sid, token: pub[0], n: d1.n, pts: 90 });
    if (Date.now() < d1.at) assert.equal(early.motivo, 'antes', 'antes de empezar no se acepta');
    // los pilotos manejan la práctica (con el turbo de prueba desde la mitad)
    let lastDrive = null;
    const driveAll = async (th, lat) => { for (const t of pil) lastDrive = await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th, br: 0, hit: 0, lat }); };
    await until(async () => Date.now() >= d1.at, 4000, 30);
    for (const t of pub.slice(0, 6)) { const r = await srv.ok('POST', '/api/carrera/des', { sid, token: t, n: d1.n, pts: 100, raw: 25 }); assert.equal(r.ok, true, JSON.stringify(r)); }
    const dup = await srv.ok('POST', '/api/carrera/des', { sid, token: pub[0], n: d1.n, pts: 10 }); assert.equal(dup.ya, 1, 'uno solo por persona'); assert.equal(dup.pts, 100);
    const pil0 = await srv.ok('POST', '/api/carrera/des', { sid, token: pil[0], n: d1.n, pts: 100 }); assert.equal(pil0.motivo, 'piloto', 'los pilotos manejan, no juegan');
    const runStart = st.run.start;
    while (Date.now() < runStart + 4100) { await driveAll(1, 0); await wait(80); } // la mitad de la práctica (8 s en la prueba)
    const pr = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 40, hold: 200 });
    assert.equal(pr.ok, true, `el turbo de prueba desde la mitad de la práctica: ${JSON.stringify(pr)}`); assert.equal(pr.prueba, 1);
    const pr2 = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 40, hold: 200 }); assert.equal(pr2.ok, false, 'uno solo de prueba');
    st = await until(async () => { await driveAll(1, 0); const x = await srv.admin.get('/api/carrera/host'); return x.phase === 'bets' ? x : null; }, 6000, 100);
    assert.ok(st, 'la práctica termina sola'); assert.equal(st.gp.next, 'clas', 'lo que sigue: la clasificación');
    const bat = st.gp.bat; assert.ok(Object.values(bat).some((v) => v > 0), 'la caravana cargó baterías');
    assert.ok(Object.values(bat).every((v) => v <= 100));
    assert.ok(st.gp.prac && Object.values(st.gp.prac.best).some((v) => v > 0), 'las vueltas de la práctica quedan con su tiempo');
    // la vuelta lanzada: los 5 a la vez, fantasmas (sin choques ni aspirado); uno corta la curva → +1 s
    st = await host('clasif', { forzar: 1 }); assert.equal(st.gp.fase, 'clas'); assert.equal(st.run.kind, 'clas');
    await wait(Math.max(0, st.run.start - st.now) + 30);
    const cutter = pil[3];
    const g = await until(async () => {
      for (const t of pil) lastDrive = await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0, lat: t === cutter ? -1.25 : 0 });
      const x = await srv.admin.get('/api/carrera/host'); return x.phase === 'bets' ? x : null;
    }, 12000, 90);
    assert.ok(g, 'la vuelta lanzada termina sola cuando todos la completaron');
    assert.equal(g.gp.fase, 'parrilla'); assert.equal(g.gp.next, 'carrera');
    assert.equal(g.gp.clas.order.length, 5);
    const ts = g.gp.clas.t; assert.ok(Object.values(ts).every((v) => v > 0), 'cada uno con su tiempo');
    assert.ok(g.gp.clas.cuts[hOf[cutter]] >= 1, 'cortó la curva: +1 s');
    assert.notEqual(g.gp.clas.order[0], hOf[cutter], 'el que cortó no queda en la pole');
    assert.equal(g.gp.pole.horse, g.gp.clas.order[0]);
    const grid = g.horses.filter((h) => !h.out && h.grid).sort((a, b) => a.grid.pos - b.grid.pos).map((h) => h.horse);
    assert.deepEqual(grid, g.gp.clas.order, 'la parrilla en el orden de la clasificación');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'practica', forzar: 1 })).status, 200, 'se puede repetir la práctica antes de la 1.ª carrera');
    await host('practicastop');
  } finally { await srv.stop(); }
});

test('Turbo: solo con batería llena, uno por vuelta, el gesto lo revisa el servidor y nunca se activa solo', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, hOf, pub } = await setup(srv, { metaToques: 450, vueltas: 3 });
    await host('open');
    let st = await host('go', { forzar: 1 }); assert.equal(st.run.kind, 'race');
    await wait(Math.max(0, st.run.start - st.now) + 30);
    const drive = (t) => srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0, lat: 0 });
    for (let i = 0; i < 6; i++) { for (const t of pil) await drive(t); await wait(100); }
    const t0 = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 30, hold: 200 });
    assert.equal(t0.ok, false); assert.equal(t0.motivo, 'bateria', 'sin la batería llena no hay turbo');
    // el público llena la batería del equipo de pil[0] con los desafíos (25 % cada uno a 100 puntos)
    const h0 = hOf[pil[0]]; const me = await srv.ok('GET', `/api/carrera?token=${pub[0]}`);
    const team = Object.entries((await srv.admin.get('/api/carrera/host')).run.sup || {}).filter(([, h]) => h === h0).map(([t]) => t);
    assert.ok(me && team.length >= 1, 'el equipo tiene público');
    let full = 0; let seen = 0; let lastN = 0;
    for (let k = 0; k < 400 && !full; k++) {
      for (const t of pil) await drive(t);
      const x = await srv.ok('GET', `/api/carrera?token=${pub[0]}`);
      if (x.gp && x.gp.des && x.gp.des.n !== lastN && Date.now() >= x.gp.des.at) { lastN = x.gp.des.n; seen += 1; for (const t of team) await srv.ok('POST', '/api/carrera/des', { sid, token: t, n: x.gp.des.n, pts: 100 }); }
      if (x.gp && x.gp.bat[h0] >= 100) full = 1;
      if (x.phase !== 'race') break;
      await wait(80);
    }
    assert.ok(full, `la batería se llenó con ${seen} desafíos`);
    // nunca solo: con la batería llena, si el piloto no hace el gesto, no hay turbo
    for (let i = 0; i < 5; i++) { for (const t of pil) await drive(t); await wait(100); }
    st = await srv.ok('GET', '/api/carrera');
    const row = st.gp.tab.find((x) => x.h === h0); assert.equal(row.tur.n, 0, 'el turbo nunca se activa solo'); assert.equal(st.gp.bat[h0], 100);
    const bad = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 500, hold: 200 }); assert.equal(bad.motivo, 'gesto', 'los dos pulgares a la vez');
    const ok = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 30, hold: 200 });
    assert.equal(ok.ok, true, `turbo: ${JSON.stringify(ok)}`); assert.ok(['', 'perfecto', 'perdido'].includes(ok.k));
    st = await srv.ok('GET', '/api/carrera'); assert.equal(st.gp.bat[h0], 0, 'gasta la batería');
    const r = st.gp.tab.find((x) => x.h === h0); assert.equal(r.tur.n, 1);
    if (ok.k !== 'perdido') { const d = await drive(pil[0]); assert.ok(d.m >= 1.1 - 1e-9, `+10 % mientras dura (${d.m})`); }
    assert.ok(st.gp.tev.some((e) => e.h === h0), 'el aviso para el público («¡Tu piloto usó el turbo que cargaste!»)');
    const again = await srv.ok('POST', '/api/carrera/turbo', { sid, token: pil[0], dt: 30, hold: 200 }); assert.equal(again.ok, false);
  } finally { await srv.stop(); }
});

test('Desafíos: ventana hasta at + ventana, puntajes de 0 a 100, mitad mejor de los activos, 25 % por desafío y de la práctica pasa hasta 50 %', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, pub } = await setup(srv, { metaToques: 30, vueltas: 3 });
    await host('open');
    let st = await host('practica', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 30);
    const sup = st.run.sup; const byTeam = {}; for (const [t, h] of Object.entries(sup)) (byTeam[h] || (byTeam[h] = [])).push(t);
    const [hA, ta] = Object.entries(byTeam).sort((a, b) => b[1].length - a[1].length)[0];
    assert.ok(ta.length >= 2, 'un equipo con al menos 2 personas');
    const d = await until(async () => { for (const t of pil) await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 0.6, br: 0, hit: 0, lat: 0 }); const x = await srv.ok('GET', `/api/carrera?token=${ta[0]}`); return x.gp && x.gp.des && Date.now() >= x.gp.des.at ? x.gp.des : null; }, 6000, 60);
    assert.ok(d);
    // uno a 100 y otro a 40 (y el resto nada): con activos de este desafío, la mitad mejor
    const r1 = await srv.ok('POST', '/api/carrera/des', { sid, token: ta[0], n: d.n, pts: 160 }); assert.equal(r1.pts, 100, 'se corta en 100');
    await srv.ok('POST', '/api/carrera/des', { sid, token: ta[1], n: d.n, pts: 40 });
    const bad = await srv.ok('POST', '/api/carrera/des', { sid, token: ta[0], n: d.n + 5, pts: 50 }); assert.equal(bad.ok, false, 'otro número de desafío: no');
    const st2 = await until(async () => { for (const t of pil) await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 0.6, br: 0, hit: 0, lat: 0 }); const x = await srv.ok('GET', `/api/carrera?token=${ta[0]}`); return x.gp && x.gp.desR && x.gp.desR.n === d.n ? x : null; }, 8000, 80);
    assert.ok(st2, 'el desafío se cierra y muestra el resultado');
    const val = st2.gp.desR.val[hA]; const pts = ta.length > 2 ? [100, 40, ...ta.slice(2).map(() => null)].filter((x) => x != null) : [100, 40];
    assert.equal(val, GX.mitadMejor(pts), 'el valor del equipo: la mitad mejor de los que jugaron');
    assert.equal(st2.gp.bat[hA], Math.round(GX.cargaDe(val, d.vale)), `suma valor × 25 % ${d.vale > 1 ? '× 3 (caravana)' : ''}`);
    const late = await srv.ok('POST', '/api/carrera/des', { sid, token: ta[2] || pub[0], n: d.n, pts: 100 }); assert.equal(late.ok, false, 'después de cerrar no cuenta');
    assert.equal(st2.me.dp, 100 * d.vale, 'su puntaje personal: la suma de sus mejores (la caravana vale como 3)');
    // al largar la carrera, lo de la práctica pasa hasta 50 %
    if ((await srv.admin.get('/api/carrera/host')).phase === 'race') await host('practicastop');
    const s0 = await srv.admin.get('/api/carrera/host'); const before = s0.gp.bat;
    st = await host('go', { forzar: 1 });
    for (const [h, v] of Object.entries(before)) assert.equal(st.gp.bat[h], Math.min(50, v), 'de la práctica pasa hasta 50 %');
  } finally { await srv.stop(); }
});

test('Muro y contactos en el servidor; la tabla única gp.tab (lugar, vuelta X de 3, diferencias) es la misma en todas partes', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil } = await setup(srv, { metaToques: 60, vueltas: 3, largadaToques: 0 });
    await host('open'); let st = await host('go', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 30);
    const drive = (t, o = {}) => srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0, lat: 0, ...o });
    const lats = [-0.8, -0.4, 0, 0.4, 0.8];
    for (let i = 0; i < 12; i++) { for (const [k, t] of pil.entries()) await drive(t, { lat: lats[k] }); await wait(100); }
    // el muro: pierde lo que dice el celular (12 a 35 %); con más de 25 %, 0,3 s sin acelerador
    const a = await drive(pil[0], { lat: lats[0] }); const w = await drive(pil[0], { lat: lats[0], hit: 1, hl: 0.3 });
    assert.ok(w.v < a.v * 0.75, `perdió 30 % (${a.v} → ${w.v})`); assert.equal(w.nt, 1, 'más de 25 %: corta el acelerador');
    const b = await drive(pil[1], { lat: lats[1], hit: 1, hl: 0.14 }); assert.equal(b.nt, 0, 'un roce suave no corta el acelerador');
    // de lado: dos autos a la par y en el mismo carril se separan
    const g = await srv.ok('GET', '/api/carrera');
    assert.ok(g.gp && Array.isArray(g.gp.tab) && g.gp.tab.length === 5, 'la tabla única');
    const t = g.gp.tab; assert.deepEqual(t.map((x) => x.pos), [1, 2, 3, 4, 5]);
    assert.deepEqual(t.map((x) => x.h), g.horses.filter((h) => !h.out).sort((x, y) => x.pos - y.pos).map((h) => h.horse), 'el mismo orden que el lugar de cada auto');
    assert.ok(t.every((x) => x.laps === 3 && x.lap >= 1 && x.lap <= 3), '«Vuelta X de 3»');
    const h = await srv.admin.get('/api/carrera/host'); assert.deepEqual(h.gp.tab.map((x) => x.h), t.map((x) => x.h), 'el panel ve la misma tabla');
    // contacto de lado: el de atrás se pone al lado en el mismo carril
    const x0 = await drive(pil[2], { lat: 0.4 }); const x1 = await drive(pil[3], { lat: 0.4 });
    assert.ok(typeof x0.lp === 'number' && typeof x1.lp === 'number', 'el servidor le dice al celular el empujón de lado');
  } finally { await srv.stop(); }
});

test('Sin textos de tocar repetido en el Grand Prix; el panel y /cc tienen los pasos nuevos con la clase paso', () => {
  const gpTxt = ui.slice(ui.indexOf('// GP SIN TAP'), ui.indexOf('// FIN GP SIN TAP'));
  assert.ok(gpTxt.length > 100, 'el bloque del sin tap en el cliente');
  for (const re of [/¡TOCA!/, /toca rápido/i, /Toca para cargar/i, /tocá/i]) assert.ok(!re.test(gpTxt), `sin «${re}»`);
  for (const a of ['practica', 'clasif', 'despausa']) { assert.match(ui, new RegExp(`data-cr="${a}"`)); assert.match(cc, new RegExp(`'${a}'`)); }
  assert.match(ui, /data-cr="practica">🏎️ Práctica · 1 minuto/); assert.match(ui, /class="primary big paso" data-cr="practicastop"/);
  assert.match(cc, /Práctica/); assert.match(cc, /Clasificación/);
});

test('Momentos de luces de Kennedy (Code 4, 85d84df): gp_semaforo 5 s antes → gp_largada → gp_ultima_vuelta → gp_meta → gp_podio → premio_entrega, una vez por carrera', async () => {
  const srv = await startServer({ env: { ...ENV.env, CARRERA_SEMAFORO_MS: '5000' } });
  try {
    const { sid, host, pil } = await setup(srv, { metaToques: 30, vueltas: 3, largadaToques: 0 });
    // el espía: la lista de momentos que guarda momentos.js con cada emit (la misma que lee el Dell de las luces)
    const m0 = (await srv.ok('GET', '/api/momentos')).seq;
    const gpMoms = async (desde) => (await srv.ok('GET', `/api/momentos?desde=${desde}`)).momentos.filter((m) => m.name.startsWith('gp_') || m.name === 'premio_entrega');
    const gpNames = async (desde) => (await gpMoms(desde)).map((m) => m.name);
    const carrera = async () => {
      await host('open'); const st = await host('go', { forzar: 1 });
      await until(async () => { for (const t of pil) await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0, lat: 0 }); const x = await srv.admin.get('/api/carrera/host'); return x.phase !== 'race' ? x : null; }, 15000, 80);
      await host('fuegos'); await host('fuegos'); // el champán dos veces: el momento del premio sale una sola vez
      return st;
    };
    await carrera();
    const want = ['gp_semaforo', 'gp_largada', 'gp_ultima_vuelta', 'gp_meta', 'gp_podio', 'premio_entrega'];
    assert.deepEqual(await gpNames(m0), want, 'en orden y cada uno una sola vez');
    const ms = await gpMoms(m0); const dt = ms[1].at - ms[0].at;
    assert.ok(dt >= 4900 && dt <= 5600, `el semáforo, unos 5 s antes de la largada (${dt} ms)`);
    const m1 = (await srv.ok('GET', '/api/momentos')).seq;
    await carrera();
    assert.deepEqual(await gpNames(m1), want, 'en la carrera siguiente, otra vez una vez cada uno');
  } finally { await srv.stop(); }
});

test('Medidas: 4 carriles y el auto del ancho del carril en una sola constante (0,9 × carril) y GP_M se reemplaza por lo que diga public/gp-plano.json', () => {
  const F = require('../../gp-fisica.js');
  assert.equal(F.GP_AUTO.margen, 0.9); assert.deepEqual(F.gpAutoDe(8.675), { ancho: 7.81, largo: 13.64 }); assert.equal(F.GP_M.autoAncho, 7.808, 'con public/gp-plano.json (plano v5), el ancho del plano');
  const m = F.gpMDe({ pista: { ancho: 30, carriles: 4, vuelta: 900 }, auto: { largo: 2.13, ancho: 1.22 }, ovalo: { metrosPorPixel: 0.25 } });
  assert.deepEqual([m.pista, m.carril, m.vuelta, m.autoAncho, m.auto, m.unidad, m.toquesVuelta], [30, 7.5, 900, 6.75, 11.78, 0.25, 250], 'un auto de 1,22 m (plano v4) no calza con el carril: se usa 0,9 × carril');
  const m5 = F.gpMDe({ pista: { ancho: 34.7, carriles: 4 }, auto: { largo: 13, ancho: 7.6 } });
  assert.deepEqual([m5.autoAncho, m5.auto], [7.6, 13], 'el plano v5 manda el ancho y el largo del auto');
  assert.deepEqual(F.gpMDe(null), F.GP_M_BASE, 'sin plano, las medidas por defecto');
});

test('GC y tele en la práctica y la vuelta lanzada: la fase y los tiempos de gp.tab, «en vuelta» chico; «Tu equipo: Verde»; sin el tap de la clasificación en el celular', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /if \(gp && st\.gp && st\.gp\.fase && st\.gp\.fase !== 'carrera'\) return gpFaseTxt\(st\);/);
  assert.match(ui, /const carLap = \(st, h\) => \{ if \(st\.gp && st\.gp\.fase && st\.gp\.fase !== 'carrera'\) return gpCardT\(st, h\);/);
  // ronda 3 (Code 0, 22 dic): en la tabla de la tele, la vuelta en curso es el reloj con décimas en gris y chico; el número
  // grande solo con tiempo hecho («—» sin tiempo); las barritas son la batería del público, con rótulo, y no salen en la
  // vuelta lanzada ni en la parrilla; en las tarjetas del GC, el reloj con décimas (nunca «0:00,899») y el lugar solo con tiempo
  assert.match(ui, /const env = \(t\) => `<small class="gpt-env">\$\{t \? gpMs1\(t\) : '—'\}<\/small>`;/);
  assert.match(ui, /const gpTabNum = \(st, h, i\) => \{[^\n]*return ok \? String\(i \+ 1\) : '—';/);
  assert.match(ui, /const gpNoBat = \(st\) => \{ const f = gpF\(st\)\.fase; return !!st\.gp && \(f === 'clas' \|\| f === 'parrilla'\); \};/);
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(css, /\.gpt-r:first-child \.gpt-b::before \{ content: 'BATERÍA DEL PÚBLICO';/); assert.match(css, /\.gpt\.nobat \.gpt-b \{ visibility: hidden; \}/);
  assert.match(ui, /if \(g\.fase === 'clas'\) return r\.st === 'listo' \? gpMs\(r\.cur\) : r\.cur \? gpMs1\(r\.cur\) : '—';/);
  assert.match(ui, /if \(f === 'clas' \? x\.st === 'listo' : f === 'practica' \? x\.best > 0 : true\) r\[x\.h\] = x\.pos;/, 'el lugar del GC: de los tiempos hechos');
  const ctx = {}; new Function('ctx', `${/const gpMs1 = .*?\}; /.exec(ui)[0]} ctx.f = gpMs1;`)(ctx);
  assert.equal(ctx.f(899), '0:00.8'); assert.equal(ctx.f(8345), '0:08.3'); assert.equal(ctx.f(73456), '1:13.4');
  assert.match(ui, /t: \/\^🏁\/\.test\(lapTxt\(st\)\) \? '¡Meta!' : gpFaseTxt\(st\)/, 'la tele: «¡Meta!» y la bandera a cuadros al cruzar el 1.º, como el GC');
  assert.match(ui, /<span>Tu equipo:<\/span> <span class="gp-tc"/);
  assert.doesNotMatch(ui, /¡Toca, toca, toca!|cqTaps|CLAS_YA|pst\.clas/);
});

// Cote quitó el tap (22 dic, por Code 0): en el modo gp ninguna pantalla dice que hay que tocar el celular para cargar la
// batería o el turbo (la franja del estadio decía «⚡ Toca tu celular y llena la batería = Turbo»). La batería la cargan los
// desafíos; el modo «tap» (El Gran Premio de prueba) sigue con sus textos.
test('Sin tap en el modo gp: ningún texto de tocar para cargar la batería o el turbo (tele, GC, celular, panel, /cc, presentación, instrucciones)', () => {
  const dir = path.join(__dirname, '../../public');
  const prohibido = /toca tu celular y llena|llena la bater[ií]a\s*(<em>)?\s*=\s*turbo|cargas su bater[ií]a|haciendo tap en su celular|tocando tu celular|toques? (del p[uú]blico )?(cargan?|llenan?) la bater/i;
  for (const f of fs.readdirSync(dir).filter((x) => /\.(js|html)$/.test(x))) {
    const m = prohibido.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.equal(m, null, `${f}: «${m && m[0]}»`);
  }
  for (const f of ['../../server.js', '../../carrera.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), prohibido, f);
  // la presentación del juego y lo que el animador lee en el Grand Prix: sin tocar ni tap
  const intro = /key: 'carrera'[^\n]*/.exec(fs.readFileSync(path.join(dir, 'gameintro.js'), 'utf8'))[0];
  assert.doesNotMatch(intro, /\btap\b|toca|toques/i, 'gameintro: El Gran Premio');
  const ui = fs.readFileSync(path.join(dir, 'carrera-ui.js'), 'utf8');
  for (const k of ['GP_PILOTO', 'GP_LARGA', 'GP_PUB']) { const v = new RegExp(`const ${k} = ([^\\n]*)`).exec(ui)[1]; assert.doesNotMatch(v.replace(/\/\/.*$/, ''), /\btap\b|toca|toques/i, k); }
  assert.match(ui, /const publico = \(\) => \(lastModo === 'gp' \? \[PUBLICO\[0\], GP_PUB\[0\], GP_PUB\[1\]\] : PUBLICO\);/, 'el público en el gp: sin «haz tap» (PUBLICO[1])');
  assert.match(ui, /const gpTabStrip = \(st\) => gpDesStrip\(st\) \|\| esc\(sayOf\(st\)\) \|\| '<b>🎮<\/b> Desafíos en tu celular: cargan la batería/, 'la franja de la tele y el estadio');
});

// Cote, 22 dic: «que no salgan los nombres de los participantes en los autos». En la tele y el GC el auto se reconoce por su
// color y su número; los nombres quedan solo en la tabla y las tarjetas (también resolvía «CAMILA» flotando y «JOSEFA» detrás de una tarjeta)
test('Sin nombres sobre los autos en el Grand Prix (tele y GC, todas las etapas); la vuelta lanzada larga con los 5 separados', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const paintTags = \(drawn, leadH, racing\) => \{\n\s*if \(!racing \|\| g\.gp\) return;/);
  // la vuelta lanzada: cada uno en su carril y uno detrás de otro (Code 0, 22 dic: «los 5 autos van encimados»)
  const L = 250; const a = [0, 1, 2, 3, 4].map((i) => GX.clasSalida(L, i, i));
  assert.equal(GX.clasSep(L), 12.5);
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(a[i - 1].adv - a[i].adv - 12.5) < 0.01, 'separados 12,5 toques');
  assert.deepEqual(a.map((x) => x.lat), [-0.75, -0.25, 0.25, 0.75, -0.75]);
  assert.ok(GX.clasSep(60) <= 3, 'en una vuelta corta (pruebas), la separación se achica');
});

// Code 0, 22 dic: «la tele y el GC no cuadran en la misma escena». Con el mismo estado, la tabla de la tele y las tarjetas del
// GC tienen que dar el mismo orden y los mismos tiempos (las funciones reales de carrera-ui.js, con un gp.tab fijo)
test('Con el mismo estado, la tele y el GC dan el mismo orden y los mismos tiempos (práctica y vuelta lanzada)', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const src = (name) => {
    const i = ui.indexOf(`\n  const ${name} = `); assert.ok(i >= 0, name);
    const eol = ui.indexOf('\n', i + 1); const first = ui.slice(i + 1, eol);
    if (!/\{\s*$/.test(first.replace(/\/\/.*$/, ''))) return first;
    const end = ui.indexOf('\n  };', eol); return ui.slice(i + 1, end + 5);
  };
  const names = ['gpF', 'gpRowOf', 'gpMs', 'gpMs1', 'gpSeg', 'gpGapTxt', 'byPos', 'ranks', 'cqN', 'gridYa', 'gpTabOrder', 'gpTabNum', 'gpTabCell', 'gpCardT', 'gpPrev', 'carLap'];
  const body = `const nf = String; const esc = String; const lastModo = 'gp';\n${names.map(src).join('\n')}\nreturn { ranks, gpTabOrder, gpTabNum, gpTabCell, carLap };`;
  const U = new Function(body)();
  const horses = ['Equipo Rojo', 'Equipo Celeste', 'Equipo Verde', 'Equipo Amarillo', 'Equipo Morado'].map((hname, horse) => ({ horse, hname, out: false, d: 0 }));
  const casos = [
    { fase: 'clas', tab: [{ h: 1, pos: 1, st: 'listo', cur: 14100, gap: null }, { h: 0, pos: 2, st: 'listo', cur: 14115, gap: 15 }, { h: 2, pos: 3, st: 'pista', cur: 13200 }, { h: 3, pos: 4, st: 'pista', cur: 899 }, { h: 4, pos: 5, st: 'lanza', cur: 0 }] },
    { fase: 'practica', tab: [{ h: 3, pos: 1, best: 13650, cur: 4100, gap: null }, { h: 4, pos: 2, best: 13990, cur: 2000, gap: 340 }, { h: 0, pos: 3, best: 0, cur: 9100 }, { h: 1, pos: 4, best: 0, cur: 8800 }, { h: 2, pos: 5, best: 0, cur: 700 }] },
  ];
  const ms = (t) => { const m = /^(\d+):(\d+)\.(\d+)$/.exec(t); return m ? (Number(m[1]) * 60 + Number(m[2])) * 1000 + Number(m[3].padEnd(3, '0')) : null; };
  for (const c of casos) {
    const st = { phase: 'race', horses, gp: { fase: c.fase, tab: c.tab } };
    const ord = U.gpTabOrder(st); const rk = U.ranks(st);
    assert.deepEqual(ord.map((h) => h.horse), c.tab.map((x) => x.h), `${c.fase}: la tele en el orden de gp.tab`);
    let lead = null;
    ord.forEach((h, i) => {
      const num = U.gpTabNum(st, h, i); const cell = U.gpTabCell(st, h, i); const card = U.carLap(st, h);
      if (num === '—') { assert.equal(rk[h.horse], undefined, `${c.fase} ${h.hname}: sin tiempo, sin lugar en el GC`); assert.match(cell, /gpt-env/); assert.doesNotMatch(card, /\.\d{3}$/, 'la vuelta en curso, con décimas'); return; }
      assert.equal(String(rk[h.horse]), num, `${c.fase} ${h.hname}: el mismo lugar en la tele (${num}) y el GC (${rk[h.horse]})`);
      if (i === 0) { lead = ms(card); assert.equal(cell, card, `${c.fase}: el tiempo del 1.º, igual en la tele y el GC`); } else assert.equal(cell, `+${((ms(card) - lead) / 1000).toFixed(3)}`, `${c.fase} ${h.hname}: la diferencia de la tele es la resta de los tiempos del GC`);
    });
  }
});

test('GC del Grand Prix: los 5 nombres de equipo del mismo tamaño; tiempo y lugar en su propia línea en todas las tarjetas (Code 0, 22 dic)', () => {
  const fs = require('fs'); const path = require('path');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(ui, /cr-rc\$\{lastModo === 'gp' \? ' gp' : ''\}/);
  assert.match(ui, /if \(gp\) \{ let m = Infinity;/);
  assert.match(css, /\.cr-rc\.gp \.cr-rc-top \{ flex-wrap: wrap;/);
  assert.match(css, /\.cr-rc\.gp \.cr-rc-top b \{ flex: 1 0 100%; \}/);
});

// Code 0, 22 dic: los tiempos van con PUNTO en todo el Grand Prix («1:23.456», «+0.012», «0:13.6»), como los escribió Cote
test('Grand Prix: ningún tiempo con coma decimal en la tele, el GC, el celular ni el panel', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const src = (name) => {
    const i = ui.indexOf(`\n  const ${name} = `); assert.ok(i >= 0, name);
    const eol = ui.indexOf('\n', i + 1); const first = ui.slice(i + 1, eol);
    if (!/\{\s*$/.test(first.replace(/\/\/.*$/, ''))) return first;
    const end = ui.indexOf('\n  };', eol); return ui.slice(i + 1, end + 5);
  };
  const names = ['gpF', 'gpRowOf', 'gpMs', 'gpMs1', 'gpSeg', 'gpGapTxt', 'byPos', 'ranks', 'cqN', 'gridYa', 'gpTabOrder', 'gpTabNum', 'gpTabCell', 'gpCardT', 'gpPrev', 'carLap'];
  const U = new Function(`const nf = String; const esc = String; const lastModo = 'gp';\n${names.map(src).join('\n')}\nreturn { gpMs, gpMs1, gpSeg, gpGapTxt, gpTabOrder, gpTabCell, carLap };`)();
  assert.equal(U.gpMs(83456), '1:23.456'); assert.equal(U.gpMs1(13650), '0:13.6'); assert.equal(`+${U.gpSeg(12, 3)}`, '+0.012'); assert.equal(U.gpGapTxt({ gap: 323 }), '+0.323');
  const horses = ['Equipo Rojo', 'Equipo Celeste', 'Equipo Verde'].map((hname, horse) => ({ horse, hname, out: false, d: 0 }));
  const tabs = {
    practica: [{ h: 0, pos: 1, best: 13650, cur: 4100 }, { h: 1, pos: 2, best: 13990, cur: 2000, gap: 340 }, { h: 2, pos: 3, best: 0, cur: 9100 }],
    clas: [{ h: 1, pos: 1, st: 'listo', cur: 14100 }, { h: 0, pos: 2, st: 'listo', cur: 14115, gap: 15 }, { h: 2, pos: 3, st: 'pista', cur: 13200 }],
    carrera: [{ h: 2, pos: 1, lap: 2, d: 300 }, { h: 0, pos: 2, lap: 2, d: 290, gap: 1237, int: 1237 }, { h: 1, pos: 3, lap: 2, d: 280, gap: 1531, int: 294 }],
  };
  for (const fase of Object.keys(tabs)) {
    const st = { phase: 'race', horses, gp: { fase, tab: tabs[fase] } };
    U.gpTabOrder(st).forEach((h, i) => { for (const t of [U.gpTabCell(st, h, i), U.carLap(st, h)]) assert.doesNotMatch(String(t), /\d,\d/, `${fase} ${h.hname}: «${t}» con coma`); });
  }
  /* en el código del Grand Prix (tele, GC, celular y «📣 Para anunciar»), ningún tiempo se pasa a coma */
  ui.split('\n').forEach((l, n) => { if (/\bgp|GP|Grand Prix/.test(l)) assert.doesNotMatch(l, /replace\('\.', ','\)/, `carrera-ui.js:${n + 1} pasa un tiempo del Grand Prix a coma`); });
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  cc.split('\n').forEach((l, n) => { if (/st\.gp\b|Grand Prix/.test(l)) assert.doesNotMatch(l, /replace\('\.', ','\)/, `cc.html:${n + 1} pasa un tiempo del Grand Prix a coma`); });
  for (const f of ['carrera.js', 'gp-sintap.js']) {
    const s = fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
    s.split('\n').forEach((l, n) => { if (/\bgp|GP|modo === 'gp'/.test(l)) assert.doesNotMatch(l, /replace\('\.', ','\)/, `${f}:${n + 1} pasa un tiempo del Grand Prix a coma`); });
  }
});

test('Grand Prix: pista de asfalto (Cote, 22 dic) con el mosaico armado una sola vez y nada en cada cuadro', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const asfaltoTile = \(\) => \{\n\s*if \(asfTile\) return asfTile;/, 'el mosaico se arma una vez');
  assert.match(ui, /if \(g\.gp\) drawGpAsfalto\(ctx, g\);/);
  const dt = ui.slice(ui.indexOf('  const drawTrack = '), ui.indexOf('\n  };', ui.indexOf('  const drawTrack = ')));
  assert.ok(dt.includes('drawGpAsfalto'), 'el asfalto va en drawTrack (el fondo, que se pinta al cambiar de tamaño)');
  const calls = ui.split('drawTrack(bctx').length - 1; assert.equal(calls, 3, 'drawTrack solo al cambiar de tamaño, de fuentes o de pista');
});

// Code 0, 22 dic: la columna de la tele en la carrera es la diferencia con el líder (como la tabla de iRacing): crece
// siempre del 2.º al último, aunque cada auto vaya en otro lazo y a otra velocidad
test('Carrera: la diferencia con el líder de gp.tab crece siempre del 2.º al último', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil } = await setup(srv, { metaToques: 60, vueltas: 3, largadaToques: 0 });
    await host('open'); const st = await host('go', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 30);
    const ths = [1, 0.7, 0.95, 0.6, 0.85]; const lats = [-0.75, -0.25, 0.25, 0.75, -0.25];
    let vistos = 0;
    for (let k = 0; k < 40; k++) {
      for (const [i, t] of pil.entries()) await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: k % 7 === i ? 0.3 : ths[i], br: 0, hit: 0, lat: lats[i] });
      await wait(80);
      const g = await srv.ok('GET', '/api/carrera'); const t = (g.gp && g.gp.tab) || [];
      const gaps = t.slice(1).filter((x) => !x.lv && x.gap != null).map((x) => x.gap);
      if (gaps.length > 1) vistos++;
      for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] >= gaps[i - 1], `diferencias con el líder: ${gaps.join(', ')}`);
      for (const x of t.slice(1)) if (x.int != null) assert.ok(x.int >= 0, 'el intervalo nunca negativo');
    }
    assert.ok(vistos > 5, `se midieron diferencias (${vistos})`);
  } finally { await srv.stop(); }
});

test('Grand Prix: nombres de pilotos en 1 línea y parejos; confeti solo en el festejo del ganador; brillo sin rayos (Code 0, 22 dic)', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  const srvJs = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');
  assert.match(ui, /for \(const sel of gp \? \['\.cr-rc-top b', '\.cr-rc\.gp \.cr-rc-name'\]/, 'el nombre del piloto, con la misma regla que el equipo');
  assert.match(css, /\.cr-rc\.gp \.cr-rc-name \{ white-space: nowrap;/);
  assert.doesNotMatch(css.slice(css.indexOf('.cr-rc.gp .cr-rc-name')), /text-overflow: ellipsis/, 'nunca cortado con «…»');
  assert.match(ui, /gpConfeti\(fctx, g, now\)/); assert.match(ui, /\(st\.phase === 'result' \|\| st\.phase === 'done'\)\) gpConfeti/, 'el confeti del estadio, solo en el resultado y el podio');
  const pole = srvJs.slice(srvJs.indexOf('G.pole = { horse'), srvJs.indexOf('changed();', srvJs.indexOf('G.pole = { horse')));
  assert.doesNotMatch(pole.replace(/\/\/.*$/gm, ''), /festejo\(/, 'la pole sin confeti');
  assert.match(ui, /if \(false\) for \(const \[x, y\] of towersOf\(g\)\)/, 'sin los haces de los focos sobre la pista');
});
