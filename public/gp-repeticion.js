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
  // el letrero: «PHOTO FINISH» solo si el 2.º llegó a menos de 1,5 s; si no, «LLEGADA»
  var titulo = function (paso, foto) { return paso === 'momentos' ? 'MEJORES MOMENTOS' : paso === 'repe' ? (foto ? 'REPETICIÓN · PHOTO FINISH' : 'REPETICIÓN · LLEGADA') : ''; };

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
    for (var i = 0; i < n; i++) { var j = 1 + i * 4; out.push({ h: P.cars[i].h, d: a[j] + (b[j] - a[j]) * k, lat: a[j + 1] + (b[j + 1] - a[j + 1]) * k, v: a[j + 2] + (b[j + 2] - a[j + 2]) * k, tb: !!(k < 0.5 ? a[j + 3] : b[j + 3]) });
      var o = out[i]; o.ln = ((Math.max(-1, Math.min(1, o.lat)) + 1) / 2) * 3; o.dv = o.d; if (P._cr) { var A = lo * n + i; var B = hi * n + i; o.ln = P._cr.ln[A] + (P._cr.ln[B] - P._cr.ln[A]) * k; o.dv = o.d + P._cr.off[A] + (P._cr.off[B] - P._cr.off[A]) * k; }
    }
    return out;
  };
  // Los carriles de la repetición (Cote, 22 dic: 4 carriles, el auto del 90 % del carril; nunca encimados): en cada lectura, de
  // adelante hacia atrás, cada auto se queda en su carril si sigue cerca de su posición lateral, o toma el carril libre más
  // cercano; si los 4 están ocupados a su altura, se dibuja justo detrás del de su carril (pasa en la largada y al llegar, cuando
  // el servidor deja a todos en la misma distancia). Después se suaviza (0,5 s) para que el cambio de carril se vea como un giro.
  var carriles = function (P, K, geo, CL) {
    var fr = P.fr; var n = P.cars.length; var N = fr.length; var per = P.meta / P.laps;
    var nl = K.lanes(); var mid = K.laneRect(geo, K.lane(geo, (nl - 1) / 2)); var perim = 0; var q0 = K.pointAt(mid, 0);
    for (var f = 1; f <= 100; f++) { var q = K.pointAt(mid, f / 100); perim += Math.sqrt((q.x - q0.x) * (q.x - q0.x) + (q.y - q0.y) * (q.y - q0.y)); q0 = q; }
    var lenD = ((CL * 1.02) / Math.max(1, perim)) * per;
    var ln = new Float32Array(N * n); var off = new Float32Array(N * n); var prev = null;
    // después de cruzar la meta el servidor deja a cada auto quieto en la línea: en la repetición sigue de largo y frena (1,5 s),
    // así los que llegan no quedan en un montón sobre la meta
    var dx = new Float32Array(N * n);
    for (var c0 = 0; c0 < n; c0++) {
      var tf = -1; var vf = 0;
      for (var i0 = 0; i0 < N; i0++) {
        var d0 = fr[i0][1 + c0 * 4]; dx[i0 * n + c0] = d0;
        if (d0 < P.meta) { tf = -1; continue; }
        if (tf < 0) { tf = fr[i0][0]; var i1 = Math.max(0, i0 - 5); vf = fr[i0][0] > fr[i1][0] ? Math.max(0, (d0 - fr[i1][1 + c0 * 4]) / ((fr[i0][0] - fr[i1][0]) / 1000)) : 0; }
        dx[i0 * n + c0] = d0 + vf * 1.5 * (1 - Math.exp(-(fr[i0][0] - tf) / 1500));
      }
    }
    var cerca = function (d1, d2) { var c = ((d1 - d2) % per + per) % per; return Math.min(c, per - c) < lenD; };
    for (var i = 0; i < N; i++) {
      if (prev && fr[i][0] - fr[i - 1][0] > 600) prev = null;
      var orden = []; for (var c = 0; c < n; c++) orden.push(c);
      orden.sort(function (a, b) { return dx[i * n + b] - dx[i * n + a]; });
      var puestos = []; var cur = [];
      orden.forEach(function (c) {
        var d = dx[i * n + c]; var cont = K.laneOf(fr[i][2 + c * 4]);
        var pref = prev && Math.abs(cont - prev[c]) < 0.85 ? prev[c] : Math.round(cont);
        var cands = [pref]; for (var k = 0; k < nl; k++) if (k !== pref) cands.push(k);
        cands = [pref].concat(cands.slice(1).sort(function (a, b) { return Math.abs(a - cont) - Math.abs(b - cont); }));
        var libre = function (k, dv) { return !puestos.some(function (p) { return p.k === k && cerca(p.dv, dv); }); };
        var lane = -1; for (var x = 0; x < cands.length; x++) if (libre(cands[x], d)) { lane = cands[x]; break; }
        var dv = d;
        if (lane < 0) { lane = pref; for (var t = 0; t < n && !libre(lane, dv); t++) { var mn = dv; puestos.forEach(function (p) { if (p.k === lane && cerca(p.dv, dv)) mn = Math.min(mn, p.dv); }); dv = mn - lenD; } }
        puestos.push({ k: lane, dv: dv }); cur[c] = lane; ln[i * n + c] = lane; off[i * n + c] = dv - fr[i][1 + c * 4];
      });
      prev = cur;
    }
    // suavizado: promedio de las lecturas vecinas (±2) de la misma ventana
    var sl = new Float32Array(N * n); var so = new Float32Array(N * n);
    for (var i2 = 0; i2 < N; i2++) {
      for (var c2 = 0; c2 < n; c2++) {
        var sa = 0; var sb = 0; var m = 0;
        for (var j = -2; j <= 2; j++) { var u = i2 + j; if (u < 0 || u >= N || Math.abs(fr[u][0] - fr[i2][0]) > 450) continue; sa += ln[u * n + c2]; sb += off[u * n + c2]; m++; }
        sl[i2 * n + c2] = sa / m; so[i2 * n + c2] = Math.min(off[i2 * n + c2], sb / m);
      }
    }
    P._cr = { ln: sl, off: so };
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
    + '.gpre-slow{position:absolute;right:3vw;bottom:4vh;font:800 2.6vh/1 Manrope,Arial,sans-serif;background:rgba(0,0,0,.6);padding:.8vh 1.4vh;border-radius:.5vh;letter-spacing:.08em;display:none}'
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
    + '.gpre-cel{min-height:68vh;display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:1.4em;text-align:center}'
    + '.gpre-cel .gpre-mira{margin:0}.gpre-cel .gpre-mira b{font-size:3em}.gpre-cel .gpre-mira span{font-size:2em}'
    + '.gpre-pos{font:900 4.2em/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;color:var(--c,#f4bf5a);margin:0}.gpre-pos small{display:block;font:800 .3em/1.2 Manrope,Arial,sans-serif;color:#fff;letter-spacing:.14em;text-transform:uppercase;margin-bottom:.3em}'
    + '.gpre-dato{margin:0;font:700 1.15em/1.4 Manrope,Arial,sans-serif;color:#e6e3f0}.gpre-dato b{font:900 1.5em/1 "Big Shoulders Display","Arial Narrow",Impact,sans-serif;color:#fff;font-variant-numeric:tabular-nums}'
    + '.gpre-vr{display:inline-block;margin:0 auto;background:#f4c20d;color:#14121c;font:800 1.05em/1 Manrope,Arial,sans-serif;padding:.7em 1.1em;border-radius:.7em}'
    + '.gpre-bar{position:absolute;left:0;bottom:0;height:.7vh;background:#d8262d;width:0}';
  var css = function () { if (document.getElementById('gpre-css')) return; var el = document.createElement('style'); el.id = 'gpre-css'; el.textContent = CSS; document.head.appendChild(el); };

  // ---------- El dibujo de la repetición (2D: la pista y los autos de carrera-ui.js) ----------
  // dibujaRepe(L, E) dibuja UN cuadro. L = el lienzo de esa pantalla { cv, ctx, root, mode, mem } (mem: lo que el dibujo guarda
  // entre cuadros); E = lo que hay que mostrar: { P (los datos de /api/carrera/repe), st, paso, s (el tramo del guion: k, cam, h),
  // T (tramo con i y k), segs, r (hora de la carrera en ms), w (ms desde que empezó), autos [{ h, d, lat, v, tb, car }], en(r) (los
  // autos a otra hora) }. Para pasar al estadio 3D basta reemplazar window.GPRepe.dibujaRepe: el guion, los textos y la tabla no cambian.
  var dibujaRepe = function (L, E) {
    var K = KIT(); if (!K) return false;
    var M = L.mem; var root = L.root; var cv = L.cv; var ctx = L.ctx; var mode = L.mode; var P = E.P; var st = E.st;
    var W = root.clientWidth; var H = root.clientHeight; if (!W || !H) return false;
    var pista = K.pistaOf ? K.pistaOf(st) : 'noche'; var key = W + 'x' + H + ':' + (st && st.venue) + ':' + pista;
    if (M.key !== key) {
      M.key = key;
      M.dpr = Math.min(window.devicePixelRatio || 1, mode === 'gc' ? 1 : 2); var Q = mode === 'gc' ? 1.6 : 2;
      cv.width = Math.round(W * M.dpr); cv.height = Math.round(H * M.dpr);
      var g0 = K.geoFor(W, H, mode); g0.gp = true; g0.dpr = Q; M.geo = g0;
      var bg = M.bg || document.createElement('canvas'); M.bg = bg; var bctx = bg.getContext('2d');
      bg.width = Math.round(W * Q); bg.height = Math.round(H * Q); bctx.setTransform(Q, 0, 0, Q, 0, 0);
      // el centro de la pista (en vivo ahí van las tarjetas o la cámara del escenario): pasto cortado a franjas, como en un estadio
      var tk = document.createElement('canvas'); tk.width = bg.width; tk.height = bg.height; var tctx = tk.getContext('2d'); tctx.setTransform(Q, 0, 0, Q, 0, 0);
      K.drawTrack(tctx, g0, (st && st.venue) || 'kennedy', pista);
      bctx.fillStyle = '#17491f'; bctx.fillRect(0, 0, W, H);
      var sw = Math.max(30, W / 24); M.sw = sw; for (var i = 0; i * sw < W; i += 2) { bctx.fillStyle = 'rgba(255,255,255,.045)'; bctx.fillRect(i * sw, 0, sw, H); }
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.drawImage(tk, 0, 0); bctx.setTransform(Q, 0, 0, Q, 0, 0);
    }
    var geo = M.geo; var dpr = M.dpr; var CL = K.carL(geo);
    // cada auto en uno de los 4 carriles, sin encimarse (se calcula una vez por carrera; E.autos se vuelve a leer con los carriles)
    if (!P._cr) { carriles(P, K, geo, CL); E.autos = E.en(E.r) || []; }
    var place = function (x) { var f = (x.dv / P.meta) * P.laps; f -= Math.floor(f); return K.pointAt(K.laneRect(geo, K.lane(geo, x.ln)), f); };
    var meta = function () { var ml = K.meta(geo); var a = K.pointAt(K.laneRect(geo, ml[0]), 0); var b = K.pointAt(K.laneRect(geo, ml[1]), 0); return { a: a, b: b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    // lo que ocupa un auto dibujado alrededor de su punto (la hoja: 0,98 L de largo, las orejas hacia arriba)
    var EX = { l: CL * 0.52, r: CL * 0.52, u: CL * 0.7, d: CL * 0.38 };
    // el cuadro (en la pista) que encierra a los autos `hs` a la hora r, con todo su dibujo
    var cuadro = function (r, hs) {
      var e = E.en(r); if (!e) return null; var b = null;
      e.forEach(function (x) {
        if (hs.indexOf(x.h) < 0) return; var p = place(x);
        if (!b) b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
        b.x0 = Math.min(b.x0, p.x - EX.l); b.x1 = Math.max(b.x1, p.x + EX.r); b.y0 = Math.min(b.y0, p.y - EX.u); b.y1 = Math.max(b.y1, p.y + EX.d);
      });
      if (b) { b.x = (b.x0 + b.x1) / 2; b.y = (b.y0 + b.y1) / 2; }
      return b;
    };
    var lideres = function (r) { var e = E.en(r) || []; return e.slice().sort(function (a, b) { return b.d - a.d; }).slice(0, 2).map(function (x) { return x.h; }); };
    // La cámara: el centro, justo en el centro del cuadro de los autos del suceso (promedio corto de 0,2 s, sin adelantarse); el
    // acercamiento, el que deja ese cuadro entero con aire (8 % arriba y abajo, 10 % a los lados), más chico si hace falta: mejor
    // pequeño y completo que cortado. Con la meta (llegada y cámara lenta) se aleja hasta que también entre la bandera, sin mover
    // el centro (después del cruce la suelta de a poco). Si los demás autos del grupo caben con un acercamiento de 1,8 o más, también entran (sin moverse del centro).
    var ZMAX = mode === 'gc' ? 2.9 : 3.2; // (el auto del 90 % del carril es chico: se puede acercar más)
    var ajusta = function (c, x0, x1, y0, y1) { var hw = Math.max(c.x - x0, x1 - c.x, 1); var hh = Math.max(c.y - y0, y1 - c.y, 1); return Math.min((W * 0.4) / hw, (H * 0.42) / hh); };
    var camOf = function (s, r) {
      if (s.k === 'tabla') return { x: geo.W / 2, y: geo.H / 2, z: 1 };
      var hs = s.h && s.h.length ? s.h : lideres(r);
      var b = cuadro(r, hs); if (!b) return { x: geo.W / 2, y: geo.H / 2, z: 1 };
      var sx = 0; var sy = 0; var n = 0;
      [-100, 0, 100].forEach(function (k) { var q = k ? cuadro(r + k, hs) : b; if (q) { sx += q.x; sy += q.y; n++; } });
      var c = { x: sx / n, y: sy / n };
      c.x = Math.max(b.x - W * 0.03, Math.min(b.x + W * 0.03, c.x)); c.y = Math.max(b.y - H * 0.03, Math.min(b.y + H * 0.03, c.y));
      var z = ajusta(c, b.x0, b.x1, b.y0, b.y1);
      if (s.cam === 'meta' || s.cam === 'llega') {
        var m = meta(); var mg = CL * 0.5;
        var zm = Math.min(z, ajusta(c, Math.min(m.a.x, m.b.x) - mg, Math.max(m.a.x, m.b.x) + mg, Math.min(m.a.y, m.b.y) - CL * 0.9, Math.max(m.a.y, m.b.y) + mg));
        // ya cruzado el ganador, la cámara suelta la bandera de a poco (1,2 s) y vuelve a acercarse a los autos
        var tW = P.tabla[0] && P.tabla[0].ms != null ? P.tabla[0].ms : Infinity; var u = Math.max(0, Math.min(1, (r - tW - 600) / 1200));
        z = zm + (Math.min(z, ZMAX) - zm) * (u * u * (3 - 2 * u));
      } else {
        var todos = (E.en(r) || []).map(function (x) { return x.h; }); var g = cuadro(r, todos);
        var zg = g ? ajusta(c, g.x0, g.x1, g.y0, g.y1) : 0; if (zg >= 1.8) z = Math.min(z, zg);
      }
      c.z = Math.max(0.5, Math.min(ZMAX, z));
      return c;
    };
    var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
    var T = E.T; var s = E.s; var r = E.r;
    var c = camOf(s, r);
    // dentro de un mismo momento (o de la repetición), la cámara pasa de un tramo a otro en 0,7 s; entre momentos distintos, corte
    if (T.i) { var pv = E.segs[T.i - 1]; var t = (T.s.w1 - T.s.w0) * T.k / 700; if (t < 1 && (pv.lb || '') === (s.lb || '') && s.k !== 'tabla') { var c0 = camOf(pv, r); /* la cámara del tramo anterior, pero con los autos de ahora: el centro no se queda atrás */ var ee = ease(Math.max(0, t)); c = { x: c0.x + (c.x - c0.x) * ee, y: c0.y + (c.y - c0.y) * ee, z: c0.z + (c.z - c0.z) * ee }; } }
    // para la prueba (GPRepe mide): dónde quedan en la pantalla los autos y la meta, sin dibujar
    if (E.mide) { var scr = function (p) { return { x: (p.x - c.x) * c.z + W / 2, y: (p.y - c.y) * c.z + H / 2 }; }; return { c: c, W: W, H: H, meta: scr(meta()), metaA: scr(meta().a), metaB: scr(meta().b), pts: E.autos.map(function (x) { var q = scr(place(x)); q.h = x.h; return q; }) }; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
    // el pasto sigue más allá del dibujo de la pista, con las mismas franjas
    var vx0 = c.x - W / (2 * c.z) - 2; var vx1 = c.x + W / (2 * c.z) + 2; var vy0 = c.y - H / (2 * c.z) - 2; var vy1 = c.y + H / (2 * c.z) + 2;
    ctx.fillStyle = '#17491f'; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
    ctx.fillStyle = 'rgba(255,255,255,.045)'; for (var si = Math.floor(vx0 / M.sw); si * M.sw < vx1; si++) if (((si % 2) + 2) % 2 === 0) ctx.fillRect(si * M.sw, vy0, M.sw, vy1 - vy0);
    ctx.drawImage(M.bg, 0, 0, W, H);
    // la línea de la meta, encendida en la cámara lenta y en la foto
    if (s.cam === 'meta' || s.cam === 'llega') { var mm = meta(); ctx.save(); ctx.strokeStyle = s.k === 'foto' ? '#3ff0ff' : 'rgba(63,240,255,.8)'; ctx.shadowColor = '#3ff0ff'; ctx.shadowBlur = 12; ctx.lineWidth = Math.max(1.5, geo.lw * 0.05); ctx.beginPath(); ctx.moveTo(mm.a.x, mm.a.y); ctx.lineTo(mm.b.x, mm.b.y); ctx.stroke(); ctx.restore(); }
    // con la tabla en pantalla no van los autos (quedaban encimados en la recta): la pista sola, oscurecida
    if (s.k === 'tabla') { ctx.restore(); ctx.fillStyle = 'rgba(5,5,9,.55)'; ctx.fillRect(0, 0, W, H); return true; }
    var e2 = E.en(r + 80) || E.autos; var wpx = K.carW(geo);
    var drawn = E.autos.map(function (x, i) {
      var p = place(x); var q = place(e2[i] || x); var h = p.h; var dx = q.x - p.x; var dy = q.y - p.y;
      if (dx * dx + dy * dy > 0.25) { var hh = Math.atan2(dy, dx); var dd = Math.atan2(Math.sin(hh - p.h), Math.cos(hh - p.h)); h = p.h + Math.max(-0.5, Math.min(0.5, dd)); }
      return { x: x, p: p, h: h, car: x.car };
    });
    drawn.slice().sort(function (a, b) { return a.p.y - b.p.y; }).forEach(function (o) { // de atrás hacia adelante en la pantalla (la cámara mira inclinada)
      if (E.solo && E.solo.indexOf(o.x.h) < 0) return; // (solo en la prueba: dibuja únicamente esos autos)
      K.drawCar(ctx, o.p.x, o.p.y, o.h, K.carSprite(o.car.color, 0, wpx, Math.max(2, dpr), true), { glow: o.x.tb ? 1 : 0, turbo: o.x.tb });
    });
    if (K.metaSign) K.metaSign(ctx, geo); // el letrero META, encima de los autos: siempre se lee
    ctx.restore();
    // sin nombres sobre los autos (Cote, 22 dic): se reconocen por su color y su número; los nombres van solo en las tablas
    if (s.k === 'foto') { ctx.fillStyle = 'rgba(30,20,0,.12)'; ctx.fillRect(0, 0, W, H); }
    return true;
  };

  var mount = function (host, mode) {
    css();
    var root = document.createElement('div'); root.className = 'gpre'; root.setAttribute('data-gpre', mode);
    root.innerHTML = '<canvas></canvas><div class="gpre-flash"></div><div class="gpre-hd"><p class="gpre-tag"><i></i><span data-t></span></p><p class="gpre-lb" data-lb></p></div>'
      + '<div class="gpre-ts" data-ts></div><p class="gpre-foto" data-foto></p><p class="gpre-slow" data-slow>◀◀ CÁMARA LENTA</p><div class="gpre-tab" data-tab></div><i class="gpre-bar" data-bar></i>';
    document.body.appendChild(root); // encima de todo (el logo del local y el aviso de KRB Kids quedan debajo mientras dura)
    var cv = root.querySelector('canvas');
    var lienzo = { cv: cv, ctx: cv.getContext('2d'), root: root, mode: mode, mem: {} };
    var st = null; var P = null; var pid = ''; var raf = 0; var shown = false; var fijo = null;
    var txt = { t: '', lb: '', ts: '', foto: '', tab: '', slow: false, c: '' };
    var set1 = function (sel, key, html) { if (txt[key] === html) return; txt[key] = html; root.querySelector(sel).innerHTML = html; };
    var tabHTML = function () {
      var name = function (h) { var c = P.cars.filter(function (x) { return x.h === h; })[0]; return c ? c.name : ''; };
      return '<h2><small>' + escH(P.final ? 'La final' : 'Carrera ' + P.race) + ' · resultado oficial al milisegundo</small>Resultados</h2><ol>' + P.tabla.map(function (x) {
        return '<li class="' + (x.ms == null ? 'out' : '') + '" style="--c:' + x.color + '"><b>' + x.pos + '.º</b><span><b>' + escH(colorDe(x.hname)) + '</b>' + escH(name(x.h)) + '</span><em>' + escH(x.t) + '</em><small>' + (x.vr ? 'mejor vuelta ' + tiempo(x.vr) : '') + '</small></li>';
      }).join('') + '</ol>';
    };
    var hide = function () {
      if (!shown) return; shown = false; root.classList.remove('on'); cancelAnimationFrame(raf); raf = 0;
      // lo que estaba debajo (el resultado y el podio) vuelve a animarse desde el principio
      try { if (host.getAnimations) host.getAnimations({ subtree: true }).forEach(function (a) { if (!root.contains(a.effect && a.effect.target)) { a.cancel(); a.play(); } }); } catch (e) { /* navegadores antiguos: queda como estaba */ }
    };
    var armaE = function (paso, w) {
      var segs = paso === 'repe' ? P.repe : P.mom; var T = tramo(segs, w); var r = T.r;
      var conAuto = function (e) { if (e) e.forEach(function (x, i) { x.car = P.cars[i]; }); return e; };
      return { P: P, st: st, paso: paso, s: T.s, T: T, segs: segs, r: r, w: w, autos: conAuto(estado(P, r)) || [], en: function (t) { return conAuto(estado(P, t)); } };
    };
    var frame = function () {
      raf = 0; var K = KIT(); if (!K || !P || (!fijo && (!on(st) || P.id !== st.repe.id))) { hide(); return; }
      var w = fijo ? fijo.w : K.snow() - st.repe.at; var paso = fijo ? fijo.paso : st.repe.paso; var segs = paso === 'repe' ? P.repe : P.mom;
      if (w < 0 || !segs.length || w > segs[segs.length - 1].w1 + 400) { if (shown) hide(); raf = requestAnimationFrame(frame); return; }
      if (!shown) { shown = true; root.classList.add('on'); lienzo.mem.key = ''; }
      var E = armaE(paso, w); if (fijo && fijo.solo) E.solo = fijo.solo; var s = E.s; var r = E.r;
      if (!(window.GPRepe.dibujaRepe || dibujaRepe)(lienzo, E)) { raf = requestAnimationFrame(frame); return; }
      // la foto: un destello al congelarse
      var fl = root.querySelector('.gpre-flash'); fl.style.opacity = s.k === 'foto' ? String(Math.max(0, 0.85 - (w - s.w0) / 350)) : '0';
      // textos
      var lb = paso === 'momentos' && s.lb ? s.lb : ''; var lc = '';
      if (lb && s.h) { var cc = P.cars.filter(function (x) { return x.h === s.h[0]; })[0]; lc = cc ? cc.color : ''; }
      set1('[data-t]', 't', titulo(paso, P.foto));
      if (txt.lb !== lb || txt.c !== lc) { txt.lb = lb; txt.c = lc; var le = root.querySelector('[data-lb]'); le.textContent = lb; le.style.setProperty('--c', lc || '#f4bf5a'); le.style.animation = 'none'; void le.offsetWidth; le.style.animation = ''; }
      var slow = s.k === 'lento'; if (slow !== txt.slow) { txt.slow = slow; root.querySelector('[data-slow]').classList.toggle('on', slow); }
      // los tiempos de los que ya cruzaron (en la repetición), al milisegundo
      var ts = '';
      if (paso === 'repe' && s.k !== 'tabla') ts = P.tabla.filter(function (x) { return x.ms != null && x.ms <= r; }).map(function (x) { return '<p style="--c:' + x.color + '"><b>' + x.pos + '.º</b>' + escH(colorDe(x.hname)) + '<em>' + escH(x.t) + '</em></p>'; }).join('');
      set1('[data-ts]', 'ts', ts);
      var w0 = P.tabla[0]; var w1 = P.tabla[1];
      var foto = s.k === 'foto' && w0 ? '<small>' + (P.foto ? 'PHOTO FINISH' : 'LLEGADA') + '</small>' + escH(colorDe(w0.hname)) + ' · ' + escH(w0.t) + (P.foto && w1 && w1.gap != null ? ' · ' + escH(colorDe(w1.hname)) + ' ' + escH(w1.t) : '') : '';
      set1('[data-foto]', 'foto', foto); root.querySelector('[data-foto]').classList.toggle('on', !!foto);
      var tb = s.k === 'tabla' ? tabHTML() : ''; set1('[data-tab]', 'tab', tb); root.querySelector('[data-tab]').classList.toggle('on', !!tb);
      root.querySelector('[data-bar]').style.width = (Math.min(1, w / segs[segs.length - 1].w1) * 100).toFixed(2) + '%';
      raf = requestAnimationFrame(frame);
    };
    var api = {
      set: function (next) {
        st = next;
        if (!on(st)) { if (!fijo) hide(); return; }
        if (pid !== st.repe.id) { pid = st.repe.id; P = null; bajar(pid).then(function (d) { if (d && st && st.repe && d.id === st.repe.id) { P = d; lienzo.mem.key = ''; if (!raf) raf = requestAnimationFrame(frame); } }); }
        if (P && !raf) raf = requestAnimationFrame(frame);
      },
      stop: function () { cancelAnimationFrame(raf); raf = 0; if (root.parentNode) root.parentNode.removeChild(root); },
      el: root,
      // para la prueba: la cámara en el instante w (ms desde que empezó) de la repetición o de los mejores momentos
      mide: function (paso, w) { if (!P) return null; var E = armaE(paso, w); E.mide = true; var was = root.classList.contains('on'); root.classList.add('on'); var v = dibujaRepe(lienzo, E); if (!was) root.classList.remove('on'); return { s: E.s, r: E.r, v: v }; },
      datos: function () { return P; },
      ahora: function () { var K = KIT(); return fijo ? { paso: fijo.paso, w: fijo.w } : st && st.repe && K ? { paso: st.repe.paso, w: K.snow() - st.repe.at } : null; },
      // para la prueba y las capturas de revisión: deja quieto el cuadro w (null lo suelta)
      congela: function (paso, w, solo) { fijo = paso ? { paso: paso, w: w, solo: solo || null } : null; if (P && !raf) raf = requestAnimationFrame(frame); },
    };
    window.GPRepe.ultimo = api; // la última pantalla montada (para la prueba)
    return api;
  };

  // ---------- Celular: el público mira la pantalla; el piloto ve su resultado ----------
  var phone = function (st, me) {
    if (!on(st)) return '';
    var r = st.repe; var que = r.paso === 'momentos' ? 'Mejores momentos' : 'Repetición';
    var mine = me && me.rider ? r.tabla.filter(function (x) { return x.h === me.rider.horse; })[0] : null;
    var hs = st.horses || []; var hOf = function (h) { return hs.filter(function (x) { return x.horse === h; })[0] || {}; };
    var w = r.tabla[0]; var wh = w ? hOf(w.h) : {};
    css();
    var mira = '<div class="gpre-mira"><b>¡MIRA LA PANTALLA!</b><span>' + que + '</span></div>';
    if (mine) {
      var c = hOf(mine.h).color || '#fff';
      var dato = mine.ms != null ? 'Tu tiempo<br><b>' + tiempo(mine.ms) + '</b>' + (mine.pos > 1 && mine.gap != null ? '<br>+' + (mine.gap / 1000).toFixed(3) + ' s del 1.º' : '') : escH(mine.t === 'no llegó' ? 'No alcanzaste a cruzar la meta' : 'Te faltó ' + String(mine.t).replace('+', ''));
      return '<div class="gpre-cel"><p class="gpre-pos" style="--c:' + c + '"><small>' + (mine.ms != null ? '🏁 Llegaste' : '🏁 Tu puesto') + '</small>' + mine.pos + '.º</p>'
        + '<p class="gpre-dato">' + dato + '</p>'
        + (mine.vr ? '<p><span class="gpre-vr">Tu vuelta más rápida: ' + tiempo(mine.vr) + '</span></p>' : '') + mira + '</div>';
    }
    return '<div class="gpre-cel">' + mira
      + (w && wh.hname ? '<p class="gpre-pos" style="--c:' + wh.color + '"><small>🏆 Gana</small>' + escH(colorDe(wh.hname)) + '</p><p class="gpre-dato"><b>' + escH(w.t) + '</b></p>' : '') + '</div>';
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
    out.body = (r.paso ? '<p class="cr-now"><small>En pantalla</small><b>' + (r.paso === 'repe' ? (r.foto ? '🔁 Repetición · photo finish' : '🔁 Repetición · llegada') : '⭐ Mejores momentos') + '</b><span>' + (resto() ? 'quedan ' + resto() + ' s' : 'terminando') + (r.auto ? ' · después sigue sola' : '') + '</span></p>' : '')
      + '<p class="muted">⏱ ' + escH(tabla) + '</p>'
      + ((r.momentos || []).length ? '<p class="muted">⭐ ' + r.momentos.map(function (m) { return escH(m.lb); }).join(' · ') + '</p>' : '');
    return out;
  };

  window.GPRepe = { mount: mount, phone: phone, panel: panel, on: on, dibujaRepe: dibujaRepe, titulo: titulo, _t: { estado: estado, tramo: tramo, tiempo: tiempo } };
})();
