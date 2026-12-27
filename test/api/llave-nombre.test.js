// El QR de ingreso directo (la llave) siempre pide nombre y apellido (Cote, 27 dic: «Desde el momento que yo escaneo con
// cualquier teléfono, me va a preguntar el nombre. Po. Y el apellido. Y yo le puedo poner el nombre y apellido que yo
// quiera.»): para prestarle el celular a otra persona. Quien escribe su nombre queda como participante nuevo; al que ya
// estaba en ese celular no se le cambia nada. El QR normal de la sala sigue igual (entra directo con su nombre).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

test('la llave siempre pide el nombre en el celular; el QR normal entra directo', () => {
  const app = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');
  assert.match(app, /if \(lm\) \{ store\.set\('llave', lm\[2\]\); store\.set\('llaveNombre', '1'\);/);
  assert.match(app, /const llaveNombre = !!store\.get\('llaveNombre'\) && !!store\.get\('llave'\);\n\s+if \(token && !llaveNombre\) me = await api\(/);
  assert.match(app, /value="\$\{llaveNombre \? '' : esc\(store\.get\('playerFirst'\) \|\| ''\)\}"/, 'el formulario vacío, no con el nombre de antes');
  assert.match(app, /if \(llaveNombre\) store\.del\('llaveNombre'\);/);
});

test('con un nombre nuevo, otra ficha: el participante anterior del celular queda igual (cartones y nombre)', async () => {
  const srv = await startServer();
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const dueno = await srv.join(sid, 'ANA', 'PÉREZ');
    const otra = await srv.ok('POST', `/api/sessions/${sid}/join`, { name: 'Luis', surname: 'Soto', place: undefined });
    assert.notEqual(otra.token, dueno.token, 'ficha nueva');
    assert.equal(otra.name, 'LUIS SOTO', 'en pantalla sale el nombre escrito');
    const again = await srv.ok('POST', `/api/sessions/${sid}/join`, { token: dueno.token });
    assert.equal(again.name, 'ANA PÉREZ'); assert.deepEqual(again.cards.map((c) => c.no), dueno.cards.map((c) => c.no), 'el dueño conserva sus cartones');
    assert.ok(otra.cards.every((c) => !dueno.cards.some((d) => d.no === c.no)), 'cartones distintos');
  } finally { await srv.stop(); }
});
