// Decoración de flores de Frida en la sala mexicana (Cote, 1 ene: «agrega decoración frida… usar flores»): las fotos de la corona
// aprobada recortadas en esquineros, solo con la clase «mx», en el tablero, el GC, el celular del público y el del animador.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('decoración de flores: un contenedor en index.html y todo el CSS bajo la sala mexicana', () => {
  assert.match(read('public/index.html'), /<div id="mx-flores" aria-hidden="true"><i class="mxf-i"><\/i><i class="mxf-d"><\/i><\/div>/);
  const css = read('public/tema-mexicana.css');
  const desde = css.indexOf('Decoración de flores de Frida');
  const hasta = css.indexOf('/* ----------', desde + 10); // hasta la sección siguiente de la hoja (si hay)
  const bloque = hasta > 0 ? css.slice(desde, hasta) : css.slice(desde);
  // escondido por omisión; se ve solo con la sala mexicana y en las cuatro pantallas
  assert.match(bloque, /#mx-flores \{ display: none; \}/);
  assert.match(bloque, /html\.mx body\.full #mx-flores, html\.mx body\.obs #mx-flores, html\.mx body\[data-view="jugar"\] #mx-flores, html\.mx body\.anim #mx-flores \{ display: block; \}/);
  const reglas = bloque.split('\n').filter((l) => /^[^/ ].*\{/.test(l));
  for (const r of reglas) if (!/^#mx-flores( i| \.mxf-d)? \{/.test(r) && !/^#mx-flores \{ display: none; \}/.test(r)) assert.match(r, /^html\.mx /, `regla fuera de la sala mexicana: ${r}`);
  // GC: detrás de la franja (z-index negativo) y abajo; con La Corona en pantalla no van
  assert.match(bloque, /html\.mx body\.obs:not\(\.full\) #mx-flores i \{ top: auto; bottom: 0; z-index: -1;/);
  assert.match(bloque, /html\.mx body\.corona-on #mx-flores \{ display: none; \}/);
  assert.doesNotMatch(bloque, /inset:|@keyframes|animation/); // Chrome antiguo; quietas
});

test('decoración de flores: imágenes livianas, recortadas de la corona aprobada (sin fotos nuevas)', () => {
  for (const f of ['esquina-tablero', 'esquina-gc', 'esquina-celular', 'guirnalda-animador']) {
    const p = path.join(ROOT, 'public/img/flores', `${f}.webp`);
    assert.ok(fs.existsSync(p), `${f}.webp existe`);
    assert.ok(fs.statSync(p).size < 40 * 1024, `${f}.webp pesa menos de 40 KB`);
    assert.match(read('public/tema-mexicana.css'), new RegExp(`img/flores/${f}\\.webp`));
  }
  assert.match(read('public/creditos-corona.txt'), /flores/i); // los créditos de las fotos (las mismas de la corona)
});
