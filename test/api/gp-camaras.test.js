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

test('la parrilla sin los equipos eliminados', () => {
  for (const f of UIS) {
    const ui = lee(f);
    const i = ui.indexOf('const gpTvRows = (st) => {'); const lin = ui.slice(i, ui.indexOf('\n', ui.indexOf("if (f === 'parrilla')", i)));
    assert.match(lin, /\.filter\(\(hn\) => !\(by\[hn\] && by\[hn\]\.out\)\)/, `${f}: la parrilla sin eliminados`);
    // la torre de la parrilla, con un eliminado en el orden de la clasificación
    const src = ui.slice(i, ui.indexOf("if (f === 'pilotos')", i));
    const gpTvRows = new Function('gpTvFase', 'gpV', 'gpMs', `${src} return rows; }; return gpTvRows;`.replace('return rows; }; return gpTvRows;', 'return []; }; return gpTvRows;'))(() => 'parrilla', () => true, (x) => String(x));
    const st = { horses: [0, 1, 2, 3, 4].map((h) => ({ horse: h, hname: `E${h}`, color: '#fff', out: h === 1 })), gp: { clas: { order: [1, 0, 2, 3, 4], t: { 1: 60000, 0: 60500, 2: 61000, 3: 61200, 4: 62000 } } } };
    const rows = gpTvRows(st);
    assert.deepEqual(rows.map((r) => r.h), [0, 2, 3, 4], `${f}: el eliminado (la pole de la clasificación) ya no aparece`);
    assert.equal(rows[0].gap, 'POLE'); assert.equal(rows[0].pos, 1); assert.equal(rows[1].gap, '+0.500');
  }
});
