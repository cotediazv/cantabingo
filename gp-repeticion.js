// Grand Prix: REPETICIÓN del photo finish y MEJORES MOMENTOS (Cote, 22 dic, por Code 0):
//   1) «Repetición del photo finish»: los últimos 20 s de la carrera, después de la bandera a cuadros, en cámara lenta en
//      el cruce de la meta, con el rótulo «REPETICIÓN · PHOTO FINISH» y los resultados en milisegundos (1.º 1:23.456 / 2.º +0.012).
//   2) «Mejores momentos»: un resumen de 20 a 40 s con los 4 a 6 mejores momentos (adelantamientos, turbos, choques fuertes,
//      vuelta rápida y la llegada), cada uno con su rótulo «Vuelta 1 · Rojo pasa a Celeste», en orden.
//   3) A pantalla completa en el GC y en la tele, con las mismas posiciones; al final, la tabla con milisegundos.
// Por defecto, después de la llegada: la repetición, luego los mejores momentos y después el podio. Si el animador avanza, se corta.
//
// El servidor guarda dónde va cada auto (distancia, de lado, velocidad, turbo y choques) 10 veces por segundo mientras
// corren (en memoria, no en el archivo de datos), y el cruce de la meta se interpola al milisegundo entre la última lectura
// antes de la meta y la primera después. Al terminar arma la repetición y los momentos una sola vez; las pantallas la
// bajan de /api/carrera/repe?id=… y la dibujan con el reloj del servidor (`at`), así la tele y el GC muestran lo mismo.
// Lo que pasa en carrera.js son solo ganchos marcados «GANCHO REPETICIÓN».
const SAMPLE_MS = 100; // 10 lecturas por segundo
const KEEP_MS = 12 * 60 * 1000; // una carrera nunca dura tanto
const PAUSA_MS = Number(process.env.CARRERA_REPE_PAUSA_MS) || 2500; // la bandera a cuadros en vivo, antes de la repetición
const ULTIMOS_MS = 20000; // los últimos 20 s
const LENTO = 0.3; // la cámara lenta en el cruce de la meta
const RECTA = 0.09; // la recta de la meta: la última parte de la vuelta antes de cruzar (la meta va al medio de la recta de abajo)
const FOTO_MS = 2500; // la foto (el cuadro congelado) cuando el ganador cruza la meta
const TABLA_MS = 5500; // la tabla con milisegundos al final de cada una
const MOM_MIN = 20000; const MOM_MAX = 40000; // el resumen dura de 20 a 40 s
const COAST_TAU = 1.2;
const RAPIDO = Number(process.env.CARRERA_REPE_RAPIDO) || 1; // solo en las pruebas: la repetición dura menos en el servidor // después de la meta, el auto sigue y frena de a poco (solo en la repetición)

const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
const r1 = (x) => Math.round((Number(x) || 0) * 10) / 10;
const colorDe = (hname) => String(hname || '').replace(/^Equipo /, '');
// 83456 → «1:23.456»; 12 → «+0.012»
const tiempo = (ms) => { const t = Math.max(0, Math.round(ms)); const m = Math.floor(t / 60000); const s = (t % 60000) / 1000; return `${m}:${s.toFixed(3).padStart(6, '0')}`; };
const brecha = (ms) => `+${(Math.max(0, Math.round(ms)) / 1000).toFixed(3)}`;
// en los rótulos de los momentos, los decimales con coma, como en español (Code 0, 22 dic): «0:08,668», «por 0,077 s»
const coma = (x) => String(x).replace(/(\d)\.(\d)/g, '$1,$2');

// La hora (interpolada) en que la serie [{t, d}] pasa por la distancia `x`; null si no pasa
const pasoPor = (fr, h, x, desde) => {
  for (let i = Math.max(1, desde || 1); i < fr.length; i++) {
    const a = fr[i - 1].c[h]; const b = fr[i].c[h]; if (!a || !b) continue;
    if (a[0] < x && b[0] >= x) return fr[i - 1].t + ((x - a[0]) / Math.max(1e-6, b[0] - a[0])) * (fr[i].t - fr[i - 1].t);
  }
  return null;
};

