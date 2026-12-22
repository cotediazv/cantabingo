'use strict';
// Cote, 22 dic, en /gps: «El volante gira al sentido contrario». Al girar el celular a la derecha el auto va SIEMPRE a la
// derecha, esté acostado hacia un lado (90) o hacia el otro (270), con el sensor de Android o el de iPhone (signo al revés),
// aunque la primera lectura venga con el celular en la mano, inclinado hacia el otro lado. Por ahora en /gps; el juego en vivo, cuando Cote lo apruebe en el chat.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const D = Math.PI / 180;
const rot = (v, ax, a) => { const c = Math.cos(a); const s = Math.sin(a); const d = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; const cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return [0, 1, 2].map((i) => v[i] * c + cr[i] * s + ax[i] * d * (1 - c)); };
// Mundo: x = derecha del piloto, y = arriba, z = hacia el piloto. lado 90: el borde de arriba del celular a la izquierda.
function sensor(lado, parado, giro, signo) {
  let X = lado === 90 ? [0, 1, 0] : [0, -1, 0]; let Y = lado === 90 ? [-1, 0, 0] : [1, 0, 0]; let Z = [0, 0, 1];
  const turn = (ax, a) => { X = rot(X, ax, a); Y = rot(Y, ax, a); Z = rot(Z, ax, a); };
  turn([1, 0, 0], -parado * D); turn([0, 0, 1], -giro * D);
  const dot = (a) => a[1] * 9.81 * signo;
  return { x: dot(X), y: dot(Y), z: dot(Z) };
}
// el celular parado en la mano (vertical), inclinado hacia el lado contrario: así se toca «Activar volante»
const enLaMano = (lado, signo) => { const s = sensor(lado === 90 ? 270 : 90, 0, 0, signo); return { x: s.x * 0.3, y: -9.3 * signo, z: s.z }; };
for (const archivo of ['public/gpsim/carrera-ui.js']) {
  const ui = fs.readFileSync(path.join(__dirname, '..', '..', archivo), 'utf8');
  const src = ui.slice(ui.indexOf('// VOLANTE GP'), ui.indexOf('// FIN VOLANTE GP'));
  const { gpVolLee } = new Function(`${src}; return { gpVolLee };`)();
  for (const lado of [90, 270]) for (const signo of [1, -1]) {
    test(`${archivo}: acostado en ${lado}, sensor ${signo > 0 ? 'Android' : 'iPhone'}: derecha es derecha`, () => {
      const st = { side: 0, ori: lado };
      gpVolLee(enLaMano(lado, signo), st); // la primera lectura, en la mano y hacia el otro lado
      for (const parado of [10, 30, 45, 60]) {
        gpVolLee(sensor(lado, parado, 0, signo), st);
        assert.ok(gpVolLee(sensor(lado, parado, 15, signo), st).r > 0.1, `a la derecha (inclinado ${parado}°)`);
        assert.ok(gpVolLee(sensor(lado, parado, -15, signo), st).r < -0.1, `a la izquierda (inclinado ${parado}°)`);
      }
      assert.ok(gpVolLee(sensor(lado, 80, 15, signo), st).r > 0.1, 'casi acostado, sigue a la derecha');
    });
  }
}
