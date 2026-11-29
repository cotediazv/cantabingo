// Vista previa de las luces del escenario de Mercado Kennedy, de frente como la cámara de la transmisión.
// Muestra de Code 1 para Code 4 (orden de Cote por Code 0, 29 nov: la vista previa de triángulos «¿Es una broma cierto?»).
// Proporciones de la referencia de Code 0 (rama code0/referencia-escenario, 0135f15): lienzo 1472 × 632, sin personas.
//
// Cómo se dibuja, liviano para teléfonos y equipos modestos:
//  1. Un «albedo» fijo (las superficies en grises: pared de listones, columnas, cuerdas, tarima) que se pinta UNA vez.
//  2. Por cuadro, un mapa de luz con 'lighter' (lavado de la pared, línea rosada del techo, óvalos donde pegan los haces)
//     y encima el albedo con 'multiply': la pared toma el color de la luz, como en la transmisión.
//  3. Lo que emite luz propia, con 'lighter': pantalla LED, pantallas de las columnas, haces con «niebla» doble.
//  4. Al frente, a contraluz y casi negros: público, instrumentos, puesto del DJ y la silueta de quien canta.
//  Sin shadowBlur ni filter (lo más caro que medimos), a resolución reducida y estirado con CSS, máximo 30 cuadros por
//  segundo y SOLO mientras algo se mueve: con la escena quieta se dibuja una vez y se detiene. Con la pestaña oculta, nada.
//
// Uso: const v = VistaLuces(canvas); v.set({ banco: 'azules', escena: 'agua', intensidad: 1 });
(function () {
  'use strict';
  var REF_W = 1472, REF_H = 632;

  // Colores por banco: [lavado, haz, acento]
  var BANCOS = {
    azules: ['#1f4dff', '#3d7bff', '#22d3ee'],
    morados: ['#7c2cff', '#a855f7', '#e879f9'],
    rojos: ['#ff1e1e', '#ff5a1f', '#ffb020'],
    dorados: ['#ff9d00', '#ffc94d', '#fff1c2'],
    rosados: ['#ff2fa0', '#ff6ec7', '#c084fc'],
    blancos: ['#9fb3ff', '#ffffff', '#ffe7c2'],
    fiesta: ['#7c2cff', '#22d3ee', '#ff2fa0']
  };

  // Cabezas móviles: una a la izquierda y dos a la derecha (Cote); colgadas del techo, sobre las columnas
  var CABEZAS = [{ x: 300, y: 70 }, { x: 1150, y: 70 }, { x: 1250, y: 95 }];

  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }

  // ---------- Superficies (albedo), una sola vez ----------
  function pintarAlbedo(g) {
    g.fillStyle = '#000'; g.fillRect(0, 0, REF_W, REF_H);
    // pared del fondo
    g.fillStyle = '#3a3a3e'; g.fillRect(300, 40, 980, 400);
    // listones de madera en diagonal (rombos / X)
    g.strokeStyle = '#9a9aa0'; g.lineWidth = 7;
    for (var x = 200; x < 1400; x += 62) {
      g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 400, 440); g.stroke();
      g.beginPath(); g.moveTo(x + 400, 40); g.lineTo(x, 440); g.stroke();
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, 300, 440); g.fillRect(1280, 0, 200, 440); // fuera de la pared
    // cuerdas con nudos que cuelgan del techo
    g.strokeStyle = '#b8b8bc'; g.lineWidth = 2.2; g.fillStyle = '#d0d0d4';
    for (var i = 0; i < 34; i++) {
      var cx = 300 + i * 29 + (i % 3) * 5, largo = 90 + ((i * 53) % 110);
      g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx + 3, largo); g.stroke();
      g.beginPath(); g.arc(cx + 3, largo + 3, 4.5, 0, 6.3); g.fill();
    }
    // columnas con listones verticales (celestes en la transmisión)
    [[130, 290], [1230, 1410]].forEach(function (c) {
      g.fillStyle = '#4b5a63'; g.fillRect(c[0], 100, c[1] - c[0], REF_H - 100);
      g.fillStyle = '#7a8a94';
      for (var x2 = c[0] + 6; x2 < c[1]; x2 += 14) g.fillRect(x2, 100, 5, REF_H - 100);
    });
    // pantallas (LED y las de las columnas): no reflejan, emiten su propia luz (se pintan aparte)
    g.fillStyle = '#000'; g.fillRect(555, 240, 315, 180); g.fillRect(120, 170, 110, 210); g.fillRect(1235, 155, 120, 215);
    g.fillRect(105, 385, 140, 85); g.fillRect(1190, 380, 220, 90);
    // tarima
    g.fillStyle = '#2b2622'; g.fillRect(300, 470, 980, 45);
    g.fillStyle = '#1a1715'; g.fillRect(0, 512, REF_W, 120);
  }

  // ---------- Lo que tapa la luz (a contraluz), una sola vez ----------
  function pintarFrente(g) {
    g.clearRect(0, 0, REF_W, REF_H);
    var negro = '#050507';
    g.fillStyle = negro;
    // teclados
    g.fillRect(390, 380, 180, 18); g.fillRect(400, 398, 10, 75); g.fillRect(550, 398, 10, 75); g.fillRect(395, 360, 170, 10);
    // batería
    g.beginPath(); g.ellipse(880, 440, 42, 34, 0, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(820, 405, 26, 9, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(945, 395, 30, 8, -0.2, 0, 6.3); g.fill();
    g.fillRect(818, 405, 3, 65); g.fillRect(944, 395, 3, 75);
    // puesto del DJ (cajones)
    g.fillRect(990, 360, 110, 110); g.fillRect(1000, 330, 90, 30);
    // quien canta: silueta genérica con pie de micrófono
    g.beginPath(); g.ellipse(730, 345, 21, 25, 0, 0, 6.3); g.fill();
    g.beginPath(); g.moveTo(700, 372); g.quadraticCurveTo(730, 362, 760, 372); g.lineTo(772, 470); g.lineTo(752, 470);
    g.lineTo(745, 630); g.lineTo(722, 630); g.lineTo(728, 480); g.lineTo(722, 630); g.lineTo(700, 630); g.lineTo(708, 470); g.lineTo(688, 470); g.closePath(); g.fill();
    g.fillRect(776, 370, 4, 260); g.beginPath(); g.ellipse(776, 368, 6, 4, -0.6, 0, 6.3); g.fill();
    // público sentado: hilera de cabezas y hombros
    for (var x = -20; x < REF_W + 40; x += 64) {
      var dy = (x * 37) % 22, dx = (x * 13) % 18;
      g.beginPath(); g.ellipse(x + dx, 560 + dy, 22, 27, 0, 0, 6.3); g.fill();
      g.beginPath(); g.ellipse(x + dx, 625 + dy, 46, 40, 0, 0, 6.3); g.fill();
    }
  }

  function VistaLuces(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var alb = document.createElement('canvas'), fre = document.createElement('canvas');
    alb.width = fre.width = REF_W; alb.height = fre.height = REF_H;
    pintarAlbedo(alb.getContext('2d')); pintarFrente(fre.getContext('2d'));
    var est = { banco: 'azules', escena: 'agua', intensidad: 1 };
    var escala = 1, W = 0, H = 0, corriendo = false, ultimo = -1e9, t0 = performance.now(), lento = 0, simple = false;
    var MAXW = opts.maxAncho || 736; // la luz es suave: no hace falta más resolución

    function medir() {
      var cw = canvas.clientWidth || 300, ch = canvas.clientHeight || Math.round(cw * REF_H / REF_W);
      var w = Math.min(MAXW, Math.round(cw * Math.min(window.devicePixelRatio || 1, 1.5)));
      var h = Math.round(w * ch / cw);
      if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
      // encuadre: el escenario completo, centrado, cubriendo el recuadro
      escala = Math.max(W / REF_W, H / REF_H);
    }

    // Movimiento de cada escena: devuelve, para cada cabeza, adónde apunta (x, y en el piso/pared) y su brillo
    function pose(t) {
      var e = est.escena, out = [], k = 0;
      for (var i = 0; i < CABEZAS.length; i++) {
        var fase = i * 2.1, x, y, b = 1;
        if (e === 'agua') { x = 735 + Math.sin(t * 0.35 + fase) * 430; y = 470 + Math.cos(t * 0.27 + fase) * 50; }
        else if (e === 'vayvuelve') { x = 735 + Math.sin(t * 1.1 + (i === 0 ? Math.PI : 0)) * 480; y = 480; }
        else if (e === 'respira') { x = [520, 900, 1050][i]; y = 470; b = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3)); }
        else if (e === 'ritmo') { k = Math.floor(t * 2) % 3; x = [420, 735, 1050][(i + k) % 3]; y = 460; b = ((t * 2) % 1) < 0.5 ? 1 : 0.25; }
        else if (e === 'estrobo') { x = [430, 735, 1040][i]; y = 450; b = ((t * 8) % 1) < 0.22 ? 1 : 0; }
        else if (e === 'seguidor') { x = 732 + Math.sin(t * 0.6) * 6; y = 430; b = 1; }
        else { x = [520, 735, 950][i]; y = 470; } // quieto
        out.push({ x: x, y: y, b: b });
      }
      return out;
    }
    function seMueve() { return est.escena !== 'quieto'; }

    function haz(g, h, p, color, ancho, alfa) {
      var dx = p.x - h.x, dy = p.y - h.y, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
      var gr = g.createLinearGradient(h.x, h.y, p.x, p.y);
      gr.addColorStop(0, rgba(color, alfa)); gr.addColorStop(0.55, rgba(color, alfa * 0.45)); gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr; g.beginPath();
      g.moveTo(h.x + nx * 5, h.y + ny * 5); g.lineTo(p.x + nx * ancho, p.y + ny * ancho);
      g.lineTo(p.x - nx * ancho, p.y - ny * ancho); g.lineTo(h.x - nx * 5, h.y - ny * 5); g.closePath(); g.fill();
    }
    function ovalo(g, x, y, rx, ry, color, alfa) {
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, rgba(color, alfa)); gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    }

    function dibujar(now) {
      medir();
      var t = Math.max(0, (now - t0) / 1000), I = est.intensidad, col = BANCOS[est.banco] || BANCOS.azules;
      var wash = col[0], beam = col[1], acento = col[2];
      if (est.banco === 'fiesta') { var ciclo = Math.floor(t / 1.5) % 3; wash = col[ciclo]; beam = col[(ciclo + 1) % 3]; acento = col[(ciclo + 2) % 3]; }
      var P = pose(t);
      var g = ctx;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.setTransform(escala, 0, 0, escala, (W - REF_W * escala) / 2, (H - REF_H * escala) / 2);
      // 1) mapa de luz que reciben las superficies
      g.globalCompositeOperation = 'lighter';
      var washB = (est.escena === 'seguidor' ? 0.25 : 0.85) * I;
      ovalo(g, 790, 230, 640, 300, wash, washB);
      ovalo(g, 210, 330, 220, 330, acento, 0.35 * I); ovalo(g, 1320, 330, 220, 330, acento, 0.35 * I); // columnas
      ovalo(g, 750, 10, 320, 40, '#ff5fb7', 0.9 * I); // línea rosada bajo el techo
      for (var i = 0; i < P.length; i++) ovalo(g, P[i].x, P[i].y, 110, 40, beam, 0.9 * P[i].b * I);
      ovalo(g, 735, 545, 760, 70, wash, 0.28 * I); // rebote en la tarima: recorta al público a contraluz
      // 2) superficies con su color: albedo × luz
      g.globalCompositeOperation = 'multiply';
      g.drawImage(alb, 0, 0);
      // 3) luz propia
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = rgba('#ff5fb7', 0.55 * I); g.fillRect(500, 6, 500, 6); // línea rosada
      var led = g.createLinearGradient(555, 240, 870, 420);
      led.addColorStop(0, rgba(acento, 0.95)); led.addColorStop(1, rgba(wash, 0.95));
      g.fillStyle = led; g.fillRect(555, 240, 315, 180); // pantalla LED (lo más luminoso)
      ovalo(g, 712, 330, 170, 95, '#ffffff', 0.22); // brillo del centro de la pantalla
      // pantallas de las columnas y televisores: encendidas pero tenues, con un poco del color del momento
      var pan = function (x, y, w, h, a) { var gp = g.createLinearGradient(x, y, x, y + h); gp.addColorStop(0, rgba(acento, a)); gp.addColorStop(1, rgba('#9fb3ff', a * 0.5)); g.fillStyle = gp; g.fillRect(x, y, w, h); };
      pan(120, 170, 110, 210, 0.22); pan(1235, 155, 120, 215, 0.22); pan(105, 385, 140, 85, 0.14); pan(1190, 380, 220, 90, 0.14);
      if (!simple) for (i = 0; i < P.length; i++) haz(g, CABEZAS[i], P[i], beam, 150, 0.16 * P[i].b * I); // niebla ancha
      for (i = 0; i < P.length; i++) haz(g, CABEZAS[i], P[i], beam, 45, 0.5 * P[i].b * I); // núcleo
      for (i = 0; i < P.length; i++) ovalo(g, CABEZAS[i].x, CABEZAS[i].y, 26, 26, '#ffffff', 0.9 * Math.max(0.2, P[i].b) * I); // la lámpara
      // 4) lo que tapa la luz, a contraluz
      g.globalCompositeOperation = 'source-over';
      g.drawImage(fre, 0, 0);
    }

    function bucle(now) {
      corriendo = false;
      if (document.hidden) return;
      if (now - ultimo >= (lento > 0 ? 66 : 33)) { // 30 cps (15 si el equipo no da)
        var a = performance.now(); dibujar(now); var d = performance.now() - a;
        if (d > 28) { lento++; if (lento > 60) simple = true; } else if (lento > 0) lento--;
        ultimo = now;
      }
      if (seMueve()) pedir();
    }
    function pedir() { if (!corriendo) { corriendo = true; requestAnimationFrame(bucle); } }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { ultimo = -1e9; pedir(); } });
    window.addEventListener('resize', function () { ultimo = -1e9; pedir(); });

    var api = {
      set: function (o) { for (var k in o) est[k] = o[k]; ultimo = -1e9; pedir(); return api; },
      estado: function () { return { banco: est.banco, escena: est.escena, intensidad: est.intensidad, simple: simple, ancho: W, alto: H }; }
    };
    pedir();
    return api;
  }
  window.VistaLuces = VistaLuces;
  window.VistaLuces.BANCOS = Object.keys(BANCOS);
})();
