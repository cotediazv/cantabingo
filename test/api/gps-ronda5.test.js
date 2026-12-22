// /gps ronda 5 (Code 0 y el consejo, 22 dic): las fallas que Code 0 encontró probando fc76540 en local y los puntos del
// diseñador. Solo en las copias de /gps (gp-prueba.js, gps/, public/gpsim/): el juego en vivo no se toca.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const g3 = lee('public/gpsim/gp3d.js');
const au = lee('public/gpsim/gp-auto3d.js');
const css = lee('public/gpsim/gps.css');
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };

test('/gps ronda 5 (Code 0, 1): a bordo en la transmisión, la pantallita del volante muestra el lugar y la vuelta de ese piloto', () => {
  // la llamada había quedado dentro de un comentario («// (el lugar de la torre, si viene) tablero(…)»): la pantallita salía negra
  const i = g3.indexOf("if (n === 'abordo' && lead) {"); const j = g3.indexOf("rc = cam; camS.n = 'abordo';", i); assert.ok(i > 0 && j > i);
  const ab = g3.slice(i, j);
  assert.match(ab, /\n {10}tablero\(\{ d: leadQ\.f, pos: posL \}, \[\], op\.vueltas \|\| 3, op\.vueltas \|\| 3\);/, 'la llamada, como instrucción propia');
  assert.doesNotMatch(ab, /\/\/[^\n]*tablero\(/, 'no dentro de un comentario');
  // y la pantallita escribe «P n» y «V v/N» con lo que recibe
  const tb = g3.match(/function tablero\(S, others, M, V\) \{[\s\S]*?\n {4}\}/)[0];
  assert.match(tb, /var big = 'P' \+ pos; var small = 'V ' \+ lap \+ '\/' \+ V;/);
  assert.match(tb, /if \(typeof S\.pos === 'number'\) pos = S\.pos;/);
});

test('/gps ronda 5 (Code 0, 2): el buzo del conejo es tela mate en todas las cámaras; la cabina con los brazos de la 7k', () => {
  assert.match(au, /var GP_TELA = 'float gpT = 0\.0; \{ vec3 cT = diffuseColor\.rgb; float mT = min\(min\(cT\.r, cT\.g\), cT\.b\); if \(vGpP\.y > 0\.2 && mT > 0\.3 && max\(max\(cT\.r, cT\.g\), cT\.b\) - mT < 0\.34\) gpT = 1\.0; \}';/);
  assert.match(au, /'#include <map_fragment>\\n' \+ GP_TELA \+ '\\nfloat gpS = 0\.0;/, 'se marca antes de pintar la franja');
  assert.match(au, /\.replace\('#include <specularmap_fragment>', '#include <specularmap_fragment>\\nspecularStrength \*= 1\.0 - gpT;'\)/, 'sin brillo ni cielo reflejado (el Mix del cielo usa specularStrength)');
  // la cabina a bordo (celular y transmisión): un solo material de manga, mate, con la franja ancha y la muñeca angosta
  assert.equal((g3.match(/var wM = /g) || []).length, 1);
  assert.match(g3, /var wM = new T\.MeshLambertMaterial\(\{ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: MANO\.mangaLuz \}\);/);
  assert.match(g3, /franja: \[6\.75, 2\.5\],/);
  // la transmisión usa la misma cabina (me.hands) que el celular
  assert.match(g3, /if \(me\.hands\) \{ me\.hands\.vol\.rotation\.z = -\(leadQ\.yaw \|\| 0\) \* 4; brazos\(me\); \}/);
});

test('/gps ronda 5 (Code 0, 3): en el podio, el confeti y las serpentinas van debajo de todos los textos (tablero y GC)', () => {
  const r = css.slice(css.indexOf('/* ronda 5 (Code 0, 22 dic: «en el podio las serpentinas'));
  assert.match(r, /#cr > \.gp-fx, #crg > \.gp-fx \{ z-index: 2; \}/);
  for (const s of ['#crg .crg-top', '#crg .crg-low']) assert.match(r, new RegExp(`${s.replace(/\./g, '\\.')} \\{ z-index: 5; \\}`));
  assert.match(r, /#crg > \.cr-qr, #crg \.cr-qr\.gps-qrt \{ z-index: 5; \}/);
  assert.match(css, /body\.gps-podon #cr \.cr-hd, body\.gps-podon #cr \.cr-mid \{ position: relative; z-index: 7; \}/);
  assert.match(css, /body\.gps-podon #cr \.cr-ft \{ z-index: 7; \}/);
  // el lienzo de los fuegos se crea con la clase gp-fx (la que baja de capa)
  assert.match(ui, /cv\.className = 'gp-fx';/);
  assert.ok(linea('gpFx'));
});
