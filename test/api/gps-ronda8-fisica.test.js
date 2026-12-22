// /gps ronda 8, física (Cote, 22 dic). Punto 3: «En las curvas el auto debería tener un poquito más de agarre. Como tiene
// peralte, uno no debería frenar para las curvas: uno podría seguir si da la curva bien cerrada.»
// La cuenta del celular del piloto (public/gpsim/carrera-ui.js: GP_GRIP, GP_STEER, el empuje de la curva y el patinar) con la
// física del servidor (gps/gp-fisica.js), a 30 cuadros por segundo, una vuelta entera.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/carrera-ui.js'), 'utf8');
const F = require('../../gps/gp-fisica.js');
const num = (re) => Number((ui.match(re) || [])[1]);
const GRIP = num(/const GP_GRIP = ([\d.]+);/); const STEER = num(/const GP_STEER = ([\d.]+);/);
const C = { gpVmax: 16, gpAcel: 6, gpRoce: 1.5, gpFreno: 12 };
// una vuelta lanzada (3 vueltas de 250 toques; parte a fondo en la recta) con un piloto `pol` → lo que pasó en las curvas
const vuelta = (pol, grip) => {
  const M = 750; const V = 3; const per = M / V; const dt = 1 / 30; const LM = F.GP_LAT_MURO;
  const S = { v: 16, d: per * 0.05, lat: 0, hit: 0 }; let vMin = Infinity; let slMax = 0; let frena = 0; let suelta = 0; let latMax = -9;
  const d1 = S.d + per;
  while (S.d < d1) {
    const kk = F.gpCurva((S.d / M) * V); const p = pol(S, kk, grip);
    const push = kk * Math.pow(S.v / (C.gpVmax * grip), 2); const sl = push > STEER * 0.9 ? Math.min(1, (push - STEER * 0.9) / 0.5) : 0;
    const peg = F.gpPegado(S.lat, kk); const st = F.gpStep(S.v, p.th, p.br, 0, dt * 1000, C, peg ? F.GP_MURO_CURVA : 1, peg ? Math.max(1, sl) : sl);
    S.v = st.v; S.d += st.d * F.gpTrazada(S.lat, kk);
    let vlat = (push + p.steer * STEER) * 0.9 * Math.min(1, S.v / C.gpVmax); const tope = (S.v * (1042 / per) * Math.tan(Math.PI / 18)) / F.GP_M_LAT; vlat = Math.max(-tope, Math.min(tope, vlat));
    S.lat += vlat * dt; if (S.lat > LM) { S.lat = LM - 0.01; S.hit++; S.v *= 1 - F.gpMuro(vlat, S.v, C.gpVmax); }
    if (kk > 0.5) { vMin = Math.min(vMin, S.v); slMax = Math.max(slMax, sl); latMax = Math.max(latMax, S.lat); if (p.br > 0) frena++; if (p.th < 1) suelta++; }
  }
  return { vMin, kmh: Math.round(vMin * 15), pct: Math.round((vMin / 16) * 100), slMax, hit: S.hit, frena, suelta, latMax };
};
// a fondo por la línea de dentro: nunca suelta ni frena; dobla contra el empuje de la curva hacia el carril de adentro
const fondoDentro = (S, kk, grip) => { const push = kk * Math.pow(S.v / (16 * grip), 2); return { th: 1, br: 0, steer: Math.max(-1, Math.min(1, (-push - (S.lat - F.gpCarrilLat(0)) * 3) / STEER)) }; };
// a fondo y muy abierto: va pegado afuera (sin doblar hacia adentro, solo lo justo para no irse)
const fondoAfuera = (S, kk, grip) => { const push = kk * Math.pow(S.v / (16 * grip), 2); return { th: 1, br: 0, steer: Math.max(-1, Math.min(1, (-push - (S.lat - (F.GP_LAT_MURO - 0.02)) * 3) / STEER)) }; };

test('/gps ronda 8 (3): más agarre en curva: a fondo por dentro se pasa la curva sin frenar ni tocar el muro; muy abierto sigue costando', (ctx) => {
  assert.equal(GRIP, 0.74, 'GP_GRIP del celular de /gps (0,44 hasta la ronda 7)');
  const hoy = vuelta(fondoDentro, GRIP); const antes = vuelta(fondoDentro, 0.44);
  ctx.diagnostic(`a fondo por dentro: velocidad mínima en curva ${hoy.kmh} km/h (${hoy.pct} %), antes ${antes.kmh} km/h (${antes.pct} %, patinando ${antes.slMax.toFixed(2)})`);
  assert.equal(hoy.frena, 0); assert.equal(hoy.suelta, 0);
  assert.equal(hoy.hit, 0, 'sin tocar el muro'); assert.equal(hoy.slMax, 0, 'sin patinar');
  assert.ok(hoy.pct >= 97, `casi a la máxima en toda la curva (${hoy.pct} %)`);
  assert.ok(hoy.latMax < 0, 'por la mitad de adentro de la pista');
  assert.ok(antes.slMax > 0 && antes.pct < 80, 'antes, a fondo, patinaba y se caía la velocidad');
  // por fuera y muy abierto: pegado al muro (GP_MURO_CURVA) o la trazada más larga: más lento que por dentro
  const fuera = vuelta(fondoAfuera, GRIP); ctx.diagnostic(`a fondo muy abierto: mínima ${fuera.kmh} km/h, ${fuera.hit} toques de muro`);
  assert.ok(fuera.pct < hoy.pct - 20 || fuera.hit > 0, 'por fuera y muy abierto cuesta');
  // con el turbo o el aspirado (más del 100 %), en la curva sí patina un poco
  const push = (v) => Math.pow(v / (16 * GRIP), 2); assert.ok(push(16) <= STEER * 0.9, 'a la máxima no patina'); assert.ok(push(16 * 1.1) > STEER * 0.9, 'con el turbo en la curva, patina');
});
