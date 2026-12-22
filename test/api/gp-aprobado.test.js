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

test('Grand Prix ronda 6: cabina propia del FF1600 a bordo y confeti solo con el festejo', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /function ff1600\(g, mesh, fM, vG\)/, 'la cabina, la nariz, las gomas, los espejos y las piernas del FF1600');
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'el confeti solo con el festejo');
  assert.match(g3, /cb\.visible = false;/, 'el borde en dientes de sierra del GLB no se ve a bordo');
  const a = lee('public/gp-auto3d.js');
  assert.match(a, /function buzo\(T, nm, cn, nodo\)/, 'las franjas del buzo en el sombreador, de borde recto');
  assert.match(g3, /AUTO\.buzo\(T, nm, mt\.userData\.cn, mt\.userData\.gpNodo\)/, 'también en el Phong del juego');
});
