// GC de Las 500 Millas (Cote, 27 dic), en el vivo y en las copias /gpp y /gpt:
//   A) «Al abrir las inscripciones, el GC se carga y se vuelve a cerrar. Se prende y se apaga»: el reloj y la cuenta de
//      inscritos se cambian en su lugar; la escena no se rehace (y su entrada animada no parte de nuevo).
//   C) «no queda espacio para que se vean las personas»: la pista siempre, el título y los logos pegados arriba, los 5 equipos
//      fijos abajo (mismo ancho, orden de los asientos), el resultado y el podio en sus tarjetas y la pista sobre las cajas.
//   B) «el logo de Frida y de KR State… no están en una esquina»: sin la pista, los logos van en la esquina del GC de los otros juegos.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const UIS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js'];
const gcDe = (ui) => ui.slice(ui.indexOf('  views.carreraGC = async () => {'), ui.indexOf('  views.carreractl'));

test('A) el GC no rehace la escena con el reloj ni con cada inscrito', () => {
  for (const f of UIS) {
    const gc = gcDe(lee(f));
    assert.ok(gc.length > 1000, `${f}: el GC de la carrera`);
    const key = gc.match(/const key = `([^\n]*)`;/)[1];
    assert.doesNotMatch(key, /st\.insc\.n/, `${f}: la cuenta de inscritos no va en la llave`);
    assert.match(key, /\$\{banner\.replace\(\/\(<span data-cr\(\?:clock\|insc\)>\)\[\^<\]\*\/g, '\$1'\)\}/, `${f}: el aviso va en la llave sin el reloj ni la cuenta`);
    assert.match(gc, /<span data-crinsc>\$\{inscN\(st\)\}<\/span>/, `${f}: la cuenta en su lugar`);
    assert.match(gc, /inf\.querySelectorAll\('\[data-crclock\]'\)\.forEach/, `${f}: todos los relojes en su lugar`);
    assert.match(gc, /const ni = inf\.querySelector\('\[data-crinsc\]'\); if \(ni && inscOn\(st\) && ni\.textContent !== inscN\(st\)\) ni\.textContent = inscN\(st\);/, `${f}: la cuenta se cambia en su lugar`);
  }
  // la llave, como la arma el GC: el reloj y la cuenta no la cambian; el título del aviso, sí
  const k = (b) => b.replace(/(<span data-cr(?:clock|insc)>)[^<]*/g, '$1');
  const ban = (t, n, tit) => `<div class="crg-ban"><small>Inscripciones abiertas · <span data-crclock>${t}</span></small><b>${tit}</b><span data-crinsc>${n} inscritos</span></div>`;
  assert.equal(k(ban('0:59', 3, 'Las 500 Millas')), k(ban('0:12', 17, 'Las 500 Millas')));
  assert.notEqual(k(ban('0:59', 3, 'Las 500 Millas')), k(ban('0:59', 3, 'Otro')));
});

test('B) sin la pista, los logos del local en la esquina del GC de los otros juegos', () => {
  for (const f of UIS) {
    const gc = gcDe(lee(f));
    assert.match(gc, /document\.body\.classList\.toggle\('crg-nopista-on', gpNoPista\(st\) && !gc5\(st\)\);/, `${f}: la marca sin pista`);
    assert.match(gc, /document\.body\.classList\.remove\('obs', 'gc-screen', 'cr-on', 'cr-tw', 'cr-tw2', 'crg-nopista-on'\); const vm0 = document\.getElementById\('venue-mark'\); if \(vm0\) vm0\.style\.top = ''; \}/, `${f}: se quita al salir`);
  }
  const css = lee('public/styles.css');
  assert.match(css, /\.venue-mark\.vm-obs \{ right: 10vh; top: 10vh; \}/, 'la esquina del GC de los otros juegos');
  assert.match(css, /body\.gc-screen\.crg-nopista-on \.venue-mark\.vm-obs \{ top: 10vh; right: 10vh; \}/, 'la misma esquina en Las 500 Millas sin pista');
});

test('C) el GC de Las 500 Millas deja el centro libre: pista siempre, títulos arriba y los 5 equipos fijos abajo', () => {
  for (const f of UIS) {
    const ui = lee(f); const gc = gcDe(ui);
    assert.match(ui, /else if \(mode === 'gc' && lastModo === 'gp' && W > H\) \{ mx = W \* 0\.008; my = H \* 0\.012; T = H \* 0\.12; \}/, `${f}: la pista delgada en el GC`);
    assert.match(ui, /const k = mode === 'gc' && lastModo === 'gp' \? 1 : GP_ANCHO_K;/, `${f}: sin el ensanche en el GC`);
    assert.match(gc, /\$\{gpNoPista\(st\) && !gc5\(st\) \? ' cr-nopista' : ''\}\$\{gc5\(st\) \? ' gc5' : ''\}/, `${f}: la pista siempre`);
    assert.match(gc, /if \(gc5\(st\) && \(st\.phase === 'result' \|\| \(st\.phase === 'done' && st\.reveal === 'podio'\)\)\) return '';/, `${f}: sin el podio al centro`);
    assert.match(gc, /const seat = gc5\(st\) \? st\.horses\.filter\(\(h\) => !h\.out\) : alive;/, `${f}: los equipos que siguen, en el orden de sus asientos; el eliminado sale (Cote, 27 dic 12:14)`);
    assert.match(gc, /const gpS = !gc5\(st\) && lastModo === 'gp'/, `${f}: sin las escenas a pantalla completa`);
    assert.match(ui, /\$\{gc5 && won \? gpAutoImg\(h, 'cr-wcar', 'frente'\) : ''\}/, `${f}: el autito del ganador en su tarjeta`);
    assert.match(gc, /const vm = document\.getElementById\('venue-mark'\); const tg = gc5\(st\) && inf\.querySelector\('\.crg-tag'\);/, `${f}: los logos en la línea del título`);
  }
  for (const f of ['public/gp-vivo.css', 'public/gppsim/gp-vivo.css', 'public/gptsim/gp-vivo.css']) {
    const css = lee(f);
    assert.match(css, /#crg\.gc5 \.cr-riders\.n1 \{ grid-template-columns: minmax\(0, 1fr\); \}/, `${f}: con uno solo, todo el ancho`);
    assert.match(css, /#crg\.gc5 > \.cr-bg \{ z-index: 8; \} #crg\.gc5 > \.cr-fx \{ z-index: 9; \}/, `${f}: la pista sobre las cajas`);
    assert.match(css, /#crg\.gc5 \.cr-in > \.cr-riders \{ margin-top: auto;/, `${f}: las tarjetas abajo`);
  }
});
