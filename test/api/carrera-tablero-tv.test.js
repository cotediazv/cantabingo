// Las 500 Millas: el tablero con la carrera en 3D a pantalla completa (Cote, 27 dic: «En la pantalla del tablero, quisiera
// que en vez de que se viera la pista, se viera a pantalla completa la transmisión»; «sobre eso un GC donde va apareciendo
// las preguntas de la trivia»; «Al lado izquierdo la lista con las distancias relativas de cada piloto, como en la Fórmula 1.
// Arriba que diga las 500 millas y al lado derecho diga vuelta 2 de 3»; «on board de equipo rojo»; «el logo de Frida y de KRB
// Stage»), la repetición de los choques («una cámara cercana que muestre en cámara lenta, con una R en pantalla que diga
// repetición, de 3-4 segundos, choque entre el verde y el amarillo», en un recuadro; como mucho una cada 10 s y ninguna con
// un auto por llegar a la meta) y los autos sin saltos cuando las posiciones llegan de a tirones.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const UIS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js'];
const CSS = ['public/gp-vivo.css', 'public/gppsim/gp-vivo.css', 'public/gptsim/gp-vivo.css'];
const tramo = (src, a, b) => src.slice(src.indexOf(a), src.indexOf(b));

const repeDe = (ui) => new Function('window', `${tramo(ui, '// GP REPE', '// FIN GP REPE')}; return { GP_REPE, gpRepeOk, gpRepeMeta, gpRepeTxt, gpRepeEn };`)({ yJoin: (l) => l.join(' y ') });
const carrera = (x = {}) => ({ phase: 'race', meta: 300, run: { start: 1000 }, gp: { fase: 'carrera', tab: [{ h: 0, pos: 1, st: '' }] }, horses: [{ horse: 0, d: 100, v: 10, hname: 'Equipo Verde' }, { horse: 1, d: 98, v: 10, hname: 'Equipo Amarillo' }], ...x });

test('la repetición: solo en la carrera, como mucho una cada 10 s y nunca con un auto por llegar a la meta', () => {
  for (const f of UIS) {
    const { GP_REPE, gpRepeOk, gpRepeMeta } = repeDe(lee(f));
    assert.ok(GP_REPE.ms >= 3000 && GP_REPE.ms <= 4000, `${f}: dura 3 a 4 segundos`);
    assert.ok(GP_REPE.lento < 1, `${f}: en cámara lenta`);
    assert.equal(GP_REPE.cada, 10000, `${f}: como mucho una cada 10 s`);
    const rc = { a: 0, b: 1, at: 50000 };
    assert.ok(gpRepeOk(carrera(), rc, 50400, -1e12), `${f}: un choque nuevo en la carrera se repite`);
    assert.ok(!gpRepeOk(carrera(), rc, 50400, 45000), `${f}: no a menos de 10 s de la anterior`);
    assert.ok(gpRepeOk(carrera(), rc, 50400, 40300), `${f}: sí a más de 10 s de la anterior`);
    assert.ok(!gpRepeOk(carrera({ gp: { fase: 'practica', tab: [] } }), rc, 50400, -1e12), `${f}: no en la práctica`);
    assert.ok(!gpRepeOk(carrera({ gp: { fase: 'clas', tab: [] } }), rc, 50400, -1e12), `${f}: no en la clasificación`);
    assert.ok(!gpRepeOk(carrera(), rc, 50000 + GP_REPE.vieja + 1, -1e12), `${f}: un choque viejo ya no`);
    // por llegar a la meta: a 10 por segundo, a 70 de la meta faltan 7 s (< 8)
    const cerca = carrera({ horses: [{ horse: 0, d: 230, v: 10, hname: 'Equipo Verde' }, { horse: 1, d: 100, v: 10, hname: 'Equipo Amarillo' }] });
    assert.ok(gpRepeMeta(cerca) && !gpRepeOk(cerca, rc, 50400, -1e12), `${f}: nunca con un auto por llegar a la meta`);
    const llego = carrera({ gp: { fase: 'carrera', tab: [{ h: 0, pos: 1, st: 'meta' }] } });
    assert.ok(!gpRepeOk(llego, rc, 50400, -1e12), `${f}: nunca después de que alguien llegó`);
    const fuera = carrera({ horses: [{ horse: 0, d: 290, v: 10, out: true }, { horse: 1, d: 100, v: 10 }] });
    assert.ok(!gpRepeMeta(fuera), `${f}: el eliminado no cuenta`);
  }
});