// ---------- Los momentos (funciones puras: también las usan las pruebas) ----------
// fr: [{t, c: {h: [d, lat, v, tb, hit]}}] (t relativo a la largada, ms); meta y vueltas; reach {h: ms}; roces [{a, b, at}]
const momentos = ({ fr, meta, laps, reach, roces, names, fin }) => {
  const per = meta / laps; const out = [];
  const lapOf = (d) => Math.max(1, Math.min(laps, Math.floor(d / per) + 1));
  const hs = Object.keys((fr[0] || { c: {} }).c).map(Number);
  const at = (h, t) => { // el estado de h a la hora t (la lectura más cercana anterior)
    let lo = 0; let hi = fr.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (fr[m].t <= t) lo = m; else hi = m - 1; }
    return fr[lo] && fr[lo].c[h];
  };
  const vAround = (h, t0, t1) => { let m = Infinity; for (const f of fr) if (f.t >= t0 && f.t <= t1 && f.c[h]) m = Math.min(m, f.c[h][2]); return m; };
  const done = (h, t) => reach[h] != null && t >= reach[h];
  // 1) Adelantamientos: A pasa a B y se mantiene adelante 1,2 s (o hasta la meta)
  const tbOn = (h, t) => { for (const f of fr) if (f.t >= t - 3000 && f.t <= t + 500 && f.c[h] && f.c[h][3]) return true; return false; };
  const posAt = (i) => { const f = fr[i]; return hs.slice().sort((a, b) => (f.c[b][0] - f.c[a][0])); };
  const pasa = [];
  for (let i = 1; i < fr.length; i++) {
    const f0 = fr[i - 1]; const f1 = fr[i]; if (f1.t < 800) continue;
    for (const a of hs) for (const b of hs) {
      if (a === b || !f0.c[a] || !f0.c[b] || !f1.c[a] || !f1.c[b] || done(a, f1.t) || done(b, f1.t)) continue;
      if (!(f0.c[a][0] < f0.c[b][0] && f1.c[a][0] > f1.c[b][0])) continue;
      let ok = true; // ¿se mantiene adelante?
      for (let j = i + 1; j < fr.length && fr[j].t <= f1.t + 1200; j++) { const x = fr[j].c; if (done(a, fr[j].t) || done(b, fr[j].t)) break; if (x[a] && x[b] && x[a][0] < x[b][0]) { ok = false; break; } }
      if (!ok) continue;
      const order = posAt(i - 1); const pb = order.indexOf(b) + 1; const tb = tbOn(a, f1.t);
      pasa.push({ k: 'pasa', t: f1.t, h: [a, b], lap: lapOf(f1.c[a][0]), sc: 5 + (pb === 1 ? 4 : pb === 2 ? 1.5 : 0) + lapOf(f1.c[a][0]) * 0.8 + (tb ? 2 : 0),
        lb: `${names[a]} pasa a ${names[b]}${pb === 1 ? ' y toma la punta' : ''}${tb ? ' con turbo' : ''}`, w: [f1.t - 3000, f1.t + 2000] });
    }
  }
  // el mismo par en menos de 6 s: solo la última pasada
  for (const x of pasa) if (!pasa.some((y) => y !== x && y.t > x.t && y.t - x.t < 6000 && ((y.h[0] === x.h[0] && y.h[1] === x.h[1]) || (y.h[0] === x.h[1] && y.h[1] === x.h[0])))) out.push(x);
  // 2) Turbos: cuando se enciende (si en esos segundos adelanta, ya va en el adelantamiento «con turbo»)
  for (const h of hs) {
    for (let i = 1; i < fr.length; i++) {
      const a = fr[i - 1].c[h]; const b = fr[i].c[h]; if (!a || !b || a[3] || !b[3] || done(h, fr[i].t)) continue;
      const t = fr[i].t; if (out.some((x) => x.k === 'pasa' && x.h[0] === h && x.t >= t && x.t - t < 4000)) continue;
      out.push({ k: 'turbo', t, h: [h], lap: lapOf(b[0]), sc: 2.5 + lapOf(b[0]) * 0.3, lb: `Turbo de ${names[h]}`, w: [t - 1000, t + 3500] });
    }
  }
  // 3) Choques fuertes: contra el muro (sube su cuenta de choques) o entre autos (los roces del servidor); fuerte = pierde velocidad
  for (const h of hs) {
    for (let i = 1; i < fr.length; i++) {
      const a = fr[i - 1].c[h]; const b = fr[i].c[h]; if (!a || !b || !(b[4] > a[4]) || done(h, fr[i].t)) continue;
      const t = fr[i].t; const v0 = (at(h, t - 400) || a)[2]; const dv = v0 - vAround(h, t, t + 1000);
      if (dv < 2) continue;
      out.push({ k: 'choque', t, h: [h], lap: lapOf(b[0]), sc: 3 + dv / 3, lb: `Choque de ${names[h]} contra el muro`, w: [t - 2500, t + 2000] });
    }
  }
  for (const rc of roces || []) {
    if (done(rc.a, rc.at) || done(rc.b, rc.at)) continue;
    const t = rc.at; const dv = Math.max(((at(rc.a, t - 400) || [0, 0, 0])[2]) - vAround(rc.a, t, t + 1000), ((at(rc.b, t - 400) || [0, 0, 0])[2]) - vAround(rc.b, t, t + 1000));
    if (!(dv >= 1.5)) continue;
    const x = at(rc.a, t); out.push({ k: 'choque', t, h: [rc.a, rc.b], lap: lapOf(x ? x[0] : 0), sc: 3 + dv / 3, lb: `Choque entre ${names[rc.a]} y ${names[rc.b]}`, w: [t - 2500, t + 2000] });
  }
  // 4) La vuelta rápida (de las vueltas completas)
  let best = null;
  for (const h of hs) {
    let prev = 0; let from = 1;
    for (let k = 1; k <= laps; k++) {
      const tk = k === laps && reach[h] != null ? reach[h] : pasoPor(fr, h, k * per, from);
      if (tk == null) break;
      if (k > 1 && (!best || tk - prev < best.ms)) best = { h, k, ms: tk - prev, t: tk };
      prev = tk; while (from < fr.length && fr[from].t < tk) from++;
    }
  }
  if (best) out.push({ k: 'rapida', t: best.t, h: [best.h], lap: best.k, sc: 6, ms: Math.round(best.ms), lb: `Vuelta rápida de ${names[best.h]} · ${coma(tiempo(best.ms))}`, w: [best.t - 4500, best.t + 1000] });
  // 5) La llegada (siempre, la última)
  const fins = Object.keys(reach).map(Number).sort((a, b) => reach[a] - reach[b]);
  if (fins.length) {
    const w = fins[0]; const t = reach[w]; const g2 = fins[1] != null ? reach[fins[1]] - t : null;
    // empieza cuando el ganador ya entró a la recta de la meta (con la META en el cuadro desde el primer momento)
    const enRecta = (fr.find((f) => f.t <= t && f.c[w] && f.c[w][0] >= meta - RECTA * per) || { t: t - 2500 }).t;
    const gana = `gana${g2 != null && g2 < 1000 ? ` por ${coma((g2 / 1000).toFixed(3))} s` : ''}`; // sin los signos: así se arma también «¡Rojo pasa a Celeste y gana por 0,012 s!»
    out.push({ k: 'llegada', t, h: fins.slice(0, 2), lap: laps, sc: 1e9, gana, lb: `¡${names[w]} ${gana}!`, w: [Math.max(t - 4500, Math.min(enRecta, t - 300)), Math.min(t + 2000, (fin || t) + 1500)] });
  }
  return out;
};

