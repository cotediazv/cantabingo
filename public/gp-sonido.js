/* Grand Prix: los sonidos (frente D, 22 dic; segunda ronda con lo que midió el consejo). Todo sintetizado con WebAudio, sin archivos.
   Tres mezclas:
   - Transmisión (tablero de la tele y GC de OBS): motores (suenan solo los 3 que van adelante, con cambio de marcha), semáforo
     (un pitido cuando aparece el 3, cuando cambia a 2 y a 1, y la salida en ¡YA!, a la misma hora que la cuenta de la
     pantalla), choque contra el muro (cuando sube el contador de choques del servidor) y entre autos (los roces del servidor),
     turbo, adelantamiento (cuando un auto entra al podio) y cambio de líder (más fuerte), última vuelta, bandera a cuadros
     con público y festejo con aplausos. Cada suceso baja los motores 6 dB por 0,4 s, y al cruzar el primero la meta los
     motores bajan: el final suena más fuerte que la carrera. Volumen general y encendido desde el panel y /cc
     (/api/gp-sonido). El tablero suena después de su botón «Activar sonido» (o en modo quiosco); el GC de OBS solo con
     ?sonido=1 en su dirección (así no suena doble).
     Lo que Cote ya aprobó del sonido anterior (crSound en carrera-ui.js) sigue sonando en el Grand Prix: el redoble, el
     rugido y el latido de la final, la frenada al llegar, el chirrido de las curvas y el sonido al avanzar de etapa.
   - Celular del piloto: su motor y lo suyo, con un botón para silenciar.
   - Celular del público: los toques de sus desafíos, bajito (GPSonido.desafio(tipo)); depende de que los desafíos del
     frente B lo llamen.
   Para no saturar: un limitador a la salida, a lo más 12 sonidos sueltos a la vez y cada tipo con su pausa mínima.
   Ganchos en carrera-ui.js (marcados «GPSonido»). */
