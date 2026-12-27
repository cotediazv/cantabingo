// La trivia de carreras en el celular del público (Cote, 26 dic: «trivia con preguntas y respuestas con cuatro
// alternativas»; «Trivia con cosas de carrera»; aprobada en /gpt y pasada al Grand Prix en vivo, Cote por Duet, 27 dic:
// «Aprobado»). Reemplaza a los desafíos de gp-desafios.js con la misma forma (window.GPDes.mount): el servidor (carrera.js)
// agenda cada pregunta {n, q, alts, at, dur}; el celular muestra la cuenta, después la pregunta con sus 4 alternativas y 10 s
// para responder (Cote, 27 dic: «démosle 10 segundos a las preguntas, 20 segundos de juego»; antes 6 y 4), y manda UNA sola respuesta {n, alt}. El servidor dice si era la
// correcta. Al salir cada pregunta suena el «tururín» (window.GPTururin, abajo), en el celular y en el tablero.
// El mismo archivo en public/ (vivo), public/gptsim/ (/gpt) y public/gppsim/ (/gpp). Sin sintaxis posterior a 2019 (el
// Chrome antiguo de los decodificadores también carga esta página).
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var SPR = { '#e5413a': 'rojo', '#3fb8ea': 'celeste', '#2fb35a': 'verde', '#f2c12e': 'amarillo', '#9b5de5': 'morado' };
  var hojas = {};
  var hoja = function (color) { var n = SPR[String(color || '').toLowerCase()] || 'rojo'; if (!hojas[n]) { var im = new Image(); im.src = '/gpsim/img/gp-auto-' + n + '-hoja.png'; hojas[n] = im; } return hojas[n]; };
  // la hoja: 8 × 4 cuadros de 320 px; el cuadro i mira a i·360/32 grados (0 = a la derecha, en el sentido del reloj)
  var autoHoja = function (x, color, px, py, ang, L) {
    var im = hoja(color); var a = ((ang % TAU) + TAU) % TAU; var i = Math.round(a / (TAU / 32)) % 32;
    if (im.complete && im.naturalWidth) { var s = L / 192 * 320; x.drawImage(im, (i % 8) * 320, Math.floor(i / 8) * 320, 320, 320, px - s / 2, py - s / 2, s, s); return; }
    x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = color; x.fillRect(-L / 2, -L * 0.2, L, L * 0.4); x.restore();
  };
  // ---------- El «tururín» de cada pregunta (Cote por Duet, 27 dic: «Cada vez que hay una pregunta tiene que sonar un
  // tururín… como una marca característica de pregunta de trivia»): cuatro notas que suben, unos 0,6 s, hechas aquí con
  // WebAudio (sin archivos de audio). Suena en el celular del público y en el tablero (Cote: «No, eso tiene que sonar en el
  // tablero.» «Para que suene por los parlantes.»; en los celulares: «También suene.»). El navegador del celular solo deja
  // sonar después de un toque: el audio se desbloquea con el primer toque en la página. Si no puede sonar, no pasa nada.
  var tururin = (function () {
    var A = window.AudioContext || window.webkitAudioContext; var ac = null;
    var NOTAS = [659.25, 783.99, 987.77, 1318.51]; // mi, sol, si, mi (más agudo)
    var ctx = function () { if (!A) return null; if (!ac) { try { ac = new A(); } catch (e) { ac = null; } } return ac; };
    var reanuda = function (c) { try { if (c.state === 'suspended' && c.resume) { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) { /* sin sonido */ } };
    var unlock = function () {
      var c = ctx(); if (!c) return; reanuda(c);
      try { var b = c.createBuffer(1, 1, 22050); var src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(0); } catch (e) { /* sin sonido */ }
      if (c.state === 'running') EV.forEach(function (k) { document.removeEventListener(k, unlock, true); });
    };
    var EV = ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click'];
    EV.forEach(function (k) { document.addEventListener(k, unlock, true); });
    var play = function () {
      var c = ctx(); if (!c) return false;
      try {
        reanuda(c); if (c.state !== 'running') return false; // bloqueado (sin un toque todavía): no suena, y tampoco después a destiempo
        var t0 = c.currentTime + 0.03; var out = c.createGain(); out.gain.value = 0.32; out.connect(c.destination);
        for (var i = 0; i < NOTAS.length; i++) {
          var at = t0 + i * 0.12; var largo = i === NOTAS.length - 1 ? 0.26 : 0.13;
          var o = c.createOscillator(); var g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(NOTAS[i], at);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(1, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + largo);
          o.connect(g); g.connect(out); o.start(at); o.stop(at + largo + 0.02);
        }
        return true;
      } catch (e) { return false; }
    };
    return { play: play, unlock: unlock, NOTAS: NOTAS, DUR: 0.62 };
  }());
  window.GPTururin = tururin;
  // Los sonidos del frente D, si la página los tiene (los mismos del desafío)
  var snd = function (k) { try { if (window.GPSonido && typeof window.GPSonido.desafio === 'function') window.GPSonido.desafio(k); } catch (e) { /* sin sonido */ } };
  var fuente = function (x, size, w) { x.font = (w || 900) + ' ' + Math.round(size) + 'px Manrope, Arial, sans-serif'; };
  // Corta el texto en líneas que quepan en el ancho w (sin cortar palabras ni poner «…»: si no cabe, se achica la letra)
  var lineas = function (x, txt, w) {
    var pal = String(txt || '').split(' '); var out = []; var cur = '';
    for (var i = 0; i < pal.length; i++) { var p = cur ? cur + ' ' + pal[i] : pal[i]; if (cur && x.measureText(p).width > w) { out.push(cur); cur = pal[i]; } else cur = p; }
    if (cur) out.push(cur); return out;
  };
  // El tamaño más grande con el que el texto cabe en la caja (w x h), en hasta `max` líneas, y que cada palabra quepa entera
  var ajusta = function (x, txt, w, h, max, desde, w8) {
    for (var size = desde; size > 9; size -= 1) {
      fuente(x, size, w8); var ls = lineas(x, txt, w); var ancho = 0;
      for (var i = 0; i < ls.length; i++) ancho = Math.max(ancho, x.measureText(ls[i]).width);
      if (ls.length <= max && ls.length * size * 1.15 <= h && ancho <= w) return { size: size, ls: ls };
    }
    fuente(x, 10, w8); return { size: 10, ls: lineas(x, txt, w) };
  };
  var caja = function (x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.lineTo(X + w - r, Y); x.quadraticCurveTo(X + w, Y, X + w, Y + r); x.lineTo(X + w, Y + h - r); x.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h); x.lineTo(X + r, Y + h); x.quadraticCurveTo(X, Y + h, X, Y + h - r); x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y); x.closePath(); };
  var LETRA = ['A', 'B', 'C', 'D'];
  // Dónde va cada cosa en el lienzo: arriba la cuenta regresiva, la pregunta y abajo las 4 alternativas, una por fila
  var plano = function (W, H) {
    var m = Math.max(6, Math.round(Math.min(W, H) * 0.035)); var top = Math.max(48, Math.round(H * 0.13)); var qh = Math.max(48, Math.round(H * 0.16)); // diseñador 26 dic: la cuenta (28 px), la pregunta en 2 líneas y alternativas de 44 px o más (con 310 px de alto)
    var y0 = top + qh + m; var gap = Math.max(5, Math.round(H * 0.018)); var bh = Math.floor((H - y0 - m - gap * 3) / 4);
    var bs = []; for (var i = 0; i < 4; i++) bs.push({ x: m, y: y0 + i * (bh + gap), w: W - 2 * m, h: bh });
    return { m: m, top: top, qh: qh, bs: bs };
  };

  // ---------- La trivia: la pregunta, 4 alternativas y 10 segundos para responder (Cote, 26 y 27 dic) ----------
  // init → estado; down(g, px, py, t, W, H) elige una alternativa (una sola vez); draw(x, g, t, W, H, r) con r el resultado
  // que confirmó el servidor ({pts, bien}) o null mientras no llega.
  var J = {};
  J.trivia = {
    init: function () { return { sel: -1, at: null }; },
    down: function (g, px, py, t, W, H) {
      if (g.sel >= 0) return false; var P = plano(W, H);
      for (var i = 0; i < 4; i++) { var b = P.bs[i]; if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { g.sel = i; g.at = t; return true; } }
      return false;
    },
    draw: function (x, g, t, W, H, d, r, col) {
      // r: el resultado del servidor ({pts, bien}), que llega recién al terminar los 10 s (fiesta, 26 dic: antes, el primero que
      // respondía se lo podía decir a la mesa); hasta entonces la elegida va en un color neutro
      var P = plano(W, H); var dur = d.dur || 10000; var fin = g.sel >= 0 || t > dur;
      // la cuenta regresiva: el número grande y la barra que se acaba (sigue mientras no haya resultado)
      if (!r && t <= dur) {
        var left = Math.max(0, dur - t); var k = left / dur;
        var bh0 = Math.max(6, Math.round(P.top * 0.16));
        x.fillStyle = 'rgba(0,0,0,.45)'; caja(x, P.m, P.m, W - 2 * P.m, bh0, 4); x.fill();
        x.fillStyle = k > 0.5 ? '#6dff9b' : k > 0.25 ? '#ffd23f' : '#ff5a4a'; caja(x, P.m, P.m, Math.max(1, (W - 2 * P.m) * k), bh0, 4); x.fill();
        var gapN = Math.max(6, Math.round(P.top * 0.12)); var hN = P.top - P.m - bh0 - gapN; // (diseñador, 27 dic) el número, separado de la barra
        fuente(x, Math.max(24, hN * 0.85)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(String(Math.ceil(left / 1000)), W / 2, P.m + bh0 + gapN + hN / 2);
      } else {
        var et = r == null ? '¡Tiempo!' : r.pts > 0 ? '✔ ¡Correcta!' : g.sel >= 0 ? '✖ Incorrecta' : '⏱ ¡Se acabó el tiempo!';
        var ec = r == null ? '#fff' : r.pts > 0 ? '#6dff9b' : '#ff7a6a';
        var e2 = ajusta(x, et, W - 2 * P.m, P.top * 0.8, 1, Math.round(P.top * 0.6)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ec; x.fillText(e2.ls[0], W / 2, P.top * 0.55);
      }
      // la pregunta
      var q = ajusta(x, d.q, W - 2 * P.m, P.qh, 2, Math.round(Math.min(W * 0.085, P.qh / 2.4)));
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
      var y = P.top + (P.qh - q.ls.length * q.size * 1.15) / 2 + q.size * 0.575;
      for (var i = 0; i < q.ls.length; i++) x.fillText(q.ls[i], W / 2, y + i * q.size * 1.15);
      // las alternativas
      var alts = d.alts || [];
      for (var j = 0; j < 4; j++) {
        var b = P.bs[j]; var bien = r && r.bien === j; var mia = g.sel === j;
        var fondo = '#f4f6fa'; var tinta = '#111';
        if (r && bien) { fondo = '#2fb35a'; tinta = '#fff'; } else if (r && mia) { fondo = '#e5413a'; tinta = '#fff'; } else if (mia) { fondo = '#9fb8e6'; } else if (fin) { fondo = 'rgba(244,246,250,.45)'; }
        caja(x, b.x, b.y, b.w, b.h, Math.min(14, b.h * 0.3)); x.fillStyle = fondo; x.fill();
        if (mia) { x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke(); }
        var lw = b.h * 0.9; x.fillStyle = col || '#e5413a'; caja(x, b.x + b.h * 0.12, b.y + b.h * 0.12, lw - b.h * 0.24, b.h * 0.76, Math.min(10, b.h * 0.2)); x.fill();
        fuente(x, Math.max(16, b.h * 0.46)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(LETRA[j], b.x + lw / 2, b.y + b.h / 2);
        var a = ajusta(x, alts[j] || '', b.w - lw - b.h * 0.3 - (mia && !r ? b.h * 1.7 : 0), b.h * 0.9, 2, Math.max(16, Math.round(b.h * 0.46)), 800);
        x.textAlign = 'left'; x.fillStyle = tinta; var ya = b.y + (b.h - a.ls.length * a.size * 1.15) / 2 + a.size * 0.575;
        for (var l = 0; l < a.ls.length; l++) x.fillText(a.ls[l], b.x + lw + b.h * 0.12, ya + l * a.size * 1.15);
        if (mia && !r) { fuente(x, Math.max(12, b.h * 0.28), 800); x.textAlign = 'right'; x.fillStyle = '#1b2a48'; x.fillText('Elegida', b.x + b.w - b.h * 0.25, b.y + b.h / 2); }
      }
    },
  };

  // ---------- El reproductor: avisa, muestra la pregunta 10 s y manda la respuesta una sola vez ----------
  // o.post(n, alt): alt 0 a 3, o -1 si se acabó el tiempo; o.result(n): {pts, bien} que confirmó el servidor, {no: 1} si no
  // alcanzó a llegar, o null mientras se envía
  var mount = function (box, o) {
    var cv = box.querySelector('canvas'); var x = cv.getContext('2d'); var W = 0; var H = 0; var raf = 0; var alive = true;
    var cur = null; var sent = {};
    var size = function () { var r = cv.getBoundingClientRect(); var k = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * k); cv.height = Math.round(H * k); x.setTransform(k, 0, 0, k, 0, 0); };
    size(); window.addEventListener('resize', size);
    var pt = function (e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    var manda = function (alt) {
      if (!cur || cur.done) return; cur.done = true; var d = cur.d;
      if (sent[d.n]) return; sent[d.n] = 1; o.post(d.n, alt);
    };
    cv.onpointerdown = function (e) {
      e.preventDefault(); if (!cur || cur.done) return; var t = o.now() - cur.d.at; if (t < 0 || t > cur.d.dur) return;
      var p = pt(e); if (J.trivia.down(cur.g, p.x, p.y, t, W, H)) { snd('toque'); manda(cur.g.sel); }
    };
    var frame = function () {
      if (!alive) return; raf = requestAnimationFrame(frame);
      var rc = cv.getBoundingClientRect(); if (Math.abs(rc.width - W) > 0.5 || Math.abs(rc.height - H) > 0.5) size(); // si cambió el alto del lienzo, los toques y el dibujo siguen calzando
      var st = o.state(); var gp = (st && st.gp) || {}; var d = gp.des; var now = o.now(); var col = o.color();
      x.clearRect(0, 0, W, H);
      // llegó tarde (más de 0,8 s después de que salió la pregunta): esa no la juega y no manda nada
      if (d && d.tipo === 'trivia' && (!cur || cur.d.n !== d.n)) { var late = !sent[d.n] && now - d.at > 800; cur = { d: d, g: J.trivia.init(), done: !!sent[d.n] || late, late: late }; }
      var msg = ''; var sub = '';
      // la cuenta antes de la pregunta, solo sus últimos 10 s (con una pregunta cada 30 s la siguiente se agenda mucho antes;
      // antes, la pantalla de espera con el auto)
      if (cur && !cur.late && now >= cur.d.at - 10000 && now < cur.d.at + cur.d.dur + 2500) {
        var t = now - cur.d.at;
        if (!cur.avisado && t >= -1500) { cur.avisado = true; snd('aviso'); }
        if (!cur.tururin && t >= 0) { cur.tururin = true; if (t < 1500) tururin.play(); } // al salir la pregunta (Cote por Duet, 27 dic)
        if (t > cur.d.dur && !cur.done) manda(-1); // sin respuesta en los 10 s: 0
        if (t < 0) {
          // la cuenta antes de la pregunta (la pregunta aparece recién cuando parten los 10 s)
          var tit = '🏁 La trivia de las 500 Millas'; var ft = Math.min(W, H) * 0.09; fuente(x, ft); var tw = x.measureText(tit).width; if (tw > W * 0.92) { ft = Math.max(10, ft * (W * 0.92) / tw); fuente(x, ft); } // (Cote, 27 dic) el nombre entero: si no cabe, se achica la letra
          x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(tit, W / 2, H * 0.3);
          fuente(x, Math.min(W, H) * 0.3); x.fillStyle = '#ffd23f'; x.fillText(String(Math.ceil(-t / 1000)), W / 2, H * 0.58);
          msg = '¡Prepárate!'; sub = 'Tienes ' + Math.round((cur.d.dur || 10000) / 1000) + ' segundos para responder';
        } else {
          var r = cur.done ? o.result(cur.d.n) : null; var r1 = r && r.bien != null && t >= cur.d.dur ? r : null;
          J.trivia.draw(x, cur.g, t, W, H, cur.d, r1, col);
          if (!cur.done) { msg = '¡Responde!'; sub = 'Toca la respuesta correcta'; }
          else if (r && r.no) { msg = 'Tu respuesta no alcanzó a llegar'; sub = 'Prepárate para la próxima pregunta'; }
          else if (!r1 && r && r.enviada) { msg = 'Respuesta enviada'; sub = 'El resultado, al terminar el tiempo'; }
          else if (!r1) { msg = 'Enviando tu respuesta…'; sub = ''; }
          else if (r1.pts > 0) { if (gp.fase === 'practica') { msg = '¡Correcta!'; sub = 'La práctica no da puntos: tu equipo carga batería'; } else { msg = '¡Correcta! +50 puntos'; sub = 'Tu equipo carga batería'; } } // (Cote, 26 dic) la práctica no da puntos
          else { msg = cur.g.sel >= 0 ? 'Incorrecta: 0 puntos' : 'Sin respuesta: 0 puntos'; sub = 'Esta vez no suma'; }
          if (r1 && !cur.sono) { cur.sono = true; snd(r1.pts > 0 ? 'bien' : 'mal'); if (navigator.vibrate) { try { navigator.vibrate(r1.pts > 0 ? [40, 40, 40] : 60); } catch (er) { /* sigue */ } } }
        }
      } else {
        if (cur && !cur.fin && now >= cur.d.at) { cur.fin = true; if (!cur.late) snd('fin'); }
        var t2 = o.idle(x, W, H); msg = t2.msg; sub = t2.sub;
      }
      o.text(msg, sub);
    };
    raf = requestAnimationFrame(frame);
    return { stop: function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', size); }, juegos: J };
  };
  window.GPDes = { mount: mount, juegos: J, autoHoja: autoHoja, tururin: tururin };
}());
