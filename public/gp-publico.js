/* global window, performance */
// /gps ronda 8: el público de las tribunas se mueve y saca fotos (Cote, 22 dic, mirando el GC: «se ve muy bacán… Quisiera que
// en el público, en las tribunas, hubieran destellos de luces, como que la gente se estuviera moviendo.»).
// Lo comparten la tribuna 3D (gp3d.js, en el shader de la gente) y las tribunas del tablero 2D (carrera-ui.js, drawStands):
//  - destellos al azar: flashes de cámara (blancos, ~90 ms) y linternas de celular (más largas, ~1,2 s);
//  - más seguidos en los momentos: la largada (al apagarse las luces), cada adelantamiento y la llegada (la emoción, 0..1,
//    sube de golpe y baja de a poco);
//  - la gente se mueve leve: con la emoción se para y levanta los brazos, y una ola suave da la vuelta al estadio.
// Liviano para el celular: nada se crea por cuadro. En 3D todo va en el shader de la gente (uniforms uEmo y uT, la misma
// malla instanciada: ni objetos ni llamadas a la tarjeta de video nuevas, ni luces de three.js); en 2D, la lista de personas
// se guarda una vez al dibujar las tribunas y cada cuadro se dibuja en lote (unas pocas llamadas, sean cuantos sean los
// destellos). La fórmula del azar es la misma en el shader y aquí (`destello`).
// Solo sintaxis de 2019 (lo revisa test/compat.test.js).
(function () {
  'use strict';
  // la emoción de cada momento: el pico, cuánto se mantiene y en cuánto baja a 0 (ms)
  var MOMENTOS = { largada: { pk: 1, hold: 2500, fade: 4500 }, adelanto: { pk: 0.55, hold: 700, fade: 2300 }, meta: { pk: 1, hold: 4000, fade: 7000 } };
  // el azar de los destellos (lo mismo en el shader de gp3d.js): por persona, en tramos de tiempo, una probabilidad que sube
  // con la emoción. Flash de cámara: tramos de 0,35 s, encendido el primer 25 % (~90 ms). Linterna: tramos de 1,6 s, el 75 %.
  var FL = { camT: 0.35, camOn: 0.25, camP0: 0.006, camP1: 0.12, telT: 1.6, telOn: 0.75, telP0: 0.012, telP1: 0.14 };
  var cur = null; var cuenta = { largada: 0, adelanto: 0, meta: 0 };
  var ahora = function () { return window.performance && performance.now ? performance.now() : Date.now(); };
  var nivel = function (t) {
    if (!cur) return 0; if (t == null) t = ahora(); var d = t - cur.at; if (d < 0) return 0;
    if (d <= cur.hold) return cur.pk; return Math.max(0, cur.pk * (1 - (d - cur.hold) / cur.fade));
  };
  var emocion = function (tipo, t) {
    var m = MOMENTOS[tipo]; if (!m) return false; if (t == null) t = ahora();
    cuenta[tipo] += 1; if (m.pk + 1e-6 < nivel(t)) return true; // ya más emocionados: sigue lo de antes
    cur = { pk: m.pk, hold: m.hold, fade: m.fade, at: t }; return true;
  };
  var hash = function (x) { var s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
  // ¿la persona de fase ph (0..1) tiene un destello a los tS segundos con emoción e? 0 nada, 1 flash de cámara, 2 linterna
  var destello = function (ph, tS, e) {
    var a = tS / FL.camT + ph * 53; var sc = Math.floor(a);
    if (a - sc < FL.camOn && hash(sc * 0.137 + ph * 91.7) < FL.camP0 + FL.camP1 * e) return 1;
    var b = tS / FL.telT + ph * 17; var sp = Math.floor(b);
    if (b - sp < FL.telOn && hash(sp * 0.311 + ph * 47.3) < FL.telP0 + FL.telP1 * e) return 2;
    return 0;
  };
  // Los momentos, leídos del estado que ya llega a las pantallas (st, el de la carrera; now, la hora del servidor):
  // la largada (now pasa st.run.start en la carrera), un cambio en el orden de la torre (st.gp.tab) y la llegada del 1.º
  // (alguien llega a st.meta o st.run.fin). Cada uno, una vez por carrera; los adelantamientos, a lo más uno cada 1,2 s.
  var memo = { k: '', lar: false, meta: false, ord: '', adAt: 0, tab: null };
  var momentos = function (st, now, t) {
    if (!st || st.phase !== 'race' || !st.run || !st.gp || st.gp.fase !== 'carrera') return null;
    if (t == null) t = ahora(); var k = String(st.gen) + ':' + String(st.race) + ':' + String(st.run.start);
    if (memo.k !== k) { memo.k = k; memo.lar = false; memo.meta = false; memo.ord = ''; memo.adAt = 0; memo.tab = null; }
    var out = null;
    if (!memo.lar && now >= st.run.start) { memo.lar = true; if (now - st.run.start < 3000) { emocion('largada', t); out = 'largada'; } }
    var M = st.meta || 0; var hs = st.horses || []; var llego = !!st.run.fin;
    for (var i = 0; i < hs.length && !llego; i++) if (M && (hs[i].d || 0) >= M) llego = true;
    if (!memo.meta && llego && memo.lar) { memo.meta = true; emocion('meta', t); out = 'meta'; }
    if (st.gp.tab && st.gp.tab !== memo.tab) { // el orden de la torre, solo cuando llega una tabla nueva (no en cada cuadro)
      memo.tab = st.gp.tab; var tab = st.gp.tab.slice().sort(function (a, b) { return a.pos - b.pos; }); var ord = tab.map(function (x) { return x.h; }).join(',');
      if (memo.lar && !memo.meta && memo.ord && ord && ord !== memo.ord && t - memo.adAt > 1200) { memo.adAt = t; emocion('adelanto', t); out = out || 'adelanto'; }
      if (ord) memo.ord = ord;
    }
    return out;
  };
  // ---- el tablero 2D: las personas que dibujó drawStands (x, y, hacia afuera, el alto de la fila), guardadas una vez ----
  var fans = null;
  var prep2D = function (g, list, rowH) { // list: [x, y, ox, oy, ...] en píxeles del tablero
    var n = list.length / 4; var a = new Float32Array(n * 6); var cx = g.W / 2; var cy = g.H / 2;
    for (var i = 0; i < n; i++) {
      a[i * 6] = list[i * 4]; a[i * 6 + 1] = list[i * 4 + 1]; a[i * 6 + 2] = list[i * 4 + 2]; a[i * 6 + 3] = list[i * 4 + 3];
      a[i * 6 + 4] = Math.atan2(list[i * 4 + 1] - cy, list[i * 4] - cx); a[i * 6 + 5] = hash(i * 1.618 + 0.5); // el ángulo (para la ola) y la fase
    }
    fans = { a: a, n: n, r: rowH, W: g.W, H: g.H, fl: new Int32Array(n), tl: new Int32Array(n) }; /* (fl, tl: los índices de los destellos, guardados aquí: nada nuevo por cuadro) */ g.fans = fans; return fans;
  };
  // un punto de luz en la mano (la linterna se mece un poco)
  var dot = function (ctx, F, idx, rad, tS) { var a = F.a; var r = F.r; var q = idx * 6; var sw = Math.sin(tS * 3 + a[q + 5] * 30) * r * 0.08; var xx = a[q] - a[q + 2] * r * 0.15 - a[q + 3] * sw; var yy = a[q + 1] - a[q + 3] * r * 0.15 + a[q + 2] * sw; ctx.moveTo(xx + rad, yy); ctx.arc(xx, yy, rad, 0, Math.PI * 2); };
  var ultimo = { flashes: 0, linternas: 0, brazos: 0, llamadas: 0 };
  // cada cuadro, sobre la capa de los autos y antes de ellos: brazos arriba (la ola y los que se paran), linternas y flashes,
  // en 4 trazos de lote como máximo
  var draw2D = function (ctx, g, t) {
    var F = g && g.fans; if (!F || !F.n || window.GPS_PUBLICO_OFF) { ultimo.flashes = 0; ultimo.linternas = 0; ultimo.brazos = 0; ultimo.llamadas = 0; return ultimo; }
    if (t == null) t = ahora(); var e = nivel(t); var tS = t / 1000; var a = F.a; var r = F.r; var nf = 0; var nl = 0; var nb = 0; var calls = 0;
    var ola = (tS * 0.55) % (Math.PI * 2) - Math.PI; var olaK = 0.5 + 0.5 * e; // la ola da la vuelta en ~11 s
    // 1) los brazos arriba, un solo trazo
    ctx.beginPath();
    for (var i = 0; i < F.n; i++) {
      var o = i * 6; var ph = a[o + 5]; var da = a[o + 4] - ola; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      var w = Math.abs(da) < 0.22 ? (1 - Math.abs(da) / 0.22) * olaK : 0;
      var se = e > ((ph * 5.77) % 1) * 1.1 && ((ph * 9.13) % 1) > 0.45 ? 1 : 0; // con la emoción, se para y levanta los brazos
      var up = Math.max(w, se * (0.65 + 0.35 * Math.sin(tS * 5 + ph * 40))); if (up < 0.3) continue;
      var x = a[o]; var y = a[o + 1]; var ox = a[o + 2]; var oy = a[o + 3]; var px = -oy; var py = ox; var L = r * (0.35 + 0.35 * up);
      ctx.moveTo(x + px * r * 0.22, y + py * r * 0.22); ctx.lineTo(x + px * r * 0.34 - ox * L, y + py * r * 0.34 - oy * L);
      ctx.moveTo(x - px * r * 0.22, y - py * r * 0.22); ctx.lineTo(x - px * r * 0.34 - ox * L, y - py * r * 0.34 - oy * L); nb++;
    }
    if (nb) { ctx.save(); ctx.strokeStyle = 'rgba(244,206,170,.95)'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.lineCap = 'round'; ctx.stroke(); ctx.restore(); calls++; }
    // 2) linternas y flashes: los puntos en dos trazos y el halo de los flashes en uno, con luz que suma
    var fl = F.fl; var tl = F.tl;
    for (var j = 0; j < F.n; j++) { var d = destello(a[j * 6 + 5], tS, e); if (d === 1) fl[nf++] = j; else if (d === 2) tl[nl++] = j; } if (!nf && !nl) { ultimo.flashes = 0; ultimo.linternas = 0; ultimo.brazos = nb; ultimo.llamadas = calls; return ultimo; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (nl) { ctx.beginPath(); for (var k1 = 0; k1 < nl; k1++) dot(ctx, F, tl[k1], Math.max(1, r * 0.17), tS); ctx.fillStyle = 'rgba(214,232,255,.9)'; ctx.fill(); calls++; }
    if (nf) {
      ctx.beginPath(); for (var k2 = 0; k2 < nf; k2++) dot(ctx, F, fl[k2], Math.max(2, r * 0.75), tS); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill(); calls++;
      ctx.beginPath(); for (var k3 = 0; k3 < nf; k3++) dot(ctx, F, fl[k3], Math.max(1.2, r * 0.3), tS); ctx.fillStyle = '#ffffff'; ctx.fill(); calls++;
    }
    ctx.restore();
    ultimo.flashes = nf; ultimo.linternas = nl; ultimo.brazos = nb; ultimo.llamadas = calls; return ultimo;
  };
  window.GPSPublico = { MOMENTOS: MOMENTOS, FL: FL, nivel: nivel, emocion: emocion, destello: destello, momentos: momentos, prep2D: prep2D, draw2D: draw2D, cuenta: cuenta, ultimo: ultimo, hash: hash };
  window.gpsPublicoEmocion = function (tipo) { return emocion(tipo); }; // la función chica para avisar un momento a mano
})();
