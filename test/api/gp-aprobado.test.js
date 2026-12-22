// Grand Prix: los colores y la laca que Cote aprobó el 22 dic («Sí»). Si cambia uno de estos valores, la prueba falla:
// el plano, el estadio y los PNG tienen que seguir usando los mismos (docs/gran-premio.md, «Cote, 22 dic: aprobado»).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const lee = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

test('Grand Prix: colores, laca, cielo y luces aprobados por Cote (22 dic)', () => {
  const a = lee('public/gp-auto3d.js'); const g3 = lee('public/gp3d.js'); const gh = lee('scripts/gp-autos/g.html');
  assert.match(a, /var VIVO = \{ rojo: \[196, 6, 14\], celeste: \[0, 104, 196\], verde: \[16, 162, 30\], amarillo: \[214, 162, 0\], morado: \[86, 22, 186\] \};/, 'los colores vivos');
  assert.match(a, /roughness: mt\.roughnessMap \? 0\.8 : 0\.24, metalness: 0\.05, clearcoat: 1, clearcoatRoughness: 0\.08, envMap: cielo\(T\), envMapIntensity: 0\.45 \}/, 'la laca');
  assert.match(a, /g\.addColorStop\(0, '#3d7fd6'\); g\.addColorStop\(0\.32, '#8fc0ee'\); g\.addColorStop\(0\.48, '#f4f7fb'\); g\.addColorStop\(0\.52, '#6b6f78'\); g\.addColorStop\(1, '#1b1c21'\);/, 'el cielo reflejado');
  assert.match(gh, /new T\.HemisphereLight\('#ffffff', '#3a3a4a', 0\.4\)/, 'la luz de cielo de prueba');
  assert.match(gh, /new T\.DirectionalLight\('#ffffff', 1\.15\); k\.position\.set\(-3, 10, 4\);/, 'la luz principal de prueba');
  assert.match(gh, /new T\.DirectionalLight\('#dfe6ff', 0\.35\); f\.position\.set\(6, 4, -6\);/, 'el relleno de prueba');
  assert.match(gh, /GPAuto3D\.entorno\(T, R\)/, 'el entorno de prueba');
  assert.match(g3, /nm\.emissiveIntensity = 0\.5; nm\.shininess = 120; nm\.specular\.setHex\(0xb4b4b4\);/, 'el brillo en el juego');
  assert.match(g3, /nm\.reflectivity = 0\.14;/, 'el cielo reflejado en el juego');
});

test('Grand Prix ronda 6: a bordo, el autito chocador de cada monito con el encuadre aprobado y confeti solo con el festejo', () => {
  const g3 = lee('public/gp3d.js');
  // Cote, 22 dic: «El auto tiene que ser el mismo, el que tiene cada monito. Pero la vista tiene que ser esta.»
  assert.match(g3, /function cabinaAutito\(g, mesh, fM, vG\)/, 'la cabina del autito chocador (capó, costados, anillo de goma, espejos y piernas)');
  assert.doesNotMatch(g3, /function ff1600|FF\.nariz|la goma delantera con su llanta/, 'sin ruedas de fórmula a la vista');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(anillo, true\)/, 'el anillo de goma negro alrededor, como el de la pista');
  assert.match(g3, /var vG = new T\.MeshBasicMaterial\(\{ map: reflejo\(\), fog: false \}\)/, 'espejos de verdad: el vidrio con reflejo');
  assert.match(g3, /new T\.CylinderGeometry\(0\.035, 0\.045, 1\.5, 10\)/, 'el brazo fino del espejo');
  assert.match(g3, /pin\.envMap = AUTO\.cielo\(T\); pin\.combine = T\.MixOperation; pin\.reflectivity = 0\.14;/, 'a bordo, el mismo cielo reflejado aprobado');
  assert.match(g3, /var vv = AUTO && AUTO\.vivo \? AUTO\.vivo\(T, col\) : null;/, 'a bordo, los mismos colores vivos aprobados');
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'el confeti solo con el festejo');
  assert.match(g3, /cb\.visible = false;/, 'el borde en dientes de sierra del GLB no se ve a bordo');
  const a = lee('public/gp-auto3d.js');
  assert.match(a, /function buzo\(T, nm, cn, nodo\)/, 'las franjas del buzo en el sombreador, de borde recto');
  assert.match(g3, /AUTO\.buzo\(T, nm, mt\.userData\.cn, mt\.userData\.gpNodo\)/, 'también en el Phong del juego');
});

