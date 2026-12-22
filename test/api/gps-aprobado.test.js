// /gps: la vista a bordo nueva de gp-glb (900a5a0 y 33395f5) copiada en public/gpsim/. Las mismas revisiones de
// test/api/gp-aprobado.test.js, sobre la copia de /gps (los archivos del juego en vivo no se tocan).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const lee = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

test('/gps: Grand Prix ronda 6: el autito chocador de cada monito y confeti solo con el festejo (a bordo: la v5, gps-ronda6)', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  // (Code 0, 22 dic: la cabina hecha a mano que probaba esta prueba se quitó de /gps; a bordo va solo la v5)
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'el confeti solo con el festejo');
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

test('/gps: Grand Prix ronda 7: asfalto de noche iluminado', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /var GP_ASFALTO_NOCHE = 0\.55;/, 'el asfalto de noche');
  assert.match(g3, /asphM\.emissive\.setHex\(night \? 0xffffff : 0x000000\); asphM\.emissiveIntensity = night \? GP_ASFALTO_NOCHE : 0;/, 'con sus propios colores (los de la pista del tablero), sin pasarlos');
});

