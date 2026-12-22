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
  assert.match(A.TELA_GLSL, /^vec3 gpTela\(vec3 c, vec3 n\) \{ vec3 L = normalize\(vec3\(0\.3, 0\.75, 0\.6\)\); return c \* min\(1\.0, 0\.88 \+ 0\.14 \* max/, 'mate: sin especular ni cielo; la luz va con la cámara (no cambia con el rumbo)');
  // en gp3d.js (el mismo archivo hace la cabina del celular y la de la tele): todo el buzo sale de AUTO.tela
  assert.match(g3, /var TL = AUTO && AUTO\.tela; var wM = TL \? AUTO\.tela\(T, '#ffffff'\)/, 'las mangas');
  assert.match(g3, /var sT = TL \? AUTO\.tela\(T, CJ\.casco\) : gM;/, 'el vivo de la manga'); assert.match(g3, /Math\.PI \* 0\.1\)\.translate\(0, 0\.5, 0\), sT, par\);/);
  assert.match(g3, /var fL = AUTO && AUTO\.tela \? AUTO\.tela\(T, CJ\.casco\) : fM;/, 'la franja y la rodillera de la pierna');
  assert.match(g3, /var bla = AUTO && AUTO\.tela \? AUTO\.tela\(T\) : phong\('#f4f5f8', 40, 0\.22\);/, 'la pierna');
  assert.match(g3, /if \(car\.hands\.sT !== car\.hands\.gM\) car\.hands\.sT\.color\.set\(cV\); if \(car\.hands\.fL !== car\.hands\.fM\) car\.hands\.fL\.color\.set\(cV\);/, 'del color de cada equipo');
  assert.match(g3, /if \(mt\.map && mt\.userData\.gp\) \{ if \(AUTO\.buzo\) AUTO\.buzo\(T, nm,/, 'el conejo de la tele pasa por la misma tela');
});

const carreraSim = (fn, solo) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players0 = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' } }; const players = solo ? { [solo]: players0[solo] } : players0;
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp' } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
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
    let tres = 0; let iguales = 0; let cambios = 0; let prev = '';
    for (let k = 0; k < 2000 && s.phase === 'race' && !s.run.reach[H('a')]; k++) {
      // B y C se pasan una y otra vez (uno acelera más 7 s, después el otro), los dos detrás de A
      const t = k / 10; paso(100); drive('a', 1, -0.25); const fase = Math.floor(t / 7) % 2; drive('b', fase ? 0.85 : 0.5, 0.25); drive('c', fase ? 0.5 : 0.85, 0.75);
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
      const t = (tok) => { if (!s.riders.some((r) => r.token === tok)) return null; const h = H(tok); return s.run.reach[h] ? s.run.reach[h] - s.run.start : Infinity; };
      return { a: t('a'), b: t('b'), c: t('c'), golpes: S.hit };
    });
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
  assert.equal(SIM.GP_BOT_CURVA, 0.76);
  assert.match(lee('gps/simulador.js'), /const vc = vmax \* GP_BOT_CURVA \* G\.q;/);
});

