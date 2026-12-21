// La física del Grand Prix (20 dic), la misma en el servidor (carrera.js) y en el celular del piloto (carrera-ui.js copia
// estas cuentas en `gpStepL` y `gpCurve`; test/api/carrera-gpfisica.test.js revisa que den lo mismo).
// Pedidos de Cote (por Duet, 20 dic): «que de verdad se compita y no gane quien no mueve el teléfono»; «que haya emoción
// de sobrepasar al siguiente… y sensación realista, como manejar un auto»; «yo lo haría que los autos anduvieran al 70% de
// la velocidad y cuando le llega una batería, anda más rápido»; «aspirar más lejos».
// Las medidas, en toques (150 toques = una vuelta del óvalo) y toques por segundo (16 ≈ 240 km/h).

// Un tramo: la velocidad con el acelerador (th) y el freno (br) de 0 a 1 durante `ms`, en pasos de 50 ms.
//  - m: cuánto de la velocidad máxima puede usar (0,7 sin batería, 1 con batería; el aspirado suma hasta 6 %);
//  - off: fuera de la pista no pasa de la mitad; sl: el auto patina (pierde el agarre en la curva): frena 2,5 más.
//  - freno = 4 + 4·(v/vmax)² y roce al soltar = 0,3 + 1,5·(v/vmax)² (más fuerte a más velocidad, como un auto de verdad).
//  - si va más rápido que su tope (se acabó la batería), baja de a poco (3 por segundo), sin golpe.
const gpStep = (v, th, br, off, ms, c, m, sl) => {
  let d = 0; let left = Math.max(0, ms); const vm = c.gpVmax; const k = m == null ? 1 : m;
  while (left > 0) {
    const dt = Math.min(50, left) / 1000; left -= 50;
    const top = vm * k * (off ? 0.5 : 1);
    const t = Math.max(0, Math.min(1, +th || 0)); const f = Math.max(0, Math.min(1, +br || 0));
    const q = (v / vm) * (v / vm);
    let a = t ? c.gpAcel * t * (1 - v / (top * 1.08)) : 0;
    a -= (0.3 + 1.5 * q) * (c.gpRoce / 1.5) * (1 - t);
    if (f) a -= (4 + 4 * q) * (c.gpFreno / 12) * f;
    if (sl) a -= 2.5 * Math.min(1, +sl || 0);
    let v1 = Math.max(0, v + a * dt);
    if (v1 > top) v1 = Math.max(top, v - (off ? c.gpFreno : 3) * dt);
    d += ((v + v1) / 2) * dt; v = v1;
  }
  return { v, d };
};

// La curva de la pista a la fracción f de la vuelta: 0 en la recta, 1 en la curva (con la entrada de a poco). Es el carril
// del medio del óvalo de la pantalla grande (1600x900; carrera-ui.js `geoFor`, `laneRect`, `pointAt`).
const GP_K = (() => {
  const W = 1600; const H = 900; const mx = W * 0.014; const my = H * 0.028; const T = H * 0.142;
  const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2);
  const inset = T - (T / 5) * 2.5; const x0 = mx + inset; const y0 = my + inset; const x1 = W - mx - inset; const y1 = H - my - inset; const r = Math.max(2, R - inset);
  const hs = x1 - x0 - 2 * r; const vs = y1 - y0 - 2 * r; const arc = (Math.PI / 2) * r;
  const seg = [hs / 2, arc, vs, arc, hs, arc, vs, arc, hs / 2]; const total = seg.reduce((a, b) => a + b, 0);
  const n = 2000; const raw = [];
  for (let i = 0; i < n; i++) { let d = ((i + 0.5) / n) * total; let j = 0; while (j < seg.length - 1 && d > seg[j]) { d -= seg[j]; j++; } raw.push(j % 2 ? 1 : 0); }
  return raw.map((_, i) => { let s0 = 0; for (let k = -12; k <= 12; k++) s0 += raw[(i + k + n) % n]; return s0 / 25; });
})();
const gpCurva = (f) => GP_K[Math.floor((((f % 1) + 1) % 1) * GP_K.length) % GP_K.length];

// El aspirado (rebufo): detrás de otro auto, entre 2 y 18 toques (8 a 75 m) y a menos de 0,6 de lado: fuerza 1 entre 2 y 6
// toques, que baja en línea recta hasta 0 a los 18. Con fuerza 1, la velocidad máxima sube un 6 %.
const gpRebufo = (gap, dlat) => (gap < 2 || gap > 18 || dlat >= 0.6 ? 0 : gap <= 6 ? 1 : (18 - gap) / 12);
// La trazada: en la curva, por adentro se avanza hasta 6 % más y por afuera hasta 6 % menos (lat -1 adentro, +1 afuera)
const gpTrazada = (lat, kk) => 1 - 0.06 * Math.max(-1.1, Math.min(1.1, lat || 0)) * kk;

const GP_BASE = 0.7; // sin batería, el 70 % de la máxima (Cote, 20 dic)
const GP_REBUFO = 0.06; // el aspirado: hasta 6 % más de velocidad máxima
const GP_LARGO = 1.5; // un auto mide 1,5 toques (en la pantalla grande, el auto dibujado mide eso)
const GP_ANCHO = 0.35; // dos autos se tocan si van a menos de 0,35 de lado (el ancho de un auto, en unidades de lat)

module.exports = { gpStep, gpCurva, gpRebufo, gpTrazada, GP_BASE, GP_REBUFO, GP_LARGO, GP_ANCHO };
