// /gps ronda 7 (pedidos de Cote mientras lo jugaba, 22 dic), solo en las copias de /gps (gps/, public/gpsim/):
//  1) «Los autos no se chocan, uno pasa por encima. Hay que arreglar esa física»: autos chocadores (gpChoque, gpChoques).
//  2) «No es necesario penalizar ni decir que uno tuvo una partida en falso. Simplemente, cuando empieza, se destraba el
//     acelerador nomás»: sin salida en falso.
//  3) «Siento que la pista está un poco angosta»: el asfalto 1,4 veces más ancho, con la misma línea central.
//  4) «La pista que se ve desde el auto no tiene mucha relación con la pista que se ve desde arriba»: el 2D y el 3D, del mismo
//     plano y con la misma cuenta para poner cada auto.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const g3 = lee('public/gpsim/gp3d.js');
const srv = lee('gps/carrera.js');
const F = require('../../gps/gp-fisica.js');
const SIM = require('../../gps/simulador.js');
const PLANO = require('../../public/gpsim/gp-plano.js');

// la carrera de prueba de /gps con la hora simulada (como gps-ronda6.test.js)
const carreraSim = (fn, cfg0) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  const rr0 = Math.random; if (!Math.random.semilla) { let sm = 3; Math.random = () => { sm = (sm * 16807) % 2147483647; return sm / 2147483647; }; } // (siempre la misma carrera)
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' }, d: { name: 'DANI' } };
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp', ...(cfg0 || {}) } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
    const H = (t) => s.riders.find((r) => r.token === t).horse;
    const drive = (tok, th, lat, mas) => call('POST /api/carrera/drive', { sid: 'S', token: tok, sen: 1, th, br: 0, lat, paso: 'listo', ...(mas || {}) });
    const pub = () => call('GET /api/carrera', {});
    try { return fn({ s, db, H, drive, pub, paso: (ms) => { T += ms; }, ahora: () => T }); } finally { host('new'); }
  } finally { Date.now = realNow; Math.random = rr0; }
};
const L = F.GP_LARGO; const A = F.GP_ANCHO;
// dos autos «se montan» si se tocan de largo y de lado (con la vuelta: el doblado también)
const montados = (hs, lap) => { const out = []; for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { const x = hs[i]; const y = hs[j]; let g = y.d - x.d; g -= Math.round(g / lap) * lap; if (Math.abs(g) < L - 0.15 && Math.abs((y.lat || 0) - (x.lat || 0)) < A - 0.02) out.push([x.horse, y.horse, g, (y.lat || 0) - (x.lat || 0)]); } return out; };

test('/gps ronda 7 (1): el choque de dos autos: por detrás el de atrás pierde y el de adelante recibe el empujón; de lado se separan', () => {
  // por detrás: A a 1 toque de B, en el mismo carril, A más rápido
  const x = F.gpChoque(10, 0.25, 15, 11, 0.25, 9);
  assert.equal(x.tipo, 'atras'); assert.equal(x.pega, 'a');
  assert.ok(Math.abs((11 + x.db) - (10 + x.da)) >= L - 1e-9, 'quedan a un largo de auto (no se montan)');
  assert.ok(x.va < 15 && x.vb > 9, `el que pega pierde y el de adelante recibe el empujón (${x.va.toFixed(2)}, ${x.vb.toFixed(2)})`);
  assert.ok(x.va < x.vb, 'rebotan: el de atrás queda más lento que el de adelante');
  assert.ok(Math.abs(x.va + x.vb - 24) < 1e-9, 'la suma de velocidades se conserva (autos iguales)');
  // al revés (B detrás de A), lo mismo
  const y = F.gpChoque(11, 0.25, 9, 10, 0.25, 15); assert.equal(y.pega, 'b'); assert.ok(y.vb < 15 && y.va > 9);
  // de lado: a la par, montados de lado
  const z = F.gpChoque(20, 0.0, 12, 20.4, 0.1, 12);
  assert.equal(z.tipo, 'lado');
  assert.ok(Math.abs((0.1 + z.lb) - (0.0 + z.la)) >= A, 'se separan de carril hasta dejar de tocarse');
  assert.ok(z.la < 0 && z.lb > 0, 'cada uno hacia su lado');
  assert.ok(z.va < 12 && z.vb < 12, 'los dos pierden un poco');
  // contra el muro de afuera: el de afuera no lo pasa; se corre el otro
  const w = F.gpChoque(20, F.GP_LAT_MURO - 0.1, 12, 20, F.GP_LAT_MURO, 12);
  assert.ok(F.GP_LAT_MURO + w.lb <= F.GP_LAT_MURO + 1e-9, 'nadie pasa el muro');
  assert.ok(Math.abs((F.GP_LAT_MURO + w.lb) - (F.GP_LAT_MURO - 0.1 + w.la)) >= A - 1e-9, 'y quedan separados');
  // lejos, nada
  assert.equal(F.gpChoque(0, 0, 10, L + 0.01, 0, 5), null); assert.equal(F.gpChoque(0, 0, 10, 0, A + 0.01, 5), null);
});

