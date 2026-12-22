/* Grand Prix: los sonidos (frente D, 22 dic). Todo sintetizado con WebAudio, sin archivos.
   Tres mezclas:
   - Transmisión (tablero de la tele y GC de OBS): motor de cada auto según su velocidad, semáforo de largada (5 pitidos y
     la salida), choques contra el muro y entre autos, turbo, adelantamientos, última vuelta, bandera a cuadros y festejo
     del ganador. Volumen general y encendido desde el panel y /cc (/api/gp-sonido). El tablero suena después de su botón
     «Activar sonido» (o en modo quiosco); el GC de OBS solo con ?sonido=1 en su dirección (así no suena doble).
   - Celular del piloto: su motor y lo suyo (su choque, su turbo, sus adelantamientos, la última vuelta, la bandera y su
     festejo), con un botón para silenciar.
   - Celular del público: solo los toques de sus desafíos, bajito (GPSonido.desafio(tipo), lo llaman los desafíos).
   Para no saturar: un limitador a la salida, a lo más 12 sonidos sueltos a la vez y cada tipo con su pausa mínima.
   Ganchos en carrera-ui.js (marcados «GPSonido»): estado(st, papel) desde las pantallas, manda(st) para que el sonido
   antiguo calle en el Grand Prix, piloto(S, pst, h) desde el volante, mudo() para el aviso del muro. */
