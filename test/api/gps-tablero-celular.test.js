// /gps: si el tablero se abre en un celular, avisa y ofrece ir al piloto (Cote, 22 dic: en su iPhone el enlace del
// piloto caía en la pestaña del tablero). La página cambia de vista con solo cambiar el # (hashchange).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ui = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gps-ui.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');
test('gps: el tablero en un celular muestra el aviso con el enlace al piloto', () => {
  assert.match(ui, /enCelular\(\)/);
  assert.match(ui, /Esto es el tablero/);
  assert.match(ui, /href="\/gps#\/gps"/);
});
test('gps: la página cambia de vista al cambiar solo el #', () => {
  assert.match(app, /addEventListener\('hashchange', route\)/);
});
// Ronda 8b (Cote, 22 dic: quiere ver la transmisión en su celular): el aviso lleva «📺 VER EL TABLERO AQUÍ», que muestra el
// tablero igual y lo recuerda en esa pestaña (sessionStorage)
test('gps: el aviso del tablero en el celular deja verlo aquí y lo recuerda en la pestaña', () => {
  assert.match(ui, /📺 VER EL TABLERO AQUÍ/);
  assert.match(ui, /sessionStorage\.setItem\('gpsTableroAqui', '1'\)/);
  assert.match(ui, /!\/\[\?&\]tablero=1\/\.test\(location\.search\) && !gpsAquiOk\(\)/);
});
test('gps: dentro de un iframe (la tele) nunca sale el aviso; el botón va a ?tablero=1', () => {
  assert.match(ui, /const enCelular = \(\) => !enIframe\(\) &&/);
  assert.match(ui, /window\.self !== window\.top/);
  assert.match(ui, /location\.href = '\/gps\?tablero=1#\/gps-tablero'/);
});