test('/gps ronda 7 (1): en una carrera simulada completa nunca hay dos autos montados, y los choques frenan al que pega', () => {
  let semilla = 5; const rr = Math.random; Math.random = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  try { carreraSim(({ s, H, drive, pub, paso, ahora }) => {
    const lap = s.cfg.metaToques / Math.max(1, Math.round(s.cfg.vueltas || 3)); let peor = []; let rondas = 0; let choquesAtras = 0; let frenoBien = 0;
    // todos por el mismo carril y a ritmos distintos (los rápidos alcanzan a los lentos); cada tanto se cruzan de carril
    const ritmo = {}; const h0 = pub().horses; ['a', 'b', 'c', 'd'].sort((x, y) => h0.find((h) => h.horse === H(y)).d - h0.find((h) => h.horse === H(x)).d).forEach((t, i) => { ritmo[t] = [0.5, 0.65, 0.8, 1][i]; }); // el de más atrás en la parrilla, el más rápido
    const lado = { a: 0.25, b: 0.25, c: 0.25, d: 0.25 };
    for (let k = 0; k < 6000 && s.phase === 'race' && Object.keys(s.run.reach).length < s.riders.length; k++) {
      paso(100);
      if (k % 120 === 60) { lado.c = -lado.c; lado.a = k % 240 === 60 ? -0.25 : 0.25; }
      const antes = {}; for (const r of s.riders) antes[r.horse] = ((s.run.gp || {})[r.token] || {}).v || 0;
      for (const t of ['a', 'b', 'c', 'd']) {
        const r = drive(t, ritmo[t], lado[t]) || {};
        if (r.lp) lado[t] = Math.max(-1.3, Math.min(F.GP_LAT_MURO, lado[t] + r.lp)); // como el celular: el empujón de lado
      }
      const nuevos = (s.run.roces || []).filter((rc) => rc.at === ahora()); const empujados = new Set(nuevos.map((rc) => rc.b)); // (en cadena: al que lo empujaron por detrás en la misma ronda, no se le mide)
      for (const rc of nuevos) if (rc.k === 'atras' && !empujados.has(rc.a)) { choquesAtras++; const va = s.run.gp[s.riders.find((q) => q.horse === rc.a).token].v || 0; if (va < antes[rc.a]) frenoBien++; } // el que pega queda más lento que antes del choque
      const hs = (pub().horses || []).filter((h) => !h.out && !s.run.reach[h.horse]);
      rondas++; const m = montados(hs, lap); if (m.length) peor = peor.concat(m.map((q) => [k].concat(q)));
    }
    assert.ok(rondas > 300, `la carrera corrió (${rondas} rondas)`);
    assert.ok(Object.keys(s.run.reach).length >= 3, 'llegaron a la meta');
    assert.deepEqual(peor.slice(0, 5), [], `nunca dos autos montados (distancia ≥ un largo de auto, ${L} toques, en el mismo carril)`);
    assert.ok(choquesAtras >= 2, `hubo choques por detrás (${choquesAtras})`);
    assert.equal(frenoBien, choquesAtras, 'cada choque por detrás frena al que pega');
    assert.ok(s.riders.some((r) => (s.run.gp[r.token].cho || 0) > 0), 'el celular sabe cuántos choques lleva (cho)');
  }); } finally { Math.random = rr; }
});

