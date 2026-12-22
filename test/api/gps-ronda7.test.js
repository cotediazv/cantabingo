// /gps ronda 7 (consejo, 22 dic), parte (a): las tomas de la tele. Sin dibujar: la geometría de las tomas.
// 1) a bordo en la tele, siempre la cámara de la v5 con su lente (nunca el lente viejo LENTE_V / OJO_ABORDO);
// 2) la toma de la parrilla con los 5 autos enteros (ancho, nariz, cabeza y orejas), con el cuadro bajado antes del lente;
// 3) ninguna toma tapada: si un auto queda entre la cámara y el líder a menos de ~15 m (a la escala humana del estadio),
//    la cámara sube o se corta a otra; las fijas del plano suben hasta ver la pista y la de la meta va al borde del techo.
// Solo en las copias de /gps (gp-prueba.js, gps/, public/gpsim/).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '../..');
const g3 = fs.readFileSync(path.join(ROOT, 'public/gpsim/gp3d.js'), 'utf8');
const G = (() => { const win = {}; vm.runInNewContext(g3, { window: win, document: undefined, console }); return win.GP3D; })();

const L = 13.632; // el largo del auto en el estadio (EM.autoLargo)
const EH = 2.5; // la escala humana del plano
const R = L * 0.6; // TAPA.radio
const DMAX = 15 * EH; // TAPA.dmax
const ABRE = Math.tan(25 * Math.PI / 180) * 16 / 9; // la de atrás: lente de 50°, en 16:9

test('/gps ronda 7 (a, 3): las reglas de la toma tapada están en el motor, con los números del consejo', () => {
  assert.ok(G && typeof G.tapada === 'function' && typeof G.lenteParrilla === 'function', 'GP3D.tapada y GP3D.lenteParrilla');
  assert.match(g3, /var TAPA = \{ dmax: 15 \* EH, radio: 0\.6, sube: \[0, 1, 2\] \};/, '~15 m a la escala humana; sube de a un largo de auto, dos veces');
  // la de atrás: sube si la tapan y, si sigue tapada, el director no la elige (corta a otra)
  assert.match(g3, /if \(n === 'atras'\) return !!racing && \(!OCL\.listo \|\| detrasPos\(OCL\.lq\) != null\);/);
  assert.match(g3, /else if \(n === 'atras' && lead && detras\(leadQ, now\)\)/, 'si no hay altura libre, la de atrás no se dibuja');
  // las fijas que siguen al líder: no sirven si un auto o algo del estadio lo tapa
  assert.match(g3, /return !!CAMS\[n\] && enRango\(n, sv\) && !fijaTapada\(n, sv\);/);
  // la de la meta ya no queda detrás de la tribuna (techo y pits tapaban medio cuadro): va al borde del techo, como la de costado
  assert.match(g3, /if \(off0 > back1 && \(id === 'costado' \|\| id === 'meta'\)\)/);
  assert.match(g3, /if \(!despejado && !window\.GP_SIN_TAPA\) despejar\(\);/, 'las fijas suben hasta ver su punto de mira');
});

test('/gps ronda 7 (a, 3): un auto entre la cámara y el líder tapa la toma; uno a un lado o lejos, no', () => {
  const c = [0, 12.16, 0]; const t = [0, 5.5, 39.68]; // la de atrás del plano: 39,68 m detrás del líder, 12,16 m de alto
  assert.equal(G.tapada(c, t, [], R, DMAX), false, 'sin autos, libre');
  assert.equal(G.tapada(c, t, [[0, 5.5, 12]], R, DMAX), true, 'el segundo justo detrás del líder, a 12 m de la cámara (tv-36, b-tv-11-atras)');
  assert.equal(G.tapada(c, t, [[0, 5.5, 25]], R, DMAX), true, 'a 25 m de la cámara, todavía dentro de los ~15 m humanos');
  assert.equal(G.tapada(c, t, [[0.5, 12, 0.4]], R, DMAX), true, 'la cámara dentro del conejo de otro (c7f/t13)');
  assert.equal(G.tapada(c, t, [[30, 5.5, 20]], R, DMAX), false, 'un auto 30 m a un lado no tapa');
  assert.equal(G.tapada(c, t, [[0, 5.5, 60]], R, DMAX), false, 'el que va delante del líder no tapa');
  // con el lente: el que entra al cuadro de muy cerca también tapa (las orejas de un tercio del cuadro, g05-tele1)
  assert.equal(G.tapada(c, t, [[14, 5.5, 16]], R, DMAX), false, 'sin el lente, fuera del tubo');
  assert.equal(G.tapada(c, t, [[14, 5.5, 16]], R, DMAX, ABRE), true, 'con el lente, adentro del cuadro y a 16 m: tapa');
  assert.equal(G.tapada(c, t, [[14, 5.5, 60]], R, DMAX, ABRE), false, 'más allá del líder, no');
  // subir la cámara de a un largo de auto deja ver al líder por encima del que lo sigue de lejos
  const seg = [[0, 5.5, 6]];
  const libre = [0, 1, 2].map((u) => !G.tapada([0, 12.16 + u * L, 0], t, seg, R, DMAX));
  assert.deepEqual(libre, [false, true, true], 'tapada a 12 m; libre al subir un largo');
});

