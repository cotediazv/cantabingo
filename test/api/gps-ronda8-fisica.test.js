// /gps ronda 8, física (Cote, 22 dic). Punto 3: «En las curvas el auto debería tener un poquito más de agarre. Como tiene
// peralte, uno no debería frenar para las curvas: uno podría seguir si da la curva bien cerrada.»
// La cuenta del celular del piloto (public/gpsim/carrera-ui.js: GP_GRIP, GP_STEER, el empuje de la curva y el patinar) con la
// física del servidor (gps/gp-fisica.js), a 30 cuadros por segundo, una vuelta entera.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/carrera-ui.js'), 'utf8');
const F = require('../../gps/gp-fisica.js');
const num = (re) => Number((ui.match(re) || [])[1]);
const GRIP = num(/const GP_GRIP = ([\d.]+);/); const STEER = num(/const GP_STEER = ([\d.]+);/);
const C = { gpVmax: 16, gpAcel: 6, gpRoce: 1.5, gpFreno: 12 };
// una vuelta lanzada (3 vueltas de 250 toques; parte a fondo en la recta) con un piloto `pol` → lo que pasó en las curvas
const vuelta = (pol, grip) => {
  const M = 750; const V = 3; const per = M / V; const dt = 1 / 30; const LM = F.GP_LAT_MURO;
  const S = { v: 16, d: per * 0.05, lat: 0, hit: 0 }; let vMin = Infinity; let slMax = 0; let frena = 0; let suelta = 0; let latMax = -9;
  const d1 = S.d + per;
  while (S.d < d1) {
    const kk = F.gpCurva((S.d / M) * V); const p = pol(S, kk, grip);
    const push = kk * Math.pow(S.v / (C.gpVmax * grip), 2); const sl = push > STEER * 0.9 ? Math.min(1, (push - STEER * 0.9) / 0.5) : 0;
    const peg = F.gpPegado(S.lat, kk); const st = F.gpStep(S.v, p.th, p.br, 0, dt * 1000, C, peg ? F.GP_MURO_CURVA : 1, peg ? Math.max(1, sl) : sl);
    S.v = st.v; S.d += st.d * F.gpTrazada(S.lat, kk);
    let vlat = (push + p.steer * STEER) * 0.9 * Math.min(1, S.v / C.gpVmax); const tope = (S.v * (1042 / per) * Math.tan(Math.PI / 18)) / F.GP_M_LAT; vlat = Math.max(-tope, Math.min(tope, vlat));
    S.lat += vlat * dt; if (S.lat > LM) { S.lat = LM - 0.01; S.hit++; S.v *= 1 - F.gpMuro(vlat, S.v, C.gpVmax); }
    if (kk > 0.5) { vMin = Math.min(vMin, S.v); slMax = Math.max(slMax, sl); latMax = Math.max(latMax, S.lat); if (p.br > 0) frena++; if (p.th < 1) suelta++; }
  }
  return { vMin, kmh: Math.round(vMin * 15), pct: Math.round((vMin / 16) * 100), slMax, hit: S.hit, frena, suelta, latMax };
};
// a fondo por la línea de dentro: nunca suelta ni frena; dobla contra el empuje de la curva hacia el carril de adentro
const fondoDentro = (S, kk, grip) => { const push = kk * Math.pow(S.v / (16 * grip), 2); return { th: 1, br: 0, steer: Math.max(-1, Math.min(1, (-push - (S.lat - F.gpCarrilLat(0)) * 3) / STEER)) }; };
// a fondo y muy abierto: va pegado afuera (sin doblar hacia adentro, solo lo justo para no irse)
const fondoAfuera = (S, kk, grip) => { const push = kk * Math.pow(S.v / (16 * grip), 2); return { th: 1, br: 0, steer: Math.max(-1, Math.min(1, (-push - (S.lat - (F.GP_LAT_MURO - 0.02)) * 3) / STEER)) }; };

