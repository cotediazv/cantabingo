// Las 500 Millas, revisión de Code 2 de las pantallas del animador (28 dic):
// - la pole sin tiempo (nadie completó la vuelta lanzada) decía «… · —» en la tarjeta del tablero y el GC y en «La pole» del
//   panel; ahora va sin la raya, y en el desempate (el auto lleva el nombre de la persona) el nombre va una sola vez;
// - en el desempate, la lista «corren» decía «⚠ volante apagado» de los autos virtuales (el resumen de arriba los salta: los
//   dos a la vez) y de todos mientras corren (el servidor mide el volante solo antes de largar);
// - el reloj de la vuelta («<small class="gpt-env">») no vuelve a verse como código (arreglado el 27 dic).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../helpers');

const COPIAS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js', 'public/gpsim/carrera-ui.js'];
const leer = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('La pole sin tiempo: sin «· —», y el nombre una sola vez en el desempate (juego en vivo y copias de prueba)', () => {
  for (const f of COPIAS) {
    const ui = leer(f);
    assert.ok(!ui.includes('<span>${esc(h.name)} · ${gpMs(q.t)}</span>'), `${f}: la tarjeta de la pole`);
    assert.ok(ui.includes("q.t ? gpMs(q.t) : ''"), `${f}: el tiempo solo si hay`);
    assert.ok(ui.includes("h.name !== h.hname ? esc(h.name) : ''"), `${f}: el nombre una sola vez`);
    assert.ok(!ui.includes('Pole position: ${ph.hname} · ${ph.name} · ${gpMs(G.pole.t)}'), `${f}: «La pole» del panel`);
    assert.ok(ui.includes("G.pole.t ? gpMs(G.pole.t) : ''"), `${f}: «La pole» del panel, el tiempo solo si hay`);
    assert.ok(!ui.includes('esc(gpTabCell('), `${f}: el reloj de la vuelta no se ve como código`);
  }
  assert.ok(leer('public/cc.html').includes("(ph.name !== ph.hname ? ' · ' + h(ph.name) : '')"), '/cc: el nombre una sola vez');
});

test('Desempate del público: la lista «corren» no dice «volante apagado» de los virtuales ni mientras corren', () => {
  const ui = leer('public/carrera-ui.js');
  const dsp = ui.slice(ui.indexOf('const dspList = '), ui.indexOf('let dspQrOpen'));
  assert.match(dsp, /\$\{h\.bot \|\| st\.phase === 'race' \|\| st\.cfg\.modo === 'gp' \? ''/); // en Las 500 Millas lo dicen el aviso rojo y la grilla (consejo)
  assert.match(dsp, /📱 Prestar celular/); assert.match(dsp, /📵 Sin celular conectado/);
  // el resumen de arriba y la lista de cada auto también saltan a los virtuales
  assert.match(ui, /const off = st\.horses\.filter\(\(h\) => !h\.out && !h\.vol && !h\.bot\)/);
});
