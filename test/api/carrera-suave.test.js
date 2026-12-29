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
// gpTope (hasta dónde se puede dibujar cada auto en la meta), tal cual está en el archivo
const deTope = (ui) => { const i = ui.indexOf('const gpTope = '); return new Function('cars', `${ui.slice(i, ui.indexOf('\n', i))}; return gpTope;`); };
// el bloque de los autitos chocadores (frame), tal cual está en el archivo
const deChoca = (ui) => {
  const a = 'for (const a of cs.slice().sort((x, y) => y.s.p - x.s.p || x.h.horse - y.h.horse)) {'; const b = 'hg.push({ p: s.p + s.gpo, gl, hk: a.h.horse });';
  const i = ui.indexOf(a); const blk = `${ui.slice(i, ui.indexOf(b, i) + b.length)}\n}`;
  return new Function('cs', 'hg', 'cars', 'Lc', 'Wl', 'racing', 'dt', 'M', 'V', `${tramo(ui, '// GP SUAVE', '// FIN GP SUAVE')}; let settling = false; ${blk}`);
};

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
  const s = { p: 0, u: 0 }; let k = -1; let t = 0.6; let tPrev = t; let pPrev = 0; let vPrev = null; let maxDv = 0; let atras = 0; let quieto = 0; let n = 0; let lejos = 0; let lleT = 0; const gaps = []; let sube = 0; let saltos = 0;
  while (t < dur) {
    while (k + 1 < llegan.length && llegan[k + 1].lle <= t) { k++; const x = llegan[k]; if (lleT) gaps.push(Math.max(x.lle - lleT, x.lle - s.st) * 1000); /* como `llega` en carrera-ui.js: el espacio entre llegadas o lo viejo que estaba el dato anterior */ lleT = x.lle; s.sd = x.d; s.sv = x.v; s.st = x.ts; while (gaps.length > 16) gaps.shift(); }
    const dt = t - tPrev; tPrev = t;
    if (k >= 0) paso(s, t, dt, gaps);
    if (dt > 0 && k >= 0) {
      const v = (s.p - pPrev) / dt; if (s.p < pPrev - 1e-9) atras++;
      if (vPrev != null && t > 2) { maxDv = Math.max(maxDv, Math.abs(v - vPrev)); sube = Math.max(sube, v - vPrev); if (Math.abs(v - vPrev) > 4) saltos++; n++; if (v < 0.25 * at(t).v) quieto++; lejos = Math.max(lejos, Math.abs(s.p - at(t).d)); }
      vPrev = v;
    }
    pPrev = s.p;
    t += (1 / 30) * (0.7 + 0.6 * rnd()); // cuadros desparejos (de 23 a 43 ms)
  }
  return { maxDv, atras, quieto, n, lejos, sube, saltos };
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
      // acelera de a poco (40 toques/s² como mucho: en un cuadro de 43 ms, 1,7 toques/s); frena fuerte (revisión del consejo, 28 dic)
      assert.ok(b.sube < 2, `${f}: acelera sin tirones: a lo más ${b.sube.toFixed(2)} toques/s más de un cuadro a otro (antes ${a.sube.toFixed(1)})`);
      assert.ok(b.saltos * 3 < a.saltos, `${f}: muchos menos saltos de velocidad (${b.saltos} contra ${a.saltos} antes)`);
      assert.equal(b.atras, 0, `${f}: nunca hacia atrás`);
      // con 200 a 600 ms de atraso, en una frenada fuerte la estimación vuelve atrás más de un largo de auto: el auto espera ahí
      // (nunca hacia atrás ni más de un largo por delante, revisión del consejo, 28 dic); quieto, a lo más el 10 % de los cuadros
      assert.ok(b.quieto <= 0.1 * b.n, `${f}: quieto ${b.quieto} de ${b.n} cuadros (antes ${a.quieto})`);
      assert.ok(b.lejos < 10, `${f}: sigue donde va de verdad (a lo más ${b.lejos.toFixed(1)} toques de diferencia, en el peor momento: frenada fuerte al terminar el turbo con 600 ms de atraso)`);
    }
    // sin atraso, también parejo
    const c = simula(nuevo, { atraso: [0, 20] }); assert.ok(c.sube < 2 && c.atras === 0 && c.lejos < 4 && c.quieto <= 0.01 * c.n, `${f}: sin atraso (${c.sube.toFixed(2)}, ${c.lejos.toFixed(1)}, quieto ${c.quieto} de ${c.n})`);
  }
});

