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
  // La vista a bordo como la del FF1600 de iRacing (Cote, 22 dic, con la foto de su configuración; experto en carreras): la
  // cámara un poco más baja que los ojos del conejo y detrás de ellos, con la trompa, la goma delantera a los dos lados, el
  // volante con los guantes a las 10 y a las 2, el tablero, los espejos y las piernas del conejo. Las medidas van en metros
  // del plano (el conejo con los ojos a OJO_PLANO) y en el juego se multiplican por k = ojoA / OJO_PLANO
  var OJO_PLANO = 6.741; // la altura de los ojos del conejo en el plano (m)
  var OJO_ABORDO = 5.35; // la cámara a bordo: altura sobre la pista (m del plano; Code 0 la confirma con Cote)
  var ATRAS_ABORDO = 1.0; // y cuánto detrás de los ojos del conejo, centrada (m del plano)
  // desde la cámara (m del plano): el volante [adelante, abajo, radio] y los espejos [adelante, al costado, abajo, ancho, alto]
  var VOLANTE = [2.4, 1.65, 0.4]; var ESPEJO = [4.0, 2.3, 1.5, 0.62, 0.42];
  var LENTE_V = 66; // el lente vertical, fijo (98° horizontal en 16:9, sin ojo de pez)
  var MIRA = 3.7; // grados hacia abajo: el horizonte al 45 % desde arriba
  var COMPENSA = 0.4; // la cabeza compensa el 40 % del peralte (se ve 9° en la curva de 15° y 1,8° en la recta de 3°)

  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function create(o) {
    var T = window.THREE; if (!T) throw new Error('sin three.js');
    var TRACK_M = o.trackM || 625;
    if (o.ojoAbordo) OJO_ABORDO = o.ojoAbordo; if (o.atrasAbordo != null) ATRAS_ABORDO = o.atrasAbordo; // (para probar la toma; el juego usa las constantes)
    var cv = document.createElement('canvas'); cv.width = GW; cv.height = GH + MH;
    var R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    // a 1,5 veces la resolución (Cote, 21 dic: «todo se ve muy pixelado… como los videojuegos de los 80»); un celular lento vuelve a 1 (setQ)
    var Q = o.q || 1.5; R.setPixelRatio(Q); R.setSize(GW, GH + MH, false); R.autoClear = true;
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
    // la curvatura de la pista (1/m, + a la izquierda), suavizada: para la carga lateral y la mirada hacia el vértice
    var KAP = []; var KAPM = 1e-6;
    (function () { var ds = TRACK_M / N; var k0 = []; for (var q = 0; q < N; q++) { var h0 = raw[q].h; var h1 = raw[(q + 1) % N].h; var dh = h1 - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; k0.push(-dh / ds); }
      for (q = 0; q < N; q++) { var s1 = 0; for (var r = -8; r <= 8; r++) s1 += k0[(q + r + N) % N]; KAP.push(s1 / 17); KAPM = Math.max(KAPM, Math.abs(s1 / 17)); } })();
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
    var ground = add(new T.PlaneGeometry(3000, 3000), lam('#ffffff', { map: grassT })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.updateMatrix();

    // ---- la pista ----
    var RAYA = 8.2 / (8.2 + 24.7); var GP_ASFALTO_NOCHE = 0.55;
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
      x.fillStyle = lc; if (P.noche) { for (var l3 = 1; l3 < 3; l3++) x.fillRect((w * l3) / 3 - 2, 0, 4, h * RAYA); } else for (var l = 1; l < 5; l++) x.fillRect(w * 0.2 * l - 2, 0, 4, h * RAYA); // los 5 carriles, a trazos (Grand Prix de noche: 3 carriles, decisión 2 de Cote)
      // Grand Prix (decisión 4 de Cote, 20 dic): de noche, con el cielo oscuro y la pista bajo los focos
      var night = !!P.noche; var sky0 = night ? '#0b0f22' : '#c4d3e0'; scene.fog.color.set(sky0); scene.background = scene.fog.color;
      skyM.color.set(night ? '#20263f' : '#ffffff'); hor.material.color.set(night ? '#2a3150' : '#ffffff'); hemi.intensity = night ? 0.5 : 0.75; sun.intensity = night ? 0.55 : 0.75; sun.color.set(night ? 0xfff6e0 : 0xfff1d6);
      x.fillStyle = '#f2d23a'; x.fillRect(3, 0, 5, h); x.fillStyle = P.borde; x.fillRect(w - 8, 0, 5, h); // los bordes
      if (P.hoyos) { for (q = 0; q < 6; q++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(r1() * w, r1() * h, 6 + r1() * 6, 4 + r1() * 4, 0, 0, 7); x.fill(); } }
      asphT.needsUpdate = true;
      var k = kerbC.getContext('2d'); k.fillStyle = '#f6f4ee'; k.fillRect(0, 0, 8, 64); k.fillStyle = '#e3141c'; k.fillRect(0, 0, 8, 32); kerbT.needsUpdate = true; // a bordo, siempre rojo y blanco (Cote, 21 dic)
      edgeM.color.set(P.a[1]);
      // de noche, el asfalto iluminado por los focos de los postes (Code 0, 22 dic: «el asfalto queda casi negro y se pierde la
      // sensación de velocidad»): se ve con sus propios colores, los de la pista del tablero, sin pasarlos
      asphM.emissive.setHex(night ? 0xffffff : 0x000000); asphM.emissiveIntensity = night ? GP_ASFALTO_NOCHE : 0;
    }
    var edgeM = lam('#383a41'); var asphM = lam('#ffffff', { map: asphT, emissiveMap: asphT, emissive: new T.Color(0x000000) });
    add(ribbon(0, N, 1, function () { return [-HW, 0]; }, function () { return [HW, 0]; }, 8.2 + 24.7), asphM); // los trazos: 8,2 m de raya y 24,7 m de espacio (experto en carreras, 22 dic: la velocidad se lee en las rayas)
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
    { var tyL = []; var tyG = new T.CylinderGeometry(0.42, 0.42, 0.95, 10, 1, true); var accT = 0; var pvT = null;
      for (i = 0; i < N; i++) { if (kr[i] <= 0.5) { pvT = null; continue; } var tq = at(i, -HW - APW + 0.6, 0); var tx = tq.x; var ty = tq.y; var tz = tq.z; if (pvT) accT += Math.hypot(tx - pvT[0], tz - pvT[1]); pvT = [tx, tz]; if (accT >= 0.9) { accT = 0; tyL.push(tyG.clone().translate(tx, ty + 0.47, tz)); } }
      tyG.dispose(); if (tyL.length) add(mergeAll(tyL), lam('#16171b')); }
    runs.forEach(function (r) { add(ribbon(r[0], r[1], 1, function () { return [-HW - 1.2, 0.03]; }, function () { return [-HW + 0.1, 0.03]; }, 6), kerbM); }); // 3 m por color
    var inner = []; for (i = 0; i < N; i += 6) { var pi0 = at(i, -HW - APW - 22, 0); inner.push(new T.Vector2(pi0.x, -pi0.z)); }
    // el centro del óvalo: pasto (imagen aprobada del estadio, 21 dic; antes morado) con «GRAND PRIX» pintado, leído desde la recta
    var inT = grassT.clone(); inT.needsUpdate = true; inT.repeat.set(1 / 12, 1 / 12); keep.push(inT);
    var inG = new T.ShapeGeometry(new T.Shape(inner)); var inM = add(inG, lam('#ffffff', { map: inT })); inM.rotation.x = -Math.PI / 2; inM.position.y = 0.01; inM.updateMatrix();
    var gpT = cnv(2048, 400, function (x, w, h) {
      x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 300px "Arial Black", Arial, Helvetica, sans-serif';
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('GRAND PRIX', w / 2, h / 2 + 10, w * 0.96);
    });
    var gpTx = add(new T.PlaneGeometry(64, 12.5), new T.MeshLambertMaterial({ map: gpT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    { var g0 = at(Math.round(0.035 * N), -HW - APW - 44, 0); var fx0 = HZ[Math.round(0.035 * N)]; var fz0 = -HX[Math.round(0.035 * N)]; // hacia adentro, desde la recta
      gpTx.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); gpTx.rotation.y = Math.atan2(-fx0, -fz0); gpTx.position.set(g0.x, 0.03, g0.z); gpTx.updateMatrix(); }
    // la meta a cuadros y el pórtico
    var chkT = rep(cnv(64, 64, function (x) { for (var a = 0; a < 8; a++) for (var b = 0; b < 8; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; x.fillRect(a * 8, b * 8, 8, 8); } }));
    var chkG = ribbon(0, 3, 1, function () { return [-HW, 0.02]; }, function () { return [HW, 0.02]; }, 2); var uvs = chkG.attributes.uv; for (i = 0; i < uvs.count; i++) uvs.setX(i, uvs.getX(i) * 9);
    add(chkG, lam('#ffffff', { map: chkT, polygonOffset: true, polygonOffsetFactor: -3 }));
    var poleM = lam('#3a3d47');
    [-HW - 1.5, WALL + 1.2].forEach(function (off) { var pp = at(0, off, 0); var pole = add(new T.BoxGeometry(0.5, 9, 0.5), poleM); pole.position.set(pp.x, pp.y + 4.5, pp.z); pole.updateMatrix(); });
    var gA = at(0, -HW - 1.5, 0); var gAx = gA.x; var gAz = gA.z; var gB = at(0, WALL + 1.2, 0); var span = Math.hypot(gB.x - gAx, gB.z - gAz);
    var beam = add(new T.BoxGeometry(span, 1.6, 0.6), lam('#ffffff', { map: chkT })); beam.position.set((gAx + gB.x) / 2, 8.4, (gAz + gB.z) / 2); beam.rotation.y = -Math.atan2(gB.z - gAz, gB.x - gAx); beam.updateMatrix();
    // las 5 luces rojas de la largada (consejo, 21 dic): un panel negro colgado del pórtico, sobre el medio de la pista; se
    // encienden una por segundo y se apagan juntas en el «¡ya!» (S.luces = cuántas van encendidas, lo da carrera-ui.js)
    var luzOff = new T.MeshBasicMaterial({ color: 0x2a0606 }); var luzOn = new T.MeshBasicMaterial({ color: 0xff2a1a }); keep.push(luzOff, luzOn);
    var lzG = new T.Group(); var lc = at(0, 0, 0); lzG.position.set(lc.x, 6.1, lc.z); lzG.rotation.y = beam.rotation.y; scene.add(lzG);
    var lzP = new T.Mesh(new T.BoxGeometry(8, 2, 0.4), lam('#121318')); lzG.add(lzP); keep.push(lzP.geometry);
    var lzH = new T.Mesh(new T.BoxGeometry(0.3, 1.6, 0.3), poleM); lzH.position.set(0, 1.6, 0); lzG.add(lzH); keep.push(lzH.geometry); // la barra que lo cuelga del pórtico
    var lzS = new T.SphereGeometry(0.62, 16, 10); keep.push(lzS); var luces = [];
    for (i = 0; i < 5; i++) { var lz = new T.Mesh(lzS, luzOff); lz.position.set((i - 2) * 1.5, 0, 0); lzG.add(lz); luces.push(lz); }
    luces[0].material = luzOn; var lucesN = -1; // encendida al compilar: el material ya queda listo antes de la largada
    function setLuces(n) { n = Math.max(0, Math.min(5, n || 0)); if (n === lucesN) return; lucesN = n; for (var q = 0; q < 5; q++) luces[q].material = q < n ? luzOn : luzOff; }
    // la calle de boxes en la recta de la meta: pared de 1 m, su asfalto y conos a la entrada y a la salida
    var PIT = -HW - APW - 2; var pA = Math.round(0.905 * N); var pB = Math.round(0.095 * N) + N;
    add(ribbon(pA, pB, 2, function () { return [PIT, 1]; }, function () { return [PIT, 0]; }, 6), lam('#d9d6cf', { side: T.DoubleSide }));
    add(ribbon(pA, pB, 2, function () { return [PIT - 0.4, 1]; }, function () { return [PIT, 1]; }, 6), lam('#c8c4bb'));
    add(ribbon(pA - 25, pB + 25, 2, function () { return [PIT - 11, 0.012]; }, function () { return [-HW - APW, 0.012]; }, 10), lam('#5a5c61'));
    var coneL = [];
    [[0.885, 0.905, 1], [1.115, 1.095, 1]].forEach(function (seg) { // una fila en diagonal, del apron a la pared
      for (var c = 0; c <= 8; c++) { var t = c / 8; var ci = Math.round((seg[0] + (seg[1] - seg[0]) * t) * N); var cp = at(ci, -HW - APW - 2 * t + 0.3, 0); coneL.push(new T.ConeGeometry(0.18, 0.55, 8).translate(cp.x, cp.y + 0.27, cp.z)); }
    });
    add(mergeAll(coneL), lam('#ff6a1a'));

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
      if (acc0 >= nextPost) { nextPost = acc0 + 17.5; postL.push(new T.BoxGeometry(0.12, 4.2, 0.12).translate(wx, wy + 3.2, wz)); }
      if (acc0 >= nextPan) {
        if (inGroup <= 0) { if (rP() < 0.5) { nextPan = acc0 + 8 + rP() * 14; inGroup = 5 + Math.floor(rP() * 8); continue; } inGroup = 5 + Math.floor(rP() * 8); }
        inGroup--; nextPan = acc0 + 2.05; var ry2 = -Math.atan2(HZ[i % N], HX[i % N]); var pc = PANC[Math.floor(rP() * PANC.length)];
        var pw = at(i, WALL + 0.45, 0); var pnl = new T.BoxGeometry(2, 0.85, 0.08).rotateY(ry2).translate(pw.x, pw.y + 1.6, pw.z).toNonIndexed();
        var cl = []; for (var q = 0; q < pnl.attributes.position.count; q++) cl.push(pc[0], pc[1], pc[2]); pnl.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); panL.push(pnl);
      }
    }
    add(mergeAll(postL), poleM); add(mergeAll(panL, true), new T.MeshBasicMaterial({ vertexColors: true })); // los letreros LED: con luz propia (imagen de referencia, 21 dic)
    // los postes de la reja cada 17,5 m (experto en carreras, 22 dic) y, adentro, al borde del apron, un poste blanco con su
    // letrero rojo cada 17,5 m (corrido media distancia): pasan a los dos lados y se lee la velocidad
    { var mkL = []; var mkS = []; var acc2 = 0; var nx2 = 8.75; var pv2 = null;
      for (i = 0; i <= N; i++) { var m0 = at(i, -HW - 2.2, 0); var mx0 = m0.x; var my0 = m0.y; var mz0 = m0.z; if (pv2) acc2 += Math.hypot(mx0 - pv2[0], mz0 - pv2[1]); pv2 = [mx0, mz0];
        if (acc2 >= nx2) { nx2 = acc2 + 17.5; var ry3 = -Math.atan2(HZ[i % N], HX[i % N]); mkL.push(new T.BoxGeometry(0.14, 1.3, 0.14).translate(mx0, my0 + 0.65, mz0)); mkS.push(new T.BoxGeometry(0.9, 0.45, 0.06).rotateY(ry3).translate(mx0, my0 + 1.45, mz0)); } }
      add(mergeAll(mkL), lam('#f4f4f4')); add(mergeAll(mkS), lam('#e3141c')); }
    var mm = new T.Matrix4();

    // las tribunas: secciones a lo largo de todo el óvalo, más altas en la recta de la meta
    var ST0 = WALL + 4; var DEP = 0.85; var RISE = 0.5; var r2 = rnd(5);
    var seatCols = [[0.18, 0.32, 0.72], [0.75, 0.16, 0.2], [0.45, 0.31, 0.78], [0.2, 0.22, 0.26]];
    var people = []; // [x, y, z, rotY]
    var focoL = []; var hazL = []; var standG = []; // todas las tribunas en una sola geometría (pocas llamadas a la tarjeta de video)
    var sec = 0;
    for (var f0 = 0.004; f0 < 0.99; f0 += 0.062) {
      var a1 = Math.round(f0 * N); var a2 = Math.min(N - 1, Math.round((f0 + 0.055) * N)); var fm = (a1 + a2) / 2 / N;
      var rows = fm < 0.13 || fm > 0.87 ? 18 : fm > 0.37 && fm < 0.63 ? 14 : 11;
      var base = function () { return 1.6; };
      var prof = [[ST0, -2]]; for (var r = 0; r < rows; r++) { prof.push([ST0 + r * DEP, (r + 1) * RISE]); prof.push([ST0 + (r + 1) * DEP, (r + 1) * RISE]); }
      var topY = rows * RISE; var back = ST0 + rows * DEP; prof.push([back, topY + 4.2]); prof.push([back - 9, topY + 3.6]); prof.push([back - 9, topY + 2.8]);
      var sc0 = seatCols[sec % seatCols.length];
      for (r = 0; r < prof.length - 1; r++) {
        var pa1 = prof[r]; var pb1 = prof[r + 1]; var tread = pa1[1] === pb1[1] && r > 0 && r < prof.length - 4;
        var col0 = tread ? sc0 : r >= prof.length - 3 ? [0.3, 0.22, 0.55] : [0.62, 0.63, 0.66];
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
          while (acc > 0.8) { acc -= 0.8; if (r2() < 0.86) { var kk = ii2 % N; people.push(qx + (r2() - 0.5) * 0.2, q0.y + 1.6 + (r + 1) * RISE, qz, Math.atan2(HZ[kk], -HX[kk])); } }
        }
      }
      { // los focos rojos bajo el borde del techo, cada ~6 m, y cada 4 uno con su haz que baja hasta la reja (sin teñir los autos) (Cote, 21 dic: «tribuna con focos rojos»)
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
    pg.setAttribute('position', new T.Float32BufferAttribute([-0.24, 0, 0, 0.24, 0, 0, 0.24, 0.62, 0, -0.24, 0.62, 0, -0.12, 0.64, 0, 0.12, 0.64, 0, 0.12, 0.9, 0, -0.12, 0.9, 0], 3));
    pg.setAttribute('aHead', new T.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1)); pg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    var nP = people.length / 4; var aCol = new Float32Array(nP * 3); var aPh = new Float32Array(nP);
    var CROWD = ['#e94a5a', '#f4bf5a', '#4fa3ff', '#2fb35a', '#9b5de5', '#ff8a3d', '#f2f2f2', '#ff5fa2', '#1d1f2a', '#7350c8'];
    var crowd = new T.InstancedMesh(pg, null, nP); var e3 = new T.Euler(); var qn = new T.Quaternion(); var one = new T.Vector3(1, 1, 1); var pv = new T.Vector3();
    // el orden: primero uno de cada tres (repartidos por todas las tribunas) y después el resto, así el celular del piloto
    // puede dibujar solo un tercio (S.pocaGente) sin dejar tribunas vacías (Code 0, 22 dic: «sin público 3D denso»)
    var ord = []; for (i = 0; i < nP; i++) if (i % 3 === 0) ord.push(i); for (i = 0; i < nP; i++) if (i % 3) ord.push(i);
    var nP3 = Math.ceil(nP / 3); var people0 = people.slice(); for (i = 0; i < nP; i++) for (var c4 = 0; c4 < 4; c4++) people[i * 4 + c4] = people0[ord[i] * 4 + c4];
    for (i = 0; i < nP; i++) {
      e3.set(0, people[i * 4 + 3], 0); qn.setFromEuler(e3); pv.set(people[i * 4], people[i * 4 + 1], people[i * 4 + 2]); mm.compose(pv, qn, one); crowd.setMatrixAt(i, mm);
      var cc1 = new T.Color(CROWD[Math.floor(r2() * CROWD.length)]); aCol[i * 3] = cc1.r; aCol[i * 3 + 1] = cc1.g; aCol[i * 3 + 2] = cc1.b; aPh[i] = r2();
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
    var towerL = []; var lampL = [];
    var rT = rnd(17);
    for (i = 0; i < 12; i++) { // cada 60 a 80 m, por fuera de las tribunas
      var tp = at(Math.round((i + 0.3 + rT() * 0.4) * N / 12), ST0 + 22, 0);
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
      var tg = at(Math.round((q + 0.5) * N / 12), 0, 0); var dx = tg.x - c0.x; var dy = tg.y - c0.y; var dz = tg.z - c0.z; var Lb = Math.hypot(dx, dy, dz);
      var bm = new T.ConeGeometry(9, Lb, 14, 1, true).translate(0, -Lb / 2, 0); bm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(dx / Lb, dy / Lb, dz / Lb))); beamL.push(bm.translate(c0.x, c0.y, c0.z)); });
    var beamM = add(mergeAll(beamL), new T.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: 0.05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); beamM.layers.set(2);
    // el confeti en el aire (imagen aprobada): papelitos de colores que caen alrededor de la cámara, fijos en el mundo (no se
    // arrastran con el auto); una caja de 80 x 30 x 80 m que se repite
    var CF = 900; var cfP = new Float32Array(CF * 3); var cfC = new Float32Array(CF * 3); var rc = rnd(29);
    var CFC = ['#ff2a55', '#ffd23f', '#3fb8ff', '#2fe07a', '#b45cff', '#ffffff', '#ff8a3d'];
    for (i = 0; i < CF; i++) { cfP[i * 3] = rc(); cfP[i * 3 + 1] = rc(); cfP[i * 3 + 2] = rc(); var cc0 = new T.Color(CFC[i % CFC.length]); cfC[i * 3] = cc0.r; cfC[i * 3 + 1] = cc0.g; cfC[i * 3 + 2] = cc0.b; }
    var cfG = new T.BufferGeometry(); cfG.setAttribute('position', new T.Float32BufferAttribute(cfP, 3)); cfG.setAttribute('aCol', new T.Float32BufferAttribute(cfC, 3));
    var cfM = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uPx: { value: 300 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aCol; uniform float uT; uniform vec3 uCam; uniform float uPx; varying vec3 vC; varying float vA;\n' +
        'void main(){ vec3 B = vec3(80.0, 30.0, 80.0); vec3 p = position * B; float ph = position.x * 37.0;\n' +
        ' p += vec3(sin(uT * 0.7 + ph) * 2.0, -uT * (1.2 + position.z), cos(uT * 0.5 + ph) * 2.0);\n' +
        ' vec3 w = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5; w.y = mod(p.y, B.y) + 1.0;\n' +
        ' vec4 mv = viewMatrix * vec4(w, 1.0); float fl = 0.35 + 0.65 * abs(sin(uT * 4.0 + ph));\n' +
        ' vC = aCol * (0.75 + 0.25 * fl); vA = smoothstep(40.0, 25.0, -mv.z);\n' +
        ' gl_PointSize = max(1.0, 0.22 * fl * uPx / max(0.5, -mv.z)); gl_Position = projectionMatrix * mv; }',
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
    add(mergeAll(boxL), lam('#e6e3dc')); add(mergeAll(doorL), lam('#2b2f3a'));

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
    // los autos hechos en 3D (GLB): una sola escala para el auto y el conejo, sin deformar el modelo aprobado (Cote, 22 dic: el
    // ancho del auto lo marca el carril y el auto se agranda en proporción hasta calzar). GLB_M = metros por unidad del GLB (el
    // modelo mide 1 de largo); la pone el plano maestro (GP_PLANO.auto.escalaGLB) y, sin plano, 2 m (el auto de antes). Dentro de
    // crear(), 4,27 del modelo = 1 unidad del GLB
    // (plano v5, 22 dic: escalaGLB = 13,621, el auto a 0,9 del carril de 8,675 m). Si el plano está pero cambió el nombre de la
    // medida, la saca del ancho del carril; si no hay nada, vuelve a 2 m y lo avisa en la consola
    var PLANO = window.GP_PLANO || null; var PA = (PLANO && PLANO.auto) || {}; var GLB_ANCHO = 0.573; // el ancho del auto rojo en el GLB
    var GLB_M = PA.escalaGLB || (PA.anchoEnCarril && PLANO.pista && PLANO.pista.anchoCarril ? PA.anchoEnCarril * PLANO.pista.anchoCarril / GLB_ANCHO : 0);
    if (!GLB_M) { GLB_M = 2; if (window.console) console.warn('GP3D: sin GP_PLANO.auto.escalaGLB, el auto 3D vuelve a 2 m por unidad del GLB'); }
    else if (!PA.escalaGLB && window.console) console.warn('GP3D: GP_PLANO.auto.escalaGLB no está; la escala sale de auto.anchoEnCarril × pista.anchoCarril');
    var AUTO_KG = GLB_M / 4.27;
    // a bordo: los ojos van a la altura real de los ojos del conejo con esa escala (ojoA, se mide en cabina()); esc = cuánto
    // más grande o chica queda la cabina que la de EYE_A (el volante, las manos y los brazos se escalan igual)
    var ojoA = EYE_A; var esc = 1; var zOjo = 0; // zOjo: dónde están los ojos del conejo, a lo largo del auto (- adelante)
    function kP() { return ojoA / OJO_PLANO; } // metros del juego por metro del plano
    var hsl0 = {}; function pura(c) { c.getHSL(hsl0); return hsl0.s > 0.35 && hsl0.l > 0.15 && hsl0.l < 0.85; } // un color de equipo (no negro, gris ni blanco)
    function enPiloto(o) { for (var p = o.parent; p; p = p.parent) if (p.name === 'piloto') return true; return false; } // el conejo (o una pieza de su grupo)
    // Los autos hechos en 3D (GLB, Cote, 22 dic: los cinco de la matriz, cada uno con su conejo del color del equipo), a 2 m. El
    // propio lleva dos: en la cabina (capa 4), el modelo de crear() sin su conejo (desde adentro se ven la goma y el capó, los
    // ojos a EYE_A); con la cámara de atrás (capa 3), el GLB entero. Si el GLB no cargó, el de siempre, como antes.
    function autoModel(col, own) {
      if (!own) return modelo(col, { sombra: true }, 0);
      var gl = AUTO.crear(T, col, { sombra: true }); var g = new T.Group();
      if (gl.userData.glb) { var cb = modelo(col, cabina(col), 4); cb.visible = false; g.add(cb); g.add(modelo(col, gl, 3)); } // (ronda 6: a bordo va la cabina propia del autito, cabinaAutito(), con el encuadre que aprobó Cote; el borde del GLB visto de tan cerca sale en dientes de sierra; el GLB mide los ojos)
      else g.add(modelo(col, gl, 1));
      return g;
    }
    // la cabina con el GLB del equipo (Cote, 22 dic): el mismo auto sin la cabeza del conejo, a la misma escala que los demás.
    // La cámara va a la altura real de los ojos del conejo (ojoA) y corrida hacia la nuca: desde ahí se ven el capó y la goma
    // delante del volante (desde los ojos mismos, el capó queda bajo la vista)
    function cabina(col) {
      var c = AUTO.crear(T, col, { cabina: true }); var o = c.userData.ojo; if (!o) return c;
      ojoA = AUTO_KG * o.y; esc = ojoA / EYE_A; zOjo = -o.x * AUTO_KG;
      c.userData.kc = 1; return c; // (ronda 5: el auto en su lugar; la cámara va detrás de los ojos)
    }
    // el volante, las manos, el tablero y los espejos cuelgan de la cámara (experto en carreras, 22 dic; medidas del plano × k):
    // el volante 1,76 m delante del ojo, con el centro 1,03 m más abajo y 0,59 m de radio; el tablero, 2,2 m delante y 0,87 m
    // abajo, de 0,66 x 0,31 m; los espejos, 2,8 m delante, 2,1 m al costado y 0,57 m abajo, de 0,45 x 0,44 m
    function escalaCabina(h) {
      var k = kP(); var sv = VOLANTE[2] * k / VOL_R; h.sv = sv;
      h.rig.position.set(0, -(VOLANTE[1] - MANO.volAlto) * k, -VOLANTE[0] * k); h.rig.scale.setScalar(sv);
      if (h.ff) { h.ff.position.set(0, OJO_ABORDO * k, zOjo + ATRAS_ABORDO * k); h.ff.scale.setScalar(k); }
      if (mcam) { mcam.position.set(0, 0.95 * esc, 0.1 * esc); lcam.position.set(-0.55 * esc, 0.68 * esc, -0.3 * esc); rcam.position.set(0.55 * esc, 0.68 * esc, -0.3 * esc); }
    }
    // capa: 0 = rival (se ve en todas las cámaras); 1 = el propio de siempre; 4 = el propio, solo en la cabina; 3 = solo atrás
    function modelo(col, op, capa) {
      var m = op && op.isObject3D ? op : AUTO.crear(T, col, op); m.rotation.y = Math.PI / 2; m.userData.k = m.userData.glb ? AUTO_KG * (m.userData.kc || 1) : AUTO_K; m.scale.setScalar(m.userData.k); if (m.userData.dz) m.position.z = m.userData.dz; var conv = [];
      m.traverse(function (o) {
        if (!o.isMesh) return; var mt = o.material; var nm = null;
        if (mt.isMeshBasicMaterial) { keep.push(o.geometry); o.castShadow = false; if (capa) o.layers.set(capa === 4 ? 4 : 3); return; } // la cara y la placa dibujadas del GLB: tal cual
        for (var q = 0; q < conv.length; q++) if (conv[q][0] === mt) nm = conv[q][1];
        if (!nm) {
          nm = new T.MeshPhongMaterial({ color: mt.color ? mt.color.clone() : 0xffffff, shininess: mt.roughness != null && mt.roughness < 0.25 ? 80 : 25, specular: 0x333333, transparent: !!mt.transparent, opacity: mt.opacity != null ? mt.opacity : 1, map: mt.map || null }); // con su textura (la placa «KRB» del conejo)
          if (mt.map && mt.userData.gp) { if (AUTO.buzo) AUTO.buzo(T, nm, mt.userData.cn, mt.userData.gpNodo); nm.emissive = new T.Color(0xffffff); nm.emissiveMap = mt.map; nm.emissiveIntensity = 0.5; nm.shininess = 120; nm.specular.setHex(0xb4b4b4); if (mt.roughnessMap) nm.specularMap = mt.roughnessMap; if (AUTO.cielo && AUTO.cielo(T)) { nm.envMap = AUTO.cielo(T); nm.combine = T.MixOperation; nm.reflectivity = 0.14; } } // laca (Cote, 22 dic: «mucho más brillantes»): el color entero aun en la sombra, especular fuerte y el cielo reflejado // el auto hecho en 3D: su textura con el color vivo de noche y el brillo del barniz (la goma y el asiento, mates: specularMap)
          else if (mt.emissive && mt.emissive.getHex()) { nm.emissive = mt.emissive.clone(); nm.emissiveIntensity = mt.emissiveIntensity || 1; }
          else if (mt.color && pura(mt.color)) { nm.emissive = mt.color.clone(); nm.emissiveIntensity = 0.42; nm.specular.setHex(0x161616); } // la pintura del equipo con su color puro y saturado (Cote, 21 dic: «un rojo más potente, más rojo»): la luz azulada del cielo y el brillo blanco la apagaban
          conv.push([mt, nm]); keep.push(nm);
        }
        var piloto = enPiloto(o) || mt.transparent || mt.roughness === 0.55; // el casco (va en su grupo), el parabrisas y los hombros
        o.material = nm; keep.push(o.geometry); o.castShadow = false; o.receiveShadow = false;
        if (capa === 1) o.layers.set(piloto || o.name === 'volante' ? 3 : 1); // el volante del modelo, solo con la cámara de atrás: en la cabina va el de las manos del conejo
        else if (capa === 4) { if (piloto || o.name === 'volante') o.visible = false; else o.layers.set(4); } // en la cabina, sin el conejo
        else if (capa === 3) o.layers.set(3);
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
      if (car.hands && car.own) { var cb = mm.children[0]; if (cb && cb.userData.kc && cb.userData.ojo) { ojoA = AUTO_KG * cb.userData.ojo.y; esc = ojoA / EYE_A; zOjo = -cb.userData.ojo.x * AUTO_KG; } else { ojoA = EYE_A; esc = 1; zOjo = 0; } escalaCabina(car.hands); } // los ojos del conejo de este equipo
      var vv = AUTO && AUTO.vivo ? AUTO.vivo(T, col) : null; var cV = vv ? '#' + new T.Color(vv[0] / 255, vv[1] / 255, vv[2] / 255).getHexString() : col; // (ronda 6: la cabina, los guantes y los espejos con el color vivo aprobado, el de la carrocería)
      if (car.hands) { car.hands.gM.color.set(cV); car.hands.gM.emissive.set(cV); var cG = new T.Color(cV).multiplyScalar(GUANTE.tono); car.hands.gV.color.copy(cG); car.hands.gV.emissive.copy(cG); if (car.hands.gO) { car.hands.gO.color.set(cV).multiplyScalar(0.7); car.hands.gO.emissive.set(cV).multiplyScalar(0.7); } car.hands.fM.color.set(cV); car.hands.fM.emissive.set(cV); if (car.hands.pintaFF) car.hands.pintaFF(cV, col); car.hands.wM.map = manga(cV); car.hands.wM.emissiveMap = car.hands.wM.map; car.hands.wM.needsUpdate = true; } // cada conejo del color de su equipo (Cote, 22 dic): los guantes en la cabina
    }
    // El volante y las manos del conejo, en la cabina (Cote, 21 dic): guantes rojos de robot y brazos blancos, como el conejo
    // oficial (GPAuto3D.CONEJO); el volante gira con la dirección y las manos van con él. Solo en la vista de la cabina (capa 4:
    // no sale en los espejos ni en la cámara de atrás, que ya muestra al conejo entero)
    var CJ = (AUTO && AUTO.CONEJO) || { casco: '#f2121b', traje: '#f4f5f8' };
    function phong(c, sh, em) { var m = new T.MeshPhongMaterial({ color: c, shininess: sh, specular: 0x3a3a3a }); m.emissive = new T.Color(c); m.emissiveIntensity = em; keep.push(m); return m; }
    // la manga del traje del conejo (Cote, 22 dic: como el traje de la matriz, no un tubo blanco): blanca con franjas del color
    // del equipo y el puño del color, hacia la muñeca (arriba en la textura)
    var mangas = {};
    function manga(col) {
      var c0 = new T.Color(col).getHexString(); if (mangas[c0]) return mangas[c0];
      // ronda 7k (Code 0: «tienen que verse como tela del buzo»): blanca, con dos pliegues suaves a lo largo (sombras leves, no
      // anillos), la franja del equipo a lo largo (MANO.franja, en 16 avos de la vuelta) y el puño negro arriba, hacia la muñeca
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; var x = cv.getContext('2d');
      x.fillStyle = CJ.traje || '#f4f5f8'; x.fillRect(0, 0, 64, 128);
      MANO.pliegues.forEach(function (u) { var g = x.createLinearGradient((u - 0.09) * 64, 0, (u + 0.09) * 64, 0); g.addColorStop(0, 'rgba(70,74,90,0)'); g.addColorStop(0.5, 'rgba(70,74,90,' + MANO.pliegue + ')'); g.addColorStop(1, 'rgba(70,74,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 128); });
      x.fillStyle = '#' + c0; x.fillRect(MANO.franja[0] * 4, 0, MANO.franja[1] * 4, 128);
      x.fillStyle = GUANTE.puno; x.fillRect(0, 0, 64, MANO.puno);
      var tx = new T.CanvasTexture(cv); keep.push(tx); mangas[c0] = tx; return tx;
    }
    // ronda 6 (Cote, 22 dic, viendo la vista a bordo: «Las manos se ven raras, no. Por favor, mándame una wea buena»): manos de
    // verdad. El modelo de mano de WebXR Input Profiles (licencia MIT, Amazon 2019; public/img/gp/mano-der.glb y mano-izq.glb)
    // trae sus huesos: se encadenan y se cierra el puño alrededor del aro, con el dorso y los nudillos hacia el piloto, los
    // dedos que dan la vuelta al aro por detrás y el pulgar por adentro; con el guante del color del equipo. En hg: x hacia
    // afuera del aro, y a lo largo del aro, z hacia el piloto. curl: lo que se dobla cada falange (radianes)
    // (GP_MANO_PRUEBA: solo para probar poses en el banco de pruebas)
    // ronda 7e (Code 0, 22 dic: «parecen un pulgar arriba flotando al lado del aro»; «tienen que tomar el aro a las 9 y a las
    // 3: los dedos envolviendo el aro por delante y el pulgar apoyado por dentro, no levantado»): la mano a las 9 y a las 3
    // (ang: el ángulo en el aro, justo sobre los rayos), los dedos hacia el centro (ft) cruzando el aro por delante, la palma
    // contra el aro (nt) y las puntas que lo rodean por detrás (curl); el pulgar queda bajo la palma, contra el aro
    var MANO = (typeof window !== 'undefined' && window.GP_MANO_PRUEBA) || { curl: [0.4, 1.2, 1.1], pulgar: [0.5, 0.8, 0.7], pEje: 'y', agarre: [0.01, -0.035, 0.012], esc: 1.08, ft: [-1, 0, 0], nt: [0, 0, -1], antebrazo: 0.4, giro: 0, ang: 0.1, linea: 0.05, codo: [1.4, 2.6, 0.8], mangaLuz: 0.06, pliegues: [0.3, 0.72], pliegue: 0.16, perfil: [[1.15, 0], [1.1, 0.3], [1.14, 0.55], [1, 0.8], [0.68, 0.93], [0.58, 1]], puno: 7, codoAncho: 1.15, entra: 0.012, franja: [6.75, 2.5], franjaGiro: 0.8, volGiro: 0.4, volMax: 0.4, volAlto: 0.3, grosor: 3.1, sombra: [0.03, 0.75] };
    // las sombras suaves del guante (Code 0, 22 dic: «nudillos marcados por el material»): con la mano ya cerrada, cada punto se
    // oscurece según cuánto guante tiene delante (entre los dedos, en los pliegues de los nudillos y en la palma) y queda claro
    // arriba de cada nudillo. Se calcula una vez (1360 puntos) y va en el color de cada punto
    function sombraMano(sm) {
      var geo = sm.geometry; var n = geo.attributes.position.count; var P = new Float32Array(n * 3); var v = new T.Vector3();
      sm.updateMatrixWorld(true); for (var i = 0; i < n; i++) { sm.boneTransform(i, v); P[3 * i] = v.x; P[3 * i + 1] = v.y; P[3 * i + 2] = v.z; }
      var g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(P, 3)); g2.setIndex(geo.index); g2.computeVertexNormals(); var N = g2.attributes.normal.array;
      var oc = new Float32Array(n); var R = MANO.sombra[0]; var mx = 0;
      for (i = 0; i < n; i++) { var o = 0; for (var j = 0; j < n; j++) { var dx = P[3 * j] - P[3 * i]; var dy = P[3 * j + 1] - P[3 * i + 1]; var dz = P[3 * j + 2] - P[3 * i + 2]; var d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R * R || d2 < 1e-10) continue; var dn = (dx * N[3 * i] + dy * N[3 * i + 1] + dz * N[3 * i + 2]) / Math.sqrt(d2); if (dn > 0.25) o += dn * (1 - Math.sqrt(d2) / R); } oc[i] = o; if (o > mx) mx = o; }
      var c = new Float32Array(n * 3); for (i = 0; i < n; i++) { var k = 1 - MANO.sombra[1] * Math.min(1, oc[i] / (mx * 0.6 || 1)); c[3 * i] = c[3 * i + 1] = c[3 * i + 2] = k; }
      geo.setAttribute('color', new T.BufferAttribute(c, 3)); g2.dispose();
    }
    // ronda 7d (Code 0, 22 dic: «los guantes son del mismo rojo que el auto y se pierden»): del color del equipo pero bastante
    // más oscuro, de cuero (tono), con el puño negro y una costura clara donde el puño se junta con el guante
    var GUANTE = { tono: 0.45, puno: '#121317', costura: '#e2ddd0' };
    function manoGLB(HM, sd, hg, gM, gl, gV, gC) {
      var B = {}; var SM = null; HM.traverse(function (o) { if (o.isBone) B[o.name] = o; if (o.isMesh) { SM = o; o.material = gV; o.layers.set(4); o.frustumCulled = false; } });
      if (!HM.userData.gpPuno) { // los huesos vienen sueltos (todos hijos del esqueleto): en cadena, para que al doblar uno se lleve los de la punta
        HM.updateMatrixWorld(true);
        ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].reduce(function (pa, j) { var b = B['thumb-' + j]; pa.attach(b); return b; }, B.wrist);
        ['index', 'middle', 'ring', 'pinky'].forEach(function (f) { ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].reduce(function (pa, j) { var b = B[f + '-finger-' + j]; pa.attach(b); return b; }, B.wrist); });
        ['index', 'middle', 'ring', 'pinky'].forEach(function (f) { ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'].forEach(function (j, i) { B[f + '-finger-' + j].rotation.x -= MANO.curl[i]; }); });
        ['metacarpal', 'phalanx-proximal', 'phalanx-distal'].forEach(function (j, i) { var ej = MANO.pEje || 'x'; B['thumb-' + j].rotation[ej] -= (ej === 'x' ? 1 : sd) * MANO.pulgar[i]; }); // (la izquierda es el espejo: los giros en y y en z, al revés)
        HM.userData.gpPuno = 1; if (SM && SM.isSkinnedMesh) sombraMano(SM);
      }
      // de la mano (dedos hacia -y, palma hacia -x en la derecha y +x en la izquierda) al aro: los dedos y la palma según
      // MANO.ft y MANO.nt (ronda 7e: dedos hacia el centro, -x, y la palma contra el aro, -z; el dorso hacia el piloto)
      var F = new T.Vector3(0, -1, 0); var N = new T.Vector3(-sd, 0, 0); var Ft = new T.Vector3().fromArray(MANO.ft); var Nt = new T.Vector3().fromArray(MANO.nt);
      var ms = new T.Matrix4().makeBasis(F, N, F.clone().cross(N)); var md = new T.Matrix4().makeBasis(Ft, Nt, Ft.clone().cross(Nt));
      var q = new T.Quaternion().setFromRotationMatrix(md.multiply(ms.transpose()));
      q.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), sd * MANO.giro)); // la mano en diagonal sobre el aro: el antebrazo llega desde abajo, no desde el centro
      var c = new T.Group(); c.quaternion.copy(q); c.scale.setScalar(MANO.esc); hg.add(c);
      var ag = new T.Vector3(sd * MANO.agarre[0], MANO.agarre[1], MANO.agarre[2]); HM.position.copy(ag).negate(); c.add(HM);
      // el puño del guante: sigue la mano desde la muñeca (un poco ovalado, como la muñeca) y la manga termina adentro
      var pu = new T.Mesh(new T.CylinderGeometry(0.031, 0.026, 0.05, 28, 1, true).translate(0, 0.076, 0), gM); pu.material.side = T.DoubleSide; pu.position.set(sd * 0.036, 0, 0.012); pu.scale.set(0.9, 1, 1); pu.layers.set(4); pu.frustumCulled = false; HM.add(pu);
      var cs = new T.Mesh(new T.TorusGeometry(0.0262, 0.0019, 6, 36).rotateX(Math.PI / 2).translate(0, 0.0525, 0), gC); cs.position.copy(pu.position); cs.scale.set(0.9, 1, 1); cs.layers.set(4); cs.frustumCulled = false; HM.add(cs);
      var wr = new T.Object3D(); wr.position.set(sd * 0.036, 0.096, 0.012).sub(ag).multiplyScalar(MANO.esc).applyQuaternion(q); wr.userData.eje = new T.Vector3(0, 1, 0).applyQuaternion(q); hg.add(wr); gl.push(wr); // el final del puño: ahí llega la manga, en la línea de la mano (eje: hacia el codo)
    }
    // el vidrio de los espejos cuando no hay imagen de atrás (modo liviano o pocos cuadros por segundo): vidrio oscuro con un
    // brillo suave, sin dibujos (Code 0, 22 dic: «muestran un dibujo de cielo y tribuna»; la imagen de verdad: espejos())
    function reflejo() {
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; var x = cv.getContext('2d');
      var g0 = x.createLinearGradient(0, 0, 0, 32); g0.addColorStop(0, '#20283a'); g0.addColorStop(1, '#0c0f16'); x.fillStyle = g0; x.fillRect(0, 0, 64, 32);
      var g1 = x.createLinearGradient(0, 0, 64, 32); g1.addColorStop(0, 'rgba(255,255,255,0.18)'); g1.addColorStop(0.35, 'rgba(255,255,255,0)'); g1.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g1; x.fillRect(0, 0, 64, 32);
      var t = new T.CanvasTexture(cv); keep.push(t); return t;
    }
    function manos(g) {
      // (gH: el puño del guante; gV: el guante con sus sombras en el color de cada punto)
      var gM = phong(CJ.casco, 70, 0.3); var gH = phong(GUANTE.puno, 20, 0.05); var gC = phong(GUANTE.costura, 10, 0.35); var gV = phong(CJ.casco, 34, 0.1); gV.vertexColors = true; var wM = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: MANO.mangaLuz }); keep.push(wM); // ronda 7k: tela, blanco mate (sin brillo especular ni gris metálico)
      wM.map = manga(CJ.casco); wM.emissiveMap = wM.map; var vM = phong('#17181d', 60, 0); var hM = phong('#2c2e35', 40, 0);
      var gO = phong(CJ.casco, 40, 0.16); // los pliegues del guante, un poco más oscuros
      function mesh(geo, m, par) { var me0 = new T.Mesh(geo, m); me0.layers.set(4); keep.push(geo); par.add(me0); return me0; }
      var cab = new T.Group(); cab.rotation.x = MIRA * D2R; g.add(cab); // la cabina cuelga de la cámara (va en ella al crear la cámara), sin la inclinación de la mirada
      var rig = new T.Group(); rig.position.set(0, VOL_Y, VOL_Z); rig.rotation.x = -0.42; cab.add(rig); // inclinado, mirando al piloto
      var vol = new T.Group(); rig.add(vol);
      mesh(new T.TorusGeometry(VOL_R, 0.021, 10, 44), vM, vol);
      // ronda 6 (Code 0: «el círculo rojo no se entiende»): el centro del volante, oscuro y chico, como uno de verdad
      mesh(new T.CylinderGeometry(0.03, 0.034, 0.03, 20).rotateX(Math.PI / 2), hM, vol);
      [[-1, 0], [1, 0], [0, -1]].forEach(function (d) { var sp = mesh(new T.BoxGeometry(VOL_R * 0.9, 0.02, 0.012), vM, vol); sp.position.set(d[0] * VOL_R * 0.5, d[1] * VOL_R * 0.5, 0); if (!d[0]) sp.rotation.z = Math.PI / 2; });
      mesh(new T.CylinderGeometry(0.022, 0.03, 0.34, 12).rotateX(Math.PI / 2).translate(0, 0, -0.17), hM, rig); // la columna, hacia el capó
      var gl = []; var arms = [];
      [-1, 1].forEach(function (sd) {
        var a = sd > 0 ? MANO.ang : Math.PI - MANO.ang; var hg = new T.Group(); hg.position.set(VOL_R * Math.cos(a), VOL_R * Math.sin(a), 0); hg.rotation.z = a; vol.add(hg);
        // ronda 6 (Code 0: «que se lean como manos con guante, con dedos que agarran el aro»): en hg, x apunta hacia afuera del
        // aro, y va a lo largo del aro y z hacia el piloto. El dorso de la mano del lado del piloto, cuatro dedos que dan la vuelta
        // al aro por afuera y por detrás (con sus nudillos), el pulgar por adentro y el puño del guante, del color del equipo
        var HM = AUTO && AUTO.mano ? AUTO.mano(sd) : null;
        if (HM) manoGLB(HM, sd, hg, gH, gl, gV, gC); // (el guante, de cuero: menos brillo y más sombra que el plástico)
        else { // sin el modelo de la mano (no cargó): el guante hecho con formas
          var dorso = mesh(new T.SphereGeometry(1, 20, 14), gM, hg); dorso.scale.set(0.026, 0.037, 0.014); dorso.position.set(0.008, -0.003 * sd, 0.03); // el dorso, sobre el aro, del lado del piloto
          [-0.0225, -0.0075, 0.0075, 0.0225].forEach(function (y, q) {
            var dd = mesh(new T.TorusGeometry(0.0272, 0.0078, 8, 18, 1.72 * Math.PI).rotateX(Math.PI / 2).rotateY(1.25 * Math.PI), q % 2 ? gO : gM, hg); dd.position.y = y; // el dedo: del dorso por afuera, por detrás del aro y la punta por adentro, hacia el piloto
            var nu = mesh(new T.SphereGeometry(0.0095, 10, 8), gM, hg); nu.position.set(0.026, y, 0.02); // el nudillo
          });
          var pu = mesh(new T.CapsuleGeometry(0.0085, 0.028, 4, 10), gM, hg); pu.position.set(-0.014, 0.016 * sd, 0.024); pu.rotation.set(0, 0, 0.5 * sd); // el pulgar, por adentro, hacia arriba
          var cuff = mesh(new T.CylinderGeometry(0.03, 0.026, 0.05, 18).rotateX(Math.PI / 2), gM, hg); cuff.position.set(0.026, -0.028 * sd, 0.058); // el puño del guante (la muñeca), hacia el piloto
          var wr = new T.Object3D(); wr.position.set(0.026, -0.03 * sd, 0.082); hg.add(wr); gl.push(wr);
        }
        // ronda 7i (Code 0: «más grueso, con forma de brazo, un poco más ancho cerca del codo»): el antebrazo, de la muñeca
        // (arriba, entra en el puño negro del guante) al codo (abajo, MANO.codoAncho veces más ancho)
        // ronda 7k: la forma del antebrazo (MANO.perfil, [radio en 0,021, altura de 0 = codo a 1 = muñeca]): ancho cerca del codo,
        // un leve abultamiento y angosto en la muñeca, donde entra el puño del guante (lo más ancho: MANO.codoAncho)
        var arm = mesh(new T.LatheGeometry(MANO.perfil.map(function (q) { return new T.Vector2(0.021 * q[0], q[1]); }), 24), wM, cab);
        // ronda 7j: la punta de la manga, redonda (sin la tapa plana del cilindro), con el puño negro del guante (también
        // en la textura de la manga, MANO.puno filas arriba, hacia la muñeca)
        var tapa = mesh(new T.SphereGeometry(0.021, 20, 12), gH, cab);
        arms.push({ m: arm, sd: sd, mano: !!HM, tapa: tapa });
      });
      // el tablero digital (como el del FF1600, Code 0: «que se lea en 1920 x 1080»): pantalla oscura con borde, la posición
      // grande y la vuelta debajo, también grande
      var tcv = document.createElement('canvas'); tcv.width = 320; tcv.height = 180; var tTx = new T.CanvasTexture(tcv); tTx.anisotropy = 4; keep.push(tTx);
      var tab = mesh(new T.PlaneGeometry(VOL_R * 1.02, VOL_R * 0.574), new T.MeshBasicMaterial({ map: tTx, fog: false }), vol); tab.position.set(0, VOL_R * 0.36, 0.024); tab.userData.cv = tcv; tab.userData.tx = tTx; tab.userData.txt = ''; // en el volante, sobre el centro
      var fM = phong(CJ.casco, 60, 0.3); var vG = new T.MeshBasicMaterial({ map: reflejo(), fog: false }); keep.push(vG); // el vidrio de los espejos: el reflejo de la noche
      var F = cabinaAutito(g, mesh, fM, vG);
      return { cab: cab, rig: rig, vol: vol, gl: gl, arms: arms, gM: gM, gH: gH, gV: gV, gO: gO, wM: wM, fM: fM, tab: tab, esp: F.esp, vG: vG, sv: 1, ff: F.ff, pintaFF: F.pinta };
    }
    // Ronda 6 (Cote por Code 0, 22 dic: «que se parezca a la foto del FF1600»): a bordo, una cabina propia con las proporciones
    // del FF1600, solo para esta cámara (capa 4): los costados de la cabina en V del color del equipo con su acolchado negro, la
    // nariz que baja hacia adelante con el número, las dos gomas delanteras con su llanta y la suspensión, los espejos sobre las
    // gomas (vidrio oscuro) y las piernas del conejo bajo el volante (buzo blanco con los detalles del equipo y botas hacia los
    // pedales). Medidas en metros del plano desde la cámara: s al costado, h hacia abajo, d hacia adelante (× k en escalaCabina)
    // Cote, 22 dic, mirando recta.png: «No estoy pidiendo que cambien el auto. El auto tiene que ser el mismo, el que tiene
    // cada monito. Pero la vista tiene que ser esta.»: el mismo encuadre (cámara baja tras el volante, el frente al centro con
    // el número, los costados a los lados, los espejos encima, el horizonte cerca del 45 %), con el autito chocador aprobado:
    // su capó ancho y redondo del color del equipo, su cabina con el borde negro y su anillo de goma negro
    // alrededor (sin ruedas a la vista)
    // ronda 7f (Code 0, 22 dic: «desde adentro la cabina todavía se lee como un fórmula»; «capó corto y redondo»; «el anillo
    // de goma negro, grueso, por delante y a los dos costados»; «los costados más altos y más cerca»; «espejos pegados a la
    // carrocería, sin palitos»): el capó es un domo ancho y bajo que termina pronto, el anillo de goma grueso lo rodea justo
    // delante y a los costados, los costados de la tina suben y se acercan, y los espejos van pegados al borde
    var FF = { capot: [[3.6, 2.2, 1.85, 4.2], [4.6, 3, 1.55, 4.3], [5.9, 3.3, 1.4, 4.4], [7.1, 3.1, 1.65, 4.45], [8, 2.5, 2.15, 4.5], [8.6, 1.5, 2.7, 4.5]],
      lados: [[-1.6, 1.7, 3.9, 2.3], [1, 2, 4.1, 2.35], [3, 2.7, 4.4, 2.4], [4.4, 3.4, 4.7, 2.45], [5.4, 4, 5, 2.5]], bajo: 4.4,
      goma: { r: 0.95, h: 3.5, pts: [[4.4, -3, 2.3], [4.5, 3, 2.3], [4.3, 6.5, 2.6], [3.7, 8.3, 2.8], [2.2, 9.2, 2.75], [0, 9.45, 2.75]] },
      espejo: { d: 4.6, s: 2.2, h: 1.05, w: 0.95, al: 0.5, pie: 0.35 }, numero: 5.2, numEsc: 1.6 };
    // ronda 7g (Code 0: «tienen que verse como el borde de la tina del autito chocador: más bajos, redondeados y abiertos
    // hacia los lados, sin converger»): FF.lados más abajo (h 2,3 a 2,5) y su borde interior se abre hacia adelante (s 1,7 a 4)
    var MANO_LADO = { pw: 2.3, borde: 0.3, tina: 0.55 }; // los costados: redondeados (supelipse), el borde de arriba y la tina
    function cabinaAutito(g, mesh, fM, vG) {
      var ff = new T.Group(); g.add(ff);
      var pin = phong(CJ.casco, 110, 0.36); pin.specular.setHex(0xb4b4b4); pin.side = T.DoubleSide; if (AUTO && AUTO.cielo && AUTO.cielo(T)) { pin.envMap = AUTO.cielo(T); pin.combine = T.MixOperation; pin.reflectivity = 0.14; }
      var neg = phong('#121317', 30, 0); var gom = phong('#0d0d0f', 14, 0); var lla = phong('#a7adb6', 90, 0.12); var cro = phong('#2b2e35', 60, 0);
      var bla = phong('#f4f5f8', 40, 0.22); var tin = phong('#2a2c33', 30, 0.06); var bota = phong('#18191d', 50, 0); // (tin: la tina de adentro, gris oscuro con sombra, no negro plano)
      function P(sv, h, d) { return [sv, -h, -d]; }
      // un cuerpo de secciones (supelipses): cada sección [d, medio ancho, h de arriba, h de abajo], centrado en sc
      function cuerpo(secs, sc, n, pw) {
        var pos = []; var idx = []; n = n || 28; pw = pw || 3;
        secs.forEach(function (c) { for (var i = 0; i < n; i++) { var f = i / n * 2 * Math.PI; var cx = Math.cos(f); var sy = Math.sin(f); var e = 2 / pw;
          var hc = (c[2] + c[3]) / 2; var hh = (c[3] - c[2]) / 2; pos.push.apply(pos, P(sc + c[1] * (cx < 0 ? -1 : 1) * Math.pow(Math.abs(cx), e), hc - hh * (sy < 0 ? -1 : 1) * Math.pow(Math.abs(sy), e), c[0])); } });
        for (var r = 0; r < secs.length - 1; r++) for (var i = 0; i < n; i++) { var a0 = r * n + i, a1 = r * n + (i + 1) % n, b0 = a0 + n, b1 = a1 + n; idx.push(a0, a1, b0, a1, b1, b0); }
        var L = secs.length - 1; var tip = pos.length / 3; var c0 = secs[L]; pos.push.apply(pos, P(sc, (c0[2] + c0[3]) / 2, c0[0] + 0.15)); for (i = 0; i < n; i++) idx.push(L * n + i, L * n + (i + 1) % n, tip);
        var c1 = secs[0]; var cola = pos.length / 3; pos.push.apply(pos, P(sc, (c1[2] + c1[3]) / 2, c1[0])); for (i = 0; i < n; i++) idx.push((i + 1) % n, i, cola); // la tapa de atrás (sin ella, por la abertura se veía adentro)
        var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
      }
      mesh(cuerpo(FF.capot, 0, 36, 3.2), pin, ff); // el capó
      // el anillo de goma negro alrededor del autito, como el de la pista
      var gp0 = FF.goma.pts; var anillo = gp0.map(function (p) { return new T.Vector3(p[0], -p[2], -p[1]); }).concat(gp0.slice(0, -1).reverse().map(function (p) { return new T.Vector3(-p[0], -p[2], -p[1]); })).concat([new T.Vector3(0, -2.9, 3.6)]); // (a los costados más arriba: asoma por fuera del costado, como el del autito)
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(anillo, true), 160, FF.goma.r, 14, true), gom, ff);
      // los costados de la cabina: del borde de adentro (que se cierra en V hacia la nariz) hacia afuera y abajo
      [-1, 1].forEach(function (sd) {
        var secs = FF.lados.map(function (l) { var si = l[1]; var so = l[2]; return [l[0], (so - si) / 2, l[3], FF.bajo]; });
        var sc = FF.lados.map(function (l) { return (l[1] + l[2]) / 2; });
        var geo = cuerpo(secs, 0, 24, MANO_LADO.pw); var pa = geo.attributes.position; for (var i = 0; i < pa.count; i++) { var r = Math.min(secs.length - 1, Math.floor(i / 24)); pa.setX(i, sd * (pa.getX(i) + sc[r])); } geo.computeVertexNormals();
        if (sd < 0) geo.index.array.reverse(); mesh(geo, pin, ff);
        // el acolchado negro del borde de adentro y la pared de adentro, negra
        var LD = FF.lados.slice(0, 4); var pts = LD.map(function (l) { return new T.Vector3(sd * (l[1] - 0.02), -(l[3] - 0.03), -l[0]); });
        mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, MANO_LADO.borde, 14, false), pin, ff); // el borde de arriba, redondeado y del color (como el autito por fuera)
        // la tina de adentro se abre hacia afuera, bajo el borde (no es una placa de frente a la cámara)
        var pw = []; var iw = []; LD.forEach(function (l, q) { pw.push(sd * (l[1] - 0.03), -(l[3] + 0.02), -l[0], sd * (l[1] + MANO_LADO.tina), -3.6, -l[0]); if (q) iw.push(2 * q - 2, 2 * q, 2 * q - 1, 2 * q, 2 * q + 1, 2 * q - 1); });
        var gw = new T.BufferGeometry(); gw.setAttribute('position', new T.Float32BufferAttribute(pw, 3)); gw.setIndex(iw); gw.computeVertexNormals(); var pared = mesh(gw, tin, ff); tin.side = T.DoubleSide;
        // la pierna del conejo: el muslo y la canilla (buzo blanco con la franja y la rodillera del equipo) y la bota
        var hip = new T.Vector3(sd * 0.48, -3.2, -0.6); var knee = new T.Vector3(sd * 0.56, -2.45, -3.25); var tob = new T.Vector3(sd * 0.38, -3.45, -5.3);
        [[hip, knee, 0.34, 0.3], [knee, tob, 0.29, 0.22]].forEach(function (t) { var L = t[0].distanceTo(t[1]); var q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), t[1].clone().sub(t[0]).normalize());
          var m0 = mesh(new T.CylinderGeometry(t[3], t[2], L, 18).translate(0, L / 2, 0), bla, ff); m0.position.copy(t[0]); m0.quaternion.copy(q);
          var fr = mesh(new T.CylinderGeometry(t[3] * 1.02, t[2] * 1.02, L * 0.9, 18, 1, true, Math.PI / 2 + sd * 0.55 - 0.3, 0.6).translate(0, L * 0.5, 0), fM, ff); fr.position.copy(t[0]); fr.quaternion.copy(q); });
        var rod = mesh(new T.SphereGeometry(0.34, 18, 12), fM, ff); rod.position.copy(knee); rod.scale.set(1, 0.75, 1.05); // la rodillera
        var bo = mesh(new T.CapsuleGeometry(0.2, 0.5, 4, 12), bota, ff); bo.position.copy(tob).add(new T.Vector3(0, -0.1, -0.2)); bo.rotation.x = Math.PI / 2 + 0.25; // la bota, hacia el pedal
      });
      // el piso de la cabina, negro
      var pi0 = mesh(new T.PlaneGeometry(2.4, 7).rotateX(-Math.PI / 2), tin, ff); pi0.position.set(0, -3.7, -2.2);
      // el número en la nariz, en un disco blanco, inclinado como la nariz
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; var nTx = new T.CanvasTexture(cv); keep.push(nTx);
      var nd = mesh(new T.CircleGeometry(0.62, 40), new T.MeshBasicMaterial({ map: nTx, transparent: true, fog: false }), ff);
      var hN = 0; var aN = 0; for (var q = 0; q < FF.capot.length - 1; q++) { var A = FF.capot[q]; var B = FF.capot[q + 1]; if (FF.numero >= A[0] && FF.numero <= B[0]) { var t = (FF.numero - A[0]) / (B[0] - A[0]); hN = A[2] + (B[2] - A[2]) * t; aN = Math.atan2(B[2] - A[2], B[0] - A[0]); } }
      nd.position.set(0, -hN + 0.035, -FF.numero); nd.rotation.x = -(Math.PI / 2 + aN); nd.scale.set(1, FF.numEsc, 1); // (un poco alargado: así se ve redondo desde la cabina)
      // los espejos de verdad (Code 0, 22 dic: «carcasa del color del equipo, vidrio que refleje y un brazo fino»): la carcasa
      // redonda, el vidrio con el reflejo de la noche (o la imagen de atrás, si el equipo da: espejos()) y un brazo fino
      var E = FF.espejo; var esp = [-1, 1].map(function (sd) {
        var e = new T.Group(); e.userData.sd = sd; e.position.set(sd * E.s, -E.h, -E.d); e.rotation.set(0.06, sd * 0.3, 0); ff.add(e);
        var mar = mesh(new T.SphereGeometry(1, 28, 16), fM, e); mar.scale.set(E.w * 0.56, E.al * 0.62, 0.2); mar.position.z = -0.1;
        var v0 = mesh(new T.CircleGeometry(1, 40), vG, e); v0.scale.set(E.w * 0.5, E.al * 0.52, 1); v0.position.z = 0.1; e.userData.vidrio = v0;
        var pie = mesh(new T.CylinderGeometry(0.12, 0.2, E.pie, 12), fM, e); pie.position.set(0, -E.al * 0.3 - E.pie / 2, -0.1); // (ronda 7f) el pie, corto y grueso: pegado al borde del costado
        return e;
      });
      function numero(col) { var cn = { '#e5413a': 1, '#3fb8ea': 2, '#2fb35a': 3, '#f2c12e': 4, '#9b5de5': 5 }; var x = cv.getContext('2d'); x.clearRect(0, 0, 256, 256);
        var n0 = AUTO && AUTO.numero ? AUTO.numero(T, col) : cn[String(col).toLowerCase()]; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(128, 128, 120, 0, 2 * Math.PI); x.fill(); x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke();
        if (n0) { x.fillStyle = '#111'; x.font = '900 170px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n0), 128, 138); } nTx.needsUpdate = true; nd.visible = !!n0; }
      function pinta(col, eq) { pin.color.set(col); pin.emissive.set(col); numero(eq || col); }
      pinta(CJ.casco);
      return { ff: ff, esp: esp, pinta: pinta };
    }
    var vA = new T.Vector3(); var vB = new T.Vector3(); var vC = new T.Vector3(); var vF = new T.Vector3(); var vG0 = new T.Vector3(); var vH = new T.Vector3(); var qF = new T.Quaternion(); var vY = new T.Vector3(0, 1, 0); var mI = new T.Matrix4();
    // ronda 7h (Code 0: «las DOS manos toman siempre el aro y giran con él, a las 9 y a las 3 del aro girado, como un piloto
    // real»): las manos van dentro del aro (vol), así que giran con él; el giro del aro tiene un tope (MANO.volMax) para que la
    // mano que baja no se salga del cuadro, y el aro va un poco más arriba (MANO.volAlto) para que quepa entera con el giro máximo
    function giroVolante(st) { var r = (st || 0) * MANO.volGiro; return -Math.max(-MANO.volMax, Math.min(MANO.volMax, r)); }
    function brazos(car) { // cada antebrazo, del codo (fuera de la vista, abajo) a la muñeca del guante
      var h = car.hands; h.rig.updateMatrix(); h.vol.updateMatrix();
      h.arms.forEach(function (ar, q) {
        var w = h.gl[q]; w.updateMatrix(); w.parent.updateMatrix(); vA.set(0, 0, 0).applyMatrix4(w.matrix).applyMatrix4(w.parent.matrix).applyMatrix4(h.vol.matrix).applyMatrix4(h.rig.matrix);
        var k = kP();
        // ronda 7i (Code 0: «el brazo viene del cuerpo del piloto, que está DEBAJO y detrás de la cámara. Cada antebrazo entra
        // desde el borde de abajo de la pantalla, en diagonal hacia su mano. El codo queda doblado fuera de cuadro»): el codo, abajo
        // y cerca del cuerpo (s, h, d como en FF), por dentro de la tina (FF.lados) y siempre por debajo de la muñeca en la pantalla
        vB.set(ar.sd * MANO.codo[0] * k, -MANO.codo[1] * k, -MANO.codo[2] * k);
        if (ar.mano) vC.copy(w.userData.eje).transformDirection(w.parent.matrix).transformDirection(h.vol.matrix).transformDirection(h.rig.matrix).multiplyScalar(MANO.antebrazo * h.sv).add(vA);
        if (ar.mano) vB.lerp(vC, MANO.linea); // con las manos de verdad: el antebrazo, entre la línea de la mano y el hombro (la muñeca apenas doblada)
        ar.m.position.copy(vB); vA.sub(vB); var L0 = vA.length();
        ar.m.quaternion.setFromUnitVectors(vY, vA.multiplyScalar(1 / L0));
        // ronda 7g (Code 0: «que se vean los antebrazos, con el buzo blanco y la franja del color del equipo»): la manga gira
        // sobre su eje para que la franja (al medio de la textura, el lado -z del cilindro) quede hacia la cámara y hacia afuera
        if (ar.mano) { vF.copy(vA).multiplyScalar(L0 * 0.5).add(vB).negate().normalize(); vF.x += ar.sd * MANO.franjaGiro; vF.addScaledVector(vA, -vF.dot(vA)).normalize();
          vG0.set(0, 0, -1).applyQuaternion(ar.m.quaternion); qF.setFromAxisAngle(vA, Math.atan2(vA.dot(vH.crossVectors(vG0, vF)), vG0.dot(vF))); ar.m.quaternion.premultiply(qF); } var ga = ar.mano ? MANO.grosor : 1.2; var Lm = ar.mano ? L0 - MANO.entra * h.sv : L0; ar.m.scale.set(h.sv * ga, Lm, h.sv * ga); // (la manga entra en el puño del guante, en su mismo eje: sin cortes)
        if (ar.tapa) { ar.tapa.position.copy(vA).multiplyScalar(Lm).add(vB); ar.tapa.quaternion.copy(ar.m.quaternion); var rt = MANO.perfil[MANO.perfil.length - 1][0]; ar.tapa.scale.set(h.sv * ga * rt, h.sv * ga * rt * 0.6, h.sv * ga * rt); }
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
    var cam = new T.PerspectiveCamera(LENTE_V, GW / GH, 0.05, 3200); cam.layers.enable(1); cam.layers.enable(2); cam.rotation.order = 'YXZ'; cam.position.set(0, EYE, 0.1); cam.rotation.x = -1 * D2R; me.g.add(cam);
    if (me.hands) { me.g.remove(me.hands.cab); cam.add(me.hands.cab); escalaCabina(me.hands); }
    // los espejos con imagen (solo si el equipo va a 50 cuadros por segundo o más y no se piden sin lados): a ¼ de la
    // resolución y 15 veces por segundo
    var espRT = null; var espT = 0;
    var mcam = new T.PerspectiveCamera(16, MW / MH, 0.5, 900); mcam.layers.enable(2); mcam.position.set(0, 0.95, 0.1); mcam.rotation.set(-0.02, Math.PI, 0); me.g.add(mcam); // el espejo del medio, mirando hacia atrás (solo los otros)
    var lcam = new T.PerspectiveCamera(22, 2, 0.3, 600); lcam.position.set(-0.55, 0.68, -0.3); lcam.rotation.set(-0.03, Math.PI - 12 * D2R, 0); me.g.add(lcam); // los espejos de los costados, girados 12° hacia afuera
    var rcam = new T.PerspectiveCamera(22, 2, 0.3, 600); rcam.position.set(0.55, 0.68, -0.3); rcam.rotation.set(-0.03, Math.PI + 12 * D2R, 0); me.g.add(rcam);

    var bx = new T.Vector3(); var by = new T.Vector3(); var bz = new T.Vector3(); var up = new T.Vector3(0, 1, 0); var M4 = new T.Matrix4();
    function place(car, fr, off, yaw, rollExtra) { // poner un auto en la pista: fr = fracción de la vuelta, off = metros a la derecha
      var ii = ((fr % 1) + 1) % 1 * N; var k = Math.floor(ii) % N; var k2 = (k + 1) % N; var t = ii - Math.floor(ii);
      var hx = HX[k] + (HX[k2] - HX[k]) * t; var hz = HZ[k] + (HZ[k2] - HZ[k]) * t; var hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
      var cy0 = Math.cos(yaw); var sy0 = Math.sin(yaw); var fx = hx * cy0 - hz * sy0; var fz = hz * cy0 + hx * sy0; // el auto apunta un poco hacia donde dobla
      var tb = TB[k] + (TB[k2] - TB[k]) * t; var b = Math.atan(tb) + (rollExtra || 0);
      bx.set(-fz, 0, fx); by.copy(up); var cb = Math.cos(b); var sb = Math.sin(b);
      var rx = bx.x * cb + up.x * sb; var ry = bx.y * cb + sb; var rz = bx.z * cb; var ux = -bx.x * sb; var uy = cb; var uz = -bx.z * sb;
      bx.set(rx, ry, rz); by.set(ux, uy, uz); bz.set(-fx, 0, -fz);
      var px = PX[k] + (PX[k2] - PX[k]) * t; var pz = PZ[k] + (PZ[k2] - PZ[k]) * t; var nx = -hz; var nz = hx;
      var hy = off < -HW - APW ? 0 : off < -HW ? (off + HW + APW) * APT : Y0 + (Math.min(off, WALL) + HW) * tb;
      M4.makeBasis(bx, by, bz); M4.setPosition(px + nx * off, hy, pz + nz * off);
      car.g.matrix.copy(M4); car.g.matrixWorldNeedsUpdate = true;
    }

    // el tablero: la posición grande al medio y la vuelta chica (se dibuja solo si cambia)
    function tablero(S, others, M, V) {
      var t = me.hands && me.hands.tab; if (!t) return;
      // (S.pos del celular es la memoria de los adelantamientos, un objeto: salía «[object Object]» en la pantallita del volante)
      var pos = 1; others.forEach(function (q) { if (q.d > S.d) pos++; }); if (typeof S.pos === 'number') pos = S.pos;
      var lap = Math.max(1, Math.min(V, Math.floor(S.d / (M / V)) + 1)); var txt = 'P' + pos + '|V ' + lap + '/' + V;
      if (txt === t.userData.txt) return; t.userData.txt = txt;
      var x = t.userData.cv.getContext('2d'); var w = t.userData.cv.width; var h = t.userData.cv.height; // (ronda 6: que «V 1/3» se lea en 1920 x 1080)
      x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#59606c'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.strokeStyle = '#1c2027'; x.lineWidth = 4; x.strokeRect(14, 14, w - 28, h - 28);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = '900 104px Arial, Helvetica, sans-serif'; x.fillText('P' + pos, w / 2, h * 0.38);
      x.fillStyle = '#8af0ff'; x.font = '900 52px Arial, Helvetica, sans-serif'; x.fillText('V ' + lap + '/' + V, w / 2, h * 0.79);
      t.userData.tx.needsUpdate = true;
    }
    // los espejos de los costados con la pista de verdad (Code 0, 22 dic: «que muestren de verdad la pista de atrás de cada
    // lado, con los autos que vienen»): una cámara por lado, desde el vidrio del espejo mirando hacia atrás y un poco hacia
    // afuera, en una imagen chica (ESP_RT, 128 x 64) que se dibuja cada ESP_CADA cuadros. Se apagan (vidrio oscuro) con
    // S.sinLados (modo liviano) o si los cuadros por segundo bajan de ESP_FPS[0]; vuelven sobre ESP_FPS[1]. El respaldo 2D no
    // los tiene. Sin la gente (capa 2) ni la cabina (capa 4)
    var ESP_RT = [128, 64]; var ESP_CADA = 3; var ESP_FPS = [24, 28]; var espOn = false; var espN = 0; var vEsp = new T.Vector3();
    function espejos(S) {
      var h = me.hands; if (!h || !h.esp) return; var f = dyn.fps || 0;
      espOn = !S.sinLados && S.cam !== 'atras' && f > 0 && (espOn ? f >= ESP_FPS[0] : f >= ESP_FPS[1]);
      if (!espOn) { if (espRT) { h.esp.forEach(function (e) { e.userData.vidrio.material = h.vG; e.userData.vidrio.scale.x = Math.abs(e.userData.vidrio.scale.x); }); espRT.forEach(function (r) { r.dispose(); }); espRT = null; } return; }
      if (!espRT) {
        espRT = [0, 1].map(function () { return new T.WebGLRenderTarget(ESP_RT[0], ESP_RT[1]); }); espN = 0;
        h.esp.forEach(function (e, q) { var m = new T.MeshBasicMaterial({ map: espRT[q].texture, fog: false }); keep.push(m); e.userData.vidrio.material = m; e.userData.vidrio.scale.x = -Math.abs(e.userData.vidrio.scale.x); });
      }
      if (espN++ % ESP_CADA) return;
      [lcam, rcam].forEach(function (c, q) { var e = h.esp[q]; e.userData.vidrio.getWorldPosition(vEsp); me.g.worldToLocal(vEsp); c.position.copy(vEsp); c.updateMatrixWorld(); R.setRenderTarget(espRT[q]); R.render(scene, c); });
      R.setRenderTarget(null);
    }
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
        if (me.cur && AUTO && AUTO.ruedas) me.cur.children.forEach(function (ch) { if (ch.userData.k) AUTO.ruedas(ch, fMe * TRACK_M / ch.userData.k); }); // las ruedas chicas (se ven con la cámara de atrás)
        me.fw.forEach(function (w) { w.rotation.y = -(S.steer || 0) * 0.12; }); // las ruedas: giro × 0,12 rad
        if (me.sw) me.sw.rotation.z = -(S.steer || 0) * 0.5; // el volante: giro × 0,5 rad
        if (me.hands) { me.hands.vol.rotation.z = giroVolante(S.steer); brazos(me); } // el volante del conejo, con sus dos manos
        // la cabeza del piloto (experto en simracing, 20 dic): ruido de 2 a 3 mm entre 18 y 25 Hz según v², cabeceo de 0,2° a
        // 1,5 Hz, al frenar el morro baja 0,8° en 150 ms y la cabeza va 2 cm adelante, al acelerar sube 0,3°; en la curva la
        // cabeza se inclina 1° hacia afuera y la mirada gira 4° hacia el ápice; el horizonte compensa el 30 % del peralte
        var vv = Math.min(1, (S.v || 0) / 16); var br = S.br || 0; var th = S.th || 0;
        var a = 1 - Math.exp(-dt / 0.05);
        dyn.pitch += ((-0.8 * br + 0.3 * th * (1 - br)) * D2R - dyn.pitch) * a; dyn.fwd += (0.02 * br - dyn.fwd) * a;
        var ka0 = S.kick ? (now - S.kick) / 1000 : 9; var kick = ka0 >= 0 && ka0 < 1.2 ? Math.sin(Math.min(1, ka0 / 0.12) * Math.PI / 2) * Math.exp(-ka0 / 0.35) : 0; // el empuje de la batería
        var ki = Math.floor(((fMe % 1) + 1) % 1 * N) % N; var kk = K[ki]; var bank = Math.atan(TB[ki]);
        // ---- la cabeza a bordo (experto en carreras, 22 dic) ----
        // los cuadros por segundo reales (la vibración siempre bajo 0,45 de ellos)
        if (dt > 0) dyn.fps = dyn.fps ? dyn.fps * 0.9 + 0.1 / dt : 1 / dt; var fps = dyn.fps || 30;
        var u = Math.min(1, (S.v || 0) * (S.k || 1) / 16); var kmh = (S.v || 0) * (S.k || 1) * 15; var kz = kP();
        // el peralte del plano (GP_PLANO.peralte(f), en grados) y, sin plano, el de la pista
        var fr0 = ((fMe % 1) + 1) % 1; var betaP = PLANO && PLANO.peralte ? PLANO.peralte(fr0) * D2R : bank;
        // la carga lateral: n = (v² κ cos β − g sin β) / g, con la velocidad del mundo = la mostrada × 2,74; L = n / n máx
        var vw = kmh * 2.74 / 3.6; var nL = (vw * vw * KAP[ki] * Math.cos(betaP) - 9.81 * Math.sin(betaP)) / 9.81;
        var vwM = 240 * 2.74 / 3.6; var nMax = Math.max(0.5, (vwM * vwM * KAPM * Math.cos(BANK_C) - 9.81 * Math.sin(BANK_C)) / 9.81);
        var L = Math.max(-1, Math.min(1, nL / nMax));
        var al = 1 - Math.exp(-dt / 0.18); dyn.lean = (dyn.lean || 0) + (Math.max(-2.5, Math.min(2.5, 2.0 * L)) * D2R - (dyn.lean || 0)) * al; dyn.sh = (dyn.sh || 0) + (0.25 * L - (dyn.sh || 0)) * al;
        // la mirada hacia el vértice: 6° × (κ medio segundo adelante / κ de la curva), con tope de 7°
        var kA = KAP[(ki + Math.round((S.v || 0) * (TRACK_M / lapU) * 0.5 / (TRACK_M / N))) % N]; var lk = Math.max(-7, Math.min(7, 6 * kA / KAPM)) * D2R;
        dyn.look = (dyn.look || 0) + (lk - (dyn.look || 0)) * (1 - Math.exp(-dt / 0.3));
        // la vibración: ruido suavizado a 8 + 6u Hz (bajo 0,45 × los cuadros por segundo), 7 mm × u² de alto y 0,06° × u² de cabeceo
        var fv = Math.min(8 + 6 * u, 0.45 * fps); dyn.ph = ((dyn.ph || 0) + 2 * Math.PI * fv * dt) % 6283.2;
        var nz1 = 0.62 * Math.sin(dyn.ph) + 0.38 * Math.sin(1.618 * dyn.ph + 1.3); var nz2 = 0.6 * Math.sin(1.27 * dyn.ph + 0.4) + 0.4 * Math.sin(2.13 * dyn.ph + 2.1);
        var noise = 0.007 * kz * u * u * nz1; var vibP = 0.06 * D2R * u * u * nz2;
        // los pianos (por dentro, en las curvas): 0,25° a 10u Hz (5 Hz como mínimo)
        var piano = 0; var latM0 = S.lat * LANE * HW; if (kr[ki] > 0.5 && latM0 < -HW + 1.0) { var fp = Math.min(Math.max(5, 10 * u), 0.45 * fps); dyn.pp = ((dyn.pp || 0) + 2 * Math.PI * fp * dt) % 6283.2; piano = (Math.sin(dyn.pp) > 0 ? 1 : -1) * 0.25 * D2R; }
        // el roce con el muro: 1,2° de inclinación, 0,15 m y 0,5° de giro hacia el lado del choque, 0,12 s, máximo un golpe cada 0,3 s
        if (S.wall && S.wall !== dyn.wallT && now - S.wall < 300 && (!dyn.golpe || now - dyn.golpe > 300)) { dyn.wallT = S.wall; dyn.golpe = now; dyn.lado = latM0 >= 0 ? 1 : -1; }
        var ro = dyn.golpe ? Math.exp(-(now - dyn.golpe) / 120) : 0; if (ro < 0.01) ro = 0; var lado = dyn.lado || 0;
        if (S.cam === 'atras') { cam.layers.enable(3); cam.layers.disable(4); } else { cam.layers.disable(3); cam.layers.enable(4); }
        if (S.cam === 'atras') { // la cámara de atrás (la del que ataca, en la pantalla grande)
          cam.fov = 50; cam.near = 0.05; cam.position.set(0, 1.9 + noise, 6.2 + kick * 0.3); cam.rotation.set(-7 * D2R, 2 * D2R * kk, -0.5 * bank);
        } else if (!AUTO || !me.hands) {
          cam.fov = 52; cam.near = 0.05; cam.position.set(0, EYE + noise, 0.1 - dyn.fwd + kick * 0.05);
          cam.rotation.set(-1 * D2R + dyn.pitch + kick * 0.6 * D2R, 4 * D2R * kk, -(0.3 * bank + 1 * D2R * kk));
        } else { // a bordo: la cámara pegada al auto, OJO_ABORDO sobre la pista y ATRAS_ABORDO detrás de los ojos del conejo
          cam.fov = LENTE_V; cam.near = 0.2 * kz;
          cam.position.set(dyn.sh * kz + ro * 0.15 * kz * lado, OJO_ABORDO * kz + noise, zOjo + ATRAS_ABORDO * kz - dyn.fwd * esc + kick * 0.05 * esc);
          // el horizonte: el auto va con el peralte de la pista; la cabeza deja el 60 % del peralte del plano, se inclina hacia
          // afuera con la carga y con el roce, y nunca pasa de 12° en total
          var roll = (1 - COMPENSA) * betaP - dyn.lean + piano - ro * 1.2 * D2R * lado; roll = Math.max(-12 * D2R, Math.min(12 * D2R, roll));
          cam.rotation.set(-MIRA * D2R + dyn.pitch + vibP + kick * 0.6 * D2R, dyn.look - ro * 0.5 * D2R * lado, roll - bank);
          tablero(S, others, M, V);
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
          if (c.cur && AUTO && AUTO.ruedas) AUTO.ruedas(c.cur, q.d / lapU * TRACK_M / c.cur.userData.k); // las ruedas chicas giran con lo que avanza
        });
        for (var u = used; u < rivals.length; u++) rivals[u].g.visible = false;
        crowdM.uniforms.uT.value = (now % 100000) / 1000; crowd.count = S.pocaGente ? nP3 : nP; setLuces(S.luces);
        confeti.visible = !!S.festejo; // ronda 6 (Code 0): el confeti solo con el festejo, no durante la carrera
        cfM.uniforms.uT.value = (now % 600000) / 1000; me.g.updateMatrixWorld(); cam.getWorldPosition(cfM.uniforms.uCam.value); cfM.uniforms.uPx.value = (GH * this.q) / (2 * Math.tan((cam.fov * D2R) / 2));
        scene.updateMatrixWorld();
        R.setScissorTest(true);
        R.setViewport(0, MH, GW, GH); R.setScissor(0, MH, GW, GH); R.render(scene, cam);
        if (S.cam !== 'atras' && !S.sinEspejos) {
          R.setViewport(0, 0, MW, MH); R.setScissor(0, 0, MW, MH); R.render(scene, mcam);
        }
        R.setScissorTest(false);
        espejos(S);
        return cv;
      },
      dispose: function () { keep.forEach(function (x) { try { x.dispose(); } catch (e) { /* sigue */ } }); R.dispose(); },
      info: function () { return { people: nP, calls: R.info.render.calls, tris: R.info.render.triangles }; },
    };
  }
  window.GP3D = { create: create };
})();