test('la repetición: «Choque entre el verde y el amarillo» y el cuadro de cada hora sin saltos entre vueltas', () => {
  for (const f of UIS) {
    const { gpRepeTxt, gpRepeEn } = repeDe(lee(f));
    assert.equal(gpRepeTxt({ hname: 'Equipo Verde' }, { hname: 'Equipo Amarillo' }), 'Choque entre el verde y el amarillo', f);
    assert.equal(gpRepeTxt({ hname: 'ANA PÉREZ' }, { hname: 'IGNACIO SOTO' }), 'Choque entre ANA PÉREZ y IGNACIO SOTO', `${f}: en el desempate, las personas`);
    const buf = [{ t: 0, l: [{ horse: 0, f: 0.9, lat: 0, yaw: 0 }] }, { t: 100, l: [{ horse: 0, f: 1.0, lat: 0.4, yaw: 0 }] }, { t: 200, l: [{ horse: 0, f: 0.1, lat: 0.4, yaw: 0 }] }];
    assert.ok(Math.abs(gpRepeEn(buf, 50)[0].f - 0.95) < 1e-9, `${f}: entre dos cuadros`);
    assert.ok(Math.abs(gpRepeEn(buf, 50)[0].lat - 0.2) < 1e-9, `${f}: también de lado`);
    const k = gpRepeEn(buf, 150)[0].f; assert.ok(Math.abs((k % 1) - 0.05) < 1e-9, `${f}: al cambiar de vuelta sigue hacia adelante (no vuelve atrás toda la vuelta): ${k}`);
    assert.equal(gpRepeEn(buf, -5)[0].f, 0.9); assert.equal(gpRepeEn(buf, 999)[0].f, 0.1); assert.equal(gpRepeEn([], 5), null);
  }
});

test('los autos sin saltos: siguen a su velocidad lo que tardan de verdad en llegar las posiciones (0,6 a 1,5 s)', () => {
  for (const f of UIS) {
    const ui = lee(f);
    const gpExtraSeg = new Function(`${tramo(ui, '// GP FLUIDO', '// FIN GP FLUIDO')}; return gpExtraSeg;`)();
    assert.equal(gpExtraSeg([250, 250, 260, 240]), 0.6, `${f}: con 4 lecturas por segundo, como antes (0,6 s)`);
    assert.equal(gpExtraSeg([]), 0.6);
    assert.ok(Math.abs(gpExtraSeg([10, 830, 5, 820]) - 1.079) < 1e-9, `${f}: de a tirones cada 0,83 s (lo del local), 1,08 s`);
    assert.equal(gpExtraSeg([5000]), 1.5, `${f}: nunca más de 1,5 s`);
    assert.match(ui, /s\.sd \+ s\.sv \* Math\.min\(xSeg, Math\.max\(0, \(now - s\.st\) \/ 1000\)\)/, `${f}: la cuenta usa el tope medido`);
    assert.match(ui, /const xSeg = g\.gp \? gpExtraSeg\(llega\.g\) : 1;/, f);
    assert.match(ui, /if \(llega\.t\) \{ llega\.g\.push\(Math\.max\(tn - llega\.t, sn - llega\.st\)\); llega\.at\.push\(tn\); \}/, `${f}: mide cada cuánto llegan (y, desde el 28 dic, lo viejo que llega el dato: el atraso de la red; GP SUAVE)`);
  }
});

