// Votación del juego: el nombre de cada juego y la etiqueta dorada del ganador quedan dentro de su columna
// (antes «EL OBJETO MÁS EXTRAÑO» tapaba el «DE» de «EL FESTIVAL DE…» y el «¿Q» de «¿QUIÉN QUIERE…»; 23 dic).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const css = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// Última regla que fija una propiedad para un selector exacto (las reglas nuevas van al final y ganan)
const last = (txt, sel, prop) => {
  let val = null;
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(txt))) {
    if (!m[1].split(',').map((s) => s.trim()).includes(sel)) continue;
    const p = m[2].match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
    if (p) val = p[1].trim();
  }
  return val;
};

for (const [file, pre] of [['styles.css', '#gv'], ['tema-juegos.css', 'html.t2 #gv']]) {
  test(`votación del juego (${file}): cada nombre queda dentro de su columna`, () => {
    const t = css(file);
    assert.equal(last(t, `${pre} .gv-name`, 'max-width'), '100%');
    assert.equal(last(t, `${pre} .gv-rings.n2 .gv-name`, 'max-width'), '100%');
    assert.equal(last(t, `${pre} .gv-name`, 'box-sizing'), 'border-box'); // la etiqueta dorada cuenta su relleno
    assert.equal(last(t, `${pre} .gv-name`, 'overflow-wrap'), 'break-word'); // el nombre baja de línea, no se corta
    assert.equal(last(t, `${pre} .gv-opt`, 'grid-template-columns'), 'minmax(0, 1fr)'); // la columna no crece con el texto
    assert.equal(last(t, `${pre} .gv-ring`, 'max-width'), '100%');
  });
}