test('/gps ronda 7 (a, 2): la toma de la parrilla deja los 5 autos enteros con el cuadro ya bajado', () => {
  const asp = 16 / 9; const bajo = 0.12; const margen = 1.06;
  // las esquinas de las cajas de 5 autos en la cámara (x a la derecha, y arriba, z hacia atrás): la pole, cerca y abajo a la derecha
  const pts = [];
  [[6, -4, -18], [-2, -2, -34], [4, -1, -52], [-4, 0, -70], [2, 1, -88]].forEach(([x, y, z]) => {
    for (let i = 0; i < 8; i++) pts.push([x + (i & 1 ? 4.5 : -4.5), y + (i & 2 ? 11 : 0), z + (i & 4 ? 7 : -7)]);
  });
  const t = G.lenteParrilla(pts, asp, bajo, margen);
  // el cuadro corrido hacia abajo «bajo»: en alto, de −t(1 − 2·bajo) a t(1 + 2·bajo); en ancho, ±t·asp
  pts.forEach(([x, y, z]) => {
    const px = x / -z; const py = y / -z;
    assert.ok(Math.abs(px) <= t * asp + 1e-9, 'entero a lo ancho: ' + [x, y, z]);
    assert.ok(py <= t * (1 + 2 * bajo) + 1e-9 && py >= -t * (1 - 2 * bajo) - 1e-9, 'entero a lo alto: ' + [x, y, z]);
  });
  // y ajustado: con un lente 8 % más cerrado, alguna esquina queda fuera
  const t2 = t / margen * 0.92;
  assert.ok(pts.some(([x, y, z]) => Math.abs(x / -z) > t2 * asp || y / -z > t2 * (1 + 2 * bajo) || y / -z < -t2 * (1 - 2 * bajo)), 'el lente es el justo, con su margen');
  // el motor la usa con las 8 esquinas de cada auto (con su conejo) y el mismo «bajo» del corrimiento
  assert.match(g3, /bb\.setFromObject\(rivals\[q\]\.g\); for \(var c8 = 0; c8 < 8; c8\+\+\)/);
  assert.match(g3, /var tP = lenteParrilla\(pts, CW \/ CH, P0\.bajo, P0\.margen\);/);
  assert.match(g3, /ecam\.setViewOffset\(CW, CH, 0, -CH \* P0\.bajo, CW, CH\); ecam\.updateProjectionMatrix\(\);/);
});

test('/gps ronda 7 (a, 1): a bordo en la tele, siempre la cámara de la v5 con su lente', () => {
  // si la cámara del GLB de ese color no se puede armar, la tele corta al dron: nunca se dibuja con LENTE_V / OJO_ABORDO
  assert.match(g3, /var povBien = !!\(POV && POV\.glb && povCam\(\)\);/);
  assert.match(g3, /if \(window\.GPPov && !povBien\) \{ lead\.g\.visible = true; me\.g\.visible = false; n = 'dron';/);
  assert.match(g3, /if \(n === 'abordo'\) \{ rc = cam; camS\.n = 'abordo'; camS\.last = now; \}/, 'la cámara a bordo solo con la v5 armada');
  // povCam deja el lente de la v5 (el mismo ancho del celular aprobado, 844 x 390) y nada lo pisa después
  assert.match(g3, /cam\.fov = POV\.fov \|\| 70; if \(EST && POV\.aspecto\) cam\.fov = 2 \* Math\.atan\(Math\.tan\(\(POV\.fov \|\| 70\) \* D2R \/ 2\) \* POV\.aspecto \/ \(CW \/ CH\)\) \/ D2R;/);
  const tras = g3.slice(g3.indexOf('var povBien = '), g3.indexOf("if (n === 'abordo') { rc = cam;"));
  assert.doesNotMatch(tras, /cam\.fov =/, 'después de povCam nadie cambia el lente');
});
