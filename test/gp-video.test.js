// Prueba del volante de /gp-video.html (Cote, 19 dic: «Haz pruebas antes de mandarme…», «calibra todo»).
// Se simula el sensor del teléfono (la gravedad que lee accelerationIncludingGravity) con el teléfono acostado hacia
// cada lado, más parado o más acostado, y girado como volante; y se revisa que derecho sea recto, que a la derecha doble
// a la derecha, que un giro normal llegue a fondo y que nunca quede pegado a un lado.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'gp-video.html'), 'utf8');
const src = html.slice(html.indexOf('// VOLANTE'), html.indexOf('// FIN VOLANTE'));
const { volanteLee, volanteDe, vistaGiro } = new Function(src + '; return { volanteLee, volanteDe, vistaGiro };')();
const D = Math.PI / 180;
const rot = (v, ax, a) => { // gira el vector v en torno al eje ax (unitario), regla de la mano derecha
  const c = Math.cos(a), s = Math.sin(a), d = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2];
  const cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]];
  return [0, 1, 2].map((i) => v[i] * c + cr[i] * s + ax[i] * d * (1 - c));
};
// Mundo: x = derecha del piloto, y = arriba, z = hacia el piloto. ori 90: el borde de arriba del teléfono a la izquierda.
// lado: 90 o 270. parado: 0 = pantalla mirando al piloto, 80 = casi acostado mirando al techo.
// giro: grados a la derecha (como volante). eje: 'adelante' (eje horizontal hacia adelante, volante de auto) o 'pantalla'.
// signo: +1 = como dice la norma (Android, iPhone actual); -1 = al revés (iPhone antiguo).
function sensor(lado, parado, giro, eje, signo, ruido) {
  let X = lado === 90 ? [0, 1, 0] : [0, -1, 0]; let Y = lado === 90 ? [-1, 0, 0] : [1, 0, 0]; let Z = [0, 0, 1];
  const turn = (ax, a) => { X = rot(X, ax, a); Y = rot(Y, ax, a); Z = rot(Z, ax, a); };
  if (eje === 'pantalla') turn(Z, -giro * D); // en el plano de la pantalla (antes de acostarlo)
  turn([1, 0, 0], -parado * D); // acostarlo hacia atrás: la pantalla mira hacia arriba
  if (eje === 'adelante') turn([0, 0, 1], -giro * D); // a la derecha = sentido del reloj visto por el piloto
  const up = [0, 9.81, 0]; const dot = (a) => (a[0] * up[0] + a[1] * up[1] + a[2] * up[2]) * signo;
  const r = () => (ruido ? (Math.random() - 0.5) * ruido : 0);
  return { x: dot(X) + r(), y: dot(Y) + r(), z: dot(Z) + r() };
}
function manejar(lado, parado, giros, eje, signo, ori) {
  const st = { side: 0, ori: ori == null ? lado : ori }; let zero = null; const out = [];
  for (const gi of giros) { const e = volanteLee(sensor(lado, parado, gi, eje, signo, 0.3), st); if (zero === null) zero = Math.abs(e) < Math.PI / 12 ? e : 0; out.push(volanteDe(e, zero)); }
  return out;
}
for (const lado of [90, 270]) for (const signo of [1, -1]) for (const parado of [0, 20, 45, 60, 75]) {
  test(`acostado hacia ${lado === 90 ? 'la izquierda' : 'la derecha'}, ${parado}° hacia atrás, sensor ${signo > 0 ? 'normal' : 'al revés'}`, () => {
    const [c, d20, i20, d45, i45, d8, i8, back] = manejar(lado, parado, [0, 20, -20, 45, -45, 8, -8, 0], 'adelante', signo);
    assert.strictEqual(c, 0, 'derecho = recto');
    assert.ok(d20 > 0.9, `20° a la derecha llega a fondo a la derecha (${d20})`); assert.ok(i20 < -0.9, `20° a la izquierda llega a fondo (${i20})`);
    assert.strictEqual(d45, 1); assert.strictEqual(i45, -1);
    assert.ok(d8 > 0.2 && d8 < 0.6, `8° gira un poco (${d8})`); assert.ok(i8 < -0.2 && i8 > -0.6, `−8° gira un poco (${i8})`);
    assert.strictEqual(back, 0, 'vuelve a recto: no queda pegado');
  });
}
test('girando en el plano de la pantalla (teléfono parado hasta 45°) también funciona', () => {
  for (const lado of [90, 270]) for (const parado of [0, 30, 45]) {
    const [c, d, i, back] = manejar(lado, parado, [0, 30, -30, 0], 'pantalla', 1);
    assert.strictEqual(c, 0); assert.ok(d > 0.9, `${lado}/${parado}: ${d}`); assert.ok(i < -0.9, `${lado}/${parado}: ${i}`); assert.strictEqual(back, 0);
  }
});
test('casi plano (80°): el lado se toma de la pantalla y el giro sigue con el sentido correcto', () => {
  for (const lado of [90, 270]) { const [c, d, i] = manejar(lado, 80, [0, 20, -20], 'adelante', 1, lado); assert.strictEqual(c, 0); assert.ok(d > 0.9 && i < -0.9, `${lado}: ${d} ${i}`); }
});
test('centrado: si lo tenía un poco chueco al tocar el botón, ese es el centro', () => {
  const [c, d, i] = manejar(90, 30, [7, 27, -13], 'adelante', 1); assert.strictEqual(c, 0); assert.ok(d > 0.9 && i < -0.9);
});
test('nunca queda pegado: un recorrido largo de ida y vuelta termina recto', () => {
  const giros = []; for (let k = 0; k < 200; k++) giros.push(Math.sin(k / 9) * 60); giros.push(0, 0);
  for (const lado of [90, 270]) { const out = manejar(lado, 40, [0, ...giros], 'adelante', 1); assert.strictEqual(out[out.length - 1], 0); }
});
test('la imagen queda fija: si el reproductor se da vuelta, se gira al revés; con el bloqueo, no se gira', () => {
  assert.strictEqual(vistaGiro(true, 90, 90, false), 0); assert.strictEqual(vistaGiro(true, 90, 270, false), 180);
  assert.strictEqual(vistaGiro(true, 90, 0, false), 90); assert.strictEqual(vistaGiro(true, 270, 0, false), 270);
  assert.strictEqual(vistaGiro(true, 90, 270, true), 0); assert.strictEqual(vistaGiro(false, 90, 270, false), 0);
});
test('el video es liviano para llegar a 30 cuadros/s: 640x360 y un reloj de 30 por segundo (no requestAnimationFrame)', () => {
  assert.match(html, /<canvas id="cv" width="640" height="360">/); assert.match(html, /sc\.width = 640; sc\.height = 360;/);
  assert.match(html, /setTimeout\(draw, 1000 \/ 30 - 2\)/); assert.doesNotMatch(html, /requestAnimationFrame\(draw\)/);
});
