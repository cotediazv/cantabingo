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
  // /gps ronda 4b (Code 0, 22 dic, punto 28, opción 3: el plano y el encuadre aprobados NO se tocan): la sensación de
  // velocidad sube con efectos, solo cuando el celular de /gps los pide (S.velFx). La vibración: alto y cabeceo como mucho
  // (× u², u = velocidad / tope), de media cero (el horizonte medio no cambia), apagada en el modo liviano o bajo 24 cps.
  // El turbo: el lente se abre hasta +6° y vuelve suave (τ = 0,35 s) al lente aprobado.
  var VEL_DET = { asfalto: 0.5, piano: 1 }; // (ronda 5, S6: el detalle a bordo)
  var VEL = { vibAlto: 0.012, vibCab: 0.3, piano: 0.55, fovTurbo: 6, fovTau: 0.35, minCps: 24 }; // (ronda 5, S4: cabeceo de 0,3° a fondo; el piano, un golpe de 0,55°)
  function velVib(u, liv) { u = Math.max(0, Math.min(1, u || 0)); return liv ? 0 : u * u; } // (ronda 5, F2: el margen 24/28 lo decide el celular: S.velFx.liv)
  function velFov(f, turbo, dt) { var obj = turbo ? VEL.fovTurbo : 0; var n = f + (obj - f) * (1 - Math.exp(-Math.max(0, dt || 0) / VEL.fovTau)); return !turbo && n < 0.01 ? 0 : n; }
  var MIRA = 3.7; // grados hacia abajo: el horizonte al 45 % desde arriba
  var COMPENSA = 0.4; // la cabeza compensa el 40 % del peralte (se ve 9° en la curva de 15° y 1,8° en la recta de 3°)

  // Las medidas del estadio en UN solo objeto (Cote vía Code 0, 22 dic: «todo sale del plano maestro»): cuando esté el plano
  // (window.GP_PLANO u o.plano, rama gp-plano), lo de su `escena` reemplaza estos valores, sin tocar el resto. La línea central
  // (la forma del óvalo) no está aquí: la da carrera-ui.js con `path` (la misma del tablero).
  // Escala (Cote por Code 0, 22 dic: la pista de 13 m «demasiado flaca»; tiene el ancho completo del tablero): la forma del
  // tablero (geoFor 1600 x 900 'full', T = 127,8 unidades) a 0,2715 m por unidad: vuelta de unos 1.042 m, pista de 34,7 m
  // (5 carriles de 6,94 m) y el auto de 2,76 m, chico en una pista amplia. La vista a bordo va en esta misma escala.
  // Pits y bordes (medidas reglamentarias del experto en sim racing, 22 dic, puntos 1 a 4; se cuentan desde la línea blanca
  // interior de la recta de la meta hacia el pasto): apron de 7 m, muro de pits de 1,0 x 0,6 m con reja, vía rápida de 3,3 m,
  // zona de trabajo de 8,2 m con 5 recuadros, 5 garajes de 6 m de ancho y 6 m de fondo (de -15 a +15 m de la meta), líneas de
  // 60 km/h a -60 y +60 m, entrada a -166 m (segunda mitad de la curva 4) y salida por el apron de la curva 1 hasta +235 m con
  // línea continua; pianos de 1,0 m y barrera interior de 1,0 x 0,6 m en el borde de adentro del apron.
  // Plano v5 (22 dic, ronda del consejo): 4 carriles de 8,675 m; el auto lo marca el carril (0,9 del carril: 13,63 m de largo y
  // 11,04 m de alto con las orejas del conejo); pits en proporción al auto (5 boxes de 17,8 m de -44,5 a +44,5, garajes de
  // 16,4 m de fondo, vía rápida y zona de trabajo de 10,2 m, muro de pits de -110 a +110, aberturas de ±110 a ±166 y rampas
  // suaves de 95 m de ±110 a ±205); cámaras del plano (dron fijo a 295 m mirando abajo, frente, costado, meta, por detrás y a
  // bordo a 6,74 m). Todo sale del plano (window.GP_PLANO); estos valores son los mismos, por si el plano no carga.
  var ESCENA = {
    vuelta: 1042, medioAncho: 17.35, medioAnchoAbordo: 17.35, carril: 8.675, autoLargo: 13.632, autoAlto: 11.036, ojosAbordo: 6.741,
    genteSentada: 1.3, butacaCada: 0.8,
    pianoAncho: 1.0, pianoAlto: 0.09, apronAncho: 7.0, barreraOff: 7.0, barreraAlto: 1.0, barreraGrueso: 0.6, pitsVia: 30.95,
    muroPitsAlto: 1.0, rejaPitsAlto: 3.2, viaRapida: 10.2, zonaTrabajo: 10.2, garajeFondo: 16.4, garajeAncho: 17.8,
    boxesDesde: -44.5, pitLimite: 60, pitEntrada: -205, pitSalida: 205, muroDesde: -110, muroHasta: 110, continuaDesde: 110, rectaMedia: 120.9,
    letreroAncho: 6.2, letreroAlto: 1.15, letreroCada: 7, letreroAltura: 1.75, portonAlto: 4.6, garajeAlto: 5.2,
    dronAltura: 295, dronLente: 46, corte: 6,
    // La escala de lo humano y lo construido (Cote, 22 dic: la gente, las tribunas, los muros, la reja, la barrera, el muro de
    // pits, los garajes y los letreros crecen hasta verse bien junto al auto; Cote confirmó ×2,5, una persona de 4,25 m): la
    // clave `escalaHumana` del plano; 2,5 si no está
    escalaHumana: 2.5,
  };
  function escena(o) {
    var m = {}; var k; for (k in ESCENA) m[k] = ESCENA[k]; var pl = o.plano || window.GP_PLANO; var e = pl && pl.escena; var dd = (pl && pl.datos) || pl || {};
    var num = function (v, d) { return typeof v === 'number' ? v : d; };
    if (e) for (k in e) if (Object.prototype.hasOwnProperty.call(m, k) && typeof e[k] === 'number') m[k] = e[k];
    m.pitsVia = Math.abs(m.pitsVia); // en el plano v5, con su signo (hacia adentro)
    if (dd.pianos) m.pianoAlto = num(dd.pianos.alto, m.pianoAlto); // a ras del asfalto (plano v5)
    m.escalaHumana = num(dd.escalaHumana, num(e && e.escalaHumana, m.escalaHumana));
    var ehO = dd.escalaHumana && typeof dd.escalaHumana === 'object' ? dd.escalaHumana : null; if (ehO) m.escalaHumana = num(ehO.factor, m.escalaHumana);
    if (pl && pl.auto) { m.autoLargo = num(pl.auto.largo, m.autoLargo); m.autoAlto = num(pl.auto.alto, m.autoAlto); }
    var pt = pl && pl.pits;
    if (pt) { // los pits del plano
      m.viaRapida = num(pt.viaRapida && pt.viaRapida.ancho, m.viaRapida); m.zonaTrabajo = num(pt.zonaTrabajo && pt.zonaTrabajo.ancho, m.zonaTrabajo);
      m.garajeFondo = num(pt.garajes && pt.garajes.fondo, m.garajeFondo);
      var fb = pt.filaBoxes || pt.boxes; m.garajeAncho = num(fb && fb.ancho, m.garajeAncho); m.boxesDesde = num(fb && fb.desde, m.boxesDesde);
      m.muroPitsAlto = num(pt.muroPits && pt.muroPits.alto, m.muroPitsAlto);
      if (pt.muroPits && pt.muroPits.aLoLargo) { m.muroDesde = num(pt.muroPits.aLoLargo.desde, m.muroDesde); m.muroHasta = num(pt.muroPits.aLoLargo.hasta, m.muroHasta); }
      m.pitEntrada = num(pt.entrada && pt.entrada.separa, num(pt.entrada, m.pitEntrada)); m.pitSalida = num(pt.salida && pt.salida.dentroDelCarril1, num(pt.salida, m.pitSalida));
      m.continuaDesde = num(pt.lineaContinua && pt.lineaContinua.desde, m.continuaDesde);
      m.pitLimite = num(pt.lineasAmarillas && pt.lineasAmarillas[1], m.pitLimite); m.rectaMedia = num(pt.rectaLarga, 2 * m.rectaMedia) / 2;
      if (pt.trazadoNodos && pt.trazadoNodos.length > 1) m.nodos = pt.trazadoNodos; // [metros desde la meta, off del centro, ancho]
      else if (pt.trazado && pt.trazado.length > 1) m.nodos = pt.trazado.map(function (t) { return [t[0], t[1], m.viaRapida]; });
    }
    var bi = dd.barreraInterior; if (bi && bi.tramos) { m.tramos = bi.tramos; m.amort = bi.amortiguadores || []; }
    if (pl && pl.boxes && pl.boxes.length) m.equipos = pl.boxes.map(function (b) { return [b.equipo, b.color]; });
    if (pl && pl.camaras) m.camaras = pl.camaras;
    if (pl && pl.parrilla && pl.parrilla.puestos) m.parrilla = pl.parrilla.puestos;
    if (ehO && ehO.base) { // el plano v5 final trae la gente y lo construido ya multiplicado por el factor: aquí van las medidas de base (gp3d.js las multiplica por escalaHumana)
      var bs = ehO.base; m.genteSentada = num(bs.sentada, m.genteSentada); m.butacaCada = num(bs.butaca, m.butacaCada); m.barreraAlto = num(bs.barreraAlto, m.barreraAlto); m.barreraGrueso = num(bs.barreraGrueso, m.barreraGrueso);
      m.muroPitsAlto = m.barreraAlto; m.letreroAncho = num(bs.letreroAncho, m.letreroAncho); m.letreroAlto = num(bs.letreroAlto, m.letreroAlto); m.letreroCada = num(bs.letreroCada, m.letreroCada); m.letreroAltura = num(bs.letreroCentro, m.letreroAltura);
      m.portonAlto = num(bs.portonAlto, m.portonAlto); m.garajeAlto = num(bs.garajeAlto, m.garajeAlto);
    }
    if (bi && typeof bi.desde === 'number') { m.barreraDesde = bi.desde; m.barreraHasta = bi.hasta; } // la barrera interior: de su cara del apron hacia el pasto
    if (pl && typeof pl.peralte === 'function') m.peralteF = pl.peralte; // el peralte de cada punto (grados), el del plano
    return m;
  }
  // los 5 equipos (los colores de las tarjetas), para los garajes
  var EQUIPOS = [['Rojo', '#e5413a'], ['Celeste', '#3fb8ea'], ['Verde', '#2fb35a'], ['Amarillo', '#f2c12e'], ['Morado', '#9b5de5']];

  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function create(o) {
    var T = window.THREE; if (!T) throw new Error('sin three.js');
    var EM = escena(o); var EQ = EM.equipos || EQUIPOS; var TRACK_M = o.trackM || EM.vuelta;
    // La toma de estadio de la tele (ronda 2, 22 dic: «TELE = el óvalo aprobado»): o.estadio con o.w x o.h; una cámara alta y
    // en ángulo, como la imagen aprobada, con los 5 autos donde los pone la tele (estadio(), más abajo)
    var EST = !!o.estadio; var CW = EST ? o.w || 1280 : GW; var CH = EST ? o.h || 720 : GH + MH;
    // Una sola escala realista en el estadio (Cote, 22 dic: auto de unos 2 m, conejo de 1,5 m con orejas, gente de 1,70 m,
    // pista de 13 m de ancho): las medidas de ESCENA (a bordo, el medio ancho sigue en 8,5)
    var EH = EM.escalaHumana; // la escala de lo humano y lo construido (plano: escalaHumana)
    var HW = EST ? EM.medioAncho : EM.medioAnchoAbordo; var WALL = HW + 0.35; var APW = EM.apronAncho; var Y0 = APW * APT;
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    if (o.ojoAbordo) OJO_ABORDO = o.ojoAbordo; if (o.atrasAbordo != null) ATRAS_ABORDO = o.atrasAbordo; // (para probar la toma; el juego usa las constantes)
    var R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    // a 1,5 veces la resolución (Cote, 21 dic: «todo se ve muy pixelado… como los videojuegos de los 80»); un celular lento vuelve a 1 (setQ)
    var Q = o.q || (EST ? 1 : 1.5); R.setPixelRatio(Q); R.setSize(CW, CH, false); R.autoClear = true;
    var scene = new T.Scene();
    var POV0 = window.GP_POV || null; // (prueba POV realista: ACES, sRGB, sombras suaves y el entorno para la laca)
    if (POV0 && POV0.real) { R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = POV0.expo || 1; R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; }
    var FOG = new T.Color('#c4d3e0'); scene.fog = new T.Fog(FOG, 450, 2200); scene.background = FOG;
    // la luz que Cote aprobó para los autos («Sí», 22 dic), fija para todo el Grand Prix: hemisférica, una principal y un relleno
    var hemi = new T.HemisphereLight(0xffffff, 0x3a3a4a, 0.4); scene.add(hemi);
    var sun = new T.DirectionalLight(0xffffff, 1.15); sun.position.set(-3, 10, 4); scene.add(sun);
    var fill = new T.DirectionalLight(0xdfe6ff, 0.35); fill.position.set(6, 4, -6); scene.add(fill);
    var AMB = 0.62; var AMB_PISTA = 1; // el estadio y el asfalto bajo esa luz (ver más abajo, antes de los autos)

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
    for (i = 0; i < N; i++) { var p = raw[i]; PX.push((p.x - cx) * sc); PZ.push((p.y - cy) * sc); HX.push(Math.cos(p.h)); HZ.push(Math.sin(p.h)); TB.push(EM.peralteF ? Math.tan(EM.peralteF(i / N) * D2R) : Math.tan(BANK_R + (BANK_C - BANK_R) * K[i])); } // el peralte del plano (15° en curvas y lados angostos, 3° en las rectas largas)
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
    // el asfalto (Cote, 22 dic: «la pista yo creo que tiene que ser como de asfalto»; referencia: el iRacing de Cote): una textura
    // dibujada a lo ancho de la pista y a lo largo de una raya y su espacio (8,2 + 24,7 m, experto en carreras), con grano,
    // manchas suaves, la goma oscura donde pisan las ruedas y las rayas pintadas y gastadas; encima, el grano fino cada 2 m y
    // manchas grandes cada 47 m (dos escalas que no coinciden: no se ve el patrón repetido). Un mapa de rugosidad da un brillo
    // leve bajo los focos (la goma y la pintura, un poco más lisas)
    var RAYA_L = 8.2; var RAYA_E = 24.7; var RAYA = RAYA_L / (RAYA_L + RAYA_E); var GP_ASFALTO_NOCHE = 0.55; // de noche (gp-glb 33395f5)
    var AW = 512; var AH = 1024;
    var asphC = document.createElement('canvas'); asphC.width = AW; asphC.height = AH; var asphT = rep(new T.CanvasTexture(asphC)); asphT.anisotropy = ANI;
    var rugC = document.createElement('canvas'); rugC.width = AW; rugC.height = AH; var rugT = rep(new T.CanvasTexture(rugC)); rugT.anisotropy = ANI;
    var kerbC = document.createElement('canvas'); kerbC.width = 32; kerbC.height = 64; var kerbT = rep(new T.CanvasTexture(kerbC));
    var pistaKey = '';
    function pista(P, key) { // los colores de la pista de esta carrera (los mismos de la pantalla grande)
      if (key === pistaKey) return; pistaKey = key;
      var x = asphC.getContext('2d'); var w = AW; var h = AH; var r1 = rnd(11); var q;
      // Grand Prix (decisión 4 de Cote, 20 dic): de noche, con el cielo oscuro y la pista bajo los focos
      var night = !!P.noche; var sky0 = night ? '#0b0f22' : '#c4d3e0'; scene.fog.color.set(sky0); scene.background = scene.fog.color;
      skyM.color.set(night ? '#20263f' : '#ffffff'); hor.material.color.set(night ? '#2a3150' : '#ffffff');
      var y2 = rugC.getContext('2d'); y2.fillStyle = 'rgb(228,228,228)'; y2.fillRect(0, 0, w, h); // la rugosidad: alta (0,9), nunca total
      var gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, P.a[2]); gr.addColorStop(0.5, P.a[0]); gr.addColorStop(1, P.a[1]); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.save(); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, w, h); x.restore(); // gris oscuro
      for (q = 0; q < 70; q++) { // manchas suaves (parches, reparaciones, humedad)
        var mx = r1() * w; var my = r1() * h; var mr = 20 + r1() * 70; var cl = r1() < 0.5 ? '0,0,0' : '255,255,255'; var al = cl === '0,0,0' ? 0.05 + r1() * 0.07 : 0.02 + r1() * 0.03;
        var rg = x.createRadialGradient(mx, my, 0, mx, my, mr); rg.addColorStop(0, 'rgba(' + cl + ',' + al + ')'); rg.addColorStop(1, 'rgba(' + cl + ',0)');
        x.fillStyle = rg; x.save(); x.translate(mx, my); x.scale(1, 1.6 + r1() * 1.5); x.translate(-mx, -my); x.fillRect(mx - mr, my - mr, mr * 2, mr * 2); x.restore();
      }
      var nH = Math.max(1, Math.round(2 * HW / EM.carril));
      for (q = 0; q < nH; q++) { // la goma: dos huellas por carril (las ruedas) y el centro algo más oscuro, con estrías a lo largo
        var c0 = w * (q + 0.5) / nH; var lw = w / nH;
        [-0.3, 0.3].forEach(function (sd) {
          var tx = c0 + sd * lw; var tg = x.createLinearGradient(tx - lw * 0.16, 0, tx + lw * 0.16, 0);
          tg.addColorStop(0, 'rgba(8,8,10,0)'); tg.addColorStop(0.5, 'rgba(8,8,10,.30)'); tg.addColorStop(1, 'rgba(8,8,10,0)'); x.fillStyle = tg; x.fillRect(tx - lw * 0.16, 0, lw * 0.32, h);
          var yg = y2.createLinearGradient(tx - lw * 0.16, 0, tx + lw * 0.16, 0); yg.addColorStop(0, 'rgba(150,150,150,0)'); yg.addColorStop(0.5, 'rgba(150,150,150,.6)'); yg.addColorStop(1, 'rgba(150,150,150,0)'); y2.fillStyle = yg; y2.fillRect(tx - lw * 0.16, 0, lw * 0.32, h);
          for (var st = 0; st < 26; st++) { x.fillStyle = 'rgba(5,5,7,' + (0.04 + r1() * 0.1) + ')'; var sx = tx + (r1() - 0.5) * lw * 0.26; var sy = r1() * h; x.fillRect(sx, sy, 1 + r1() * 2, 80 + r1() * 500); }
        });
        x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(c0 - lw * 0.42, 0, lw * 0.84, h);
      }
      // el grano: piedrecitas claras y oscuras, pixel a pixel
      var id = x.getImageData(0, 0, w, h); var dd = id.data; var rgd = y2.getImageData(0, 0, w, h).data;
      for (q = 0; q < dd.length; q += 4) { var nz = (r1() - 0.5) * 26; if (r1() < 0.04) nz += (r1() < 0.5 ? -1 : 1) * 22; dd[q] = Math.max(0, Math.min(255, dd[q] + nz)); dd[q + 1] = Math.max(0, Math.min(255, dd[q + 1] + nz)); dd[q + 2] = Math.max(0, Math.min(255, dd[q + 2] + nz * 1.05)); }
      x.putImageData(id, 0, 0);
      var rid = y2.getImageData(0, 0, w, h); var rd = rid.data; for (q = 0; q < rd.length; q += 4) { var rz = Math.max(120, Math.min(250, rgd[q] + (r1() - 0.5) * 40)); rd[q] = rd[q + 1] = rd[q + 2] = rz; } y2.putImageData(rid, 0, 0);
      // las rayas de los carriles, a trazos (8,2 m de raya y 24,7 de espacio), pintadas y gastadas
      var lc = P.hoyos ? P.linea : 'rgba(244,244,240,.9)'; var nC = nH; var lpx = 6; var lh = h * RAYA;
      for (var l = 1; l < nC; l++) {
        var lx = (w * l) / nC - lpx / 2; x.fillStyle = lc; x.fillRect(lx, 0, lpx, lh); y2.fillStyle = 'rgb(150,150,150)'; y2.fillRect(lx, 0, lpx, lh);
        for (q = 0; q < 900; q++) { x.fillStyle = 'rgba(40,41,45,' + (0.25 + r1() * 0.6) + ')'; x.fillRect(lx + r1() * lpx, r1() * lh, 1 + r1() * 1.5, 1 + r1() * 2.5); } // el desgaste: el asfalto asoma por la pintura
        for (q = 0; q < 6; q++) { x.fillStyle = 'rgba(30,31,35,' + (0.15 + r1() * 0.25) + ')'; x.fillRect(lx, r1() * lh, lpx, 8 + r1() * 40); } // tramos más gastados (donde pisan al cambiar de carril)
      }
      x.fillStyle = 'rgba(242,210,58,.9)'; x.fillRect(6, 0, 10, h); x.fillStyle = P.borde; x.globalAlpha = 0.9; x.fillRect(w - 16, 0, 10, h); x.globalAlpha = 1; y2.fillStyle = 'rgb(150,150,150)'; y2.fillRect(6, 0, 10, h); y2.fillRect(w - 16, 0, 10, h); // los bordes
      for (q = 0; q < 1400; q++) { x.fillStyle = 'rgba(40,41,45,' + (0.2 + r1() * 0.5) + ')'; x.fillRect(r1() < 0.5 ? 6 + r1() * 10 : w - 16 + r1() * 10, r1() * h, 1 + r1() * 1.5, 1 + r1() * 2.5); } // gastados también
      if (P.hoyos) { for (q = 0; q < 6; q++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(r1() * w, r1() * h, 6 + r1() * 6, 4 + r1() * 4, 0, 0, 7); x.fill(); } }
      asphT.needsUpdate = true; rugT.needsUpdate = true;
      var k = kerbC.getContext('2d'); [['#e3141c', '#f5a3a7', 0], ['#f6f4ee', '#ffffff', 32]].forEach(function (kc) { var kg = k.createLinearGradient(0, 0, 32, 0); kg.addColorStop(0, kc[0]); kg.addColorStop(1, kc[1]); k.fillStyle = kg; k.fillRect(0, kc[2], 32, 32); }); kerbT.needsUpdate = true; // el color se aclara hacia la pista (plano v5) // a bordo, siempre rojo y blanco (Cote, 21 dic)
      edgeM.color.set(P.a[1]).multiplyScalar(0.8 * AMB);
      // de noche, el asfalto iluminado por los focos de los postes (Code 0, 22 dic: «el asfalto queda casi negro y se pierde la
      // sensación de velocidad»; gp-glb 33395f5): se ve con sus propios colores, sin pasarlos
      asphM.emissive.setHex(night ? 0xffffff : 0x000000); asphM.emissiveIntensity = night ? GP_ASFALTO_NOCHE : 0;
    }
    var edgeM = lam('#383a41');
    var asphM = new T.MeshStandardMaterial({ color: 0xffffff, map: asphT, roughnessMap: rugT, roughness: 1, metalness: 0, emissiveMap: asphT, emissive: new T.Color(0x000000) }); keep.push(asphM);
    // ronda 5 (simracing, S6): a bordo (no en el estadio de la tele) más detalle cerca del auto: la textura del asfalto (rayas
    // del carril y grano) cada la mitad del largo, y los pianos de 1 m por color (en el estadio siguen como el plano)
    var DET = EST ? 1 : VEL_DET.asfalto;
    add(ribbon(0, N, 1, function () { return [-HW, 0]; }, function () { return [HW, 0]; }, (RAYA_L + RAYA_E) * DET), asphM); // una raya y su espacio por cada vuelta de la textura
    add(ribbon(0, N, 2, function () { return [HW, 0]; }, function () { return [WALL - 0.3, 0]; }, 24), edgeM);
    add(ribbon(0, N, 2, function () { return [WALL - 0.3, 0.005]; }, function () { return [WALL, 0.005]; }, 24), lam('#f4f4f4')); // la línea blanca de 0,3 m pegada al muro
    // el grano fino del asfalto, cada 2 m (encima, multiplicando: de cerca, a bordo), y manchas grandes cada 47 m (de lejos, el dron)
    var detT = rep(cnv(256, 256, function (x, w, h) {
      var r1 = rnd(21); var id = x.createImageData(w, h); var d = id.data;
      for (var q = 0; q < d.length; q += 4) { var g = 236 + (r1() - 0.5) * 36; if (r1() < 0.06) g -= 40 + r1() * 50; else if (r1() < 0.03) g = 255; g = Math.max(0, Math.min(255, g)); d[q] = d[q + 1] = d[q + 2] = g; d[q + 3] = 255; }
      x.putImageData(id, 0, 0);
    }));
    var manT = rep(cnv(256, 256, function (x, w, h) {
      var r1 = rnd(37); x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (var q = 0; q < 46; q++) { var mx = r1() * w; var my = r1() * h; var mr = 14 + r1() * 46; var al = 0.05 + r1() * 0.1;
        [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]].forEach(function (o2) { var rg = x.createRadialGradient(mx + o2[0], my + o2[1], 0, mx + o2[0], my + o2[1], mr); rg.addColorStop(0, 'rgba(0,0,0,' + al + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(mx + o2[0] - mr, my + o2[1] - mr, mr * 2, mr * 2); }); } // sin costura al repetirse
    }));
    var mulM = function (t) { var m0 = new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }); keep.push(m0); return m0; };
    add(uScale(ribbon(0, N, 1, function () { return [-HW, 0.004]; }, function () { return [WALL - 0.3, 0.004]; }, 2), (WALL - 0.3 + HW) / 2), mulM(detT));
    add(uScale(ribbon(0, N, 1, function () { return [-HW, 0.006]; }, function () { return [WALL - 0.3, 0.006]; }, 47), (WALL - 0.3 + HW) / 47), mulM(manT));
    // el apron de adentro, con 3° de peralte: una franja de pasto verde vivo (Cote, 21 dic, con la imagen de referencia)
    var apT = grassT.clone(); apT.needsUpdate = true; apT.repeat.set(1, 1); keep.push(apT);
    add(uScale(ribbon(0, N, 2, function () { return [-HW - APW, 0.01]; }, function () { return [-HW, 0.0]; }, 6), 1.2), lam('#ffffff', { map: apT }));
    // ---- el borde de adentro: pianos, apron, barrera y el camino de los pits (medidas reglamentarias, 22 dic) ----
    var DS = TRACK_M / N; // metros por muestra; la muestra 0 es la meta y crece en el sentido de carrera
    function sOf(ii) { var sv = ii * DS; return sv > TRACK_M / 2 ? sv - TRACK_M : sv; } // metros desde la meta (-L/2 a +L/2)
    function iOf(sv) { return Math.round(sv / DS); }
    function smo(a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }
    var PW = EM.viaRapida; var bA = EM.barreraDesde != null ? EM.barreraDesde : -HW - EM.barreraOff; var bB = EM.barreraHasta != null ? EM.barreraHasta : bA - EM.barreraGrueso * EH; var bH = EM.barreraAlto * EH; // la barrera (y el muro de pits) en el borde de adentro del apron: desde la cara del apron (a 7 m del borde) hacia el pasto, como el plano v5 final (la calle de pits ya viene corrida 0,9 m)
    var cPit = -EM.pitsVia; var cTrk = -HW + EM.carril / 2; var cAp = -HW - EM.pianoAncho - 0.3 - PW / 2; // el centro de la vía rápida, el del carril 1 y el del apron
    var sE1 = EM.muroDesde; var sX0 = EM.muroHasta; var sX1 = sX0 + 40; var sM1 = EM.pitSalida; var sM0 = sM1 - 22;
    function nodo(sv, col) { // en los nodos del plano, el centro (col 1) o el ancho (col 2) de la calle de pits, en línea recta entre nodos
      var nz = EM.nodos; if (sv < nz[0][0] || sv > nz[nz.length - 1][0]) return null;
      var lo = 0; var hi = nz.length - 1; while (hi - lo > 1) { var md = (lo + hi) >> 1; if (nz[md][0] <= sv) lo = md; else hi = md; }
      var u0 = (sv - nz[lo][0]) / ((nz[hi][0] - nz[lo][0]) || 1); u0 = Math.max(0, Math.min(1, u0)); return nz[lo][col] + (nz[hi][col] - nz[lo][col]) * u0;
    }
    function pitC(sv) { // el centro de la calle de pits a sv metros de la meta (null fuera de ella)
      if (EM.nodos) return nodo(sv, 1); // el trazado del plano (rampas suaves de 95 m)
      if (sv < EM.pitEntrada || sv > sM1) return null;
      if (sv < sE1) return cTrk + (cPit - cTrk) * smo(EM.pitEntrada, sE1, sv); // la entrada
      if (sv <= sX0) return cPit; // la vía rápida, paralela a la recta de la meta
      if (sv < sX1) return cPit + (cAp - cPit) * smo(sX0, sX1, sv); // la salida vuelve al apron
      if (sv < sM0) return cAp;
      return cAp + (cTrk - cAp) * smo(sM0, sM1, sv); // y se reincorpora al carril 1
    }
    function pitW(sv) { var w = EM.nodos ? nodo(sv, 2) : null; return w == null ? PW : w; } // el ancho de la calle de pits (anchoCallePits del plano)
    // los pianos rojos y blancos en toda la vuelta: 1,0 m, a ras del asfalto, con el color que se aclara hacia la pista (plano v5)
    var kerbM = lam('#ffffff', { map: kerbT, polygonOffset: true, polygonOffsetFactor: -2 });
    add(ribbon(0, N, 1, function () { return [-HW - EM.pianoAncho, EM.pianoAlto]; }, function () { return [-HW + 0.05, 0.012]; }, EST ? 6 : 2 * VEL_DET.piano), kerbM); // 3 m por color (a bordo, VEL_DET.piano m)
    if (EM.pianoAlto > 0.02) add(ribbon(0, N, 2, function () { return [-HW - EM.pianoAncho, 0]; }, function () { return [-HW - EM.pianoAncho, EM.pianoAlto]; }, 6), lam('#cfc9c0', { side: T.DoubleSide }));
    // la barrera baja de hormigón en todo el borde de adentro del apron (Cote: «no puede estar abierto el pasto»); en la recta de
    // la meta es el muro de pits, y se abre solo en las aberturas de la entrada y la salida de los pits (tramos del plano)
    var ibT = rep(cnv(64, 64, function (x) { x.fillStyle = '#f2f2f4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d9161e'; x.fillRect(0, 0, 32, 64); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(62, 0, 2, 64); x.fillRect(30, 0, 2, 64); }));
    var ibM = lam('#ffffff', { map: ibT, side: T.DoubleSide }); var ibTop = lam('#c8ccd2');
    function abierto(sv) { // ¿la barrera se abre aquí?
      if (EM.tramos) { for (var q = 0; q < EM.tramos.length; q++) { var tq = EM.tramos[q]; if (sv >= tq.desde && sv < tq.hasta) return tq.tipo === 'abertura'; } return false; }
      var pc0 = pitC(sv); if (pc0 == null) return false; var w0 = pitW(sv); return pc0 - w0 / 2 < bA && pc0 + w0 / 2 > bB;
    }
    var bRuns = []; var bs0 = null;
    for (i = -N / 2; i <= N / 2; i++) {
      var gap = abierto(sOf(((i % N) + N) % N));
      if (!gap && bs0 == null) bs0 = i; if ((gap || i === N / 2) && bs0 != null) { bRuns.push([bs0, i]); bs0 = null; }
    }
    function aLoLargo(g) { var u = g.attributes.uv; for (var q = 0; q < u.count; q++) u.setXY(q, u.getY(q), q % 2 ? 0 : 1); return g; } // los bloques rojos y blancos a lo largo (no a lo alto)
    bRuns.forEach(function (r) {
      add(aLoLargo(ribbon(r[0], r[1], 1, function () { return [bA, bH]; }, function () { return [bA, -0.1]; }, 4 * EH)), ibM); // la cara que mira a la pista (bloques de 2 m, a escala)
      add(ribbon(r[0], r[1], 1, function () { return [bB, bH]; }, function () { return [bA, bH]; }, 4), ibTop); // el borde de arriba
      add(aLoLargo(ribbon(r[0], r[1], 1, function () { return [bB, -0.1]; }, function () { return [bB, bH]; }, 4 * EH)), ibM); // la cara del pasto
    });
    // los amortiguadores amarillos en cada punta de las aberturas (plano v5)
    var amL = []; (EM.amort || []).forEach(function (am) {
      var i0 = iOf(am.desde); var i1 = Math.max(i0 + 1, iOf(am.hasta)); var wA = (am.ancho || 1) * EH;
      for (var ii = i0; ii < i1; ii++) { var p0 = at(ii, bA - wA / 2, 0); var kq = ((ii % N) + N) % N; amL.push(new T.BoxGeometry(DS + 0.05, bH * 0.95, wA).rotateY(-Math.atan2(HZ[kq], HX[kq])).translate(p0.x, p0.y + bH * 0.47, p0.z)); }
    });
    if (amL.length) add(mergeAll(amL), lam('#f5c518'));
    var inner = []; for (i = 0; i < N; i += 6) { var pi0 = at(i, -HW - APW + 0.05, 0); inner.push(new T.Vector2(pi0.x, -pi0.z)); }
    // el centro del óvalo: pasto (imagen aprobada del estadio, 21 dic; antes morado) con «GRAND PRIX» pintado, leído desde la recta
    var inT = grassT.clone(); inT.needsUpdate = true; inT.repeat.set(1 / 12, 1 / 12); keep.push(inT);
    if (EST) { // en el estadio, el pasto cortado a franjas claras y oscuras, como la imagen aprobada (franjas de 8 m)
      inT = rep(cnv(256, 256, function (x, w, h) { var r1 = rnd(4); for (var q = 0; q < 8; q++) { x.fillStyle = q % 2 ? '#3a9e35' : '#49b542'; x.fillRect(q * w / 8, 0, w / 8, h); } for (q = 0; q < 3000; q++) { x.fillStyle = r1() > 0.5 ? 'rgba(20,80,20,.18)' : 'rgba(170,235,110,.14)'; x.fillRect(r1() * w, r1() * h, 2, 2); } }));
      inT.repeat.set(1 / 64, 1 / 64); keep.push(inT);
    }
    var inG = new T.ShapeGeometry(new T.Shape(inner)); var inM = add(inG, lam('#ffffff', { map: inT })); inM.rotation.x = -Math.PI / 2; inM.position.y = 0.01; inM.updateMatrix();
    var BXc = 0; for (i = 0; i < N; i++) BXc = Math.max(BXc, Math.abs(PX[i]) - HW - APW); // el medio largo del pasto
    var gpT = cnv(2048, 400, function (x, w, h) {
      x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 300px "Arial Black", Arial, Helvetica, sans-serif';
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('GRAND PRIX', w / 2, h / 2 + 10, w * 0.96);
    });
    // «GRAND PRIX» escrito en el pasto (Cote, 22 dic), al medio del centro y leído desde la recta de la meta; los pits quedan
    // entre las letras y la recta
    var GPL = Math.min(130, 2 * BXc * 0.62); var gpTx = add(new T.PlaneGeometry(GPL, GPL * 400 / 2048), new T.MeshLambertMaterial({ map: gpT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    gpTx.visible = !o.sinLetrero; // /gps (consejo, 22 dic): sin «GRAND PRIX» en el pasto de la vista aérea, que repetía el título
    { var fx0 = HZ[0]; var fz0 = -HX[0]; // hacia adentro, desde la recta
      gpTx.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); gpTx.rotation.y = Math.atan2(-fx0, -fz0); gpTx.position.set(fx0 * 6, 0.03, fz0 * 6); gpTx.updateMatrix(); }
    // la meta a cuadros y el pórtico
    var chkT = rep(cnv(64, 64, function (x) { for (var a = 0; a < 8; a++) for (var b = 0; b < 8; b++) { x.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; x.fillRect(a * 8, b * 8, 8, 8); } }));
    var chkG = ribbon(0, 3, 1, function () { return [-HW, 0.02]; }, function () { return [HW, 0.02]; }, 4); var uvs = chkG.attributes.uv; for (i = 0; i < uvs.count; i++) uvs.setX(i, uvs.getX(i) * HW / 2); // cuadros de 0,5 m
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

    // ---- el muro SAFER, la reja y las tribunas con gente ----
    var wallT = rep(cnv(64, 64, function (x) { x.fillStyle = '#f2f2f4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d9161e'; x.fillRect(0, 0, 32, 64); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(62, 0, 2, 64); x.fillRect(30, 0, 2, 64); })); // el muro bajo rojo y blanco, bloques de 3 m (imagen de referencia, 21 dic)
    var wg = ribbon(0, N, 1, function () { return [WALL, 1.15 * EH]; }, function () { return [WALL, 0]; }, 6 * EH); var wu = wg.attributes.uv; for (i = 0; i < wu.count; i++) { var vv = wu.getY(i); wu.setXY(i, vv, i % 2 ? 0 : 1); } // una junta cada 6 m (antes el comentario se comía este código)
    add(wg, lam('#ffffff', { map: wallT, side: T.DoubleSide }));
    add(ribbon(0, N, 2, function () { return [WALL, 1.15 * EH]; }, function () { return [WALL + 0.9 * EH, 1.15 * EH]; }, 4), lam('#c8ccd2'));
    var fenceT = rep(cnv(256, 64, function (x) { var r1 = rnd(9); x.clearRect(0, 0, 256, 64); x.strokeStyle = 'rgba(40,44,52,.45)'; x.lineWidth = 1.5; x.beginPath(); for (var q = -64; q < 320; q += 10 + r1() * 8) { x.moveTo(q, 0); x.lineTo(q + 64, 64); x.moveTo(q, 64); x.lineTo(q + 64, 0); } x.stroke(); x.fillStyle = '#3a3d47'; x.fillRect(0, 0, 256, 3); })); // la malla, irregular, cada 6 m
    var fg = ribbon(0, N, 2, function () { return [WALL + 0.8 * EH, 5.2 * EH]; }, function () { return [WALL + 0.8 * EH, 1.15 * EH]; }, 6 * EH); var fu = fg.attributes.uv; for (i = 0; i < fu.count; i++) { fu.setXY(i, fu.getY(i), i % 2 ? 0 : 1); }
    add(fg, new T.MeshBasicMaterial({ map: fenceT, transparent: true, side: T.DoubleSide, depthWrite: false }));
    // los postes de la reja cada 7 m ±30 % y, encima del muro, paneles de 2 m en grupos (nada que se repita parejo)
    var rP = rnd(13); var postL = []; var panL = []; var acc0 = 0; var nextPost = 7; var nextPan = 4; var inGroup = 0; var prev0 = null;
    var PANC = [[0.45, 0.31, 0.78], [0.85, 0.15, 0.2], [0.96, 0.75, 0.35], [0.12, 0.13, 0.17], [0.95, 0.95, 0.96]];
    for (i = 0; i <= N; i++) {
      var w0 = at(i, WALL + 0.85 * EH, 0); var wx = w0.x; var wy = w0.y; var wz = w0.z;
      if (prev0) acc0 += Math.hypot(wx - prev0[0], wz - prev0[1]); prev0 = [wx, wz];
      if (acc0 >= nextPost) { nextPost = acc0 + 7 * EH * (0.7 + 0.6 * rP()); postL.push(new T.BoxGeometry(0.12 * EH, 4.2 * EH, 0.12 * EH).translate(wx, wy + 3.2 * EH, wz)); }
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
        var bq = at(i, WALL + 0.3 * EH, 0); var bxx = bq.x; var byy = bq.y; var bzz = bq.z; if (pvB) accB += Math.hypot(bxx - pvB[0], bzz - pvB[1]); pvB = [bxx, bzz];
        if (accB < EM.letreroCada * EH) continue; accB = 0;
        var nx = -HZ[i], nz = HX[i]; var bry = Math.atan2(-nx, -nz); // la cara (+z del plano) hacia adentro de la pista
        var bp = new T.PlaneGeometry(EM.letreroAncho * EH, EM.letreroAlto * EH).rotateY(bry).translate(bxx, byy + EM.letreroAltura * EH, bzz); var bu = bp.attributes.uv; var row = nB++ % 3;
        for (var q2 = 0; q2 < bu.count; q2++) bu.setY(q2, 1 - (row + 1 - bu.getY(q2)) / 3);
        bdL.push(bp);
      }
      var bPos = []; var bUv = []; bdL.forEach(function (g) { var gg = g.toNonIndexed(); Array.prototype.push.apply(bPos, gg.attributes.position.array); Array.prototype.push.apply(bUv, gg.attributes.uv.array); g.dispose(); gg.dispose(); }); // con sus uv (mergeAll no las guarda)
      var bdG = new T.BufferGeometry(); bdG.setAttribute('position', new T.Float32BufferAttribute(bPos, 3)); bdG.setAttribute('uv', new T.Float32BufferAttribute(bUv, 2));
      add(bdG, new T.MeshBasicMaterial({ map: boardT, fog: false }));
    }
    // ---- los pits (Cote, 22 dic: «no van en la curva ni en el lado angosto»: en el pasto del centro, en fila y paralelos a la
    // recta de la meta), con las medidas del plano v5: la calle de pits con sus rampas suaves, el muro con reja, la vía rápida,
    // la zona de trabajo con las 5 cajas de parada, la fila de 5 garajes y las líneas de 60 km/h ----
    function sI(ii) { return Math.max(EM.pitEntrada, Math.min(sM1, sOf(((Math.round(ii) % N) + N) % N))); }
    function pcI(ii) { var c0 = pitC(sI(ii)); return c0 == null ? cTrk : c0; }
    function pwI(ii) { return pitW(sI(ii)); }
    var pE0 = iOf(EM.pitEntrada); var pE1 = iOf(sM1);
    var ofP = { polygonOffset: true, polygonOffsetFactor: -3 };
    // la calle de pits, solo donde sale de la pista (sobre la pista, el carril 1 se ve como siempre)
    add(ribbon(pE0, pE1, 1, function (ii) { return [Math.min(-HW - 0.02, pcI(ii) - pwI(ii) / 2), 0.03]; }, function (ii) { return [Math.min(-HW - 0.02, pcI(ii) + pwI(ii) / 2), 0.03]; }, 8), lam('#3d3f46', { polygonOffset: true, polygonOffsetFactor: -1 }));
    var lnW = lam('#f4f4f4', ofP); var lnY = lam('#f5c518', ofP);
    // la línea continua de la salida, por el borde de afuera de la calle (en diagonal sobre el carril 1): solo para el que sale
    add(ribbon(iOf(EM.continuaDesde), pE1, 1, function (ii) { return [pcI(ii) + pwI(ii) / 2 - 0.3, 0.045]; }, function (ii) { return [pcI(ii) + pwI(ii) / 2, 0.045]; }, 8), lnW);
    var vOut = cPit + PW / 2; var vIn = cPit - PW / 2; var zIn = vIn - EM.zonaTrabajo; var gz1 = zIn - EM.garajeFondo; // la vía rápida, la zona de trabajo y los garajes (hacia el pasto)
    var iL0 = iOf(-EM.pitLimite); var iL1 = iOf(EM.pitLimite);
    add(ribbon(iL0, iL1, 1, function () { return [zIn, 0.025]; }, function () { return [vIn, 0.025]; }, 8), lam('#8f8e8a', { polygonOffset: true, polygonOffsetFactor: -1 })); // el cemento de la zona de trabajo
    add(ribbon(iL0, iL1, 1, function () { return [vIn, 0.045]; }, function () { return [vIn + 0.15, 0.045]; }, 8), lnW); // la línea entre la vía rápida y la zona de trabajo
    [iL0, iL1].forEach(function (il) { add(ribbon(il, il + 1, 1, function () { return [zIn, 0.05]; }, function () { return [vOut, 0.05]; }, 8), lnY); }); // las líneas de 60 km/h, a lo ancho de la calle
    var t60 = cnv(256, 128, function (x, w, h) { x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Arial, Helvetica, sans-serif'; x.fillText('60', w / 2, h / 2 + 6); }); keep.push(t60);
    var t60M = new T.MeshLambertMaterial({ map: t60, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); keep.push(t60M);
    function plano(i0, lat, w, h, dy, rotX, rotY) { // un plano de w (a lo largo) x h, girado como la pista en la muestra i0
      var k0 = ((i0 % N) + N) % N; var ry = -Math.atan2(HZ[k0], HX[k0]); var pp = at(i0, lat, dy); var g = new T.PlaneGeometry(w, h); if (rotX) g.rotateX(rotX); if (rotY) g.rotateY(rotY); g.rotateY(ry); g.translate(pp.x, pp.y, pp.z); return g;
    }
    // «60» pintado en la vía rápida, leído por el que viene por ella (la base hacia atrás, en el sentido de carrera)
    [iL0 + 7, iL1 - 9].forEach(function (q) { add(plano(q, cPit, 6.4, 3.2, 0.05, -Math.PI / 2, -Math.PI / 2), t60M); });
    // la reja sobre el muro de pits y sus postes
    var cW = (bA + bB) / 2; var fg2 = ribbon(iOf(sE1 + 4), iOf(sX0 - 4), 2, function () { return [cW, EM.rejaPitsAlto * EH]; }, function () { return [cW, bH]; }, 6 * EH); var fu2 = fg2.attributes.uv; for (i = 0; i < fu2.count; i++) fu2.setXY(i, fu2.getY(i), i % 2 ? 0 : 1);
    add(fg2, new T.MeshBasicMaterial({ map: fenceT, transparent: true, side: T.DoubleSide, depthWrite: false }));
    var ppL = []; for (var sp0 = sE1 + 4; sp0 <= sX0 - 4; sp0 += 3 * EH) { var pq = at(iOf(sp0), cW, 0); ppL.push(new T.BoxGeometry(0.08 * EH, (EM.rejaPitsAlto - EM.barreraAlto) * EH, 0.08 * EH).translate(pq.x, pq.y + (EM.rejaPitsAlto + EM.barreraAlto) * EH / 2, pq.z)); }
    add(mergeAll(ppL), poleM);
    // la fila de 5 garajes (17,8 m cada uno, de -44,5 a +44,5: la meta al medio del box 3): un edificio con techo, un portón
    // abierto por box de cara a la calle de pits, el fondo oscuro y, arriba del portón, el letrero del equipo. El portón deja
    // pasar al auto con las orejas del conejo (EM.autoAlto); lo demás crece con la escala humana
    var gA0 = EM.garajeAncho; var D = EM.garajeFondo; var LB = gA0 * EQ.length; var sMid = EM.boxesDesde + LB / 2;
    var dH = Math.max(EM.portonAlto * EH, EM.autoAlto + 0.3); var gH = Math.max(EM.garajeAlto * EH, dH + 1); var tW = 0.35 * EH; // el alto del portón, del edificio y el grueso de los muros
    var icB = iOf(sMid); var kB = ((icB % N) + N) % N; var ryB = -Math.atan2(HZ[kB], HX[kB]); var oB = at(icB, zIn, 0); var oBx = oB.x; var oBy = oB.y; var oBz = oB.z;
    function pz(geo) { return geo.rotateY(ryB).translate(oBx, oBy, oBz); } // del edificio (x a lo largo, z hacia la pista, 0 = la línea de los portones) al mundo
    var grisM = lam('#d8d6d0'); var grisL = []; var oscL = []; var osc2L = [];
    grisL.push(pz(new T.BoxGeometry(LB + 2 * tW, gH, tW).translate(0, gH / 2, -D + tW / 2))); // el muro del fondo
    grisL.push(pz(new T.BoxGeometry(tW, gH, D).translate(-LB / 2 - tW / 2, gH / 2, -D / 2)), pz(new T.BoxGeometry(tW, gH, D).translate(LB / 2 + tW / 2, gH / 2, -D / 2))); // los costados
    grisL.push(pz(new T.BoxGeometry(LB + 2 * tW, gH - dH, 0.6 * EH).translate(0, (gH + dH) / 2, -0.3 * EH))); // la viga sobre los portones
    for (var kq = 0; kq <= EQ.length; kq++) grisL.push(pz(new T.BoxGeometry(1.0, dH, 0.6 * EH).translate(-LB / 2 + kq * gA0, dH / 2, -0.3 * EH))); // los pilares entre portones (portón de 16,8 m)
    grisL.push(pz(new T.BoxGeometry(LB + 2 * tW + 2, 0.5 * EH, D + 3 * EH).translate(0, gH + 0.25 * EH, -D / 2 + 1.5 * EH))); // el techo, con alero hacia la calle de pits
    for (kq = 1; kq < EQ.length; kq++) oscL.push(pz(new T.BoxGeometry(0.3 * EH, dH, D - 0.6 * EH - tW).translate(-LB / 2 + kq * gA0, dH / 2, -D / 2 - 0.3 * EH))); // los tabiques de adentro
    osc2L.push(pz(new T.PlaneGeometry(LB, dH).translate(0, dH / 2, -D + tW + 0.02))); // el fondo, oscuro
    osc2L.push(pz(new T.PlaneGeometry(LB, D).rotateX(Math.PI / 2).translate(0, dH - 0.02, -D / 2))); // el cielo de adentro
    oscL.push(pz(new T.BoxGeometry(LB, 0.06, D - tW).translate(0, 0.03, -D / 2 - tW / 2))); // el piso
    add(mergeAll(grisL), grisM); add(mergeAll(oscL), lam('#2a2c33')); add(mergeAll(osc2L), new T.MeshBasicMaterial({ color: '#101116', side: T.DoubleSide }));
    var luzG = []; // una lámpara a lo largo de cada box, adentro
    EQ.forEach(function (eq, k) {
      var xk = -LB / 2 + gA0 * (k + 0.5); var sc0 = EM.boxesDesde + gA0 * (k + 0.5); var ic = iOf(sc0);
      var col = new T.Color(eq[1]); var teamM = lam(eq[1]); teamM.emissive = col.clone(); teamM.emissiveIntensity = 0.35; keep.push(teamM);
      // la caja de parada pintada en la zona de trabajo, del color del equipo, con su número (leída desde la calle de pits)
      var rT = cnv(512, 294, function (x, w, h) { x.clearRect(0, 0, w, h); x.strokeStyle = eq[1]; x.lineWidth = 14; x.strokeRect(9, 9, w - 18, h - 18); x.fillStyle = eq[1]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 150px Arial, Helvetica, sans-serif'; x.fillText(String(k + 1), w / 2, h / 2 + 8); });
      add(plano(ic, (vIn + zIn) / 2, gA0 - 0.6, EM.zonaTrabajo - 0.6, 0.05, -Math.PI / 2), new T.MeshLambertMaterial({ map: rT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      // el letrero sobre el portón y el techo del box, del color del equipo, con el número en blanco (el dron lo ve desde arriba)
      var nT = cnv(1024, 160, function (x, w, h) { x.fillStyle = eq[1]; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h - 10, w, 10); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Arial, Helvetica, sans-serif'; x.fillText((k + 1) + '  ·  EQUIPO ' + eq[0].toUpperCase(), w / 2, h / 2 + 4, w * 0.92); });
      var sH = (gH - dH) * 0.78; add(pz(new T.PlaneGeometry(gA0 - 1.4, sH).translate(xk, (gH + dH) / 2, 0.02)), new T.MeshBasicMaterial({ map: nT })); // de cara a la pista (sin espejo)
      var tT = cnv(512, 512, function (x, w, h) { x.fillStyle = eq[1]; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.95)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 380px Arial, Helvetica, sans-serif'; x.fillText(String(k + 1), w / 2, h / 2 + 24); });
      add(pz(new T.PlaneGeometry(gA0 - 1.2, D - 0.8).rotateX(-Math.PI / 2).translate(xk, gH + 0.5 * EH + 0.03, -D / 2)), new T.MeshLambertMaterial({ map: tT })); // el techo del box
      add(pz(new T.CylinderGeometry(0.45 * EH, 0.45 * EH, gA0 - 1.4, 16).rotateZ(Math.PI / 2).translate(xk, dH - 0.45 * EH, -0.9 * EH)), lam(col.clone().multiplyScalar(0.7))); // el portón enrollado arriba
      luzG.push(pz(new T.BoxGeometry(gA0 - 3, 0.12 * EH, 0.3 * EH).translate(xk, dH - 0.35, -D * 0.45)));
    });
    add(mergeAll(luzG), new T.MeshBasicMaterial({ color: '#e9f1ff' }));
    var mm = new T.Matrix4();

    // las tribunas: secciones a lo largo de todo el óvalo, más altas en la recta de la meta
    var ST0 = WALL + 4 * EH; var DEP = 0.85 * EH; var RISE = 0.5 * EH; var r2 = rnd(5); // a la escala humana
    var seatCols = [[0.18, 0.32, 0.72], [0.75, 0.16, 0.2], [0.45, 0.31, 0.78], [0.2, 0.22, 0.26]];
    var people = []; // [x, y, z, rotY]
    var seats = []; // el color de la butaca de cada persona
    var focoL = []; var hazL = []; var standG = []; // todas las tribunas en una sola geometría (pocas llamadas a la tarjeta de video)
    var sec = 0;
    for (var f0 = 0.004; f0 < 0.99; f0 += 0.062) {
      var a1 = Math.round(f0 * N); var a2 = Math.min(N - 1, Math.round((f0 + 0.055) * N)); var fm = (a1 + a2) / 2 / N;
      var rows = fm < 0.13 || fm > 0.87 ? 18 : fm > 0.37 && fm < 0.63 ? 14 : 11;
      var base = function () { return 1.6 * EH; };
      var prof = [[ST0, -2]]; for (var r = 0; r < rows; r++) { prof.push([ST0 + r * DEP, (r + 1) * RISE]); prof.push([ST0 + (r + 1) * DEP, (r + 1) * RISE]); }
      var techo0 = true; // todas con techo: el dron del centro las ve todas de frente
      var topY = rows * RISE; var back = ST0 + rows * DEP; if (techo0) { prof.push([back, topY + 4.2 * EH]); prof.push([back - 9 * EH, topY + 3.6 * EH]); prof.push([back - 9 * EH, topY + 2.8 * EH]); } else prof.push([back, topY + 1.2 * EH]);
      var sc0 = seatCols[sec % seatCols.length];
      for (r = 0; r < prof.length - 1; r++) {
        var pa1 = prof[r]; var pb1 = prof[r + 1]; var tread = pa1[1] === pb1[1] && r > 0 && r < prof.length - 4;
        var col0 = tread ? sc0 : techo0 && r >= prof.length - 3 ? (EST ? [0.22, 0.23, 0.27] : [0.3, 0.22, 0.55]) : [0.62, 0.63, 0.66];
        (function (pa, pb, cc) {
          standG.push(ribbon(a1, a2, 3, function (ii) { return [pa[0], base(ii) + pa[1]]; }, function (ii) { return [pb[0], base(ii) + pb[1]]; }, 5, function () { return cc; }));
        })(pa1, pb1, col0);
      }
      // la gente, fila por fila, una butaca cada 0,8 m (en el estadio, todas ocupadas; a bordo, algunas vacías)
      for (r = 0; r < rows; r++) {
        var off = ST0 + (r + 0.5) * DEP; var acc = 0; var prev = null;
        for (var ii2 = a1; ii2 <= a2; ii2++) {
          var q0 = at(ii2, off, 0); var qx = q0.x; var qz = q0.z;
          if (prev) acc += Math.hypot(qx - prev[0], qz - prev[1]); prev = [qx, qz];
          while (acc > EM.butacaCada * EH) { acc -= EM.butacaCada * EH; if (EST || r2() < 0.86) { var kk = ii2 % N; people.push(qx, q0.y + 1.6 * EH + (r + 1) * RISE, qz, Math.atan2(HZ[kk], -HX[kk])); seats.push(sc0[0] * 0.8, sc0[1] * 0.8, sc0[2] * 0.8); } } // sentados, de cara a la pista; la butaca del color de su tribuna
        }
      }
      if (techo0) { // los focos rojos bajo el borde del techo, cada ~6 m, y cada 4 uno con su haz que baja hasta la reja (sin teñir los autos) (Cote, 21 dic: «tribuna con focos rojos»)
        var acc3 = 3; var pv3 = null; var nF = 0;
        for (var ii3 = a1; ii3 <= a2; ii3++) {
          var f3 = at(ii3, back - 8.6 * EH, 0); var fx3 = f3.x; var fz3 = f3.z; var fy3 = f3.y + 1.6 * EH + topY + 2.5 * EH; if (pv3) acc3 += Math.hypot(fx3 - pv3[0], fz3 - pv3[1]); pv3 = [fx3, fz3];
          if (acc3 < 6 * EH) continue; acc3 = 0; focoL.push(new T.BoxGeometry(0.8 * EH, 0.5 * EH, 0.8 * EH).translate(fx3, fy3, fz3));
          if (nF++ % 4) continue; var g3 = at(ii3, WALL + 2.5 * EH, 0); var dx3 = g3.x - fx3; var dy3 = g3.y - fy3; var dz3 = g3.z - fz3; var L3 = Math.hypot(dx3, dy3, dz3);
          var hz = new T.ConeGeometry(2.2 * EH, L3, 12, 1, true).translate(0, -L3 / 2, 0); hz.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(dx3 / L3, dy3 / L3, dz3 / L3)));
          hazL.push(hz.translate(fx3, fy3, fz3));
        }
      }
      sec++;
    }
    add(mergeAll(standG, true), lam('#ffffff', { vertexColors: true, side: T.DoubleSide }));
    add(mergeAll(focoL), new T.MeshBasicMaterial({ color: '#ff2418' })); // una sola llamada a la tarjeta de video
    if (hazL.length) { var hazM = add(mergeAll(hazL), new T.MeshBasicMaterial({ color: '#ff1a10', transparent: true, opacity: 0.09, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); hazM.layers.set(5); } // los haces rojos de las tribunas: no en la cámara de la tribuna (está adentro de ellos)
    // La gente SENTADA en su butaca (Cote, 22 dic, pedido 13: «público sentado… sin texturas estiradas ni en espejo»): cada
    // persona es un modelito de cajas sin textura (butaca con respaldo, piernas dobladas, el cuerpo con los brazos, la cabeza y
    // el pelo), de 1,70 m (1,3 m sobre su escalón), de cara a la pista; todas en una sola llamada a la tarjeta de video
    var KP = EM.genteSentada / 1.3; var pParts = [ // [ancho, alto, fondo, x, y, z, parte]: 0 polera, 1 piel, 2 pantalón, 3 butaca, 4 pelo
      [0.48, 0.06, 0.42, 0, 0.42, -0.08, 3], [0.48, 0.5, 0.06, 0, 0.68, -0.33, 3], [0.36, 0.15, 0.42, 0, 0.525, 0.08, 2], [0.32, 0.45, 0.13, 0, 0.225, 0.29, 2],
      [0.5, 0.52, 0.24, 0, 0.84, -0.16, 0], [0.2, 0.2, 0.21, 0, 1.19, -0.15, 1], [0.21, 0.05, 0.22, 0, 1.295, -0.16, 4]];
    var gPos = []; var gNor = []; var gPart = [];
    pParts.forEach(function (d) {
      var bg0 = new T.BoxGeometry(d[0] * KP, d[1] * KP, d[2] * KP).translate(d[3] * KP, d[4] * KP, d[5] * KP).toNonIndexed(); var ps = bg0.attributes.position.array; var ns = bg0.attributes.normal.array;
      for (var t0 = 0; t0 < ps.length; t0 += 9) { if (ns[t0 + 1] < -0.5) continue; for (var t1 = 0; t1 < 9; t1++) { gPos.push(ps[t0 + t1]); gNor.push(ns[t0 + t1]); } gPart.push(d[6], d[6], d[6]); } // sin la cara de abajo (no se ve)
      bg0.dispose();
    });
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(gPos, 3)); pg.setAttribute('normal', new T.Float32BufferAttribute(gNor, 3)); pg.setAttribute('aPart', new T.Float32BufferAttribute(gPart, 1));
    var nP = people.length / 4; var aCol = new Float32Array(nP * 3); var aPh = new Float32Array(nP); var aSeat = new Float32Array(nP * 3);
    var ord = []; for (i = 0; i < nP; i++) ord.push(i); for (i = nP - 1; i > 0; i--) { var jq = Math.floor(r2() * (i + 1)); var tq = ord[i]; ord[i] = ord[jq]; ord[jq] = tq; } // en orden revuelto: el modo liviano deja menos gente pareja en todas las tribunas
    var nP3 = Math.ceil(nP / 3); // el celular del piloto dibuja solo un tercio (S.pocaGente; gp-glb 8f5dc32): el orden ya va revuelto, así no quedan tribunas vacías
    var CROWD = ['#e94a5a', '#f4bf5a', '#4fa3ff', '#2fb35a', '#9b5de5', '#ff8a3d', '#f2f2f2', '#ff5fa2', '#1d1f2a', '#7350c8'];
    var crowd = new T.InstancedMesh(pg, null, nP); var e3 = new T.Euler(); var qn = new T.Quaternion(); var one = new T.Vector3(EH, EH, EH); var pv = new T.Vector3();
    for (i = 0; i < nP; i++) {
      var pi = ord[i]; e3.set(0, people[pi * 4 + 3], 0); qn.setFromEuler(e3); pv.set(people[pi * 4], people[pi * 4 + 1], people[pi * 4 + 2]); mm.compose(pv, qn, one); crowd.setMatrixAt(i, mm); aSeat[i * 3] = seats[pi * 3]; aSeat[i * 3 + 1] = seats[pi * 3 + 1]; aSeat[i * 3 + 2] = seats[pi * 3 + 2];
      var cc1 = new T.Color(CROWD[Math.floor(r2() * CROWD.length)]); aCol[i * 3] = cc1.r; aCol[i * 3 + 1] = cc1.g; aCol[i * 3 + 2] = cc1.b; aPh[i] = r2();
    }
    pg.setAttribute('aCol', new T.InstancedBufferAttribute(aCol, 3)); pg.setAttribute('aPh', new T.InstancedBufferAttribute(aPh, 1)); pg.setAttribute('aSeat', new T.InstancedBufferAttribute(aSeat, 3));
    var crowdM = new T.ShaderMaterial({ // la niebla con el color del cielo de esta carrera (de noche, oscura)
      uniforms: { uT: { value: 0 }, uFog: { value: scene.fog.color }, uNear: { value: 450 }, uFar: { value: 2200 } },
      vertexShader: 'attribute float aPart; attribute vec3 aCol; attribute float aPh; attribute vec3 aSeat; uniform float uT; varying vec3 vC; varying float vD;\n' +
        'void main(){ vec3 p = position; float sit = step(2.5, aPart) * (1.0 - step(3.5, aPart)); float j = pow(max(0.0, sin(uT * 7.0 + aPh * 6.283)), 6.0) * step(0.6, fract(aPh * 7.31)) * 0.07 * (1.0 - sit); p.y += j;\n' +
        ' vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vD = -mv.z;\n' +
        ' vec3 skin = vec3(0.93, 0.74, 0.58) * (0.55 + 0.45 * fract(aPh * 13.1)); vec3 pants = mix(vec3(0.12, 0.15, 0.26), vec3(0.32, 0.3, 0.28), fract(aPh * 5.3)); vec3 hair = mix(vec3(0.08, 0.06, 0.05), vec3(0.55, 0.4, 0.2), step(0.8, fract(aPh * 17.7)));\n' +
        ' vec3 c = aCol * (0.8 + 0.2 * fract(aPh * 3.7)); if (aPart > 0.5) c = skin; if (aPart > 1.5) c = pants; if (aPart > 2.5) c = aSeat; if (aPart > 3.5) c = hair;\n' +
        ' vec3 n = normalize(mat3(instanceMatrix) * normal); float l = 0.5 + 0.5 * max(0.0, dot(n, normalize(vec3(0.25, 0.9, 0.35)))); vC = c * l; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uFog; uniform float uNear; uniform float uFar; varying vec3 vC; varying float vD;\n' +
        'void main(){ gl_FragColor = vec4(mix(vC, uFog, smoothstep(uNear, uFar, vD)), 1.0); }',
    });
    crowd.material = crowdM; crowd.frustumCulled = false; crowd.layers.set(2); scene.add(crowd); keep.push(pg, crowdM); // la gente no sale en los espejos de los costados
    // las torres de luz, afuera de las tribunas
    var towerL = []; var lampL = []; var towI = [];
    var rT = rnd(17);
    for (i = 0; i < 12; i++) { // cada 60 a 80 m, por fuera de las tribunas
      var fT = (i + 0.3 + rT() * 0.4) / 12; 
      var tp = at(Math.round(fT * N), ST0 + 22 * EH, 0); towI.push(i);
      towerL.push(new T.BoxGeometry(0.9 * EH, 42 * EH, 0.9 * EH).translate(tp.x, 21 * EH, tp.z));
      lampL.push(new T.BoxGeometry(6 * EH, 3.2 * EH, EH).rotateY(Math.atan2(tp.x, tp.z)).translate(tp.x, 42 * EH, tp.z));
    }
    add(mergeAll(towerL), lam('#5b606b')); add(mergeAll(lampL), new T.MeshBasicMaterial({ color: '#fffbe8', fog: false }));
    // el estadio de noche como la imagen aprobada (Cote, 21 dic: «La vista del onboard tiene que ver el estadio, me encanta»): cada
    // torre con su resplandor y el haz de luz que baja a la pista
    var glowT = cnv(128, 128, function (x) { var gg = x.createRadialGradient(64, 64, 2, 64, 64, 64); gg.addColorStop(0, 'rgba(255,255,245,1)'); gg.addColorStop(0.25, 'rgba(255,250,225,.55)'); gg.addColorStop(1, 'rgba(255,245,210,0)'); x.fillStyle = gg; x.fillRect(0, 0, 128, 128); });
    var glowM = new T.SpriteMaterial({ map: glowT, color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); keep.push(glowM);
    var beamL = [];
    var glowS = []; // los halos de los focos (a bordo no van: de cerca tapan el cielo de blanco)
    lampL.forEach(function (lg, q) { lg.computeBoundingBox(); var c0 = lg.boundingBox.getCenter(new T.Vector3()); var sp = new T.Sprite(glowM); sp.position.copy(c0); sp.scale.set(26 * EH, 26 * EH, 1); sp.layers.set(2); scene.add(sp); glowS.push(sp);
      var tg = at(Math.round((towI[q] + 0.5) * N / 12), 0, 0); var dx = tg.x - c0.x; var dy = tg.y - c0.y; var dz = tg.z - c0.z; var Lb = Math.hypot(dx, dy, dz);
      var bm = new T.ConeGeometry(9 * EH, Lb, 14, 1, true).translate(0, -Lb / 2, 0); bm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(dx / Lb, dy / Lb, dz / Lb))); beamL.push(bm.translate(c0.x, c0.y, c0.z)); });
    var beamM = add(mergeAll(beamL), new T.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: EST ? 0.035 : 0.05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); beamM.layers.set(2);
    // el confeti en el aire (imagen aprobada): papelitos de colores que caen alrededor de la cámara, fijos en el mundo (no se
    // arrastran con el auto); una caja de 80 x 30 x 80 m que se repite
    var CF = EST ? 2600 : 900; var cfP = new Float32Array(CF * 3); var cfC = new Float32Array(CF * 3); var rc = rnd(29);
    var CFC = ['#ff2a55', '#ffd23f', '#3fb8ff', '#2fe07a', '#b45cff', '#ffffff', '#ff8a3d'];
    for (i = 0; i < CF; i++) { cfP[i * 3] = rc(); cfP[i * 3 + 1] = rc(); cfP[i * 3 + 2] = rc(); var cc0 = new T.Color(CFC[i % CFC.length]); cfC[i * 3] = cc0.r; cfC[i * 3 + 1] = cc0.g; cfC[i * 3 + 2] = cc0.b; }
    var cfG = new T.BufferGeometry(); cfG.setAttribute('position', new T.Float32BufferAttribute(cfP, 3)); cfG.setAttribute('aCol', new T.Float32BufferAttribute(cfC, 3));
    var cfM = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uPx: { value: 300 }, uB: { value: new T.Vector3(80, 30, 80) }, uF: { value: new T.Vector2(40, 25) }, uSz: { value: 0.22 }, uMax: { value: 400 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aCol; uniform float uT; uniform vec3 uCam; uniform float uPx; uniform vec3 uB; uniform vec2 uF; uniform float uSz; uniform float uMax; varying vec3 vC; varying float vA;\n' +
        'void main(){ vec3 B = uB; vec3 p = position * B; float ph = position.x * 37.0;\n' +
        ' p += vec3(sin(uT * 0.7 + ph) * 2.0, -uT * (1.2 + position.z), cos(uT * 0.5 + ph) * 2.0);\n' +
        ' vec3 w = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5; w.y = mod(p.y, B.y) + 1.0;\n' +
        ' vec4 mv = viewMatrix * vec4(w, 1.0); float fl = 0.35 + 0.65 * abs(sin(uT * 4.0 + ph));\n' +
        ' vC = aCol * (0.75 + 0.25 * fl); vA = smoothstep(uF.x, uF.y, -mv.z);\n' +
        ' gl_PointSize = clamp(uSz * fl * uPx / max(0.5, -mv.z), 1.0, uMax); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(vC, vA); }',
    });
    var confeti = new T.Points(cfG, cfM); confeti.frustumCulled = false; confeti.layers.set(2); scene.add(confeti); keep.push(cfG, cfM);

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
    var POV = window.GP_POV || null; // prueba (22 dic, Cote por Code 0: «desde el modelo que tenemos digitalizado»): { p: [x, y, z] en unidades del GLB (+Z adelante), fov, mira (grados abajo), near (unidades del GLB) }
    var vPov = new T.Vector3();
    function povCam() { // la cámara dentro del GLB del propio auto (/gps v5: la de ese color): de unidades del GLB a las del grupo del auto
      var cb = me.cur && me.cur.children[0]; var ca = cb && cb.getObjectByName('carro'); if (!ca) return false;
      me.g.updateMatrixWorld(true); var pc = POV.cams && me.col ? POV.cams[povNombre(me.col)] : null; vPov.fromArray(pc ? pc.p : POV.p); ca.localToWorld(vPov); me.g.worldToLocal(vPov); cam.position.copy(vPov);
      var k = vPov.set(0, 0, 0); ca.localToWorld(k); var k0 = k.clone(); vPov.set(0, 0, 1); ca.localToWorld(vPov); var u = vPov.distanceTo(k0); // metros por unidad del GLB
      cam.near = (POV.near || 0.08) * u; cam.fov = POV.fov || 70;
      if (povKey) { var c0 = new T.Vector3(0, 0.3, 0); ca.localToWorld(c0); var lp = new T.Vector3(-0.9, 2.2, 1.4); ca.localToWorld(lp); povKey.position.copy(lp); povKey.target.position.copy(c0); povKey.target.updateMatrixWorld();
        var sc0 = povKey.shadow.camera; sc0.left = -0.9 * u; sc0.right = 0.9 * u; sc0.top = 0.9 * u; sc0.bottom = -0.9 * u; sc0.near = 0.5 * u; sc0.far = 5 * u; sc0.updateProjectionMatrix(); }
      return true;
    }
    var ojoA = EYE_A; var esc = 1; var zOjo = 0; // zOjo: dónde están los ojos del conejo, a lo largo del auto (- adelante)
    function kP() { return ojoA / OJO_PLANO; } // metros del juego por metro del plano
    var hsl0 = {}; function pura(c) { c.getHSL(hsl0); return hsl0.s > 0.35 && hsl0.l > 0.15 && hsl0.l < 0.85; } // un color de equipo (no negro, gris ni blanco)
    function enPiloto(o) { for (var p = o.parent; p; p = p.parent) if (p.name === 'piloto') return true; return false; } // el conejo (o una pieza de su grupo)
    // Los autos hechos en 3D (GLB, Cote, 22 dic: los cinco de la matriz, cada uno con su conejo del color del equipo), a 2 m. El
    // propio lleva dos: en la cabina (capa 4), el modelo de crear() sin su conejo (desde adentro se ven la goma y el capó, los
    // ojos a EYE_A); con la cámara de atrás (capa 3), el GLB entero. Si el GLB no cargó, el de siempre, como antes.
    // (prueba POV, v3: el GLB digitalizado completo, sus materiales PBR tal cual; GP_POV.glb = { '#hex': escena GLTF, yo: escena sin cabeza })
    // /gps (vista a bordo v5, Cote 22 dic): el GLB liviano de cada color; el propio, sin la cabeza ni las orejas del conejo
    function povNombre(col) { var h0 = {}; new T.Color(col).getHSL(h0); var mej = 'rojo'; var dm = 9; for (var cn in AUTO.COLORES) { var h1 = {}; new T.Color(AUTO.COLORES[cn]).getHSL(h1); var d = Math.abs(h1.h - h0.h); d = Math.min(d, 1 - d); if (d < dm) { dm = d; mej = cn; } } return mej; }
    function povYo(col) { return POV && POV.glb && POV.glb.yo ? POV.glb.yo[povNombre(col)] || null : null; }
    function povAuto(col, own) {
      var src = own ? povYo(col) || POV.glb.yo.rojo : POV.glb.riv[povNombre(col)]; var g = new T.Group(); var w = new T.Group(); w.userData.povW = 1;
      var m = src.clone(true); m.name = 'carro'; var M = POV.glbM || GLB_M; m.scale.setScalar(M); m.rotation.y = Math.PI; m.position.y = (src.userData.base || 0) * M;
      m.traverse(function (o) { if (!o.isMesh) return; o.castShadow = !!own; o.receiveShadow = !!own; o.frustumCulled = !own; if (own) o.layers.set(4); });
      w.add(m); g.add(w); return g;
    }
    function autoModel(col, own) {
      if (POV && POV.glb && (own ? povYo(col) || POV.glb.yo.rojo : POV.glb.riv[povNombre(col)])) return povAuto(col, own); // (/gps v5: el rival de un color sin su GLB liviano todavía, el modelo de siempre de ese color)
      if (!own) return modelo(col, { sombra: true }, 0);
      var gl = AUTO.crear(T, col, { sombra: true }); var g = new T.Group();
      if (gl.userData.glb && POV) { var pv = AUTO.crear(T, col, { pov: true }); pv.userData.kc = 1; g.add(modelo(col, pv, 4)); g.add(modelo(col, gl, 3)); return g; } // (prueba POV: a bordo, el GLB aprobado entero, con su conejo y su volante)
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
      if (POV && POV.real && m.userData.glb) { m.traverse(function (o) {
          if (!o.isMesh) return; keep.push(o.geometry); var mt = o.material;
          if (!mt.isMeshBasicMaterial) { if (mt.map) mt.map.encoding = T.sRGBEncoding; mt.envMap = null; mt.envMapIntensity = POV.env != null ? POV.env : 1; mt.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; }
          if (capa === 4) o.layers.set(4); else if (capa === 3) o.layers.set(3);
        }); m.updateMatrix(); return m; }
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
      // /gps (Code 0, 22 dic: «la transmisión muestra un fórmula»): si el auto se armó antes de que bajara el GLB (o venció la
      // espera de 12 s), queda el modelo de respaldo; apenas el GLB está, se rearma con el autito chocador del monito
      var glbYa = !!(AUTO && AUTO.numero && AUTO.numero(T, col));
      if (car.col === col && !(glbYa && car.cur && !car.cur.userData.glbOk)) return;
      if (car.cur) car.g.remove(car.cur);
      var mm = car.pool[col]; if (mm && glbYa && !mm.userData.glbOk) mm = null;
      if (!mm) { mm = car.pool[col] = autoModel(col, car.own); mm.userData.glbOk = glbYa; }
      car.g.add(mm); car.cur = mm; car.col = col;
      if (car.hands && car.own) { var cb = mm.children[0]; if (cb && cb.userData.kc && cb.userData.ojo) { ojoA = AUTO_KG * cb.userData.ojo.y; esc = ojoA / EYE_A; zOjo = -cb.userData.ojo.x * AUTO_KG; } else { ojoA = EYE_A; esc = 1; zOjo = 0; } escalaCabina(car.hands); } // los ojos del conejo de este equipo
      var vv = AUTO && AUTO.vivo ? AUTO.vivo(T, col) : null; var cV = vv ? '#' + new T.Color(vv[0] / 255, vv[1] / 255, vv[2] / 255).getHexString() : col; // (ronda 6: la cabina, los guantes y los espejos con el color vivo aprobado, el de la carrocería)
      if (car.hands) { car.hands.gM.color.set(cV); car.hands.gM.emissive.set(cV); var cG = new T.Color(cV).multiplyScalar(GUANTE.tono); car.hands.gV.color.copy(cG); car.hands.gV.emissive.copy(cG); if (car.hands.gO) { car.hands.gO.color.set(cV).multiplyScalar(0.7); car.hands.gO.emissive.set(cV).multiplyScalar(0.7); } car.hands.fM.color.set(cV); car.hands.fM.emissive.set(cV); if (car.hands.sT !== car.hands.gM) car.hands.sT.color.set(cV); if (car.hands.fL !== car.hands.fM) car.hands.fL.color.set(cV); if (car.hands.pintaFF) car.hands.pintaFF(cV, col); car.hands.wM.map = manga(cV); car.hands.wM.emissiveMap = car.hands.wM.map; car.hands.wM.needsUpdate = true; } // cada conejo del color de su equipo (Cote, 22 dic): los guantes en la cabina
    }
    // El volante y las manos del conejo, en la cabina (Cote, 21 dic); el volante gira con la dirección y las manos van con él.
    // Solo en la vista de la cabina (capa 4: no sale en los espejos ni en la cámara de atrás, que ya muestra al conejo entero).
    // Brazos con mangas y guantes del color del equipo (Cote por Code 0, 22 dic: «no tubos blancos»): brazo y antebrazo con su
    // codo, un vivo más oscuro a lo largo de la manga, el puño del guante con su franja blanca y los dedos sobre el aro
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
    // verdad. El modelo de mano de WebXR Input Profiles (licencia MIT, Amazon 2019; public/gpsim/img/mano-der.glb y mano-izq.glb)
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
      var gM = phong(CJ.casco, 70, 0.3); var gH = phong(GUANTE.puno, 20, 0.05); var gC = phong(GUANTE.costura, 10, 0.35); var gV = phong(CJ.casco, 34, 0.1); gV.vertexColors = true; var TL = AUTO && AUTO.tela; var wM = TL ? AUTO.tela(T, '#ffffff') : new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: MANO.mangaLuz }); keep.push(wM); // ronda 7k: tela, blanco mate (sin brillo especular ni gris metálico); /gps ronda 6: la tela única del buzo (gp-auto3d.js), la misma en el celular y en la tele
      var sT = TL ? AUTO.tela(T, CJ.casco) : gM; if (TL) keep.push(sT); // el vivo de la manga, de la misma tela (antes, del plástico brillante del guante)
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
      function seg(r0, r1, sd, par) { // un tramo de manga de 1 de largo (se estira con scale.y), con su vivo más oscuro
        mesh(new T.CylinderGeometry(r1, r0, 1, 18).translate(0, 0.5, 0), wM, par);
        mesh(new T.CylinderGeometry(r1 * 1.04, r0 * 1.04, 1, 18, 1, true, sd > 0 ? Math.PI * 0.25 : Math.PI * 1.65, Math.PI * 0.1).translate(0, 0.5, 0), sT, par);
      }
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
      var fM = phong(CJ.casco, 60, 0.3); var fL = AUTO && AUTO.tela ? AUTO.tela(T, CJ.casco) : fM; if (fL !== fM) keep.push(fL); // (/gps ronda 6: fL, la franja y la rodillera de la pierna, de la tela del buzo; fM sigue en los espejos)
      var vG = new T.MeshBasicMaterial({ map: reflejo(), fog: false }); keep.push(vG); // el vidrio de los espejos: el reflejo de la noche
      var F = cabinaAutito(g, mesh, fM, vG, fL);
      return { cab: cab, rig: rig, vol: vol, gl: gl, arms: arms, gM: gM, gH: gH, gV: gV, gO: gO, wM: wM, sT: sT, fM: fM, fL: fL, tab: tab, esp: F.esp, vG: vG, sv: 1, ff: F.ff, pintaFF: F.pinta };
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
    function cabinaAutito(g, mesh, fM, vG, fL) {
      var ff = new T.Group(); g.add(ff);
      var pin = phong(CJ.casco, 110, 0.36); pin.specular.setHex(0xb4b4b4); pin.side = T.DoubleSide; if (AUTO && AUTO.cielo && AUTO.cielo(T)) { pin.envMap = AUTO.cielo(T); pin.combine = T.MixOperation; pin.reflectivity = 0.14; }
      var neg = phong('#121317', 30, 0); var gom = phong('#0d0d0f', 14, 0); var lla = phong('#a7adb6', 90, 0.12); var cro = phong('#2b2e35', 60, 0);
      var bla = AUTO && AUTO.tela ? AUTO.tela(T) : phong('#f4f5f8', 40, 0.22); if (AUTO && AUTO.tela) keep.push(bla); /* (/gps ronda 6: la pierna, de la tela del buzo) */ var tin = phong('#2a2c33', 30, 0.06); var bota = phong('#18191d', 50, 0); // (tin: la tina de adentro, gris oscuro con sombra, no negro plano)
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
          var fr = mesh(new T.CylinderGeometry(t[3] * 1.02, t[2] * 1.02, L * 0.9, 18, 1, true, Math.PI / 2 + sd * 0.55 - 0.3, 0.6).translate(0, L * 0.5, 0), fL || fM, ff); fr.position.copy(t[0]); fr.quaternion.copy(q); });
        var rod = mesh(new T.SphereGeometry(0.34, 18, 12), fL || fM, ff); rod.position.copy(knee); rod.scale.set(1, 0.75, 1.05); // la rodillera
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
    // la luz de los autos (aprobada por Cote) es más fuerte que la de antes: el estadio (todo lo que se arma antes de los autos)
    // la recibe con sus colores bajados, para que siga de noche y los autos sean lo más vivo de la toma
    scene.traverse(function (ob) { var m0 = ob.material; if (!m0 || !m0.color || m0.userData.amb || !(m0.isMeshLambertMaterial || m0.isMeshStandardMaterial || m0.isMeshPhongMaterial)) return; m0.userData.amb = 1; if (m0 !== edgeM) m0.color.multiplyScalar(m0 === asphM ? AMB_PISTA : AMB); });
    if (POV0 && POV0.real) { var vistos = []; scene.traverse(function (ob) { var m0 = ob.material; if (!m0) return; (Array.isArray(m0) ? m0 : [m0]).forEach(function (mm) { if (vistos.indexOf(mm) >= 0) return; vistos.push(mm); if (mm.color && !mm.isShaderMaterial) mm.color.convertSRGBToLinear(); if (mm.map) { mm.map.encoding = T.sRGBEncoding; mm.map.needsUpdate = true; } if (mm.emissive) mm.emissive.convertSRGBToLinear(); mm.needsUpdate = true; }); }); } // (prueba POV realista: los colores del estadio pasan a lineal, con salida sRGB)
    var me = makeCar(true); var rivals = []; for (i = 0; i < 8; i++) { var rv = makeCar(false); rv.g.visible = false; rivals.push(rv); }
    var cam = new T.PerspectiveCamera(LENTE_V, GW / GH, 0.05, 3200); cam.layers.enable(1); cam.layers.enable(2); cam.layers.enable(5); cam.rotation.order = 'YXZ'; cam.position.set(0, EYE, 0.1); cam.rotation.x = -1 * D2R; me.g.add(cam);
    if (me.hands) { me.g.remove(me.hands.cab); cam.add(me.hands.cab); escalaCabina(me.hands); }
    // los espejos con imagen (solo si el equipo va a 50 cuadros por segundo o más y no se piden sin lados): a ¼ de la
    // resolución y 15 veces por segundo
    var espRT = null; var espT = 0;
    var mcam = new T.PerspectiveCamera(16, MW / MH, 0.5, 900); mcam.layers.enable(2); mcam.position.set(0, 0.95, 0.1); mcam.rotation.set(-0.02, Math.PI, 0); me.g.add(mcam); // el espejo del medio, mirando hacia atrás (solo los otros)
    var lcam = new T.PerspectiveCamera(22, 2, 0.3, 600); lcam.position.set(-0.55, 0.68, -0.3); lcam.rotation.set(-0.03, Math.PI - 12 * D2R, 0); me.g.add(lcam); // los espejos de los costados, girados 12° hacia afuera
    var rcam = new T.PerspectiveCamera(22, 2, 0.3, 600); rcam.position.set(0.55, 0.68, -0.3); rcam.rotation.set(-0.03, Math.PI + 12 * D2R, 0); me.g.add(rcam);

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

    // ---- las cámaras de la tele y del GC (plano v5, 22 dic) ----
    // Las del plano: el dron fijo a 295 m sobre el centro, mirando hacia abajo y sin girar (el óvalo entero); «frente» en un
    // poste de la curva 1, que gira siguiendo a los autos que vienen por la recta de la meta; «costado» detrás de la tribuna de
    // la recta opuesta, que gira con el auto que pasa; «meta», fija detrás de la tribuna principal (la foto final); «por
    // detrás», que va con el auto del líder, y «a bordo», los ojos del conejo del líder (6,74 m sobre la pista). Un director
    // corta cada EM.corte segundos, solo a una cámara que tenga al líder; window.GP_CAM (o camara()) deja una fija.
    var BX = 0; var BZ = 0; for (i = 0; i < N; i++) { BX = Math.max(BX, Math.abs(PX[i])); BZ = Math.max(BZ, Math.abs(PZ[i])); }
    var ES = o.autoK || 0; // el porte del auto en el estadio: EM.autoLargo; se mide con el primer auto, sea cual sea el modelo (o.auto)
    var ecam = new T.PerspectiveCamera(36, CW / CH, 2, 4000); ecam.layers.enable(1); ecam.layers.enable(2); ecam.layers.enable(5);
    var CAM_DEF = [ // las del plano v5, por si no carga
      { id: 'dron', x: 0, y: 0, alto: 295, fov: 46 }, { id: 'frente', x: 200.649, y: 71.157, off: 19.2, alto: 14, mira: { x: 5, y: 97.992, alto: 4.414 }, fov: 14 },
      { id: 'costado', x: 0, y: -133.592, off: 35.6, alto: 14, mira: { x: 0, y: -97.992, alto: 4.414 }, fov: 45 }, { id: 'meta', x: 0, y: 136.992, off: 39, alto: 17, mira: { x: 0, y: 97.992, alto: 4.414 }, fov: 41 },
      { id: 'atras', atras: 39.68, alto: 12.16, inclinacion: -11.05, fov: 50 }, { id: 'abordo', atras: 1.43, alto: 6.741, inclinacion: -1, fov: 52 }];
    function camPl(id) { var L = EM.camaras || CAM_DEF; for (var q = 0; q < L.length; q++) if (L[q].id === id) return L[q]; for (q = 0; q < CAM_DEF.length; q++) if (CAM_DEF[q].id === id) return CAM_DEF[q]; return null; }
    function sCerca(x, z) { var b = 0; var bd = 1e18; for (var q = 0; q < N; q++) { var d = (PX[q] - x) * (PX[q] - x) + (PZ[q] - z) * (PZ[q] - z); if (d < bd) { bd = d; b = q; } } return b; }
    function filasEn(k) { var fq = k / N; return fq < 0.13 || fq > 0.87 ? 18 : fq > 0.37 && fq < 0.63 ? 14 : 11; } // las filas de la tribuna (las mismas de más abajo)
    function fija(id) { // una cámara fija del plano en este estadio: con la escala humana, la que va detrás de una tribuna se corre detrás de la tribuna crecida
      var c = camPl(id); var k = sCerca(c.x, c.y); var nx = -HZ[k]; var nz = HX[k]; var off0 = c.off != null ? c.off : (c.x - PX[k]) * nx + (c.y - PZ[k]) * nz; var alto = c.alto;
      if (c.apoyo != null) alto = c.alto + at(k, HW, 0).y; // plano v5 final: ya para la escala humana; alto sobre su apoyo (el borde exterior de la pista al frente)
      if (c.apoyo != null && id === 'costado' && off0 > ST0) off0 = Math.min(off0, ST0 + filasEn(k) * DEP - 9 * EH + 1); // el plano no tiene techos: aquí la de costado va al borde del techo de su tribuna, a su mismo alto (detrás, el techo le tapaba la pista)
      else if (EH !== 1 && off0 > HW + 2) {
        var rows = filasEn(k); var back1 = 21.7 + rows * 0.85; // la tribuna del plano (sin escala)
        if (off0 > back1 && id === 'costado') { off0 = ST0 + rows * DEP - 9 * EH + 1; alto = 1.6 * EH + rows * RISE + 3.6 * EH + 3 * EH; } // la que sigue al líder, en el borde del techo crecido (detrás, el techo de 22 m le tapaba la pista)
        else if (off0 > back1) { off0 = ST0 + rows * DEP + (off0 - back1) * EH; alto = c.alto + (1.6 * EH + rows * RISE + 4.2 * EH) - (1.6 + rows * 0.5); } // detrás de la tribuna, sobre su techo
        else { off0 = (WALL + 0.9 * EH + ST0) / 2; alto = c.alto + 5.2 * (EH - 1); } // entre el muro y la tribuna, sobre la reja
      }
      var p0 = at(k, off0, 0); var pos = new T.Vector3(p0.x, p0.y + alto, p0.z); var mira = null;
      if (c.mira) { var k2 = sCerca(c.mira.x, c.mira.y); at(k2, 0, 0); mira = new T.Vector3(c.mira.x, tmp.y + c.mira.alto, c.mira.y); }
      return { pos: pos, mira: mira, fov: c.fov, sigue: id !== 'meta' && id !== 'dron', near: 2 };
    }
    var CAMS = { dron: fija('dron'), frente: fija('frente'), costado: fija('costado'), meta: fija('meta') };
    CAMS.dron.pos.set(0, camPl('dron').alto, 0); CAMS.dron.mira = new T.Vector3(0, 0, 0); CAMS.dron.near = 20; // fijo sobre el centro del pasto, mirando abajo
    var ATR = camPl('atras'); var ABO = camPl('abordo');
    function enRango(id, sv) { // ¿la cámara tiene al líder? (sv: metros desde la meta)
      if (id === 'frente') return sv > -60 && sv < 115; // los que vienen por la recta de la meta, de frente
      if (id === 'costado') return Math.abs(sv) > TRACK_M / 2 - 110; // por la recta opuesta
      if (id === 'meta') return sv > -100 && sv < 30; // llegando a la meta
      return true;
    }
    var camS = { n: '', hasta: 0, k: 0, tgt: new T.Vector3(), last: 0 }; var camFija = null;
    var vL = new T.Vector3(); var vF = new T.Vector3();
    function camOk(n, sv, racing) { if (n === 'abordo' || n === 'atras') return !!racing; return !!CAMS[n] && enRango(n, sv); }
    function elegir(now, sv, racing) { // el director: corta cada EM.corte s, y antes si la cámara perdió al líder
      var f = camFija || window.GP_CAM; if (f && f.abordo != null) return 'abordo'; if (f && (f === 'abordo' || f === 'atras' || CAMS[f] || f.pos)) return f; // { abordo: n }: a bordo del auto n (pruebas)
      if (camS.n && now < camS.hasta && camOk(camS.n, sv, racing)) return camS.n;
      var seq = racing ? ['frente', 'atras', 'costado', 'abordo', 'dron', 'atras', 'meta'] : ['dron', 'frente', 'meta'];
      for (var t = 0; t < seq.length; t++) { camS.k++; var n = seq[camS.k % seq.length]; if (n !== camS.n && camOk(n, sv, racing)) { camS.hasta = now + EM.corte * 1000; return n; } }
      camS.hasta = now + EM.corte * 1000; return 'dron';
    }
    function apuntar(n, lp, now) { // la cámara fija n: el dron y la meta no giran; frente y costado siguen al líder (suave; al cortar, de una)
      var c = CAMS[n]; var dt = camS.last ? Math.min(0.5, Math.max(0, (now - camS.last) / 1000)) : 1; camS.last = now;
      var cut = n !== camS.n; var kk0 = cut ? 1 : 1 - Math.exp(-dt * 2.5);
      if (c.sigue) { vL.copy(lp); vL.y += EM.autoAlto * 0.4; camS.tgt.lerp(vL, kk0); } else camS.tgt.copy(c.mira);
      ecam.up.set(0, 1, 0); if (n === 'dron') ecam.up.set(0, 0, -1); // el dron: la recta de la meta abajo en el cuadro
      ecam.position.copy(c.pos); ecam.near = c.near; ecam.fov = c.fov; ecam.aspect = CW / CH; sinCorrer();
      if (n === 'dron' && bajoV > 0) { // el óvalo entero arriba de la franja del tablero: la misma toma del plano, en el alto que queda libre
        var b0 = bajoV; ecam.fov = 2 * Math.atan(Math.tan(c.fov * D2R / 2) * (1 + b0) / (1 - b0)) / D2R; ecam.setViewOffset(CW * (1 + b0), CH * (1 + b0), CW * b0 / 2, CH * b0, CW, CH);
      }
      ecam.updateProjectionMatrix(); ecam.lookAt(camS.tgt);
      camS.n = n;
    }
    // /gps ronda 5 (diseñador, punto 7): la toma de la parrilla y la cuenta: desde adelante y afuera, alta, mirando hacia atrás
    // los autos en la grilla; los 5 entran en el tercio de abajo del cuadro y arriba queda el cielo para el semáforo
    var PARR = { adelante: 3, afuera: 0.55, alto: 1.6, bajo: 0.16, margen: 1.35 }; // adelante y alto en largos de auto; afuera en anchos de media pista
    function parrilla(nv) {
      var P0 = window.GP_PARR || PARR; var L = EM.autoLargo || 13.6;
      var cx = 0; var cy = 0; var cz = 0; var q; for (q = 0; q < nv; q++) { var e = rivals[q].g.matrix.elements; cx += e[12]; cy += e[13]; cz += e[14]; } cx /= nv; cy /= nv; cz /= nv;
      var k = sCerca(cx, cz); var fwd = 0; for (q = 0; q < nv; q++) { var e2 = rivals[q].g.matrix.elements; fwd = Math.max(fwd, (e2[12] - cx) * HX[k] + (e2[14] - cz) * HZ[k]); }
      var kk = k + Math.round(((fwd + P0.adelante * L) / TRACK_M) * N); var p0 = at(kk, HW * P0.afuera, 0);
      ecam.up.set(0, 1, 0); ecam.position.set(p0.x, p0.y + P0.alto * L, p0.z); ecam.near = 0.5; ecam.aspect = CW / CH; sinCorrer();
      vL.set(cx, cy + EM.autoAlto * 0.4, cz); ecam.lookAt(vL); ecam.updateMatrixWorld();
      var mx = 0; for (q = 0; q < nv; q++) { var e3 = rivals[q].g.matrix.elements; for (var sx = -1; sx <= 1; sx += 2) { tmpV.set(e3[12] + sx * HX[k] * L * 0.5, e3[13] + EM.autoAlto, e3[14] + sx * HZ[k] * L * 0.5).applyMatrix4(ecam.matrixWorldInverse); if (tmpV.z < -1) mx = Math.max(mx, Math.abs(tmpV.x / tmpV.z) / (CW / CH), Math.abs(tmpV.y / tmpV.z)); } }
      ecam.fov = Math.max(8, Math.min(70, 2 * Math.atan(Math.max(0.05, mx) * P0.margen) / D2R));
      ecam.setViewOffset(CW, CH, 0, -CH * P0.bajo, CW, CH); ecam.updateProjectionMatrix(); camS.n = 'parrilla'; camS.last = now0;
    }
    var tmpV = new T.Vector3(); var now0 = 0;
    function detras(lq, now) { // la cámara que va detrás del auto del líder, más alta que él (plano: «por detrás»)
      var ii = ((lq.f % 1) + 1) % 1 * N; var k = Math.floor(ii) % N; var off0 = lq.lat != null ? lq.lat * HW : lq.off || 0;
      var kb = ((k - Math.round(ATR.atras / DS)) % N + N) % N; var pb = at(kb, off0, 0); var ex = pb.x; var ez = pb.z; var ey = pb.y + ATR.alto;
      var inc = (ATR.inclinacion || -11) * D2R; vF.set(HX[k] * Math.cos(inc), Math.sin(inc), HZ[k] * Math.cos(inc));
      ecam.up.set(0, 1, 0); ecam.position.set(ex, ey, ez); ecam.near = 1; ecam.fov = ATR.fov || 50; ecam.aspect = CW / CH; sinCorrer(); ecam.updateProjectionMatrix();
      vL.set(ex + vF.x * 50, ey + vF.y * 50, ez + vF.z * 50); ecam.lookAt(vL); camS.n = 'atras'; camS.last = now;
    }
    var bajoV = 0; function sinCorrer() { if (ecam.view) ecam.view.enabled = false; } // bajoV: la parte de abajo que tapa la franja del tablero (de 0 a 1)
    function setECam(c) { if (c) Object.keys(c).forEach(function (k) { CAMS.dron[k] = c[k]; }); ecam.aspect = CW / CH; ecam.updateProjectionMatrix(); }
    at(0, 0, 0); apuntar('dron', new T.Vector3(tmp.x, tmp.y, tmp.z), 0); camS.n = '';
    // el rendimiento (Cote: que se vea fluido): si la toma va a menos de 30 cuadros por segundo, el modo liviano (menos gente,
    // sin los haces de luz); se mide solo, con los primeros 3 segundos de cuadros
    var perf = { t0: 0, n: 0, fps: 0, lite: false, tl: [] };
    function liviano(b) { perf.lite = !!b; crowd.count = b ? Math.ceil(nP * 0.35) : nP; beamM.visible = !b; if (hazM) hazM.visible = !b; }
    function medir(now) {
      var tl = perf.tl; tl.push(now); if (tl.length > 40) tl.shift(); if (tl.length > 4) perf.fps = (tl.length - 1) * 1000 / Math.max(1, tl[tl.length - 1] - tl[0]);
      if (!perf.t0) perf.t0 = now; perf.n++;
      if (!perf.auto && now - perf.t0 > 3000 && perf.n >= 8) { perf.auto = true; if (perf.fps < 26 && !window.GP_COMPLETO) liviano(true); } // a 30 cuadros (el tope de la tele), con margen para los saltos del navegador
    }
    var vP = new T.Vector3();
    // el tablero: la posición grande al medio y la vuelta chica (se dibuja solo si cambia)
    function tablero(S, others, M, V) {
      var t = me.hands && me.hands.tab; if (!t) return;
      // (S.pos del celular es la memoria de los adelantamientos, un objeto: salía «[object Object]» en la pantallita del volante)
      var pos = 1; others.forEach(function (q) { if (q.d > S.d) pos++; }); if (typeof S.pos === 'number') pos = S.pos;
      var lap = Math.max(1, Math.min(V, Math.floor(S.d / (M / V)) + 1)); var big = 'P' + pos; var small = 'V ' + lap + '/' + V;
      if (S.pant) { big = S.pant[0]; small = S.pant[1]; } // /gps (consejo, 22 dic): en la práctica y la clasificación, su lugar por tiempo y la diferencia (sin «V 1/3»)
      var txt = big + '|' + small;
      if (txt === t.userData.txt) return; t.userData.txt = txt;
      var x = t.userData.cv.getContext('2d'); var w = t.userData.cv.width; var h = t.userData.cv.height; // (ronda 6: que «V 1/3» se lea en 1920 x 1080)
      x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#59606c'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.strokeStyle = '#1c2027'; x.lineWidth = 4; x.strokeRect(14, 14, w - 28, h - 28);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = '900 104px Arial, Helvetica, sans-serif'; x.fillText(big, w / 2, h * 0.38, w * 0.9);
      x.fillStyle = '#8af0ff'; x.font = '900 52px Arial, Helvetica, sans-serif'; x.fillText(small, w / 2, h * 0.79, w * 0.9);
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
    var povKey = null;
    if (POV && POV.real) {
      scene.environment = AUTO.entorno(T, R); // el estudio oscuro con cajas de luz (gp-auto3d.js): reflejos en la laca
      povKey = new T.DirectionalLight(0xfff4e6, POV.llave || 3); povKey.castShadow = true; povKey.shadow.mapSize.set(2048, 2048); povKey.shadow.radius = 4; povKey.shadow.bias = -0.0004; povKey.shadow.normalBias = 0.02;
      scene.add(povKey); scene.add(povKey.target); povKey.layers.enableAll();
    }
    R.compile(scene, cam); // los shaders, antes de la largada
    var LANE = o.lane; var laneLat = o.laneLat;
    var dyn = { t: 0, pitch: 0, fwd: 0, id: null }; var latS = {}; // el movimiento de la cabeza y el carril de cada rival (suavizado)
    return {
      canvas: cv, q: Q, setQ: function (q) { if (q === this.q) return; this.q = q; R.setPixelRatio(q); R.setSize(GW, GH + MH, false); }, gw: GW, setW: function (w) { w = Math.round(w); if (w === GW || EST) return; GW = w; this.gw = w; this.main = [0, 0, GW, GH]; cam.aspect = GW / GH; cam.updateProjectionMatrix(); R.setSize(GW, GH + MH, false); }, // /gps (consejo, 22 dic): el ancho de la pantalla del celular (19,5:9), sin bandas negras main: [0, 0, GW, GH], mirror: [0, GH, MW, MH], left: [MW, GH + MH - SH, SW, SH], right: [MW + SW, GH + MH - SH, SW, SH], trackM: TRACK_M,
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
        var vk = S.velFx ? velVib(u, S.velFx.liv) : u * u; var noise = (S.velFx ? VEL.vibAlto : 0.007) * kz * vk * nz1; var vibP = (S.velFx ? VEL.vibCab : 0.06) * D2R * vk * nz2; // (/gps: VEL)
        // los pianos (por dentro, en las curvas): 0,25° a 10u Hz (5 Hz como mínimo)
        var piano = 0; var latM0 = S.lat * LANE * HW; if (kr[ki] > 0.5 && latM0 < -HW + 1.0) { var fp = Math.min(Math.max(5, 10 * u), 0.45 * fps); dyn.pp = ((dyn.pp || 0) + 2 * Math.PI * fp * dt) % 6283.2; piano = (Math.sin(dyn.pp) > 0 ? 1 : -1) * (S.velFx && !S.velFx.liv ? VEL.piano : 0.25) * D2R; }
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
          dyn.fovT = S.velFx ? velFov(dyn.fovT || 0, !!S.velFx.turbo, dt) : 0; cam.fov = LENTE_V + dyn.fovT; cam.near = 0.2 * kz; // (/gps: +6° con el turbo, de vuelta al lente aprobado)
          cam.position.set(dyn.sh * kz + ro * 0.15 * kz * lado, OJO_ABORDO * kz + noise, zOjo + ATRAS_ABORDO * kz - dyn.fwd * esc + kick * 0.05 * esc);
          // el horizonte: el auto va con el peralte de la pista; la cabeza deja el 60 % del peralte del plano, se inclina hacia
          // afuera con la carga y con el roce, y nunca pasa de 12° en total
          var roll = (1 - COMPENSA) * betaP - dyn.lean + piano - ro * 1.2 * D2R * lado; roll = Math.max(-12 * D2R, Math.min(12 * D2R, roll));
          cam.rotation.set(-MIRA * D2R + dyn.pitch + vibP + (S.velFx ? 0.5 * piano : 0) + kick * 0.6 * D2R, dyn.look - ro * 0.5 * D2R * lado, roll - bank);
          tablero(S, others, M, V);
          if (POV && povCam()) { if (me.hands) me.hands.cab.visible = false; cam.rotation.set(-(POV.mira || 0) * D2R, POV.giro ? POV.giro * D2R : 0, 0); } // /gps v5: la cámara dentro del GLB (sin la cabina hecha a mano)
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
        if (!(POV && POV.glb)) espejos(S); // (/gps v5, Cote 22 dic: sin la cabina hecha a mano, sin sus espejos de los lados)
        return cv;
      },
      // La toma de estadio (solo con o.estadio): list = [{ horse, f, off, yaw, lvl }] con f = la fracción de la vuelta y off =
      // los metros hacia afuera del centro de la pista (los mismos lugares que dibuja la tele); devuelve el lienzo y, de cada
      // auto, el punto de la pantalla sobre la cabeza del conejo (para su nombre)
      estadio: function (list, hs, now, P, pk, luces, op) {
        op = op || {}; now0 = now; bajoV = Math.max(0, Math.min(0.4, op.bajo || 0)); pista(P, pk); me.g.visible = false; var used = 0; var lead = null; var leadQ = null; medir(now);
        var pre = !op.racing && EM.parrilla; // antes de largar: la parrilla del plano (carriles 2 y 3, alternada, cada 19,49 m)
        list.forEach(function (q) {
          if (used >= rivals.length) return; var c = rivals[used++]; var h = null; for (var b = 0; b < hs.length; b++) if (hs[b].horse === q.horse) h = hs[b];
          c.g.visible = true; setCol(c, h ? h.color : '#cccccc');
          if (!ES && c.cur) { c.g.matrix.identity(); c.g.updateMatrixWorld(true); var bb = new T.Box3().setFromObject(c.cur); ES = EM.autoLargo / Math.max(0.1, bb.max.x - bb.min.x, bb.max.z - bb.min.z); } // EM.autoLargo en su lado más largo
          var gp = pre && q.pos ? EM.parrilla[q.pos - 1] : null;
          if (gp) place(c, gp.f != null ? gp.f : 1 - gp.atrasDeLaMeta / TRACK_M, gp.lateral, 0, 0, ES || 1);
          else place(c, q.f, q.lat != null ? q.lat * HW : q.off, q.yaw || 0, 0, ES || 1);
          var cfA = camFija || window.GP_CAM; var quiero = cfA && cfA.abordo ? q.horse === cfA.abordo : !lead || q.lead; // (pruebas: { abordo: n } a bordo del auto n; 0, el líder)
          if (quiero) { lead = c; leadQ = gp ? { horse: q.horse, f: gp.f, lat: gp.lateral / HW } : q; }
          if (c.cur && AUTO && AUTO.turbo) AUTO.turbo(c.cur, q.lvl != null ? q.lvl : turboNivel(h), now);
        });
        for (var u = used; u < rivals.length; u++) rivals[u].g.visible = false;
        var lp = new T.Vector3(); if (lead) { var le = lead.g.matrix.elements; lp.set(le[12], le[13], le[14]); } else { at(0, 0, 0); lp.set(tmp.x, tmp.y, tmp.z); }
        var sv0 = leadQ ? sOf(Math.round(((leadQ.f % 1) + 1) % 1 * N) % N) : 0;
        var n = elegir(now, sv0, op.racing && !!lead); var rc = ecam; beamM.visible = !perf.lite && n !== 'abordo'; if (glowS) glowS.forEach(function (g0) { g0.visible = n !== 'abordo'; }); // a bordo, sin los haces ni los halos de los focos: de cerca tapan el cielo de blanco
        if (n === 'abordo' && lead) { // a bordo del líder: su auto pasa a ser el propio (con las manos del conejo en el volante)
          lead.g.visible = false; me.g.visible = true; var lh = null; for (var b2 = 0; b2 < hs.length; b2++) if (hs[b2].horse === leadQ.horse) lh = hs[b2];
          setCol(me, lh ? lh.color : '#cccccc'); place(me, leadQ.f, leadQ.lat != null ? leadQ.lat * HW : leadQ.off, leadQ.yaw || 0, 0, ES || 1);
          // a bordo como el FF1600 (rama gp-glb): la cámara OJO_ABORDO sobre la pista y ATRAS_ABORDO detrás de los ojos del
          // conejo, lente de LENTE_V, mirada MIRA° abajo, la cabeza deja el (1 − COMPENSA) del peralte y mira hacia el vértice
          var kz = kP(); var fr0 = ((leadQ.f % 1) + 1) % 1; var ki = Math.floor(fr0 * N) % N; var bank = Math.atan(TB[ki]);
          var betaP = PLANO && PLANO.peralte ? PLANO.peralte(fr0) * D2R : bank;
          var kA = KAP[(ki + 40) % N]; var lk = Math.max(-7, Math.min(7, 6 * kA / KAPM)) * D2R;
          if (me.hands && !(POV && POV.glb)) { me.hands.vol.rotation.z = -(leadQ.yaw || 0) * 4; brazos(me); }
          cam.layers.disable(3); cam.layers.enable(4); cam.fov = LENTE_V; cam.aspect = CW / CH; cam.near = 0.2 * kz;
          cam.position.set(0, OJO_ABORDO * kz, zOjo + ATRAS_ABORDO * kz);
          var roll = Math.max(-12 * D2R, Math.min(12 * D2R, (1 - COMPENSA) * betaP)); cam.rotation.set(-MIRA * D2R, lk, roll - bank); cam.updateProjectionMatrix();
          if (POV && POV.glb && povCam()) { if (me.hands) me.hands.cab.visible = false; cam.aspect = CW / CH; cam.rotation.set(-(POV.mira || 0) * D2R, 0, 0); cam.updateProjectionMatrix(); } // /gps v5 (Cote, 22 dic): la toma a bordo, la misma cámara del celular dentro del GLB del auto que muestra la tele
          var posL = 1; list.forEach(function (q) { if (q.f > leadQ.f) posL++; }); if (leadQ.rank) posL = leadQ.rank; // (el lugar de la torre, si viene)
          // ronda 5 (Code 0, 22 dic: «en la transmisión la pantallita del volante sale negra»): la llamada había quedado dentro del
          // comentario de arriba; ahora la pantallita muestra el lugar y la vuelta de ese piloto, como en su celular
          tablero({ d: leadQ.f, pos: posL }, [], op.vueltas || 3, op.vueltas || 3);
          rc = cam; camS.n = 'abordo'; camS.last = now;
        } else if (window.GP_CAM && window.GP_CAM.cerca != null && used) { // (pruebas, /gps ronda 6: de cerca y de frente al auto n, para revisar el conejo)
          var gc0 = window.GP_CAM; var cc = null; list.forEach(function (q, i) { if (q.horse === gc0.cerca && i < used) cc = rivals[i]; }); cc = cc || rivals[0];
          var me0 = cc.g.matrix.elements; var Lc = EM.autoLargo || 1; vL.set(me0[12], me0[13], me0[14]); vF.set(-me0[8], -me0[9], -me0[10]).normalize();
          ecam.up.set(0, 1, 0); ecam.position.copy(vL).addScaledVector(vF, (gc0.d || 1.3) * Lc); ecam.position.y += (gc0.alto || 0.55) * Lc; tmpV.set(-vF.z, 0, vF.x); ecam.position.addScaledVector(tmpV, (gc0.lado || 0) * Lc);
          ecam.near = 0.05; ecam.fov = gc0.fov || 35; ecam.aspect = CW / CH; sinCorrer(); ecam.updateProjectionMatrix(); vL.y += (gc0.mira || 0.3) * Lc; ecam.lookAt(vL); n = 'cerca';
        } else if (op.parr && !(camFija && camFija.pos) && used) { parrilla(used); n = 'parrilla'; } // (/gps ronda 5, diseñador 7: en la parrilla y la cuenta, los 5 autos)
        else if (n === 'atras' && lead) detras(leadQ, now);
        else if (camFija && camFija.pos) { // una toma libre, para revisar de cerca (pruebas): { pos: [x, y, z], mira: [x, y, z], fov }
          ecam.up.set(0, 1, 0); ecam.position.fromArray(camFija.pos); ecam.near = 0.2; ecam.fov = camFija.fov || 40; ecam.aspect = CW / CH; sinCorrer(); ecam.updateProjectionMatrix(); vL.fromArray(camFija.mira); ecam.lookAt(vL); n = 'libre';
        } else { if (n === 'abordo' || n === 'atras') n = 'dron'; apuntar(n, lp, now); }
        scene.updateMatrixWorld(); rc.updateMatrixWorld();
        crowdM.uniforms.uT.value = (now % 100000) / 1000; setLuces(luces || 0);
        // el confeti, solo en el festejo del final (antes caía toda la carrera y ensuciaba el cuadro)
        confeti.visible = !!op.fiesta;
        var cu = cfM.uniforms; cu.uT.value = (now % 600000) / 1000; cu.uCam.value.set(0, 0, 0); cu.uB.value.set(2 * BX + 80, 60 * EH, 2 * BZ + 80); cu.uF.value.set(9000, 8000); cu.uSz.value = 0.55 * EH; cu.uMax.value = Math.max(3, CH / 90); // con teleobjetivo, el papelito no crece más que eso
        cu.uPx.value = (CH * this.q) / (2 * Math.tan((rc.fov * D2R) / 2));
        R.setScissorTest(false); R.setViewport(0, 0, CW, CH); R.render(scene, rc);
        return { canvas: cv, cam: n };
      },
      camara: function (n) { camFija = n || null; },
      liviano: function (b) { perf.auto = true; liviano(b); },
      bajar: function () { perf.auto = true; liviano(true); R.setPixelRatio(Math.min(R.getPixelRatio(), 0.6)); R.setSize(CW, CH, false); }, // la transmisión del tablero baja la calidad antes de apagarse (menos píxeles, menos público, sin haces)
      resize: function (w, h) { if (w === CW && h === CH) return; CW = w; CH = h; cv.width = w; cv.height = h; R.setSize(w, h, false); setECam(); },
      cam: setECam,
      setLocal: function (nombre) { if (boardC && (nombre || '') !== boardLocal) drawBoards(nombre); },
      dispose: function () { keep.forEach(function (x) { try { x.dispose(); } catch (e) { /* sigue */ } }); R.dispose(); },
      punto: function (sv, lat, alto) { var q = at(iOf(sv), lat, alto || 0); return [q.x, q.y, q.z]; }, // un punto del estadio: metros desde la meta y hacia afuera
      medidas: { HW: HW, APW: APW, ST0: ST0, DEP: DEP, RISE: RISE, vuelta: TRACK_M, EH: EH, carriles: Math.round(2 * HW / EM.carril) },
      info: function () { return { people: crowd.count, calls: R.info.render.calls, tris: R.info.render.triangles, cam: EST ? ecam.position.toArray().map(Math.round) : null, bx: Math.round(BX), bz: Math.round(BZ), fps: Math.round(perf.fps * 10) / 10, liviano: perf.lite, escalaHumana: EH, auto: ES ? Math.round(EM.autoLargo * 100) / 100 : 0 }; },
    };
  }
  window.GP3D = { create: create };
})();
