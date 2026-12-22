// /gps ronda 4 (consejo, 22 dic): la lista de 33 puntos (autito chocador en la tele, torre por etapa, diferencias medidas,
// aviso en una línea, podio, GC, celular a 19,5:9, el volante según la velocidad, los nombres de los virtuales…). Todo en
// las copias de /gps (gp-prueba.js, gps/, public/gpsim/): el juego en vivo no se toca (lo revisa gp-simulacion.test.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const g3 = lee('public/gpsim/gp3d.js');
const css = lee('public/gpsim/gps.css');
const srvJs = lee('gps/carrera.js');
// una línea «const nombre = …» de carrera-ui.js
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };
// un bloque de carrera-ui.js entre dos marcas
const bloque = (a, b) => { const i = ui.indexOf(a); const j = ui.indexOf(b, i); assert.ok(i >= 0 && j > i, `falta ${a}`); return ui.slice(i, j); };

test('/gps ronda 4 (A1): la tele del tablero lleva el autito chocador de cada monito en todas las cámaras', () => {
  // el modelo se rehace cuando el GLB termina de cargar (antes quedaba el de respaldo si la tele partía primero)
  assert.match(g3, /var glbYa = !!\(AUTO && AUTO\.numero && AUTO\.numero\(T, col\)\);/);
  assert.match(g3, /if \(car\.col === col && !\(glbYa && car\.cur && !car\.cur\.userData\.glbOk\)( && !\(povYa && car\.cur && !car\.cur\.userData\.povOk\))?\) return;/);
  assert.match(g3, /mm = car\.pool\[col\] = autoModel\(col, car\.own\); mm\.userData\.glbOk = glbYa;/);
  // gp-glb 34acfd7, 3ea5ccd y ba47a1a (buzo blanco con una franja por brazo y guantes de cuero oscuro)
  const a3 = lee('public/gpsim/gp-auto3d.js');
  assert.match(a3, /bool gpCuerpo\(vec3 q\)/, 'el buzo blanco parejo');
  assert.doesNotMatch(a3, /0\.096, 0\.158, 0\.16/, 'sin la franja de la pierna');
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) for (const k of ['frente', 'heroe', 'hoja', 'lado']) assert.ok(fs.existsSync(path.join(ROOT, `public/gpsim/img/gp-auto-${c}-${k}.png`)), `imagen ${c}-${k}`);
  assert.ok(!/['"]\/img\/gp-auto-/.test(ui) && !/['"]\/img\/gp-auto-/.test(lee('public/gpsim/gp-desafios.js')), 'las imágenes del autito, de la copia de /gps');
  // sin «GRAND PRIX» pintado en el pasto de la vista aérea (B5)
  assert.match(g3, /gpTx\.visible = !o\.sinLetrero;/);
  assert.match(ui, /estadio: true, sinLetrero: !!window\.__gps,/);
});

test('/gps ronda 4 (B3, B4): la torre según la etapa y sin diferencias inventadas', () => {
  const src = [linea('gpMs'), linea('gpSeg'), linea('gpLeadLap'), linea('gpTvFmt'), linea('gpGapCel'), bloque('  const gpTvFase = ', '  // ts: las horas')].join('\n');
  const { gpTvRows, gpTvHead } = new Function('esc', 'window', `${src}; return { gpTvRows, gpTvHead };`)((x) => x, { __gps: false });
  const horses = [0, 1, 2, 3, 4].map((h) => ({ horse: h, hname: `Equipo ${h}`, color: '#fff' }));
  // práctica: «PRÁCTICA», el mejor tiempo de cada uno y la diferencia con el primero
  let st = { phase: 'race', horses, gp: { fase: 'practica', tab: [{ h: 2, pos: 1, best: 14103 }, { h: 0, pos: 2, best: 14250 }, { h: 1, pos: 3, best: 0 }] } };
  assert.equal(gpTvHead(st), 'PRÁCTICA');
  let r = gpTvRows(st); assert.equal(r[0].gap, '0:14.103'); assert.equal(r[0].dif, ''); assert.equal(r[1].dif, '+0.147'); assert.equal(r[2].gap, '—');
  // clasificación: con la diferencia con la pole, solo con la vuelta hecha
  st = { phase: 'race', horses, gp: { fase: 'clas', tab: [{ h: 3, pos: 1, st: 'listo', cur: 3067 }, { h: 4, pos: 2, st: 'listo', cur: 3138 }, { h: 0, pos: 3, st: 'pista', cur: 1500 }] } };
  assert.equal(gpTvHead(st), 'CLASIFICACIÓN');
  r = gpTvRows(st); assert.equal(r[1].dif, '+0.071'); assert.equal(r[2].gap, '—');
  // parrilla: el orden de largada, sin diferencias ni «VUELTA»
  st = { phase: 'bets', horses, gp: { fase: 'parrilla', clas: { order: [3, 4, 0, 1, 2] } } };
  assert.equal(gpTvHead(st), 'PARRILLA');
  r = gpTvRows(st); assert.deepEqual(r.map((x) => x.h), [3, 4, 0, 1, 2]); assert.ok(r.every((x) => !x.gap && !x.dif));
  // /gps ronda 5 (diseñador, punto 1): en /gps la pole va en la torre con su tiempo y el resto con la diferencia de la clasificación
  const gps = new Function('esc', 'window', `${src}; return { gpTvRows };`)((x) => x, { __gps: true });
  st = { phase: 'bets', horses, gp: { fase: 'parrilla', clas: { order: [3, 4, 0, 1, 2], t: { 3: 15719, 4: 16420, 0: 16954, 1: 0, 2: 18083 } } } };
  r = gps.gpTvRows(st); assert.deepEqual(r.map((x) => x.gap), ['POLE', '+0.701', '+1.235', '—', '+2.364']); assert.equal(r[0].dif, '0:15.719');
  // antes de la largada, nada de «VUELTA 1/3» ni «LÍDER»
  for (const s0 of [{ phase: 'bets', horses, gp: { fase: '' } }, { phase: 'lobby', horses, gp: {} }]) { assert.doesNotMatch(gpTvHead(s0), /VUELTA/); assert.ok(gpTvRows(s0).every((x) => !/Líder/.test(x.gap))); }
  // la carrera: «VUELTA n/3», «+N V» con vueltas de atraso y «—» si el intervalo no se midió (nunca +0.000)
  st = { phase: 'race', horses, cfg: { vueltas: 3 }, gp: { fase: 'carrera', laps: 3, tab: [{ h: 0, pos: 1, lap: 2, gap: null }, { h: 1, pos: 2, lap: 2, gap: 728 }, { h: 2, pos: 3, lap: 2, gap: null }, { h: 3, pos: 4, lap: 1, lv: 1, gap: null }] } };
  assert.equal(gpTvHead(st), 'VUELTA 2/3');
  r = gpTvRows(st); assert.deepEqual(r.map((x) => x.gap), ['Líder', '+0.728', '—', '+1 V']);
  assert.ok(!r.some((x) => /\+0\.000/.test(x.gap)));
});

test('/gps ronda 4 (B4, D23): el servidor no inventa intervalos y calcula la hora real del cruce', () => {
  // la torre del servidor: con vueltas de atraso, sin diferencia; sin intervalo medido, null (no el del auto de adelante)
  assert.match(srvJs, /if \(b\.lv >= 1\) \{ b\.gap = null; b\.int = null; continue; \}/);
  assert.match(srvJs, /const iv = b\.int != null && b\.int > 0 \? b\.int : null; b\.int = iv;/);
  // dos autos que cruzan en la misma revisión de 250 ms: horas distintas, en orden, según lo que pasó cada uno
  const { crucePreciso } = require('../../gps/carrera.js');
  const reach = {};
  reach[0] = crucePreciso(10000, 2.4, 16, reach); // pasó 2,4 toques a 16 por segundo: cruzó 150 ms antes
  reach[1] = crucePreciso(10000, 0.8, 16, reach); // pasó 0,8: cruzó 50 ms antes
  assert.equal(reach[0], 9850); assert.equal(reach[1], 9950);
  assert.ok(reach[1] - reach[0] >= 1, `el 2.º nunca a +0.0: ${reach[1] - reach[0]} ms`);
  assert.equal(crucePreciso(10000, 99, 16, {}), 9750, 'como mucho la revisión (250 ms)');
  assert.equal(crucePreciso(10000, 0.1, 16, { 0: 9999.5 }), 10000.5, 'siempre después de los que ya cruzaron');
  // las diferencias con milésimas, como en la torre; y «+N V» o «No terminó»
  const gpGapCel = new Function('window', `${linea('gpGapCel')}\nreturn gpGapCel;`)({ __gps: true });
  const l = { order: [{ t: 60000 }, { t: 60050 }, { t: 0, lv: 1 }, { t: 0, lv: 0 }] };
  assert.equal(gpGapCel(l, 1), '+0.050 s'); assert.equal(gpGapCel(l, 2), 'No terminó · +1 vuelta', 'sin cruzar la meta, «No terminó» y la vuelta de atraso (Code 0, ronda 6)'); assert.equal(gpGapCel(l, 3), 'No terminó');
  const gpGapTxt = new Function('window', `${linea('gpSeg')}\n${linea('gpGapTxt')}\nreturn gpGapTxt;`)({ __gps: true });
  assert.equal(gpGapTxt({ gap: null }), '—'); assert.equal(gpGapTxt({ gap: 12345 }), '+12.345'); assert.equal(gpGapTxt({ lv: 2, gap: 5 }), '+2 vueltas'); assert.equal(gpGapTxt({ lv: 1 }), '+1 vuelta'); // (ronda 6, diseñador 1)
});

test('/gps ronda 4 (B2, B5, B6, B7, B9, E33): la composición del tablero', () => {
  // la torre fuera de la imagen (a la izquierda) y el semáforo dentro de la transmisión, sin tapar el QR
  assert.match(ui, /const GPS_TORRE = 0\.74;/);
  assert.match(css, /#cr\.gps-comp > \.cr-tv \.cr-tvt \{ left: auto; right: calc\(100% \+ var\(--gps-gap, 2vh\)\); top: 0; \}/);
  assert.match(css, /#cr\.gps-comp \.cr-count \{ position: fixed; left: var\(--gps-tx\); top: var\(--gps-ty\); width: var\(--gps-tw\); height: var\(--gps-th\);/);
  // el aviso en una línea, con la letra más grande que cabe
  assert.match(css, /#cr\.gp3dtv\.gps-comp \.gpt-st \{ display: block; white-space: nowrap;/);
  const gpsFit = new Function(bloque('  const gpsFit = ', '  const gpTvFmt') + '; return gpsFit;')();
  const el = { innerHTML: 'x', clientWidth: 600, clientHeight: 50, style: {}, get scrollWidth() { return parseFloat(this.style.fontSize) * 22; } };
  gpsFit(el); assert.ok(el.scrollWidth <= el.clientWidth + 1, `cabe en una línea: ${el.style.fontSize}`); assert.ok(parseFloat(el.style.fontSize) >= 22, 'con letra grande');
  // el aviso de la parrilla (antes quedaba el de la clasificación)
  assert.match(ui, /return '<b>🚦<\/b> Parrilla · largan en el orden de la clasificación';/);
  // el aviso de KRB Kids, en el pasto bajo la torre
  assert.match(css, /body\.gps-comp-on #kids-ad \{ left: var\(--gps-kx\); top: var\(--gps-ky\); bottom: auto;/);
});

test('/gps ronda 4 (B8, C15): el podio del tablero y del GC', () => {
  assert.match(ui, /return `<div class="gpr fin gps-pod"><small>Podio<\/small>/, '«Podio» sin repetir Grand Prix');
  assert.match(ui, /const resto = gpRows\(l\)\.split\('<\/li>'\)\.slice\(3\)/, 'la lista de abajo, solo del 4.º en adelante');
  assert.match(css, /#cr \.gpr\.gps-pod \.gpr-st\.p1 i \{ height: 12vh; \} #cr \.gpr\.gps-pod \.gpr-st\.p2 i \{ height: 8vh; \} #cr \.gpr\.gps-pod \.gpr-st\.p3 i \{ height: 6vh; \}/, 'escalones bien distintos');
  assert.match(ui, /const qrBox = \(\) => \(window\.__gps \? `<div class="cr-qr gps-qrt">\$\{qr\(joinUrl\(\)\)\}<p>Escanea el código QR <br>con tu celular<\/p><\/div>`/, 'el QR con su texto');
  // GC: confeti detrás del QR y el título, sin oscurecer, y el «1.º» grande sin el bloque vacío
  assert.match(css, /#crg\.gpf-on \.cr-in \{ z-index: 7; \}/);
  assert.match(css, /#crg \.gpf-hl \{ box-shadow: 0 0 3vh var\(--c\); height: calc\(25vh \+ 14vh \+ var\(--h, 3\) \* var\(--gpf-u\)\); \}/);
  assert.match(css, /#crg \.gpf-c\.win \.gpf-bar i \{ font-size: 6vh;/);
});

test('/gps ronda 4 (C10 a C14, C16): el GC sin duplicados ni bordes de otro color', () => {
  assert.match(css, /#crg\.gpm \.cr-count\.luces \{ top: 33vh; height: 16vh; \}/, 'el semáforo dentro del centro');
  assert.match(ui, /&& !\(window\.__gps && st\.horses\.length\); \/\/ \/gps \(consejo, 22 dic\): la parrilla con el mismo título y las mismas tarjetas/, 'la parrilla como la carrera');
  assert.match(css, /#crg \.cr-in > \.gp-pole \{ animation-name: gpPoleGc; \}/, 'la pole, chica entre el título y las tarjetas');
  assert.match(css, /#crg \.cr-in > \.crg-top \.crg-pot \{ margin-left: auto; margin-right: 0; \}/, 'la fila de arriba hasta el borde de las tarjetas');
  assert.match(ui, /if \(g\.fase === 'clas'\) return window\.__gps \? 'Clasificación' : /, '«vuelta lanzada» una sola vez');
  assert.match(srvJs, /kind === 'prac' \? '¡A probar el volante: sin choques ni puntos!'/, '«práctica libre» una sola vez y sin segundos contradictorios');
  assert.match(ui, /if \(window\.__gps && st\.gp && st\.gp\.fase === 'carrera'\) \{ const r = gpRowOf\(st, h\.horse\); return !r \|\| \(st\.run && st\.run\.start && snow\(\) < st\.run\.start\) \? '' : r\.st === 'meta' \? 'Meta' : r\.pos === 1 \? 'Líder' : gpGapTxt\(r\); \}/, 'la vuelta una sola vez: en la tarjeta, la diferencia');
  assert.match(css, /\.cr-rc\.gp\.fast, \.cr-rc\.gp\.last, \.cr-rc\.gp\.won, \.cr-rc\.gp\.turbo,[^{]*\{ box-shadow: none !important; \}/, 'sin borde de otro color');
});

test('/gps ronda 4 (D18, D19, D26): la franja de arriba del celular no se monta y los pedales no tapan el volante', () => {
  const src = bloque('  const gpPedX = ', '  window.__gpsBarra');
  const window = { __gps: true };
  const { gpsBarra, gpPedX } = new Function('window', `${src}; return { gpsBarra, gpPedX };`)(window);
  const ctx = { font: '', textAlign: '', fillText() {}, measureText(t) { const f = parseFloat(this.font.split(' ')[1]); return { width: t.length * f * 0.56 }; } };
  for (const W of [640, 779]) {
    for (const lap of ['Vuelta lanzada · ⏱ 0:14.103', 'Práctica · mejor 0:14.103', '🏁 Meta']) {
      const r = gpsBarra(ctx, W, { pos: 'P3/5', lap, kmh: 188, fase: 'clas' }, false);
      assert.ok(r.cx - r.wm / 2 >= r.a - 0.5 && r.cx + r.wm / 2 <= r.b + 0.5, `${W} «${lap}»: la velocidad no se monta (${JSON.stringify(r)})`);
    }
  }
  const p = gpPedX(779); assert.ok(p.bl + p.bw <= 779 * 0.38 && p.br >= 779 * 0.62, 'los pedales a los lados del volante');
  assert.match(ui, /x\.fillRect\(bl - 2, by - 2, bw \+ 4, bh \+ 4\); x\.fillRect\(br - 2, by - 2, bw \+ 4, bh \+ 4\);/, 'sin franja oscura sobre el volante');
  // 19,5:9 sin bandas negras: el video y la vista 3D del ancho de la pantalla
  assert.match(ui, /return window\.__gps \? Math\.round\(360 \* Math\.min\(2\.4, Math\.max\(16 \/ 9, a\)\)\) : 640;/);
  assert.match(g3, /setW: function \(w\) \{ w = Math\.round\(w\); if \(w === GW \|\| EST\) return; GW = w;/);
  assert.equal(Math.round(360 * (844 / 390)), 779);
  // en la clasificación, su lugar por tiempo y la diferencia (la pantallita del volante se quitó con la cabina hecha a mano)
  assert.match(ui, /if \(fase === 'clas'\) S\.pant = me1 && me1\.st === 'listo' \? \[`P\$\{me1\.pos\}`, me1\.gap \? `\+\$\{\(me1\.gap \/ 1000\)\.toFixed\(3\)\}` : 'POLE'\] : \['—', 'LANZADA'\];/);
});

test('/gps ronda 4 (D21, D22, D24, D25): diferencias medidas, el resultado del piloto y la pantalla completa', () => {
  assert.match(ui, /if \(go && \(gpsF === null \|\| gpsF === 'carrera'\)\)/, '▲/▼ solo en la carrera');
  assert.match(ui, /if \(me0 && gpsF !== null\) \{ if \(t1 && me0\.int != null && me0\.int > 0 && !me0\.lv\)/, 'solo con el intervalo medido');
  assert.match(ui, /else if \(gpsF !== null\) \{ \/\* sin la tabla, nada/, 'nunca una cuenta a ojo');
  // «Llegaste N.º · a +X.XXX s de <ganador>» y su mejor vuelta
  const pst = { me: { rider: { horse: 3 } }, horses: [], last: { order: [{ horse: 0, hname: 'Equipo Rojo', t: 60000 }, { horse: 1, t: 60100 }, { horse: 2, t: 60200 }, { horse: 3, t: 61234, best: 14103 }, { horse: 4, t: 0, lv: 1, best: 0 }] }, gp: {} };
  const det = new Function('pst', 'window', `${linea('gpMs')}\n${linea('gpGapCel')}\n${bloque('  const gpsDet = ', '  // Llegaste N.º')}\nreturn gpsDet;`)(pst, { __gps: true });
  assert.deepEqual(det(4), ['a +1.234 s de Equipo Rojo', 'Tu mejor vuelta: 0:14.103']);
  pst.me.rider.horse = 4; assert.equal(det(5)[0], 'No terminó · +1 vuelta'); // (ronda 6, Code 0)
  // «¡YA!» y «Espera el ¡YA!» con la misma hora del cuadro
  assert.match(ui, /else if \(vfs\) \{ const ms2 = myStart\(\) - snow\(\); S\.ms0 = ms2;/);
  assert.match(ui, /\(S\.ms0 != null \? S\.ms0 : myStart\(\) - snow\(\)\)/);
  // la pantalla completa no se sale por una pausa corta del sensor; en la práctica no dice «carrera»
  assert.match(ui, /else if \(Date\.now\(\) - gpVid\.deadAt > \(window\.__gps \? 15000 : 4000\)\) \{/);
  assert.match(ui, /f0 === 'practica' \? 'Vuelve a la práctica'/);
  // tras «Otra carrera», el volante cuenta solo cuando el celular ya está listo (no mientras pide «Activa el volante»)
  assert.match(srvJs, /on: \(b\.sen \|\| Number\(b\.th\) > 0\) && \(!b\.paso \|\| b\.paso === 'listo'\) \? 1 : 0/);
});

test('/gps ronda 4 (D29, D30): de lado según la velocidad y, tras la bandera, sigue rodando por fuera', () => {
  const window = {};
  const gpsLatTope = new Function('window', `${linea('GPS_MEDIO')}\n${linea('gpsLatTope')}\nreturn gpsLatTope;`)(window);
  assert.equal(gpsLatTope(0.5, 0), 0, 'quieto, no se corre de lado');
  const v = 40; const tope = (v * Math.tan((10 * Math.PI) / 180)) / 17.35;
  assert.ok(Math.abs(gpsLatTope(5, v) - tope) < 1e-9 && Math.abs(gpsLatTope(-5, v) + tope) < 1e-9, 'nunca más de v · tan(10°)');
  assert.equal(gpsLatTope(0.1, v), 0.1);
  assert.match(ui, /const lv = window\.__gps \? Math\.min\(1, Math\.max\(0, S\.v\) \/ c\.gpVmax\) : 0\.25 \+ 0\.75/, 'sin el piso de 0,25');
  assert.match(srvJs, /const dispOf = \(s, r, now\) =>/, 'tras la bandera sigue rodando (solo lo que se dibuja)');
  assert.match(srvJs, /d: Math\.round\(dispOf\(s, r, now\) \* 10\) \/ 10,/);
});

test('/gps ronda 4 (E31): los 4 pilotos virtuales con nombre y apellido distintos, sin número', () => {
  const { nombreBot } = require('../../gp-prueba.js');
  const n = Array.from({ length: 24 }, (_, i) => nombreBot(i));
  assert.equal(new Set(n).size, n.length, 'todos distintos');
  for (const x of n) { assert.doesNotMatch(x, /\d/, `sin número: ${x}`); assert.ok(x.trim().split(/\s+/).length >= 2, `con apellido: ${x}`); }
});

test('/gps ronda 4 (E32): sin sala (p. ej. tras un reinicio), el volante no da error 500', { timeout: 30000 }, async () => {
  const srv = await startServer({ env: { GPS_PUBLICO: '0' } });
  try {
    const r = await srv.call('POST', '/gps/api/carrera/drive', { sid: 'gps-x', token: 'y', th: 1 });
    assert.notEqual(r.status, 500); assert.ok(r.status < 500);
    const v = await srv.call('POST', '/gps/api/carrera/vol', { sid: 'gps-x', token: 'y', on: true });
    assert.notEqual(v.status, 500);
  } finally { await srv.stop(); }
});

test('/gps ronda 4 (D27): junto a «GRAND PRIX» en el celular, el autito del monito (no el fórmula)', () => {
  assert.match(ui, /const hcar = window\.__gps \? gpAutoImg\(yoH \|\| \{ color: '#e5413a' \}, 'gps-hcar', 'heroe'\) \|\| '🐰' : '🏎️';/);
  assert.match(ui, /<div class="pvote-head"><b>\$\{hcar\} \$\{nm\(\)\}<\/b><\/div>/);
});

test('/gps ronda 4 (B3, B9): en la cuenta todavía es la parrilla, y las tribunas sin la línea de 1 px en el centro', () => {
  assert.match(ui, /if \(st && st\.phase === 'race' && g\.fase === 'carrera' && st\.run && st\.run\.start && snow\(\) < st\.run\.start\) return 'parrilla';/);
  assert.match(ui, /ctx\.rect\(x0, y0, x1 - x0, y1 - y0\); ctx\.clip\(\); ctx\.beginPath\(\); ctx\.rect\(0, 0, W, H\); ctx\.arc\(cx, cy, r0, 0, Math\.PI \* 2\); ctx\.clip\('evenodd'\);/);
});

test('/gps ronda 4 (D25): sale de la pantalla completa solo tras 15 s seguidos sin sensor', () => {
  assert.match(ui, /if \(fs && gpNeedOn\(\)\) \{ if \(!gpVid\.deadAt \|\| \(window\.__gps && gpTilt\.at > gpVid\.deadAt\)\) gpVid\.deadAt = Date\.now\(\);[^\n]*else if \(Date\.now\(\) - gpVid\.deadAt > \(window\.__gps \? 15000 : 4000\)\)/);
});

test('/gps ronda 4 (B7): el aviso de la parrilla también en la cuenta antes de largar', () => {
  assert.match(ui, /if \(window\.__gps && st\.phase === 'race' && g\.fase === 'carrera' && st\.run && st\.run\.start && now < st\.run\.start\) return '<b>🚦<\/b> Parrilla/);
  assert.match(ui, /if \(window\.__gps && \(g\.fase === 'parrilla' \|\| \(st\.phase === 'bets' && g\.clas && g\.clas\.order\) \|\| \(st\.phase === 'race' && g\.fase === 'carrera' && st\.run && st\.run\.start && snow\(\) < st\.run\.start\)\)\) return '<b>🚦<\/b> Parrilla · largan en el orden de la clasificación';/);
});

test('/gps ronda 4 (B8): en el podio del tablero, el título alineado con su línea', () => {
  assert.match(ui, /if \(window\.__gps\) document\.body\.classList\.toggle\('gps-podon', \/gps-pod\/\.test\(over \|\| ''\)\);/);
  assert.match(css, /body\.gps-podon #cr \.cr-hd \{ padding-left: 0; \}/);
});

test('/gps ronda 4 (A1): la copia trae el GLB de claude/gp-glb 47d9b49 (buzo limpio)', () => {
  const crypto = require('crypto'); const { execSync } = require('child_process');
  const h = (b) => crypto.createHash('sha1').update(b).digest('hex');
  let orig = null; try { orig = execSync('git show 47d9b49:public/img/gp/auto-rojo.glb', { cwd: path.join(__dirname, '..', '..'), maxBuffer: 1 << 24 }); } catch (e) { /* sin el historial: no se compara */ }
  if (orig) assert.equal(h(fs.readFileSync(path.join(__dirname, '..', '..', 'public/gpsim/img/auto-rojo.glb'))), h(orig), 'el GLB rehecho');
});

test('/gps ronda 4 (D19): en la carrera, la pantallita del volante dice el lugar de la torre', () => {
  assert.match(ui, /else S\.pant = S\.fin \? \[`P\$\{place\}`, S\.fin\.meta === false \? 'NO TERMINÓ' : 'META'\] : cruzo \? \[`P\$\{me1 && me1\.pos \? me1\.pos : place\}`, 'META'\] : \[`P\$\{me1 && me1\.pos \? me1\.pos : place\}`, `V \$\{lap\}\/\$\{V\}`\];/); // (ronda 5: al cruzar, «META»)
});

test('/gps ronda 4 (D22): sin cruzar la meta dice «Quedaste N.º · No terminó» (no «Llegaste»)', () => {
  assert.match(ui, /big\(`\$\{window\.__gps && \/\^No terminó\/\.test\(gpsDet\(res\.pl\)\[0\]\) \? 'Quedaste' : 'Llegaste'\} \$\{res\.pl\}\.º`, H \* 0\.42, 88\);/);
});

test('/gps ronda 4 (D21, D25): tras «Otra carrera», la pantallita del volante no repite el lugar ni la vuelta anterior', () => {
  assert.match(ui, /if \(!run1\(\)\) S\.pant = \['—', 'LISTO'\];/);
});

test('/gps ronda 4 (C11): en la parrilla del GC, «Larga N.º» entero (sin «por dentro/fuera» cortado)', () => {
  assert.match(ui, /Larga \$\{h\.lar\}\.º\$\{h\.grid && !window\.__gps/);
});

test('/gps ronda 4 (B7, C11): en la parrilla, el GC también dice el aviso de la parrilla', () => {
  assert.match(ui, /const sayOf = \(st\) => \(window\.__gps && st\.phase === 'bets' && st\.gp && st\.gp\.clas && st\.gp\.clas\.order \? '¡Parrilla! Largan en el orden de la clasificación'/);
});

test('/gps ronda 4 (D20): esperando la largada, la pantallita no dice «V 1/3»', () => {
  assert.match(ui, /if \(window\.__gps\) S0\.pant = gpsPantFin\(h0\) \|\| \(pst && pst\.phase === 'bets' && h0 && h0\.grid && h0\.grid\.pos \? \[`P\$\{h0\.grid\.pos\}`, 'LARGA'\] : \['—', 'LISTO'\]\);/); // (ronda 5: «LARGA» solo en la parrilla)
});

test('/gps ronda 4 (Code 0, 22 dic): podio con «No terminó», confeti detrás de los textos y el texto del QR en 2 líneas', () => {
  assert.match(ui, /return !window\.__gps && o\.lv >= 1 \? `\+\$\{o\.lv\} V` : window\.__gps && o\.lv >= 1 \? `No terminó · [^`]*`[^`]*`[^`]*` : 'No terminó'; \};/);
  assert.match(css, /body\.gps-podon #cr \.cr-hd, body\.gps-podon #cr \.cr-mid \{ position: relative; z-index: 7; \}/);
  assert.match(ui, /<p>Escanea el código QR <br>con tu celular<\/p>/);
  assert.match(css, /#cr \.cr-qr\.gps-qrt p, #cr\.ph-result \.cr-ft \.cr-qr\.gps-qrt p, #cr\.ph-done \.cr-ft \.cr-qr\.gps-qrt p \{ white-space: nowrap;/);
});

// ---- Ronda 4b (Code 0, 22 dic, punto 28, opción 3): la sensación de velocidad con efectos, sin tocar el plano ni el encuadre ----
test('/gps ronda 4b: la cámara base, el lente base y el plano no cambian', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /var OJO_ABORDO = 5\.35;/, 'los ojos a 5,35 m');
  assert.match(g3, /var ATRAS_ABORDO = 1\.0;/, 'la cámara 1 m detrás de los ojos');
  assert.match(g3, /var LENTE_V = 66;/, 'el lente vertical aprobado');
  assert.match(g3, /var MIRA = 3\.7;/, 'el horizonte al 45 %');
  assert.match(g3, /var COMPENSA = 0\.4;/);
  assert.match(g3, /dyn\.fovT = S\.velFx \? velFov\(dyn\.fovT \|\| 0, !!S\.velFx\.turbo, dt\) : 0; cam\.fov = LENTE_V \+ dyn\.fovT;/, 'el lente es el aprobado + el del turbo (0 sin turbo)');
  assert.match(g3, /cam\.position\.set\(dyn\.sh \* kz \+ ro \* 0\.15 \* kz \* lado, OJO_ABORDO \* kz \+ noise, zOjo \+ ATRAS_ABORDO \* kz - dyn\.fwd \* esc \+ kick \* 0\.05 \* esc\);/, 'la cámara en el mismo lugar');
  // el plano: el mismo que en la ronda 4 (5cf7f53), si el historial está, salvo lo que Cote cambió el 22 dic: la parrilla
  // («nunca pegada a la meta», más espacio entre autos) y las líneas de los carriles sin pintar («como en la Fórmula 1»)
  const { execSync } = require('child_process');
  // (ronda 7, Code 0: «toda la parrilla está en la recta»: la línea de meta a 66 m del centro de la recta, con sus notas y la cámara «meta»)
  const sinCambiosCote = (d) => { const x = JSON.parse(JSON.stringify(d)); delete x.parrilla; if (x.pista) { delete x.pista.lineasPintadas; delete x.pista.notaLineas; }
    delete x.meta; delete x.sentido; if (x.convenciones) delete x.convenciones.aLoLargo; if (x.lineaCentral) delete x.lineaCentral.nota; if (x.ovalo && x.ovalo.lineaCentral) delete x.ovalo.lineaCentral.nota; if (x.barreraInterior) delete x.barreraInterior.notaTramos;
    if (x.pits) { delete x.pits.notaTrazado; if (x.pits.filaBoxes) delete x.pits.filaBoxes.nota; } (x.camaras || []).forEach((c) => { if (c.id === 'meta') { delete c.x; delete c.nota; if (c.mira) delete c.mira.x; } }); return x; };
  const datos = (f, txt) => (f.endsWith('.json') ? JSON.parse(txt) : JSON.parse(txt.match(/var DATOS = (\{.*?\});\n/s)[1]));
  for (const f of ['public/gpsim/gp-plano.js', 'public/gpsim/gp-plano.json']) {
    let orig = null; try { orig = execSync(`git show 5cf7f53:${f}`, { cwd: ROOT, maxBuffer: 1 << 26 }).toString(); } catch (e) { /* sin historial */ }
    if (orig == null) continue;
    // y la pista ancha (Cote, 22 dic: «Siento que la pista está un poco angosta»): exactamente lo que hace scripts/gp-plano/ensanchar.js
    const { ensanchar, K, K2 } = require('../../scripts/gp-plano/ensanchar.js'); // (y la ronda 8: otro 15 %, «aún un poquito más ancha»)
    assert.deepEqual(sinCambiosCote(datos(f, lee(f))), sinCambiosCote(ensanchar(ensanchar(datos(f, orig), K), K2)), `${f}: solo cambian la parrilla, las líneas y el ancho de la pista`);
    const escala = (t) => t.replace(/function escalaLienzo\(W, H\) \{ var T = [^;]*; (\/\*[^*]*\*\/ )?/, 'function escalaLienzo(W, H) { var T = ESCALA; '); // (la escala del lienzo, del lienzo ancho del plano)
    if (f.endsWith('.js')) assert.equal(escala(lee(f).replace(/var DATOS = \{.*?\};\n/s, '')), escala(orig.replace(/var DATOS = \{.*?\};\n/s, '')), `${f}: el código sin cambios`);
  }
});

test('/gps ronda 4b: la vibración es chica, de media cero y se apaga en el modo liviano o bajo 24 cps', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  const vel = g3.match(/var VEL = (\{[^}]+\});/); assert.ok(vel); const VEL = new Function(`return ${vel[1]};`)();
  assert.deepEqual(VEL, { vibAlto: 0.012, vibCab: 0.3, piano: 0.55, fovTurbo: 6, fovTau: 0.35, minCps: 24 }); // (ronda 5, S4)
  const fV = g3.match(/function velVib\(u, liv\) \{[^\n]+\}/)[0]; const velVib = new Function('VEL', `${fV}; return velVib;`)(VEL);
  let mx = 0; for (let u = 0; u <= 1.5; u += 0.05) for (const fps of [24, 30, 60]) mx = Math.max(mx, velVib(u, false));
  assert.equal(mx, 1, 'a lo más 1 × (12 mm × k de alto y 0,08° de cabeceo)');
  assert.ok(velVib(0.5, false) < velVib(1, false), 'mayor a más velocidad');
  assert.equal(velVib(1, true), 0, 'liviano o bajo 24 cps (lo decide el celular, ronda 5): sin vibración');
  // el ruido: suma de senos (media cero, |n| ≤ 1): el horizonte medio no cambia
  assert.match(g3, /var nz1 = 0\.62 \* Math\.sin\(dyn\.ph\) \+ 0\.38 \* Math\.sin\(1\.618 \* dyn\.ph \+ 1\.3\); var nz2 = 0\.6 \* Math\.sin\(1\.27 \* dyn\.ph \+ 0\.4\) \+ 0\.4 \* Math\.sin\(2\.13 \* dyn\.ph \+ 2\.1\);/);
  assert.match(g3, /var vk = S\.velFx \? velVib\(u, S\.velFx\.liv\) : u \* u; var noise = \(S\.velFx \? VEL\.vibAlto : 0\.007\) \* kz \* vk \* nz1; var vibP = \(S\.velFx \? VEL\.vibCab : 0\.06\) \* D2R \* vk \* nz2;/);
  // en el celular: liviano = el modo liviano o bajo 24 cps; también apaga las rayas de los bordes
  assert.match(ui, /gpsFx\.liv = !gpsFxPaso\(gpsFx\.e, gpsFx\.fps, Date\.now\(\), gp3dPerf\.lite\);/);
  assert.match(ui, /const u = gpsU\(S\); if \(gpsFx\.liv \|\| u < 0\.05\) return;/, 'en liviano, sin el oscurecido de los bordes');
});

test('/gps ronda 4b: con el turbo el lente se abre +6° y al terminar vuelve justo al lente aprobado', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  const VEL = new Function(`return ${g3.match(/var VEL = (\{[^}]+\});/)[1]};`)();
  const velFov = new Function('VEL', `${g3.match(/function velFov\(f, turbo, dt\) \{[^\n]+\}/)[0]}; return velFov;`)(VEL);
  let f = 0; const dt = 1 / 30; let paso = 0;
  for (let t = 0; t < 3; t += dt) { const n = velFov(f, true, dt); paso = Math.max(paso, n - f); f = n; }
  assert.ok(f > 5.9 && f <= 6, `con el turbo, unos +6° (${f.toFixed(2)})`); assert.ok(paso < 0.6, 'suave: menos de 0,6° por cuadro');
  for (let t = 0; t < 3; t += dt) f = velFov(f, false, dt);
  assert.equal(f, 0, 'al terminar el turbo, de vuelta al lente aprobado (66°)');
  assert.equal(velFov(0, false, 0.016), 0, 'sin turbo, nada');
  // el turbo es el que ya existe (S.tu, los dos pulgares); «Turbo perdido» no abre el lente
  assert.match(ui, /const gpsTurbo = \(S, now\) => !!\(S && S\.tu && now < S\.tu\.to && S\.tu\.k !== 'perdido'\);/);
  assert.match(ui, /window\.__gps && espejo \? \{ velFx: \{ liv: gpsFx\.liv, turbo: gpsTurbo\(S, now\) \} \} : \{\}/, 'solo la vista a bordo de /gps');
});

test('/gps ronda 4b: rayas y motor según la velocidad; nada sobre el volante ni el HUD', () => {
  assert.match(ui, /if \(window\.__gps\) \{ if \(d3\) gpsVelFx\(x, W, H, S, now\); gpsMotor\(S, !!\(pst && pst\.run\) && !S\.fin\); \}[^\n]*\n    gpExtras\(x, W, H, S, others, hs, color, M, V, d3\);/, 'antes del volante dibujado y del HUD');
  // (ronda 5, S5: sin las rayas dibujadas encima; la velocidad la da la textura de la pista 3D, más seguida a bordo)
  assert.doesNotMatch(ui, /GPS_VEL\.asfalto|GPS_VEL\.bordeN/);
  const src = [linea('GPS_VEL'), linea('gpsMotorHz')].join('\n');
  const hz = new Function(`${src}\nreturn gpsMotorHz;`)();
  assert.equal(hz(0, false), 110); assert.equal(hz(1, false), 190); assert.ok(hz(0.5, false) > hz(0.2, false), 'el tono sube con v'); assert.equal(hz(1, true), 204); // (ronda 5, S7: desde 110 Hz)
  assert.match(ui, /if \(!window\.__gps \|\| !gpAC \|\| \/\[\?&\]mudo\/\.test\(location\.search\)\) return;/, 'solo con el audio ya encendido (primer toque) y sin ?mudo');
  assert.match(ui, /const gpVidWait = \(\) => \{[^\n]*\n    gpsMotor\(null, false\);/, 'sin carrera, el motor se apaga');
  assert.match(ui, /const gpVideoOff = \(\) => \{ gpVid\.on = false; gpsMotor\(null, false\);/);
});

test('/gps ronda 5 (sistemas, Y1): «gps-podon» va después de toda la cadena if / else if del resultado (no la corta)', () => {
  const i = ui.indexOf("      let over = '';\n      if (st.rstep && st.last && (st.phase === 'result' || st.reveal === 'podio')) over = gpResHTML(st);");
  assert.ok(i > 0, 'el comienzo de la cadena');
  const j = ui.indexOf('      const alive = st.horses.filter((h) => !h.out);', i); assert.ok(j > i);
  const cadena = ui.slice(i, j);
  const lin = cadena.split('\n'); const t = lin.findIndex((l) => /classList\.toggle\('gps-podon'/.test(l));
  assert.equal(t, lin.length - 2, 'la línea justo antes de «const alive»');
  assert.match(lin[2], /^ {6}else if \(st\.phase === 'result' && st\.last\) \{/, 'el else if sigue pegado a su if');
  assert.equal((cadena.match(/gps-podon/g) || []).length, 1);
});
