// Las 500 Millas (Cote, 27 dic): cámaras frontales desde las esquinas, a bordo del 1.º, 2.º y 3.º con «ON BOARD EQUIPO …»,
// el dron de cine, autos sólidos, la parrilla sin los eliminados y el sonido del tablero (semáforo, motores y el motor del
// auto a bordo más fuerte). En el vivo y en las copias /gpp y /gpt; /gps (public/gpsim/) no cambia.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const UIS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js'];

test('autos sólidos en la práctica y la vuelta lanzada', () => {
  for (const f of UIS) assert.doesNotMatch(lee(f), /fctx\.globalAlpha = 0\.55/, `${f}: sin autos fantasma`);
});