(function () {
  'use strict';
  var W = window;
  var qs = '';
  try { qs = location.search || ''; } catch (e) { qs = ''; }
  var URLMUDO = /[?&]mudo\b/.test(qs);
  var URLSONIDO = /[?&]sonido=1\b/.test(qs);
  var MAX_VOCES = 12;
  var MOTOR_BASE = 0.9;
  var MOTOR_FIN = 0.3;

  var ctx = null; var lim = null; var master = null; var buses = {};
  var nodos = 0; var voces = 0; var ult = {}; var log = []; var errores = [];
  var ajuste = { on: true, vol: 80, prueba: 0 }; var ajusteAt = 0; var pruebaVista = null;
  var papel = '';
  var motorBase = MOTOR_BASE;
  var mudoPiloto = false;
  try { mudoPiloto = W.localStorage && W.localStorage.getItem('gps-mudo') === '1'; } catch (e) { mudoPiloto = false; }

  var nowMs = function () { return Date.now(); };
  var anota = function (k, en) { log.push({ k: k, t: nowMs() + Math.round((en || 0) * 1000) }); if (log.length > 80) log.shift(); };

  /* El contexto: el mismo de app.js (sfx) si existe, para que un solo toque lo habilite en toda la página */
  var getCtx = function (crear) {
    if (ctx) return ctx;
    try {
      if (typeof sfx !== 'undefined' && sfx.unlock) { if (!crear && !sfx.ready()) return null; ctx = sfx.unlock(); }
      else if (crear) { var A = W.AudioContext || W.webkitAudioContext; if (A) ctx = new A(); }
    } catch (e) { ctx = null; }
    if (!ctx) return null;
    lim = ctx.createDynamicsCompressor(); nodos++;
    lim.threshold.value = -6; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.2;
    /* techo a −3 dBFS: el limitador deja pasar picos cortos (y el sonido aprobado de la final es fuerte); una curva suave
       que nunca pasa de 0,7 */
    var techo = ctx.createWaveShaper(); nodos++;
    var cv = new Float32Array(2048); for (var i = 0; i < 2048; i++) { var x = (i / 2047) * 2 - 1; cv[i] = Math.abs(x) < 0.5 ? x : (x > 0 ? 1 : -1) * (0.5 + 0.2 * Math.tanh((Math.abs(x) - 0.5) / 0.2)); }
    techo.curve = cv; lim.connect(techo); techo.connect(ctx.destination);
    master = ctx.createGain(); nodos++; master.gain.value = 0; master.connect(lim);
    ['motor', 'fx', 'pub'].forEach(function (k) { var g = ctx.createGain(); nodos++; g.gain.value = 1; g.connect(master); buses[k] = g; });
    buses.motor.gain.value = motorBase; buses.pub.gain.value = 0.3;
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

  /* Los motores bajan 6 dB por 0,4 s en cada suceso (que se oiga encima); al final de la carrera quedan más bajos */
  var duck = function (t) {
    var g = buses.motor.gain; var b = motorBase;
    try { g.cancelScheduledValues(t); g.setValueAtTime(b, t); g.linearRampToValueAtTime(b * 0.5, t + 0.03); g.setValueAtTime(b * 0.5, t + 0.4); g.linearRampToValueAtTime(b, t + 0.55); } catch (e) { /* sigue */ }
  };
  var motoresA = function (b) {
    if (!ctx || b === motorBase) return;
    motorBase = b; var g = buses.motor.gain; var t = ctx.currentTime;
    try { g.cancelScheduledValues(t); g.setTargetAtTime(b, t, 0.4); } catch (e) { g.value = b; }
  };

  /* Un sonido suelto: no más de MAX_VOCES a la vez y cada tipo con su pausa mínima (ms) */
  var puede = function (tipo, pausa, dur, en) {
    if (!vivo() || volSalida() <= 0) return false;
    var t = nowMs();
    if (ult[tipo] && t - ult[tipo] < pausa) return false;
    if (voces >= MAX_VOCES) return false;
    ult[tipo] = t; voces++; anota(tipo, en);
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
  var fuente = function () {
    if (!ruidoBuf) { ruidoBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var a = ruidoBuf.getChannelData(0); for (var i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    var s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; return s;
  };
  var ruido = function (t, d, v, freq, out, q, tipo, f2) {
    var s = fuente();
    var f = ctx.createBiquadFilter(); f.type = tipo || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d * 0.6);
    var g = ctx.createGain(); nodos += 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.03);
    return f;
  };
  /* El público: ruido cerca de 900 Hz que late con gritos (no estática) */
  var publico = function (t, d, v, out) {
    var s = fuente(); var f = ctx.createBiquadFilter(); var f2 = ctx.createBiquadFilter(); var g = ctx.createGain(); nodos += 4;
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; f2.type = 'lowpass'; f2.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.15);
    for (var x = 0.15; x < d - 0.3; x += 0.13 + Math.random() * 0.12) g.gain.linearRampToValueAtTime(v * (0.45 + Math.random() * 0.55), t + x);
    g.gain.linearRampToValueAtTime(v * 0.5, t + d - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(f2); f2.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.05);
  };
  /* Aplausos: una sola grabación armada de antemano (como el sonido aprobado: no 70 sonidos sueltos por segundo) */
  var clapBufs = {};
  var clapBuf = function (dur) {
    var k = Math.round(dur * 10); if (clapBufs[k]) return clapBufs[k];
    var sr = ctx.sampleRate; var len = Math.ceil(dur * sr); var buf = ctx.createBuffer(1, len, sr); var a = buf.getChannelData(0);
    var n = Math.round(dur * 70);
    for (var i = 0; i < n; i++) {
      var t = Math.random() * dur; var fade = Math.max(0.1, 1 - Math.max(0, t / dur - 0.6) / 0.4); var v = (0.05 + Math.random() * 0.07) * fade * 2.2;
      var s0 = Math.floor(t * sr); var d = Math.floor((0.035 + Math.random() * 0.03) * sr); var lp = 0;
      for (var j = 0; j < d && s0 + j < len; j++) { lp += ((Math.random() * 2 - 1) - lp) * 0.55; a[s0 + j] += lp * v * Math.exp(-5 * (j / d)); }
    }
    clapBufs[k] = buf; return buf;
  };
  var aplausos = function (t, dur, v) {
    var s = ctx.createBufferSource(); s.buffer = clapBuf(dur);
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.5;
    var g = ctx.createGain(); g.gain.value = v; nodos += 3;
    s.connect(f); f.connect(g); g.connect(buses.fx); s.start(t); s.stop(t + dur + 0.05);
  };
  var fanfarria = function (t, v, ult0) {
    var B = 60 / 132;
    [[67, 0, 0.5], [67, 0.5, 0.25], [67, 0.75, 0.25], [72, 1, 1.2], [76, 2.4, 0.5], [74, 2.9, 0.5], [79, 3.4, ult0 || 2]].forEach(function (x) {
      var f = 440 * Math.pow(2, (x[0] - 69) / 12);
      osc('triangle', f, t + x[1] * B, x[2] * B, 0.36 * v, buses.fx); osc('triangle', f / 2, t + x[1] * B, x[2] * B, 0.2 * v, buses.fx);
    });
  };

  /* Los sonidos (todo al centro: la tele no sabe dónde va cada auto en la pantalla) */
  var S = {
    pitido: function (t) { osc('sine', 880, t, 0.22, 0.32, buses.fx); osc('square', 880, t, 0.12, 0.04, buses.fx); },
    salida: function (t) {
      osc('sine', 1320, t, 0.75, 0.36, buses.fx); osc('square', 1320, t, 0.4, 0.05, buses.fx);
      ruido(t + 0.05, 0.9, 0.12, 300, buses.fx, 1.2, 'bandpass', 3000);
    },
    muro: function (t) {
      ruido(t, 0.4, 0.5, 260, buses.fx, 0.8, 'lowpass', 90);
      osc('sine', 95, t, 0.35, 0.5, buses.fx, 38);
      osc('square', 340, t, 0.16, 0.25, buses.fx, 120);
      /* el «clanc» metálico, que se oye en los parlantes de una tele */
      osc('square', 640, t, 0.22, 0.3, buses.fx, 600); osc('triangle', 890, t + 0.005, 0.35, 0.4, buses.fx, 860);
      ruido(t + 0.02, 0.25, 0.12, 3200, buses.fx, 5);
    },
    autos: function (t) {
      ruido(t, 0.22, 0.6, 2100, buses.fx, 4);
      osc('square', 520, t, 0.12, 0.3, buses.fx, 260); osc('square', 390, t + 0.06, 0.14, 0.28, buses.fx, 180);
      osc('triangle', 760, t, 0.25, 0.2, buses.fx, 700);
      osc('sine', 120, t, 0.18, 0.3, buses.fx, 60);
    },
    turbo: function (t) {
      ruido(t, 1.0, 1.6, 400, buses.fx, 2.2, 'bandpass', 4200);
      osc('sawtooth', 180, t, 0.8, 0.45, buses.fx, 880);
    },
    adelanta: function (t) {
      var f = ruido(t, 0.7, 1.6, 500, buses.fx, 1.4, 'bandpass', 2200);
      try { f.frequency.exponentialRampToValueAtTime(420, t + 0.7); } catch (e) { /* sigue */ }
      /* el tono que cae (pasada de un auto) */
      osc('sawtooth', 320, t, 0.5, 0.28, buses.fx, 160);
    },
    lider: function (t) {
      var f = ruido(t, 0.7, 1.8, 500, buses.fx, 1.4, 'bandpass', 2400);
      try { f.frequency.exponentialRampToValueAtTime(420, t + 0.7); } catch (e) { /* sigue */ }
      osc('sawtooth', 340, t, 0.45, 0.3, buses.fx, 170);
      osc('triangle', 784, t + 0.35, 0.18, 0.45, buses.fx); osc('triangle', 1047, t + 0.5, 0.5, 0.5, buses.fx); osc('square', 1047, t + 0.5, 0.3, 0.06, buses.fx);
    },
    pasado: function (t) {
      ruido(t, 0.6, 1.2, 1900, buses.fx, 1.3, 'bandpass', 380);
      osc('sawtooth', 300, t, 0.5, 0.4, buses.fx, 110);
    },
    ultima: function (t) {
      [0, 0.45].forEach(function (dt) { osc('sine', 1568, t + dt, 1.4, 0.22, buses.fx); osc('sine', 2349, t + dt, 0.9, 0.08, buses.fx); osc('sine', 3951, t + dt, 0.4, 0.03, buses.fx); });
    },
    bandera: function (t) {
      [72, 76, 79, 84].forEach(function (n, i) { var f = 440 * Math.pow(2, (n - 69) / 12); osc('triangle', f, t + i * 0.11, i === 3 ? 0.9 : 0.16, 0.44, buses.fx); osc('square', f, t + i * 0.11, i === 3 ? 0.5 : 0.1, 0.06, buses.fx); });
      publico(t + 0.25, 2.2, 0.9, buses.fx);
    },
    festejo: function (t) {
      fanfarria(t, 1);
      aplausos(t + 1.2, 5, 2);
      publico(t + 1.0, 4.5, 0.5, buses.fx);
    },
    campeon: function (t) {
      fanfarria(t + 0.1, 1, 4);
      aplausos(t + 1.5, 8.5, 2);
      publico(t + 1.2, 7, 0.55, buses.fx);
      for (var i = 0; i < 3; i++) { var f = ruido(t + 2.2 + i * 1.3, 0.8, 0.5, 900, buses.fx, 0.5, 'lowpass'); f.frequency.exponentialRampToValueAtTime(200, t + 3 + i * 1.3); }
    },
    campana: function (t) { osc('sine', 1319, t, 0.5, 0.3, buses.fx); osc('sine', 1760, t + 0.12, 0.8, 0.3, buses.fx); },
    /* desafíos del público, bajito */
    dAviso: function (t) { osc('sine', 660, t, 0.12, 0.25, buses.pub); osc('sine', 990, t + 0.14, 0.16, 0.25, buses.pub); },
    dToque: function (t) { osc('sine', 1200, t, 0.05, 0.25, buses.pub); },
    dBien: function (t) { osc('triangle', 784, t, 0.14, 0.3, buses.pub); osc('triangle', 1175, t + 0.12, 0.3, 0.3, buses.pub); },
    dMal: function (t) { osc('sawtooth', 180, t, 0.25, 0.08, buses.pub, 120); },
    dFin: function (t) { osc('sine', 1047, t, 0.4, 0.25, buses.pub); osc('sine', 1568, t + 0.1, 0.5, 0.18, buses.pub); }
  };
  var PAUSA = { pitido: 300, salida: 2000, muro: 250, autos: 350, turbo: 600, adelanta: 700, lider: 900, pasado: 700, ultima: 5000, bandera: 5000, festejo: 6000, campeon: 6000, campana: 500, dAviso: 300, dToque: 60, dBien: 300, dMal: 300, dFin: 500 };
  var DUR = { pitido: 0.25, salida: 1, muro: 0.4, autos: 0.25, turbo: 1, adelanta: 0.7, lider: 1, pasado: 0.6, ultima: 1.9, bandera: 2.5, festejo: 6.2, campeon: 10, campana: 0.9, dAviso: 0.3, dToque: 0.06, dBien: 0.45, dMal: 0.3, dFin: 0.6 };
  var DUCK = { muro: 1, autos: 1, turbo: 1, adelanta: 1, lider: 1, pasado: 1, ultima: 1, bandera: 1, festejo: 1, campeon: 1 };
  /* toca(tipo, enSeg): enSeg = dentro de cuántos segundos */
  var toca = function (tipo, enSeg) {
    if (!S[tipo]) return false;
    if (!puede(tipo, PAUSA[tipo] || 200, (DUR[tipo] || 0.5) + (enSeg || 0), enSeg)) return false;
    var t = ctx.currentTime + 0.01 + Math.max(0, enSeg || 0);
    try { if (DUCK[tipo]) duck(t); S[tipo](t); } catch (e) { errores.push(String(e && e.message)); return false; }
    return true;
  };

  /* Motores: uno por auto, que siguen sonando y solo cambian de tono y volumen; suben de revoluciones y cambian de marcha
     cada 2,5 s más o menos (como el sonido aprobado) */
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
    motores[k] = { o1: o1, o2: o2, lfo: lfo, f: f, g: g, base: 36 + (isNaN(Number(k)) ? 2 : Number(k) % 5) * 4.5, lv: -1, lf: -1, rpm: 0, at: 0 };
    return motores[k];
  };
  /* s: velocidad de 0 a ~1,1; vol: volumen; turbo: más agudo */
  var mueve = function (k, s, vol, turbo) {
    var m = motor(k); var t = ctx.currentTime;
    var dt = m.at ? Math.min(0.3, Math.max(0, t - m.at)) : 0; m.at = t;
    var cambio = false;
    if (s > 0.05) { m.rpm += dt / (2.2 + (m.base % 3) * 0.2); if (m.rpm > 1) { m.rpm = 0.3; cambio = true; } } else m.rpm = 0;
    var f0 = (m.base + 95 * Math.max(0, s)) * (0.8 + 0.45 * m.rpm) * (turbo ? 1.12 : 1);
    if (m.lf < 0 || Math.abs(f0 - m.lf) > m.lf * 0.01) {
      var tc = cambio ? 0.04 : 0.08;
      m.lf = f0;
      m.o1.frequency.setTargetAtTime(f0, t, tc); m.o2.frequency.setTargetAtTime(f0 / 2, t, tc); m.lfo.frequency.setTargetAtTime(f0 / 4, t, tc);
      m.f.frequency.setTargetAtTime(320 + 1500 * Math.max(0, s) + 300 * m.rpm + (turbo ? 600 : 0), t, 0.1);
    }
    var v = s > 0.03 ? vol * (0.45 + 0.55 * Math.min(1, s)) : 0;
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

  /* El semáforo, con la misma regla que la cuenta de la pantalla (countdown() en carrera-ui.js: Math.min(3, Math.ceil(ms / 1000))):
     un pitido cuando aparece el 3, otro cuando cambia a 2 (1 s… a 2 s de la largada) y a 1, y la salida en ¡YA!. Las horas
     de 2, 1 y ¡YA! salen de la hora de largada, no de cuándo llega la lectura; el 3 suena cuando la cuenta aparece. */
  var semVisto = {};
  var semaforo = function (start, key, now) {
    if (!start) return;
    var ms = start - now;
    var k0 = key + ':3';
    if (!semVisto[k0]) { semVisto[k0] = 1; if (ms > 2000 && ms < 12000) { ult.pitido = 0; toca('pitido'); } }
    [[2000, 'pitido', '2'], [1000, 'pitido', '1'], [0, 'salida', 'ya']].forEach(function (x) {
      var k = key + ':' + x[2]; if (semVisto[k]) return;
      var en = ms - x[0];
      if (en < -200) { semVisto[k] = 1; return; }
      if (en <= 250) { semVisto[k] = 1; ult[x[1]] = 0; toca(x[1], Math.max(0, en) / 1000); }
    });
  };

  /* ---------- Transmisión: el tablero de la tele y el GC de OBS ---------- */
  var T = { st: null, at: 0, skew: 0, prev: {}, ord: null, lapKey: '', flagKey: '', winKey: null, roce: 0, crashAt: {}, hit: {}, hitAt: 0 };
  var esGP = function (st) { return !!(st && st.cfg && st.cfg.modo === 'gp'); };
  var snowT = function () { return nowMs() + T.skew; };
  var vmaxOf = function (st) { return (st && st.cfg && st.cfg.gpVmax) || 16; };
  var VOL3 = [0.07, 0.05, 0.04];

  var transmite = function () {
    var st = T.st;
    if (!st || !ctx || !vivo()) return;
    aplicaVol();
    if (nowMs() - T.at > 2500 || !esGP(st)) { callaMotores(); return; }
    var run = st.run; var now = snowT();
    if (st.phase === 'race' && run && run.start) semaforo(run.start, 'r' + st.gen + ':' + st.race + ':' + run.start, now);
    if (st.phase === 'bets' && st.clas && st.clas.start && !st.clas.done) semaforo(st.clas.start, 'c' + st.gen + ':' + st.clas.start, now);
    var corre = st.phase === 'race' && run && now >= run.start;
    var vivos = (st.horses || []).filter(function (h) { return !h.out; });
    /* solo suenan los 3 que van adelante (contra el «panal de abejas», Cote 19 dic) */
    var rk = vivos.slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); });
    for (var i = 0; i < vivos.length; i++) {
      var h = vivos[i]; var s = corre && !h.fin ? Math.max(0, h.v || 0) / vmaxOf(st) : 0;
      mueve(h.horse, s, VOL3[rk.indexOf(h)] || 0, !!(h.batOn || h.turbo || h.starOn));
    }
    for (var k in motores) { if (!vivos.some(function (x) { return String(x.horse) === k; })) mueve(k, 0, 0, false); }
  };

  /* Los choques contra el muro, del contador del servidor (cada choque suma uno), en las lecturas de 4 por segundo */
  W.addEventListener('krb-carrera', function (e) {
    var p = e && e.detail;
    if (!p || p.k !== 'r' || !p.h || !(papel === 'tele' || papel === 'gc')) return;
    p.h.forEach(function (x) {
      if (!x || x.length <= 12) return;
      T.hitAt = nowMs();
      var prev = T.hit[x[0]];
      if (prev != null && x[12] > prev && vivo()) toca('muro');
      T.hit[x[0]] = x[12];
    });
  });

  /* Cada lectura nueva (4 por segundo en carrera): los sucesos */
  var sucesos = function (st) {
    var run = st.run; var M = st.meta || 400; var V = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 3));
    var now = snowT();
    var corre = st.phase === 'race' && run && now >= run.start + 300;
    var vivos = (st.horses || []).filter(function (h) { return !h.out; });
    var gk = st.gen + ':' + st.race;
    if (st.phase === 'race' && run && !run.fin && T.flagKey !== gk) motoresA(MOTOR_BASE);
    /* tras la bandera los motores bajan; a los 2,5 s vuelven si quedan autos corriendo (la pelea por no quedar eliminado) */
    if (st.phase === 'race' && run && !run.fin && T.flagKey === gk && nowMs() - T.flagAt > 2500 && vivos.some(function (h) { return !h.fin && (h.d || 0) < M; })) motoresA(MOTOR_BASE);
    if (corre && !run.fin) {
      var lead = 0;
      var sinContador = nowMs() - T.hitAt > 3000;
      vivos.forEach(function (h) {
        lead = Math.max(lead, h.d || 0);
        var p = T.prev[h.horse];
        var on = !!(h.batOn || h.starOn || (h.tur && h.tur.on));
        if (on && p && !p.on) toca('turbo');
        /* sin el contador de choques del servidor: pierde de golpe un cuarto de la velocidad o más, pegado al borde */
        if (sinContador && p && p.v > 3 && (h.v || 0) < p.v * 0.75 && st.now - p.t < 700 && Math.abs(h.lat || 0) >= 0.88 && nowMs() - (T.crashAt[h.horse] || 0) > 600) {
          T.crashAt[h.horse] = nowMs(); toca('muro');
        }
        T.prev[h.horse] = { v: h.v || 0, t: st.now || nowMs(), on: on };
      });
      (run.roces || []).forEach(function (rc) { if (rc.at > T.roce) { if (T.roce) toca('autos'); T.roce = rc.at; } });
      /* cambio de líder (fuerte) y un auto que entra al podio */
      var ord = vivos.filter(function (h) { return !h.fin; }).slice().sort(function (a, b) { return (b.d || 0) - (a.d || 0); }).map(function (h) { return h.horse; });
      if (T.ord && ord.length && ord.length === T.ord.length && now > run.start + 2000) {
        if (ord[0] !== T.ord[0]) toca('lider');
        else {
          var antes = T.ord.slice(0, 3);
          if (ord.slice(0, 3).some(function (x) { return antes.indexOf(x) < 0; })) toca('adelanta');
        }
      }
      T.ord = ord;
      if (V > 1 && lead >= (M * (V - 1)) / V && lead < M && T.lapKey !== gk) { T.lapKey = gk; toca('ultima'); }
    } else if (st.phase !== 'race') { T.ord = null; T.prev = {}; }
    /* bandera a cuadros: el primero cruza la meta; los motores bajan */
    if (st.phase === 'race' && run) {
      var llego = run.fin || vivos.some(function (h) { return h.fin || (h.d || 0) >= M; });
      if (llego && T.flagKey !== gk) { T.flagKey = gk; T.flagAt = nowMs(); motoresA(MOTOR_FIN); toca('bandera'); }
    }
    /* festejo del ganador (con aplausos) y del campeón */
    var wk = st.phase === 'result' && st.last ? 'r' + st.gen + ':' + st.last.race : st.phase === 'done' && st.champion ? 'c' + st.gen : '';
    if (T.winKey === null) T.winKey = wk;
    else if (wk && wk !== T.winKey) { T.winKey = wk; motoresA(0); toca(wk.charAt(0) === 'c' ? 'campeon' : 'festejo', 0.3); }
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
    T.st = st; T.at = nowMs();
    if (!loopT) loopT = setInterval(transmite, 100);
    if (!vivo() || !esGP(st)) return;
    try { sucesos(st); } catch (e) { errores.push(String(e && e.message)); }
  };

  /* ---------- Celular del piloto ---------- */
  var P = { at: 0, wall: 0, visto: false, bat: 0, place: 0, lapKey: '', flagKey: '', winKey: null, roce: 0, btn: null, loop: 0 };
  var botonMudo = function () {
    if (P.btn && P.btn.isConnected) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gps-mudo';
    b.setAttribute('aria-label', 'Silenciar el sonido');
    var pinta = function () { b.textContent = mudoPiloto ? '🔇' : '🔊'; b.classList.toggle('off', mudoPiloto); };
    b.addEventListener('click', function (e) {
      e.stopPropagation(); mudoPiloto = !mudoPiloto;
      try { W.localStorage.setItem('gps-mudo', mudoPiloto ? '1' : '0'); } catch (err) { /* sin almacenamiento */ }
      pinta(); despierta(); aplicaVol();
    });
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
      var gk = (pst && pst.gen) + ':' + (pst && pst.race);
      var corre = !!(run && !run.fin && now >= run.start);
      if (run && !run.fin && P.flagKey !== gk) motoresA(MOTOR_BASE);
      mueve('yo', corre ? Math.max(0, (Sx.v || 0) * (Sx.k || 1)) / vmax : 0, 0.11, !!Sx.batOn);
      if (run && run.start) semaforo(run.start, 'p' + gk + ':' + run.start, now);
      if (Sx.wall !== P.wall) { if (P.visto && Sx.wall) toca('muro'); P.wall = Sx.wall; }
      P.visto = true;
      var on = Sx.batOn ? 1 : 0; if (on && !P.bat) toca('turbo'); P.bat = on;
      if (run && run.roces) run.roces.forEach(function (rc) { if (rc.at > P.roce) { if (P.roce && (rc.a === h || rc.b === h)) toca('autos'); P.roce = rc.at; } });
      if (corre && Sx.o && Sx.o.length) {
        var place = 1; Sx.o.forEach(function (o) { if (o[1] > Sx.d) place++; });
        if (P.place && place < P.place && now > run.start + 2000) toca(place === 1 ? 'lider' : 'adelanta');
        else if (P.place && place > P.place && now > run.start + 2000) toca('pasado');
        P.place = place;
      }
      if (corre && V > 1 && Sx.d >= (M * (V - 1)) / V && Sx.d < M && P.lapKey !== gk) { P.lapKey = gk; toca('ultima'); }
      if (run && (run.fin || Sx.d >= M) && P.flagKey !== gk) { P.flagKey = gk; motoresA(MOTOR_FIN); toca('bandera'); }
      var l = pst && pst.last; var wk = pst && pst.phase === 'result' && l && l.order && l.order[0] ? 'r' + pst.gen + ':' + l.race + ':' + l.order[0].horse : '';
      if (P.winKey === null) P.winKey = wk;
      else if (wk && wk !== P.winKey) { P.winKey = wk; if (l.order[0].horse === h) toca('festejo', 0.3); }
    } catch (e) { errores.push(String(e && e.message)); }
  };

  /* ---------- Celular del público: los toques de sus desafíos (los llaman los desafíos del frente B) ---------- */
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
    /* en el Grand Prix calla lo que este archivo reemplaza del sonido anterior (la cuenta, los motores, el turbo, los
       adelantamientos, los roces y el festejo); el resto del sonido aprobado sigue */
    manda: function (st) { return esGP(st) && (papel === 'tele' || papel === 'gc'); },
    /* el limitador de esta mezcla, para que el sonido aprobado (crSound) pase por el mismo en el Grand Prix */
    limitador: function (c) { return ctx && lim && (!c || c === ctx) ? lim : null; },
    /* el volumen general del panel, para el sonido aprobado que sigue en crSound */
    volumen: function () { return (papel === 'tele' || papel === 'gc') ? volSalida() / 0.9 : 1; },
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
        motorVol: Object.keys(motores).map(function (k) { return motores[k].g.gain.value; }), motorBus: motorBase, ajuste: ajuste, log: log.slice(), errores: errores.slice() };
    }
  };
})();