// Elige de 4 a 6 (la llegada siempre), sin que se pisen, en orden, y los alarga o acorta para que el resumen dure 20 a 40 s.
// Si dos se pisan, se corta entre los dos mientras cada uno conserve su centro (1,5 s antes y 0,8 s después; la llegada 2 s antes)
const elegir = (todos, lo, hi) => {
  const lleg = todos.find((x) => x.k === 'llegada');
  const core = (x) => (x === lleg ? [Math.max(x.w[0], x.t - 2000), x.t + 1200] : [x.t - 1500, x.t + 800]); // la llegada parte en la recta de la meta
  const sel = lleg ? [lleg] : [];
  const cabe = (x) => { // ¿cabe x entre los elegidos? devuelve los cortes, o null
    const cuts = [];
    for (const y of sel) {
      if (Math.min(x.w[1], y.w[1]) - Math.max(x.w[0], y.w[0]) <= 0) continue;
      const [a, b] = x.t <= y.t ? [x, y] : [y, x]; const lo2 = core(a)[1]; const hi2 = core(b)[0];
      if (lo2 > hi2) return null;
      const m = Math.max(lo2, Math.min(hi2, (a.w[1] + b.w[0]) / 2)); cuts.push([a, b, m]);
    }
    return cuts;
  };
  for (const x of todos.filter((y) => y !== lleg).sort((a, b) => b.sc - a.sc || a.t - b.t)) {
    if (sel.length >= 6) break;
    x.w = x.w.slice(); const cuts = cabe(x);
    if (!cuts && lleg && x.k === 'pasa' && x.h[0] === lleg.h[0] && x.t < lleg.t && lleg.lb.indexOf(' pasa a ') < 0) { // pasó justo antes de la meta: va en la llegada
      lleg.lb = `¡${x.lb.replace(' y toma la punta', '')} y ${lleg.gana}!`; lleg.w = [lleg.w[0], lleg.w[1]]; lleg.h = [x.h[0], x.h[1]]; continue;
    }
    if (!cuts) { if (lleg && x.k === 'rapida' && x.h[0] === lleg.h[0] && Math.abs(x.t - lleg.t) < 3000 && lleg.lb.indexOf('vuelta rápida') < 0) lleg.lb = lleg.lb.replace(/!$/, ' con vuelta rápida!'); continue; }
    for (const [a, b, m] of cuts) { a.w = [a.w[0], Math.min(a.w[1], m)]; b.w = [Math.max(b.w[0], m), b.w[1]]; }
    sel.push(x);
  }
  for (const x of sel) x.w = [Math.max(lo, x.w[0]), Math.min(hi, x.w[1])];
  const dur = () => sel.reduce((a, x) => a + (x.w[1] - x.w[0]), 0) + (lleg ? (1400 / 0.4 - 1400) : 0);
  while (dur() > MOM_MAX && sel.length > 4) { const low = sel.filter((x) => x !== lleg).sort((a, b) => a.sc - b.sc)[0]; sel.splice(sel.indexOf(low), 1); }
  sel.sort((a, b) => a.t - b.t);
  for (let k = 0; k < 24 && dur() < MOM_MIN && sel.length; k++) { // muy pocos momentos: cada uno un poco más largo, sin pisarse
    const extra = (MOM_MIN - dur()) / sel.length / 2 + 50;
    sel.forEach((x, i) => {
      const prev = sel[i - 1]; const next = sel[i + 1];
      x.w = [x === lleg ? x.w[0] : Math.max(lo, prev ? prev.w[1] : lo, x.w[0] - extra), Math.min(hi, next ? next.w[0] : hi, x.w[1] + extra)];
    });
  }
  return sel;
};

