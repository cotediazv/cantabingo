// /gps: la vista a bordo nueva de gp-glb (900a5a0 y 33395f5) copiada en public/gpsim/. Las mismas revisiones de
// test/api/gp-aprobado.test.js, sobre la copia de /gps (los archivos del juego en vivo no se tocan).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const lee = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

test('/gps: Grand Prix ronda 6: a bordo, el autito chocador de cada monito con el encuadre aprobado y confeti solo con el festejo', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  // Cote, 22 dic: «El auto tiene que ser el mismo, el que tiene cada monito. Pero la vista tiene que ser esta.»
  assert.match(g3, /function cabinaAutito\(g, mesh, fM, vG(, fL)?\)/, 'la cabina del autito chocador (capó, costados, anillo de goma, espejos y piernas)');
  assert.doesNotMatch(g3, /function ff1600|FF\.nariz|la goma delantera con su llanta/, 'sin ruedas de fórmula a la vista');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(anillo, true\)/, 'el anillo de goma negro alrededor, como el de la pista');
  assert.match(g3, /var vG = new T\.MeshBasicMaterial\(\{ map: reflejo\(\), fog: false \}\)/, 'espejos de verdad: el vidrio con reflejo');
  assert.match(g3, /new T\.CylinderGeometry\(0\.12, 0\.2, E\.pie, 12\)/, 'el pie corto del espejo, pegado a la carrocería (claude/gp-glb c6df6f0)');
  assert.match(g3, /pin\.envMap = AUTO\.cielo\(T\); pin\.combine = T\.MixOperation; pin\.reflectivity = 0\.14;/, 'a bordo, el mismo cielo reflejado aprobado');
  assert.match(g3, /var vv = AUTO && AUTO\.vivo \? AUTO\.vivo\(T, col\) : null;/, 'a bordo, los mismos colores vivos aprobados');
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'el confeti solo con el festejo');
  assert.match(g3, /cb\.visible = false;/, 'el borde en dientes de sierra del GLB no se ve a bordo');
  const a = lee('public/gpsim/gp-auto3d.js');
  assert.match(a, /function buzo\(T, nm, cn, nodo\)/, 'las franjas del buzo en el sombreador, de borde recto');
  assert.match(g3, /AUTO\.buzo\(T, nm, mt\.userData\.cn, mt\.userData\.gpNodo\)/, 'también en el Phong del juego');
});

test('/gps: Grand Prix: la misma hora y la misma luz de noche en todas las vistas (Code 0, 22 dic)', () => {
  const c = lee('public/gpsim/carrera-ui.js');
  assert.match(c, /const gpNoche = \(P\) => \(P\.noche \? P : Object\.assign\(\{\}, P, \{ noche: true \}\)\);/, 'la noche forzada');
  assert.match(c, /now, M, V, gpNoche\(PISTAS\[key\] \|\| PISTAS\.base\), key\);/, 'el celular, la vista a bordo y el tablero dibujan de noche');
  assert.match(c, /if \(st\.cfg && st\.cfg\.modo === 'gp'\) return 'noche';/, 'el tablero, de noche');
  // y la noche en el motor 3D es una sola: el mismo cielo, la misma niebla y las mismas luces
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /var night = !!P\.noche; var sky0 = night \? '#0b0f22' : '#c4d3e0';/, 'el cielo de noche');
  const fn = new Function(c.match(/const gpNoche = [^\n]+/)[0] + '; return gpNoche;')();
  assert.strictEqual(fn({ a: 1 }).noche, true); const n = { noche: true }; assert.strictEqual(fn(n), n);
});

test('/gps: Grand Prix ronda 6: manos de verdad (modelo con licencia MIT) con el puño cerrado en el aro', () => {
  const g3 = lee('public/gpsim/gp3d.js'); const a = lee('public/gpsim/gp-auto3d.js');
  assert.match(a, /manoD: '\/gpsim\/img\/mano-der\.glb', manoI: '\/gpsim\/img\/mano-izq\.glb'/, 'los dos modelos de mano');
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'public/gpsim/img/mano-der.glb')) && fs.existsSync(path.join(__dirname, '..', '..', 'public/gpsim/img/mano-izq.glb')), 'los archivos de las manos');
  assert.match(g3, /function manoGLB\(HM, sd, hg, gM, gl, gV, gC\)/, 'la mano del modelo en el aro');
  assert.match(g3, /rotation\.x -= MANO\.curl\[i\];/, 'los dedos se cierran');
  assert.match(g3, /if \(HM\) manoGLB\(HM, sd, hg, gH, gl, gV, gC\);/, 'con el guante del color del equipo');
  assert.match(g3, /var cG = new T\.Color\(cV\)\.multiplyScalar\(GUANTE\.tono\); car\.hands\.gV\.color\.copy\(cG\);/, 'el guante cambia con el equipo (más oscuro, de cuero; claude/gp-glb ba47a1a)');
  assert.match(g3, /function sombraMano\(sm\)/, 'los nudillos marcados: las sombras suaves del guante');
  assert.match(g3, /gV\.vertexColors = true;/, 'las sombras en el color de cada punto');
  assert.match(lee('docs/gran-premio.md'), /WebXR Input Profiles[\s\S]{0,200}licencia MIT/, 'la licencia anotada');
});

test('/gps: Grand Prix ronda 7: costados redondos del autito (sin placas negras) y asfalto de noche iluminado', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /var MANO_LADO = \{ pw: 2\.3, borde: 0\.3, tina: 0\.55 \};/, 'los costados redondeados, el borde y la tina');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(pts\), 40, MANO_LADO\.borde, 14, false\), pin, ff\)/, 'el borde de arriba, del color del equipo');
  assert.match(g3, /var pared = mesh\(gw, tin, ff\);/, 'la tina gris oscura, abierta hacia afuera');
  assert.match(g3, /var GP_ASFALTO_NOCHE = 0\.55;/, 'el asfalto de noche');
  assert.match(g3, /asphM\.emissive\.setHex\(night \? 0xffffff : 0x000000\); asphM\.emissiveIntensity = night \? GP_ASFALTO_NOCHE : 0;/, 'con sus propios colores (los de la pista del tablero), sin pasarlos');
});

test('/gps: la pantallita del volante muestra el lugar (no «[object Object]»)', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /if \(typeof S\.pos === 'number'\) pos = S\.pos;/, 'S.pos del celular es un objeto (los adelantamientos): solo se usa si es un número');
  assert.match(lee('public/gpsim/carrera-ui.js'), /const pos = S\.pos \|\| \(S\.pos = \{\}\);/);
});
