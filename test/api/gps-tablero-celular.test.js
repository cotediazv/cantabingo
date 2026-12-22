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