test('/gps ronda 8 (3): más agarre en curva: a fondo por dentro se pasa la curva sin frenar ni tocar el muro; muy abierto sigue costando', (ctx) => {
  assert.equal(GRIP, 0.74, 'GP_GRIP del celular de /gps (0,44 hasta la ronda 7)');
  const hoy = vuelta(fondoDentro, GRIP); const antes = vuelta(fondoDentro, 0.44);
  ctx.diagnostic(`a fondo por dentro: velocidad mínima en curva ${hoy.kmh} km/h (${hoy.pct} %), antes ${antes.kmh} km/h (${antes.pct} %, patinando ${antes.slMax.toFixed(2)})`);
  assert.equal(hoy.frena, 0); assert.equal(hoy.suelta, 0);
  assert.equal(hoy.hit, 0, 'sin tocar el muro'); assert.equal(hoy.slMax, 0, 'sin patinar');
  assert.ok(hoy.pct >= 97, `casi a la máxima en toda la curva (${hoy.pct} %)`);
  assert.ok(hoy.latMax < 0, 'por la mitad de adentro de la pista');
  assert.ok(antes.slMax > 0 && antes.pct < 80, 'antes, a fondo, patinaba y se caía la velocidad');
  // por fuera y muy abierto: pegado al muro (GP_MURO_CURVA) o la trazada más larga: más lento que por dentro
  const fuera = vuelta(fondoAfuera, GRIP); ctx.diagnostic(`a fondo muy abierto: mínima ${fuera.kmh} km/h, ${fuera.hit} toques de muro`);
  assert.ok(fuera.pct < hoy.pct - 20 || fuera.hit > 0, 'por fuera y muy abierto cuesta');
  // con el turbo o el aspirado (más del 100 %), en la curva sí patina un poco
  const push = (v) => Math.pow(v / (16 * GRIP), 2); assert.ok(push(16) <= STEER * 0.9, 'a la máxima no patina'); assert.ok(push(16 * 1.1) > STEER * 0.9, 'con el turbo en la curva, patina');
});

// ---- Punto 2: «A veces uno choca con el otro auto y funciona, pero otras veces pasa como por encima. La idea es que el auto
// siempre sea un estorbo, que uno tenga que pasar por el lado» ----
// La carrera de prueba de /gps con la hora simulada (como gps-ronda7-fisica.test.js)
const carreraSim = (fn) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  const rr0 = Math.random; let sm = 3; Math.random = () => { sm = (sm * 16807) % 2147483647; return sm / 2147483647; };
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' }, d: { name: 'DANI' } };
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp' } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
    const drive = (tok, th, lat, mas) => call('POST /api/carrera/drive', { sid: 'S', token: tok, sen: 1, th, br: 0, lat, paso: 'listo', ...(mas || {}) });
    try { return fn({ s, drive, paso: (ms) => { T += ms; }, ahora: () => T }); } finally { host('new'); }
  } finally { Date.now = realNow; Math.random = rr0; }
};
const L = F.GP_LARGO; const W = F.GP_ANCHO;

