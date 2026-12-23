// /gps ronda 6 (Code 0, 22 dic, probando 032c945): los brazos de la tele con la misma tela que la cabina del celular, y la
// torre sin «—» para el auto que corre. Solo en las copias de /gps (gp-prueba.js, gps/, public/gpsim/).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const g3 = lee('public/gpsim/gp3d.js');
const au = lee('public/gpsim/gp-auto3d.js');

// three.js de mentira: lo justo para crear los materiales y ver el sombreador que les queda
const T = (() => {
  class Color { constructor(c) { this.set(c); } set(c) { const h = typeof c === 'string' ? c.replace('#', '') : (c || 0).toString(16).padStart(6, '0'); this.r = parseInt(h.slice(0, 2), 16) / 255; this.g = parseInt(h.slice(2, 4), 16) / 255; this.b = parseInt(h.slice(4, 6), 16) / 255; return this; } }
  class V { constructor(...a) { this.a = a; } }
  class Mat { constructor(o) { Object.assign(this, o || {}); this.userData = {}; if (o && o.color) this.color = new Color(o.color); } }
  return { Color, Vector3: V, Vector4: V, MeshLambertMaterial: class extends Mat { get tipo() { return 'lambert'; } }, MeshPhongMaterial: class extends Mat {}, MeshPhysicalMaterial: class extends Mat {} };
})();
const A = (() => { const root = {}; vm.runInNewContext(au, { window: root, document: undefined, console }); return root.GPAuto3D; })();
const FRAG = ['#include <map_fragment>', '#include <specularmap_fragment>', '#include <emissivemap_fragment>', '#include <lights_physical_fragment>', '#include <output_fragment>'].join('\n');
const compila = (m) => { const sh = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: FRAG }; m.onBeforeCompile(sh); return sh; };

