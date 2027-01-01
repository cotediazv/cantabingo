// Las 500 Millas: la llama azul del turbo (Cote, 1 ene: «Lo único sí, que hay que agregarle a los autos ese color azul que le
// sale eh, cuando el público les carga el turbo»; «recuerda que debe cambiar en la vista del GC, en la vista del tablero, que
// es la transmisión de la carrera en vivo»). Mientras el turbo del público está encendido (`batOn` de cada auto, lo que leen
// las pantallas), el auto lleva la llama azul del tráiler: en la vista 3D (gp-auto3d.js, la transmisión del tablero y los
// rivales del celular del piloto), en el dibujo 2D (el GC de OBS y la tele sin 3D) y, a bordo, los bordes azules.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { startServer } = require('../helpers');
const { GP_TURBO_MS } = require('../../gp-fisica.js');
const { PREGUNTAS } = require('../../gpt/trivia.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const ENV = { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '400', CARRERA_CLAS_MAX_MS: '600', CARRERA_CLAS_TOPE_MS: '400',
  CARRERA_TRIVIA_MS: '300', GPT_SIM_TRIVIA: '0', CARRERA_DES_CICLO_MS: '700', CARRERA_DES_ANTES_MS: '100', CARRERA_MODO: 'gp' };

test('el turbo del público encendido se ve en el estado de cada auto (batOn) mientras dura, y se apaga al terminar', async () => {
  const srv = await startServer({ env: ENV });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) ps.push(await srv.join(sid, n, 'PRUEBA'));
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    const get = () => srv.admin.get('/api/carrera/host');
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, topeSeg: 120 } });
    await host('inscribir', { on: true }); for (const p of ps.slice(0, 5)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    await host('open'); st = await host('practica', { forzar: 1 });
    for (let i = 0; i < 40 && st.phase !== 'bets'; i++) { await wait(100); st = await get(); }
    await host('clasif', { forzar: 1 }); st = await host('clasifstop');
    for (let i = 0; i < 40 && !(st.phase === 'bets' && st.gp.next === 'carrera'); i++) { await wait(100); st = await get(); }
    st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50);
    const pil = st.horses.map((h) => h.token); const p = ps.find((x) => !pil.includes(x.token));
    const iv = setInterval(() => { for (const t of pil) srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0 }).catch(() => null); }, 150);
    try {
      let prev = 0; let h = null;
      for (let k = 0; k < 3; k++) { // 3 correctas: batería llena y turbo
        for (let i = 0; i < 60 && !(st.gp.des && st.gp.des.n > prev && st.now >= st.gp.des.at); i++) { await wait(50); st = await get(); }
        const d = st.gp.des; prev = d.n; const ok = d.alts.indexOf(PREGUNTAS.find((q) => q.p === d.q).ok);
        const r = await srv.ok('POST', '/api/carrera/des', { sid, token: p.token, n: d.n, alt: ok }); if (r.h != null) h = r.h;
        for (let i = 0; i < 40; i++) { await wait(50); st = await get(); if (!st.gp.des || st.gp.des.n !== d.n || (st.gp.desR && st.gp.desR.n === d.n)) break; }
      }
      for (let i = 0; i < 20 && !st.horses.find((x) => x.horse === h).batOn; i++) { await wait(100); st = await get(); }
      const car = st.horses.find((x) => x.horse === h);
      assert.equal(car.batOn, true, 'con el turbo encendido, batOn (la llama azul en las pantallas)');
      assert.ok(st.horses.filter((x) => x.horse !== h).every((x) => !x.batOn), 'los otros autos, sin llama');
      // lo mismo lee el público (GC de OBS y tablero leen el estado de la carrera)
      const pubSt = await srv.ok('GET', `/api/carrera?sid=${sid}`); const pc = (pubSt.horses || []).find((x) => x.horse === h);
      if (pc) assert.equal(pc.batOn, true, 'también en el estado público');
      await wait(GP_TURBO_MS + 400); st = await get();
      assert.equal(st.horses.find((x) => x.horse === h).batOn, false, 'al terminar el turbo, sin llama');
    } finally { clearInterval(iv); }
  } finally { await srv.stop(); }
});

// three.js real en Node (sin WebGL: solo arma los objetos) con un lienzo de mentira para las texturas
const conThree = () => {
  const ctx2d = new Proxy({}, { get: (o, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  const document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }) };
  const sb = { document, console, window: null, self: null, navigator: { userAgent: 'node' } }; sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(lee('public/vendor/three.min.js'), sb); vm.runInContext(lee('public/gp-auto3d.js'), sb);
  return sb;
};