test('/gps ronda 7 (1): los pilotos virtuales también chocan (y no se montan)', () => {
  let semilla = 7; const rr = Math.random; Math.random = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  try {
    carreraSim(({ s, db, drive, pub, paso, ahora }) => {
      const lap = s.cfg.metaToques / Math.max(1, Math.round(s.cfg.vueltas || 3));
      const post = (p, body) => Promise.resolve(p === '/api/carrera/drive' ? drive(body.token, body.th, body.lat, body) : null);
      const bot = SIM.gpBotCon(db, post); const bots = ['a', 'b', 'c', 'd'].map((t, i) => ({ token: t, skill: 0.45 + 0.15 * i }));
      let peor = []; let tBot = 0;
      for (let k = 0; k < 8000 && s.phase === 'race' && Object.keys(s.run.reach).length < s.riders.length; k++) {
        paso(50); if (ahora() - tBot >= 250) { tBot = ahora(); for (const b of bots) bot(b, 'S'); }
        if (k % 2) continue;
        const hs = (pub().horses || []).filter((h) => !h.out && !s.run.reach[h.horse]); const m = montados(hs, lap); if (m.length) peor = peor.concat(m);
      }
      assert.ok(Object.keys(s.run.reach).length >= 3, 'los virtuales terminaron la carrera');
      assert.deepEqual(peor.slice(0, 5), [], 'nunca dos virtuales montados');
      assert.match(lee('gps/simulador.js'), /G\.env != null && Math\.abs\(g0\.lat - G\.env\) > 0\.02\) G\.lat = g0\.lat;/, 'el virtual sigue desde donde lo dejó el choque');
    });
  } finally { Math.random = rr; }
});

