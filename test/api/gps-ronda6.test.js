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

test('/gps ronda 6 (Code 0, 1): una sola tela para el buzo y los brazos, la misma en la cabina (celular y tele) y en el conejo de la tele', () => {
  assert.ok(A && A.tela && A.TELA && A.TELA_GLSL, 'gp-auto3d.js da la tela del buzo');
  // la tela de la cabina (mangas, su vivo, piernas, franja y rodillera): Lambert sin brillo, con la luz de la tela
  const m = A.tela(T, '#ffffff'); assert.equal(m.tipo, 'lambert'); assert.equal(m.customProgramCacheKey(), 'gpTela');
  const sh = compila(m); assert.ok(sh.fragmentShader.startsWith(A.TELA_GLSL), 'la luz de la tela'); assert.match(sh.fragmentShader, /outgoingLight = gpTela\(diffuseColor\.rgb, normal\);\n#include <output_fragment>/);
  assert.deepEqual(A.tela(T).color, new T.Color(A.TELA.blanco), 'el blanco de la tela');
  // el conejo del GLB (la tele por fuera y los espejos): lo blanco del buzo con la MISMA luz de tela y el MISMO blanco
  const nm = new T.MeshPhongMaterial({ color: '#ffffff' }); A.buzo(T, nm, 'rojo'); const s2 = compila(nm);
  assert.ok(s2.fragmentShader.includes(A.TELA_GLSL), 'la misma función de la tela'); assert.match(s2.fragmentShader, /if \(gpT > 0\.5\) outgoingLight = gpTela\(gpS > 0\.5 \|\| gpB < 0\.5 \? diffuseColor\.rgb : uGpTela, normal\);/);
  const tc = s2.uniforms.uGpTela.value.a; const tb = new T.Color(A.TELA.blanco); assert.deepEqual(tc, [tb.r, tb.g, tb.b], 'el blanco de la tela, el mismo');
  assert.match(A.TELA_GLSL, /^vec3 gpTela\(vec3 c, vec3 n\) \{ vec3 L = normalize\(vec3\(0\.3, 0\.75, 0\.6\)\); return c \* min\(1\.0, 0\.72 \+ 0\.32 \* max/, 'mate: sin especular ni cielo; la luz va con la cámara (no cambia con el rumbo)');
  // en gp3d.js (el mismo archivo hace la cabina del celular y la de la tele): todo el buzo sale de AUTO.tela
  assert.match(g3, /var TL = AUTO && AUTO\.tela; var wM = TL \? AUTO\.tela\(T, '#ffffff'\)/, 'las mangas');
  assert.match(g3, /var sT = TL \? AUTO\.tela\(T, CJ\.casco\) : gM;/, 'el vivo de la manga'); assert.match(g3, /Math\.PI \* 0\.1\)\.translate\(0, 0\.5, 0\), sT, par\);/);
  assert.match(g3, /var fL = AUTO && AUTO\.tela \? AUTO\.tela\(T, CJ\.casco\) : fM;/, 'la franja y la rodillera de la pierna');
  assert.match(g3, /var bla = AUTO && AUTO\.tela \? AUTO\.tela\(T\) : phong\('#f4f5f8', 40, 0\.22\);/, 'la pierna');
  assert.match(g3, /if \(car\.hands\.sT !== car\.hands\.gM\) car\.hands\.sT\.color\.set\(cV\); if \(car\.hands\.fL !== car\.hands\.fM\) car\.hands\.fL\.color\.set\(cV\);/, 'del color de cada equipo');
  assert.match(g3, /if \(mt\.map && mt\.userData\.gp\) \{ if \(AUTO\.buzo\) AUTO\.buzo\(T, nm,/, 'el conejo de la tele pasa por la misma tela');
});

const carreraSim = (fn) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' } };
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp' } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
    const H = (t) => s.riders.find((r) => r.token === t).horse;
    const drive = (tok, th, lat) => call('POST /api/carrera/drive', { sid: 'S', token: tok, sen: 1, th, br: 0, lat, paso: 'listo' });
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
      let g0 = 0; tab.slice(1).forEach((x) => { if (x.gap == null) return; assert.ok(x.gap >= g0, `la torre crece: ${tab.map((y) => y.gap)}`); g0 = x.gap; });
      tab.forEach((x, i) => { if (!i || x.lv >= 1) return; if (x.gap != null) medidos++; if (x.gap == null && !x.det && medidos > 0 && s.run.gapK && s.run.gapK[x.h] != null) nulos++; if (x.det === 0) vistos++; });
    }
    assert.ok(medidos > 10 && vistos > 10, `hubo diferencias medidas (${medidos})`);
    assert.equal(nulos, 0, 'el que corre y ya tuvo diferencia nunca vuelve a «—»');
  });
  // y la regla del servidor, directo: sin intervalo nuevo, la última conocida; detenido o sin partir, nada (la raya)
  const srv = lee('gps/carrera.js');
  assert.match(srv, /const det = now < startOf\(run, b\.h\) \|\| \(!run\.reach\[b\.h\] && velOf\(s, x\.r, now\) < GAP_DET\); b\.det = det \? 1 : 0;/);
  assert.match(srv, /if \(b\.gap != null\) \{ mem\[b\.h\] = b\.gap; return; \}\n {8}if \(det \|\| mem\[b\.h\] == null\) return;/);
  assert.match(srv, /b\.gap = Math\.round\(Math\.min\(Math\.max\(mem\[b\.h\], lo\), hi\)\);/, 'sin romper el orden: la torre siempre crece');
  // la torre: la raya solo con det; sin diferencia aún y corriendo, nada
  assert.match(ui, /else gap = x\.gap == null \? \(x\.det \|\| !window\.__gps \? '—' : ''\) : gpTvFmt\(x\.gap\);/);
});
