// Grand Prix: REPETICIÓN del photo finish y MEJORES MOMENTOS (Cote, 22 dic, por Code 0). Reglas y datos: gp-repeticion.js
// (servidor) y docs/gran-premio.md. Aquí, lo que se ve:
//   - en la tele (#/carrera) y en el GC de OBS: a pantalla completa, la carrera repetida con la misma pista y los mismos
//     autos (los de carrera-ui.js, por window.GPRepeKit), al mismo tiempo en las dos (el reloj del servidor: `repe.at`);
//     cámara lenta y foto en el cruce de la meta, el rótulo de cada momento y, al final, la tabla con milisegundos;
//   - en el celular del público «¡MIRA LA PANTALLA! Repetición» y en el del piloto, su resultado;
//   - en el panel del animador, los botones «Repetición», «Mejores momentos» y «Volver al vivo».
// Solo sintaxis de 2019 (Chrome antiguo de los decodificadores).
(function () {
  var KIT = function () { return window.GPRepeKit || null; };
  var escH = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var colorDe = function (hname) { return String(hname || '').replace(/^Equipo /, ''); };
  var tiempo = function (ms) { var t = Math.max(0, Math.round(ms)); var m = Math.floor(t / 60000); var s = ((t % 60000) / 1000).toFixed(3); return m + ':' + (s.length < 6 ? '0' + s : s); };
  var on = function (st) { return !!(st && st.repe && st.repe.ok && st.repe.paso); };
  var TIT = { repe: 'REPETICIÓN · PHOTO FINISH', momentos: 'MEJORES MOMENTOS' };

  // Lo que manda el servidor, una vez por carrera
  var cache = {};
  var bajar = function (id) {
    if (!cache[id]) cache[id] = fetch('/api/carrera/repe?id=' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return cache[id];
  };
  // El estado de los autos a la hora r de la carrera (ms desde la largada): entre dos lecturas, en línea recta
  var estado = function (P, r) {
    var fr = P.fr; var n = P.cars.length; var lo = 0; var hi = fr.length - 1;
    if (!fr.length) return null;
    if (r <= fr[0][0]) hi = 0; else if (r >= fr[hi][0]) lo = hi; else { while (hi - lo > 1) { var m = (lo + hi) >> 1; if (fr[m][0] <= r) lo = m; else hi = m; } }
    var a = fr[lo]; var b = fr[hi]; var k = b[0] > a[0] ? Math.max(0, Math.min(1, (r - a[0]) / (b[0] - a[0]))) : 0;
    if (b[0] - a[0] > 600) k = 0; // un salto entre ventanas: sin inventar el medio
    var out = [];
    for (var i = 0; i < n; i++) { var j = 1 + i * 4; out.push({ h: P.cars[i].h, d: a[j] + (b[j] - a[j]) * k, lat: a[j + 1] + (b[j + 1] - a[j + 1]) * k, v: a[j + 2] + (b[j + 2] - a[j + 2]) * k, tb: !!(k < 0.5 ? a[j + 3] : b[j + 3]) }); }
    return out;
  };
  // El tramo del guion a la hora w (ms desde `at`) y la hora de la carrera que muestra
  var tramo = function (segs, w) {
    for (var i = 0; i < segs.length; i++) { var s = segs[i]; if (w < s.w1 || i === segs.length - 1) { var k = s.w1 > s.w0 ? Math.max(0, Math.min(1, (w - s.w0) / (s.w1 - s.w0))) : 0; return { i: i, s: s, r: s.r0 + (s.r1 - s.r0) * k, k: k }; } }
    return null;
  };

  // ---------- Pantalla completa (tele y GC) ----------
  var CSS = '.gpre{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:#07070b;overflow:hidden;display:none;font-family:Manrope,Arial,sans-serif;color:#fff}'
    + '.gpre.on{display:block}.gpre canvas{position:absolute;top:0;left:0;width:100%;height:100%}'
    + '.gpre-hd{position:absolute;top:3.2vh;left:3vw;right:3vw;display:flex;align-items:flex-start;gap:2vw;pointer-events:none}'
    + '.gpre-tag{background:#d8262d;color:#fff;font:900 3.6vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;letter-spacing:.06em;padding:1.1vh 1.6vh 1vh;border-radius:.6vh;box-shadow:0 .6vh 2vh rgba(0,0,0,.5);white-space:nowrap}'
    + '.gpre-tag i{display:inline-block;width:1.6vh;height:1.6vh;border-radius:50%;background:#fff;margin-right:1.1vh;vertical-align:.25vh;animation:gpreRec 1s steps(2) infinite}'
    + '@keyframes gpreRec{50%{opacity:.15}}'
    + '.gpre-lb{font:800 4.4vh/1.1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;background:rgba(8,8,14,.78);border-left:1vh solid var(--c,#f4bf5a);padding:1vh 2vh;border-radius:.6vh;max-width:62vw;animation:gpreIn .45s ease-out}'
    + '.gpre-lb:empty{display:none}'
    + '@keyframes gpreIn{from{opacity:0;transform:translateX(-3vw)}to{opacity:1;transform:none}}'
    + '.gpre-slow{position:absolute;left:3vw;bottom:4vh;font:800 2.6vh/1 Manrope,Arial,sans-serif;background:rgba(0,0,0,.6);padding:.8vh 1.4vh;border-radius:.5vh;letter-spacing:.08em;display:none}'
    + '.gpre-slow.on{display:block}'
    + '.gpre-ts{position:absolute;right:3vw;top:14vh;display:flex;flex-direction:column;gap:.8vh;pointer-events:none}'
    + '.gpre-ts p{margin:0;display:flex;align-items:center;gap:1.2vh;background:rgba(8,8,14,.82);border-left:.9vh solid var(--c);padding:.8vh 1.6vh;border-radius:.5vh;font:800 3.4vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;animation:gpreIn .35s ease-out}'
    + '.gpre-ts p b{min-width:4.4vh}.gpre-ts p em{font-style:normal;font-variant-numeric:tabular-nums;color:#f4bf5a;margin-left:auto;padding-left:2vh}'
    + '.gpre-foto{position:absolute;left:0;right:0;top:15vh;text-align:center;font:900 6vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;text-shadow:0 .4vh 1.6vh #000;display:none}'
    + '.gpre-foto.on{display:block}.gpre-foto small{display:block;font:800 2.6vh/1.4 Manrope,Arial,sans-serif;letter-spacing:.2em;color:#f4bf5a}'
    + '.gpre-flash{position:absolute;top:0;left:0;right:0;bottom:0;background:#fff;opacity:0;pointer-events:none}'
    + '.gpre-tab{position:absolute;top:13vh;left:50%;transform:translateX(-50%);width:86vw;max-width:150vh;display:none;background:rgba(8,8,14,.9);border-radius:1.4vh;padding:2.4vh 3vh 2vh;box-shadow:0 2vh 6vh rgba(0,0,0,.6);animation:gpreUp .5s ease-out}'
    + '.gpre-tab.on{display:block}@keyframes gpreUp{from{opacity:0;transform:translate(-50%,4vh)}to{opacity:1;transform:translate(-50%,0)}}'
    + '.gpre-tab h2{margin:0 0 1.6vh;font:900 4.6vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;letter-spacing:.04em}.gpre-tab h2 small{display:block;font:700 2.2vh/1.6 Manrope,Arial,sans-serif;color:#b9b6c8;letter-spacing:.12em;text-transform:uppercase}'
    + '.gpre-tab ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:1vh}'
    + '.gpre-tab li{display:grid;grid-template-columns:7vh 1fr auto auto;align-items:center;gap:2vh;background:rgba(255,255,255,.06);border-left:1.1vh solid var(--c);border-radius:.6vh;padding:1.2vh 2vh;font:800 4vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif}'
    + '.gpre-tab li.out{opacity:.55}.gpre-tab li span{font:700 2.6vh/1.2 Manrope,Arial,sans-serif;color:#d9d6e6}.gpre-tab li span b{color:var(--c);font:900 3.4vh/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;margin-right:1.2vh}'
    + '.gpre-tab li em{font-style:normal;font-variant-numeric:tabular-nums;color:#f4bf5a}.gpre-tab li small{font:700 2.1vh/1 Manrope,Arial,sans-serif;color:#b9b6c8;font-variant-numeric:tabular-nums}'
    + '.gpre-mira{text-align:center;margin:1.2em 0 .6em;animation:gpreLat 1.2s ease-in-out infinite}.gpre-mira b{display:block;font:900 2.6em/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;letter-spacing:.02em}.gpre-mira span{display:block;margin-top:.25em;font:800 1.7em/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;color:#f4bf5a;letter-spacing:.06em;text-transform:uppercase}'
    + '@keyframes gpreLat{50%{transform:scale(1.05)}}'
    + '.gpre-bar{position:absolute;left:0;bottom:0;height:.7vh;background:#d8262d;width:0}';
  var css = function () { if (document.getElementById('gpre-css')) return; var el = document.createElement('style'); el.id = 'gpre-css'; el.textContent = CSS; document.head.appendChild(el); };

  var mount = function (host, mode) {
    css();
    var root = document.createElement('div'); root.className = 'gpre'; root.setAttribute('data-gpre', mode);
    root.innerHTML = '<canvas></canvas><div class="gpre-flash"></div><div class="gpre-hd"><p class="gpre-tag"><i></i><span data-t></span></p><p class="gpre-lb" data-lb></p></div>'
      + '<div class="gpre-ts" data-ts></div><p class="gpre-foto" data-foto></p><p class="gpre-slow" data-slow>◀◀ CÁMARA LENTA</p><div class="gpre-tab" data-tab></div><i class="gpre-bar" data-bar></i>';
    document.body.appendChild(root); // encima de todo (el logo del local y el aviso de KRB Kids quedan debajo mientras dura)
    var cv = root.querySelector('canvas'); var ctx = cv.getContext('2d');
    var bg = document.createElement('canvas'); var bctx = bg.getContext('2d');
    var st = null; var P = null; var pid = ''; var raf = 0; var shown = false; var geo = null; var gkey = ''; var dpr = 1; var Q = 2;
    var txt = { t: '', lb: '', ts: '', foto: '', tab: '', slow: false, c: '' };
    var set1 = function (sel, key, html) { if (txt[key] === html) return; txt[key] = html; root.querySelector(sel).innerHTML = html; };
    var size = function () {
      var K = KIT(); var W = root.clientWidth; var H = root.clientHeight; if (!K || !W || !H) return false;
      var pista = st && K.pistaOf ? K.pistaOf(st) : 'noche'; var key = W + 'x' + H + ':' + (st && st.venue) + ':' + pista;
      if (key === gkey) return true; gkey = key;
      dpr = Math.min(window.devicePixelRatio || 1, mode === 'gc' ? 1 : 2); Q = mode === 'gc' ? 1.6 : 2;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      geo = K.geoFor(W, H, mode); geo.gp = true; geo.dpr = Q;
      bg.width = Math.round(W * Q); bg.height = Math.round(H * Q); bctx.setTransform(Q, 0, 0, Q, 0, 0);
      // el centro de la pista (en vivo ahí van las tarjetas o la cámara del escenario): pasto cortado a franjas, como en un estadio
      var tk = document.createElement('canvas'); tk.width = bg.width; tk.height = bg.height; var tctx = tk.getContext('2d'); tctx.setTransform(Q, 0, 0, Q, 0, 0);
      K.drawTrack(tctx, geo, (st && st.venue) || 'kennedy', pista);
      var gr = bctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1d5a2a'); gr.addColorStop(1, '#123d1c'); bctx.fillStyle = gr; bctx.fillRect(0, 0, W, H);
      var sw = Math.max(30, W / 24); for (var i = 0; i * sw < W; i += 2) { bctx.fillStyle = 'rgba(255,255,255,.045)'; bctx.fillRect(i * sw, 0, sw, H); }
      var vg = bctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.6); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); bctx.fillStyle = vg; bctx.fillRect(0, 0, W, H);
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.drawImage(tk, 0, 0); bctx.setTransform(Q, 0, 0, Q, 0, 0);
      return true;
    };
    // dónde va un auto en la pantalla (como `gpPlace` de carrera-ui.js): lo que avanzó y, de lado, su `lat`
    var lanes = function (lat) { return 2 + Math.max(-1.05, Math.min(1.05, lat || 0)) * (2.5 - (0.8 * 5) / 6 - 0.05); };
    var place = function (x) {
      var K = KIT(); var f = (x.d / P.meta) * P.laps; f -= Math.floor(f);
      return K.pointAt(K.laneRect(geo, lanes(x.lat)), f);
    };
    var meta = function () { var K = KIT(); var a = K.pointAt(K.laneRect(geo, -0.45), 0); var b = K.pointAt(K.laneRect(geo, 4.45), 0); return { a: a, b: b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    // La cámara: 'lider' sigue a los dos primeros (promedio de 1 s, sin saltos), 'meta' la línea de llegada, 'foco' los autos del momento
    var punta = function (r) {
      var sx = 0; var sy = 0; var n = 0;
      for (var k = -2; k <= 2; k++) {
        var e = estado(P, r + k * 250); if (!e) continue;
        e.sort(function (a, b) { return b.d - a.d; });
        for (var i = 0; i < Math.min(2, e.length); i++) { var p = place(e[i]); sx += p.x; sy += p.y; n++; }
      }
      return n ? { x: sx / n, y: sy / n } : { x: geo.W / 2, y: geo.H / 2 };
    };
    var foco = function (r, hs) {
      var sx = 0; var sy = 0; var n = 0;
      for (var k = -2; k <= 2; k++) { var e = estado(P, r + k * 200); if (!e) continue; for (var i = 0; i < e.length; i++) if (hs.indexOf(e[i].h) >= 0) { var p = place(e[i]); sx += p.x; sy += p.y; n++; } }
      return n ? { x: sx / n, y: sy / n } : punta(r);
    };
    var camOf = function (s, r) {
      var big = mode === 'gc' ? 1.25 : 1.35;
      if (s.k === 'tabla') return { x: geo.W / 2, y: geo.H / 2, z: 1 };
      if (s.cam === 'meta') { var m = meta(); return { x: m.x, y: m.y - geo.T * 0.6, z: 2.1 }; }
      if (s.cam === 'foco' && s.h) { var f = foco(r, s.h); return { x: f.x, y: f.y, z: 1.8 }; }
      var p = punta(r); return { x: p.x, y: p.y, z: big };
    };
    var clamp = function (c) { var hw = geo.W / (2 * c.z); var hh = geo.H / (2 * c.z); return { x: Math.max(hw, Math.min(geo.W - hw, c.x)), y: Math.max(hh, Math.min(geo.H - hh, c.y)), z: c.z }; };
    var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
    var cam = function (segs, T) {
      var c = clamp(camOf(T.s, T.r)); if (!T.i) return c;
      var t = (T.s.w0 + (T.s.w1 - T.s.w0) * T.k - T.s.w0) / 700; if (t >= 1) return c;
      var pv = segs[T.i - 1]; var c0 = clamp(camOf(pv, pv.r1)); var e = ease(Math.max(0, t));
      return { x: c0.x + (c.x - c0.x) * e, y: c0.y + (c.y - c0.y) * e, z: c0.z + (c.z - c0.z) * e };
    };
    var tabHTML = function () {
      var name = function (h) { var c = P.cars.filter(function (x) { return x.h === h; })[0]; return c ? c.name : ''; };
      return '<h2><small>' + escH(P.final ? 'La final' : 'Carrera ' + P.race) + ' · resultado oficial al milisegundo</small>Resultados</h2><ol>' + P.tabla.map(function (x) {
        return '<li class="' + (x.out ? 'out' : '') + '" style="--c:' + x.color + '"><b>' + x.pos + '.º</b><span><b>' + escH(colorDe(x.hname)) + '</b>' + escH(name(x.h)) + '</span><em>' + escH(x.t) + '</em><small>' + (x.vr ? 'mejor vuelta ' + tiempo(x.vr) : '') + '</small></li>';
      }).join('') + '</ol>';
    };
    var hide = function () {
      if (!shown) return; shown = false; root.classList.remove('on'); cancelAnimationFrame(raf); raf = 0;
      // lo que estaba debajo (el resultado y el podio) vuelve a animarse desde el principio
      try { if (host.getAnimations) host.getAnimations({ subtree: true }).forEach(function (a) { if (!root.contains(a.effect && a.effect.target)) { a.cancel(); a.play(); } }); } catch (e) { /* navegadores antiguos: queda como estaba */ }
    };
    var frame = function () {
      raf = 0; var K = KIT(); if (!on(st) || !P || P.id !== st.repe.id || !K) { hide(); return; }
      var w = K.snow() - st.repe.at; var segs = st.repe.paso === 'repe' ? P.repe : P.mom;
      if (w < 0 || !segs.length || w > segs[segs.length - 1].w1 + 400) { if (shown) hide(); raf = requestAnimationFrame(frame); return; }
      if (!shown) { shown = true; root.classList.add('on'); gkey = ''; }
      if (!size()) { raf = requestAnimationFrame(frame); return; }
      var T = tramo(segs, w); var s = T.s; var r = T.r; var c = cam(segs, T);
      var W = geo.W; var H = geo.H;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
      ctx.drawImage(bg, 0, 0, W, H);
      var e = estado(P, r) || []; var e2 = estado(P, r + 80) || e;
      var wpx = ((geo.T / 3) * 0.92 * 32) / 34;
      var drawn = e.map(function (x, i) {
        var p = place(x); var q = place(e2[i]); var h = p.h; var dx = q.x - p.x; var dy = q.y - p.y;
        if (dx * dx + dy * dy > 0.25) { var hh = Math.atan2(dy, dx); var dd = Math.atan2(Math.sin(hh - p.h), Math.cos(hh - p.h)); h = p.h + Math.max(-0.5, Math.min(0.5, dd)); }
        return { x: x, p: p, h: h, car: P.cars[i] };
      });
      // la línea de la meta, encendida en la cámara lenta y en la foto
      if (s.cam === 'meta') { var m = meta(); ctx.save(); ctx.strokeStyle = s.k === 'foto' ? '#3ff0ff' : 'rgba(63,240,255,.8)'; ctx.shadowColor = '#3ff0ff'; ctx.shadowBlur = 12; ctx.lineWidth = Math.max(1.5, geo.lw * 0.05); ctx.beginPath(); ctx.moveTo(m.a.x, m.a.y); ctx.lineTo(m.b.x, m.b.y); ctx.stroke(); ctx.restore(); }
      drawn.slice().sort(function (a, b) { return a.x.d - b.x.d; }).forEach(function (o) {
        K.drawCar(ctx, o.p.x, o.p.y, o.h, K.carSprite(o.car.color, 0, wpx, Math.max(2, dpr), true), { glow: o.x.tb ? 1 : 0, turbo: o.x.tb });
      });
      ctx.restore();
      // los nombres, en la pantalla (sin agrandarse con la cámara)
      var px = Math.max(12, geo.lw * 0.62 * Math.min(1.5, c.z));
      drawn.forEach(function (o) {
        var sx = (o.p.x - c.x) * c.z + W / 2; var sy = (o.p.y - c.y) * c.z + H / 2; if (sx < -50 || sy < -50 || sx > W + 50 || sy > H + 50) return;
        var L = ((geo.T / 3) * 0.92 * 32 / 34) * 2.5 * c.z;
        K.drawTag(ctx, sx, sy + L * 0.45 + px * 0.7, K.soloNombre(o.car.name) || colorDe(o.car.hname), o.car.color, px, {});
      });
      // la foto: un destello al congelarse
      var fl = root.querySelector('.gpre-flash'); fl.style.opacity = s.k === 'foto' ? String(Math.max(0, 0.85 - (w - s.w0) / 350)) : '0';
      if (s.k === 'foto') { ctx.fillStyle = 'rgba(30,20,0,.12)'; ctx.fillRect(0, 0, W, H); }
      // textos
      var paso = st.repe.paso; var lb = paso === 'momentos' && s.lb ? s.lb : ''; var lc = '';
      if (lb && s.h) { var cc = P.cars.filter(function (x) { return x.h === s.h[0]; })[0]; lc = cc ? cc.color : ''; }
      set1('[data-t]', 't', TIT[paso] || '');
      if (txt.lb !== lb || txt.c !== lc) { txt.lb = lb; txt.c = lc; var le = root.querySelector('[data-lb]'); le.textContent = lb; le.style.setProperty('--c', lc || '#f4bf5a'); le.style.animation = 'none'; void le.offsetWidth; le.style.animation = ''; }
      var slow = s.k === 'lento'; if (slow !== txt.slow) { txt.slow = slow; root.querySelector('[data-slow]').classList.toggle('on', slow); }
      // los tiempos de los que ya cruzaron (en la repetición), al milisegundo
      var ts = '';
      if (paso === 'repe' && s.k !== 'tabla') ts = P.tabla.filter(function (x) { return x.ms != null && x.ms <= r; }).map(function (x) { return '<p style="--c:' + x.color + '"><b>' + x.pos + '.º</b>' + escH(colorDe(x.hname)) + '<em>' + escH(x.t) + '</em></p>'; }).join('');
      set1('[data-ts]', 'ts', ts);
      var w0 = P.tabla[0]; var w1 = P.tabla[1];
      var foto = s.k === 'foto' && w0 ? '<small>PHOTO FINISH</small>' + escH(colorDe(w0.hname)) + ' · ' + escH(w0.t) + (w1 && w1.gap != null && w1.gap < 1500 ? ' · ' + escH(colorDe(w1.hname)) + ' ' + escH(w1.t) : '') : '';
      set1('[data-foto]', 'foto', foto); root.querySelector('[data-foto]').classList.toggle('on', !!foto);
      var tb = s.k === 'tabla' ? tabHTML() : ''; set1('[data-tab]', 'tab', tb); root.querySelector('[data-tab]').classList.toggle('on', !!tb);
      if (s.k === 'tabla') { ctx.fillStyle = 'rgba(5,5,9,.55)'; ctx.fillRect(0, 0, W, H); }
      root.querySelector('[data-bar]').style.width = (Math.min(1, w / segs[segs.length - 1].w1) * 100).toFixed(2) + '%';
      raf = requestAnimationFrame(frame);
    };
    return {
      set: function (next) {
        st = next;
        if (!on(st)) { hide(); return; }
        if (pid !== st.repe.id) { pid = st.repe.id; P = null; bajar(pid).then(function (d) { if (d && st && st.repe && d.id === st.repe.id) { P = d; gkey = ''; if (!raf) raf = requestAnimationFrame(frame); } }); }
        if (P && !raf) raf = requestAnimationFrame(frame);
      },
      stop: function () { cancelAnimationFrame(raf); raf = 0; if (root.parentNode) root.parentNode.removeChild(root); },
      el: root,
    };
  };

  // ---------- Celular: el público mira la pantalla; el piloto ve su resultado ----------
  var phone = function (st, me) {
    if (!on(st)) return '';
    var r = st.repe; var que = r.paso === 'momentos' ? 'Mejores momentos' : 'Repetición';
    var mine = me && me.rider ? r.tabla.filter(function (x) { return x.h === me.rider.horse; })[0] : null;
    var hs = st.horses || []; var hOf = function (h) { return hs.filter(function (x) { return x.horse === h; })[0] || {}; };
    var w = r.tabla[0]; var wh = w ? hOf(w.h) : {};
    css();
    if (mine) {
      var c = hOf(mine.h).color || '#fff';
      return '<div class="pvote-win" style="--c:' + c + '">🏁 Llegaste ' + mine.pos + '.º<small>' + (mine.ms != null ? 'Tu tiempo: <b>' + tiempo(mine.ms) + '</b>' + (mine.pos > 1 && mine.gap != null ? ' (+' + (mine.gap / 1000).toFixed(3) + ' s)' : '') : (mine.out ? 'Quedas fuera de la próxima carrera' : 'No alcanzaste a cruzar la meta')) + '</small></div>'
        + (mine.vr ? '<p class="pep-hint">Tu vuelta más rápida: <b>' + tiempo(mine.vr) + '</b></p>' : '')
        + '<div class="gpre-mira"><b>¡MIRA LA PANTALLA!</b><span>' + que + '</span></div>';
    }
    css();
    return '<div class="gpre-mira"><b>¡MIRA LA PANTALLA!</b><span>' + que + '</span></div>'
      + (w && wh.hname ? '<div class="pvote-win" style="--c:' + wh.color + '">🏆 Gana ' + escH(colorDe(wh.hname)) + '<small>' + escH(w.t) + '</small></div>' : '');
  };

  // ---------- Panel del animador ----------
  var panel = function (st, step) {
    var r = st && st.repe; if (!r || !r.ok) return null;
    var sinPaso = String(step || '').replace(/primary big paso/g, 'big');
    var resto = function () { return Math.max(0, Math.ceil(((r.at || 0) + (r.dur || 0) - (r.now || Date.now())) / 1000)); };
    var b = function (x, t, cls) { return '<button type="button" class="' + (cls || 'big') + '" data-cr="' + x + '">' + t + '</button>'; };
    var out = { step: '', body: '' };
    if (r.paso === 'repe') out.step = b('momentos', '⏭ Mejores momentos', 'primary big paso') + b('vivo', '📺 Volver al vivo') + sinPaso;
    else if (r.paso === 'momentos') out.step = b('vivo', '📺 Volver al vivo', 'primary big paso') + b('repe', '🔁 Repetición') + sinPaso;
    else out.step = (step || '') + b('repe', '🔁 Repetición') + b('momentos', '⭐ Mejores momentos');
    var tabla = (r.tabla || []).map(function (x) { var h = (st.horses || []).filter(function (y) { return y.horse === x.h; })[0] || {}; return x.pos + '.º ' + colorDe(h.hname) + ' ' + x.t; }).join(' · ');
    out.body = (r.paso ? '<p class="cr-now"><small>En pantalla</small><b>' + (r.paso === 'repe' ? '🔁 Repetición · photo finish' : '⭐ Mejores momentos') + '</b><span>' + (resto() ? 'quedan ' + resto() + ' s' : 'terminando') + (r.auto ? ' · después sigue sola' : '') + '</span></p>' : '')
      + '<p class="muted">⏱ ' + escH(tabla) + '</p>'
      + ((r.momentos || []).length ? '<p class="muted">⭐ ' + r.momentos.map(function (m) { return escH(m.lb); }).join(' · ') + '</p>' : '');
    return out;
  };

  window.GPRepe = { mount: mount, phone: phone, panel: panel, on: on, _t: { estado: estado, tramo: tramo, tiempo: tiempo } };
})();