test('/gps ronda 6: tras la meta el celular rueda como la tele; la vuelta de atraso escrita igual en todas las pantallas; podio y turbo', () => {
  const u = lee('public/gpsim/carrera-ui.js');
  // simracing 3: después de la meta, la velocidad y la distancia del servidor (gpRollV/gpRollD con la velocidad del cruce, vR)
  assert.match(u, /const h9 = window\.__gps && S\.fin \? \(\(pst && pst\.horses\) \|\| \[\]\)\.find\(\(h\) => h\.horse === myH\(\)\) : null;/);
  assert.match(u, /if \(h9\.v != null\) S\.v = h9\.v; S\.d \+= S\.v \* dt; S\.d \+= \(h9\.d - S\.d\)/);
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
  // la cámara aprobada (pov-v5.png), en unidades del GLB, y la luz
  assert.match(pv, /var CAM = \{ p: \[0, -0\.02, 0\], mira: 30, fov: 104, near: 0\.02, corte: -0\.015, cortaZ: -0\.36, expo: 0\.8, llave: 3, env: 1 \};/);
  assert.match(pv, /var DIR = '\/img\/gp\/pov\/';/);
  // una cámara por color (cada GLB tiene su base y su cámara; Code 0, 22 dic)
  assert.match(pv, /rojo: \{ base: 0\.405, p: \[0, -0\.02, 0\], corte: -0\.015 \}/);
  assert.match(pv, /celeste: \{ base: 0\.4547, p: \[0, 0\.01, 0\], corte: 0 \}/);
  assert.match(pv, /verde: \{ base: 0\.4166, p: \[0, -0\.035, 0\.05\], corte: -0\.025 \}/);
  assert.match(pv, /amarillo: \{ base: 0\.4529, p: \[0, -0\.03, -0\.02\], corte: -0\.02 \}/);
  assert.match(pv, /morado: \{ base: 0\.433, p: \[0, -0\.036, -0\.044\], corte: -0\.04 \}/);
  assert.match(g3, /var pc = POV\.cams && me\.col \? POV\.cams\[povNombre\(me\.col\)\] : null; vPov\.fromArray\(pc \? pc\.p : POV\.p\); ca\.localToWorld\(vPov\);/, 'la cámara de ese color (sin comentario que se trague el código)');
  assert.match(pv, /L\.setMeshoptDecoder\(dec\)/);
  assert.match(pv, /applyMatrix4\(M\)/, 'la cabeza se mide con matrixWorld (el GLB va cuantizado)');
  // los GLB livianos: aparte de los del juego en vivo, y nunca el de 12 MB
  const dir = path.join(ROOT, 'public/img/gp/pov');
  const glb = fs.readdirSync(dir).filter((f) => f.endsWith('.glb'));
  assert.ok(glb.length === 10, glb.join(', '));
  glb.forEach((f) => { assert.match(f, /^auto-(rojo|celeste|verde|amarillo|morado)-(propio|rival)\.glb$/); assert.ok(fs.statSync(path.join(dir, f)).size < 3e6, `${f} liviano`); });
  assert.ok(fs.existsSync(path.join(ROOT, 'public/vendor/meshopt_decoder.js')));
  // el celular: sin decodificador o sin el GLB, la vista 2D; la tele lo carga antes de crear su vista 3D
  assert.match(ui, /window\.GPPov\.cargar\(window\.THREE, \(ok\) => \{ if \(ok\) g5\(\); else gp3dSt = -1; \}\)/);
  assert.match(ui, /const gpv = \(\) => \{ const pv = \(\) => window\.GPPov\.cargar\(window\.THREE, \(\) => g3\(\)\);/);
  // gp3d.js: ACES, sRGB, sombras y el entorno; la cámara dentro del GLB en el celular y en la toma a bordo de la tele
  assert.match(g3, /R\.toneMapping = T\.ACESFilmicToneMapping; R\.toneMappingExposure = POV0\.expo \|\| 1; R\.outputEncoding = T\.sRGBEncoding;/);
  assert.match(g3, /scene\.environment = AUTO\.entorno\(T, R\);/);
  assert.match(g3, /if \(POV && povCam\(\)\) \{ if \(me\.hands\) me\.hands\.cab\.visible = false;/, 'el celular');
  assert.match(g3, /if \(POV && POV\.glb && povCam\(\)\) \{ if \(me\.hands\) me\.hands\.cab\.visible = false; cam\.aspect = CW \/ CH;/, 'la tele');
  assert.match(g3, /if \(!\(POV && POV\.glb\)\) espejos\(S\);/, 'sin los espejos de la cabina');
  assert.match(g3, /if \(me\.hands && !\(POV && POV\.glb\)\) \{ me\.hands\.vol\.rotation\.z/, 'sin los brazos de la tele');
});
