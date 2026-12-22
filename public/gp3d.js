// Grand Prix: la vista a bordo en 3D (three.js, public/vendor/three.min.js). La carga carrera-ui.js solo en el celular del
// piloto y en el recuadro «a bordo» de la pantalla grande, y solo con el modo Grand Prix.
// Cote, 20 dic, probando el Grand Prix: «la vista tiene que ser mucho mejor. Desde el celular. Mucho mejor.» / «yo te pedí que
// fuera como parecido a iRacing. Y se parece más a un juego de los años 70 o 80.» / «Pero prefiero aspirar más lejos.» / «el
// auto de adentro pareciera que estuviera volando… Tiene que ir mucho más ras de suelo. Y tiene que ser mucho más chico en la
// visualización.» / «se tiene que ver las tribunas, como que se van cargando a medida que vais pasando.» / «el horizonte no se
// vaya cargando en sí mismo, sino que ya esté precargado» / «no sirve que la cámara parezca que estuviera como a 15 metros de
// altura».
// El óvalo es el mismo de la pantalla grande (la forma la da carrera-ui.js con `path`), con peralte en las curvas. Todo el
// escenario (pista, muro, rejas, tribunas con gente, horizonte) se arma de una vez al crear la vista, antes de la largada:
// nada aparece de a poco. La cámara va donde van los ojos del piloto de un Fórmula 3 (0,94 m sobre el asfalto, detrás del
// halo, 78° de ancho): abajo se ven la nariz, las ruedas delanteras, el halo y el volante, chicos, como en iRacing.
// Desde el 20 dic (decisión 5 de Cote): adentro de un autito chocador competitivo, capot plano, ruedas afuera, sin halo y
// una vista más amplia (52° de alto).
// Solo sintaxis de 2019 (lo revisa test/compat.test.js).
(function () {
  'use strict';
  // Medidas del experto en simracing del consejo (20 dic): la vuelta de 625 m (1 unidad = 4,17 m, así 16 = 240 km/h como
  // dice el indicador con GP_KMH 15), carriles de 2,6 m («algo más ancho que un auto», Cote), ojos a 0,80 m, 42° de alto
  // (unos 68° de ancho), neblina de 450 a 2200 m y nada que se repita cada menos de 6 m (a 30 cuadros por segundo el auto
  // avanza 2,2 m por cuadro y lo que se repite parece ir hacia atrás).
  var GW = 640; var GH = 360; var MW = 320; var MH = 64; var SW = 90; var SH = 50; // la vista principal y, debajo, los espejos (se dibujan dados vuelta)
  // Autos chicos en una pista amplia (Cote, 21 dic, con la imagen aprobada del estadio: «autos chicos y pista amplia»): 17 m
  // de ancho (antes 13) para un autito de 2,5 m
  var HW = 8.5; // el medio ancho de la pista
  var N = 1500; // puntos por vuelta
  var EYE = 0.80; // la altura de los ojos del piloto sobre el asfalto (m)
  var EYE_A = 1.42; // en el autito chocador aprobado (gp-auto3d.js, achicado a 0,6, con el conejo a 1,2): los ojos del conejo (0,95 + 1,2 × 1,21 = 2,4 del modelo × 0,6)
  // El volante y las manos del conejo (Cote, 21 dic: «la vista que tiene el conejo con sus manitos sobre el manubrio»): el
  // volante a 0,66 m de los ojos, 0,24 m más abajo (cae en el cuarto de abajo de la vista, sin tapar la pista ni las luces)
  var VOL_Y = EYE_A - 0.24; var VOL_Z = -0.44; var VOL_R = 0.125;
  var BANK_C = 15 * Math.PI / 180; var BANK_R = 3 * Math.PI / 180; // el peralte en la curva y en la recta
  var WALL = HW + 0.35; // el muro SAFER, justo afuera de la pista
  var APW = 7; var APT = Math.tan(3 * Math.PI / 180); var Y0 = APW * APT; // el apron de adentro: 7 m con 3° de peralte
  var D2R = Math.PI / 180;

  // Las medidas del estadio en UN solo objeto (Cote vía Code 0, 22 dic: «todo sale del plano maestro»): cuando esté el plano
  // (window.GP_PLANO, rama gp-plano), lo de su `escena` reemplaza estos valores, sin tocar el resto. La línea central (la
  // forma del óvalo) no está aquí: la da carrera-ui.js con `path` (la misma de la tele 2D), y con el plano, el plano.
  // Pista de 5 carriles de 2,6 m = 13 m (medio ancho 6,5), auto de 2 m, gente de 1,70 m sentada (1,3 m sobre el escalón).
  var ESCENA = {
    medioAncho: 6.5, medioAnchoAbordo: 8.5, autoLargo: 2.0, genteSentada: 1.3,
    pianoAncho: 1.3, pianoAlto: 0.09, barreraOff: 1.5, barreraAlto: 0.9, barreraGrueso: 0.35,
    letreroAncho: 6.2, letreroAlto: 1.15, letreroCada: 7, letreroAltura: 1.75,
    dronAltura: 48, dronLente: 46, dronArriba: 0.12, dronGiro: 2.5,
  };
  function escena(o) { var m = {}; var k; for (k in ESCENA) m[k] = ESCENA[k]; var pl = o.plano || window.GP_PLANO; var e = pl && pl.escena; if (e) for (k in e) if (Object.prototype.hasOwnProperty.call(m, k) && typeof e[k] === 'number') m[k] = e[k]; return m; }

  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function create(o) {
    var T = window.THREE; if (!T) throw new Error('sin three.js');
    var TRACK_M = o.trackM || 625;
    // La toma de estadio de la tele (ronda 2, 22 dic: «TELE = el óvalo aprobado»): o.estadio con o.w x o.h; una cámara alta y
    // en ángulo, como la imagen aprobada, con los 5 autos donde los pone la tele (estadio(), más abajo)
    var EST = !!o.estadio; var CW = EST ? o.w || 1280 : GW; var CH = EST ? o.h || 720 : GH + MH;
    // Una sola escala realista en el estadio (Cote, 22 dic: auto de unos 2 m, conejo de 1,5 m con orejas, gente de 1,70 m,
    // pista de 13 m de ancho): las medidas de ESCENA (a bordo, el medio ancho sigue en 8,5)
    var EM = escena(o); var HW = EST ? EM.medioAncho : EM.medioAnchoAbordo; var WALL = HW + 0.35;
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    // a 1,5 veces la resolución (Cote, 21 dic: «todo se ve muy pixelado… como los videojuegos de los 80»); un celular lento vuelve a 1 (setQ)
    var Q = o.q || (EST ? 1 : 1.5); R.setPixelRatio(Q); R.setSize(CW, CH, false); R.autoClear = true;
    var scene = new T.Scene();
    var FOG = new T.Color('#c4d3e0'); scene.fog = new T.Fog(FOG, 450, 2200); scene.background = FOG;
    var hemi = new T.HemisphereLight(0xdfeeff, 0x4a5a3a, 0.75); scene.add(hemi);
    var sun = new T.DirectionalLight(0xfff1d6, 0.75); sun.position.set(-300, 420, 200); scene.add(sun);

    // ---- la forma del óvalo (la misma de la pantalla grande) ----
    var raw = []; var i; var j;
    for (i = 0; i < N; i++) raw.push(o.path(i / N));
    var cx = 0; var cy = 0; raw.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= N; cy /= N;
    var per = 0; for (i = 0; i < N; i++) { var a0 = raw[i]; var b0 = raw[(i + 1) % N]; per += Math.hypot(b0.x - a0.x, b0.y - a0.y); }
    var sc = TRACK_M / per;
    var kr = []; for (i = 0; i < N; i++) kr.push(o.curve(i / N));
    var K = []; for (i = 0; i < N; i++) { var s0 = 0; for (j = -45; j <= 45; j++) s0 += kr[(i + j + N) % N]; K.push(s0 / 91); } // el peralte entra de a poco
    var PX = []; var PZ = []; var HX = []; var HZ = []; var TB = [];
    for (i = 0; i < N; i++) { var p = raw[i]; PX.push((p.x - cx) * sc); PZ.push((p.y - cy) * sc); HX.push(Math.cos(p.h)); HZ.push(Math.sin(p.h)); TB.push(Math.tan(BANK_R + (BANK_C - BANK_R) * K[i])); }
    // un punto de la pista: i = muestra (puede ser fraccionaria), off = metros a la derecha del centro (afuera +)
    var tmp = { x: 0, y: 0, z: 0 };
    function hAt(ii, off) { // la altura del piso: el pasto a 0, el apron sube 3° y la pista sube con su peralte
      if (off < -HW - APW) return 0; if (off < -HW) return (off + HW + APW) * APT;
      var oo = Math.min(off, WALL + 0.5); return Y0 + (oo + HW) * TB[ii];
    }
    function at(ii, off, dy) {
      var k = ((Math.round(ii) % N) + N) % N; var rx = -HZ[k]; var rz = HX[k];
      tmp.x = PX[k] + rx * off; tmp.z = PZ[k] + rz * off; tmp.y = hAt(k, off) + (dy || 0); return tmp;
    }
    // una cinta a lo largo de la pista: para cada muestra, dos puntos (a y b) dados por (off, dy)
    function ribbon(i0, i1, step, A, B, vTile, colA) {
      var pos = []; var uv = []; var col = []; var idx = []; var n = 0; var s = 0; var last = null;
      for (var ii = i0; ii <= i1; ii += step) {
        var a = A(ii); var b = B(ii); var pa = at(ii, a[0], a[1]); var ax = pa.x; var ay = pa.y; var az = pa.z; var pb = at(ii, b[0], b[1]);
        if (last) s += Math.hypot(ax - last[0], az - last[2]); last = [ax, ay, az];
        pos.push(ax, ay, az, pb.x, pb.y, pb.z); uv.push(0, s / vTile, 1, s / vTile);
        if (colA) { var c = colA(ii); col.push(c[0], c[1], c[2], c[0], c[1], c[2]); }
        if (n) idx.push((n - 1) * 2, (n - 1) * 2 + 1, n * 2, (n - 1) * 2 + 1, n * 2 + 1, n * 2);
        n++;
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (colA) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function mergeAll(list, withCol) { // juntar varias geometrías (posición, normal y, si hay, color) en una
      var pos = []; var nor = []; var col = [];
      list.forEach(function (g) { var gg = g.index ? g.toNonIndexed() : g; if (!gg.attributes.normal) gg.computeVertexNormals(); Array.prototype.push.apply(pos, gg.attributes.position.array); Array.prototype.push.apply(nor, gg.attributes.normal.array); if (withCol) Array.prototype.push.apply(col, gg.attributes.color.array); g.dispose(); });
      var m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (withCol) m.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return m;
    }
    var ANI = Math.min(16, R.capabilities.getMaxAnisotropy());
    function cnv(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.anisotropy = ANI; return t; }
    function uScale(g, k) { var u = g.attributes.uv; for (var q = 0; q < u.count; q++) u.setX(q, u.getX(q) * k); return g; }
    function rep(t) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; return t; }
    var lam = function (c, extra) { var m = new T.MeshLambertMaterial({ color: c }); if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; }); return m; };
    var keep = []; // todo lo que hay que soltar al final
    function add(g, m) { var me = new T.Mesh(g, m); me.matrixAutoUpdate = false; me.updateMatrix(); scene.add(me); keep.push(g, m); return me; }

    // ---- el cielo y el horizonte (fijos desde el principio) ----
    var skyG = new T.SphereGeometry(1600, 24, 12); var skyC = [];
    var cTop = new T.Color('#2f6db8'); var cMid = new T.Color('#86b4e0'); var cHor = new T.Color('#e8e2d2');
    for (i = 0; i < skyG.attributes.position.count; i++) {
      var yy = skyG.attributes.position.getY(i) / 1600; var c1 = new T.Color();
      if (yy > 0.25) c1.copy(cMid).lerp(cTop, Math.min(1, (yy - 0.25) / 0.6)); else c1.copy(cHor).lerp(cMid, Math.max(0, yy) / 0.25);
      skyC.push(c1.r, c1.g, c1.b);
    }
    skyG.setAttribute('color', new T.Float32BufferAttribute(skyC, 3));
    var skyM = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }); add(skyG, skyM);
    var horT = cnv(2048, 256, function (x, w, h) {
      var r1 = rnd(7); x.clearRect(0, 0, w, h);
      x.fillStyle = '#9fb1c4'; x.beginPath(); x.moveTo(0, h); for (var q = 0; q <= w; q += 16) x.lineTo(q, h * 0.42 + Math.sin(q * 0.006) * 30 + Math.sin(q * 0.019) * 14); x.lineTo(w, h); x.fill(); // los cerros de lejos
      x.fillStyle = '#8a9cb0'; for (var b = 0; b < 140; b++) { var bx = r1() * w; var bw = 10 + r1() * 26; var bh = 20 + r1() * r1() * 110; x.fillRect(bx, h * 0.86 - bh, bw, bh + 40); } // la ciudad
      x.fillStyle = '#5d7058'; x.beginPath(); x.moveTo(0, h); for (q = 0; q <= w; q += 6) x.lineTo(q, h * 0.82 - r1() * 12); x.lineTo(w, h); x.fill(); // los árboles
    });
    horT.wrapS = T.RepeatWrapping; horT.repeat.x = 3;
    var hor = add(new T.CylinderGeometry(1300, 1300, 260, 48, 1, true), new T.MeshBasicMaterial({ map: horT, transparent: true, side: T.BackSide, fog: false, depthWrite: false }));
    hor.position.y = 100; hor.updateMatrix();
    // el pasto
    var grassT = rep(cnv(256, 256, function (x, w, h) { var r1 = rnd(3); x.fillStyle = '#3fae3a'; x.fillRect(0, 0, w, h); for (var q = 0; q < 2500; q++) { x.fillStyle = r1() > 0.5 ? 'rgba(20,90,20,.22)' : 'rgba(170,235,110,.20)'; x.fillRect(r1() * w, r1() * h, 2, 2); } })); // verde vivo (Cote, 21 dic: «Me encanta que haya pasto»)
    grassT.repeat.set(220, 220);
    var ground = add(new T.PlaneGeometry(3000, 3000), EST ? lam('#14161d') : lam('#ffffff', { map: grassT })); ground.rotation.x = -Math.PI / 2; ground.position.y = EST ? -0.6 : -0.06; ground.updateMatrix(); // en el estadio de la tele, afuera es la noche (la ciudad oscura)

    // ---- la pista ----
    var asphC = document.createElement('canvas'); asphC.width = 256; asphC.height = 512; var asphT = rep(new T.CanvasTexture(asphC)); asphT.anisotropy = ANI;
    var kerbC = document.createElement('canvas'); kerbC.width = 8; kerbC.height = 64; var kerbT = rep(new T.CanvasTexture(kerbC));
    var pistaKey = '';
    function pista(P, key) { // los colores de la pista de esta carrera (los mismos de la pantalla grande)
      if (key === pistaKey) return; pistaKey = key;
      var x = asphC.getContext('2d'); var w = 256; var h = 512; var r1 = rnd(11);
      var gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, P.a[2]); gr.addColorStop(0.5, P.a[0]); gr.addColorStop(1, P.a[1]); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      for (var q = 0; q < 9000; q++) { x.fillStyle = P.grano[q % 2]; x.fillRect(r1() * w, r1() * h, 1 + r1() * 1.5, 1 + r1() * 1.5); }
      for (q = 0; q < 5; q++) { x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(w * (0.1 + 0.2 * q) - 9, 0, 18, h); } // la huella de goma de cada carril
      var lc = P.hoyos ? P.linea : 'rgba(255,255,255,.85)';
      x.fillStyle = lc; if (P.noche) { for (var l3 = 1; l3 < 3; l3++) x.fillRect((w * l3) / 3 - 2, 0, 4, h * 0.5); } else for (var l = 1; l < 5; l++) x.fillRect(w * 0.2 * l - 2, 0, 4, h * 0.5); // los 5 carriles, a trazos (Grand Prix de noche: 3 carriles, decisión 2 de Cote)
      // Grand Prix (decisión 4 de Cote, 20 dic): de noche, con el cielo oscuro y la pista bajo los focos
      var night = !!P.noche; var sky0 = night ? '#0b0f22' : '#c4d3e0'; scene.fog.color.set(sky0); scene.background = scene.fog.color;
      skyM.color.set(night ? '#20263f' : '#ffffff'); hor.material.color.set(night ? '#2a3150' : '#ffffff'); hemi.intensity = night ? 0.5 : 0.75; sun.intensity = night ? 0.55 : 0.75; sun.color.set(night ? 0xfff6e0 : 0xfff1d6);
      x.fillStyle = '#f2d23a'; x.fillRect(3, 0, 5, h); x.fillStyle = P.borde; x.fillRect(w - 8, 0, 5, h); // los bordes
      if (P.hoyos) { for (q = 0; q < 6; q++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(r1() * w, r1() * h, 6 + r1() * 6, 4 + r1() * 4, 0, 0, 7); x.fill(); } }
      asphT.needsUpdate = true;
      var k = kerbC.getContext('2d'); k.fillStyle = '#f6f4ee'; k.fillRect(0, 0, 8, 64); k.fillStyle = '#e3141c'; k.fillRect(0, 0, 8, 32); kerbT.needsUpdate = true; // a bordo, siempre rojo y blanco (Cote, 21 dic)
      edgeM.color.set(P.a[1]);
    }
    var edgeM = lam('#383a41');
    add(ribbon(0, N, 1, function () { return [-HW, 0]; }, function () { return [HW, 0]; }, 24), lam('#ffffff', { map: asphT })); // los trazos: 12 m y 12 m
    add(ribbon(0, N, 2, function () { return [HW, 0]; }, function () { return [WALL - 0.3, 0]; }, 24), edgeM);
    add(ribbon(0, N, 2, function () { return [WALL - 0.3, 0.005]; }, function () { return [WALL, 0.005]; }, 24), lam('#f4f4f4')); // la línea blanca de 0,3 m pegada al muro
    // el detalle del asfalto: grano y manchas de goma, que se repite cada 2 m (encima, multiplicando)
    var detT = rep(cnv(128, 128, function (x, w, h) {
      var r1 = rnd(21); x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (var q = 0; q < 2600; q++) { var g = 150 + Math.floor(r1() * 105); x.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; x.fillRect(r1() * w, r1() * h, 1 + r1() * 1.5, 1 + r1() * 1.5); }
      for (q = 0; q < 7; q++) { x.fillStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.ellipse(r1() * w, r1() * h, 10 + r1() * 22, 6 + r1() * 12, r1() * 3, 0, 7); x.fill(); }
    }));
    add(uScale(ribbon(0, N, 1, function () { return [-HW, 0.004]; }, function () { return [WALL - 0.3, 0.004]; }, 2), (WALL - 0.3 + HW) / 2),
      new T.MeshBasicMaterial({ map: detT, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    // el apron de adentro, con 3° de peralte: una franja de pasto verde vivo (Cote, 21 dic, con la imagen de referencia)
    var apT = grassT.clone(); apT.needsUpdate = true; apT.repeat.set(1, 1); keep.push(apT);
    add(uScale(ribbon(0, N, 2, function () { return [-HW - APW, 0.01]; }, function () { return [-HW, 0.0]; }, 6), 1.2), lam('#ffffff', { map: apT }));
    // los pianos de adentro en las curvas
    var runs = []; var on0 = -1; for (i = 0; i <= N; i++) { var cur = i < N && kr[i] > 0.5; if (cur && on0 < 0) on0 = i; if (!cur && on0 >= 0) { runs.push([on0, i - 1]); on0 = -1; } }
    var kerbM = lam('#ffffff', { map: kerbT, polygonOffset: true, polygonOffsetFactor: -2 });
    // la barrera de neumáticos apilados en las curvas, al borde de la franja de pasto (imagen de referencia, 21 dic): una pila
    // de 3 cada 0,9 m, todas en una sola geometría
    if (!EST) { var tyL = []; var tyG = new T.CylinderGeometry(0.42, 0.42, 0.95, 10, 1, true); var accT = 0; var pvT = null;
      for (i = 0; i < N; i++) { if (kr[i] <= 0.5) { pvT = null; continue; } var tq = at(i, -HW - APW + 0.6, 0); var tx = tq.x; var ty = tq.y; var tz = tq.z; if (pvT) accT += Math.hypot(tx - pvT[0], tz - pvT[1]); pvT = [tx, tz]; if (accT >= 0.9) { accT = 0; tyL.push(tyG.clone().translate(tx, ty + 0.47, tz)); } }
      tyG.dispose(); if (tyL.length) add(mergeAll(tyL), lam('#16171b')); }
    if (EST) runs = [[0, N]]; // en el estadio, los pianos rojos y blancos en toda la vuelta, como la imagen aprobada
    runs.forEach(function (r) { add(ribbon(r[0], r[1], 1, function () { return [EST ? -HW - EM.pianoAncho : -HW - 1.2, EST ? EM.pianoAlto : 0.03]; }, function () { return [-HW + 0.1, EST ? 0.012 : 0.03]; }, 6), kerbM); }); // 3 m por color
    // En el estadio (Cote, 22 dic: «no tienen que ser así como que fueran una cuneta, sino como en degradé hacia la pista»): el
    // piano plano con una rampa suave que baja hasta el asfalto (arriba), y la barrera baja roja y blanca en todo el borde de
    // adentro (Cote: «tiene que haber una barrera en el borde interior de la pista, no puede estar abierto el pasto»)
    if (EST) {
      var ibT = rep(cnv(64, 64, function (x) { x.fillStyle = '#f2f2f4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d9161e'; x.fillRect(0, 0, 32, 64); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(62, 0, 2, 64); x.fillRect(30, 0, 2, 64); }));
      var ibM = lam('#ffffff', { map: ibT, side: T.DoubleSide });
      var bA = -HW - EM.barreraOff; var bB = bA - EM.barreraGrueso; var bH = EM.barreraAlto;
      add(ribbon(0, N, 1, function () { return [bA, bH]; }, function () { return [bA, -0.1]; }, 4), ibM); // la cara que mira a la pista (bloques de 2 m)
      add(ribbon(0, N, 1, function () { return [bB, bH]; }, function () { return [bA, bH]; }, 4), lam('#c8ccd2')); // el borde de arriba
      add(ribbon(0, N, 1, function () { return [bB, -0.1]; }, function () { return [bB, bH]; }, 4), ibM); // la cara del pasto
    }
    var inner = []; for (i = 0; i < N; i += 6) { var pi0 = at(i, EST ? -HW - APW + 0.05 : -HW - APW - 22, 0); inner.push(new T.Vector2(pi0.x, -pi0.z)); }
    // el centro del óvalo: pasto (imagen aprobada del estadio, 21 dic; antes morado) con «GRAND PRIX» pintado, leído desde la recta
    var inT = grassT.clone(); inT.needsUpdate = true; inT.repeat.set(1 / 12, 1 / 12); keep.push(inT);
    if (EST) { // en el estadio, el pasto cortado a franjas claras y oscuras, como la imagen aprobada (franjas de 8 m)
      inT = rep(cnv(256, 256, function (x, w, h) { var r1 = rnd(4); for (var q = 0; q < 8; q++) { x.fillStyle = q % 2 ? '#3a9e35' : '#49b542'; x.fillRect(q * w / 8, 0, w / 8, h); } for (q = 0; q < 3000; q++) { x.fillStyle = r1() > 0.5 ? 'rgba(20,80,20,.18)' : 'rgba(170,235,110,.14)'; x.fillRect(r1() * w, r1() * h, 2, 2); } }));
      inT.repeat.set(1 / 64, 1 / 64); keep.push(inT);
    }
    var inG = new T.ShapeGeometry(new T.Shape(inner)); var inM = add(inG, lam('#ffffff', { map: inT })); inM.rotation.x = -Math.PI / 2; inM.position.y = 0.01; inM.updateMatrix();
    var gpT = cnv(2048, 400, function (x, w, h) {
      x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 300px "Arial Black", Arial, Helvetica, sans-serif';
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('GRAND PRIX', w / 2, h / 2 + 10, w * 0.96);
    });
    var gpTx = add(new T.PlaneGeometry(64, 12.5), new T.MeshLambertMaterial({ map: gpT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    { var g0 = at(Math.round(0.035 * N), -HW - APW - 44, 0); var fx0 = HZ[Math.round(0.035 * N)]; var fz0 = -HX[Math.round(0.035 * N)]; // hacia adentro, desde la recta
      gpTx.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); gpTx.rotation.y = Math.atan2(-fx0, -fz0); gpTx.position.set(g0.x, 0.03, g0.z); gpTx.updateMatrix(); gpTx.visible = !EST; } // en el estadio, el centro solo pasto (como la imagen)
    // la meta a cuadros y el pórtico
    var chkT = rep(cnv(64, 64, function (x) { for (var a = 0; a < 8; a++) for (var b = 0; b < 8; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; x.fillRect(a * 8, b * 8, 8, 8); } }));
    var chkG = ribbon(0, 3, 1, function () { return [-HW, 0.02]; }, function () { return [HW, 0.02]; }, 2); var uvs = chkG.attributes.uv; for (i = 0; i < uvs.count; i++) uvs.setX(i, uvs.getX(i) * 9);
    add(chkG, lam('#ffffff', { map: chkT, polygonOffset: true, polygonOffsetFactor: -3 }));
    var poleM = lam('#3a3d47');
    [-HW - 1.5, WALL + 1.2].forEach(function (off) { var pp = at(0, off, 0); var pole = add(new T.BoxGeometry(0.5, 9, 0.5), poleM); pole.position.set(pp.x, pp.y + 4.5, pp.z); pole.updateMatrix(); pole.visible = !EST; });
    var gA = at(0, -HW - 1.5, 0); var gAx = gA.x; var gAz = gA.z; var gB = at(0, WALL + 1.2, 0); var span = Math.hypot(gB.x - gAx, gB.z - gAz);
    var beam = add(new T.BoxGeometry(span, 1.6, 0.6), lam('#ffffff', { map: chkT })); beam.position.set((gAx + gB.x) / 2, 8.4, (gAz + gB.z) / 2); beam.rotation.y = -Math.atan2(gB.z - gAz, gB.x - gAx); beam.updateMatrix(); beam.visible = !EST; // en el estadio, sin pórtico (como la imagen: la meta a cuadros en el piso)
    // las 5 luces rojas de la largada (consejo, 21 dic): un panel negro colgado del pórtico, sobre el medio de la pista; se
    // encienden una por segundo y se apagan juntas en el «¡ya!» (S.luces = cuántas van encendidas, lo da carrera-ui.js)
    var luzOff = new T.MeshBasicMaterial({ color: 0x2a0606 }); var luzOn = new T.MeshBasicMaterial({ color: 0xff2a1a }); keep.push(luzOff, luzOn);
    var lzG = new T.Group(); var lc = at(0, 0, 0); lzG.position.set(lc.x, 6.1, lc.z); lzG.rotation.y = beam.rotation.y; scene.add(lzG); lzG.visible = !EST;
    var lzP = new T.Mesh(new T.BoxGeometry(8, 2, 0.4), lam('#121318')); lzG.add(lzP); keep.push(lzP.geometry);
    var lzH = new T.Mesh(new T.BoxGeometry(0.3, 1.6, 0.3), poleM); lzH.position.set(0, 1.6, 0); lzG.add(lzH); keep.push(lzH.geometry); // la barra que lo cuelga del pórtico
    var lzS = new T.SphereGeometry(0.62, 16, 10); keep.push(lzS); var luces = [];
    for (i = 0; i < 5; i++) { var lz = new T.Mesh(lzS, luzOff); lz.position.set((i - 2) * 1.5, 0, 0); lzG.add(lz); luces.push(lz); }
    luces[0].material = luzOn; var lucesN = -1; // encendida al compilar: el material ya queda listo antes de la largada
    function setLuces(n) { n = Math.max(0, Math.min(5, n || 0)); if (n === lucesN) return; lucesN = n; for (var q = 0; q < 5; q++) luces[q].material = q < n ? luzOn : luzOff; }
    // la calle de boxes en la recta de la meta: pared de 1 m, su asfalto y conos a la entrada y a la salida
    var PIT = -HW - APW - 2; var pA = Math.round(0.905 * N); var pB = Math.round(0.095 * N) + N;
    if (!EST) { // en la toma de estadio, el centro es todo pasto (como la imagen aprobada): sin boxes
    add(ribbon(pA, pB, 2, function () { return [PIT, 1]; }, function () { return [PIT, 0]; }, 6), lam('#d9d6cf', { side: T.DoubleSide }));
    add(ribbon(pA, pB, 2, function () { return [PIT - 0.4, 1]; }, function () { return [PIT, 1]; }, 6), lam('#c8c4bb'));
    add(ribbon(pA - 25, pB + 25, 2, function () { return [PIT - 11, 0.012]; }, function () { return [-HW - APW, 0.012]; }, 10), lam('#5a5c61'));
    var coneL = [];
    [[0.885, 0.905, 1], [1.115, 1.095, 1]].forEach(function (seg) { // una fila en diagonal, del apron a la pared
      for (var c = 0; c <= 8; c++) { var t = c / 8; var ci = Math.round((seg[0] + (seg[1] - seg[0]) * t) * N); var cp = at(ci, -HW - APW - 2 * t + 0.3, 0); coneL.push(new T.ConeGeometry(0.18, 0.55, 8).translate(cp.x, cp.y + 0.27, cp.z)); }
    });
    add(mergeAll(coneL), lam('#ff6a1a'));
    }

    // ---- el muro SAFER, la reja y las tribunas con gente ----
    var wallT = rep(cnv(64, 64, function (x) { x.fillStyle = '#f2f2f4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d9161e'; x.fillRect(0, 0, 32, 64); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(62, 0, 2, 64); x.fillRect(30, 0, 2, 64); })); // el muro bajo rojo y blanco, bloques de 3 m (imagen de referencia, 21 dic)
    var wg = ribbon(0, N, 1, function () { return [WALL, 1.15]; }, function () { return [WALL, 0]; }, 6); var wu = wg.attributes.uv; for (i = 0; i < wu.count; i++) { var vv = wu.getY(i); wu.setXY(i, vv, i % 2 ? 0 : 1); } // una junta cada 6 m (antes el comentario se comía este código)
    add(wg, lam('#ffffff', { map: wallT, side: T.DoubleSide }));
    add(ribbon(0, N, 2, function () { return [WALL, 1.15]; }, function () { return [WALL + 0.9, 1.15]; }, 4), lam('#c8ccd2'));
    var fenceT = rep(cnv(256, 64, function (x) { var r1 = rnd(9); x.clearRect(0, 0, 256, 64); x.strokeStyle = 'rgba(40,44,52,.45)'; x.lineWidth = 1.5; x.beginPath(); for (var q = -64; q < 320; q += 10 + r1() * 8) { x.moveTo(q, 0); x.lineTo(q + 64, 64); x.moveTo(q, 64); x.lineTo(q + 64, 0); } x.stroke(); x.fillStyle = '#3a3d47'; x.fillRect(0, 0, 256, 3); })); // la malla, irregular, cada 6 m
    var fg = ribbon(0, N, 2, function () { return [WALL + 0.8, 5.2]; }, function () { return [WALL + 0.8, 1.15]; }, 6); var fu = fg.attributes.uv; for (i = 0; i < fu.count; i++) { fu.setXY(i, fu.getY(i), i % 2 ? 0 : 1); }
    add(fg, new T.MeshBasicMaterial({ map: fenceT, transparent: true, side: T.DoubleSide, depthWrite: false }));
    // los postes de la reja cada 7 m ±30 % y, encima del muro, paneles de 2 m en grupos (nada que se repita parejo)
    var rP = rnd(13); var postL = []; var panL = []; var acc0 = 0; var nextPost = 7; var nextPan = 4; var inGroup = 0; var prev0 = null;
    var PANC = [[0.45, 0.31, 0.78], [0.85, 0.15, 0.2], [0.96, 0.75, 0.35], [0.12, 0.13, 0.17], [0.95, 0.95, 0.96]];
    for (i = 0; i <= N; i++) {
      var w0 = at(i, WALL + 0.85, 0); var wx = w0.x; var wy = w0.y; var wz = w0.z;
      if (prev0) acc0 += Math.hypot(wx - prev0[0], wz - prev0[1]); prev0 = [wx, wz];
      if (acc0 >= nextPost) { nextPost = acc0 + 7 * (0.7 + 0.6 * rP()); postL.push(new T.BoxGeometry(0.12, 4.2, 0.12).translate(wx, wy + 3.2, wz)); }
      if (acc0 >= nextPan) {
        if (inGroup <= 0) { if (rP() < 0.5) { nextPan = acc0 + 8 + rP() * 14; inGroup = 5 + Math.floor(rP() * 8); continue; } inGroup = 5 + Math.floor(rP() * 8); }
        inGroup--; nextPan = acc0 + 2.05; var ry2 = -Math.atan2(HZ[i % N], HX[i % N]); var pc = PANC[Math.floor(rP() * PANC.length)];
        var pw = at(i, WALL + 0.45, 0); var pnl = new T.BoxGeometry(2, 0.85, 0.08).rotateY(ry2).translate(pw.x, pw.y + 1.6, pw.z).toNonIndexed();
        var cl = []; for (var q = 0; q < pnl.attributes.position.count; q++) cl.push(pc[0], pc[1], pc[2]); pnl.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); panL.push(pnl);
      }
    }
    add(mergeAll(postL), poleM); if (!EST) add(mergeAll(panL, true), new T.MeshBasicMaterial({ vertexColors: true })); // los letreros LED: con luz propia (imagen de referencia, 21 dic)
    // Los letreros del estadio (Cote, 22 dic): vallas sobre el muro con «KRB», el local de la sala abierta y «Espacio
    // gastronómico», de cara a la pista (nunca en espejo); el local se cambia con setLocal()
    var boardC = null; var boardT = null; var boardLocal = null;
    function drawBoards(nombre) {
      boardLocal = nombre || ''; var x = boardC.getContext('2d'); var W0 = boardC.width; var H0 = boardC.height / 3;
      var txt = [['KRB', '#0c0b12', '#ffffff'], [boardLocal || 'KRB Stage', '#7350c8', '#ffffff'], ['Espacio gastronómico', '#f4bf5a', '#1a1424']];
      for (var b = 0; b < 3; b++) {
        x.fillStyle = txt[b][1]; x.fillRect(0, b * H0, W0, H0); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, b * H0, W0, 3);
        var fs = H0 * 0.62; x.font = '900 ' + fs + 'px Manrope, Arial, sans-serif'; while (x.measureText(txt[b][0]).width > W0 * 0.9 && fs > 10) { fs -= 2; x.font = '900 ' + fs + 'px Manrope, Arial, sans-serif'; }
        x.fillStyle = txt[b][2]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt[b][0], W0 / 2, b * H0 + H0 / 2 + 2);
      }
      boardT.needsUpdate = true;
    }
    if (EST) {
      boardC = document.createElement('canvas'); boardC.width = 1024; boardC.height = 3 * 192; boardT = new T.CanvasTexture(boardC); boardT.anisotropy = ANI; keep.push(boardT);
      drawBoards(o.local);
      var bdL = []; var accB = 0; var pvB = null; var nB = 0;
      for (i = 0; i < N; i++) {
        var bq = at(i, WALL + 0.3, 0); var bxx = bq.x; var byy = bq.y; var bzz = bq.z; if (pvB) accB += Math.hypot(bxx - pvB[0], bzz - pvB[1]); pvB = [bxx, bzz];
        if (accB < EM.letreroCada) continue; accB = 0;
        var nx = -HZ[i], nz = HX[i]; var bry = Math.atan2(-nx, -nz); // la cara (+z del plano) hacia adentro de la pista
        var bp = new T.PlaneGeometry(EM.letreroAncho, EM.letreroAlto).rotateY(bry).translate(bxx, byy + EM.letreroAltura, bzz); var bu = bp.attributes.uv; var row = nB++ % 3;
        for (var q2 = 0; q2 < bu.count; q2++) bu.setY(q2, 1 - (row + 1 - bu.getY(q2)) / 3);
        bdL.push(bp);
      }
      var bPos = []; var bUv = []; bdL.forEach(function (g) { var gg = g.toNonIndexed(); Array.prototype.push.apply(bPos, gg.attributes.position.array); Array.prototype.push.apply(bUv, gg.attributes.uv.array); g.dispose(); gg.dispose(); }); // con sus uv (mergeAll no las guarda)
      var bdG = new T.BufferGeometry(); bdG.setAttribute('position', new T.Float32BufferAttribute(bPos, 3)); bdG.setAttribute('uv', new T.Float32BufferAttribute(bUv, 2));
      add(bdG, new T.MeshBasicMaterial({ map: boardT, fog: false }));
    }
    var mm = new T.Matrix4();

    // las tribunas: secciones a lo largo de todo el óvalo, más altas en la recta de la meta
    var ST0 = WALL + 4; var DEP = 0.85; var RISE = 0.5; var r2 = rnd(5);
    var seatCols = [[0.18, 0.32, 0.72], [0.75, 0.16, 0.2], [0.45, 0.31, 0.78], [0.2, 0.22, 0.26]];
    var people = []; // [x, y, z, rotY]
    var seats = []; // las butacas del estadio, detrás de cada persona
    var focoL = []; var hazL = []; var standG = []; // todas las tribunas en una sola geometría (pocas llamadas a la tarjeta de video)
    var sec = 0;
    for (var f0 = 0.004; f0 < 0.99; f0 += 0.062) {
      var a1 = Math.round(f0 * N); var a2 = Math.min(N - 1, Math.round((f0 + 0.055) * N)); var fm = (a1 + a2) / 2 / N;
      var rows = fm < 0.13 || fm > 0.87 ? 18 : fm > 0.37 && fm < 0.63 ? 14 : 11;
      var base = function () { return 1.6; };
      var prof = [[ST0, -2]]; for (var r = 0; r < rows; r++) { prof.push([ST0 + r * DEP, (r + 1) * RISE]); prof.push([ST0 + (r + 1) * DEP, (r + 1) * RISE]); }
      var techo0 = true; // todas con techo: el dron del centro las ve todas de frente
      var topY = rows * RISE; var back = ST0 + rows * DEP; if (techo0) { prof.push([back, topY + 4.2]); prof.push([back - 9, topY + 3.6]); prof.push([back - 9, topY + 2.8]); } else prof.push([back, topY + 1.2]);
      var sc0 = seatCols[sec % seatCols.length];
      for (r = 0; r < prof.length - 1; r++) {
        var pa1 = prof[r]; var pb1 = prof[r + 1]; var tread = pa1[1] === pb1[1] && r > 0 && r < prof.length - 4;
        var col0 = tread ? sc0 : techo0 && r >= prof.length - 3 ? (EST ? [0.22, 0.23, 0.27] : [0.3, 0.22, 0.55]) : [0.62, 0.63, 0.66];
        (function (pa, pb, cc) {
          standG.push(ribbon(a1, a2, 3, function (ii) { return [pa[0], base(ii) + pa[1]]; }, function (ii) { return [pb[0], base(ii) + pb[1]]; }, 5, function () { return cc; }));
        })(pa1, pb1, col0);
      }
      // la gente, fila por fila, cada 0,8 m (algunos asientos vacíos)
      for (r = 0; r < rows; r++) {
        var off = ST0 + (r + 0.5) * DEP; var acc = 0; var prev = null;
        for (var ii2 = a1; ii2 <= a2; ii2++) {
          var q0 = at(ii2, off, 0); var qx = q0.x; var qz = q0.z;
          if (prev) acc += Math.hypot(qx - prev[0], qz - prev[1]); prev = [qx, qz];
          while (acc > 0.8) { acc -= 0.8; if (EST || r2() < 0.86) { var kk = ii2 % N; var jx = EST ? 0 : (r2() - 0.5) * 0.2; people.push(qx + jx, q0.y + 1.6 + (r + 1) * RISE, qz, Math.atan2(HZ[kk], -HX[kk])); if (EST) seats.push(qx - HZ[kk] * 0.3, q0.y + 1.6 + (r + 1) * RISE, qz + HX[kk] * 0.3, Math.atan2(HZ[kk], -HX[kk])); } } // en el estadio, todos sentados en su butaca (Cote, 22 dic)
        }
      }
      if (techo0) { // los focos rojos bajo el borde del techo, cada ~6 m, y cada 4 uno con su haz que baja hasta la reja (sin teñir los autos) (Cote, 21 dic: «tribuna con focos rojos»)
        var acc3 = 3; var pv3 = null; var nF = 0;
        for (var ii3 = a1; ii3 <= a2; ii3++) {
          var f3 = at(ii3, back - 8.6, 0); var fx3 = f3.x; var fz3 = f3.z; var fy3 = f3.y + 1.6 + topY + 2.5; if (pv3) acc3 += Math.hypot(fx3 - pv3[0], fz3 - pv3[1]); pv3 = [fx3, fz3];
          if (acc3 < 6) continue; acc3 = 0; focoL.push(new T.BoxGeometry(0.8, 0.5, 0.8).translate(fx3, fy3, fz3));
          if (nF++ % 4) continue; var g3 = at(ii3, WALL + 2.5, 0); var dx3 = g3.x - fx3; var dy3 = g3.y - fy3; var dz3 = g3.z - fz3; var L3 = Math.hypot(dx3, dy3, dz3);
          var hz = new T.ConeGeometry(2.2, L3, 12, 1, true).translate(0, -L3 / 2, 0); hz.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(dx3 / L3, dy3 / L3, dz3 / L3)));
          hazL.push(hz.translate(fx3, fy3, fz3));
        }
      }
      sec++;
    }
    add(mergeAll(standG, true), lam('#ffffff', { vertexColors: true, side: T.DoubleSide }));
    add(mergeAll(focoL), new T.MeshBasicMaterial({ color: '#ff2418' })); // una sola llamada a la tarjeta de video
    if (hazL.length) { var hazM = add(mergeAll(hazL), new T.MeshBasicMaterial({ color: '#ff1a10', transparent: true, opacity: 0.09, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); hazM.layers.set(2); }
    // la gente: un cuerpo y una cabeza en dos rectángulos, de cara a la pista, y algunos saltan
    var pg = new T.BufferGeometry();
    var PY = EST ? EM.genteSentada / 0.9 : 1; pg.setAttribute('position', new T.Float32BufferAttribute([-0.24, 0, 0, 0.24, 0, 0, 0.24, 0.62 * PY, 0, -0.24, 0.62 * PY, 0, -0.12, 0.64 * PY, 0, 0.12, 0.64 * PY, 0, 0.12, 0.9 * PY, 0, -0.12, 0.9 * PY, 0], 3)); // en el estadio, gente de 1,70 m sentada (1,3 m sobre el escalón)
    pg.setAttribute('aHead', new T.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1)); pg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    var nP = people.length / 4; var aCol = new Float32Array(nP * 3); var aPh = new Float32Array(nP);
    var CROWD = ['#e94a5a', '#f4bf5a', '#4fa3ff', '#2fb35a', '#9b5de5', '#ff8a3d', '#f2f2f2', '#ff5fa2', '#1d1f2a', '#7350c8'];
    var crowd = new T.InstancedMesh(pg, null, nP); var e3 = new T.Euler(); var qn = new T.Quaternion(); var one = new T.Vector3(1, 1, 1); var pv = new T.Vector3();
    for (i = 0; i < nP; i++) {
      e3.set(0, people[i * 4 + 3], 0); qn.setFromEuler(e3); pv.set(people[i * 4], people[i * 4 + 1], people[i * 4 + 2]); mm.compose(pv, qn, one); crowd.setMatrixAt(i, mm);
      var cc1 = new T.Color(CROWD[Math.floor(r2() * CROWD.length)]); aCol[i * 3] = cc1.r; aCol[i * 3 + 1] = cc1.g; aCol[i * 3 + 2] = cc1.b; aPh[i] = r2();
    }
    if (seats.length) { // el respaldo de cada butaca, del color de su tribuna, en una sola llamada a la tarjeta de video
      var stG = new T.BoxGeometry(0.56, 0.75, 0.08).translate(0, 0.37, 0); var stI = new T.InstancedMesh(stG, lam('#2a3a8a'), seats.length / 4);
      for (i = 0; i < seats.length / 4; i++) { e3.set(0, seats[i * 4 + 3], 0); qn.setFromEuler(e3); pv.set(seats[i * 4], seats[i * 4 + 1], seats[i * 4 + 2]); mm.compose(pv, qn, one); stI.setMatrixAt(i, mm); }
      stI.frustumCulled = false; scene.add(stI); keep.push(stG, stI.material);
    }
    pg.setAttribute('aCol', new T.InstancedBufferAttribute(aCol, 3)); pg.setAttribute('aPh', new T.InstancedBufferAttribute(aPh, 1));
    var crowdM = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uFog: { value: FOG }, uNear: { value: 450 }, uFar: { value: 2200 } }, side: T.DoubleSide,
      vertexShader: 'attribute float aHead; attribute vec3 aCol; attribute float aPh; uniform float uT; varying vec3 vC; varying float vD;\n' +
        'void main(){ vec3 p = position; float j = pow(max(0.0, sin(uT * 7.0 + aPh * 6.283)), 6.0) * step(0.55, fract(aPh * 7.31)) * 0.28; p.y += j;\n' +
        ' vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vD = -mv.z;\n' +
        ' vC = mix(aCol * (0.8 + 0.2 * fract(aPh * 3.7)), vec3(0.93, 0.76, 0.6) * (0.6 + 0.4 * fract(aPh * 13.1)), aHead); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uFog; uniform float uNear; uniform float uFar; varying vec3 vC; varying float vD;\n' +
        'void main(){ gl_FragColor = vec4(mix(vC, uFog, smoothstep(uNear, uFar, vD)), 1.0); }',
    });
    crowd.material = crowdM; crowd.frustumCulled = false; crowd.layers.set(2); scene.add(crowd); keep.push(pg, crowdM); // la gente no sale en los espejos de los costados
    // las torres de luz, afuera de las tribunas
    var towerL = []; var lampL = []; var towI = [];
    var rT = rnd(17);
    for (i = 0; i < 12; i++) { // cada 60 a 80 m, por fuera de las tribunas
      var fT = (i + 0.3 + rT() * 0.4) / 12; 
      var tp = at(Math.round(fT * N), ST0 + 22, 0); towI.push(i);
      towerL.push(new T.BoxGeometry(0.9, 42, 0.9).translate(tp.x, 21, tp.z));
      lampL.push(new T.BoxGeometry(6, 3.2, 1).rotateY(Math.atan2(tp.x, tp.z)).translate(tp.x, 42, tp.z));
    }
    add(mergeAll(towerL), lam('#5b606b')); add(mergeAll(lampL), new T.MeshBasicMaterial({ color: '#fffbe8', fog: false }));
    // el estadio de noche como la imagen aprobada (Cote, 21 dic: «La vista del onboard tiene que ver el estadio, me encanta»): cada
    // torre con su resplandor y el haz de luz que baja a la pista
    var glowT = cnv(128, 128, function (x) { var gg = x.createRadialGradient(64, 64, 2, 64, 64, 64); gg.addColorStop(0, 'rgba(255,255,245,1)'); gg.addColorStop(0.25, 'rgba(255,250,225,.55)'); gg.addColorStop(1, 'rgba(255,245,210,0)'); x.fillStyle = gg; x.fillRect(0, 0, 128, 128); });
    var glowM = new T.SpriteMaterial({ map: glowT, color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); keep.push(glowM);
    var beamL = [];
    lampL.forEach(function (lg, q) { lg.computeBoundingBox(); var c0 = lg.boundingBox.getCenter(new T.Vector3()); var sp = new T.Sprite(glowM); sp.position.copy(c0); sp.scale.set(26, 26, 1); sp.layers.set(2); scene.add(sp);
      var tg = at(Math.round((towI[q] + 0.5) * N / 12), 0, 0); var dx = tg.x - c0.x; var dy = tg.y - c0.y; var dz = tg.z - c0.z; var Lb = Math.hypot(dx, dy, dz);
      var bm = new T.ConeGeometry(9, Lb, 14, 1, true).translate(0, -Lb / 2, 0); bm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(dx / Lb, dy / Lb, dz / Lb))); beamL.push(bm.translate(c0.x, c0.y, c0.z)); });
    var beamM = add(mergeAll(beamL), new T.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: EST ? 0.035 : 0.05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); beamM.layers.set(2);
    // el confeti en el aire (imagen aprobada): papelitos de colores que caen alrededor de la cámara, fijos en el mundo (no se
    // arrastran con el auto); una caja de 80 x 30 x 80 m que se repite
    var CF = 900; var cfP = new Float32Array(CF * 3); var cfC = new Float32Array(CF * 3); var rc = rnd(29);
    var CFC = ['#ff2a55', '#ffd23f', '#3fb8ff', '#2fe07a', '#b45cff', '#ffffff', '#ff8a3d'];
    for (i = 0; i < CF; i++) { cfP[i * 3] = rc(); cfP[i * 3 + 1] = rc(); cfP[i * 3 + 2] = rc(); var cc0 = new T.Color(CFC[i % CFC.length]); cfC[i * 3] = cc0.r; cfC[i * 3 + 1] = cc0.g; cfC[i * 3 + 2] = cc0.b; }
    var cfG = new T.BufferGeometry(); cfG.setAttribute('position', new T.Float32BufferAttribute(cfP, 3)); cfG.setAttribute('aCol', new T.Float32BufferAttribute(cfC, 3));
    var cfM = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uPx: { value: 300 }, uB: { value: new T.Vector3(80, 30, 80) }, uF: { value: new T.Vector2(40, 25) }, uSz: { value: 0.22 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aCol; uniform float uT; uniform vec3 uCam; uniform float uPx; uniform vec3 uB; uniform vec2 uF; uniform float uSz; varying vec3 vC; varying float vA;\n' +
        'void main(){ vec3 B = uB; vec3 p = position * B; float ph = position.x * 37.0;\n' +
        ' p += vec3(sin(uT * 0.7 + ph) * 2.0, -uT * (1.2 + position.z), cos(uT * 0.5 + ph) * 2.0);\n' +
        ' vec3 w = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5; w.y = mod(p.y, B.y) + 1.0;\n' +
        ' vec4 mv = viewMatrix * vec4(w, 1.0); float fl = 0.35 + 0.65 * abs(sin(uT * 4.0 + ph));\n' +
        ' vC = aCol * (0.75 + 0.25 * fl); vA = smoothstep(uF.x, uF.y, -mv.z);\n' +
        ' gl_PointSize = max(1.0, uSz * fl * uPx / max(0.5, -mv.z)); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(vC, vA); }',
    });
    var confeti = new T.Points(cfG, cfM); confeti.frustumCulled = false; confeti.layers.set(2); scene.add(confeti); keep.push(cfG, cfM);
    // los boxes en el centro, frente a la recta de la meta
    var boxL = []; var doorL = [];
    for (i = -6; i <= 6; i++) {
      var bi = Math.round((i * 0.011 + 1) * N) % N; var ry = -Math.atan2(HZ[bi], HX[bi]); var bp = at(bi, PIT - 14, 0);
      boxL.push(new T.BoxGeometry(9, 4.5, 6).rotateY(ry).translate(bp.x, 2.25, bp.z));
      var dp = at(bi, PIT - 10.9, 0); doorL.push(new T.BoxGeometry(7, 3.4, 0.2).rotateY(ry).translate(dp.x, 1.7, dp.z));
    }
    if (!EST) { add(mergeAll(boxL), lam('#e6e3dc')); add(mergeAll(doorL), lam('#2b2f3a')); } else { boxL.forEach(function (x) { x.dispose(); }); doorL.forEach(function (x) { x.dispose(); }); }

    // ---- los autos: Fórmula 3 de pocos polígonos (adelante es -Z) ----
    var carbonM = lam('#16171b'); var stripeM = lam('#f4f4f6'); var tyreM = lam('#0d0d0f'); var rimM = lam('#9a9ca3'); var haloM = lam('#22242a');
    var shadowT = cnv(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    var shadowM = new T.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    function frustum(z0, z1, w0, h0, y0, w1, h1, y1) { // una caja que se angosta: de z0 (ancho w0, alto h0, centro y0) a z1
      var v = [[-w0 / 2, y0 - h0 / 2, z0], [w0 / 2, y0 - h0 / 2, z0], [w0 / 2, y0 + h0 / 2, z0], [-w0 / 2, y0 + h0 / 2, z0], [-w1 / 2, y1 - h1 / 2, z1], [w1 / 2, y1 - h1 / 2, z1], [w1 / 2, y1 + h1 / 2, z1], [-w1 / 2, y1 + h1 / 2, z1]];
      var f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]; var pos = [];
      f.forEach(function (q) { [[q[0], q[1], q[2]], [q[0], q[2], q[3]]].forEach(function (t) { t.forEach(function (k) { pos.push(v[k][0], v[k][1], v[k][2]); }); }); });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    }
    function box(w, h, d, x, y, z, rx) { var g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g.toNonIndexed(); }
    function merge(list) { // juntar las piezas de un mismo material en una sola geometría
      var pos = []; var nor = [];
      list.forEach(function (g) { var gg = g.index ? g.toNonIndexed() : g; if (!gg.attributes.normal) gg.computeVertexNormals(); Array.prototype.push.apply(pos, gg.attributes.position.array); Array.prototype.push.apply(nor, gg.attributes.normal.array); });
      var m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return m;
    }
    function wheel(r, w, x, y, z) { var g = new T.CylinderGeometry(r, r, w, 18); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; }
    function rim(r, w, x, y, z) { var g = new T.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 12); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; }
    // Grand Prix (decisiones 3 y 5 de Cote, 20 dic): un autito chocador «no tan redondo… más competitivo»: la tina ancha
    // sobre el parachoques de goma, el capot plano, las ruedas salidas hacia afuera, alerón atrás y sin halo. Antes, un
    // Fórmula 3 (nariz, pontones y halo)
    var G = {
      body: merge([box(1.5, 0.3, 2.9, 0, 0.42, 0.15), box(1.4, 0.1, 1.5, 0, 0.6, -0.95), box(1.9, 0.05, 0.4, 0, 1.06, 1.5)]),
      carbon: merge([box(1.9, 0.24, 3.8, 0, 0.22, -0.05), box(0.06, 0.46, 0.06, 0.7, 0.8, 1.45), box(0.06, 0.46, 0.06, -0.7, 0.8, 1.45), box(1.1, 0.42, 0.18, 0, 0.78, 0.95)]),
      tyreR: merge([wheel(0.32, 0.36, 1.08, 0.32, 1.0), wheel(0.32, 0.36, -1.08, 0.32, 1.0)]), rimR: merge([rim(0.32, 0.36, 1.08, 0.32, 1.0), rim(0.32, 0.36, -1.08, 0.32, 1.0)]),
      tyreF: merge([wheel(0.36, 0.36, 0, 0, 0)]), rimF: merge([rim(0.36, 0.36, 0, 0, 0)]),
      stripe: merge([box(0.07, 0.012, 1.0, 0.16, 0.66, -1.15), box(0.07, 0.012, 1.0, -0.16, 0.66, -1.15)]),
      helmet: new T.SphereGeometry(0.15, 12, 8).translate(0, 0.8, 0.16),
      shadow: new T.PlaneGeometry(2.3, 5.4).rotateX(-Math.PI / 2).translate(0, 0.02, 0.1),
      mirror: merge([box(0.16, 0.08, 0.03, 0.55, 0.68, -0.32), box(0.16, 0.08, 0.03, -0.55, 0.68, -0.32), box(0.02, 0.12, 0.02, 0.5, 0.6, -0.3), box(0.02, 0.12, 0.02, -0.5, 0.6, -0.3)]),
      sw: merge([new T.TorusGeometry(0.12, 0.016, 6, 20), box(0.2, 0.06, 0.03, 0, 0, 0), box(0.04, 0.1, 0.03, 0, -0.07, 0)]),
    };
    Object.keys(G).forEach(function (k) { keep.push(G[k]); });
    // El autito chocador APROBADO por Cote (public/gp-auto3d.js, GPAuto3D.crear; Cote, 20 dic: «Esta vista no es la que yo
    // aprobé… no es un autochocador»): el propio y los rivales. Mide ~4,6 de largo y mira hacia +X: se gira para que mire
    // hacia -Z (como esta escena) y se achica a ~2,8 m. Para el celular, la pintura física pasa a un brillo simple (Phong),
    // con el mismo color. En el propio, el piloto (casco y hombros) y el parabrisas no se ven desde la cabina (solo con la
    // cámara de atrás): desde adentro se ve el borde redondeado de goma negra y el capot del color del equipo.
    var AUTO = window.GPAuto3D || null; var AUTO_K = 0.6;
    // de dónde sale el auto (22 dic: el modelo 3D aprobado lo va a reemplazar): o.auto(T, color) entrega un THREE.Object3D por
    // color, mirando hacia +X como GPAuto3D.crear; si no viene, el autito de gp-auto3d.js
    var crearAuto = o.auto || (AUTO ? function (T0, c) { return AUTO.crear(T0, c); } : null); if (crearAuto && !AUTO) AUTO = { turbo: null };
    var hsl0 = {}; function pura(c) { c.getHSL(hsl0); return hsl0.s > 0.35 && hsl0.l > 0.15 && hsl0.l < 0.85; } // un color de equipo (no negro, gris ni blanco)
    function autoModel(col, own) {
      var m = crearAuto(T, col); m.rotation.y = Math.PI / 2; m.scale.setScalar(AUTO_K); var conv = [];
      m.traverse(function (o) {
        if (!o.isMesh) return; var mt = o.material; var nm = null;
        for (var q = 0; q < conv.length; q++) if (conv[q][0] === mt) nm = conv[q][1];
        if (!nm) {
          nm = new T.MeshPhongMaterial({ color: mt.color ? mt.color.clone() : 0xffffff, shininess: mt.roughness != null && mt.roughness < 0.25 ? 80 : 25, specular: 0x333333, transparent: !!mt.transparent, opacity: mt.opacity != null ? mt.opacity : 1, map: mt.map || null }); // con su textura (la placa «KRB» del conejo)
          if (mt.emissive && mt.emissive.getHex()) { nm.emissive = mt.emissive.clone(); nm.emissiveIntensity = mt.emissiveIntensity || 1; }
          else if (mt.color && pura(mt.color)) { nm.emissive = mt.color.clone(); nm.emissiveIntensity = 0.42; nm.specular.setHex(0x161616); } // la pintura del equipo con su color puro y saturado (Cote, 21 dic: «un rojo más potente, más rojo»): la luz azulada del cielo y el brillo blanco la apagaban
          conv.push([mt, nm]); keep.push(nm);
        }
        var piloto = o.parent !== m || mt.transparent || mt.roughness === 0.55; // el casco (va en su grupo), el parabrisas y los hombros
        o.material = nm; keep.push(o.geometry); o.castShadow = false; o.receiveShadow = false;
        if (own) o.layers.set(piloto || o.name === 'volante' ? 3 : 1); // el volante del modelo, solo con la cámara de atrás: en la cabina va el de las manos del conejo
      });
      conv.forEach(function (c) { try { c[0].dispose(); } catch (e) { /* sigue */ } });
      m.updateMatrix(); return m;
    }
    // la batería del público de un equipo, 0..1 (la misma lectura que la tele: llena o con el turbo encendido, 1)
    function turboNivel(h) { return !h ? 0 : h.batOn ? 1 : Math.max(0, Math.min(1, (h.bat || 0) / 100)); } // bat: el % de la batería
    function setCol(car, col) { // el color del equipo: con el autito aprobado, el modelo de ese color (se arma una vez por color)
      if (!car.auto) { car.m.color.set(col); return; }
      if (car.col === col) return;
      if (car.cur) car.g.remove(car.cur);
      var mm = car.pool[col] || (car.pool[col] = autoModel(col, car.own)); car.g.add(mm); car.cur = mm; car.col = col;
    }
    // El volante y las manos del conejo, en la cabina (Cote, 21 dic): guantes rojos de robot y brazos blancos, como el conejo
    // oficial (GPAuto3D.CONEJO); el volante gira con la dirección y las manos van con él. Solo en la vista de la cabina (capa 4:
    // no sale en los espejos ni en la cámara de atrás, que ya muestra al conejo entero)
    var CJ = (AUTO && AUTO.CONEJO) || { casco: '#f2121b', traje: '#f4f5f8' };
    function phong(c, sh, em) { var m = new T.MeshPhongMaterial({ color: c, shininess: sh, specular: 0x3a3a3a }); m.emissive = new T.Color(c); m.emissiveIntensity = em; keep.push(m); return m; }
    function manos(g) {
      var gM = phong(CJ.casco, 70, 0.3); var wM = phong(CJ.traje, 30, 0.22); var vM = phong('#17181d', 60, 0); var hM = phong('#2c2e35', 40, 0);
      function mesh(geo, m, par) { var me0 = new T.Mesh(geo, m); me0.layers.set(4); keep.push(geo); par.add(me0); return me0; }
      var rig = new T.Group(); rig.position.set(0, VOL_Y, VOL_Z); rig.rotation.x = -0.62; g.add(rig); // inclinado, como el de un autito chocador
      var vol = new T.Group(); rig.add(vol);
      mesh(new T.TorusGeometry(VOL_R, 0.021, 10, 44), vM, vol);
      mesh(new T.CylinderGeometry(0.048, 0.048, 0.04, 20).rotateX(Math.PI / 2), hM, vol);
      mesh(new T.CircleGeometry(0.034, 20).translate(0, 0, 0.021), gM, vol); // el centro rojo
      [[-1, 0], [1, 0], [0, -1]].forEach(function (d) { var sp = mesh(new T.BoxGeometry(VOL_R * 0.9, 0.022, 0.014), vM, vol); sp.position.set(d[0] * VOL_R * 0.5, d[1] * VOL_R * 0.5, 0); if (!d[0]) sp.rotation.z = Math.PI / 2; });
      mesh(new T.CylinderGeometry(0.022, 0.03, 0.34, 12).rotateX(Math.PI / 2).translate(0, 0, -0.17), hM, rig); // la columna, hacia el capó
      var gl = []; var arms = [];
      [-1, 1].forEach(function (sd) {
        var a = sd > 0 ? 0.42 : Math.PI - 0.42; var hg = new T.Group(); hg.position.set(VOL_R * Math.cos(a), VOL_R * Math.sin(a), 0); hg.rotation.z = a - (sd > 0 ? 0 : Math.PI); vol.add(hg);
        // guantes rojos grandes y brazos gruesos de manga blanca con su vivo rojo, como la imagen (ronda 2, 22 dic: «hoy son cilindros blancos»)
        var fist = mesh(new T.SphereGeometry(0.075, 22, 14), gM, hg); fist.scale.set(1, 1.15, 1.05); fist.position.z = 0.012; // el puño, tomado del volante
        [-0.026, -0.002, 0.022].forEach(function (u) { var fg = mesh(new T.CapsuleGeometry(0.017, 0.05, 4, 10), gM, hg); fg.rotation.x = Math.PI / 2; fg.position.set(u * 1.3, 0.035, -0.012); }); // los dedos encima del aro
        var th = mesh(new T.CapsuleGeometry(0.022, 0.05, 4, 10), gM, hg); th.position.set(-sd * 0.02, 0.03, 0.05); th.rotation.set(0.4, 0, sd * 0.9); // el pulgar
        var cuff = mesh(new T.CylinderGeometry(0.05, 0.047, 0.05, 18).rotateX(Math.PI / 2), gM, hg); cuff.position.set(0, -0.012, 0.095); // el puño ancho del guante
        var wr = new T.Object3D(); wr.position.set(0, -0.012, 0.12); hg.add(wr); gl.push(wr);
        var arm = new T.Group(); g.add(arm); arms.push({ m: arm, sd: sd });
        mesh(new T.CylinderGeometry(0.042, 0.04, 1, 18).translate(0, 0.5, 0), wM, arm); // la manga blanca, gruesa
        mesh(new T.CylinderGeometry(0.0435, 0.0415, 1, 18, 1, true, sd > 0 ? Math.PI * 0.15 : Math.PI * 1.55, Math.PI * 0.3).translate(0, 0.5, 0), gM, arm); // el vivo rojo de la manga
      });
      return { rig: rig, vol: vol, gl: gl, arms: arms };
    }
    var vA = new T.Vector3(); var vB = new T.Vector3(); var vY = new T.Vector3(0, 1, 0); var mI = new T.Matrix4();
    function brazos(car) { // cada brazo, del hombro (fuera de la vista) a la muñeca del guante
      var h = car.hands; h.rig.updateMatrix(); h.vol.updateMatrix();
      h.arms.forEach(function (ar, q) {
        var w = h.gl[q]; w.updateMatrix(); w.parent.updateMatrix(); vA.set(0, 0, 0).applyMatrix4(w.matrix).applyMatrix4(w.parent.matrix).applyMatrix4(h.vol.matrix).applyMatrix4(h.rig.matrix);
        vB.set(ar.sd * 0.34, EYE_A - 0.6, 0.05); ar.m.position.copy(vB); vA.sub(vB); var L0 = vA.length();
        ar.m.quaternion.setFromUnitVectors(vY, vA.multiplyScalar(1 / L0)); ar.m.scale.set(1, L0, 1);
      });
      void mI;
    }
    function makeCar(own) {
      if (AUTO) { var ga = new T.Group(); ga.matrixAutoUpdate = false; scene.add(ga); return { g: ga, auto: true, own: own, pool: {}, cur: null, col: '', fw: [], sw: null, hands: own ? manos(ga) : null }; }
      var g = new T.Group(); g.matrixAutoUpdate = false; var bodyM = lam('#d8262d'); keep.push(bodyM);
      var parts = [[G.body, bodyM], [G.carbon, carbonM], [G.tyreR, tyreM], [G.rimR, rimM], [G.stripe, stripeM]]; // sin halo ni espejos (decisión 5 de Cote)
      parts.push([G.helmet, bodyM, 3], [G.shadow, shadowM, 3]); // el casco y la sombra del propio auto solo se ven con la cámara de atrás (capa 3)
      parts.forEach(function (pp) { var me = new T.Mesh(pp[0], pp[1]); g.add(me); if (own) me.layers.set(pp[2] || 1); });
      var fw = []; [1.08, -1.08].forEach(function (x) { var w = new T.Group(); w.position.set(x, 0.36, -1.6); var t = new T.Mesh(G.tyreF, tyreM); var rr = new T.Mesh(G.rimF, rimM); w.add(t); w.add(rr); if (own) { t.layers.set(1); rr.layers.set(1); } g.add(w); fw.push(w); });
      var sw = null; if (own) { sw = new T.Mesh(G.sw, carbonM); sw.position.set(0, 0.5, -0.42); sw.rotation.x = -0.3; sw.layers.set(1); g.add(sw); }
      scene.add(g); return { g: g, m: bodyM, fw: fw, sw: sw };
    }
    var me = makeCar(true); var rivals = []; for (i = 0; i < 8; i++) { var rv = makeCar(false); rv.g.visible = false; rivals.push(rv); }
    var cam = new T.PerspectiveCamera(42, GW / GH, 0.05, 3200); cam.layers.enable(1); cam.layers.enable(2); cam.rotation.order = 'YXZ'; cam.position.set(0, EYE, 0.1); cam.rotation.x = -1 * D2R; me.g.add(cam);
    var mcam = new T.PerspectiveCamera(16, MW / MH, 0.5, 900); mcam.layers.enable(2); mcam.position.set(0, 0.95, 0.1); mcam.rotation.set(-0.02, Math.PI, 0); me.g.add(mcam); // el espejo del medio, mirando hacia atrás (solo los otros)
    var lcam = new T.PerspectiveCamera(22, SW / SH, 0.3, 600); lcam.position.set(-0.55, 0.68, -0.3); lcam.rotation.set(-0.03, Math.PI - 12 * D2R, 0); me.g.add(lcam); // los espejos de los costados, girados 12° hacia afuera
    var rcam = new T.PerspectiveCamera(22, SW / SH, 0.3, 600); rcam.position.set(0.55, 0.68, -0.3); rcam.rotation.set(-0.03, Math.PI + 12 * D2R, 0); me.g.add(rcam);

    var bx = new T.Vector3(); var by = new T.Vector3(); var bz = new T.Vector3(); var up = new T.Vector3(0, 1, 0); var M4 = new T.Matrix4();
    function place(car, fr, off, yaw, rollExtra, esc) { // poner un auto en la pista: fr = fracción de la vuelta, off = metros a la derecha
      var ii = ((fr % 1) + 1) % 1 * N; var k = Math.floor(ii) % N; var k2 = (k + 1) % N; var t = ii - Math.floor(ii);
      var hx = HX[k] + (HX[k2] - HX[k]) * t; var hz = HZ[k] + (HZ[k2] - HZ[k]) * t; var hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
      var cy0 = Math.cos(yaw); var sy0 = Math.sin(yaw); var fx = hx * cy0 - hz * sy0; var fz = hz * cy0 + hx * sy0; // el auto apunta un poco hacia donde dobla
      var tb = TB[k] + (TB[k2] - TB[k]) * t; var b = Math.atan(tb) + (rollExtra || 0);
      bx.set(-fz, 0, fx); by.copy(up); var cb = Math.cos(b); var sb = Math.sin(b);
      var rx = bx.x * cb + up.x * sb; var ry = bx.y * cb + sb; var rz = bx.z * cb; var ux = -bx.x * sb; var uy = cb; var uz = -bx.z * sb;
      bx.set(rx, ry, rz); by.set(ux, uy, uz); bz.set(-fx, 0, -fz);
      var px = PX[k] + (PX[k2] - PX[k]) * t; var pz = PZ[k] + (PZ[k2] - PZ[k]) * t; var nx = -hz; var nz = hx;
      var hy = off < -HW - APW ? 0 : off < -HW ? (off + HW + APW) * APT : Y0 + (Math.min(off, WALL) + HW) * tb;
      if (esc) { bx.multiplyScalar(esc); by.multiplyScalar(esc); bz.multiplyScalar(esc); } // en el estadio, a escala real (unos 2 m de largo)
      M4.makeBasis(bx, by, bz); M4.setPosition(px + nx * off, hy, pz + nz * off);
      car.g.matrix.copy(M4); car.g.matrixWorldNeedsUpdate = true;
    }

    // ---- la toma de estadio de la tele (ronda 2, 22 dic): cámara alta detrás de la recta de la meta, mirando todo el óvalo ----
    var BX = 0; var BZ = 0; for (i = 0; i < N; i++) { BX = Math.max(BX, Math.abs(PX[i])); BZ = Math.max(BZ, Math.abs(PZ[i])); }
    var ES = o.autoK || 0; // el porte del auto en el estadio: unos 2 m de largo; se mide con el primer auto, sea cual sea el modelo (o.auto)
    // La cámara de la tele (Cote, 22 dic: «cámaras fijas que solo giran»; la tele, el dron abierto desde arriba): un dron fijo
    // sobre el centro del pasto que solo gira siguiendo al líder; no se traslada nunca
    var ecam = new T.PerspectiveCamera(36, CW / CH, 8, 4000); ecam.layers.enable(1); ecam.layers.enable(2);
    var ECAM = { h: EM.dronAltura, fov: EM.dronLente, x: 0, z: 0, up: EM.dronArriba }; // h: la altura (m); up: cuánto más arriba de la pantalla queda el líder
    var eYaw = null; var eDist = 0; var eLast = 0; var vA = new T.Vector3();
    function setECam(c) { if (c) Object.keys(c).forEach(function (k) { ECAM[k] = c[k]; }); ecam.fov = ECAM.fov; ecam.aspect = CW / CH; ecam.position.set(ECAM.x, ECAM.h, ECAM.z); ecam.updateProjectionMatrix(); aimECam(); }
    function aimECam() { // gira hacia el rumbo eYaw, con el líder a eDist metros, un poco arriba del centro de la pantalla
      if (eYaw == null) { eYaw = Math.PI / 2; eDist = BZ; }
      var tilt = Math.atan2(ECAM.h, eDist) - ECAM.up * ECAM.fov * D2R;
      vA.set(ECAM.x + Math.cos(eYaw) * Math.cos(tilt), ECAM.h - Math.sin(tilt), ECAM.z + Math.sin(eYaw) * Math.cos(tilt)); ecam.lookAt(vA);
    }
    setECam();
    var vP = new T.Vector3();
    R.compile(scene, cam); // los shaders, antes de la largada
    var LANE = o.lane; var laneLat = o.laneLat;
    var dyn = { t: 0, pitch: 0, fwd: 0, id: null }; var latS = {}; // el movimiento de la cabeza y el carril de cada rival (suavizado)
    return {
      canvas: cv, q: Q, setQ: function (q) { if (q === this.q) return; this.q = q; R.setPixelRatio(q); R.setSize(GW, GH + MH, false); }, main: [0, 0, GW, GH], mirror: [0, GH, MW, MH], left: [MW, GH + MH - SH, SW, SH], right: [MW + SW, GH + MH - SH, SW, SH], trackM: TRACK_M,
      // S = { d, lat, steer, v, th, br, id, cam, kick }: id = de quién es la vista (si cambia, es un corte limpio, como en la tele:
      // el escenario ya está armado y no se arrastra nada de la toma anterior); cam = 'atras' para la cámara detrás del auto;
      // kick = la hora en que el público llenó la batería (la cámara se va un poco hacia atrás por el empuje).
      // others = [{ horse, d, lat? }], hs = los caballos (color), M = meta, V = vueltas, P = la pista
      render: function (S, others, hs, color, now, M, V, P, pk) {
        pista(P, pk);
        var id = S.id == null ? '' : String(S.id) + (S.cam || '');
        if (id !== dyn.id) { dyn = { t: 0, pitch: 0, fwd: 0, id: id }; latS = {}; } // el corte
        var dt = dyn.t ? Math.max(0, Math.min(0.1, (now - dyn.t) / 1000)) : 0; dyn.t = now; var ts = now / 1000;
        var lapU = M / V;
        var fMe = S.d / lapU; setCol(me, color);
        // la nariz apunta a donde va el auto (consejo, 20 dic): el rumbo según cuánto se corre de lado y cuánto avanza, más el derrape
        var latM = S.lat * LANE * HW; var yw = 0;
        if (dt && dyn.pd != null) { var vf = Math.max(1, (S.d - dyn.pd) / dt * (TRACK_M / lapU)); yw = Math.atan2((latM - dyn.pl) / dt, vf); }
        dyn.pd = S.d; dyn.pl = latM; yw = Math.max(-10 * D2R, Math.min(10 * D2R, yw + (S.yaw || 0)));
        dyn.yw = dyn.yw == null || !dt ? yw : dyn.yw + (yw - dyn.yw) * (1 - Math.exp(-dt / 0.15));
        place(me, fMe, latM, dyn.yw, 0);
        me.fw.forEach(function (w) { w.rotation.y = -(S.steer || 0) * 0.12; }); // las ruedas: giro × 0,12 rad
        if (me.sw) me.sw.rotation.z = -(S.steer || 0) * 0.5; // el volante: giro × 0,5 rad
        if (me.hands) { me.hands.vol.rotation.z = -(S.steer || 0) * 1.2; brazos(me); } // el volante del conejo: giro × 1,2 rad, con sus manos
        // la cabeza del piloto (experto en simracing, 20 dic): ruido de 2 a 3 mm entre 18 y 25 Hz según v², cabeceo de 0,2° a
        // 1,5 Hz, al frenar el morro baja 0,8° en 150 ms y la cabeza va 2 cm adelante, al acelerar sube 0,3°; en la curva la
        // cabeza se inclina 1° hacia afuera y la mirada gira 4° hacia el ápice; el horizonte compensa el 30 % del peralte
        var vv = Math.min(1, (S.v || 0) / 16); var br = S.br || 0; var th = S.th || 0;
        var a = 1 - Math.exp(-dt / 0.05);
        dyn.pitch += ((-0.8 * br + 0.3 * th * (1 - br)) * D2R - dyn.pitch) * a; dyn.fwd += (0.02 * br - dyn.fwd) * a;
        var ka0 = S.kick ? (now - S.kick) / 1000 : 9; var kick = ka0 >= 0 && ka0 < 1.2 ? Math.sin(Math.min(1, ka0 / 0.12) * Math.PI / 2) * Math.exp(-ka0 / 0.35) : 0; // el empuje de la batería
        var ki = Math.floor(((fMe % 1) + 1) % 1 * N) % N; var kk = K[ki]; var bank = Math.atan(TB[ki]);
        var noise = 0.0025 * vv * vv * (0.6 * Math.sin(2 * Math.PI * 19 * ts) + 0.4 * Math.sin(2 * Math.PI * 23.7 * ts + 1.3));
        if (S.cam === 'atras') { cam.layers.enable(3); cam.layers.disable(4); } else { cam.layers.disable(3); cam.layers.enable(4); }
        if (S.cam === 'atras') { // la cámara de atrás (la del que ataca, en la pantalla grande)
          cam.fov = 50; cam.position.set(0, 1.9 + noise, 6.2 + kick * 0.3); cam.rotation.set(-7 * D2R, 2 * D2R * kk, -0.5 * bank);
        } else {
          cam.fov = 52; cam.position.set(0, (AUTO ? EYE_A : EYE) + noise, (AUTO ? 0.22 : 0.1) - dyn.fwd + kick * 0.05); // con el autito aprobado, los ojos en el casco del piloto
          cam.rotation.set(-1 * D2R + 0.2 * D2R * Math.sin(2 * Math.PI * 1.5 * ts) + dyn.pitch + kick * 0.6 * D2R, 4 * D2R * kk, -(0.3 * bank + 1 * D2R * kk));
        }
        cam.updateProjectionMatrix();
        // los rivales: el carril que da la pista (o el suyo de siempre); al cambiar de carril se mueven en un segundo, girando un poco
        var used = 0; var ka = 1 - Math.exp(-dt / 0.3);
        others.forEach(function (q) {
          if (used >= rivals.length) return; var c = rivals[used++]; var h = null; for (var b = 0; b < hs.length; b++) if (hs[b].horse === q.horse) h = hs[b];
          var tgt = (q.lat != null ? q.lat : laneLat(q.horse)) * LANE * HW; var cur = latS[q.horse]; if (cur == null || !dt) cur = tgt;
          var nx = cur + (tgt - cur) * ka; var vl = dt ? (nx - cur) / dt : 0; latS[q.horse] = nx;
          var yaw = Math.max(-4 * D2R, Math.min(4 * D2R, vl * 0.03));
          c.g.visible = true; setCol(c, h ? h.color : '#cccccc'); place(c, q.d / lapU, nx, yaw, 0);
          if (c.cur && AUTO && AUTO.turbo) AUTO.turbo(c.cur, turboNivel(h), now); // el turbo del público, con la batería de su equipo
        });
        for (var u = used; u < rivals.length; u++) rivals[u].g.visible = false;
        crowdM.uniforms.uT.value = (now % 100000) / 1000; setLuces(S.luces);
        cfM.uniforms.uT.value = (now % 600000) / 1000; me.g.updateMatrixWorld(); cam.getWorldPosition(cfM.uniforms.uCam.value); cfM.uniforms.uPx.value = (GH * this.q) / (2 * Math.tan((cam.fov * D2R) / 2));
        scene.updateMatrixWorld();
        R.setScissorTest(true);
        R.setViewport(0, MH, GW, GH); R.setScissor(0, MH, GW, GH); R.render(scene, cam);
        if (S.cam !== 'atras' && !S.sinEspejos) {
          R.setViewport(0, 0, MW, MH); R.setScissor(0, 0, MW, MH); R.render(scene, mcam);
          if (!S.sinLados) { // los espejos de los costados: el celular del piloto ya no los usa (consejo, 21 dic)
            R.setViewport(MW, 0, SW, SH); R.setScissor(MW, 0, SW, SH); R.render(scene, lcam);
            R.setViewport(MW + SW, 0, SW, SH); R.setScissor(MW + SW, 0, SW, SH); R.render(scene, rcam);
          }
        }
        R.setScissorTest(false);
        return cv;
      },
      // La toma de estadio (solo con o.estadio): list = [{ horse, f, off, yaw, lvl }] con f = la fracción de la vuelta y off =
      // los metros hacia afuera del centro de la pista (los mismos lugares que dibuja la tele); devuelve el lienzo y, de cada
      // auto, el punto de la pantalla sobre la cabeza del conejo (para su nombre)
      estadio: function (list, hs, now, P, pk, luces) {
        pista(P, pk); me.g.visible = false; var used = 0; var pts = []; var heads = []; var lead = null;
        list.forEach(function (q) {
          if (used >= rivals.length) return; var c = rivals[used++]; var h = null; for (var b = 0; b < hs.length; b++) if (hs[b].horse === q.horse) h = hs[b];
          c.g.visible = true; setCol(c, h ? h.color : '#cccccc');
          if (!ES && c.cur) { c.g.matrix.identity(); c.g.updateMatrixWorld(true); var bb = new T.Box3().setFromObject(c.cur); ES = EM.autoLargo / Math.max(0.1, bb.max.x - bb.min.x, bb.max.z - bb.min.z); } // 2 m en su lado más largo
          place(c, q.f, q.lat != null ? q.lat * HW : q.off, q.yaw || 0, 0, ES || 1);
          if (!lead || q.lead) lead = c;
          if (c.cur && AUTO && AUTO.turbo) AUTO.turbo(c.cur, q.lvl != null ? q.lvl : turboNivel(h), now);
          heads.push([q.horse, c]);
        });
        if (lead) { // el dron gira hacia el líder (suave; no se traslada)
          var lp = lead.g.matrix.elements; var ty = Math.atan2(lp[14] - ECAM.z, lp[12] - ECAM.x); var td = Math.hypot(lp[12] - ECAM.x, lp[14] - ECAM.z);
          var dt = eLast ? Math.min(0.5, Math.max(0, (now - eLast) / 1000)) : 1; eLast = now;
          if (eYaw == null || dt >= 1) { eYaw = ty; eDist = td; } else { var dy0 = Math.atan2(Math.sin(ty - eYaw), Math.cos(ty - eYaw)); var kk0 = 1 - Math.exp(-dt * EM.dronGiro); eYaw += dy0 * kk0; eDist += (td - eDist) * kk0; }
          aimECam();
        }
        ecam.updateMatrixWorld();
        heads.forEach(function (hc) { // el nombre sobre la cabeza del conejo, solo de los autos que están en cuadro
          vP.set(0, 3.1, 0).applyMatrix4(hc[1].g.matrix).project(ecam);
          if (vP.z < 1 && vP.x > -1.05 && vP.x < 1.05 && vP.y > -1.05 && vP.y < 1.05) pts.push({ horse: hc[0], x: (vP.x + 1) / 2 * CW, y: (1 - vP.y) / 2 * CH });
        });
        for (var u = used; u < rivals.length; u++) rivals[u].g.visible = false;
        crowdM.uniforms.uT.value = (now % 100000) / 1000; setLuces(luces || 0);
        var cu = cfM.uniforms; cu.uT.value = (now % 600000) / 1000; cu.uCam.value.set(0, 0, 0); cu.uB.value.set(2 * BX + 80, 60, 2 * BZ + 80); cu.uF.value.set(9000, 8000); cu.uSz.value = 0.55;
        cu.uPx.value = (CH * this.q) / (2 * Math.tan((ecam.fov * D2R) / 2));
        scene.updateMatrixWorld(); R.setScissorTest(false); R.setViewport(0, 0, CW, CH); R.render(scene, ecam);
        return { canvas: cv, pts: pts };
      },
      resize: function (w, h) { if (w === CW && h === CH) return; CW = w; CH = h; cv.width = w; cv.height = h; R.setSize(w, h, false); setECam(); },
      cam: setECam,
      setLocal: function (nombre) { if (boardC && (nombre || '') !== boardLocal) drawBoards(nombre); },
      dispose: function () { keep.forEach(function (x) { try { x.dispose(); } catch (e) { /* sigue */ } }); R.dispose(); },
      info: function () { return { people: nP, calls: R.info.render.calls, tris: R.info.render.triangles, cam: EST ? ecam.position.toArray().map(Math.round) : null, bx: Math.round(BX), bz: Math.round(BZ) }; },
    };
  }
  window.GP3D = { create: create };
})();