test('/gps ronda 7 (1): se ve en todas las pantallas y la cámara a bordo se sacude un momento', () => {
  // el servidor: un solo choque para todos (gpChoques) en cada aviso; sin el «nadie atraviesa» de antes (dejaba montarse el 95 %)
  assert.match(srv, /gpChoques\(s, run, now\); const lp2 = g0\.lp \|\| 0; g0\.lp = 0; const pushLat = lp \+ lp2;/);
  assert.doesNotMatch(srv, /GP_LARGO \* 0\.95/);
  assert.match(srv, /cho: g0\.cho \|\| 0,/, 'el celular recibe cuántos choques lleva');
  // el celular: no se monta entre dos avisos y, con un choque nuevo, sacude la cámara (S.choque)
  assert.match(ui, /if \(r\.cho != null\) \{ if \(S\.choN != null && r\.cho > S\.choN && Date\.now\(\) - \(S\.choque \|\| 0\) > 300\) \{ S\.choque = Date\.now\(\);/);
  assert.match(ui, /else if \(gap > 0\) \{ d \+= gap - md\.largo; hit = o; \}/); // (ronda 8: el tope del celular, en gpsEstorbo: gps-ronda8-fisica.test.js)
  // la tele: el último choque de cada auto va a la toma a bordo
  assert.match(ui, /pos: null, cho: choAt\[d\.h\.horse\] \|\| 0,/);
  // y suena el golpe (gp-sonido.js escucha 'gp-choque' con la fuerza de 0 a 1)
  assert.match(ui, /const gpChoqueSuena = \(fuerza\) => \{ try \{ window\.dispatchEvent\(new CustomEvent\('gp-choque', \{ detail: \{ fuerza \} \}\)\);/);
  assert.equal((ui.match(/gpChoqueSuena\(/g) || []).length, 2, 'con el choque del servidor y con el tope del celular');
  assert.match(srv, /chf: g0\.chf \|\| 0,/);
  assert.match(g3, /var sa = sacude\(S\.choque, now\); cam\.position\.x \+= sa\.x \* kz;/, 'el celular');
  assert.match(g3, /var sa2 = sacude\(leadQ\.cho, now\); cam\.position\.x \+= sa2\.x \* kz;/, 'la tele a bordo');
  // la sacudida: se nota al chocar y se apaga sola en menos de medio segundo
  const fn = g3.match(/var CHOQUE_SACUDE = (\{[^}]+\});\n\s*(function sacude\(t0, now\) \{[^\n]+\})/);
  const sacude = new Function(`var CHOQUE_SACUDE = ${fn[1]}; ${fn[2]}; return sacude;`)();
  let mx = 0; for (let t = 0; t < 200; t += 5) { const q = sacude(1000, 1000 + t); mx = Math.max(mx, Math.abs(q.x), Math.abs(q.r) * 50); }
  assert.ok(mx > 0.1, 'se sacude');
  assert.deepEqual(sacude(1000, 1500), { x: 0, y: 0, r: 0, p: 0 }, 'y a los 0,5 s, quieta');
  assert.deepEqual(sacude(0, 1500), { x: 0, y: 0, r: 0, p: 0 }, 'sin choque, nada');
  // el 2D (y con él el 3D de la tele, que usa sus mismos lugares): nunca uno encima del otro al dibujarlo
  assert.match(ui, /for \(let k = 0; k < 6; k\+\+\) \{ const q = hg\.find\(\(o\) => Math\.abs\(o\.p - p\) < Lc && Math\.abs\(o\.gl - gl\) < Wl\);/);
});

test('/gps ronda 7 (2): sin salida en falso: durante el semáforo el acelerador está trabado y al apagarse las luces arranca', () => {
  carreraSim(({ s, H, drive, pub, paso, ahora }) => {
    const t0 = s.run.start; assert.ok(t0 - ahora() > 1500, 'hay semáforo antes de la largada');
    const d0 = pub().horses.find((h) => h.horse === H('a')).d;
    // A aprieta el acelerador todo el semáforo; B no lo toca hasta el «¡YA!»
    const la = F.gpCarrilLat(H('a')); const lb = F.gpCarrilLat(H('b')); const lc = F.gpCarrilLat(H('c')); const ld = F.gpCarrilLat(H('d'));
    while (ahora() + 100 < t0) { paso(100); const r = drive('a', 1, la); assert.equal(r.ok, false, 'el servidor no lo deja andar'); assert.equal(r.fs, undefined, 'sin marca de salida en falso'); drive('b', 0, lb); drive('c', 0, lc); drive('d', 0, ld); }
    assert.equal(pub().horses.find((h) => h.horse === H('a')).d, d0, 'apretar el acelerador durante el semáforo no mueve el auto');
    paso(100);
    for (let k = 0; k < 30; k++) { drive('a', 1, la); drive('b', 1, lb); drive('c', 1, lc); drive('d', 1, ld); paso(100); } // (los cuatro, cada uno en su carril de la parrilla)
    const st = pub(); const a = st.horses.find((h) => h.horse === H('a')); const b = st.horses.find((h) => h.horse === H('b'));
    const ga = s.run.gp[s.riders.find((r) => r.horse === H('a')).token]; const gb = s.run.gp[s.riders.find((r) => r.horse === H('b')).token];
    assert.ok(a.d - d0 > 10, 'al apagarse las luces, el auto arranca');
    assert.ok(!(ga.nt > t0), 'sin castigo (el acelerador no se corta)');
    const vs = s.riders.map((r) => s.run.gp[r.token].v); assert.ok(ga.v >= Math.max(...vs) * 0.8, `anda como los demás, sin castigo (${vs.map((v) => v.toFixed(1))}; A ${ga.v.toFixed(2)}, B ${gb.v.toFixed(2)})`);
    const txt = JSON.stringify(st);
    assert.doesNotMatch(txt, /falso|anticipad/i, 'ningún texto de salida anticipada');
  });
  // ni en el servidor, ni en el celular, ni en la tele o el GC
  for (const f of ['gps/carrera.js', 'public/gpsim/carrera-ui.js', 'public/gpsim/gps-ui.js', 'public/gpsim/gp3d.js']) {
    // (fuera de los comentarios: en el código, solo los textos entre comillas)
    const t = lee(f).split('\n').map((l) => l.replace(/\s\/\/ .*$/, '')).filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert.doesNotMatch(t, /'[^'\n]*([Ss]alida en falso|SALIDA EN FALSO|Espera el ¡YA!|Aceleraste antes)[^'\n]*'|`[^`\n]*([Ss]alida en falso|SALIDA EN FALSO|Espera el ¡YA!|Aceleraste antes)/, `${f}: sin textos de salida en falso`);
  }
  assert.match(srv, /if \(now < t0\) \{ setLat\(\); return res\.json\(\{ ok: false, wait: t0 - now \}\); \}/, 'el servidor ignora el acelerador antes de la largada');
  assert.match(ui, /Durante el semáforo el acelerador está <b>trabado<\/b>: al apagarse las luces, el auto arranca\./, 'las instrucciones');
});

test('/gps ronda 7 (3) y 8 (1): la pista 1,4 × 1,15 veces más ancha, con la misma forma; 5 autos caben lado a lado en la curva más cerrada', () => {
  const p = PLANO.datos; const antes = 34.7;
  assert.ok(p.pista.ancho >= 1.3 * antes, `el asfalto mide ${p.pista.ancho} m (antes ${antes})`);
  // ronda 8 (Cote, 22 dic: «aún un poquito más ancha… Pero un poquito más»): otro 15 % sobre la de ×1,4 (48,58 → 55,867 m)
  assert.equal(p.pista.ancho, 55.867, '×1,4 × 1,15 = ×1,61');
  assert.equal(p.ovalo.lineaCentral.radio, 72.871, 'la misma línea central (la misma forma)'); assert.equal(p.ovalo.vuelta, 1042);
  assert.equal(F.GP_M.pista, p.pista.ancho, 'la física lee el ancho del plano'); assert.equal(F.GP_M.autoAncho, 7.808, 'el auto no cambia');
  assert.ok(Math.abs(p.escena.medioAncho - p.pista.ancho / 2) < 0.001, 'la tele 3D'); assert.ok(Math.abs(p.escena.medioAnchoAbordo - p.pista.ancho / 2) < 0.001, 'a bordo (celular)'); // (redondeado a mm)
  // 5 autos lado a lado en la curva (todas tienen el mismo radio: la más cerrada), del borde de adentro hacia afuera, con
  // 0,3 m de aire entre uno y otro: cada auto es un rectángulo recto, así que su esquina de afuera llega más lejos del centro
  const w = p.auto.ancho; const l = p.auto.largo; const rIn = p.ovalo.bordeInterior.radio; const rOut = p.ovalo.bordeExterior.radio;
  const cabe = (rI, rO) => { let r = rI; for (let i = 0; i < 5; i++) { r += 0.3; r = Math.hypot(r + w, l / 2); } return { sobra: rO - r }; };
  const hoy = cabe(rIn, rOut); assert.ok(hoy.sobra > 2, `caben los 5 con aire (sobran ${hoy.sobra.toFixed(1)} m)`);
  const v = cabe(72.871 - antes / 2, 72.871 + antes / 2); assert.ok(v.sobra < 0, 'con la pista de antes no cabían');
  // el tablero 2D: la misma línea central, más ancha y todo un poco más chico para caber
  assert.match(ui, /const GP_ANCHO_K = 1\.61;/);
  assert.match(ui, /const wpx = \(\(g\.T0 \/ 4\) \* 0\.9 \* 32\) \/ 34;/, 'el auto del 2D no crece con la pista');
});

// el 2D: las funciones del tablero (carrera-ui.js), sacadas tal cual
const saca = (name) => { const i = ui.indexOf(`const ${name} = `); assert.ok(i >= 0, name); let j = i; let dep = 0; let st = false; for (; j < ui.length; j++) { const c = ui[j]; if (c === '{' || c === '(') { dep++; st = true; } else if (c === '}' || c === ')') dep--; if (dep === 0 && c === ';') break; } return ui.slice(i, j + 1); };
const D2 = (() => { const window = { __gps: true }; const code = `${ui.match(/const GP_META_M = [\d.]+; const GP_RECTA_MEDIA_M = [\d.]+;/)[0]}\n${saca('GP_ANCHO_K')}\n${saca('geoFor')}\n${saca('laneRect')}\n${saca('pointAt')}\nconst g = geoFor(1600, 900, 'full');\n${saca('gpsPt')}\nreturn { geoFor, laneRect, pointAt, gpsPt, g };`; return new Function('window', code)(window); })();

test('/gps ronda 7 (4): el 2D y el 3D son la misma pista: la misma forma punto por punto y cada auto en el mismo lugar', () => {
  const g = D2.g; const q = D2.laneRect(g, 2); const N = 1500; // N: los puntos por vuelta de gp3d.js
  assert.match(g3, /var N = 1500;/);
  // el 3D (gp3d.js): la línea central es o.path = la del tablero (pointAt(laneRect(geoFor(1600, 900, 'full'), 2))) centrada y en metros
  assert.equal((ui.match(/window\.GP3D\.create\(\{ path: \(f\) => pointAt\(q, f\)/g) || []).length, 2, 'la tele y el celular, con la línea del tablero');
  assert.equal((ui.match(/const q = laneRect\(geoFor\(1600, 900, 'full'\), 2\);/g) || []).length >= 2, true);
  assert.match(g3, /for \(i = 0; i < N; i\+\+\) \{ var p = raw\[i\]; PX\.push\(\(p\.x - cx\) \* sc\); PZ\.push\(\(p\.y - cy\) \* sc\);/);
  assert.match(g3, /var px = PX\[k\] \+ \(PX\[k2\] - PX\[k\]\) \* t; var pz = PZ\[k\] \+ \(PZ\[k2\] - PZ\[k\]\) \* t; var nx = -hz; var nz = hx;/);
  assert.match(g3, /M4\.setPosition\(px \+ nx \* off, hy, pz \+ nz \* off\);/);
  assert.match(g3, /else place\(c, q\.f, q\.lat != null \? q\.lat \* HW : q\.off,/);
  assert.match(ui, /lat: \(d\.lane - 2\) \/ 2\.5, pos: null,/, 'la tele recibe el lugar del 2D');
  const raw = []; for (let i = 0; i < N; i++) raw.push(D2.pointAt(q, i / N));
  let cx = 0; let cy = 0; raw.forEach((p) => { cx += p.x; cy += p.y; }); cx /= N; cy /= N;
  let per = 0; for (let i = 0; i < N; i++) { const a = raw[i]; const b = raw[(i + 1) % N]; per += Math.hypot(b.x - a.x, b.y - a.y); }
  const sc = 1042 / per; const HW = PLANO.datos.escena.medioAncho;
  const X3 = raw.map((p) => (p.x - cx) * sc); const Z3 = raw.map((p) => (p.y - cy) * sc); const HX = raw.map((p) => Math.cos(p.h)); const HZ = raw.map((p) => Math.sin(p.h));
  // (a) la forma: la línea central del plano (metros) = la del 3D = la del 2D, punto por punto
  let dForma = 0; const mf = PLANO.datos.meta.f || 0; PLANO.datos.lineaCentral.puntos.forEach(([x, y], i) => { const f = ((((i % 360) / 360 - mf) % 1) + 1) % 1; /* (el plano cuenta desde el centro de la recta; el juego, desde la línea de meta) */ const k = Math.round(f * N) % N; dForma = Math.max(dForma, Math.hypot(X3[k] - x, Z3[k] - y)); });
  assert.ok(dForma < 0.6, `la forma del plano y la del 2D/3D coinciden (a ${dForma.toFixed(2)} m)`);
  // (b) el ancho: medio ancho del 2D (T/2 en px) = el del 3D (HW en m)
  assert.ok(Math.abs((g.T / 2) * sc - HW) < 0.05, `el mismo ancho relativo (${((g.T / 2) * sc).toFixed(2)} y ${HW})`);
  // (c) cada auto: el 2D lo pone en gpsPt(lane, f); el 3D en place(f, lat · HW), con lat = (lane − 2) / 2,5
  let dAuto = 0;
  for (const lat of [-1, -0.75, -0.25, 0, 0.25, 0.75, 1]) for (let n = 0; n < 500; n++) {
    const f = n / 500; const lane = 2 + lat * 2.5; const p2 = D2.gpsPt(lane, f); const x2 = (p2.x - cx) * sc; const y2 = (p2.y - cy) * sc;
    const ii = f * N; const k = Math.floor(ii) % N; const k2 = (k + 1) % N; const t = ii - Math.floor(ii);
    let hx = HX[k] + (HX[k2] - HX[k]) * t; let hz = HZ[k] + (HZ[k2] - HZ[k]) * t; const hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
    const x3 = X3[k] + (X3[k2] - X3[k]) * t - hz * lat * HW; const y3 = Z3[k] + (Z3[k2] - Z3[k]) * t + hx * lat * HW;
    dAuto = Math.max(dAuto, Math.hypot(x2 - x3, y2 - y3));
  }
  assert.ok(dAuto < 0.8, `cada auto en el mismo lugar en el 2D y en el 3D (a lo más ${dAuto.toFixed(2)} m; antes, hasta 12,5 m)`);
  // la meta y la parrilla en el mismo lugar: la meta en f = 0 (abajo al medio) en los dos
  const m2 = D2.pointAt(q, 0); assert.ok(Math.abs((m2.x - cx) * sc - PLANO.datos.meta.x) < 0.6 && Math.abs((m2.y - cy) * sc - PLANO.datos.meta.y) < 0.6, `la meta (${((m2.x - cx) * sc).toFixed(2)}, ${((m2.y - cy) * sc).toFixed(2)})`);
  // los pianos: en el 3D, donde están en el 2D (solo en las curvas, por dentro y por fuera)
  assert.match(g3, /var CURV = \[\];[^\n]+kr\[q\] > 0\.5/);
  assert.match(g3, /add\(ribbon\(cr\[0\], cr\[1\], 1, function \(\) \{ return \[HW \+ 0\.05, 0\.012\]; \}/);
  assert.doesNotMatch(g3, /add\(ribbon\(0, N, 1, function \(\) \{ return \[-HW - EM\.pianoAncho, EM\.pianoAlto\]; \}/, 'ya no en toda la vuelta');
});