// El guion de cada video: tramos [w0, w1] de pared (ms desde `at`) que muestran la carrera de r0 a r1 (ms desde la largada)
const guion = (tramos) => { let w = 0; return tramos.map((x) => { const d = x.k === 'foto' || x.k === 'tabla' ? x.ms : Math.round((x.r1 - x.r0) / (x.v || 1)); const o = { ...x, w0: w, w1: w + d }; delete o.ms; w += d; return o; }).filter((x) => x.w1 > x.w0); };

module.exports = function repeticion({ app, db, changed, snap, cfgOf, HORSES }) {
  let cur = null; // la carrera que corre (o la última): sus lecturas en memoria
  let built = null; // lo que bajan las pantallas
  const keyOf = (s) => `${s.gen}:${s.race}:${s.run.start}`;
  const gpOn = (s) => !!s && cfgOf(s).modo === 'gp';
  const ensure = (s) => { const k = keyOf(s); if (!cur || cur.key !== k) cur = { key: k, frames: [], last: {} }; return cur; };
  // Una lectura de todos los autos, 10 por segundo
  const sample = (s, now) => {
    const run = s.run; const c = ensure(s); const o = {};
    for (const x of snap(s, now)) { o[x.h] = [r2(x.d), r2(x.lat), r1(x.v), x.tb ? 1 : 0, x.hit || 0]; }
    const lf = c.frames[c.frames.length - 1];
    if (!lf || now - lf.t >= SAMPLE_MS - 5) c.frames.push({ t: now, c: o });
    while (c.frames.length && now - c.frames[0].t > KEEP_MS) c.frames.shift();
    for (const k of Object.keys(o)) if (!run.reach[k] && o[k][0] < cfgOf(s).metaToques) c.last[k] = { t: now, d: o[k][0] };
  };
  // GANCHO REPETICIÓN (checkEnd): la hora exacta en que el auto h cruzó la meta, interpolada entre la última lectura antes de
  // la meta (a lo más 100 ms antes) y esta (d ya pasó la meta). k: el orden en esta misma revisión (desempate al milésimo)
  const cruce = (s, h, d, now, k) => {
    const c = ensure(s); const p = c.last[h]; const M = cfgOf(s).metaToques; let t = now;
    if (p && p.d < M && d > p.d && now > p.t) t = p.t + ((M - p.d) / (d - p.d)) * (now - p.t);
    return Math.round(t) + k * 0.001;
  };
  // GANCHO REPETICIÓN (checkEnd, después de revisar la meta): lo último que se vio de cada auto que no ha llegado
  const visto = (s, st, now) => { if (!gpOn(s)) return; const c = ensure(s); const M = cfgOf(s).metaToques; for (const x of st) if (!s.run.reach[x.r.horse] && x.d < M) c.last[x.r.horse] = { t: now, d: x.d }; };

  // ---------- Al terminar la carrera: se arma todo una vez ----------
  const armar = (s, run, end, last) => {
    if (!cur || cur.key !== keyOf(s) || cur.frames.length < 5) return null;
    const c = cfgOf(s); const M = c.metaToques; const laps = Math.max(1, Math.round(c.vueltas || 1)); const T0 = run.start;
    const order = last.order.map((o) => o.horse);
    const reach = {}; for (const h of order) if (run.reach[h]) reach[h] = run.reach[h] - T0;
    const names = {}; for (const h of order) names[h] = colorDe(HORSES[h].name);
    // las lecturas desde 1 s antes de la largada; después de la meta el auto sigue y frena de a poco; el que no llegó sigue a su velocidad 1,5 s
    let fr = cur.frames.filter((f) => f.t >= T0 - 1000 && f.t <= end + 50).map((f) => ({ t: f.t - T0, c: { ...f.c } }));
    const tEnd = end - T0;
    for (let t = (fr.length ? fr[fr.length - 1].t : tEnd) + SAMPLE_MS; t <= tEnd + 1500; t += SAMPLE_MS) fr.push({ t, c: {} });
    for (const h of order) {
      let lastOk = null; let vc = null;
      for (const f of fr) {
        const x = f.c[h];
        if (reach[h] != null && f.t >= reach[h]) {
          if (vc == null) vc = lastOk ? lastOk[2] : 8;
          const tau = (f.t - reach[h]) / 1000; f.c[h] = [r2(M + vc * COAST_TAU * (1 - Math.exp(-tau / COAST_TAU))), lastOk ? lastOk[1] : 0, r1(vc * Math.exp(-tau / COAST_TAU)), 0, lastOk ? lastOk[4] : 0];
        } else if (x) lastOk = x;
        else if (lastOk) { const dt = SAMPLE_MS / 1000; lastOk = [r2(Math.min(M - 0.01, lastOk[0] + lastOk[2] * dt)), lastOk[1], lastOk[2], 0, lastOk[4]]; f.c[h] = lastOk; }
      }
    }
    // la vuelta más rápida de cada auto (para la tabla)
    const per = M / laps; const vr = {};
    for (const h of order) { let prev = 0; for (let k = 1; k <= laps; k++) { const tk = k === laps && reach[h] != null ? reach[h] : pasoPor(fr, h, k * per); if (tk == null) break; if (k > 1 && (!vr[h] || tk - prev < vr[h])) vr[h] = Math.round(tk - prev); prev = tk; } }
    const fins = order.filter((h) => reach[h] != null).sort((a, b) => reach[a] - reach[b]);
    const w = fins[0]; const tW = w != null ? reach[w] : tEnd; const t2 = fins[1] != null ? reach[fins[1]] : null;
    // el que no cruzó: «no llegó» o, si le faltaba una vuelta o más cuando terminó la carrera, «+N vuelta(s)»
    const falta = (h) => { let d = null; for (const f of fr) { if (f.t > tEnd) break; if (f.c[h]) d = f.c[h][0]; } const n = d == null ? 0 : Math.floor((M - d) / (M / laps)); return n >= 1 ? `+${n} vuelta${n > 1 ? 's' : ''}` : 'no llegó'; };
    const tabla = order.map((h, i) => ({ pos: i + 1, h, hname: HORSES[h].name, color: HORSES[h].color, name: (last.order[i] || {}).name || '', ms: reach[h] != null ? Math.round(reach[h]) : null,
      gap: reach[h] != null && w != null ? Math.round(reach[h] - tW) : null, vr: vr[h] || null, out: last.out === h, t: reach[h] != null ? (i ? brecha(reach[h] - tW) : tiempo(reach[h])) : falta(h) }));
    const foto = t2 != null && t2 - tW < 1500; // photo finish de verdad: el 2.º a menos de 1,5 s
    // 1) La repetición del photo finish: los últimos 20 s; lenta desde 1,2 s antes de que cruce el ganador hasta que cruza el 2.º (si viene pegado)
    let re = tEnd + 1200; let rs = re - ULTIMOS_MS;
    if (tW < rs + 4000) { rs = tW - 15000; re = tW + 5000; }
    rs = Math.max(-500, rs);
    const a = Math.max(rs, tW - 1200); const b = Math.min(re, (t2 != null && t2 - tW < 1500 ? t2 : tW) + 600);
    const segR = guion([
      { k: 'play', r0: rs, r1: a, v: 1, cam: 'lider' },
      { k: 'lento', r0: a, r1: tW, v: LENTO, cam: 'meta' },
      { k: 'foto', r0: tW, r1: tW, ms: FOTO_MS, cam: 'meta' },
      { k: 'lento', r0: tW, r1: b, v: LENTO, cam: 'meta' },
      { k: 'play', r0: b, r1: re, v: 1, cam: 'lider' },
      { k: 'tabla', r0: re, r1: re, ms: TABLA_MS, cam: 'lider' },
    ].filter((x) => x.k === 'foto' || x.k === 'tabla' || x.r1 > x.r0 + 50));
    // 2) Los mejores momentos
    const todos = momentos({ fr: fr.filter((f) => f.t <= tEnd + 50), meta: M, laps, reach, roces: (run.roces || []).map((x) => ({ a: x.a, b: x.b, at: x.at - T0 })), names, fin: tEnd });
    const sel = elegir(todos, -500, tEnd + 1500);
    const tr = [];
    for (const m of sel) {
      const base = { h: m.h, k2: m.k, lb: `Vuelta ${m.lap} · ${m.lb}`, cam: m.k === 'llegada' ? 'llega' : 'foco' }; // la llegada: el ganador y la meta en el cuadro
      if (m.k === 'llegada' && m.w[0] < tW && m.w[1] > tW + 600) { const l0 = Math.max(m.w[0], tW - 800); tr.push({ ...base, k: 'play', r0: m.w[0], r1: l0, v: 1 }, { ...base, k: 'lento', r0: l0, r1: tW + 600, v: 0.4, cam: 'meta' }, { ...base, k: 'play', r0: tW + 600, r1: m.w[1], v: 1 }); } else tr.push({ ...base, k: 'play', r0: m.w[0], r1: m.w[1], v: 1 });
    }
    tr.push({ k: 'tabla', r0: tEnd, r1: tEnd, ms: TABLA_MS, cam: 'lider' });
    const segM = guion(tr.filter((x) => x.k === 'tabla' || x.r1 > x.r0 + 50));
    // las lecturas que se usan (las ventanas de los dos videos), en una tabla compacta: [t, d, lat, v, turbo] por auto
    const wins = segR.concat(segM).filter((x) => x.k !== 'tabla').map((x) => [Math.min(x.r0, x.r1) - 400, Math.max(x.r0, x.r1) + 400]);
    const use = fr.filter((f) => wins.some((x) => f.t >= x[0] && f.t <= x[1]));
    const id = `${s.gen}-${s.race}-${T0}`;
    const payload = { id, meta: M, laps, race: s.race, final: !!last.final, venue: '', cars: order.map((h) => ({ h, hname: HORSES[h].name, color: HORSES[h].color, name: (last.order.find((o) => o.horse === h) || {}).name || '' })),
      reach, fr: use.map((f) => [Math.round(f.t)].concat(...order.map((h) => { const x = f.c[h] || [0, 0, 0, 0, 0]; return [x[0], x[1], x[2], x[3]]; }))),
      repe: segR, mom: segM, tabla, foto, momentos: sel.map((m) => ({ k: m.k, t: Math.round(m.t), lb: `Vuelta ${m.lap} · ${m.lb}` })) };
    const dr = segR.length ? segR[segR.length - 1].w1 : 0; const dm = segM.length ? segM[segM.length - 1].w1 : 0;
    built = { id, json: JSON.stringify(payload), dr, dm, payload };
    return { id, dr, dm, foto, tabla: tabla.map((x) => ({ pos: x.pos, h: x.h, ms: x.ms, gap: x.gap, t: x.t, vr: x.vr, out: x.out })), momentos: payload.momentos };
  };
  // GANCHO REPETICIÓN (finish): arma la repetición y la deja corriendo: después de la bandera a cuadros, repetición →
  // mejores momentos → el podio (lo de siempre)
  const fin = (s, run, end) => {
    if (!gpOn(s)) { s.repe = null; return; }
    const last = s.results[s.results.length - 1]; if (!last) return;
    let r = null; try { r = armar(s, run, end, last); } catch (err) { console.error('repetición:', err); r = null; }
    s.repe = r ? { id: r.id, dr: r.dr, dm: r.dm, foto: r.foto, tabla: r.tabla, momentos: r.momentos, paso: 'repe', at: end + PAUSA_MS, auto: true } : null;
  };
  const durOf = (r) => (r.paso === 'repe' ? r.dr : r.paso === 'momentos' ? r.dm : 0) / RAPIDO;
  const listo = (s) => !!(s && s.repe && built && built.id === s.repe.id && (s.phase === 'result' || s.phase === 'done'));
  // GANCHO REPETICIÓN (common): lo que ven las pantallas, el panel y los celulares
  const pub = (s, now) => {
    if (!s || !s.repe || (s.phase !== 'result' && s.phase !== 'done')) return null;
    const r = s.repe; const ok = listo(s);
    return { id: r.id, ok, paso: ok ? r.paso || null : null, at: r.at || 0, dur: ok ? durOf(r) : 0, auto: !!r.auto, foto: !!r.foto, dr: r.dr, dm: r.dm, tabla: r.tabla || [], momentos: r.momentos || [], now };
  };
  // GANCHO REPETICIÓN (acciones del panel): 'repe', 'momentos' y 'vivo'; cualquier otro paso del animador la corta
  const accion = (s, action, now) => {
    if (action !== 'repe' && action !== 'momentos' && action !== 'vivo') return undefined;
    if (!s.repe) return 'Esta carrera no tiene repetición';
    if (action === 'vivo') { s.repe.paso = null; s.repe.auto = false; return null; }
    if (!listo(s)) return 'La repetición ya no está disponible (se reinició el servidor o empezó otra carrera)';
    s.repe.paso = action; s.repe.at = now + 300; s.repe.auto = false; return null;
  };
  const corta = (s, action) => { if (s && s.repe && s.repe.paso && action !== 'repe' && action !== 'momentos' && action !== 'vivo') { s.repe.paso = null; s.repe.auto = false; } };
  // Cada 100 ms: la lectura de los autos y, terminada la carrera, el paso siguiente a su hora (con aviso a las pantallas)
  const timer = setInterval(() => {
    const s = db.carrera; if (!s) return; const now = Date.now();
    if (s.phase === 'race' && s.run && !s.run.done && gpOn(s) && now >= s.run.start - 1000) { try { sample(s, now); } catch (err) { /* nunca detiene la carrera */ } return; }
    const r = s.repe; if (!r || !r.paso) return;
    if (!listo(s)) { if (s.phase === 'result' || s.phase === 'done') { r.paso = null; r.auto = false; changed(); } return; }
    if (now >= r.at + durOf(r)) {
      if (r.paso === 'repe' && r.auto) { r.paso = 'momentos'; r.at = now; } else { r.paso = null; r.auto = false; }
      changed(); // aviso(): las pantallas y los celulares cambian
    }
  }, SAMPLE_MS);
  if (timer.unref) timer.unref();
  app.get('/api/carrera/repe', (req, res) => {
    if (!built || String(req.query.id || '') !== built.id) return res.status(404).json({ error: 'No hay repetición' });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, max-age=600' }); res.end(built.json);
  });
  return { cruce, visto, fin, pub, accion, corta, _built: () => built };
};
module.exports.momentos = momentos; module.exports.elegir = elegir; module.exports.tiempo = tiempo; module.exports.brecha = brecha; module.exports.pasoPor = pasoPor; // para las pruebas