test('/gps ronda 8 (2): el choque continuo (gpChoqueBarrido): nunca se atraviesa, ni con un paso largo ni llegando corrido de lado', () => {
  // la causa: con la cuenta de antes (solo el final del paso), llegar por detrás con el carril corrido un 20 % se tomaba como roce de lado
  const viejo = F.gpChoque(10 + 2, 0, 13, 10 + L - 0.6, 0.22, 2); assert.equal(viejo.tipo, 'lado', 'antes: un choque por detrás se resolvía de lado');
  const x = F.gpChoqueBarrido({ d: 10, lat: 0 }, { d: 12, lat: 0, v: 13 }, { d: 10 + L + 1, lat: 0.22 }, { d: 10 + L - 0.6 + 0.2, lat: 0.22, v: 2 });
  assert.equal(x.tipo, 'atras'); assert.equal(x.pega, 'a'); assert.ok((10 + L - 0.4) - (12 + x.da) >= L, 'queda a un largo detrás');
  // un paso de 300 ms a 260 km/h: el de atrás lo «saltaba» entero; ahora queda detrás
  const y = F.gpChoqueBarrido({ d: 0, lat: 0.1 }, { d: 5.2, lat: 0.1, v: 17 }, { d: L + 0.5, lat: 0, v: 0 }, { d: L + 0.5, lat: 0, v: 0 });
  assert.equal(y.tipo, 'atras'); assert.ok((L + 0.5) - (5.2 + y.da) >= L);
  // a la par: si uno dobla «a través» del otro en un paso, vuelve a su lado
  const z = F.gpChoqueBarrido({ d: 0, lat: 0 }, { d: 1, lat: 0.5, v: 12 }, { d: 0.5, lat: 0.3 }, { d: 1.5, lat: 0.3, v: 12 });
  assert.equal(z.tipo, 'lado'); assert.ok((0.3 + z.lb) - (0.5 + z.la) >= W, 'A queda a su lado de antes (por dentro)');
  // sin tocarse: nada
  assert.equal(F.gpChoqueBarrido({ d: 0, lat: 0 }, { d: 2, lat: 0, v: 12 }, { d: 0, lat: 0.5 }, { d: 2, lat: 0.5, v: 12 }), null);
});

test('/gps ronda 8 (2): cientos de choques forzados a 200 km/h: nunca quedan montados y el de atrás nunca termina adelante pasando por encima', () => {
  const lap = 750 / 3; let kRecta = 0; let kCurva = 0;
  for (let d = 0; d < lap; d += 0.5) { if (!kCurva && F.gpCurva(d / lap) === 1 && F.gpCurva((d + 25) / lap) === 1) kCurva = d + 6; if (!kRecta && d > 20 && F.gpCurva(d / lap) === 0 && F.gpCurva((d + 30) / lap) === 0) kRecta = d; }
  assert.ok(kCurva > 0 && kRecta > 0);
  let casos = 0; let choques = 0; let pasoLado = 0; const malos = [];
  for (const dt of [50, 100, 150, 200, 250]) for (const zona of ['recta', 'curva']) for (const dl of [0, 0.07, 0.14, 0.21, 0.27]) for (const modo of ['atras', 'diagonal']) for (const otro of ['celular', 'virtual']) for (const vb of [0, 6]) {
    casos += 1;
    const r = carreraSim(({ s, drive, paso, ahora }) => {
      paso(Math.max(0, s.run.start - ahora() + 10)); for (const t of ['a', 'b', 'c', 'd']) drive(t, 0, 0);
      const run = s.run; const R = (t) => s.riders.find((x) => x.token === t); const com = (t) => (run.adv[R(t).horse] || 0) + (run.dist[t] || 0);
      const base = zona === 'curva' ? kCurva : kRecta; const latB = 0.1 + (zona === 'curva' ? -0.4 : 0); const lat0 = modo === 'diagonal' ? latB - 0.45 : latB - dl;
      run.dist.a = base - (run.adv[R('a').horse] || 0); run.dist.b = base + L + 3 - (run.adv[R('b').horse] || 0);
      for (const t of ['c', 'd']) run.dist[t] = base + 120 + (t === 'd' ? 40 : 0) - (run.adv[R(t).horse] || 0);
      Object.assign(run.gp.a, { v: 200 / 15, lat: lat0 }); Object.assign(run.gp.b, { v: vb, lat: latB });
      run.cpv = {}; for (const t of ['a', 'b', 'c', 'd']) run.cpv[t] = { d: com(t), lat: run.gp[t].lat }; // (dónde quedó cada uno en el «choque anterior»: aquí)
      let antes = null; let roces = 0;
      for (let k = 0; k < 14; k++) {
        paso(dt);
        const la = modo === 'diagonal' ? Math.min(latB + 0.45, lat0 + 0.09 * (k + 1)) : lat0; // en diagonal cruza el carril del otro
        drive('a', 1, la); drive('b', vb ? 0.25 : 0, latB, otro === 'virtual' ? { lb: 1 } : {}); drive('c', 0.4, 0.7); drive('d', 0.4, -0.7);
        const gap = com('b') - com('a'); const dlat = run.gp.b.lat - run.gp.a.lat;
        if (Math.abs(gap) < L - 0.02 && Math.abs(dlat) < W - 0.02) return { mal: 'montados', k, gap, dlat };
        // derecho por detrás, con el carril encimado (aunque sea un poco): nunca queda adelante (antes lo empujaba de lado un metro y pasaba)
        if (modo === 'atras' && gap < 0) return { mal: 'pasó por encima', k, gap, dlat };
        if (antes && antes.gap > 0 && gap < 0 && Math.abs(antes.dlat) < W - 0.02 && Math.abs(dlat) < W - 0.02) return { mal: 'pasó por encima', k, gap, dlat };
        if (antes && antes.gap > 0 && gap < 0) pasoLado += 1;
        roces = (run.roces || []).length; antes = { gap, dlat };
      }
      return { roces };
    });
    if (r.mal) malos.push({ dt, zona, dl, modo, otro, vb, ...r }); else choques += r.roces;
  }
  assert.ok(casos >= 400, `${casos} casos`);
  assert.deepEqual(malos.slice(0, 5), [], `${malos.length} de ${casos} casos atravesaron`);
  assert.ok(choques > 200, `los casos de verdad chocan (${choques} choques)`);
  assert.ok(pasoLado > 0, 'y el que se abre de carril pasa por el lado');
});

