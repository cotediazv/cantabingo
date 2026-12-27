// El Grand Prix por video (Cote, 19 dic: «Haz pruebas antes de mandarme…», «calibra todo»; con el candado: «Ahí no se sale…
// No se rota»; «¿cómo vamos a apretar botones?»). Se simula el sensor del celular (la gravedad que lee
// accelerationIncludingGravity) acostado hacia cada lado, más parado o más acostado, girado como volante e inclinado hacia
// atrás para frenar, con las mismas funciones que usa el celular del piloto (public/carrera-ui.js).
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const SUPERADO = 'reemplazado por el Grand Prix nuevo de /gps en vivo (26 dic, Cote: «Todos los arreglos… en el Grand Prix»): lo prueban test/api/gps-*.test.js (el mismo motor) y test/api/gp-vivo-nuevo.test.js'; // (antes probaba el Grand Prix viejo)
const ui = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'carrera-ui.js'), 'utf8');
const src = ui.slice(ui.indexOf('// VOLANTE GP'), ui.indexOf('// FIN VOLANTE GP'));
const { gpVolLee, gpVolDe, gpFrenoDe, gpVidGiro, gpPedalDe } = new Function(`${src}; return { gpVolLee, gpVolDe, gpFrenoDe, gpVidGiro, gpPedalDe };`)();
const D = Math.PI / 180;
const rot = (v, ax, a) => { const c = Math.cos(a); const s = Math.sin(a); const d = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; const cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return [0, 1, 2].map((i) => v[i] * c + cr[i] * s + ax[i] * d * (1 - c)); };
// Mundo: x = derecha del piloto, y = arriba, z = hacia el piloto. lado 90: el borde de arriba del celular a la izquierda.
// parado: 0 = pantalla mirando al piloto, 80 = casi acostado. giro: grados a la derecha. signo -1: sensor al revés (iPhone antiguo).
function sensor(lado, parado, giro, eje, signo, ruido) {
  let X = lado === 90 ? [0, 1, 0] : [0, -1, 0]; let Y = lado === 90 ? [-1, 0, 0] : [1, 0, 0]; let Z = [0, 0, 1];
  const turn = (ax, a) => { X = rot(X, ax, a); Y = rot(Y, ax, a); Z = rot(Z, ax, a); };
  if (eje === 'pantalla') turn(Z, -giro * D);
  turn([1, 0, 0], -parado * D);
  if (eje !== 'pantalla') turn([0, 0, 1], -giro * D);
  const up = [0, 9.81, 0]; const dot = (a) => (a[0] * up[0] + a[1] * up[1] + a[2] * up[2]) * signo; const r = () => (ruido ? (Math.random() - 0.5) * ruido : 0);
  return { x: dot(X) + r(), y: dot(Y) + r(), z: dot(Z) + r() };
}
// pasos: [parado, giro]; el primero centra (como el primer segundo después de «Entrar»)
function manejar(lado, pasos, eje, signo) {
  const st = { side: 0, ori: lado }; let zero = null; let p0 = null; let br = false; const out = [];
  for (const [parado, giro] of pasos) {
    const v = gpVolLee(sensor(lado, parado, giro, eje || 'adelante', signo || 1, 0.3), st);
    if (zero === null) { zero = Math.abs(v.r) < Math.PI / 12 ? v.r : 0; p0 = v.p; }
    br = gpFrenoDe(v.p, p0, br); out.push({ s: gpVolDe(v.r, zero), br });
  }
  return out;
}
for (const lado of [90, 270]) for (const signo of [1, -1]) for (const parado of [0, 20, 45, 60, 75]) {
  test(`volante: acostado hacia ${lado === 90 ? 'la izquierda' : 'la derecha'}, ${parado}° hacia atrás, sensor ${signo > 0 ? 'normal' : 'al revés'}`, () => {
    const o = manejar(lado, [0, 20, -20, 45, -45, 8, -8, 0].map((g) => [parado, g]), 'adelante', signo).map((x) => x.s);
    assert.strictEqual(o[0], 0, 'derecho = recto'); assert.ok(o[1] > 0.9 && o[2] < -0.9, `20°: ${o[1]} ${o[2]}`);
    assert.strictEqual(o[3], 1); assert.strictEqual(o[4], -1);
    assert.ok(o[5] > 0.2 && o[5] < 0.6 && o[6] < -0.2 && o[6] > -0.6, `8°: ${o[5]} ${o[6]}`); assert.strictEqual(o[7], 0, 'vuelve a recto');
  });
}
test('volante: girando en el plano de la pantalla (parado hasta 45°) también llega a fondo', () => {
  for (const lado of [90, 270]) for (const parado of [0, 30, 45]) { const o = manejar(lado, [0, 30, -30, 0].map((g) => [parado, g]), 'pantalla').map((x) => x.s); assert.deepStrictEqual([o[0], o[1] > 0.9, o[2] < -0.9, o[3]], [0, true, true, 0], `${lado}/${parado}`); }
});
test('volante: nunca queda pegado en un recorrido largo de ida y vuelta', () => {
  const pasos = [[40, 0]]; for (let k = 0; k < 200; k++) pasos.push([40, Math.sin(k / 9) * 60]); pasos.push([40, 0], [40, 0]);
  for (const lado of [90, 270]) { const o = manejar(lado, pasos); assert.strictEqual(o[o.length - 1].s, 0); }
});
for (const lado of [90, 270]) for (const signo of [1, -1]) for (const parado of [0, 30, 50]) {
  test(`freno: ${lado === 90 ? 'izquierda' : 'derecha'}, centrado a ${parado}°, sensor ${signo > 0 ? 'normal' : 'al revés'}: inclinarlo 25° hacia atrás frena, al volver suelta`, () => {
    const o = manejar(lado, [[parado, 0], [parado + 10, 0], [parado + 25, 0], [parado + 25, 15], [parado + 15, 0], [parado + 5, 0], [parado - 15, 0]], 'adelante', signo);
    assert.deepStrictEqual(o.map((x) => x.br), [false, false, true, true, true, false, false]);
    assert.ok(o[3].s > 0.5, `frenando igual dobla (${o[3].s})`);
  });
}
test('freno: girar el volante a fondo no frena solo', () => {
  for (const lado of [90, 270]) for (const parado of [20, 45]) { const o = manejar(lado, [0, 20, -20, 30, -30].map((g) => [parado, g])); assert.ok(o.every((x) => !x.br), `${lado}/${parado}`); }
});
test('por video: la vista va a un video de 640x360 a 30 cuadros/s, acelerador y freno por inclinación; los pasos piden el candado', { skip: SUPERADO }, () => {
  assert.match(ui, /gpVid\.sc\.width = 640 \* VQ; gpVid\.sc\.height = 360 \* VQ;/); assert.match(ui, /let VQ = 2\.5;/); // desde el 21 dic, 1600 x 900 (baja a 1280 x 720 si no alcanza)
  assert.match(ui, /captureStream\(30\)/); assert.match(ui, /webkitEnterFullscreen\(\)/);
  assert.match(ui, /if \(gpVid\.on && gpFsReal\(\)\) pace\.arm\(\); else raf = requestAnimationFrame\(frame\);/); // 30 cuadros parejos (21 dic)
  assert.match(ui, /S\.br = go \? pd\.br : 0; S\.th = go \? pd\.th : 0;/); // acostado acelera, a 45° neutro, parado frena (Cote por Duet, 20 dic)
  assert.match(ui, /<p class="gp-pt">Bloquea la rotación<\/p>/); assert.match(ui, /data-gpon>👆 Toca aquí<\/button>/); // desde el 21 dic, un solo botón «Toca aquí» que guía paso a paso
});
test('con el candado (página vertical) el video sale vertical con la vista girada hacia el lado en que está acostado; con la página horizontal, sin girar', { skip: SUPERADO }, () => {
  assert.strictEqual(gpVidGiro(0, 1), 90); assert.strictEqual(gpVidGiro(0, -1), 270); assert.strictEqual(gpVidGiro(180, 1), 90);
  assert.strictEqual(gpVidGiro(90, 1), 0); assert.strictEqual(gpVidGiro(270, -1), 0);
  assert.match(ui, /const cw = \(vert \? 360 : 640\) \* VQ; const ch = \(vert \? 640 : 360\) \* VQ;/);
});
test('con el celular maneja el piloto, sin ayuda; y en su celular se ven los otros autos: espejo y mapa del óvalo', { skip: SUPERADO }, () => {
  assert.match(ui, /S\.steer = tilt == null \? help : tilt;/); // sin sensor (nadie maneja) dobla solo; con sensor, solo el piloto
  assert.doesNotMatch(ui, /tilt \+ help \* 0\.6/);
  assert.match(ui, /const gpExtras = \(x, W, H, S, others, hs, color, M, V, sinEspejo\) =>/); // con la vista 3D, el espejo es de verdad (gp3dDraw)
  assert.match(ui, /gpScene\(x, W, H, S, others, hs, color, now, M, V\); x\.setTransform\(VQ, 0, 0, VQ, 0, 0\); gpExtras\(/);
  assert.match(ui, /gpScene\(ctx, W, H, S, others, hs, color, now, M, V\); gpExtras\(ctx,/);
});
test('girar el celular a la derecha lleva el auto a la derecha; sin pedales: sin pantalla completa, solo el botón para entrar', { skip: SUPERADO }, () => {
  // Cote, 19 dic: «me apareció una versión en vertical… Donde tenía que apretar el acelerador desde la pantalla»
  assert.match(ui, /const vlat = \(push \+ S\.steer \* GP_STEER\) \* 0\.9 \* lv; S\.lat \+= vlat \* dt;/); // sin tap (22 dic): sin el rebote del muro (S.rb) // S.steer + = a la derecha, como gpVolDe; lat + = hacia el muro de afuera (derecha)
  assert.doesNotMatch(ui, /gp-ped/); assert.doesNotMatch(ui, /Pon el celular acostado/);
  assert.match(ui, /<div class="gp-enter">\$\{gpGuia\(\)\}<\/div>/);
  assert.match(ui, /\{ const pd = gpPedalIn\(\); S\.br = go \? pd\.br : 0; S\.th = go \? pd\.th : 0; \}/); // acelerador por inclinación (Cote por Duet, 20 dic)
});
test('la vista a bordo: los 5 carriles de la pantalla grande, cada auto en su carril, gradas con gente en las curvas, ruedas', { skip: SUPERADO }, () => {
  const src = ui.slice(ui.indexOf('const GP_LANE'), ui.indexOf('const gpLaneLat'));
  const GP_LANE = Number(/const GP_LANE = ([\d.]+)/.exec(src)[1]);
  const laneLat = (h) => (-0.8 + 0.4 * (h % 5)) / GP_LANE;
  assert.ok(laneLat(0) > -1.1 && laneLat(4) < 1, 'los carriles de las orillas quedan dentro de la pista');
  assert.match(ui, /for \(let l = 1; l < 4; l\+\+\) band\(a, b, -1 \+ 0\.5 \* l/); // las 3 líneas de los 4 carriles (Cote, 22 dic; antes 5)
  assert.match(ui, /const P = PISTAS\[pk \|\| pistaOf\(pst\)\] \|\| PISTAS\.base;/); // los colores de la pista de esta carrera
  // sin 3D, el borde del autito chocador (no las ruedas ni la nariz de un fórmula; Cote, 20 dic: «no es un autochocador»)
  assert.match(ui, /el borde del autito chocador, no un fórmula/); assert.doesNotMatch(ui, /wheel\(-1\); wheel\(1\);/);
});

// Cote, 20 dic: «Esta vista no es la que yo aprobé… no es un autochocador». A bordo, el propio y los rivales son el autito
// aprobado (public/gp-auto3d.js, GPAuto3D.crear); un celular lento queda sin espejos, pero nunca pasa a la vista sin 3D
test('a bordo: el autito chocador aprobado, siempre en 3D', { skip: SUPERADO }, () => {
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.ok(fs.existsSync(path.join(__dirname, '../../public/gp-auto3d.js')), 'el autito aprobado está en public');
  assert.match(g3, /var AUTO = window\.GPAuto3D \|\| null;/); assert.match(g3, /var m = op && op\.isObject3D \? op : AUTO\.crear\(T, col, op\);/); assert.match(g3, /var cb = modelo\(col, cabina\(col\), 4\); cb\.visible = false; g\.add\(cb\); g\.add\(modelo\(col, gl, 3\)\);/);
  assert.match(g3, /setCol\(me, color\)/); assert.match(g3, /setCol\(c, h \? h\.color : '#cccccc'\)/);
  assert.match(ui, /add\('\/gp-auto3d\.js', g3\)/, 'se carga antes de la vista 3D');
  assert.doesNotMatch(ui, /else \{ gp3dSt = -1; return false; \}/, 'lento: sin espejos, pero en 3D');
});

// Los cinco autos de la matriz aprobada (Cote, 22 dic), en versión liviana: el GLTFLoader local (sin CDN), un GLB por color,
// la cara y la placa dibujadas por nosotros, las ruedas chicas que giran y la turbina; si no cargan, el modelo de siempre
test('Grand Prix: los autos hechos en 3D (GLB)', { skip: SUPERADO }, () => {
  const pub = path.join(__dirname, '../../public');
  const a3 = fs.readFileSync(path.join(pub, 'gp-auto3d.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(pub, 'gp3d.js'), 'utf8');
  assert.match(fs.readFileSync(path.join(pub, 'vendor/GLTFLoader.js'), 'utf8'), /THREE\.GLTFLoader = GLTFLoader;/);
  // ronda 4 (Code 0, 22 dic): una sola geometría, la del rojo, para los cinco; cada equipo cambia solo el color (tinte())
  for (const n of ['celeste', 'verde', 'amarillo', 'morado']) assert.ok(!fs.existsSync(path.join(pub, `img/gp/auto-${n}.glb`)), `${n}: usa el GLB del rojo`);
  assert.match(a3, /var GLB_URL = \{ rojo: '\/img\/gp\/auto-rojo\.glb' \};/);
  assert.match(a3, /var PINTURA = \{ rojo: \[169, 33, 42\], celeste: \[4, 105, 158\], verde: \[70, 174, 60\], amarillo: \[182, 158, 26\], morado: \[65, 36, 146\] \};/);
  assert.match(a3, /map: tinte\(T, mt\.map, cn\)/);
  assert.match(g3, /console\.warn\('GP3D: sin GP_PLANO\.auto\.escalaGLB, el auto 3D vuelve a 2 m por unidad del GLB'\)/, 'avisa si vuelve a 2 m');
  assert.match(g3, /mcam\.position\.set\(0, 0\.95 \* esc, 0\.1 \* esc\)/, 'los espejos, con la cabina');
  for (const n of ['rojo']) {
    const f = path.join(pub, `img/gp/auto-${n}.glb`); assert.ok(fs.existsSync(f), n);
    const b = fs.readFileSync(f); assert.equal(b.toString('ascii', 0, 4), 'glTF'); assert.ok(b.length < 3.5e6, `${n} liviano`);
    const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    const gp = json.scenes[0].extras.gp;
    assert.ok(gp.visor && gp.pecho && gp.capo, `${n}: dónde van la cara, la placa y el número del capó`);
    assert.ok(Math.abs(gp.z1 - gp.z0 - 1) < 0.02, `${n}: el modelo aprobado sin deformar, de 1 de largo (Cote, 22 dic: la escala la da el carril)`);
    assert.ok(b.length <= 2.5e6, `${n}: 2,5 MB o menos`);
    assert.ok(!(json.extensionsUsed || []).some((e) => /draco|meshopt/i.test(e)), `${n}: sin compresión que pida decodificador`);
  }
  assert.match(a3, /cargarGLB: cargarGLB/); assert.match(a3, /s\.src = '\/vendor\/GLTFLoader\.js'/);
  assert.match(a3, /if \(!\(op && op\.procedural\)\) \{ var cn = equipoGLB\(T, color\); if \(cn\) return crearGLB\(T, cn, op\); \}/, 'si no cargó, el de siempre');
  assert.match(a3, /function ruedas\(g, dist\)/); assert.match(a3, /var ALTO = 0\.13;/, 'la goma un poquito levantada sobre las ruedas');
  assert.match(a3, /var tu = turboGrupo\(T, negro, cromo\);/, 'la turbina del público también en el GLB');
  assert.match(g3, /var GLB_M = PA\.escalaGLB \|\| /, 'una sola escala: la del plano (sin plano, 2 m)'); assert.match(g3, /var AUTO_KG = GLB_M \/ 4\.27;/); assert.match(g3, /AUTO\.ruedas\(c\.cur,/);
  assert.match(ui, /window\.GPAuto3D\.cargarGLB\(window\.THREE, g5\)/);
  // ronda 2 (Cote, 22 dic): el número del capó del 1 al 5, la pintura con barniz, la cabina con el GLB del equipo sin la
  // cabeza del conejo (los ojos a EYE_A) y las mangas del traje con franjas del color del equipo
  assert.match(a3, /var NUMERO = \{ rojo: 1, celeste: 2, verde: 3, amarillo: 4, morado: 5 \};/);
  assert.match(a3, /clearcoat: 1, clearcoatRoughness: 0\.08/);
  assert.match(a3, /function sinCabeza\(T, cn, o, D\)/);
  // ronda 3 (Cote por Code 0, 22 dic): sin alargar el modelo (auto y conejo a la misma escala) y los ojos a bordo a la altura
  // real de los ojos del conejo; el número en un disco fino (512 px); guantes con dedos
  assert.match(g3, /ojoA = AUTO_KG \* o\.y; esc = ojoA \/ EYE_A;/); assert.match(g3, /c\.userData\.kc = 1;/);
  assert.match(g3, /OJO_ABORDO \* kz \+ noise/); assert.match(g3, /var OJO_ABORDO = 5\.35;/); assert.match(g3, /var ATRAS_ABORDO = 1\.0;/); assert.match(g3, /var LENTE_V = 66;/); assert.match(g3, /var COMPENSA = 0\.4;/);
  assert.match(a3, /var S = 512;/);
  assert.match(g3, /new T\.TorusGeometry\(0\.0272, 0\.0078, 8, 18, 1\.72 \* Math\.PI\)/, 'ronda 6: el guante como mano, cuatro dedos que dan la vuelta al aro');
  assert.match(g3, /wM\.map = manga\(CJ\.casco\);/);
  // ronda 5 (Code 0, 22 dic): colores vivos y laca con el cielo reflejado, focos y luz trasera dibujados, sombra suave;
  // a bordo como el FF1600 de iRacing (lente 66°, peralte compensado 40 %, volante y espejos colgados de la cámara)
  assert.match(a3, /var VIVO = \{ rojo: \[196, 6, 14\],/); assert.match(a3, /var LUZ_COLA = true;/);
  assert.match(a3, /if \(D\.focos\) D\.focos\.forEach/); assert.match(a3, /function cielo\(T\)/); assert.match(a3, /function sombraKRB\(T\)/);
  assert.match(g3, /var roll = \(1 - COMPENSA\) \* betaP/); assert.doesNotMatch(g3, /__gpdbg/);
  for (const n of ['rojo']) { const b = fs.readFileSync(path.join(pub, `img/gp/auto-${n}.glb`)); const gp = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).scenes[0].extras.gp; assert.ok(gp.focos && gp.focos.length === 2 && gp.cola && gp.cola.length === 2, 'los focos y la luz trasera, medidos'); }
});

// Cote por Duet, 20 dic: «en 45 grados para estar en neutro… acostado, mirando hacia arriba 100%, está en la aceleración
// absoluta. Y si lo pones en perpendicular al suelo, está el freno». Celular acostado de lado (horizontal), inclinado θ desde
// parado (θ = 0, la pantalla mirando al piloto) hasta acostado (θ = 90°, mirando hacia arriba).
test('Grand Prix: acostado acelera, a 45° neutro, parado frena', { skip: SUPERADO }, () => {
  const g = 9.81; const ped = (deg) => { const v = gpVolLee({ x: g * Math.cos(deg * D), y: 0, z: -g * Math.sin(deg * D) }, { side: 0, ori: 0 }); return gpPedalDe(v.p); };
  assert.deepEqual(ped(45), { th: 0, br: 0 }, '45° = neutro');
  assert.equal(ped(90).th, 1); assert.equal(ped(90).br, 0); // acostado mirando hacia arriba: 100 %
  assert.equal(ped(85).th, 1);
  assert.equal(ped(65).th, 1); const m = ped(57); assert.ok(m.th > 0.3 && m.th < 0.7 && m.br === 0, `a medio camino, a medias: ${JSON.stringify(m)}`);
  assert.equal(ped(0).br, 1); assert.equal(ped(0).th, 0); // parado: freno a fondo
  const f = ped(25); assert.ok(f.br > 0.3 && f.br < 0.7 && f.th === 0, `freno a medias: ${JSON.stringify(f)}`);
});

// Cote, 20 dic, con el candado de rotación: «Estoy en 90 grados perpendicular al suelo. Y está en freno. En 100%. Pero si me paso
// de 100 a 190, se invierte la pantalla horizontalmente hacia el otro lado». Pasada la vertical hacia atrás, el giro no se invierte
// (el lado se decide una vez) y queda en freno a fondo.
for (const lado of [90, 270]) for (const signo of [1, -1]) {
  test(`volante pasado de la vertical (${lado === 90 ? 'izquierda' : 'derecha'}, sensor ${signo > 0 ? 'normal' : 'al revés'}): no se invierte y frena a fondo`, { skip: SUPERADO }, () => {
    const st = { side: 0, ori: lado }; const lee = (parado, giro) => gpVolLee(sensor(lado, parado, giro, 'adelante', signo, 0), st);
    const z = lee(45, 0).r; // centra a 45° (neutro)
    for (const parado of [45, 80, 0, -10, -45, -90, -100, -150]) {
      const d = gpVolDe(lee(parado, 20).r, z); const i = gpVolDe(lee(parado, -20).r, z);
      assert.ok(d > 0.9 && i < -0.9, `a ${parado}°: derecha ${d}, izquierda ${i}`);
      assert.equal(st.side, lado === 90 ? signo : -signo, `el lado no cambia a ${parado}°`);
      if (parado <= 0) assert.equal(gpPedalDe(lee(parado, 0).p).br, 1, `a ${parado}° (vertical o más atrás): freno 100 %`);
    }
  });
}

// Falla en vivo (Cote, 20 dic, iPhone con la rotación bloqueada en vertical): el pedal quedó clavado en freno («no acelera, no
// frena») porque el lado «hacia arriba» de la pantalla se fijaba con la primera lectura, y esa vino dada vuelta. Ahora sale del
// promedio lento de las lecturas: aunque parta mal, al rato de manejar normal vuelve a acelerar y frenar bien.
for (const lado of [90, 270]) for (const signo of [1, -1]) {
  test(`pedal: aunque la primera lectura venga dada vuelta, acelera y frena (${lado === 90 ? 'izquierda' : 'derecha'}, sensor ${signo > 0 ? 'normal' : 'al revés'})`, { skip: SUPERADO }, () => {
    const st = { side: 0, ori: 0 }; // la página en vertical (rotación bloqueada) y el celular acostado de lado en la mano
    const lee = (parado) => gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0.2), st);
    lee(-120); lee(-120); // dado vuelta al cambiar de pantalla
    for (let i = 0; i < 180; i++) lee(30 + (i % 40)); // ~3 s manejando normal (60 lecturas por segundo)
    assert.equal(gpPedalDe(lee(85).p).th, 1, 'acostado: acelera');
    assert.deepEqual(gpPedalDe(lee(45).p), { th: 0, br: 0 }, '45°: neutro');
    assert.equal(gpPedalDe(lee(2).p).br, 1, 'parado: frena');
    assert.equal(gpPedalDe(lee(-30).p).br, 1, 'pasado la vertical: frena');
    assert.equal(gpPedalDe(lee(88).p).th, 1, 'y vuelve a acelerar');
  });
  test(`pedal desde el inicio: acostado, 45°, vertical y pasado la vertical (${lado === 90 ? 'izquierda' : 'derecha'}, sensor ${signo > 0 ? 'normal' : 'al revés'})`, { skip: SUPERADO }, () => {
    const st = { side: 0, ori: 0 }; const lee = (parado) => gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0), st);
    assert.equal(gpPedalDe(lee(85).p).th, 1); assert.deepEqual(gpPedalDe(lee(45).p), { th: 0, br: 0 });
    assert.equal(gpPedalDe(lee(0).p).br, 1); assert.equal(gpPedalDe(lee(-40).p).br, 1);
  });
}

// /gps (Cote, 22 dic, opción 2): «A fondo con el celular a 45 grados, porque si no uno tiene que ponerlo demasiado inclinado y
// cuesta verlo». En /gps (public/gpsim/carrera-ui.js): neutro de 10° a 20°; acelera de 20° a 45° (100 % a 45° y más); frena de
// 10° a −15° (100 % a −15° y más atrás). El juego en vivo (public/carrera-ui.js, lo de arriba) sigue con el neutro a 45°.
// El volante de /gps lee igual que el del juego en vivo en todos los ángulos.
{
  const uiS = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'carrera-ui.js'), 'utf8');
  const srcS = uiS.slice(uiS.indexOf('// VOLANTE GP'), uiS.indexOf('// FIN VOLANTE GP'));
  const S = new Function(`${srcS}; return { gpVolLee, gpVolDe, gpPedalDe, GP_PEDAL };`)();
  test('/gps: las constantes del pedal en un solo lugar', () => {
    assert.deepEqual(S.GP_PEDAL, { frenoFondo: -15, neutroDesde: 10, neutroHasta: 20, aFondo: 45 });
    assert.match(uiS, /<b>casi parado: neutro<\/b>; <b>inclinado a 45°: a fondo<\/b>; <b>hacia atrás: frena<\/b>/);
    assert.doesNotMatch(uiS, /unos 45°\) va en neutro/);
  });
  // El sentido no cambia (Cote, 22 dic: «Uno acelera hacia adelante y hacia atrás frena. Así estaba el juego»): solo la escala
  test('/gps pedal: el sentido: de −30° a 90° el freno nunca sube y el acelerador nunca baja; a 45°, acelerador 100 % y freno 0', () => {
    let th0 = -1; let br0 = 2;
    for (let d = -30; d <= 90; d += 0.5) {
      const x = S.gpPedalDe(d * D); assert.ok(x.th >= th0, `a ${d}° el acelerador bajó`); assert.ok(x.br <= br0, `a ${d}° el freno subió`);
      assert.ok(!(x.th > 0 && x.br > 0), `a ${d}° acelera y frena a la vez`); th0 = x.th; br0 = x.br;
    }
    assert.deepEqual(S.gpPedalDe(45 * D), { th: 1, br: 0 }); assert.deepEqual(S.gpPedalDe(-30 * D), { th: 0, br: 1 }); assert.deepEqual(S.gpPedalDe(90 * D), { th: 1, br: 0 });
    for (const lado of [90, 270]) for (const signo of [1, -1]) { // y con el sensor, del celular pasado la vertical hasta acostado
      const st = { side: 0, ori: 0 }; const lee = (parado) => S.gpPedalDe(S.gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0), st).p);
      lee(60); let t1 = -1; let b1 = 2;
      for (let d = -30; d <= 90; d += 1) { const x = lee(d); assert.ok(x.th >= t1 && x.br <= b1, `sensor ${lado}/${signo}, ${d}°: ${JSON.stringify(x)}`); t1 = x.th; b1 = x.br; }
    }
  });
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.02, `${msg}: ${a} (se esperaba ${b})`);
  for (const lado of [90, 270]) for (const signo of [1, -1]) {
    const nom = `${lado === 90 ? 'izquierda' : 'derecha'}, sensor ${signo > 0 ? 'normal' : 'al revés'}`;
    test(`/gps pedal: 15° neutro, 32° a medias, 45° a fondo, 0° freno a medias, −15° freno a fondo (${nom})`, () => {
      const st = { side: 0, ori: 0 }; const lee = (parado) => S.gpPedalDe(S.gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0), st).p);
      assert.equal(lee(60).th, 1, 'acostado de más: a fondo'); // la primera lectura, con la pantalla hacia arriba
      assert.deepEqual(lee(15), { th: 0, br: 0 }, '15°: neutro'); assert.deepEqual(lee(11), { th: 0, br: 0 }, '11°: neutro'); assert.deepEqual(lee(19), { th: 0, br: 0 }, '19°: neutro');
      const a = lee(45); assert.equal(a.th, 1, '45°: a fondo'); assert.equal(a.br, 0); assert.equal(lee(70).th, 1, '70°: a fondo'); assert.equal(lee(90).th, 1, 'acostado: a fondo');
      const m = lee(32); near(m.th, 12 / 25, '32°: acelera a medias'); assert.equal(m.br, 0);
      near(lee(26).th, 6 / 25, '26°: un poco');
      const f = lee(0); near(f.br, 10 / 25, '0°: freno a medias'); assert.equal(f.th, 0);
      near(lee(5).br, 5 / 25, '5°: frena un poco');
      const b = lee(-8); near(b.br, 18 / 25, '−8°: frena más'); assert.equal(b.th, 0);
      const ff = lee(-15); assert.ok(ff.br > 0.99, `−15°: freno a fondo (${ff.br})`); assert.equal(ff.th, 0);
      for (const atras of [-20, -30, -45, -90, -120]) { const x = lee(atras); assert.equal(x.br, 1, `${atras}°: freno a fondo`); assert.equal(x.th, 0); }
      assert.deepEqual(lee(15), { th: 0, br: 0 }, 'vuelve a neutro'); assert.equal(lee(45).th, 1, 'y vuelve a acelerar');
    });
    test(`/gps pedal: frenar un rato hacia atrás (−25°) no da vuelta el lado de la pantalla (${nom})`, () => {
      const st = { side: 0, ori: 0 }; const lee = (parado) => S.gpPedalDe(S.gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0.2), st).p);
      for (let i = 0; i < 120; i++) lee(35 + (i % 15)); // 2 s acelerando
      for (let i = 0; i < 300; i++) assert.equal(lee(-25).br, 1); // 5 s frenando hacia atrás
      assert.equal(lee(50).th, 1, 'vuelve a acelerar'); assert.deepEqual(lee(15), { th: 0, br: 0 }, 'neutro'); // (50°: con el ruido del sensor)
    });
    test(`/gps pedal: aunque la primera lectura venga dada vuelta, acelera y frena (${nom})`, () => {
      const st = { side: 0, ori: 0 }; const lee = (parado) => S.gpPedalDe(S.gpVolLee(sensor(lado, parado, 0, 'adelante', signo, 0.2), st).p);
      lee(-120); lee(-120);
      for (let i = 0; i < 180; i++) lee(30 + (i % 40));
      assert.equal(lee(50).th, 1); assert.deepEqual(lee(15), { th: 0, br: 0 }); assert.equal(lee(-20).br, 1); assert.equal(lee(88).th, 1);
    });
    // (en /gps el lado además se corrige con el celular claramente de lado, gp-volante-lado.test.js; partiendo acostado, es lo mismo)
    test(`/gps volante: gira igual que el del juego en vivo en todos los ángulos, también pasado la vertical sin invertirse (${nom})`, () => {
      for (const eje of ['adelante', 'pantalla']) {
        const a = { side: 0, ori: lado }; const b = { side: 0, ori: lado };
        const pasos = []; for (const parado of [45, 80, 60, 30, 15, 10, 0, -10, -15, -30, -45, -90, -100, -150, 20, 45, 90]) for (const giro of [0, 20, -20, 8, -8, 45, -45]) pasos.push([parado, giro]);
        let z1 = null; let z2 = null;
        for (const [parado, giro] of pasos) {
          if (eje === 'pantalla' && Math.abs(parado) > 45) continue;
          const s0 = sensor(lado, parado, giro, eje, signo, 0);
          const v1 = gpVolLee(s0, a); const v2 = S.gpVolLee(s0, b);
          if (z1 === null) { z1 = v1.r; z2 = v2.r; }
          assert.equal(v2.r, v1.r, `giro igual a ${parado}° / ${giro}°`); assert.equal(b.side, a.side, `lado igual a ${parado}°`);
          assert.equal(S.gpVolDe(v2.r, z2), gpVolDe(v1.r, z1), `volante igual a ${parado}° / ${giro}°`);
        }
      }
    });
  }
}

// Cote, 27 dic (tras Frida, dos pilotos 15 a 25 s frenando con el celular parado): «Inclina hacia adelante para acelerar».
// El freno y los puntos de inclinación quedan igual; el aviso sale con el auto casi detenido y el pedal en freno más de 1,5 s
test('el celular del piloto avisa «Inclina hacia adelante para acelerar» si queda detenido frenando', () => {
  for (const f of ['public/carrera-ui.js', 'public/gpsim/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js']) {
    const s = require('fs').readFileSync(require('path').join(__dirname, '../..', f), 'utf8');
    assert.ok(s.includes("const t = 'Inclina hacia adelante para acelerar';"), f);
    assert.ok(s.includes('if (gpFrenoAt && now - gpFrenoAt > 1500)'), f);
  }
});
