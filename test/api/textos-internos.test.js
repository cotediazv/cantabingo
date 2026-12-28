// Ningún texto que se ve en pantalla dice quién lo pidió (revisión de Code 2 por Code 1, 28 dic): en los resultados de
// El Festival el panel mostraba «LO QUE VIENE (… PEDIDO DE COTE)». Las notas de quién pidió algo van en los comentarios.
// Busca, en lo que corre en el navegador, texto entre etiquetas (>…<) que nombre a Cote, a Code 0 o al consejo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../helpers');

test('Ningún texto visible dice «pedido de Cote», «Code 0» ni «consejo KRB»', () => {
  const dir = path.join(ROOT, 'public');
  const malos = [];
  for (const f of fs.readdirSync(dir).filter((x) => /\.(js|html)$/.test(x))) {
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
      const m = l.match(/>[^<>{}]*(pedido de cote|code 0|consejo krb)[^<>{}]*</i);
      if (m && !/^\s*(\/\/|\/\*|\*|<!--)/.test(l)) malos.push(`${f}:${i + 1} ${m[0]}`);
    });
  }
  assert.deepEqual(malos, []);
});

test('El Festival: «Lo que viene» sin «pedido de Cote» en el panel', () => {
  const src = fs.readFileSync(path.join(ROOT, 'public/vote-ui.js'), 'utf8');
  assert.match(src, /<small>Lo que viene \(el nombre sale en pantalla y aquí al revelarlo\)<\/small>/);
});