test('/gps ronda 6 (Code 0, 1): una sola tela para el buzo y los brazos del conejo (la cabina hecha a mano se quitó)', () => {
  assert.ok(A && A.tela && A.TELA && A.TELA_GLSL, 'gp-auto3d.js da la tela del buzo');
  // la tela de la cabina (mangas, su vivo, piernas, franja y rodillera): Lambert sin brillo, con la luz de la tela
  const m = A.tela(T, '#ffffff'); assert.equal(m.tipo, 'lambert'); assert.equal(m.customProgramCacheKey(), 'gpTela');
  const sh = compila(m); assert.ok(sh.fragmentShader.startsWith(A.TELA_GLSL), 'la luz de la tela'); assert.match(sh.fragmentShader, /outgoingLight = gpTela\(diffuseColor\.rgb, normal\);\n#include <output_fragment>/);
  assert.deepEqual(A.tela(T).color, new T.Color(A.TELA.blanco), 'el blanco de la tela');
  // el conejo del GLB (la tele por fuera y los espejos): lo blanco del buzo con la MISMA luz de tela y el MISMO blanco
  const nm = new T.MeshPhongMaterial({ color: '#ffffff' }); A.buzo(T, nm, 'rojo'); const s2 = compila(nm);
  assert.ok(s2.fragmentShader.includes(A.TELA_GLSL), 'la misma función de la tela'); assert.match(s2.fragmentShader, /if \(gpT > 0\.5\) outgoingLight = gpTela\(gpS > 0\.5 \|\| gpB < 0\.5 \? diffuseColor\.rgb : uGpTela, normal\);/);
  const tc = s2.uniforms.uGpTela.value.a; const tb = new T.Color(A.TELA.blanco); assert.deepEqual(tc, [tb.r, tb.g, tb.b], 'el blanco de la tela, el mismo');
  assert.match(A.TELA_GLSL, /^vec3 gpTela\(vec3 c, vec3 n\) \{ vec3 L = normalize\(vec3\(0\.3, 0\.75, 0\.6\)\); return c \* min\(1\.0, 0\.88 \+ 0\.14 \* max/, 'mate: sin especular ni cielo; la luz va con la cámara (no cambia con el rumbo)');
  assert.match(g3, /if \(mt\.map && mt\.userData\.gp\) \{ if \(AUTO\.buzo\) AUTO\.buzo\(T, nm,/, 'el conejo de la tele pasa por la misma tela');
});

const carreraSim = (fn, solo, cfg0) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players0 = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' } }; const players = solo ? { [solo]: players0[solo] } : players0;
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp', ...(cfg0 || {}) } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
    const H = (t) => s.riders.find((r) => r.token === t).horse;
    const drive = (tok, th, lat, mas) => call('POST /api/carrera/drive', { sid: 'S', token: tok, sen: 1, th, br: 0, lat, paso: 'listo', ...(mas || {}) });
    const pub = () => call('GET /api/carrera', {});
    try { return fn({ s, H, drive, pub, paso: (ms) => { T += ms; }, ahora: () => T }); } finally { host('new'); }
  } finally { Date.now = realNow; }
};

test('/gps ronda 6 (Code 0, 2): en la torre, el auto que corre nunca sale con «—»: sin intervalo nuevo, la última diferencia conocida', () => {
  carreraSim(({ s, H, drive, pub, paso }) => {
    // C parte atrás y más rápido que B: lo alcanza y lo pasa (justo ahí el intervalo no se puede medir)
    let nulos = 0; let medidos = 0; let vistos = 0;
    for (let k = 0; k < 2000 && s.phase === 'race' && !s.run.reach[H('a')]; k++) {
      paso(100); drive('a', 1, -0.25); drive('b', 0.55, 0.25); drive('c', 0.75, 0.75);
      if (k % 3) continue; const st = pub(); const tab = st.gp.tab || [];
      let g0 = 0; tab.slice(1).forEach((x) => { if (x.gap == null) return; assert.ok(x.gap > g0, `la torre crece y cada uno tiene SU diferencia (nunca la misma del de adelante): ${tab.map((y) => y.gap)}`); g0 = x.gap; });
      tab.forEach((x, i) => { if (!i || x.lv >= 1) return; if (x.gap != null) medidos++; if (x.gap == null && !x.det && medidos > 0 && s.run.gapK && s.run.gapK[x.h] != null) nulos++; if (x.det === 0) vistos++; });
    }
    assert.ok(medidos > 10 && vistos > 10, `hubo diferencias medidas (${medidos})`);
    assert.equal(nulos, 0, 'el que corre y ya tuvo diferencia nunca vuelve a «—»');
  });
  // y la regla del servidor, directo: sin intervalo nuevo, la última conocida; detenido o sin partir, nada (la raya)
  const srv = lee('gps/carrera.js');
  assert.match(srv, /const det = now < startOf\(run, b\.h\) \|\| \(!run\.reach\[b\.h\] && velOf\(s, x\.r, now\) < GAP_DET\); b\.det = det \? 1 : 0;/);
  assert.match(srv, /if \(b\.gap != null\) \{ mem\[b\.h\] = b\.gap; return; \}\n {8}if \(det\) return;/);
  assert.match(srv, /const own = mem\[b\.h\] != null && mem\[b\.h\] > lo \? mem\[b\.h\] : est;/, 'su propia diferencia, no la del de adelante');
  // la torre: la raya solo con det; sin diferencia aún y corriendo, nada
  assert.match(ui, /else gap = x\.gap == null \? \(x\.det \|\| !window\.__gps \? '—' : ''\) : gpTvFmt\(x\.gap\);/);
});

test('/gps ronda 6 (Code 0, torre): con 3 autos a ritmos distintos, cada uno muestra SU diferencia con el líder (nunca la misma)', () => {
  carreraSim(({ s, H, drive, pub, paso }) => {
    let tres = 0; let iguales = 0; let cambios = 0; let prev = ''; let rapido = 'b';
    for (let k = 0; k < 2000 && s.phase === 'race' && !s.run.reach[H('a')]; k++) {
      // B y C se pasan una y otra vez: cada 7 s, el que va atrás acelera más (sin depender del orden de la parrilla, que es al
      // azar: antes, si C largaba adelante, a veces no se pasaban nunca y la prueba fallaba 1 de cada 3 veces)
      const t = k / 10; paso(100); drive('a', 1, -0.25);
      if (k % 70 === 0) { const t0 = (pub().gp || {}).tab || []; const ib = t0.findIndex((x) => x.h === H('b')); const ic = t0.findIndex((x) => x.h === H('c')); rapido = ib > ic ? 'b' : 'c'; }
      drive('b', rapido === 'b' ? 0.9 : 0.45, 0.25); drive('c', rapido === 'c' ? 0.9 : 0.45, 0.75);
      if (k % 2) continue; const tab = (pub().gp || {}).tab || [];
      const g = tab.slice(1).filter((x) => !x.lv).map((x) => x.gap);
      const o2 = tab.map((x) => x.h).join(''); if (o2 !== prev) { cambios++; prev = o2; }
      if (g.length === 2 && g[0] != null && g[1] != null) { tres++; if (g[0] === g[1]) iguales++; assert.ok(g[1] > g[0], `el 3.º más atrás que el 2.º: ${g}`); }
    }
    assert.ok(tres > 50, `hubo diferencias de los tres (${tres})`);
    assert.ok(cambios >= 2, `B y C se pasaron (${cambios} cambios de orden)`);
    assert.equal(iguales, 0, 'el 2.º y el 3.º nunca con la misma diferencia');
  });
});

// ---------- Simracing 1 y videojuegos 1 (consejo, ronda 5): el volante dobla y la carrera se gana manejando ----------
// El piloto, con la física del celular (carrera-ui.js: el empuje de la curva, el volante, el tope de 10° de lado, el muro),
// manda lo mismo que el celular cada 100 ms; los dos bots son los de gps/simulador.js (el más lento, q 0,84, y el mejor,
// q 0,96), en la carrera de prueba de verdad (gps/carrera.js) con la hora simulada.
const F = require('../../gps/gp-fisica.js');
const SIM = require('../../gps/simulador.js');
const num = (re) => Number((ui.match(re) || [])[1]);
const GRIP = num(/const GP_GRIP = ([\d.]+);/); const STEER = num(/const GP_STEER = ([\d.]+);/);
const quieto = () => ({ th: 1, br: 0, steer: 0 }); // acelera a fondo y no mueve el volante
// maneja bien (sin tocar el muro): va por dentro doblando contra el empuje de la curva y suelta el acelerador solo cuando el
// volante ya no alcanza y se le va hacia afuera
const bueno = (S, kk) => {
  const push = kk * Math.pow(S.v / (16 * GRIP), 2); const steer = Math.max(-1, Math.min(1, (-push - (S.lat + 0.9) * 3) / STEER));
  return { th: push > STEER * 1.3 && S.lat > -0.6 ? 0 : 1, br: 0, steer };
};
const carreraPiloto = (pol, solo) => {
  let semilla = 11; const rr = Math.random; Math.random = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  try {
    return carreraSim(({ s, H, drive, pub, paso, ahora }) => {
      if (solo) for (const r of s.riders) if (r.token !== solo) r.out = true; // (ronda 7: solo en la pista de verdad; los autos quietos ahora chocan)
      const db = { carrera: s }; const bots = [{ token: 'b', skill: 0.45 }, { token: 'c', skill: 0.92 }].filter((b) => !solo || b.token === solo);
      const post = (p, body) => Promise.resolve(p === '/api/carrera/drive' ? drive(body.token, body.th, body.lat, body) : null);
      const bot = SIM.gpBotCon(db, post);
      const c = s.cfg; const M = c.metaToques; const V = Math.max(1, Math.round(c.vueltas || 3)); const LM = F.GP_LAT_MURO;
      let tBot = 0; const yo = !solo || solo === 'a'; const S = { v: 0, d: 0, lat: yo ? F.gpCarrilLat(H('a')) : 0, hit: 0, hl: 0, wall: -1e9 };
      for (let k = 0; k < 4000 && s.phase === 'race' && Object.keys(s.run.reach).length < s.riders.length; k++) {
        if (ahora() - tBot >= 250) { tBot = ahora(); for (const b of bots) bot(b, 'S'); } // (los bots deciden 4 veces por segundo)
        const go = yo && ahora() >= s.run.start && !s.run.reach[H('a')]; let sl = 0; let th = 0; let br = 0;
        for (let i = 0; i < 3 && go; i++) { // 30 cuadros por segundo, como el celular
          const dt = 1 / 30; const kk = F.gpCurva((S.d / M) * V); const p = pol(S, kk); th = p.th; br = p.br;
          const push = kk * Math.pow(S.v / (c.gpVmax * GRIP), 2); sl = push > STEER * 0.9 ? Math.min(1, (push - STEER * 0.9) / 0.5) : 0;
          const peg = F.gpPegado(S.lat, kk); const st = F.gpStep(S.v, th, br, 0, dt * 1000, c, peg ? F.GP_MURO_CURVA : 1, peg ? Math.max(1, sl) : sl);
          S.v = st.v; S.d += st.d * F.gpTrazada(S.lat, kk);
          let vlat = (push + p.steer * STEER) * 0.9 * Math.min(1, S.v / c.gpVmax); const tope = (S.v * (1042 / (M / V)) * Math.tan(Math.PI / 18)) / 17.35; vlat = Math.max(-tope, Math.min(tope, vlat));
          S.lat += vlat * dt; if (S.lat > LM) { S.lat = LM - 0.01; if (ahora() - S.wall > 400) { S.hl = F.gpMuro(vlat, S.v, c.gpVmax); S.hit++; S.v *= 1 - S.hl; S.wall = ahora(); } }
          paso(33.3);
        }
        if (!go) paso(100);
        if (!yo) { paso(0); continue; }
        { const hs = (pub().horses || []); S.otros = hs.filter((h) => h.horse !== H('a')).map((h) => ({ d: h.d || 0, lat: h.lat || 0 })); }
        const r = drive('a', th, Math.round(S.lat * 100) / 100, { br, sl: Math.round(sl * 100) / 100, hit: S.hit, hl: S.hl }) || {};
        if (r.v != null) S.v += (r.v - S.v) * 0.6; if (r.d != null) { if (Math.abs(r.d - S.d) > 4) S.d = r.d; else S.d += (r.d - S.d) * 0.3; }
      }
      // (el tiempo desde su cruce de la meta: con la parrilla de 1,75 largos por puesto, cada uno larga a otra distancia de la
      // línea; desde la línea, la comparación del ritmo es pareja)
      const t = (tok) => { if (!s.riders.some((r) => r.token === tok)) return null; const h = H(tok); const z = s.run.tm && s.run.tm[h] ? s.run.tm[h].lz[0] : null; return s.run.reach[h] ? s.run.reach[h] - (z != null ? z : s.run.start) : Infinity; };
      return { a: t('a'), b: t('b'), c: t('c'), golpes: S.hit };
    }, null, { largadaToques: 0 }); // (el ritmo: todos parten en la línea, sin la ventaja ni la desventaja del puesto en la parrilla)
  } finally { Math.random = rr; }
};

test('/gps ronda 6 (videojuegos 1): quien no dobla pierde con el bot más lento; quien maneja bien le gana al mejor por 1 a 3 s', (ctx) => {
  // el ritmo de cada uno, solo en la pista (sin tráfico; los bots son los de gps/simulador.js con GP_BOT_CURVA)
  const t = { quieto: carreraPiloto(quieto, 'a'), bueno: carreraPiloto(bueno, 'a'), lento: carreraPiloto(null, 'b'), mejor: carreraPiloto(null, 'c') };
  const seg = (x) => `${(x / 1000).toFixed(1)} s`; const txt = Object.keys(t).map((k) => `${k} ${seg(t[k][k === 'lento' ? 'b' : k === 'mejor' ? 'c' : 'a'])}`).join(', ');
  ctx.diagnostic(txt);
  assert.ok(t.quieto.golpes > 20, `sin doblar, a fondo, va al muro en cada curva (${t.quieto.golpes} golpes)`);
  assert.ok(t.quieto.a > t.lento.b + 10000, `sin doblar pierde lejos con el bot más lento (${txt})`);
  assert.equal(t.bueno.golpes, 0, 'manejando bien no toca el muro');
  const ventaja = (t.mejor.c - t.bueno.a) / 1000;
  assert.ok(ventaja >= 1 && ventaja <= 3, `manejando bien le gana al mejor bot por ${ventaja.toFixed(1)} s, no por 15 (${txt})`);
  assert.ok(t.lento.b - t.bueno.a < 10000, `y el más lento no queda a una vuelta (${txt})`);
  // y en la carrera con los tres: el que no dobla llega último (o no termina)
  const r = carreraPiloto(quieto);
  assert.ok(!(r.a < r.b) && !(r.a < r.c), `en carrera, sin doblar, último: ${JSON.stringify(r)}`);
  // la velocidad de curva de los bots: la calibrada (no el 62 % de antes)
  assert.equal(SIM.GP_BOT_CURVA, 1); // (0,76 hasta la ronda 7; 0,74 con la pista ×1,4; ronda 8, con más agarre en curva: 1)
  assert.match(lee('gps/simulador.js'), /const vc = vmax \* GP_BOT_CURVA \* G\.q;/);
});

test('/gps ronda 6: tras la meta el celular rueda como la tele; la vuelta de atraso escrita igual en todas las pantallas; podio y turbo', () => {
  const u = lee('public/gpsim/carrera-ui.js');
  // simracing 3: después de la meta, la velocidad y la distancia del servidor (gpRollV/gpRollD con la velocidad del cruce, vR)
  assert.match(u, /const h9 = window\.__gps && S\.fin \? \(\(pst && pst\.horses\) \|\| \[\]\)\.find\(\(h\) => h\.horse === myH\(\)\) : null;/);
  // ronda 8b (Cote, 22 dic: «Después de que se acaba el juego, sigue acelerado»): el celular ya no rueda como la tele, frena suave hasta 0 (gps-sonido.test.js)
  assert.match(u, /S\.th = 0; S\.br = 0; S\.v = Math\.max\(0, S\.v - \(c\.gpVmax \/ GPS_FIN_FRENA_S\) \* dt\);/);
  assert.match(lee('gps/carrera.js'), /return Math\.round\(gpRollV\(c\.gpVmax \|\| 16, \(run\.vR \|\| \{\}\)\[r\.horse\]/, 'el servidor publica la velocidad del rodaje');
  // diseñador 1: «+1 vuelta» (torre, GC, celular) y, en el podio, para quien no cruzó, «No terminó · +1 vuelta»
  assert.match(u, /else if \(x\.lv >= 1\) gap = window\.__gps \? \(x\.lv === 1 \? '\+1 vuelta' : `\+\$\{x\.lv\} vueltas`\) : `\+\$\{x\.lv\} V`;/, 'la torre');
  assert.match(u, /row\.lv \? \(window\.__gps \? \(row\.lv === 1 \? '\+1 vuelta' : `\+\$\{row\.lv\} vueltas`\) : `\+\$\{row\.lv\} V`\)/, 'el GC y el celular');
  assert.match(u, /window\.__gps && o\.lv >= 1 \? `No terminó · \$\{o\.lv === 1 \? '\+1 vuelta' : `\+\$\{o\.lv\} vueltas`\}` : 'No terminó'/, 'el podio');
  assert.doesNotMatch(u, /=== 'No terminó'/, 'también «No terminó · +1 vuelta»');
  // diseñador 5: el número del escalón entero
  assert.match(lee('public/gpsim/gps.css'), /\.cr-step\.p3 \.cr-blk b, \.cr-rpod \.cr-step\.p3 \.cr-blk b \{ font-size: 6\.4vh; \}/);
  // diseñador 6: «TURBO LISTO» solo con la batería llena
  assert.match(u, /const listo = S\.tok && \(!window\.__gps \|\| \(S\.bat \|\| 0\) >= 100\);/);
  assert.match(u, /const bt0 = on \? '⚡ TURBO' : listo \? 'TURBO LISTO' : `\$\{S\.bat \|\| 0\} %`;/);
});

test('/gps ronda 6: vista a bordo v5 (Cote, 22 dic): la cámara dentro del GLB liviano, en el celular y en la tele, sin la cabina hecha a mano', () => {
  const pv = lee('public/gpsim/gp-pov.js');
  // la cámara aprobada (pov-v5.png) y la luz; una cámara por color, con el encuadre parejo (el borde de arriba del aro donde el del rojo)
  assert.match(pv, /var CAM = \{ mira: 30, fov: 104, near: 0\.02, cortaZ: -0\.36, expo: 0\.8, llave: 3, env: 1, aspecto: 844 \/ 390 \};/);
  assert.match(pv, /var DIR = '\/img\/gp\/pov\/';/);
  assert.match(pv, /rojo: \{ base: 0\.405, p: \[0, -0\.02, 0\], corte: -0\.015,/);
  ['celeste', 'verde', 'amarillo', 'morado'].forEach((c) => assert.match(pv, new RegExp(`${c}: \\{ base: [\\d.]+, p: \\[0, -?[\\d.]+, -?[\\d.]+\\], corte: -?[\\d.]+, vol: \\{ c: \\[`)));
  assert.match(pv, /L\.setMeshoptDecoder\(dec\)/);
  assert.match(pv, /applyMatrix4\(M\)/, 'la cabeza se mide con matrixWorld (el GLB va cuantizado)');
  // los GLB livianos: aparte de los del juego en vivo, y nunca el de 12 MB
  const dir = path.join(ROOT, 'public/img/gp/pov');
  const glb = fs.readdirSync(dir).filter((f) => f.endsWith('.glb'));
  assert.ok(glb.length === 10, glb.join(', '));
  glb.forEach((f) => { assert.match(f, /^auto-(rojo|celeste|verde|amarillo|morado)-(propio|rival)\.glb$/); assert.ok(fs.statSync(path.join(dir, f)).size < 3e6, `${f} liviano`); });
  assert.ok(fs.existsSync(path.join(ROOT, 'public/vendor/meshopt_decoder.js')));
  // la descarga (consejo, 22 dic): el celular, su propio y los rivales; la tele, todos; sin tope de tiempo total
  assert.match(pv, /var mios = op\.todos \? COLORES\.slice\(\) : \[nombre\(c \|\| 'rojo'\)\];/);
  assert.match(pv, /COLORES\.forEach\(function \(cn\) \{ if \(op\.todos \|\| cn !== mios\[0\]\) bajarUno\(cn, 'rival'\); \}\);/);
  assert.match(pv, /bajarUno\(cn, 'propio', function \(b\) \{ if \(b\) \{ bien\+\+; rivales\(\); \}/, 'ronda 7: los rivales, recién con el propio llegado');
  assert.doesNotMatch(pv, /setTimeout\(function \(\) \{ fin\(false\); \}, 25000\)/);
  assert.match(ui, /window\.GPPov\.cargar\(window\.THREE, \(ok\) => \{ if \(ok\) \{ if \(gpsPovTarde && gp3dSt === -1\) gp3dSt = 1; gpsPovTarde = false; g5\(\); \} else if \(gp3dSt !== 2\) \{ gp3dSt = -1; gpsPovTarde = true; \} \}, \{ propio: gpsPropio \}\)/, 'el celular: 2D mientras baja; si llega tarde, pasa a la v5');
  assert.match(ui, /window\.GPPov\.cargar\(window\.THREE, null, \{ todos: true \}\); g3\(\);/, 'la tele no espera los GLB');
  // gp3d.js: ACES, sRGB, sombras y el entorno; la cámara dentro del GLB en el celular y en la tele, con la cabeza de antes sumada
  assert.match(g3, /R\.toneMapping = T\.ACESFilmicToneMapping; R\.toneMappingExposure = POV0\.expo \|\| 1; R\.outputEncoding = T\.sRGBEncoding;/);
  assert.match(g3, /scene\.environment = AUTO\.entorno\(T, R\);/);
  assert.match(g3, /if \(POV && POV\.glb && povCam\(\)\) \{ cam\.rotation\.x \+= \(MIRA - \(POV\.mira \|\| 0\)\) \* D2R; if \(S\.velFx\) cam\.fov \+= dyn\.fovT; \}/, 'el celular: mira, curva, frenada, pianos y peralte');
  assert.match(g3, /var povBien = !!\(POV && POV\.glb && povCam\(\)\); if \(povBien\) \{ cam\.aspect = CW \/ CH; cam\.rotation\.x \+= \(MIRA - \(POV\.mira \|\| 0\)\) \* D2R; cam\.updateProjectionMatrix\(\); \}/, 'la tele (ronda 7: sin la v5 armada, corta al dron; gps-ronda7.test.js)');
  assert.match(g3, /if \(EST && POV\.aspecto\) cam\.fov = 2 \* Math\.atan\(Math\.tan\(\(POV\.fov \|\| 70\) \* D2R \/ 2\) \* POV\.aspecto \/ \(CW \/ CH\)\) \/ D2R;/, 'la tele: el ancho de la v5');
  assert.match(g3, /teleMide\(now\); teleAplica\(\); var prT = R\.getPixelRatio\(\);/, 'la toma a bordo de la tele, nítida: los escalones de la tele (hasta 1920 x 1080; gps-tele-nitida.test.js; antes 2x)');
  assert.match(g3, /var pc = POV\.cams && me\.col \? POV\.cams\[povNombre\(me\.col\)\] : null; vPov\.fromArray\(pc \? pc\.p : POV\.p\); ca\.localToWorld\(vPov\);/, 'la cámara de ese color (sin comentario que se trague el código)');
  // el volante del GLB gira como antes (celular: giroVolante; tele: giroTele, la curva más el −yaw × 4: ronda 7, gps-volante-r7.test.js)
  assert.match(g3, /if \(POV && POV\.glb\) povGiro\(color, giroVolante\(S\.steer\)\);/);
  assert.match(g3, /if \(POV && POV\.glb\) povGiro\(lh \? lh\.color : '#cccccc', giroTele\(leadQ\.yaw, KAP\[ki\]\)\);/);
  assert.match(pv, /pw = uVolC \+ volGira\(pw - uVolC, volPeso\(pw\) \* uVolG\);/);
  // la cabina hecha a mano nunca se ve en /gps; a bordo solo con el GLB v5 de ese color
  assert.match(g3, /POV = window\.GP_POV \|\| null;/);
  assert.match(g3, /function camOk\(n, sv, racing\) \{ if \(n === 'abordo' && window\.GPPov && !\(POV && POV\.glb\)\) return false;/);
  assert.match(g3, /if \(!povYo\(lc0\)\) \{ n = 'dron'; camS\.n = ''; \}/);
  assert.match(g3, /var quiero = cfA && cfA\.abordo != null \? q\.horse === cfA\.abordo/, 'el auto 0 (el rojo) también se puede elegir');
});

// gp-pov.js en un navegador de mentira: con los GLB caídos, listo(false) y sin GP_POV; si llegan tarde, listo(true) y GP_POV
// entero (el consejo, 22 dic: «que no quede a medias»)
test('/gps ronda 6: v5 con los GLB caídos (2D, la tele sin toma a bordo) y con los GLB tarde (pasa a la v5)', async () => {
  const corre = (modo) => new Promise((fin) => {
    const pend = []; const T = { Vector3: class { fromArray() { return this; } normalize() { return this; } }, Vector2: class {}, GLTFLoader: class { setMeshoptDecoder() {} load(u, ok, prog, mal) { pend.push({ u, ok, mal }); } } };
    const win = { THREE: T, MeshoptDecoder: {}, console };
    const ctx = vm.createContext({ window: win, document: {}, setTimeout, setInterval, clearInterval, Date, Math, Float32Array, console });
    vm.runInContext(pv0, ctx);
    const vistos = [];
    win.GPPov.cargar(T, (ok) => vistos.push([ok, !!win.GP_POV]), { propio: () => 'rojo' });
    setTimeout(() => {
      const urls = pend.map((x) => x.u);
      if (modo === 'caidos') pend.forEach((x) => x.mal());
      else pend.slice().forEach((x) => { const sc = { userData: {}, clone() { return { userData: {}, updateMatrixWorld() {}, traverse() {} }; }, updateMatrixWorld() {}, traverse() {} }; x.ok({ scene: sc }); });
      fin({ urls, vistos, pov: win.GP_POV, despues: pend.map((x) => x.u) });
    }, 50);
  });
  const pv0 = lee('public/gpsim/gp-pov.js');
  const a = await corre('caidos');
  assert.deepEqual(a.vistos, [[false, false]], 'GLB caídos: la 2D y sin GP_POV');
  // ronda 7: los rivales, recién con el propio llegado (con el propio caído, ni se piden)
  assert.deepEqual(a.urls, ['/img/gp/pov/auto-rojo-propio.glb'], `primero, solo su propio: ${a.urls}`);
  assert.deepEqual(a.despues, a.urls, 'propio caído: sin rivales');
  const b = await corre('llegan');
  assert.deepEqual(b.urls, ['/img/gp/pov/auto-rojo-propio.glb']);
  assert.equal(b.despues.length, 5, `con el propio llegado, su propio y los 4 rivales: ${b.despues}`);
  assert.ok(!b.despues.includes('/img/gp/pov/auto-rojo-rival.glb'));
  assert.deepEqual(b.vistos, [[true, true]], 'llegan: la v5');
  assert.ok(b.pov.glb.yo.rojo && b.pov.cams.rojo && b.pov.vol, 'GP_POV entero');
  // y la tele, sin GP_POV, no elige la toma a bordo (gp3d.js: camOk) y la cabina hecha a mano queda oculta
  assert.match(g3, /if \(n === 'abordo' && window\.GPPov && !\(POV && POV\.glb\)\) return false;/);
});

// Code 0 (22 dic, probando 262ef90): el aviso dijo «MATÍAS PASA A MATÍAS». Los 4 pilotos virtuales de /gps, con nombres de
// pila distintos entre sí y de los pilotos de verdad (con 40 personas en el público los nombres se repiten: 16 nombres)
test('/gps ronda 6: los pilotos con nombres de pila distintos (nunca «MATÍAS PASA A MATÍAS»)', { timeout: 120000 }, async () => {
  const { startServer } = require('../helpers');
  const srv = await startServer({ env: { GPS_PUBLICO: '40', GPS_PAUSA_MS: '60000' } });
  try {
    const prim = (n) => String(n || '').trim().split(/\s+/)[0];
    let vistas = 0;
    for (let k = 0; k < 12; k++) {
      await srv.admin.post('/gps/api/gps/otra');
      const st = await srv.admin.get('/gps/api/carrera/host');
      const nombres = (st.horses || []).filter((h) => h.name).map((h) => prim(h.name));
      assert.equal(nombres.length, 5, JSON.stringify(st.horses));
      assert.equal(new Set(nombres).size, 5, `nombres de pila repetidos: ${nombres.join(', ')}`);
      assert.ok(nombres.includes('COTE')); vistas++;
    }
    assert.equal(vistas, 12);
  } finally { await srv.stop(); }
  assert.match(lee('gp-prueba.js'), /await host\('riders'\);\n {6}pilotosDistintos\(\);/);
});

// Code 0 (22 dic): «la cabina hecha a mano no puede aparecer NUNCA en /gps, tampoco como respaldo, porque Cote la rechazó».
// Si el GLB v5 no carga: el celular en 2D y la tele con el dron o la aérea, nunca a bordo. Esta prueba falla si vuelve el
// código de esa cabina (las manos, los brazos, los espejos de los lados, el tablero con la pantallita, el capó y la tina)
test('/gps: la cabina hecha a mano no existe (ni de respaldo)', () => {
  const dir = path.join(ROOT, 'public/gpsim');
  const js = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, lee(`public/gpsim/${f}`)]);
  const prohibido = [/function manos\(/, /function brazos\(/, /function cabinaAutito\(/, /function cabina\(/, /function escalaCabina\(/, /function tablero\(/, /function espejos\(/,
    /function manoGLB\(/, /function manga\(/, /function sombraMano\(/, /var MANO_LADO/, /var GUANTE/, /var MANO = /, /\bme\.hands\b/, /\.hands\./, /mano-(der|izq)\.glb/,
    /op\.cabina/, /\{ cabina: true \}/, /var lcam = /, /var rcam = /, /var FF = \{ capot/];
  for (const [f, src] of js) for (const re of prohibido) assert.doesNotMatch(src, re, `${f}: ${re}`);
  assert.doesNotMatch(lee('public/gpsim/gp-auto3d.js'), /function sinCabeza\(/, 'sin el auto sin cabeza de la cabina hecha a mano (el de la v5 está en gp-pov.js)');
  for (const f of ['mano-der.glb', 'mano-izq.glb']) assert.ok(!fs.existsSync(path.join(dir, 'img', f)), `sin ${f}`);
  // sin el GLB v5: la tele nunca a bordo; el propio auto, sin capa de cabina (solo la cámara de atrás)
  assert.match(g3, /function camOk\(n, sv, racing\) \{ if \(n === 'abordo' && window\.GPPov && !\(POV && POV\.glb\)\) return false;/);
  assert.match(g3, /if \(gl\.userData\.glb\) g\.add\(modelo\(col, gl, 3\)\);/);
  // el volante del GLB gira con giroVolante (ronda 7: a fondo 0,9 rad, los guantes siguen el aro y no salen del cuadro)
  assert.match(g3, /var VOL_GIRO = 0\.9; var VOL_MAX = 0\.9;/);
  // con la cámara de atrás (capa 3) el propio se ve entero, con su cabeza (sistemas, 22 dic)
  assert.match(g3, /m3\.traverse\(function \(o\) \{ if \(o\.isMesh\) \{ o\.layers\.set\(3\); o\.castShadow = false; \} \}\);/);
  // un celular lento: primero la sombra (1024, después apagada) y recién después la resolución (sistemas, 22 dic)
  assert.match(g3, /setQ: function \(q\) \{ if \(q === this\.q\) return; if \(q < this\.q && sombraBaja\(\)\) return;/);
});

// Cote (22 dic, por Code 0): «la grilla de largada nunca está sobre la meta; tiene que estar. Y tiene que haber más espacio
// entre los autos… Guíense con Mario Kart»; «¿Por qué pegada a la meta? Nunca es pegada a la meta»; «sin líneas de la pista.
// Como en la Fórmula 1»
test('/gps: la parrilla en la recta, 1,25 largos detrás de la meta, 2 filas, 1,75 largos entre puestos; el asfalto sin líneas', () => {
  const X = require('../../gps/gp-sintap.js'); const L = F.GP_LARGO;
  const p = X.parrilla([4, 2, 0, 1, 3]);
  assert.deepEqual(p.map((x) => x.pos), [1, 2, 3, 4, 5]);
  assert.ok(Math.abs(-p[0].adv - L * 1.75) < 0.02, `el centro de la pole a 1,25 + 0,5 largos de la meta (${p[0].adv})`);
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(p[i - 1].adv - p[i].adv - L * 1.75) < 0.02, `1,75 largos entre P${i} y P${i + 1}`);
  assert.ok(p.every((x, i) => x.lat === F.gpCarrilLat(i % 2 ? 2 : 1)), '2 filas: los impares adentro, los pares afuera');
  // el plano: los mismos puestos en metros
  const pl = JSON.parse(lee('public/gpsim/gp-plano.json')); const par = pl.parrilla; const La = pl.auto.largo;
  assert.ok(Math.abs(par.narizPole - 1.25 * La) < 0.01 && Math.abs(par.entrePuestos - 1.75 * La) < 0.01);
  par.puestos.forEach((x, i) => { assert.ok(Math.abs(x.atrasDeLaMeta - (1.25 * La + La / 2 + i * 1.75 * La)) < 0.01); assert.ok(Math.abs(x.f - (1 - x.atrasDeLaMeta / pl.pista.vuelta)) < 1e-3); });
  const m = (lee('public/gpsim/gp-plano.js').match(/var DATOS = (\{.*?\});\n/s) || [])[1]; assert.deepEqual(JSON.parse(m).parrilla, par, 'gp-plano.js igual al .json');
  const metros = (x) => x * (pl.pista.vuelta / 250);
  assert.ok(Math.abs(metros(-p[0].adv) - par.puestos[0].atrasDeLaMeta) < 0.2, 'servidor y plano: el mismo lugar');
  // los cajones y los números pintados en el 3D; sin líneas de carriles en el 3D, el tablero y el celular
  assert.match(g3, /add\(mergeAll\(cajG\), cajM\)\.name = 'parrCajones';/);
  assert.match(g3, /nMe\.name = 'parrNum';/);
  assert.match(g3, /var SIN_LINEAS = true;/); assert.match(g3, /for \(var l = 1; l < nC && !SIN_LINEAS; l\+\+\) \{/); assert.match(g3, /for \(q = 0; q < nH && !SIN_LINEAS; q\+\+\) \{/);
  assert.match(ui, /for \(let i = 1; i < 4 && !window\.__gps; i\+\+\) \{ const inset = \(T \* i\) \/ 4;/);
  assert.doesNotMatch(ui, /band\(a, b, -1 \+ 0\.5 \* l - 0\.012/, 'el celular 2D sin las rayas');
  assert.equal(pl.pista.lineasPintadas, false);
});

// La largada escalonada no regala tiempo (Cote por Code 0): la vuelta y la torre cuentan desde la línea de meta, no desde
// la parrilla: el primer lazo de cada uno es su cruce de la meta y la vuelta 1 se mide desde ahí
test('/gps: con la parrilla más larga, el cronometraje y la torre cuentan desde la línea', () => {
  carreraSim(({ s, H, drive, paso }) => {
    for (let k = 0; k < 900 && s.phase === 'race'; k++) { paso(100); drive('a', 1, -0.25); drive('b', 1, 0.25); drive('c', 1, 0.75); }
    const run = s.run;
    for (const t of ['a', 'b', 'c']) {
      const h = H(t); const tm = run.tm[h]; const adv = run.adv[h] || 0;
      assert.ok(adv < 0, `${t} larga detrás de la meta (${adv})`);
      assert.ok(tm.lz[0] > run.start, `${t}: el lazo 0 es su cruce de la meta, después de la largada`);
      if (tm.lz[10] != null) assert.ok(tm.best <= tm.lz[10] - tm.lz[0], `${t}: la vuelta 1 se mide desde su cruce de la meta`);
    }
  });
});

// Code 0 (22 dic): «misma altura de cámara, mismo campo de visión y volante centrado» en los cinco colores. Sin renderizar: el
// centro del aro (POR_COLOR.vol.c) proyectado con la cámara de cada color (p, mira 30°, el lente de la v5, el mismo ancho de
// imagen en el celular y en la tele) queda al centro del cuadro (±3 %) y a la altura del del rojo (±12 %)
test('/gps v5: el volante centrado y a la misma altura en los cinco colores (celular y tele)', () => {
  const vm = require('vm'); const win = {}; vm.runInNewContext(lee('public/gpsim/gp-pov.js'), { window: win, self: win });
  const G = win.GPPov; const D2R = Math.PI / 180; const C = G.CAM;
  const mide = (cn, asp) => {
    const P = G.POR_COLOR[cn]; const m = C.mira * D2R; const hf = 2 * Math.atan(Math.tan(C.fov * D2R / 2) * C.aspecto); const vf = 2 * Math.atan(Math.tan(hf / 2) / asp);
    const f = [0, -Math.sin(m), Math.cos(m)], u = [0, Math.cos(m), Math.sin(m)], r = [1, 0, 0]; const d = P.vol.c.map((x, i) => x - P.p[i]);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const z = dot(d, f);
    assert.ok(z > 0, `${cn}: el aro delante de la cámara`);
    return { x: (1 + dot(d, r) / z / Math.tan(hf / 2)) / 2, y: (1 - dot(d, u) / z / Math.tan(vf / 2)) / 2 };
  };
  assert.deepEqual(G.COLORES, ['rojo', 'celeste', 'verde', 'amarillo', 'morado']);
  for (const [nom, asp] of [['celular', 844 / 390], ['tele', 16 / 9]]) {
    const R = mide('rojo', asp);
    for (const cn of G.COLORES) {
      const M = mide(cn, asp);
      assert.ok(Math.abs(M.x - 0.5) <= 0.03, `${nom} ${cn}: el volante centrado (${M.x.toFixed(3)})`);
      assert.ok(Math.abs(M.y / R.y - 1) <= 0.12, `${nom} ${cn}: el centro del volante a la altura del del rojo (${M.y.toFixed(3)} y ${R.y.toFixed(3)})`);
    }
  }
  // el celeste (Code 0, 22 dic): más atrás y más arriba que en bf28835 (z −0,08: con −0,09, la de la rama de la parrilla, el borde de abajo de la tele muestra la placa del pecho), sin el cuello delante de la cámara
  assert.deepEqual(G.POR_COLOR.celeste.p, [0, 0.02, -0.08]); assert.equal(G.POR_COLOR.celeste.corte, -0.07);
});
