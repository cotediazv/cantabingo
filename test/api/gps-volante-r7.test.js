// /gps ronda 7 (Code 0, 22 dic), el volante a bordo: a fondo gira 0,9 rad (antes 0,4; con 1 rad el guante de abajo se corre del aro) en el celular y en la tele, y en la tele
// el aro también gira con la curva (VOL_CURVA × KAP/KAPM, hacia el mismo lado que la curva) con el −yaw × 4 encima.
// Regla de Cote: girar a la derecha dobla a la derecha. El ángulo del aro (uVolG): + = a la izquierda (contra el reloj, visto
// por el piloto), como KAP (+ a la izquierda). Solo en la copia de /gps (public/gpsim/); el juego en vivo no cambia.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const g3 = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gp3d.js'), 'utf8');

// las funciones del volante, tal cual están en gp3d.js (KAPM: la curvatura más fuerte de la pista)
const fns = (kapm) => {
  const a = g3.match(/var VOL_GIRO = [^\n]+\n\s*function giroVolante\(st\) \{[^\n]+\n\s*function giroTele\(yaw, kap\) \{[^\n]+/);
  assert.ok(a, 'las constantes, giroVolante y giroTele, juntas');
  const ctx = { KAPM: kapm }; vm.createContext(ctx);
  vm.runInContext(a[0] + '\nthis.out = { giroVolante: giroVolante, giroTele: giroTele, VOL_MAX: VOL_MAX, VOL_CURVA: VOL_CURVA };', ctx);
  return ctx.out;
};

test('/gps ronda 7 (volante): a fondo, el aro gira 0,9 rad con el signo de Cote (derecha = a la derecha)', () => {
  const { giroVolante, VOL_MAX } = fns(0.01);
  assert.ok(VOL_MAX >= 0.9 && VOL_MAX <= 1.2, `tope entre 0,9 y 1,2 rad (es ${VOL_MAX})`);
  const der = giroVolante(1); const izq = giroVolante(-1);
  assert.ok(Math.abs(der + 0.9) < 1e-9, `steer +1 (derecha): −0,9 rad, con las agujas del reloj (es ${der})`);
  assert.ok(Math.abs(izq - 0.9) < 1e-9, `steer −1 (izquierda): +0,9 rad, contra el reloj (es ${izq})`);
  assert.strictEqual(giroVolante(0), -0);
  assert.ok(Math.abs(giroVolante(0.5) + 0.45) < 1e-9, 'a medias, medio giro');
  assert.ok(Math.abs(giroVolante(3)) <= VOL_MAX + 1e-9, 'nunca pasa el tope');
});

test('/gps ronda 7 (volante): en la tele, la curva gira el aro hacia su lado, con el yaw encima y el tope', () => {
  const KAPM = 0.012; const { giroTele, giroVolante, VOL_CURVA, VOL_MAX } = fns(KAPM);
  assert.ok(Math.abs(VOL_CURVA - 0.25) < 1e-9, 'la curva a tope: 0,25 rad');
  // en plena curva a la izquierda (KAP > 0), recto en su carril: el aro a la izquierda, como girar el celular a la izquierda
  const ci = giroTele(0, KAPM); assert.ok(Math.abs(ci - 0.25) < 1e-9, `curva a la izquierda: +0,25 (es ${ci})`);
  assert.strictEqual(Math.sign(ci), Math.sign(giroVolante(-1)), 'curva a la izquierda = volante a la izquierda');
  // curva a la derecha (KAP < 0; el óvalo de /gps no tiene, pero el signo se cuida igual)
  const cd = giroTele(0, -KAPM); assert.ok(Math.abs(cd + 0.25) < 1e-9, `curva a la derecha: −0,25 (es ${cd})`);
  assert.strictEqual(Math.sign(cd), Math.sign(giroVolante(1)), 'curva a la derecha = volante a la derecha');
  // media curva: la mitad
  assert.ok(Math.abs(giroTele(0, KAPM / 2) - 0.125) < 1e-9);
  // en la recta solo el cambio de carril, como antes (−yaw × 4)
  assert.ok(Math.abs(giroTele(0.05, 0) + 0.2) < 1e-9, 'yaw a la derecha (+): el aro a la derecha');
  // en la curva a la izquierda, abriéndose hacia afuera (yaw +): se resta; cerrándose (yaw −): se suma, con el tope
  assert.ok(Math.abs(giroTele(0.05, KAPM) - 0.05) < 1e-9);
  assert.ok(Math.abs(giroTele(-0.1, KAPM) - 0.65) < 1e-9);
  assert.strictEqual(giroTele(-1, KAPM), VOL_MAX, 'tope a la izquierda');
  assert.strictEqual(giroTele(1, -KAPM), -VOL_MAX, 'tope a la derecha');
  assert.strictEqual(giroTele(undefined, undefined), 0, 'sin datos, derecho');
});

test('/gps ronda 7 (volante): la tele usa giroTele con la curva del auto a bordo; el celular, giroVolante', () => {
  assert.match(g3, /if \(POV && POV\.glb\) povGiro\(lh \? lh\.color : '#cccccc', giroTele\(leadQ\.yaw, KAP\[ki\]\)\);/);
  assert.match(g3, /var ki = Math\.floor\(fr0 \* N\) % N; var bank = Math\.atan\(TB\[ki\]\);[^\n]*\n[^\n]*\n[^\n]*\n\s*if \(POV && POV\.glb\) povGiro\(lh/, 'ki: el punto de la pista del auto a bordo');
  assert.match(g3, /if \(POV && POV\.glb\) povGiro\(color, giroVolante\(S\.steer\)\);/);
  assert.match(g3, /\/\/ la curvatura de la pista \(1\/m, \+ a la izquierda\)/, 'KAP: + a la izquierda');
});