test('Grand Prix: la misma hora y la misma luz de noche en todas las vistas (Code 0, 22 dic)', () => {
  const c = lee('public/carrera-ui.js');
  assert.match(c, /const gpNoche = \(P\) => \(P\.noche \? P : Object\.assign\(\{\}, P, \{ noche: true \}\)\);/, 'la noche forzada');
  assert.match(c, /now, M, V, gpNoche\(PISTAS\[key\] \|\| PISTAS\.base\), key\);/, 'el celular, la vista a bordo y el tablero dibujan de noche');
  assert.match(c, /if \(st\.cfg && st\.cfg\.modo === 'gp'\) return 'noche';/, 'el tablero, de noche');
  // y la noche en el motor 3D es una sola: el mismo cielo, la misma niebla y las mismas luces
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var night = !!P\.noche; var sky0 = night \? '#0b0f22' : '#c4d3e0';/, 'el cielo de noche');
  const fn = new Function(c.match(/const gpNoche = [^\n]+/)[0] + '; return gpNoche;')();
  assert.strictEqual(fn({ a: 1 }).noche, true); const n = { noche: true }; assert.strictEqual(fn(n), n);
});

test('Grand Prix ronda 6: manos de verdad (modelo con licencia MIT) con el puño cerrado en el aro', () => {
  const g3 = lee('public/gp3d.js'); const a = lee('public/gp-auto3d.js');
  assert.match(a, /manoD: '\/img\/gp\/mano-der\.glb', manoI: '\/img\/gp\/mano-izq\.glb'/, 'los dos modelos de mano');
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'public/img/gp/mano-der.glb')) && fs.existsSync(path.join(__dirname, '..', '..', 'public/img/gp/mano-izq.glb')), 'los archivos de las manos');
  assert.match(g3, /function manoGLB\(HM, sd, hg, gM, gl, gV\)/, 'la mano del modelo en el aro');
  assert.match(g3, /rotation\.x -= MANO\.curl\[i\];/, 'los dedos se cierran');
  assert.match(g3, /if \(HM\) manoGLB\(HM, sd, hg, gH, gl, gV\);/, 'con el guante del color del equipo');
  assert.match(g3, /car\.hands\.gH\.color\.set\(cV\);[^\n]*car\.hands\.gV\.color\.set\(cV\);/, 'el guante cambia con el equipo');
  assert.match(g3, /function sombraMano\(sm\)/, 'los nudillos marcados: las sombras suaves del guante');
  assert.match(g3, /gV\.vertexColors = true;/, 'las sombras en el color de cada punto');
  assert.match(lee('docs/gran-premio.md'), /WebXR Input Profiles[\s\S]{0,200}licencia MIT/, 'la licencia anotada');
});

test('Grand Prix ronda 7: costados redondos del autito (sin placas negras) y asfalto de noche iluminado', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var MANO_LADO = \{ pw: 2\.3, borde: 0\.2, tina: 0\.55 \};/, 'los costados redondeados, el borde y la tina');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(pts\), 40, MANO_LADO\.borde, 14, false\), pin, ff\)/, 'el borde de arriba, del color del equipo');
  assert.match(g3, /var pared = mesh\(gw, tin, ff\);/, 'la tina gris oscura, abierta hacia afuera');
  assert.match(g3, /var GP_ASFALTO_NOCHE = 0\.55;/, 'el asfalto de noche');
  assert.match(g3, /asphM\.emissive\.setHex\(night \? 0xffffff : 0x000000\); asphM\.emissiveIntensity = night \? GP_ASFALTO_NOCHE : 0;/, 'con sus propios colores (los de la pista del tablero), sin pasarlos');
});
