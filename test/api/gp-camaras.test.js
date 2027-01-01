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

test('cámaras: esquinas de frente, a bordo por turno (1.º, 2.º, 3.º) y el dron de cine en el director', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var ESQS = CURV\.map\(function \(cr\) \{/, 'una cámara por curva');
  assert.match(g3, /if \(id === 'esquina'\) return esqDe\(ldK\) >= 0/, 'la esquina solo con el líder viniendo de frente');
  assert.match(g3, /var ABO_TURNO = \[1, 2, 3\];/, 'a bordo del 1.º, 2.º y 3.º');
  assert.match(g3, /var seq = racing \? \['esquina', 'abordo', 'vuelo', 'frente', 'atras', 'esquina', 'abordo', 'costado', 'vuelo', 'abordo', 'meta'\] : \['dron', 'frente', 'meta'\];/);
  assert.match(g3, /if \(n === 'abordo' \|\| n === 'vuelo'\) return !!racing;/);
  assert.match(g3, /return \{ canvas: cv, cam: n, abordo: n === 'abordo' && abQ \? abQ\.horse : null \};/, 'la tele dice de quién es la toma a bordo');
  assert.match(g3, /var VUELO = \{ radio: \[4\.2, 2\.6\], alto: \[2\.6, 1\.25\]/, 'el dron baja hasta ver los conejos');
  assert.match(g3, /CAMS\.dron\.pos\.set\(0, camPl\('dron'\)\.alto, 0\);/, 'el dron fijo sigue para antes de largar');
  assert.ok(!/public\/gpsim/.test(lee('public/carrera-ui.js').match(/add\('\/gp3d\.js', make\)/)[0]), 'el vivo usa el gp3d.js de la raíz');
});

test('el letrero «ON BOARD EQUIPO …» con el nombre del equipo', () => {
  for (const f of UIS) {
    const ui = lee(f); const lin = ui.split('\n').find((l) => /const gpObTxt = /.test(l));
    assert.ok(lin, `${f}: gpObTxt`);
    const gpObTxt = new Function(`${lin.replace(/ \/\/ .*$/, '')}; return gpObTxt;`)();
    assert.equal(gpObTxt({ hname: 'Equipo Rojo' }), 'ON BOARD EQUIPO ROJO');
    assert.equal(gpObTxt({ hname: 'Equipo Amarillo' }), 'ON BOARD EQUIPO AMARILLO');
    assert.equal(gpObTxt(null), '', 'sin toma a bordo, sin letrero');
    assert.match(ui, /<div class="cr-tvob" data-tvob hidden><\/div>/);
    assert.match(ui, /est\.cam = r3 \? r3\.cam : ''; est\.abordo = r3 && r3\.abordo != null \? r3\.abordo : null;/);
  }
  for (const f of ['public/gp-vivo.css', 'public/gppsim/gp-vivo.css', 'public/gptsim/gp-vivo.css']) assert.match(lee(f), /#cr \.cr-tv \.cr-tvob \{/, `${f}: el letrero`);
});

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

test('el tablero suena en Las 500 Millas: semáforo, motores y el motor a bordo más fuerte; ?mudo, no (el GC, solo en el vivo y si está encendido)', () => {
  for (const f of UIS) {
    const ui = lee(f);
    assert.doesNotMatch(ui, /if \(gpV\(\)\) return null; \/\/ \(el Grand Prix no suena en el tablero/, `${f}: el tablero ya no se calla en Las 500 Millas`);
    assert.match(ui, /const MUDO = new URLSearchParams\(location\.search\)\.has\('mudo'\);/, `${f}: ?mudo=1 lo calla`);
    assert.match(ui, /if \(MUDO \|\| typeof sfx === 'undefined' \|\| !sfx\.ready\(\)\) return null;/, `${f}: solo con «Activar sonido» (sfx, que de pie no se activa)`);
    assert.match(ui, /const stopCount = countdown\(\(\) => st0, box\.querySelector\('\[data-count\]'\), true\);/, `${f}: el semáforo en el tablero`);
    // el GC: en las copias /gpp y /gpt sin sonido; en el vivo, el semáforo suena también en el GC si su sonido está encendido
    // (Cote, 1 ene: «Necesitamos que el GC también pueda tener el sonido de los juegos que aparecen en el tablero»; ver gc-sonido.test.js)
    if (f === 'public/carrera-ui.js') assert.match(ui, /const stopCount = countdown\(\(\) => st0, box\.querySelector\('\[data-count\]'\), \(\) => sfx\.aqui\(false\)\);/, `${f}: el semáforo en el GC`);
    else assert.match(ui, /const stopCount = countdown\(\(\) => st0, box\.querySelector\('\[data-count\]'\), false\);/, `${f}: el GC sin sonido`);
    assert.match(ui, /const ENG_ABORDO = 0\.14;/); assert.match(ui, /drive\(c, v, h\.turbo, brake, gpT && onb === h\.horse \? ENG_ABORDO : ENG_VOL\[rk\.indexOf\(h\.horse\)\] \|\| 0\);/, `${f}: el motor a bordo, más fuerte`);
    assert.match(ui, /const snd = crSound\(\(\) => box\._crCars, \(\) => \(box\._crEst && box\._crEst\.cam === 'abordo' \? box\._crEst\.abordo : null\)\);/, `${f}: el tablero sabe de quién es la toma a bordo`);
    assert.match(ui, /if \(gpT\) \{ \/\* \(Las 500 Millas: sin fanfarria\) \*\/ \}/, `${f}: solo lo pedido: sin fanfarria`);
    assert.match(ui, /const isFinal = st\.race && st\.race === st\.races && st\.phase === 'race' && !gpT;/);
    assert.match(ui, /if \(!gpT && ord && lastOrder && ord !== lastOrder\) whoosh\(t\);/);
  }
  const app = lee('public/app.js');
  assert.match(app, /const mute = new URLSearchParams\(location\.search\)\.has\('mudo'\) \|\| innerHeight > innerWidth;/, 'de pie o con ?mudo=1, sin sonido (la misma regla del tururín)');
  assert.match(app, /const enableSound = \(\) => \{ if \(mute\) return;/);
});
