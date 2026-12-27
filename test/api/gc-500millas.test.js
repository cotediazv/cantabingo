// GC de Las 500 Millas (Cote, 27 dic), en el vivo y en las copias /gpp y /gpt:
//   A) «Al abrir las inscripciones, el GC se carga y se vuelve a cerrar. Se prende y se apaga»: el reloj y la cuenta de
//      inscritos se cambian en su lugar; la escena no se rehace (y su entrada animada no parte de nuevo).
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
    assert.match(gc, /document\.body\.classList\.toggle\('crg-nopista-on', gpNoPista\(st\)\);/, `${f}: la marca sin pista`);
    assert.match(gc, /document\.body\.classList\.remove\('obs', 'gc-screen', 'cr-on', 'cr-tw', 'cr-tw2', 'crg-nopista-on'\)/, `${f}: se quita al salir`);
  }
  const css = lee('public/styles.css');
  assert.match(css, /\.venue-mark\.vm-obs \{ right: 10vh; top: 10vh; \}/, 'la esquina del GC de los otros juegos');
  assert.match(css, /body\.gc-screen\.crg-nopista-on \.venue-mark\.vm-obs \{ top: 10vh; right: 10vh; \}/, 'la misma esquina en Las 500 Millas sin pista');
});