test('gp-auto3d.js: la llama azul aparece con el turbo encendido, tiembla, se esconde al apagarse y es liviana (sin luces)', () => {
  const W = conThree(); const T = W.THREE; const A = W.GPAuto3D;
  const car = A.crear(T, A.COLORES.celeste, { procedural: true });
  A.turbo(car, 0.5, 1000, false);
  assert.ok(!car.getObjectByName('llamaTurbo'), 'sin turbo encendido, no se arma la llama (con la batería a medias tampoco)');
  A.turbo(car, 1, 1000, true);
  const ll = car.getObjectByName('llamaTurbo'); assert.ok(ll && ll.visible, 'con el turbo encendido, la llama');
  let luces = 0; let sprites = 0; let planos = 0; ll.traverse((o) => { if (o.isLight) luces++; if (o.isSprite) sprites++; if (o.isMesh && !o.isSprite) planos++; });
  assert.equal(luces, 0, 'sin luces dinámicas (no cambia los shaders de la escena)');
  assert.ok(sprites >= 15 && sprites <= 40, `piezas de la llama: ${sprites}`); assert.equal(planos, 2, 'la luz azul en el asfalto y la estela');
  ll.traverse((o) => { if (o.material) { assert.equal(o.material.blending, T.AdditiveBlending, 'aditiva'); assert.equal(o.material.depthWrite, false); } });
  // azul: el núcleo celeste y el resto azul (más azul que rojo y verde)
  const cols = []; ll.traverse((o) => { if (o.isSprite) cols.push(o.material.color); });
  assert.ok(cols.every((c) => c.b > c.r && c.b >= c.g), 'todas las piezas son azules o celestes');
  // sale hacia atrás (-X del auto) y desde la turbina
  const tu = car.getObjectByName('turbo'); car.updateMatrixWorld(true); const pt = new T.Vector3(-0.12, 0, 0).applyMatrix4(tu.matrixWorld); assert.ok(pt.distanceTo(ll.position) < 1e-6, 'la llama parte en la boca de la turbina');
  const xs = []; ll.traverse((o) => { if (o.isSprite) xs.push(o.position.x); }); assert.ok(Math.min(...xs) < -4, 'la llama es larga (más de un auto)');
  // tiembla
  const esc = () => { const s = []; ll.traverse((o) => { if (o.isSprite) s.push(o.scale.x); }); return s.join(','); };
  const a = esc(); A.turbo(car, 1, 1037, true); assert.notEqual(esc(), a, 'la llama tiembla con la hora');
  // se apaga y vuelve sin rearmarse
  A.turbo(car, 0, 1100, false); assert.equal(ll.visible, false, 'al apagarse el turbo, la llama se esconde');
  A.turbo(car, 1, 1200, true); assert.equal(car.getObjectByName('llamaTurbo'), ll, 'y vuelve la misma (no se arma de nuevo)');
  // el modo liviano: menos piezas
  A.turbo(car, 1, 1300, true, true); let sl = 0; car.getObjectByName('llamaTurbo').traverse((o) => { if (o.isSprite) sl++; });
  assert.ok(sl < sprites && sl <= 12, `en el modo liviano, menos piezas (${sl})`);
  // con la llamada de antes (sin el 4.º dato) sigue como siempre, sin llama
  const c2 = A.crear(T, A.COLORES.rojo, { procedural: true }); A.turbo(c2, 1, 0); assert.ok(!c2.getObjectByName('llamaTurbo'));
});

test('las pantallas le pasan el turbo encendido: tablero 3D (todas las cámaras), GC de OBS (2D), a bordo y rivales del piloto', () => {
  const g3 = lee('public/gp3d.js'); const ui = lee('public/carrera-ui.js'); const css = lee('public/gp-vivo.css');
  // 3D: la tele del tablero (estadio) y los rivales del celular del piloto (render)
  assert.match(g3, /function turboOn\(h\) \{ return !!\(h && h\.batOn\); \}/);
  assert.match(g3, /AUTO\.turbo\(c\.cur, q\.lvl != null \? q\.lvl : turboNivel\(h\), now, q\.tu != null \? !!q\.tu : turboOn\(h\), perf\.lite\)/);
  assert.match(g3, /AUTO\.turbo\(c\.cur, turboNivel\(h\), now, turboOn\(h\), perf\.lite \|\| minOn\)/);
  assert.match(ui, /tu: st\.phase === 'race' && !!d\.h\.batOn \? 1 : 0 \}\)\);/, 'la lista de autos de la transmisión lleva el turbo encendido');
  assert.match(ui, /rank: q\.rank, lvl: q\.lvl, tu: q\.tu \}\)\) \}\);/, 'y la repetición de los choques');
  assert.match(ui, /rank: a\.rank, lvl: a\.lvl, tu: a\.tu \}; \}\);/);
  // 2D: el GC de OBS y la tele sin 3D
  assert.match(ui, /tu: st\.phase === 'race' && g\.gp && !!h\.batOn, star:/);
  assert.match(ui, /const gpTurboLlama = \(x, h, L, suelo\) =>/);
  assert.match(ui, /if \(o\.tu\) \{ gpTurboLlama\(ctx, h, sp\.L, true\);/);
  // a bordo en la tele: los bordes azules (sin inset:)
  assert.match(ui, /tuEl\.className = 'cr-tvturbo'/);
  assert.match(css, /#cr \.cr-tv \.cr-tvturbo \{ position: absolute; z-index: 1; top: 0; right: 0; bottom: 0; left: 0; pointer-events: none;/);
  // el dibujo 2D de la llama corre sin errores en un lienzo de mentira
  const src = ui.slice(ui.indexOf('  const gpTurboLlama = '), ui.indexOf('  const carSprites = {};'));
  let llamadas = 0; const x = new Proxy({}, { get: (o, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => { llamadas++; }), set: () => true });
  const f = new Function('GP_FRL', `${src}; return gpTurboLlama;`)(40);
  for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { f(x, h, 30, true); f(x, h, 30, false); }
  assert.ok(llamadas > 50);
});
