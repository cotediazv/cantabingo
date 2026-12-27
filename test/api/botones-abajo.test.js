// Botones fijos abajo en el celular, en todos los juegos (pedido de Cote, 27 dic: «necesito que el panel de botones en
// todos los juegos siempre sea fijo… todos los botones tienen que ir en la parte baja del celular… En todos los juegos»).
// Revisa que la regla compartida esté solo para pantallas angostas (en el computador no cambia nada) y que cada juego
// marque su fila principal con la clase de la barra, también en /cc.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const pub = (f) => fs.readFileSync(path.join(__dirname, '..', '..', 'public', f), 'utf8');

test('la barra de abajo y el botón verde abajo valen solo en pantallas angostas', () => {
  const css = pub('styles.css');
  const i = css.lastIndexOf('@media (max-width: 820px) {\n  .paso.paso-fijo { top: auto; bottom:');
  assert.ok(i > 0, 'falta el bloque del celular al final de styles.css');
  const block = css.slice(i, css.indexOf('\n}\n', i));
  assert.match(block, /\.barra-abajo \{ position: fixed; left: 0; right: 0; bottom: 0;/);
  assert.match(block, /max-height: 40vh/); // la barra no tapa más del 40 % de la pantalla
  assert.match(block, /safe-area-inset-bottom/); // la barra de inicio del iPhone
  assert.match(block, /body\.con-barra #app \{ padding-bottom: calc\(var\(--barra-h/); // nada queda tapado
  // fuera del bloque, la barra no se fija (en el computador queda como estaba)
  assert.doesNotMatch(css.slice(0, i), /\.barra-abajo \{/);
  assert.match(pub('app.js'), /querySelectorAll\('\.barra-abajo'\)[\s\S]{0,800}--barra-h/);
});

test('cada juego marca su fila principal de botones', () => {
  assert.match(pub('wheel-ui.js'), /<div class="barra-abajo"><div class="w-flow">/); // El Rosko
  assert.match(pub('desafio-ui.js'), /dc-opts\$\{clickable \? ' barra-abajo' : ''\}/); // ¿Quién quiere ser ganador?
  assert.match(pub('enpie-ui.js'), /class="ep-yn barra-abajo"/); // El último en pie (la final)
  assert.match(pub('vote-ui.js'), /class="vc-signup on barra-abajo"/); // Festival y objeto: cerrar inscripciones
});

test('/cc: el botón verde y la barra abajo en el celular', () => {
  const cc = pub('cc.html');
  assert.match(cc, /@media \(max-width: 820px\) \{\s*\.paso\.fijo \{ top: auto; bottom: 8px;[^\n]*\n\s*\.barra \{ position: fixed;/);
  assert.match(cc, /wkeys' \+ \(ANIM \? '' : ' barra'\)/);
  assert.match(cc, /dopts' \+ \(clickable \? ' barra' : ''\)/);
  assert.match(cc, /<div class="barra">' \+ btn\('Cerrar', 'vote'/);
  assert.match(cc, /app\.style\.paddingBottom = padB/);
});
