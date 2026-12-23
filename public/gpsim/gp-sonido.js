/* global window */
// /gps ronda 7: el sonido en el celular del piloto (Cote, 22 dic, mientras jugaba: «Debería tener sonido: el sonido de los
// neumáticos, los golpes y, por ejemplo, el motor del auto de adelante»; y después: el motor «tipo karting», el propio y el
// del de adelante; «Sin botón de silenciar»).
// Todo se arma con Web Audio (osciladores y ruido filtrado), sin archivos. Suena SOLO en el celular del piloto de /gps:
//  - el AudioContext se crea y se reanuda con el toque de «👆 Toca aquí» (la regla de audio del iPhone): carrera-ui.js llama
//    GPSonido.iniciar(ac) dentro de ese toque; sin ese toque no se crea nada y no suena nada;
//  - una vez activado queda siempre encendido (sin botón de silencio); ?mudo en la dirección lo apaga todo (como antes);
//  - nunca en la tele ni en el tablero (carrera-ui.js solo lo llama desde la cabina del piloto).
// Lo que suena:
//  1) el motor propio, de karting (2 tiempos, agudo y que zumba): sierra + cuadrada a la octava + un poco de ruido, saturado
//     suave; ~95 Hz en ralentí y ~430 Hz a fondo; sube rápido con el acelerador y baja más lento al soltar;
//  2) el chirrido de los neumáticos (ronda 8, Cote: «que se sienta que las ruedas están forzándose; si estoy frenando muy
//     cerrado, que suene un poquito el neumático chirriando»): suave, bajo el motor, crece con la fuerza lateral (curva cerrada
//     al límite del agarre) y con la frenada fuerte, sobre todo juntas (gpsFuerzaRuedas); en recta y en curva suave, nada;
//     y una vibración leve (GPSonido.vibrar) mientras las ruedas se fuerzan;
//  3) el golpe al chocar con otro auto o con el muro, más fuerte según el impacto (ver «Contrato de los choques»);
//  4) el motor del auto de adelante: el mismo motor de karting, más fuerte mientras más cerca va (distancia en la pista, en
//     metros) y con paneo según el lado en que va.
// GPSonido.reset() (al tocar «🔁 VOLVER A JUGAR»): motor en ralentí, corta chirridos y golpes en curso y olvida la carrera
// anterior, sin cerrar el AudioContext (sigue sonando sin otro toque).
//
// Contrato de los choques (para quien haga los choques): al chocar, el juego avisa con
//     window.dispatchEvent(new CustomEvent('gp-choque', { detail: { fuerza } }))
// fuerza: de 0 (un roce) a 1 (un choque fuerte); también sirve en m/s de pérdida de velocidad si se pasa { dv } (se lleva a
// 0..1 dividiendo por 6). Además, de respaldo, GPSonido detecta solo un golpe: cuando sube el contador de muros del piloto
// (S.hit, con su pérdida S.hl) o cuando la velocidad cae de golpe más de lo que puede frenar el freno. Dos golpes a menos de
// 150 ms cuentan como uno (el más fuerte).
(function () {
  if (window.GPSonido) return;
  const MUDO = /[?&]mudo/.test((window.location && window.location.search) || '');
  const K = {
    master: 0.55, // volumen general moderado (el parlante del celular)
    motorVol: 0.12, motorHz: [95, 430], // el motor de karting: ralentí → a fondo
    subida: 0.035, bajada: 0.14, // la respuesta: sube rápido con el acelerador, baja más lento
    adelanteVol: 0.16, adelanteMax: 60, adelanteRef: 10, // el de adelante: a 10 m suena a la mitad; a 60 m o más, nada
    chirrVol: 0.08, golpeMin: 150, // el chirrido: a lo más 0,08, junto al motor (0,09 a 0,12). Ronda 8b (Cote, 22 dic: «No escucho el chirrido de los neumáticos cuando hay giros»): con 0,035 no se oía
    vibraMs: 250, vibraMin: 0.25, // la vibración: un pulso de 10 a 20 ms, no más de uno cada 250 ms, desde un 25 % de fuerza
  };
  let ctx = null; let out = null; let ruido = null; let yo = null; let otro = null; let chirr = null;
  const prev = { v: null, hit: null, t: 0 }; let golpeAt = 0; let golpeF = 0;
  let golpes = []; // los golpes que pueden estar sonando: { fin (segundos del AudioContext), fuentes, ganancias } (para reset())
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const ahora = () => (ctx ? ctx.currentTime : 0);
  const fija = (p, v, tc) => { try { p.setTargetAtTime(v, ahora(), tc); } catch (e) { p.value = v; } };

  // el tono del motor (rpm 0..1 → Hz)
  const motorHz = (rpm) => K.motorHz[0] + (K.motorHz[1] - K.motorHz[0]) * cl(rpm, 0, 1);
  // las revoluciones: la velocidad manda y el acelerador las sube al tiro (como un karting)
  const rpmDe = (u, th, turbo) => cl(0.1 + 0.62 * cl(u, 0, 1) + 0.28 * cl(th, 0, 1) + (turbo ? 0.06 : 0), 0, 1);
  // el volumen del de adelante según la distancia en la pista (metros): más cerca, más fuerte; nada desde 60 m
  const volAdelante = (m) => {
    if (m == null || !(m >= 0) || m >= K.adelanteMax) return 0;
    const r = m / K.adelanteRef; return (1 / (1 + r * r)) * cl((K.adelanteMax - m) / 20, 0, 1);
  };

  // las ruedas forzándose (ronda 8): { lat, freno, f } de 0 a 1. Si la física publica d.fLat y d.fFreno (0..1) se usan tal
  // cual; si no, se calculan: lat con el empuje de la curva sobre el límite del agarre (S.push / d.lim; sin S.push, con la
  // curva × la velocidad al cuadrado), más lo que patina (S.sl); freno con el pedal de freno sobre el 50 % y algo de velocidad.
  // f junta las dos y crece más cuando van juntas (frenar en una curva cerrada).
  const gpsFuerzaRuedas = (d) => {
    const S = (d && d.S) || {}; const vmax = (d && d.vmax) || 16; const u = cl(((S.v || 0) * (S.k || 1)) / vmax, 0, 1);
    let lat = d && d.fLat != null ? cl(Number(d.fLat) || 0, 0, 1) : null; let fr = d && d.fFreno != null ? cl(Number(d.fFreno) || 0, 0, 1) : null;
    if (lat == null) {
      const lim = (d && d.lim) || 1.98; // GP_STEER × 0,9 de carrera-ui.js: desde ahí patina
      const push = typeof S.push === 'number' ? S.push : Math.abs(S.kk || 0) * Math.pow(u / 0.74, 2); // 0,74 = GP_GRIP (ronda 8)
      lat = u > 0.25 ? Math.max(cl((push / lim - 0.45) / 0.4, 0, 1), cl(S.sl || 0, 0, 1)) : 0; // bajo el 45 % del límite, nada (ronda 8b: con el agarre 0,74 una curva a fondo llega al 92 % y ya suena fuerte)
    }
    if (fr == null) fr = (S.br || 0) > 0.5 && u > 0.3 ? cl(((S.br || 0) - 0.5) / 0.4, 0, 1) * cl(u / 0.7, 0, 1) : 0;
    return { lat, freno: fr, f: cl(0.95 * lat + 0.6 * fr + 0.5 * lat * fr, 0, 1) };
  };
  // la vibración leve (ronda 8): un pulso corto mientras se fuerzan las ruedas (o pegado al muro / al pasto: d.muro), no más de
  // uno cada K.vibraMs; nada sin navigator.vibrate (iPhone), quieto, en el semáforo ni sin carrera (d.go falso)
  let vibraAt = 0;
  const vibrar = (d, ahoraMs) => {
    const nav = window.navigator; if (!nav || typeof nav.vibrate !== 'function' || !d || !d.go || !d.S) return 0;
    if (!((d.S.v || 0) > 0.3)) return 0;
    const f = Math.max(gpsFuerzaRuedas(d).f, d.muro ? 0.3 : 0); if (f < K.vibraMin) return 0;
    const tn = ahoraMs != null ? ahoraMs : Date.now(); if (tn - vibraAt < K.vibraMs) return 0;
    const ms = Math.round(10 + 10 * f); vibraAt = tn; try { nav.vibrate(ms); } catch (e) { return 0; } return ms;
  };

  const curva = (k) => { // la saturación suave del escape
    const n = 256; const c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  };
  const fuenteRuido = () => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; return s; };
  // un motor de karting: sierra (la explosión) + cuadrada a la octava (el zumbido del 2 tiempos) + ruido de admisión,
  // saturado, sin graves de auto grande (pasa altos a 90 Hz) y con el brillo del escape (pico en ~2,6 kHz)
  const voz = (dest) => {
    const o1 = ctx.createOscillator(); const o2 = ctx.createOscillator(); const g1 = ctx.createGain(); const g2 = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; g1.gain.value = 0.55; g2.gain.value = 0.22; o2.detune.value = 7;
    const nz = fuenteRuido(); const nf = ctx.createBiquadFilter(); const ng = ctx.createGain(); nf.type = 'bandpass'; nf.Q.value = 1.4; ng.gain.value = 0.18;
    const ws = ctx.createWaveShaper(); ws.curve = curva(2.4);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.8;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2600; pk.Q.value = 1.2; pk.gain.value = 4;
    const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(g1); o2.connect(g2); g1.connect(ws); g2.connect(ws); nz.connect(nf); nf.connect(ng); ng.connect(ws);
    ws.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(g); g.connect(dest);
    o1.start(); o2.start(); nz.start();
    const hz0 = motorHz(0); o1.frequency.value = hz0; o2.frequency.value = hz0 * 2; nf.frequency.value = hz0 * 4;
    return {
      g,
      tono(hz, tc) { fija(o1.frequency, hz, tc); fija(o2.frequency, hz * 2, tc); fija(nf.frequency, hz * 4, tc); fija(lp.frequency, 1400 + hz * 7, tc); },
    };
  };

  const armar = () => {
    const n = Math.floor((ctx.sampleRate || 44100) * 1); ruido = ctx.createBuffer(1, n, ctx.sampleRate || 44100);
    const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    out = ctx.createGain(); out.gain.value = K.master;
    let fin = ctx.destination;
    if (ctx.createDynamicsCompressor) { const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(fin); fin = lim; } // nunca distorsiona
    out.connect(fin);
    yo = voz(out);
    // el de adelante: más apagado (filtro) y con su lado (paneo)
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; const lpA = ctx.createBiquadFilter(); lpA.type = 'lowpass'; lpA.frequency.value = 3000;
    if (pan) { lpA.connect(pan); pan.connect(out); } else lpA.connect(out);
    otro = voz(lpA); otro.pan = pan; otro.lp = lpA;
    // el chirrido: ruido en dos bandas agudas + un silbido que tiembla
    const nz = fuenteRuido(); const b1 = ctx.createBiquadFilter(); const b2 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 2300; b1.Q.value = 7; b2.type = 'bandpass'; b2.frequency.value = 3400; b2.Q.value = 9;
    const sq = ctx.createOscillator(); sq.type = 'triangle'; sq.frequency.value = 1250; const lfo = ctx.createOscillator(); lfo.frequency.value = 11; const lg = ctx.createGain(); lg.gain.value = 45; lfo.connect(lg); lg.connect(sq.frequency);
    const sg = ctx.createGain(); sg.gain.value = 0.25; const cg = ctx.createGain(); cg.gain.value = 0;
    nz.connect(b1); nz.connect(b2); b1.connect(cg); b2.connect(cg); sq.connect(sg); sg.connect(cg); cg.connect(out);
    nz.start(); sq.start(); lfo.start();
    chirr = { g: cg, b1, b2, sq };
  };

  // el golpe: un golpe seco grave (seno que cae) + ruido; si es fuerte, además el «clanc» del metal
  const golpe = (f) => {
    f = cl(Number(f) || 0, 0, 1); if (!ctx || MUDO || f <= 0.02) return;
    const tn = Date.now(); if (tn - golpeAt < K.golpeMin && f <= golpeF) return; golpeAt = tn; golpeF = f;
    try {
      const t = ahora(); const v = 0.22 + 0.6 * f;
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      golpes = golpes.filter((q) => q.fin > t); const gp = { fin: t + 0.3, fuentes: [o], ganancias: [g] }; golpes.push(gp);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3);
      const nz = fuenteRuido(); const nf = ctx.createBiquadFilter(); const ng = ctx.createGain(); nf.type = 'lowpass'; nf.frequency.value = 500 + 2200 * f;
      ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(v * 0.8, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12 + 0.12 * f);
      gp.fuentes.push(nz); gp.ganancias.push(ng);
      nz.connect(nf); nf.connect(ng); ng.connect(out); nz.start(t); nz.stop(t + 0.3);
      if (f > 0.45) {
        const m = ctx.createOscillator(); const mf = ctx.createBiquadFilter(); const mg = ctx.createGain(); m.type = 'square'; m.frequency.setValueAtTime(330, t); m.frequency.exponentialRampToValueAtTime(260, t + 0.1);
        mf.type = 'bandpass'; mf.frequency.value = 1300; mf.Q.value = 3; mg.gain.setValueAtTime(0.0001, t); mg.gain.exponentialRampToValueAtTime(0.25 * f, t + 0.004); mg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        gp.fuentes.push(m); gp.ganancias.push(mg);
        m.connect(mf); mf.connect(mg); mg.connect(out); m.start(t); m.stop(t + 0.16);
      }
    } catch (e) { /* sin sonido */ }
  };

  // con el toque de «Toca aquí»: crea (o usa el que ya se creó en ese mismo toque) y reanuda el AudioContext
  const iniciar = (ac) => {
    if (MUDO || window.__gpsSinAudio) return false; // el tablero y el GC no suenan (gps-ui.js)
    try {
      if (!ctx) {
        if (ac) ctx = ac; else { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ctx = new A(); }
        armar();
      }
      if (ctx.state === 'suspended' && ctx.resume) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
      return true;
    } catch (e) { ctx = null; return false; }
  };

  // cada cuadro de la cabina. d = { S (el estado del piloto), on (hay carrera), go (puede acelerar), vmax, freno, mpu (metros
  // por unidad de pista), vuelta (unidades por vuelta) }. ac: el AudioContext de la página si ya se creó con el toque (si GPSonido cargó después del toque)
  const est = { motor: 0, hz: 0, adelante: 0, adelanteM: null, pan: 0, chirrido: 0, fuerza: 0 };
  const cuadro = (d, ac) => {
    if (MUDO || window.__gpsSinAudio || !d || !d.S) return;
    if (!ctx) { if (!ac) return; iniciar(ac); if (!ctx) return; }
    const S = d.S; const vmax = d.vmax || 16; const on = !!d.on;
    const v = (S.v || 0) * (S.k || 1); const u = cl(v / vmax, 0, 1); const th = d.go ? S.th || 0 : 0;
    const tur = !!(S.tu && Date.now() < S.tu.to && S.tu.k !== 'perdido');
    try {
      // 1) el motor propio
      const hz = motorHz(rpmDe(u, th, tur)); const sube = hz > est.hz;
      yo.tono(hz, sube ? K.subida : K.bajada); est.hz = hz;
      const fin = !!S.fin; // ronda 8b (Cote, 22 dic: «Después de que se acaba el juego, sigue acelerado, como al máximo»): tras la meta, a ralentí y apagándose con el auto
      est.motor = !on ? 0 : fin ? K.motorVol * 0.75 * cl(u / 0.25, 0, 1) : K.motorVol * (0.75 + 0.25 * u); fija(yo.g.gain, est.motor, on && !fin ? 0.08 : 0.35);
      // 2) el de adelante: el más cercano por delante en la pista (S.o: [auto, d, v, lat], de la última lectura del servidor)
      let best = null; const el = cl((Date.now() - (S.oAt || Date.now())) / 1000, 0, 1); const mpu = d.mpu || 4.17;
      const L = d.vuelta || 0; // el largo de una vuelta (unidades): la distancia es en la pista, no en vueltas sumadas
      (S.o || []).forEach((o) => { let dz = o[1] + (o[2] || 0) * el - (S.d || 0); if (L > 0) { dz = ((dz % L) + L) % L; if (dz > L / 2) dz -= L; } const z = dz * mpu; if (z > 0 && (!best || z < best.m)) best = { m: z, v: o[2] || 0, lat: o[3] != null ? o[3] : 0 }; });
      const va = on && !S.fin && best ? volAdelante(best.m) : 0; est.adelante = K.adelanteVol * va; est.adelanteM = best ? best.m : null;
      fija(otro.g.gain, est.adelante, 0.1);
      if (best) {
        otro.tono(motorHz(rpmDe(cl(best.v / vmax, 0, 1), 0.7, false)) * 1.03, 0.08); // un poco más agudo: no se confunde con el propio
        fija(otro.lp.frequency, 900 + 4000 * va, 0.1); // de lejos, más apagado
        est.pan = cl(((best.lat || 0) - (S.lat || 0)) * 1.6, -0.85, 0.85); if (otro.pan) fija(otro.pan.pan, est.pan, 0.08);
      }
      // 3) el chirrido (ronda 8): las ruedas forzándose (gpsFuerzaRuedas), suave y bajo el motor; en recta o curva suave, 0
      const fz = gpsFuerzaRuedas(d); const ch = on && d.go && fz.f > 0.08 ? Math.pow(fz.f, 1.2) : 0; // después de la meta (go falso), nada
      est.chirrido = K.chirrVol * ch; est.fuerza = fz.f; fija(chirr.g.gain, est.chirrido, ch > 0 ? 0.06 : 0.09);
      fija(chirr.b1.frequency, 2000 + 700 * u, 0.1); fija(chirr.sq.frequency, 1100 + 300 * u, 0.1);
      // 4) el golpe de respaldo: sube el contador de muros, o la velocidad cae más de lo que frena el freno
      const tn = Date.now(); const dt = prev.t ? Math.min(0.25, (tn - prev.t) / 1000) : 0;
      if (prev.hit != null && (S.hit || 0) > prev.hit) golpe(cl(0.25 + (S.hl || 0) * 2.2, 0, 1));
      else if (prev.v != null && dt > 0 && on) { const caida = prev.v - v; const puede = (d.freno || 12) * dt * Math.max(0.15, S.br || 0) + 0.4; if (caida - puede > 1) golpe(cl((caida - puede) / 6, 0.15, 1)); }
      prev.v = v; prev.hit = S.hit || 0; prev.t = tn;
    } catch (e) { /* sin sonido */ }
  };

  // «🔁 VOLVER A JUGAR» (gps-ui.js lo llama al tocarlo): el motor al tono de ralentí y sin volumen hasta el próximo cuadro, el
  // de adelante, el chirrido y los golpes en curso cortados al tiro, y el estado de la carrera anterior olvidado (la
  // velocidad anterior, el auto de adelante, el golpe anterior). NO cierra el AudioContext: sigue el mismo, ya desbloqueado
  // con el toque de «Toca aquí», y la carrera nueva suena sin otro toque (la regla de audio del iPhone).
  const ya = (p, v) => { try { const t = ahora(); if (p.cancelScheduledValues) p.cancelScheduledValues(t); p.setValueAtTime(v, t); } catch (e) { /* sigue */ } p.value = v; };
  const reset = () => {
    prev.v = null; prev.hit = null; prev.t = 0; golpeAt = 0; golpeF = 0;
    est.motor = 0; est.adelante = 0; est.adelanteM = null; est.pan = 0; est.chirrido = 0; est.fuerza = 0; vibraAt = 0;
    golpes.forEach((q) => {
      q.ganancias.forEach((g) => ya(g.gain, 0));
      q.fuentes.forEach((f) => { try { f.stop(); } catch (e) { /* ya paró */ } try { f.disconnect(); } catch (e) { /* sigue */ } });
    });
    golpes = [];
    if (!ctx) return;
    try {
      const hz = motorHz(rpmDe(0, 0, false)); est.hz = hz; yo.tono(hz, 0.01); ya(yo.g.gain, 0);
      ya(otro.g.gain, 0); if (otro.pan) ya(otro.pan.pan, 0); ya(otro.lp.frequency, 3000);
      ya(chirr.g.gain, 0);
    } catch (e) { /* sin sonido */ }
  };

  if (window.addEventListener) window.addEventListener('gp-choque', (e) => { const dt = (e && e.detail) || {}; golpe(dt.fuerza != null ? dt.fuerza : dt.dv != null ? Number(dt.dv) / 6 : 0.5); });

  window.GPSonido = {
    iniciar, cuadro, golpe, reset, volAdelante, motorHz, rpmDe, K, gpsFuerzaRuedas, vibrar,
    activo: () => !!ctx && !MUDO,
    estado: () => ({ ctx: !!ctx, motor: est.motor, hz: est.hz, adelante: est.adelante, adelanteM: est.adelanteM, pan: est.pan, chirrido: est.chirrido, fuerza: est.fuerza, golpeF, golpes: golpes.length, prevV: prev.v }),
  };
})();