(function () {
  'use strict';
  var W = window;
  var qs = '';
  try { qs = location.search || ''; } catch (e) { qs = ''; }
  var URLMUDO = /[?&]mudo\b/.test(qs);
  var URLSONIDO = /[?&]sonido=1\b/.test(qs);
  var MAX_VOCES = 12;

  var ctx = null; var lim = null; var master = null; var buses = {};
  var nodos = 0; var voces = 0; var ult = {}; var log = []; var errores = [];
  var ajuste = { on: true, vol: 80, prueba: 0 }; var ajusteAt = 0; var pruebaVista = null;
  var papel = '';
  var mudoPiloto = false;
  try { mudoPiloto = W.localStorage && W.localStorage.getItem('gps-mudo') === '1'; } catch (e) { mudoPiloto = false; }

  var nowMs = function () { return Date.now(); };
  var anota = function (k) { log.push({ k: k, t: nowMs() }); if (log.length > 60) log.shift(); };

  /* El contexto: el mismo de app.js (sfx) si existe, para que un solo toque lo habilite en toda la página */
  var getCtx = function (crear) {
    if (ctx) return ctx;
    try {
      if (typeof sfx !== 'undefined' && sfx.unlock) { if (!crear && !sfx.ready()) return null; ctx = sfx.unlock(); }
      else if (crear) { var A = W.AudioContext || W.webkitAudioContext; if (A) ctx = new A(); }
    } catch (e) { ctx = null; }
    if (!ctx) return null;
    lim = ctx.createDynamicsCompressor(); nodos++;
    lim.threshold.value = -10; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.2;
    lim.connect(ctx.destination);
    master = ctx.createGain(); nodos++; master.gain.value = 0; master.connect(lim);
    ['motor', 'fx', 'pub'].forEach(function (k) { var g = ctx.createGain(); nodos++; g.gain.value = 1; g.connect(master); buses[k] = g; });
    buses.motor.gain.value = 0.9; buses.pub.gain.value = 0.3;
    return ctx;
  };
  var vivo = function () { return !!ctx && ctx.state === 'running'; };
  var despierta = function () {
    var c = getCtx(true); if (!c) return;
    try { if (c.state !== 'running') { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) { /* sin audio */ }
  };

  /* Volumen de salida según el papel de la página */
  var volSalida = function () {
    if (papel === 'tele' || papel === 'gc') return ajuste.on ? 0.9 * Math.pow(ajuste.vol / 100, 1.6) : 0;
    if (papel === 'piloto') return mudoPiloto ? 0 : 0.85;
    if (papel === 'publico') return 0.6;
    return 0;
  };
  var aplicaVol = function () {
    if (!ctx || !master) return;
    var v = volSalida();
    if (master._v === v) return;
    master._v = v;
    try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(v, ctx.currentTime, 0.08); } catch (e) { master.gain.value = v; }
  };

  /* Un sonido suelto: no más de MAX_VOCES a la vez y cada tipo con su pausa mínima (ms) */
  var puede = function (tipo, pausa, dur) {
    if (!vivo() || volSalida() <= 0) return false;
    var t = nowMs();
    if (ult[tipo] && t - ult[tipo] < pausa) return false;
    if (voces >= MAX_VOCES) return false;
    ult[tipo] = t; voces++; anota(tipo);
    setTimeout(function () { voces = Math.max(0, voces - 1); }, Math.max(100, dur * 1000));
    return true;
  };

  var osc = function (type, f, t, d, v, out, f2) {
    var o = ctx.createOscillator(); var g = ctx.createGain(); nodos += 2;
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    return o;
  };
  var ruidoBuf = null;
  var ruido = function (t, d, v, freq, out, q, tipo, f2) {
    if (!ruidoBuf) { ruidoBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var a = ruidoBuf.getChannelData(0); for (var i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    var s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = tipo || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d * 0.6);
    var g = ctx.createGain(); nodos += 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.03);
    return f;
  };
  var paneo = function (p) {
    if (!ctx.createStereoPanner) return buses.fx;
    var n = ctx.createStereoPanner(); nodos++; n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(buses.fx);
    setTimeout(function () { try { n.disconnect(); } catch (e) { /* ya cortado */ } }, 3000);
    return n;
  };

  /* Los sonidos */
  var S = {
    pitido: function (t) { osc('sine', 880, t, 0.22, 0.32, buses.fx); osc('square', 880, t, 0.12, 0.04, buses.fx); },
    salida: function (t) {
      osc('sine', 1320, t, 0.75, 0.36, buses.fx); osc('square', 1320, t, 0.4, 0.05, buses.fx);
      ruido(t + 0.05, 0.9, 0.12, 300, buses.fx, 1.2, 'bandpass', 3000);
    },
    muro: function (t, pan) {
      var o = paneo(pan || 0);
      ruido(t, 0.4, 0.5, 260, o, 0.8, 'lowpass', 90);
      osc('sine', 95, t, 0.35, 0.5, o, 38);
      osc('square', 340, t, 0.14, 0.1, o, 120);
      ruido(t + 0.02, 0.25, 0.08, 3200, o, 5);
    },
    autos: function (t, pan) {
      var o = paneo(pan || 0);
      ruido(t, 0.22, 0.28, 2100, o, 4);
      osc('square', 520, t, 0.1, 0.09, o, 260); osc('square', 390, t + 0.06, 0.12, 0.08, o, 180);
      osc('sine', 120, t, 0.18, 0.25, o, 60);
    },
    turbo: function (t, pan) {
      var o = paneo(pan || 0);
      ruido(t, 1.0, 0.22, 400, o, 2.2, 'bandpass', 4200);
      osc('sawtooth', 180, t, 0.8, 0.05, o, 880);
    },
    adelanta: function (t, pan) {
      var o = paneo(pan || 0);
      var f = ruido(t, 0.7, 0.2, 500, o, 1.4, 'bandpass', 2200);
      try { f.frequency.exponentialRampToValueAtTime(420, t + 0.7); } catch (e) { /* sigue */ }
    },
    pasado: function (t) {
      var f = ruido(t, 0.6, 0.16, 1900, buses.fx, 1.3, 'bandpass', 380);
      return f;
    },
    ultima: function (t) {
      [0, 0.45].forEach(function (dt) { osc('sine', 1568, t + dt, 1.4, 0.22, buses.fx); osc('sine', 2349, t + dt, 0.9, 0.08, buses.fx); osc('sine', 3951, t + dt, 0.4, 0.03, buses.fx); });
    },
    bandera: function (t) {
      [72, 76, 79, 84].forEach(function (n, i) { var f = 440 * Math.pow(2, (n - 69) / 12); osc('triangle', f, t + i * 0.11, i === 3 ? 0.9 : 0.16, 0.22, buses.fx); osc('square', f, t + i * 0.11, i === 3 ? 0.5 : 0.1, 0.03, buses.fx); });
      ruido(t + 0.3, 1.8, 0.1, 1800, buses.fx, 0.5);
    },
    festejo: function (t) {
      var B = 60 / 132;
      [[67, 0, 0.5], [67, 0.5, 0.25], [67, 0.75, 0.25], [72, 1, 1.2], [76, 2.4, 0.5], [74, 2.9, 0.5], [79, 3.4, 2]].forEach(function (x) {
        var f = 440 * Math.pow(2, (x[0] - 69) / 12);
        osc('triangle', f, t + x[1] * B, x[2] * B, 0.18, buses.fx); osc('triangle', f / 2, t + x[1] * B, x[2] * B, 0.1, buses.fx);
      });
      for (var i = 0; i < 26; i++) ruido(t + 1.2 + Math.random() * 3.4, 0.05, 0.05 + Math.random() * 0.05, 2400, buses.fx, 0.6);
    },
    campana: function (t) { osc('sine', 1319, t, 0.5, 0.3, buses.fx); osc('sine', 1760, t + 0.12, 0.8, 0.3, buses.fx); },
    /* desafíos del público, bajito */
    dAviso: function (t) { osc('sine', 660, t, 0.12, 0.25, buses.pub); osc('sine', 990, t + 0.14, 0.16, 0.25, buses.pub); },
    dToque: function (t) { osc('sine', 1200, t, 0.05, 0.25, buses.pub); },
    dBien: function (t) { osc('triangle', 784, t, 0.14, 0.3, buses.pub); osc('triangle', 1175, t + 0.12, 0.3, 0.3, buses.pub); },
    dMal: function (t) { osc('sawtooth', 180, t, 0.25, 0.08, buses.pub, 120); },
    dFin: function (t) { osc('sine', 1047, t, 0.4, 0.25, buses.pub); osc('sine', 1568, t + 0.1, 0.5, 0.18, buses.pub); }
  };
  var PAUSA = { pitido: 300, salida: 2000, muro: 250, autos: 350, turbo: 600, adelanta: 700, pasado: 700, ultima: 5000, bandera: 5000, festejo: 6000, campana: 500, dAviso: 300, dToque: 60, dBien: 300, dMal: 300, dFin: 500 };
  var DUR = { pitido: 0.25, salida: 1, muro: 0.4, autos: 0.25, turbo: 1, adelanta: 0.7, pasado: 0.6, ultima: 1.9, bandera: 2.2, festejo: 6, campana: 0.9, dAviso: 0.3, dToque: 0.06, dBien: 0.45, dMal: 0.3, dFin: 0.6 };
  /* toca(tipo, enSeg, pan): enSeg = dentro de cuántos segundos (para el semáforo, que se agenda antes) */
  var toca = function (tipo, enSeg, pan) {
    if (!S[tipo]) return false;
    if (!puede(tipo, PAUSA[tipo] || 200, (DUR[tipo] || 0.5) + (enSeg || 0))) return false;
    try { S[tipo](ctx.currentTime + 0.01 + Math.max(0, enSeg || 0), pan || 0); } catch (e) { errores.push(String(e && e.message)); return false; }
    return true;
  };

  /* Motores: uno por auto, que siguen sonando y solo cambian de tono y volumen */
  var curva = null;
  var motores = {};
  var motor = function (k) {
    if (motores[k]) return motores[k];
    if (!curva) { curva = new Float32Array(512); for (var i = 0; i < 512; i++) { var x = (i / 511) * 2 - 1; curva[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); } }
    var o1 = ctx.createOscillator(); var o2 = ctx.createOscillator(); var g2 = ctx.createGain(); var ws = ctx.createWaveShaper();
    var lfo = ctx.createOscillator(); var lg = ctx.createGain(); var am = ctx.createGain(); var f = ctx.createBiquadFilter(); var g = ctx.createGain();
    nodos += 9;
    o1.type = 'sawtooth'; o2.type = 'square'; g2.gain.value = 0.5; ws.curve = curva; lfo.type = 'sine'; lg.gain.value = 0.3; am.gain.value = 0.7;
    f.type = 'lowpass'; f.Q.value = 0.9; f.frequency.value = 400; g.gain.value = 0;
    o1.connect(ws); o2.connect(g2); g2.connect(ws); ws.connect(am); lfo.connect(lg); lg.connect(am.gain); am.connect(f); f.connect(g); g.connect(buses.motor);
    o1.start(); o2.start(); lfo.start();
    motores[k] = { o1: o1, o2: o2, lfo: lfo, f: f, g: g, base: 36 + (isNaN(Number(k)) ? 2 : Number(k) % 5) * 4.5, lv: -1, lf: -1 };
    return motores[k];
  };
  /* s: velocidad de 0 a ~1,1; vol: volumen; turbo: más agudo */
  var mueve = function (k, s, vol, turbo) {
    var m = motor(k); var t = ctx.currentTime;
    var f0 = (m.base + 95 * Math.max(0, s)) * (turbo ? 1.12 : 1);
    if (m.lf < 0 || Math.abs(f0 - m.lf) > m.lf * 0.01) {
      m.lf = f0;
      m.o1.frequency.setTargetAtTime(f0, t, 0.08); m.o2.frequency.setTargetAtTime(f0 / 2, t, 0.08); m.lfo.frequency.setTargetAtTime(f0 / 4, t, 0.08);
      m.f.frequency.setTargetAtTime(320 + 1700 * Math.max(0, s) + (turbo ? 600 : 0), t, 0.1);
    }
    var v = s > 0.03 ? vol * (0.45 + 0.55 * Math.min(1, s)) : vol * 0.25 * (s > 0 ? 1 : 0);
    if (Math.abs(v - m.lv) > 0.002) { m.lv = v; m.g.gain.setTargetAtTime(v, t, 0.15); }
  };
  var callaMotores = function () { for (var k in motores) { if (motores[k].lv !== 0) { motores[k].lv = 0; motores[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } } };

  /* El ajuste del panel (/api/gp-sonido): al cargar, con cada aviso de la Sala y cada 5 s */
  var leeAjuste = function () {
    if (nowMs() - ajusteAt < 800) return; ajusteAt = nowMs();
    try {
      fetch('/api/gp-sonido').then(function (r) { return r.json(); }).then(function (j) {
        if (!j || typeof j.vol !== 'number') return;
        ajuste = j; aplicaVol();
        if (pruebaVista === null) pruebaVista = j.prueba;
        else if (j.prueba && j.prueba !== pruebaVista) { pruebaVista = j.prueba; toca('campana'); }
      }).catch(function () {});
    } catch (e) { /* sin red */ }
  };
  var ajusteOn = false;
  var sigueAjuste = function () {
    if (ajusteOn) return; ajusteOn = true;
    leeAjuste(); setInterval(leeAjuste, 5000);
    if (W.onAviso) W.onAviso(leeAjuste);
  };

  /* Un toque en la página habilita el audio (regla de los navegadores) */
  var toques = function () {
    var f = function () { if (!(papel === 'gc' && !URLSONIDO)) despierta(); };
    ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, f, true); });
  };
  toques();

  /* ---------- Transmisión: el tablero de la tele y el GC de OBS ---------- */
  var T = { st: null, at: 0, skew: 0, prev: {}, orden: '', ordAt: 0, semKey: '', lapKey: '', flagKey: '', winKey: null, turbo: {}, roce: 0, crashAt: {} };
  var esGP = function (st) { return !!(st && st.cfg && st.cfg.modo === 'gp'); };
  var snowT = function () { return nowMs() + T.skew; };
  var vmaxOf = function (st) { return (st && st.cfg && st.cfg.gpVmax) || 16; };

  var semaforo = function (start, key) {
    if (!start || T.semKey === key) return;
    var left = (start - snowT()) / 1000;
    if (left < 0.4 || left > 12) return;
    T.semKey = key;
    var gap = Math.min(0.9, (left - 0.25) / 5);
    for (var i = 0; i < 5; i++) { var en = left - (5 - i) * gap; if (en >= 0) { ult.pitido = 0; toca('pitido', en); } }
    toca('salida', left);
  };

  var transmite = function () {
    var st = T.st;
    if (!st || !ctx || !vivo()) return;
    aplicaVol();
    if (nowMs() - T.at > 2500 || !esGP(st)) { callaMotores(); return; }
    var run = st.run; var M = st.meta || 400; var V = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 3));
    var now = snowT();
    var corre = st.phase === 'race' && run && !run.fin && now >= run.start;
    var vivos = (st.horses || []).filter(function (h) { return !h.out; });
    var rk = vivos.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); });
    var VOL = [0.07, 0.05, 0.04, 0.03, 0.025];
    for (var i = 0; i < vivos.length; i++) {
      var h = vivos[i]; var s = corre && !h.fin ? Math.max(0, h.v || 0) / vmaxOf(st) : 0;
      mueve(h.horse, s, VOL[rk.indexOf(h)] || 0.02, !!(h.batOn || h.turbo || h.starOn));
    }
    for (var k in motores) { if (!vivos.some(function (x) { return String(x.horse) === k; })) mueve(k, 0, 0, false); }
  };

  /* Cada lectura nueva (4 por segundo en carrera): los sucesos */
  var sucesos = function (st, old) {
    var run = st.run; var M = st.meta || 400; var V = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 3));
    var now = snowT();
    /* semáforo: la largada de la carrera y la de la clasificación */
    if (st.phase === 'race' && run && run.start) semaforo(run.start, 'r' + st.gen + ':' + st.race + ':' + run.start);
    if (st.phase === 'bets' && st.clas && st.clas.start && !st.clas.done) semaforo(st.clas.start, 'c' + st.gen + ':' + st.clas.start);
    var corre = st.phase === 'race' && run && now >= run.start + 300;
    var vivos = (st.horses || []).filter(function (h) { return !h.out; });
    var n = vivos.length || 1;
    var panOf = function (h) { return n > 1 ? (vivos.indexOf(h) / (n - 1)) * 1.2 - 0.6 : 0; };
    if (corre && !run.fin) {
      var lead = 0;
      vivos.forEach(function (h) {
        lead = Math.max(lead, h.d || 0);
        var p = T.prev[h.horse];
        /* turbo: la batería del público se enciende (o el turbo del piloto) */
        var on = !!(h.batOn || h.starOn || (h.tur && h.tur.on));
        if (on && p && !p.on) toca('turbo', 0, panOf(h));
        /* choque contra el muro: pierde de golpe un cuarto de la velocidad o más, pegado al borde */
        if (p && p.v > 3 && (h.v || 0) < p.v * 0.75 && st.now - p.t < 700 && Math.abs(h.lat || 0) >= 0.88 && nowMs() - (T.crashAt[h.horse] || 0) > 600) {
          var cerca = vivos.some(function (o) { return o !== h && Math.abs((o.d || 0) - (h.d || 0)) < 1.2 && Math.abs((o.lat || 0) - (h.lat || 0)) < 0.5; });
          T.crashAt[h.horse] = nowMs(); toca(cerca ? 'autos' : 'muro', 0, panOf(h));
        }
        T.prev[h.horse] = { v: h.v || 0, t: st.now || nowMs(), on: on };
      });
      /* roce entre autos que avisa el servidor */
      (run.roces || []).forEach(function (rc) { if (rc.at > T.roce) { if (T.roce) toca('autos', 0, 0); T.roce = rc.at; } });
      /* adelantamiento: cambia el orden (no en los primeros 2 s, cuando salen todos juntos) */
      var ord = vivos.filter(function (h) { return !h.fin; }).slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); }).map(function (h) { return h.horse; }).join();
      if (T.orden && ord !== T.orden && now > run.start + 2000 && ord.split(',').length === T.orden.split(',').length) {
        var a = ord.split(','); var b = T.orden.split(','); var sube = null;
        for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) > i) { sube = a[i]; break; }
        var hs = vivos.filter(function (x) { return String(x.horse) === sube; })[0];
        toca('adelanta', 0, hs ? panOf(hs) : 0);
      }
      T.orden = ord;
      /* última vuelta del líder */
      if (V > 1 && lead >= (M * (V - 1)) / V && lead < M) { var lk = st.gen + ':' + st.race; if (T.lapKey !== lk) { T.lapKey = lk; toca('ultima'); } }
    } else if (st.phase !== 'race') { T.orden = ''; T.prev = {}; }
    /* bandera a cuadros: el primero cruza la meta */
    if (st.phase === 'race' && run) {
      var llego = run.fin || vivos.some(function (h) { return h.fin || (h.d || 0) >= M; });
      var fk = st.gen + ':' + st.race;
      if (llego && T.flagKey !== fk) { T.flagKey = fk; toca('bandera'); }
    }
    /* festejo del ganador: el resultado de cada carrera y el campeón */
    var wk = st.phase === 'result' && st.last ? 'r' + st.gen + ':' + st.last.race : st.phase === 'done' && st.champion ? 'c' + st.gen : '';
    if (T.winKey === null) T.winKey = wk;
    else if (wk && wk !== T.winKey) { T.winKey = wk; toca('festejo', 0.6); }
    else if (!wk) T.winKey = '';
  };

  var loopT = 0;
  var estado = function (st, p) {
    if (!st) return;
    var pp = p === 'gc' ? 'gc' : 'tele';
    if (pp === 'tele' && (URLMUDO || (W.innerHeight > W.innerWidth))) return;
    if (pp === 'gc' && !URLSONIDO) return;
    papel = pp;
    if (st.now) T.skew = st.now - nowMs();
    sigueAjuste();
    if (pp === 'gc' && !ctx) despierta();
    if (!ctx) getCtx(false);
    var old = T.st; T.st = st; T.at = nowMs();
    if (!loopT) loopT = setInterval(transmite, 100);
    if (!vivo() || !esGP(st)) return;
    try { sucesos(st, old); } catch (e) { errores.push(String(e && e.message)); }
  };

  /* ---------- Celular del piloto ---------- */
  var P = { at: 0, wall: 0, bat: 0, place: 0, lapKey: '', flagKey: '', winKey: null, semKey: '', roce: 0, btn: null, loop: 0 };
  var botonMudo = function () {
    if (P.btn && P.btn.isConnected) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gps-mudo';
    b.setAttribute('aria-label', 'Silenciar el sonido');
    b.addEventListener('click', function (e) {
      e.stopPropagation(); mudoPiloto = !mudoPiloto;
      try { W.localStorage.setItem('gps-mudo', mudoPiloto ? '1' : '0'); } catch (err) { /* sin almacenamiento */ }
      pinta(); despierta(); aplicaVol();
    });
    var pinta = function () { b.textContent = mudoPiloto ? '🔇' : '🔊'; b.classList.toggle('off', mudoPiloto); };
    pinta(); document.body.appendChild(b); P.btn = b;
  };
  var piloto = function (Sx, pst, h) {
    if (!Sx) return;
    papel = 'piloto'; P.at = nowMs();
    botonMudo();
    if (!ctx) getCtx(false);
    if (!P.loop) {
      P.loop = setInterval(function () {
        if (nowMs() - P.at > 2500) { if (P.btn && P.btn.parentNode) P.btn.parentNode.removeChild(P.btn); P.btn = null; if (ctx) callaMotores(); }
      }, 1000);
    }
    if (!vivo()) return;
    aplicaVol();
    try {
      var c = (pst && pst.cfg) || {}; var run = pst && pst.run; var M = (pst && pst.meta) || 750; var V = Math.max(1, Math.round(c.vueltas || 3));
      var vmax = c.gpVmax || 16;
      if (pst && pst.now) T.skew = pst.now - nowMs();
      var now = snowT();
      var corre = !!(run && !run.fin && now >= run.start);
      mueve('yo', corre ? Math.max(0, (Sx.v || 0) * (Sx.k || 1)) / vmax : 0, 0.11, !!Sx.batOn);
      if (run && run.start) { var key = 'p' + (pst.gen || 0) + ':' + (pst.race || 0) + ':' + run.start; if (P.semKey !== key) { var left = (run.start - now) / 1000; if (left > 0.4 && left < 12) { P.semKey = key; var gap = Math.min(0.9, (left - 0.25) / 5); for (var i = 0; i < 5; i++) { var en = left - (5 - i) * gap; if (en >= 0) { ult.pitido = 0; toca('pitido', en); } } toca('salida', left); } } }
      if (Sx.wall !== P.wall) { if (P.visto && Sx.wall) toca('muro'); P.wall = Sx.wall; }
      P.visto = true;
      var on = Sx.batOn ? 1 : 0; if (on && !P.bat) toca('turbo'); P.bat = on;
      if (run && run.roces) run.roces.forEach(function (rc) { if (rc.at > P.roce) { if (P.roce && (rc.a === h || rc.b === h)) toca('autos'); P.roce = rc.at; } });
      if (corre && Sx.o && Sx.o.length) {
        var place = 1; Sx.o.forEach(function (o) { if (o[1] > Sx.d) place++; });
        if (P.place && place < P.place && now > run.start + 2000) toca('adelanta');
        else if (P.place && place > P.place && now > run.start + 2000) toca('pasado');
        P.place = place;
      }
      var gk = (pst && pst.gen) + ':' + (pst && pst.race);
      if (corre && V > 1 && Sx.d >= (M * (V - 1)) / V && Sx.d < M && P.lapKey !== gk) { P.lapKey = gk; toca('ultima'); }
      if (run && (run.fin || Sx.d >= M) && P.flagKey !== gk) { P.flagKey = gk; toca('bandera'); }
      var l = pst && pst.last; var wk = pst && pst.phase === 'result' && l && l.order && l.order[0] ? 'r' + pst.gen + ':' + l.race + ':' + l.order[0].horse : '';
      if (P.winKey === null) P.winKey = wk;
      else if (wk && wk !== P.winKey) { P.winKey = wk; if (l.order[0].horse === h) toca('festejo', 0.4); }
    } catch (e) { errores.push(String(e && e.message)); }
  };

  /* ---------- Celular del público: los toques de sus desafíos ---------- */
  var DES = { aviso: 'dAviso', toque: 'dToque', bien: 'dBien', mal: 'dMal', fin: 'dFin' };
  var desafio = function (tipo) {
    if (papel !== 'piloto' && papel !== 'tele' && papel !== 'gc') papel = 'publico';
    despierta(); aplicaVol();
    return toca(DES[tipo] || 'dToque');
  };

  /* ---------- Panel del animador ---------- */
  var panel = function (host) {
    if (!host) return;
    var cur = null; var busy = false;
    var draw = function () {
      if (!cur) { host.innerHTML = ''; return; }
      if (busy) return;
      var html = '<h2>🔊 Sonido de la transmisión</h2><p class="gps-fila">' +
        '<button type="button" data-gps="on" class="' + (cur.on ? 'gps-on' : 'gps-off') + '">' + (cur.on ? '🔊 Encendido' : '🔇 Apagado') + '</button>' +
        '<label class="gps-vol">Volumen general <input type="range" min="0" max="100" step="5" value="' + cur.vol + '" data-gpsvol> <b data-gpsv>' + cur.vol + ' %</b></label>' +
        '<button type="button" data-gps="prueba">🔔 Probar</button></p>' +
        '<p class="gps-nota">Tele: toca «Activar sonido» en la pantalla. GC de OBS: agrega <b>?sonido=1</b> a su dirección.</p>';
      if (host.dataset.h !== html) { host.dataset.h = html; host.innerHTML = html; }
    };
    var load = function () { api('GET', '/api/gp-sonido').then(function (j) { cur = j; draw(); }).catch(function () {}); };
    var send = function (body) { busy = true; api('POST', '/api/gp-sonido', body).then(function (j) { busy = false; cur = j; draw(); }).catch(function () { busy = false; }); };
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-gps]'); if (!b || !cur) return;
      if (b.getAttribute('data-gps') === 'on') send({ on: !cur.on }); else send({ prueba: true });
    });
    host.addEventListener('input', function (e) { if (e.target.hasAttribute('data-gpsvol')) { var v = host.querySelector('[data-gpsv]'); if (v) v.textContent = e.target.value + ' %'; } });
    host.addEventListener('change', function (e) { if (e.target.hasAttribute('data-gpsvol')) send({ vol: Number(e.target.value) }); });
    load();
    var t = setInterval(function () { if (!host.isConnected) { clearInterval(t); return; } load(); }, 4000);
  };

  W.GPSonido = {
    estado: estado,
    /* en el Grand Prix el sonido antiguo (crSound, la cuenta 3-2-1) calla: suena este */
    manda: function (st) { return esGP(st) && (papel === 'tele' || papel === 'gc'); },
    piloto: piloto,
    mudo: function () { return papel === 'piloto' && mudoPiloto; },
    desafio: desafio,
    panel: panel,
    toca: function (tipo) { return toca(tipo); },
    /* para las pruebas: cuánto suena de verdad a la salida (RMS de 0 a 1) */
    nivel: function () {
      if (!ctx || !lim || !ctx.createAnalyser) return 0;
      if (!lim._an) { lim._an = ctx.createAnalyser(); lim._an.fftSize = 2048; lim.connect(lim._an); }
      var a = new Float32Array(lim._an.fftSize); lim._an.getFloatTimeDomainData(a);
      var q = 0; for (var i = 0; i < a.length; i++) q += a[i] * a[i];
      return Math.sqrt(q / a.length);
    },
    /* para las pruebas: el estado del audio */
    info: function () {
      return { ctx: ctx ? ctx.state : 'sin', papel: papel, nodos: nodos, voces: voces, master: master ? master.gain.value : 0, salida: volSalida(), motores: Object.keys(motores).length,
        motorVol: Object.keys(motores).map(function (k) { return motores[k].g.gain.value; }), ajuste: ajuste, log: log.slice(), errores: errores.slice() };
    }
  };
})();