test('/gps ronda 8 (2): el celular del piloto tampoco se monta: por detrás queda a un largo y de lado no atraviesa al otro (gpsEstorbo)', () => {
  const i = ui.indexOf('const gpsEstorbo = '); assert.ok(i > 0); const j = ui.indexOf('\n  };\n', i);
  const gpsEstorbo = new Function(`${ui.slice(i, j + 5)}; return gpsEstorbo;`)();
  const md = { largo: L, ancho: W }; let semilla = 5; const rnd = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  let n = 0;
  for (let c = 0; c < 2000; c++) {
    const o = { d: 50, lat: rnd() * 1.2 - 0.6, v: 5 }; let d = 50 - L - rnd() * 3; let lat = o.lat + (rnd() * 2 - 1) * (W * 1.6);
    for (let k = 0; k < 60; k++) { // a 30 cuadros por segundo, a 240 km/h, doblando de un lado a otro
      const lat0 = lat; const g0 = o.d - d; lat += (rnd() * 2 - 1) * 0.06; d += 16 / 30;
      let e = gpsEstorbo(d, lat, lat, [o], md, 250); d = e.d; e = gpsEstorbo(d, lat, lat0, [o], md, 250); lat = e.lat;
      const gap = o.d - d; n += 1;
      assert.ok(!(Math.abs(gap) < L - 1e-6 && Math.abs(o.lat - lat) < W - 1e-6), `montado (caso ${c}, ${gap}, ${o.lat - lat})`);
      assert.ok(!(g0 > 0 && gap <= 0 && Math.abs(o.lat - lat) < W - 1e-6 && Math.abs(o.lat - lat0) < W - 1e-6), 'nunca adelante del otro pasando por encima');
    }
  }
  assert.ok(n >= 100000);
  // y el cuadro del celular la usa: por detrás antes de doblar y de lado después
  assert.match(ui, /const e = gpsEstorbo\(S\.d, S\.lat, S\.lat, oss, md, Lv\); S\.d = e\.d;/);
  assert.match(ui, /const lat0 = S\.lat; S\.lat \+= vlat \* dt; if \(window\.__gps\) S\.lat = gpsEstorbo\(S\.d, S\.lat, lat0, oss, md, Lv\)\.lat;/);
});