test('el tablero a pantalla completa: la transmisión en todo el tablero, la torre, la vuelta, los logos, «ON BOARD», el GC de la trivia y la repetición', () => {
  for (const f of UIS) {
    const ui = lee(f);
    assert.match(ui, /const tvFull = \(\) => mode === 'full' && !window\.__gps && gpV\(\);/, `${f}: solo el tablero (no el GC de OBS ni /gps)`);
    assert.match(ui, /const tvRect = \(\) => \(tvFull\(\) \? tvRectFull\(\) : gpV\(\) \? gpsComp\(\) : tvRect0\(\)\);/, `${f}: el recuadro es todo el tablero`);
    assert.match(ui, /return \{ x: 0, y: 0, w: Math\.round\(hr\.width\), h: Math\.round\(hr\.height\) \};/, f);
    assert.match(ui, /const ht = full \? 'LAS 500 MILLAS' : gpTvHead\(st\);/, `${f}: arriba de la torre, «LAS 500 MILLAS»`);
    assert.match(ui, /const vt = gpsEtapa\(st\)\.replace\(\/\^CARRERA · \/, ''\);/, `${f}: a la derecha «VUELTA 2/3»`);
    // Cote, 27 dic: «la vuelta… debería ir al lado izquierdo sobre el tablero de los tiempos»; «la repetición… en la esquina arriba, debajo de los logos»
    assert.match(ui, /<div class="cr-tvt"><b class="cr-tvv" data-tvv><\/b><b data-tvlap><\/b>/, `${f}: la vuelta sobre la torre, a la izquierda`);
    assert.match(ui, /<div class="cr-tvr" data-tvr><div class="cr-tvlg" data-tvlg><\/div><\/div>/, `${f}: arriba a la derecha, los logos`);
    assert.match(ui, /if \(ob && ob\.parentNode !== r\) r\.appendChild\(ob\);/, `${f}: «ON BOARD» bajo la vuelta (no se tapan)`);
    assert.match(ui, /const vm = document\.getElementById\('venue-mark'\); const lg = vm && vm\.innerHTML \? vm\.innerHTML : '<img src="krb-stage\.svg" alt="">';/, `${f}: los logos de siempre del local (Tobalaba: KRB Stage)`);
    assert.match(ui, /now >= d\.at && now < d\.at \+ d\.dur\);/, `${f}: el GC de la trivia mientras la pregunta está abierta`);
    assert.match(ui, /<li><s>\$\{'ABCD'\.charAt\(i\)\}<\/s><b>\$\{esc\(a\)\}<\/b><\/li>/, `${f}: las alternativas con las letras del celular`);
    assert.doesNotMatch(tramo(ui, 'const tvTriv = ', 'const REPE = '), /\.ok\b/, `${f}: la correcta nunca sale en el tablero`);
    assert.match(ui, /<div class="cr-repe" data-repe hidden><i>R<\/i><b>Repetición<\/b><p data-repet><\/p><\/div>/, `${f}: la «R» y «Repetición»`);
    assert.match(ui, /if \(e3f && est\.st === 2\) return settling;/, `${f}: la pista 2D tapada no se dibuja (fluidez)`);
    assert.match(ui, /if \(tvEl && est\.eng\) \{ tvTriv\(\); tvRepe\(list, racing\); \}/, f);
    assert.match(ui, /const ro = p\.ro \? \{ roces: p\.ro \} : \{\};/, `${f}: los choques también llegan con el aviso`);
  }
  for (const f of CSS) {
    const c = lee(f);
    for (const sel of ['#cr.gp-tvfull > .cr-tv {', '#cr.gp-tvfull .cr-tvt {', '#cr.gp-tvfull .cr-tv .cr-tvr {', '#cr.gp-tvfull .cr-tv .cr-tvq {', '#cr.gp-tvfull .cr-tv .cr-repe {', '#cr.gp3dtv.gp-tvfull .gpt-qr {']) assert.ok(c.includes(sel), `${f}: ${sel}`);
    assert.match(c, /\.gp-tvq-on \.gpt-st, #cr\.gp3dtv\.gp-tvfull\.gp-repe-on \.gpt-st \{ visibility: hidden; \}/, `${f}: sin información duplicada`);
  }
  // la repetición en el 3D: los autos donde iban, una cámara cercana y solo dentro del recuadro
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /repe: function \(list, hs, now, op\) \{/);
  assert.match(g3, /R\.setScissorTest\(true\); R\.setScissor\(op\.x, y, op\.w, op\.h\); R\.setViewport\(op\.x, y, op\.w, op\.h\);/, 'solo en el recuadro');
  assert.match(g3, /rc\.fov = 30;/, 'teleobjetivo, de cerca');
  // el servidor manda los choques con el aviso de 4 por segundo
  assert.match(lee('carrera.js'), /if \(p && p\.gp && s\.run\) p\.ro = \(s\.run\.roces \|\| \[\]\)\.filter\(\(x\) => now - x\.at < 1500\);/);
  // /gps no cambia
  assert.doesNotMatch(lee('public/gpsim/carrera-ui.js'), /tvFull|GP REPE/);
});

test('el tablero: la repetición arriba a la derecha bajo los logos, y «ON BOARD» baja para no taparse (Cote, 27 dic)', () => {
  for (const f of ['public/gp-vivo.css', 'public/gppsim/gp-vivo.css', 'public/gptsim/gp-vivo.css']) {
    const c = fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
    assert.ok(c.includes('#cr.gp-tvfull .cr-tv .cr-repe { top: 13vh; }'), f);
    assert.ok(c.includes('#cr.gp-tvfull.gp-repe-on .cr-tv .cr-tvr .cr-tvob { margin-top:'), f);
    assert.ok(c.includes('#cr.gp-tvfull .cr-tv .cr-tvt .cr-tvv { display: block;'), f);
  }
});