test('Las 500 Millas: más de media vuelta (se reconectó) salta hacia adelante, nunca hacia atrás', () => {
  for (const f of UIS) {
    const { gpSigue } = de(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    const s = { p: 10, u: 12 }; gpSigue(s, 200, 12, 0.033, 250); assert.equal(s.p, 200, f);
    const r = { p: 200, u: 12 }; gpSigue(r, 50, 12, 0.033, 250); assert.ok(r.p >= 200, `${f}: no vuelve`);
    const q = { p: 100, u: 12 }; gpSigue(q, 99.7, 12, 0.033, 250); assert.ok(q.p > 100 && q.u > 0, `${f}: si la estimación viene un poco atrás (menos de un largo), frena sin pararse`);
    const w = { p: 100, u: 12 }; gpSigue(w, 95, 12, 0.033, 250); assert.ok(w.p === 100, `${f}: si viene más de un largo atrás, espera donde va (nunca hacia atrás ni más adelante)`);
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
    assert.match(ui, /if \(s\.gpo == null \|\| !racing\) \{ s\.gpo = want; s\.gpv = 0; \} else if \(pasa/, f);
    assert.match(ui, /const p0 = s\.p; gpSigue\(s, est, vE, dt, M \/ laps\(\), gpTope\(s, hk, M\)\);/, `${f}: el tablero, el GC y la tele en 3D usan gpSigue, con el tope de la meta`);
    assert.match(ui, /s\.fin = h\.fin \|\| 0;/, `${f}: guarda cuándo cruzó según el servidor`);
  }
});

test('Las 500 Millas: la cámara de atrás sube, baja y cambia la mirada de a poco (antes saltaba si un auto la tapaba a ratos)', () => {
  const g3 = fs.readFileSync(path.join(ROOT, 'public/gp3d.js'), 'utf8');
  assert.match(g3, /var kA = cut \? 1 : 1 - Math\.exp\(-dtA \* 6\);/);
  assert.match(g3, /camS\.ay = cut \|\| camS\.ay == null \|\| p\.y > camS\.ay \? p\.y :/, 'sube al tiro (nunca queda tapada) y solo baja de a poco');
  assert.match(g3, /ecam\.position\.set\(p\.x, camS\.ay, p\.z\);/);
  assert.match(g3, /vL\.lerp\(OCL\.lp, camS\.as\);/);
});

// Revisión del consejo (28 dic). Una llegada pareja: el que va adelante frena de golpe (golpe al muro) cerca de la meta y el de
// atrás gana por poco. El servidor manda 4 veces por segundo, con 0,1 a 0,6 s de atraso; la pantalla dibuja a 30 cuadros.
const llegada = (ui, { lat, fase, golpe, caida }) => {
  const { gpSigue, gpExtraSeg } = de(ui); const gpTopeDe = deTope(ui);
  const M = 750; const dur = 4;
  const autos = { 1: { d0: M - 30, v: 16, golpe, caida }, 2: { d0: M - 31.2, v: 16 } };
  const real = (c, t) => (c.golpe != null && t > c.golpe ? c.d0 + c.v * c.golpe + c.v * (1 - c.caida) * (t - c.golpe) : c.d0 + c.v * t);
  const velo = (c, t) => (c.golpe != null && t > c.golpe ? c.v * (1 - c.caida) : c.v);
  const fin = {}; for (const k of Object.keys(autos)) { const c = autos[k]; const t1 = (M - c.d0) / c.v; fin[k] = c.golpe == null || t1 <= c.golpe ? t1 : c.golpe + (M - real(c, c.golpe)) / (c.v * (1 - c.caida)); } // cuándo cruza de verdad
  const cars = {}; for (const k of Object.keys(autos)) cars[k] = { p: autos[k].d0, u: 16, sd: autos[k].d0, sv: 16, st: 0.001, fin: 0 };
  const gpTope = gpTopeDe(cars); const rnd = azar(5 + Math.round(lat * 100) + Math.round(fase * 1000));
  let t = 0; let ts = fase; const gaps = [250 + lat * 1000]; const cruza = {}; let mal = '';
  while (t < dur) {
    const dt = (1 / 30) * (0.7 + 0.6 * rnd()); t += dt;
    while (ts + lat <= t) { for (const k of Object.keys(autos)) { const c = autos[k]; const s = cars[k]; s.sd = real(c, ts); s.sv = velo(c, ts); s.st = ts; s.fin = s.sd >= M ? Math.round(fin[k] * 1000) : 0; } ts += 0.25; }
    for (const k of Object.keys(autos)) {
      const s = cars[k]; const xSeg = gpExtraSeg(gaps); const ag = Math.max(0, t - s.st);
      const est = Math.min(s.sd >= M ? Infinity : Math.max(s.sd, M - 0.5), s.sd + s.sv * Math.min(xSeg, ag)); const vE = ag < xSeg && est >= s.sd + s.sv * ag - 1e-6 ? s.sv : 0;
      gpSigue(s, est, vE, dt, M / 3, gpTope(s, k, M));
      if (s.p >= M && s.sd < M) mal = mal || `auto ${k} dibujado en la meta (${s.p.toFixed(2)}) antes de que el servidor diga que llegó`;
      if (s.p >= M && cruza[k] == null) cruza[k] = t;
    }
  }
  return { fin, cruza, mal };
};
test('Las 500 Millas: en una llegada pareja con frenada brusca, se ven cruzar en el orden del servidor y nadie se dibuja en la meta antes de llegar', () => {
  for (const f of UIS) {
    const ui = fs.readFileSync(path.join(ROOT, f), 'utf8'); let n = 0;
    for (const lat of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) for (const fase of [0, 0.06, 0.12, 0.19]) for (const [golpe, caida] of [[1.6, 0.3], [1.75, 0.5], [1.82, 0.7], [1.7, 0.2]]) {
      const r = llegada(ui, { lat, fase, golpe, caida }); const tag = `${f} atraso ${lat} fase ${fase} golpe ${golpe}/${caida}`;
      assert.equal(r.mal, '', tag);
      assert.ok(r.cruza[1] != null && r.cruza[2] != null, `${tag}: los dos cruzan`);
      const gana = r.fin[1] < r.fin[2] ? '1' : '2'; const pierde = gana === '1' ? '2' : '1';
      assert.ok(r.cruza[gana] < r.cruza[pierde], `${tag}: el servidor da ganador al ${gana} (${r.fin[gana].toFixed(3)} contra ${r.fin[pierde].toFixed(3)} s) y en la pantalla cruza primero (${r.cruza[gana].toFixed(3)} contra ${r.cruza[pierde].toFixed(3)} s)`);
      n++;
    }
    assert.equal(n, 96);
  }
});

test('Las 500 Millas: el auto dibujado nunca va más de un largo de auto por delante de su estimación (golpe al muro o detención)', () => {
  for (const f of UIS) {
    const { gpSigue, GP_SUAVE } = de(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    assert.ok(GP_SUAVE.largo <= 0.662 && GP_SUAVE.freno >= 4 * GP_SUAVE.acel, `${f}: un largo de auto; frena mucho más fuerte de lo que acelera`);
    for (const v of [8, 16, 22]) for (const caida of [0.15, 0.35, 0.7, 1]) {
      const s = { p: 0, u: v }; let est = 0; let ve = v; let ade = 0; let pPrev = 0;
      for (let i = 0; i < 150; i++) { const dt = 1 / 30; if (i === 40) ve = v * (1 - caida); est += ve * dt; gpSigue(s, est, ve, dt, 250); ade = Math.max(ade, s.p - est); assert.ok(s.p >= pPrev - 1e-9, `${f}: nunca hacia atrás`); pPrev = s.p; }
      assert.ok(ade <= GP_SUAVE.largo + 1e-6, `${f}: a ${v} toques/s, si cae ${caida * 100} % de golpe, queda a lo más ${ade.toFixed(3)} toques por delante (largo ${GP_SUAVE.largo})`);
    }
    // con los datos atrasados e irregulares de siempre: por delante, nunca más de un largo (salvo que la estimación vuelva atrás: espera, sin retroceder)
    for (const sem of [3, 7, 11]) {
      let peor = 0;
      simula((s, now, dt, gaps) => {
        const xSeg = gpExtraSeg(gaps); const ag = Math.max(0, now - s.st); const est = s.sd + s.sv * Math.min(xSeg, ag); const vE = ag < xSeg ? s.sv : 0;
        const p0 = s.p; gpSigue(s, est, vE, dt, 250); if (s.p > p0 + 1e-9) peor = Math.max(peor, s.p - est);
      }, { sem });
      assert.ok(peor <= GP_SUAVE.largo + 1e-6, `${f}: avanzando, a lo más ${peor.toFixed(3)} toques por delante de la estimación`);
    }
    // en la meta: no pasa el tope aunque venga rápido
    const m = { p: 740, u: 22 }; for (let i = 0; i < 60; i++) { gpSigue(m, Math.min(749.5, 740 + 22 * (i + 1) / 30), i < 13 ? 22 : 0, 1 / 30, 250, 749.5); assert.ok(m.p <= 749.5 + 1e-9, `${f}: nunca pasa el tope de la meta (${m.p})`); }
  }
  function gpExtraSeg(gaps) { let m = 0; for (const x of gaps || []) if (x > m) m = x; return Math.max(0.6, Math.min(1.5, (m * 1.3) / 1000)); }
});

// dos autos en el mismo carril, con el bloque de los autitos chocadores de frame (tal cual está en el archivo)
const mismoCarril = (ui, { vA, vB, gap = 3, dur = 4, Lc = 0.662 }) => {
  const choca = deChoca(ui); const cars = { 1: { p: 0, u: vA }, 2: { p: gap, u: vB } }; const dt = 1 / 30; const tr = { 1: [], 2: [] };
  for (let t = 0; t < dur; t += dt) {
    for (const k of Object.keys(cars)) cars[k].p += cars[k].u * dt;
    choca(Object.keys(cars).map((k) => ({ h: { horse: Number(k) }, s: cars[k] })), [], cars, Lc, 1, true, dt, 1e9, 1);
    for (const k of Object.keys(cars)) { const s = cars[k]; let dp = s.p + s.gpo; if (s.gvd != null && dp < s.gvd) dp = s.gvd; s.gvd = dp; tr[k].push(dp); } // gpPlace: nunca hacia atrás
  }
  const r = {};
  for (const k of Object.keys(tr)) { const T = tr[k]; let maxDv = 0; let pv = null; let q = 0; let maxQ = 0; let atras = 0; for (let i = 1; i < T.length; i++) { const v = (T[i] - T[i - 1]) / dt; if (v < -1e-9) atras++; if (pv != null) maxDv = Math.max(maxDv, Math.abs(v - pv)); pv = v; if (v < 0.25 * cars[k].u) { q += dt; maxQ = Math.max(maxQ, q); } else q = 0; } r[k] = { maxDv, maxQ, atras }; }
  let encimaDetras = 0; for (let i = 0; i < tr[1].length; i++) if (tr[1][i] < tr[2][i] && tr[2][i] - tr[1][i] < Lc * 0.999 && cars[1].p < cars[2].p) encimaDetras++; r.encimaDetras = encimaDetras;
  return r;
};
test('Las 500 Millas: al alcanzar a otro por detrás cede antes del contacto, sin cambio brusco de velocidad; el pasado no se queda quieto más de 0,3 s', () => {
  for (const f of UIS) {
    const ui = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const [vA, vB] of [[12, 8], [16, 10], [12, 11], [16, 4], [18, 15]]) {
      const r = mismoCarril(ui, { vA, vB }); const tag = `${f} ${vA} contra ${vB} toques/s`;
      assert.ok(r[1].maxDv <= 2.5, `${tag}: el que alcanza cambia de velocidad de a poco (${r[1].maxDv.toFixed(2)} toques/s por cuadro; antes, de golpe a la velocidad del otro)`);
      assert.ok(r[2].maxDv <= 2.5, `${tag}: el que es pasado frena y vuelve a andar de a poco (${r[2].maxDv.toFixed(2)} toques/s por cuadro)`);
      assert.equal(r[1].atras + r[2].atras, 0, `${tag}: nunca hacia atrás`);
      assert.equal(r.encimaDetras, 0, `${tag}: el de atrás nunca se monta sobre el de adelante mientras lo alcanza`);
      assert.ok(r[2].maxQ <= 0.3 + 1e-9, `${tag}: el pasado, bajo el 25 % de su velocidad a lo más ${r[2].maxQ.toFixed(2)} s`);
    }
  }
});
