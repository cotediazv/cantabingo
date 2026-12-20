// El Gran Premio, 19 dic (Cote por Duet, probándolo en vivo): durante la carrera el celular queda limpio y fijo («me tiró a la
// sala Kids»; «sacar la transmisión en vivo, sacar el KRB Kids… ni para los participantes ni para el público»; «se sigue
// moviendo un poco la pantalla»), el QR de la pantalla grande no pisa la pista y las tribunas son una gran multitud.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');

test('Durante la carrera: sin transmisión ni KRB Kids, y la pantalla no se mueve', () => {
  assert.match(css, /html\.pcr-lock #live, html\.pcr-lock #kids-slot[^{]*\{ display: none !important; \}/);
  assert.match(css, /html\.pcr-busy #kids-slot[^{]*\{ display: none !important; \}/);
  assert.match(src, /classList\.toggle\('pcr-busy', !\(st\.phase === 'done' && st\.reveal === 'publico'\)/);
  assert.match(src, /addEventListener\('touchmove', \(e\) => \{ if \(crLocked\(\)\) e\.preventDefault\(\); \}, \{ passive: false \}\)/);
});

test('El QR se corre solo si pisa la pista y las tribunas van apretadas', () => {
  assert.match(src, /const keepQR = \(box, g\) =>/); assert.equal((src.match(/setInterval\(\(\) => keepQR\(box, hip\.geo\(\)\), 700\)/g) || []).length, 2, 'en el tablero y en el GC');
  assert.match(src, /const rowH = Math\.max\(8, R \* 0\.095\)/); assert.match(src, /r \+= rowH \* 0\.72/);
});
