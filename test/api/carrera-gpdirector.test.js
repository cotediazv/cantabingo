// Grand Prix, el recuadro a bordo de la pantalla grande como director de transmisión (Cote, 20 dic): si dos autos van a
// menos de 1 s, el que ataca (el de atrás), primero las peleas por los primeros lugares; si no, el líder; cada toma al
// menos 5–6 s y 1 s más después de un adelantamiento; en la última vuelta, la pelea más cerrada por el 1.º o por no quedar eliminado.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const dir = new Function(`${ui.slice(ui.indexOf('// GP DIRECTOR'), ui.indexOf('// FIN GP DIRECTOR'))}; return gpDirige;`)();
const car = (horse, d, v = 11) => ({ horse, d, v });

test('Director: sin peleas, el líder; con una pelea a menos de 1 s, el de atrás, la de más arriba primero', () => {
  let t = dir([car(0, 100), car(1, 60), car(2, 30)], null, 0, {});
  assert.equal(t.horse, 0); assert.equal(t.why, 'lider');
  t = dir([car(0, 100), car(1, 60), car(2, 52), car(3, 20), car(4, 14)], null, 0, {});
  assert.equal(t.horse, 2, 'pelea por el 2.º antes que la del 4.º'); assert.equal(t.why, 'pelea');
});

test('Director: cada toma dura al menos 5,5 s, y 1 s más si el que ataca completa el adelantamiento', () => {
  let t = dir([car(0, 100), car(1, 95)], null, 0, {}); assert.equal(t.horse, 1);
  t = dir([car(0, 200), car(1, 100)], t, 3000, {}); assert.equal(t.horse, 1, 'a los 3 s no cambia, aunque ya no haya pelea');
  t = dir([car(0, 300), car(1, 200)], t, 6000, {}); assert.equal(t.horse, 0, 'a los 6 s vuelve al líder');
  let u = dir([car(0, 100), car(1, 95)], null, 0, {});
  u = dir([car(1, 300), car(0, 200)], u, 5000, {}); // adelantó a los 5 s
  u = dir([car(1, 400), car(0, 300)], u, 5800, {}); assert.equal(u.horse, 1, 'pasó: sigue 1 s más');
  u = dir([car(1, 500), car(0, 495)], u, 6100, {}); assert.equal(u.horse, 0, 'después, al nuevo atacante');
});

test('Director: en la última vuelta, la pelea más cerrada por el 1.º o por no quedar eliminado (corta al entrar)', () => {
  let t = dir([car(0, 100), car(1, 90), car(2, 85)], null, 0, {}); assert.equal(t.horse, 1);
  t = dir([car(0, 100), car(1, 80), car(2, 60), car(3, 50), car(4, 49)], t, 1000, { last: true, elim: true });
  assert.equal(t.horse, 4, 'por no quedar eliminado, aunque la toma anterior no había terminado');
  t = dir([car(0, 100), car(1, 99), car(2, 60), car(3, 50), car(4, 40)], null, 0, { last: true, elim: true });
  assert.equal(t.horse, 1, 'por el 1.º');
  t = dir([car(0, 100), car(1, 99), car(2, 98.5)], null, 0, { last: true, elim: false });
  assert.equal(t.horse, 1, 'en la final no hay eliminado: el 1.º');
});
