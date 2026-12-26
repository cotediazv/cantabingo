// Grand Prix sin tap (22 dic; Cote por Code 0: «el TAP es algo que deberíamos quitar»; docs/gran-premio-sin-tap.md):
// los desafíos del público en el celular. El servidor agenda cada desafío {n, tipo, semilla, at, dur}; el celular lo juega
// con su propio reloj (el del servidor, corregido) y manda UN solo resultado {n, pts 0 a 100}. Seis juegos cortos de 4 s
// en un lienzo 2D, cada uno con una mano animada que muestra qué hacer, y la caravana del conejo (15 a 20 s) con la hoja
// de 32 rumbos del auto. Sin sintaxis posterior a 2019 (el Chrome antiguo de los decodificadores también carga esta página).
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var rndOf = function (seed) { var a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  var SPR = { '#e5413a': 'rojo', '#3fb8ea': 'celeste', '#2fb35a': 'verde', '#f2c12e': 'amarillo', '#9b5de5': 'morado' };
  var hojas = {};
  var hoja = function (color) { var n = SPR[String(color || '').toLowerCase()] || 'rojo'; if (!hojas[n]) { var im = new Image(); im.src = '/gpsim/img/gp-auto-' + n + '-hoja.png'; hojas[n] = im; } return hojas[n]; };
  // la hoja: 8 × 4 cuadros de 320 px; el cuadro i mira a i·360/32 grados (0 = a la derecha, en el sentido del reloj)
  var autoHoja = function (x, color, px, py, ang, L) {
    var im = hoja(color); var a = ((ang % TAU) + TAU) % TAU; var i = Math.round(a / (TAU / 32)) % 32;
    if (im.complete && im.naturalWidth) { var s = L / 192 * 320; x.drawImage(im, (i % 8) * 320, Math.floor(i / 8) * 320, 320, 320, px - s / 2, py - s / 2, s, s); return; }
    x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = color; x.fillRect(-L / 2, -L * 0.2, L, L * 0.4); x.restore();
  };
  // La mano que enseña (de los dedos se ve la punta; al apretar, se achica y sale un anillo)
  var mano = function (x, px, py, k, press) {
    x.save(); x.translate(px, py); var s = k * (press ? 0.88 : 1);
    if (press) { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3 * k / 40; x.beginPath(); x.arc(0, 0, k * 0.55, 0, TAU); x.stroke(); }
    x.font = Math.round(s) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'top';
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; x.fillText('👆', 0, -s * 0.08); x.restore();
  };
  // Los sonidos del frente D (rama claude/gp-sonido): si la página los tiene, avisan, marcan cada toque y el resultado
  var snd = function (k) { try { if (window.GPSonido && typeof window.GPSonido.desafio === 'function') window.GPSonido.desafio(k); } catch (e) { /* sin sonido */ } };
  var texto = function (x, t, px, py, size, col, w) { x.font = (w || 900) + ' ' + Math.round(size) + 'px Manrope, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = Math.max(3, size / 6); x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeText(t, px, py); x.fillStyle = col || '#fff'; x.fillText(t, px, py); };
  var COMO = {
    semaforo: 'Toca apenas se apaguen las 5 luces', rueda: 'Toca las 4 tuercas en orden', curva: 'Sigue la curva con el dedo',
    marcha: 'Toca cuando la aguja esté en verde', conos: 'Toca el lado libre para esquivar', bandera: 'Tócala antes de que se escape', caravana: 'Arrastra tu auto detrás del conejo',
  };

  // ---------- Los juegos ----------
  // Cada juego: init(rnd, W, H) → estado; down(g, px, py, t); move(g, px, py, t); draw(x, g, t, W, H, demo); pts(g) → 0..100
  // t: ms desde que empezó el juego (0 a dur). demo: la mano lo muestra antes de empezar (t negativo).
  var J = {};
  J.semaforo = {
    init: function (rnd) { return { off: 1800 + Math.round(rnd() * 1400), tap: -1, ms: null }; },
    down: function (g, px, py, t) { if (g.tap >= 0) return; g.tap = t; g.ms = t - g.off; },
    draw: function (x, g, t, W, H, demo) {
      var n = t < 0 ? Math.min(5, Math.max(0, Math.floor((t + 1500) / 250))) : t >= g.off ? 0 : Math.min(5, 1 + Math.floor(t / 300));
      var r = Math.min(W / 13, H / 8); var y = H * 0.38;
      x.fillStyle = '#111'; x.fillRect(W / 2 - 6 * r, y - 1.6 * r, 12 * r, 3.2 * r);
      for (var i = 0; i < 5; i++) { x.beginPath(); x.arc(W / 2 + (i - 2) * 2.3 * r, y, r * 0.9, 0, TAU); x.fillStyle = i < n ? '#ff2a2a' : '#3a1010'; x.fill(); }
      if (g.tap >= 0) texto(x, g.ms < 0 ? '¡Te adelantaste!' : (g.ms + ' ms'), W / 2, H * 0.72, r * 1.1, g.ms < 0 ? '#ff7a6a' : '#6dff9b');
      else if (t >= g.off) texto(x, '¡YA!', W / 2, H * 0.72, r * 1.6, '#6dff9b');
      if (demo) mano(x, W / 2, H * 0.62, r * 1.6, t > -300 && t < -150);
    },
    pts: function (g) { if (g.tap < 0 || g.ms == null || g.ms < 0) return { pts: 0, ms: g.ms == null ? null : Math.max(0, g.ms) }; return { pts: Math.round(clamp(100 - (g.ms - 180) / 4.5, 0, 100)), ms: g.ms }; },
  };
  J.rueda = {
    init: function () { return { k: 0, at: [] }; },
    pos: function (i, W, H) { var r = Math.min(W, H) * 0.22; var a = -Math.PI / 2 + i * Math.PI / 2; return { x: W / 2 + Math.cos(a) * r, y: H * 0.46 + Math.sin(a) * r, r: Math.min(W, H) * 0.075 }; },
    down: function (g, px, py, t, W, H) { if (g.k >= 4) return; var p = J.rueda.pos(g.k, W, H); if (Math.hypot(px - p.x, py - p.y) < p.r * 1.8) { g.at.push(t); g.k++; } },
    draw: function (x, g, t, W, H, demo) {
      var R = Math.min(W, H) * 0.33; x.beginPath(); x.arc(W / 2, H * 0.46, R, 0, TAU); x.fillStyle = '#1b1b1b'; x.fill(); x.lineWidth = R * 0.12; x.strokeStyle = '#333'; x.stroke();
      x.beginPath(); x.arc(W / 2, H * 0.46, R * 0.55, 0, TAU); x.fillStyle = '#8a8f99'; x.fill();
      for (var i = 0; i < 4; i++) { var p = J.rueda.pos(i, W, H); x.beginPath(); x.arc(p.x, p.y, p.r, 0, TAU); x.fillStyle = i < g.k ? '#2fb35a' : i === g.k ? '#ffd23f' : '#d9dde3'; x.fill(); texto(x, String(i + 1), p.x, p.y, p.r, '#111', 900); }
      if (demo) { var q = J.rueda.pos(Math.floor(((t + 1500) / 375)) % 4, W, H); mano(x, q.x, q.y, p.r * 2.2, ((t + 1500) % 375) < 120); }
    },
    pts: function (g) { if (!g.k) return { pts: 0 }; var last = g.at[g.at.length - 1]; return { pts: Math.round(clamp((g.k / 4) * 100 - (g.k === 4 ? Math.max(0, last - 1600) / 40 : 0), 0, 100)) }; },
  };
  J.curva = {
    init: function (rnd) { return { ph: rnd() * TAU, on: 0, tot: 0, fx: null, fy: null, lt: null }; },
    lineX: function (g, y, t, W, H) { return W / 2 + Math.sin(g.ph + (y / H) * 3 + t / 700) * W * 0.28; },
    down: function (g, px, py) { g.fx = px; g.fy = py; },
    move: function (g, px, py) { g.fx = px; g.fy = py; },
    tick: function (g, t, W, H) { if (t < 0) return; var dt = g.lt == null ? 0 : t - g.lt; g.lt = t; g.tot += dt; if (g.fx != null && Math.abs(g.fx - J.curva.lineX(g, g.fy, t, W, H)) < W * 0.09) g.on += dt; },
    draw: function (x, g, t, W, H, demo) {
      x.lineWidth = W * 0.14; x.strokeStyle = '#4a4f59'; x.lineCap = 'round'; x.beginPath();
      for (var y = 0; y <= H; y += 8) { var lx = J.curva.lineX(g, y, t, W, H); if (y) x.lineTo(lx, y); else x.moveTo(lx, y); } x.stroke();
      x.lineWidth = 3; x.strokeStyle = '#fff'; x.setLineDash([12, 12]); x.stroke(); x.setLineDash([]);
      if (g.fx != null && t >= 0) { var ok = Math.abs(g.fx - J.curva.lineX(g, g.fy, t, W, H)) < W * 0.09; x.beginPath(); x.arc(g.fx, g.fy, W * 0.05, 0, TAU); x.fillStyle = ok ? '#6dff9b' : '#ff6a5a'; x.fill(); }
      if (demo) mano(x, J.curva.lineX(g, H * 0.6, t, W, H), H * 0.6, W * 0.16, true);
    },
    pts: function (g) { return { pts: g.tot ? Math.round(clamp((g.on / g.tot) * 110, 0, 100)) : 0 }; },
  };
  J.marcha = {
    init: function (rnd) { return { k: 0, sc: [], z: 0.68 + rnd() * 0.12, t0: 0 }; },
    aguja: function (g, t) { var p = ((t - g.t0) % 1300) / 1300; return clamp(p * 1.15, 0, 1); },
    down: function (g, px, py, t) { if (g.k >= 3 || t < 0) return; var a = J.marcha.aguja(g, t); var d = Math.abs(a - (g.z + 0.06)); g.sc.push(clamp(100 - d * 500, 0, 100)); g.k++; g.t0 = t; },
    draw: function (x, g, t, W, H, demo) {
      var cx = W / 2; var cy = H * 0.62; var R = Math.min(W * 0.42, H * 0.48); var a0 = Math.PI * 0.85; var a1 = Math.PI * 2.15;
      x.lineWidth = R * 0.12; x.strokeStyle = '#333'; x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
      x.strokeStyle = '#2fb35a'; x.beginPath(); x.arc(cx, cy, R, a0 + (a1 - a0) * g.z, a0 + (a1 - a0) * (g.z + 0.12)); x.stroke();
      x.strokeStyle = '#e5413a'; x.beginPath(); x.arc(cx, cy, R, a0 + (a1 - a0) * 0.9, a1); x.stroke();
      var p = t < 0 ? ((t + 1500) % 1300) / 1300 : J.marcha.aguja(g, t); var an = a0 + (a1 - a0) * p;
      x.lineWidth = R * 0.05; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * R * 0.92, cy + Math.sin(an) * R * 0.92); x.stroke();
      texto(x, 'Marcha ' + (Math.min(3, g.k) + 1 > 3 ? '✔' : Math.min(3, g.k) + 2), cx, cy + R * 0.35, R * 0.22, '#fff');
      if (demo) mano(x, cx, cy + R * 0.55, R * 0.45, p > g.z && p < g.z + 0.12);
    },
    pts: function (g) { var s = 0; for (var i = 0; i < g.sc.length; i++) s += g.sc[i]; return { pts: Math.round(s / 3) }; },
  };
  J.conos = {
    init: function (rnd) { var c = []; for (var i = 0; i < 5; i++) c.push({ at: 500 + i * 650, lado: rnd() < 0.5 ? 0 : 1 }); return { c: c, lado: 0, ok: 0, vis: {} }; },
    down: function (g, px, py, t, W) { g.lado = px < W / 2 ? 0 : 1; },
    tick: function (g, t) { for (var i = 0; i < g.c.length; i++) { var c = g.c[i]; if (!g.vis[i] && t >= c.at + 450) { g.vis[i] = 1; if (g.lado !== c.lado) g.ok++; } } },
    draw: function (x, g, t, W, H, demo) {
      x.fillStyle = '#3d424b'; x.fillRect(W * 0.12, 0, W * 0.76, H); x.fillStyle = '#fff'; for (var y = (t / 3) % 60 - 60; y < H; y += 60) x.fillRect(W / 2 - 3, y, 6, 30);
      for (var i = 0; i < g.c.length; i++) { var c = g.c[i]; var k = (t - c.at) / 450; if (k < -1 || k > 1.2) continue; var cy = H * 0.72 + k * H * 0.4 - H * 0.4; var cx = W * (c.lado ? 0.69 : 0.31); x.fillStyle = '#ff8a1f'; x.beginPath(); x.moveTo(cx, cy - H * 0.06); x.lineTo(cx - W * 0.06, cy + H * 0.04); x.lineTo(cx + W * 0.06, cy + H * 0.04); x.closePath(); x.fill(); }
      autoHoja(x, this.color || '#e5413a', W * (g.lado ? 0.69 : 0.31), H * 0.8, -Math.PI / 2, W * 0.22);
      if (demo) mano(x, W * (Math.floor((t + 1500) / 700) % 2 ? 0.69 : 0.31), H * 0.6, W * 0.16, ((t + 1500) % 700) < 150);
    },
    pts: function (g) { return { pts: Math.round((g.ok / g.c.length) * 100) }; },
  };
  J.bandera = {
    init: function (rnd) { var b = []; for (var i = 0; i < 6; i++) b.push({ at: 250 + i * 600, x: 0.18 + rnd() * 0.64, y: 0.18 + rnd() * 0.6, hit: 0 }); return { b: b, n: 0 }; },
    down: function (g, px, py, t, W, H) { for (var i = 0; i < g.b.length; i++) { var f = g.b[i]; if (f.hit || t < f.at || t > f.at + 700) continue; if (Math.hypot(px - f.x * W, py - f.y * H) < Math.min(W, H) * 0.14) { f.hit = 1; g.n++; return; } } },
    draw: function (x, g, t, W, H, demo) {
      var s = Math.min(W, H) * 0.16;
      for (var i = 0; i < g.b.length; i++) { var f = g.b[i]; var on = t >= f.at && t <= f.at + 700; if (!on && !(demo && i === 0)) continue; var fx = f.x * W; var fy = f.y * H;
        if (f.hit) { texto(x, '✔', fx, fy, s, '#6dff9b'); continue; }
        x.fillStyle = '#ddd'; x.fillRect(fx - s * 0.55, fy - s * 0.5, s * 0.06, s * 1.2);
        for (var a = 0; a < 4; a++) for (var b = 0; b < 3; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#fff'; x.fillRect(fx - s * 0.5 + a * s * 0.25, fy - s * 0.5 + b * s * 0.2, s * 0.25, s * 0.2); } }
      if (demo) mano(x, g.b[0].x * W, g.b[0].y * H + s * 0.3, s * 1.2, ((t + 1500) % 600) < 150);
    },
    pts: function (g) { return { pts: Math.round((g.n / g.b.length) * 100) }; },
  };
  // La caravana del conejo: el conejo (un auto que guía) va por una curva; arrastrar el propio auto detrás de él, cerca
  J.caravana = {
    init: function (rnd) { return { ph: rnd() * TAU, fx: null, fy: null, on: 0, tot: 0, lt: null, pts: 0, me: { x: 0.5, y: 0.85 } }; },
    conejo: function (g, t, W, H) { var u = t / 1000; return { x: W * (0.5 + 0.32 * Math.sin(g.ph + u * 0.9)), y: H * (0.42 + 0.22 * Math.sin(g.ph * 0.7 + u * 1.7)), a: Math.atan2(0.22 * 1.7 * Math.cos(g.ph * 0.7 + u * 1.7) * H, 0.32 * 0.9 * Math.cos(g.ph + u * 0.9) * W) }; },
    down: function (g, px, py) { g.fx = px; g.fy = py; },
    move: function (g, px, py) { g.fx = px; g.fy = py; },
    tick: function (g, t, W, H) {
      if (t < 0) return; var dt = g.lt == null ? 0 : t - g.lt; g.lt = t; g.tot += dt;
      var c = J.caravana.conejo(g, t - 450, W, H); var me = g.me;
      if (g.fx != null) { me.x += (g.fx / W - me.x) * 0.25; me.y += (g.fy / H - me.y) * 0.25; }
      var d = Math.hypot(me.x * W - c.x, me.y * H - c.y) / Math.min(W, H); if (d < 0.12) { g.on += dt; g.pts += dt / 250; }
    },
    draw: function (x, g, t, W, H, demo) {
      var L = Math.min(W, H) * 0.2; var c = J.caravana.conejo(g, t, W, H); var tr = J.caravana.conejo(g, t - 450, W, H);
      x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = L * 0.5; x.beginPath(); for (var k = -1500; k <= 0; k += 60) { var p = J.caravana.conejo(g, t + k, W, H); if (k === -1500) x.moveTo(p.x, p.y); else x.lineTo(p.x, p.y); } x.stroke();
      x.beginPath(); x.arc(tr.x, tr.y, Math.min(W, H) * 0.12, 0, TAU); x.strokeStyle = 'rgba(109,255,155,.6)'; x.lineWidth = 3; x.setLineDash([8, 8]); x.stroke(); x.setLineDash([]);
      autoHoja(x, '#ffffff', c.x, c.y, c.a, L); texto(x, '🐰', c.x, c.y - L * 0.5, L * 0.45);
      var me = g.me; var ang = Math.atan2(tr.y - me.y * H, tr.x - me.x * W); autoHoja(x, this.color || '#e5413a', me.x * W, me.y * H, ang, L);
      if (demo) mano(x, tr.x, tr.y + L * 0.3, L * 0.9, true);
    },
    pts: function (g) { return { pts: g.tot ? Math.round(clamp((g.on / g.tot) * 110, 0, 100)) : 0, raw: Math.round(g.pts) }; },
  };

  // ---------- El reproductor: avisa, enseña con la mano, juega y manda el resultado una sola vez ----------
  var mount = function (box, o) {
    var cv = box.querySelector('canvas'); var x = cv.getContext('2d'); var W = 0; var H = 0; var raf = 0; var alive = true;
    var cur = null; var sent = {}; var res = {};
    var size = function () { var r = cv.getBoundingClientRect(); var k = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * k); cv.height = Math.round(H * k); x.setTransform(k, 0, 0, k, 0, 0); };
    size(); window.addEventListener('resize', size);
    var pt = function (e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    var tNow = function () { return cur ? o.now() - cur.d.at : 0; };
    cv.onpointerdown = function (e) { e.preventDefault(); if (!cur || cur.done) return; var t = tNow(); if (t < 0 || t > cur.d.dur) return; var p = pt(e); var j = J[cur.d.tipo]; if (j.down) j.down(cur.g, p.x, p.y, t, W, H); snd('toque'); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* sigue */ } };
    cv.onpointermove = function (e) { if (!cur || cur.done) return; var t = tNow(); if (t < 0 || t > cur.d.dur) return; var j = J[cur.d.tipo]; if (j.move && (e.buttons || e.pointerType === 'touch')) { var p = pt(e); j.move(cur.g, p.x, p.y, t, W, H); } };
    var fin = function () {
      if (!cur || cur.done) return; cur.done = true; var d = cur.d; var r = J[d.tipo].pts(cur.g); r.pts = clamp(Math.round(r.pts || 0), 0, 100); res[d.n] = r.pts;
      if (sent[d.n]) return; sent[d.n] = 1; o.post(d.n, r.pts, r.ms, r.raw); snd(r.pts >= 50 ? 'bien' : 'mal');
      if (navigator.vibrate) { try { navigator.vibrate(r.pts >= 70 ? [40, 40, 40] : 60); } catch (er) { /* sigue */ } }
    };
    var frame = function () {
      if (!alive) return; raf = requestAnimationFrame(frame);
      var st = o.state(); var gp = (st && st.gp) || {}; var d = gp.des; var now = o.now(); var col = o.color();
      x.clearRect(0, 0, W, H);
      // llegó tarde (más de 0,8 s después del inicio): ese no lo juega y no manda nada
      if (d && (!cur || cur.d.n !== d.n)) { var j0 = J[d.tipo]; if (j0) { var late = !sent[d.n] && now - d.at > 800; cur = { d: d, g: j0.init(rndOf(d.semilla)), done: !!sent[d.n] || late, late: late }; } }
      if (cur && !d && !cur.done && now > cur.d.at + cur.d.dur) fin();
      var msg = ''; var sub = '';
      if (cur && now < cur.d.at + cur.d.dur + 2500 && J[cur.d.tipo]) {
        var j = J[cur.d.tipo]; j.color = col; var t = now - cur.d.at;
        if (!cur.late && !cur.avisado && t >= -1500) { cur.avisado = true; snd('aviso'); } // el aviso al empezar (1,5 s antes)
        if (t >= 0 && t <= cur.d.dur && !cur.done && j.tick) j.tick(cur.g, t, W, H);
        if (t > cur.d.dur && !cur.done) fin();
        var demo = t < 600;
        j.draw(x, cur.g, t < 0 ? Math.max(-1500, t) : t, W, H, demo);
        if (t < 0) { msg = '¡Prepárate! ' + Math.ceil(-t / 1000); sub = COMO[cur.d.tipo]; x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, W, H); }
        else if (!cur.done) { msg = cur.d.nombre || ''; sub = COMO[cur.d.tipo]; var left = Math.max(0, cur.d.dur - t); x.fillStyle = col; x.fillRect(0, H - 8, W * (left / cur.d.dur), 8); }
        else { msg = '¡Listo! ' + (res[cur.d.n] != null ? res[cur.d.n] + ' puntos' : ''); sub = 'Tu equipo suma batería con el resultado'; }
      } else {
        if (cur && !cur.fin) { cur.fin = true; if (!cur.late) snd('fin'); } // al cerrar el desafío
        var t2 = o.idle(x, W, H); msg = t2.msg; sub = t2.sub;
      }
      o.text(msg, sub);
    };
    raf = requestAnimationFrame(frame);
    return { stop: function () { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', size); }, juegos: J };
  };
  window.GPDes = { mount: mount, juegos: J, COMO: COMO, autoHoja: autoHoja, mano: mano };
}());
