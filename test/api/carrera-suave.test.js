// Las 500 Millas: la transmisión más fluida y lineal (Cote, llamada, 28 dic: «un poco más fluida y más lineal. A ratos los
// autos se pegan "como unos caballazos extraños"»). Se simula un auto que acelera, frena y usa el turbo; el servidor manda
// dónde va 4 veces por segundo y las posiciones llegan con 200 a 600 ms de atraso, irregulares (en orden, de a tirones);
// la pantalla dibuja a 30 cuadros con pasos desparejos. Se mide la velocidad que se ve en cada cuadro.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const UIS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js'];
const tramo = (src, a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const de = (ui) => new Function(`${tramo(ui, '// GP FLUIDO', '// FIN GP FLUIDO')}; ${tramo(ui, '// GP SUAVE', '// FIN GP SUAVE')}; return { gpExtraSeg, gpSigue, gpSuelta, GP_SUAVE };`)();

// azar repetible
const azar = (sem) => () => { sem = (sem * 16807) % 2147483647; return (sem - 1) / 2147483646; };
// la velocidad real (toques por segundo) a los t segundos: acelera a 6 por s² hasta 16, frena fuerte (12 por s²) cada 4 s,
// y un turbo a los 9 s
const real = (dur) => {
  const dt = 0.01; const out = []; let d = 0; let v = 0;
  for (let t = 0; t <= dur + 1e-9; t += dt) {
    const frena = t % 4 > 3.3; const tope = t > 9 && t < 11 ? 22 : 16;
    v = frena ? Math.max(4, v - 12 * dt) : Math.min(tope, v + 6 * dt); if (v > tope) v = Math.max(tope, v - 12 * dt);
    d += v * dt; out.push({ t, d, v });
  }
  return out;
};
// corre la pantalla: devuelve la velocidad que se ve en cada cuadro y lo lejos que quedó de lo real
const simula = (paso, { atraso = [200, 600], sem = 7, dur = 20 } = {}) => {
  const R = real(dur); const rnd = azar(sem); const at = (t) => R[Math.min(R.length - 1, Math.max(0, Math.round(t / 0.01)))];
  const llegan = []; let ult = 0;
  for (let ts = 0; ts <= dur; ts += 0.25) { const lle = Math.max(ult, ts + (atraso[0] + rnd() * (atraso[1] - atraso[0])) / 1000); ult = lle; const x = at(ts); llegan.push({ ts, lle, d: x.d, v: x.v }); }
  const s = { p: 0, u: 0 }; let k = -1; let t = 0.6; let tPrev = t; let pPrev = 0; let vPrev = null; let maxDv = 0; let atras = 0; let quieto = 0; let n = 0; let lejos = 0; let lleT = 0; const gaps = [];
  while (t < dur) {
    while (k + 1 < llegan.length && llegan[k + 1].lle <= t) { k++; const x = llegan[k]; if (lleT) gaps.push(Math.max(x.lle - lleT, x.lle - s.st) * 1000); /* como `llega` en carrera-ui.js: el espacio entre llegadas o lo viejo que estaba el dato anterior */ lleT = x.lle; s.sd = x.d; s.sv = x.v; s.st = x.ts; while (gaps.length > 16) gaps.shift(); }
    const dt = t - tPrev; tPrev = t;
    if (k >= 0) paso(s, t, dt, gaps);
    if (dt > 0 && k >= 0) {
      const v = (s.p - pPrev) / dt; if (s.p < pPrev - 1e-9) atras++;
      if (vPrev != null && t > 2) { maxDv = Math.max(maxDv, Math.abs(v - vPrev)); n++; if (v < 0.25 * at(t).v) quieto++; lejos = Math.max(lejos, Math.abs(s.p - at(t).d)); }
      vPrev = v;
    }
    pPrev = s.p;
    t += (1 / 30) * (0.7 + 0.6 * rnd()); // cuadros desparejos (de 23 a 43 ms)
  }
  return { maxDv, atras, quieto, n, lejos };
};

test('Las 500 Millas: con posiciones atrasadas e irregulares, la velocidad que se ve cambia de a poco (sin tirones), nunca hacia atrás ni quieto', () => {
  for (const f of UIS) {
    const { gpExtraSeg, gpSigue } = de(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    // lo mismo que hace `frame` en carrera-ui.js (GP SUAVE): la estimación y lo rápido que avanza
    const nuevo = (s, now, dt, gaps) => {
      const xSeg = gpExtraSeg(gaps); const ag = Math.max(0, now - s.st);
      const est = s.sd + s.sv * Math.min(xSeg, ag); const vE = ag < xSeg ? s.sv : 0;
      gpSigue(s, est, vE, dt, 250);
    };
    // lo de antes (hasta el 28 dic): perseguía la estimación con un filtro de primer orden
    const antes = (s, now, dt, gaps) => {
      const xSeg = gpExtraSeg(gaps); const est = s.sd + s.sv * Math.min(xSeg, Math.max(0, now - s.st)); const err = est - s.p;
      s.p = Math.max(s.p, s.p + err * Math.min(1, dt * 8));
    };
    for (const sem of [3, 7, 11]) {
      const a = simula(antes, { sem }); const b = simula(nuevo, { sem });
      assert.ok(a.maxDv > 6, `${f}: la prueba ve los tirones de antes (${a.maxDv.toFixed(1)} toques/s de un cuadro a otro)`);
      // 40 toques/s² de aceleración visible como mucho: en un cuadro de 43 ms, 1,7 toques/s (7 km/h, unos 25 km/h según el indicador)
      assert.ok(b.maxDv < 2, `${f}: sin tirones: a lo más ${b.maxDv.toFixed(2)} toques/s de un cuadro a otro (antes ${a.maxDv.toFixed(1)})`);
      assert.equal(b.atras, 0, `${f}: nunca hacia atrás`);
      assert.equal(b.quieto, 0, `${f}: nunca quieto mientras corre (antes ${a.quieto} cuadros)`);
      assert.ok(b.lejos < 10, `${f}: sigue donde va de verdad (a lo más ${b.lejos.toFixed(1)} toques de diferencia, en el peor momento: frenada fuerte al terminar el turbo con 600 ms de atraso)`);
    }
    // sin atraso, también parejo
    const c = simula(nuevo, { atraso: [0, 20] }); assert.ok(c.maxDv < 2 && c.atras === 0 && c.lejos < 4, `${f}: sin atraso (${c.maxDv.toFixed(2)}, ${c.lejos.toFixed(1)})`);
  }
});

test('Las 500 Millas: más de media vuelta (se reconectó) salta hacia adelante, nunca hacia atrás', () => {
  for (const f of UIS) {
    const { gpSigue } = de(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    const s = { p: 10, u: 12 }; gpSigue(s, 200, 12, 0.033, 250); assert.equal(s.p, 200, f);
    const r = { p: 200, u: 12 }; gpSigue(r, 50, 12, 0.033, 250); assert.ok(r.p >= 200, `${f}: no vuelve`);
    const q = { p: 100, u: 12 }; gpSigue(q, 95, 12, 0.033, 250); assert.ok(q.p >= 100 && q.u > 0, `${f}: si la estimación viene atrás, frena de a poco sin pararse`);
  }
});

test('Las 500 Millas: detrás de otro auto se pega al tiro (nunca encima) y se suelta suave', () => {
  for (const f of UIS) {
    const ui = fs.readFileSync(path.join(ROOT, f), 'utf8'); const { gpSuelta } = de(ui);
    const s = { gpo: 0, gpv: 0 }; gpSuelta(s, -4, 0.033); assert.equal(s.gpo, -4, `${f}: se pega al tiro`);
    let prevV = 0; let maxDv = 0;
    for (let i = 0; i < 60; i++) { const g0 = s.gpo; gpSuelta(s, 0, 1 / 30); assert.ok(s.gpo <= 0, `${f}: nunca encima`); const v = (s.gpo - g0) * 30; maxDv = Math.max(maxDv, Math.abs(v - prevV)); prevV = v; }
    assert.ok(Math.abs(s.gpo) < 0.05, `${f}: vuelve a su lugar en unos 2 s (${s.gpo})`);
    assert.ok(maxDv < 1, `${f}: al soltarse, sin salir disparado (${maxDv.toFixed(2)} toques/s de un cuadro a otro; antes, 0,8 toques de golpe en el primer cuadro = 24 toques/s)`);
    assert.match(ui, /if \(s\.gpo == null \|\| !racing\) \{ s\.gpo = want; s\.gpv = 0; \} else gpSuelta\(s, want, dt\);/, f);
    assert.match(ui, /const p0 = s\.p; gpSigue\(s, est, vE, dt, M \/ laps\(\)\);/, `${f}: el tablero, el GC y la tele en 3D usan gpSigue`);
  }
});

test('Las 500 Millas: la cámara de atrás sube, baja y cambia la mirada de a poco (antes saltaba si un auto la tapaba a ratos)', () => {
  const g3 = fs.readFileSync(path.join(ROOT, 'public/gp3d.js'), 'utf8');
  assert.match(g3, /var kA = cut \? 1 : 1 - Math\.exp\(-dtA \* 6\);/);
  assert.match(g3, /ecam\.position\.set\(p\.x, camS\.ay, p\.z\);/);
  assert.match(g3, /vL\.lerp\(OCL\.lp, camS\.as\);/);
});
