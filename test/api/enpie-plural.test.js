// El último en pie: con una sola persona, el contador dice «1 persona de pie» y no «1 personas de pie»
// (Code 2, 23 dic, al revisar las capturas del storyboard de los conejos).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const UI = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'enpie-ui.js'), 'utf8');

test('El último en pie: «persona» en singular con 1 y «personas» con 0, 2 o más', () => {
  const l = UI.split('\n').find((x) => x.includes('const pieTxt ='));
  assert.ok(l, 'existe pieTxt');
  const ctx = {};
  vm.runInNewContext(`${l}\nthis.f = pieTxt;`, ctx);
  assert.equal(ctx.f(1), 'persona de pie');
  assert.equal(ctx.f(0), 'personas de pie');
  assert.equal(ctx.f(2), 'personas de pie');
  assert.equal(ctx.f(150), 'personas de pie');
});

test('El último en pie: el texto junto al número se actualiza con el número', () => {
  assert.match(UI, /nUp\.nextElementSibling\.textContent = pieTxt\(up\)/);
  assert.match(UI, /<b data-k="up"><\/b><span>personas de pie<\/span>/, 'el texto va justo después del número');
});
