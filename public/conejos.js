// Los conejos de KRB en las pantallas de los juegos (Cote, 27 dic: «aprovecha los conejos, tienen que aparecer, po. Ya
// habíamos dicho que los conejos se tenían que integrar a las pantallas de los juegos» · «Es simplemente meter a los conejos
// entre medio de lo que ya hay.» · «Sin tapar.» · «En los espacios que queden hay que meterlos» · «Que aparezcan saludando,
// sonriendo»).
// Se buscan en la pantalla los espacios libres (sin textos, imágenes, QR, videos ni recuadros, como el aviso de KRB Kids) y en
// ahí van dos conejos sonriendo que saludan con la mano, en espejo, uno a cada lado (o uno solo, al centro del espacio libre).
// Si después algo aparece donde está un conejo, se van al tiro y se busca otro lugar; si no queda espacio, no hay conejos.
// Los «-espejo» son el mismo dibujo dado vuelta (con «KRB» al derecho), para que el de la derecha salude hacia adentro.
// Escrito en JavaScript antiguo (ES5): lo usan el tablero (app.js) y la pantalla liviana de los decodificadores (pv.html).
// Dibujos livianos en img/conejos/saludo-<color>*.png (300 px de alto): el conejo entero (pv.html, quieto) y, para el
// tablero, el cuerpo, el brazo que saluda (gira en el hombro) y los ojos cerrados de un parpadeo feliz.
// Uso: krbConejos.on({ anim: true }) · krbConejos.nueva() al cambiar de pantalla · krbConejos.off().
(function (root) {
  // los 5 colores, por turno y partiendo de uno al azar (Cote, 28 dic: «No siempre usar el rojo, usar tanto el rojo como el
  // azul, como el verde, el amarillo. El morado.»)
  var COLORES = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];
  var ASPECTO0 = 164 / 300; // ancho / alto de los dibujos
  // Sala mexicana (clase «mx» en <html>; Cote, 31 dic: «ya no tienen que salir los monos de KRB Stage. Eso es para las salas
  // normales.» · «Todos esos monitos que dejamos afuera, déjalos como monitos para rellenar»): en vez de los conejos, los
  // dibujos que quedaron fuera de las 54 cartas, sueltos (sin número, sin nombre, sin marco, fondo transparente), en
  // img/loteria/relleno/ (300×300, apoyados abajo). Misma regla: dos iguales en espejo o uno solo al centro, sin tapar nada,
  // y van variando. En las salas normales, nada cambia.
  var OBJETOS = ['chile', 'cactus', 'gallo', 'diablito', 'paleta', 'rosa', 'trompetista', 'beso', 'guitarra', 'tabasco', 'tajin', 'cempasuchil'];
  var turnoMx = Math.floor(Math.random() * OBJETOS.length);
  function esMx() { return /(^| )mx( |$)/.test(document.documentElement.className); }
  var modoMx = false; // con qué se pusieron los que están en pantalla
  var MAX = 2; // conejos por pantalla: dos en espejo, o uno solo
  var src = document.currentScript && document.currentScript.src;
  var base = (src ? src.replace(/[^/]*$/, '') : '') + 'img/conejos/';
  var marco = null; // pv.html: los conejos van dentro de la pantalla dibujada (#cv), que puede ir girada 90° (?girar=1)
  var capa = null; var anim = true; var timer = null; var obs = null; var pend = null; var quietoHasta = 0; var vivo = false;
  var puestos = []; // { el, x, y, w, h, color }
  var turno = Math.floor(Math.random() * 5);
  var CAMBIO_MS = 15000; // cuando hay uno solo, cada 15 s cambia de color (Cote: «que sean de los conejos de distintos colores»)
  var TRANSP = /rgba\(.*,\s*0\)|transparent/;

  function fuera(el) { // el confeti y las capas de fuegos artificiales (casi siempre vacías) pasan volando; la capa de los conejos no cuenta
    for (var p = el; p && p !== document.body; p = p.parentElement) { var c = p.className; if (p === capa || p.id === 'neural-bg' || p.id === 'kids-ad' || (typeof c === 'string' && /(^| )(confetti|gp-fx|cr-fx)( |$)/.test(c))) return true; }
    return false;
  }
  function visible(el) {
    if (el.checkVisibility) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || (el.checkVisibility({ visibilityProperty: true }) && entrando(el));
    var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && (cs.opacity !== '0' || entrando(el)) && el.getClientRects().length > 0;
  }
  // Transparente porque recién está entrando con una animación (p. ej. la tarjeta del ganador, que parte transparente y chica):
  // cuenta como visible desde el primer cuadro (revisión 3, 3 ene: los monitos tapaban un instante las puntas del nombre)
  function animada(cs) { return cs.animationName !== 'none' && !/infinite/.test(cs.animationIterationCount); }
  function entrando(el) {
    for (var p = el; p && p !== document.body; p = p.parentElement) {
      var cs = getComputedStyle(p); if (parseFloat(cs.opacity) !== 0) continue;
      if (!animada(cs)) return false;
      if (!p.getAnimations) return true;
      var an = p.getAnimations(); for (var k = 0; k < an.length; k++) if (an[k].playState === 'running') return true;
      return false;
    }
    return false;
  }
  // Lo que hay en pantalla: textos, imágenes, QR, videos, dibujos y recuadros (los fondos de toda la pantalla no cuentan).
  // Con un margen alrededor de cada cosa, para que el conejo no quede pegado.
  // Medidas en la pantalla del navegador → medidas dentro del marco (sin girar, o girado 90° a la derecha desde su esquina)
  function loc(r) {
    if (!marco) return r;
    var mr = marco.getBoundingClientRect();
    if (/(^| )rot( |$)/.test(marco.className)) { var h = marco.offsetHeight; return { left: r.top - mr.top, right: r.bottom - mr.top, top: h - (r.right - mr.left), bottom: h - (r.left - mr.left), width: r.height, height: r.width }; }
    return { left: r.left - mr.left, right: r.right - mr.left, top: r.top - mr.top, bottom: r.bottom - mr.top, width: r.width, height: r.height };
  }
  function medidas() { return marco ? [marco.offsetWidth, marco.offsetHeight] : [window.innerWidth, window.innerHeight]; }
  function ocupado(W, H) {
    var out = []; var m = Math.min(W, H) * 0.012; var i;
    function add(r0) { var r = loc(r0); if (r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H) out.push([r.left - m, r.top - m, r.right + m, r.bottom + m]); }
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    var rg = document.createRange();
    for (var n = walk.nextNode(); n; n = walk.nextNode()) {
      var pe = n.parentElement;
      if (!pe || !/\S/.test(n.nodeValue) || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(pe.tagName) || fuera(pe) || !visible(pe)) continue;
      rg.selectNodeContents(n); var rs = rg.getClientRects(); for (i = 0; i < rs.length; i++) add(rs[i]);
    }
    var all = document.body.getElementsByTagName('*');
    for (i = 0; i < all.length; i++) {
      var el = all[i]; var tag = el.tagName.toUpperCase();
      if (/^(SCRIPT|STYLE|LINK|META|BR|NOSCRIPT|TEMPLATE)$/.test(tag)) continue;
      if (el.parentElement && el.parentElement.closest && el.parentElement.closest('svg')) continue;
      var media = /^(IMG|SVG|CANVAS|VIDEO|IFRAME|INPUT|BUTTON|SELECT|TEXTAREA)$/.test(tag);
      var r = loc(el.getBoundingClientRect());
      if (!r.width || !r.height || r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) continue;
      if (!media) {
        if (r.width * r.height > W * H * 0.85) continue;
        var cs = getComputedStyle(el);
        var bg = cs.backgroundImage !== 'none' || !TRANSP.test(cs.backgroundColor);
        var bd = (parseFloat(cs.borderTopWidth) > 0 && !TRANSP.test(cs.borderTopColor)) || (parseFloat(cs.borderLeftWidth) > 0 && !TRANSP.test(cs.borderLeftColor)) || (parseFloat(cs.borderBottomWidth) > 0 && !TRANSP.test(cs.borderBottomColor));
        if (!bg && !bd && !letras(el) && !caja(el)) continue;
      }
      if (fuera(el) || !visible(el)) continue;
      // si está creciendo con una animación de escala, cuenta con su tamaño entero desde ya
      if (!marco && el.offsetWidth > r.width + 1 && animada(getComputedStyle(el))) { var ox = (r.left + r.right) / 2; var oy = (r.top + r.bottom) / 2; var ow = el.offsetWidth / 2; var oh = el.offsetHeight / 2; r = { left: Math.min(r.left, ox - ow), right: Math.max(r.right, ox + ow), top: Math.min(r.top, oy - oh), bottom: Math.max(r.bottom, oy + oh) }; }
      out.push([r.left - m, r.top - m, r.right + m, r.bottom + m]);
    }
    // lo que está entrando con una animación (p. ej. la tarjeta del ganador, que aparece transparente y chica y crece) cuenta
    // desde el primer cuadro con su tamaño entero, aunque todavía sea transparente (revisión 3, 3 ene)
    var t = Date.now(); var sigueC = [];
    for (i = 0; i < creciendo.length; i++) {
      var g = creciendo[i]; if (g.hasta < t || !g.el.parentNode || !document.body.contains(g.el)) continue;
      sigueC.push(g);
      var b = loc(g.el.getBoundingClientRect()); var cx = (b.left + b.right) / 2; var cy = (b.top + b.bottom) / 2;
      var hw = Math.max(b.width, g.el.offsetWidth || 0) / 2; var hh = Math.max(b.height, g.el.offsetHeight || 0) / 2;
      if (hw && hh) out.push([cx - hw - m, cy - hh - m, cx + hw + m, cy + hh + m]);
    }
    creciendo = sigueC;
    return out;
  }
  // textos puestos con CSS (::before / ::after con letras, p. ej. «Van » del bingo): cuenta la caja del elemento
  var LETRA = /[A-Za-z0-9\u00C0-\u024F]/;
  function letras(el) {
    for (var k = 0; k < 2; k++) { var c = getComputedStyle(el, k ? '::after' : '::before').content; if (c && c !== 'none' && c !== 'normal' && !/^url\(/.test(c) && LETRA.test(c)) return true; }
    return false;
  }
  // recuadros dibujados con ::before / ::after (p. ej. la tarjeta del sorteo de concursantes, que pinta su fondo así): cuenta
  // la caja del elemento, para que los monitos no monten sobre el recuadro (Cote, 1 ene: la revisión de la sala mexicana)
  function caja(el) {
    for (var k = 0; k < 2; k++) { var ps = getComputedStyle(el, k ? '::after' : '::before'); if (ps.content && ps.content !== 'none' && ps.content !== 'normal' && (ps.backgroundImage !== 'none' || !TRANSP.test(ps.backgroundColor)) && parseFloat(ps.height) > 20) return true; }
    return false;
  }
  function choca(a, list) { for (var i = 0; i < list.length; i++) { var r = list[i]; if (a[0] < r[2] && a[2] > r[0] && a[1] < r[3] && a[3] > r[1]) return true; } return false; }

  // Dónde van (Cote, 28 dic: «Se tienen que ver como simétricos» · «que aparezca uno en cada lado… en la mitad, centrado» ·
  // «siempre como ordenados» · «Del mismo porte ambos, o de repente que aparezca uno solo, de distintos colores»):
  // dos conejos del mismo tamaño, uno a cada lado de la pantalla, como en un espejo (a la misma distancia de cada borde y a
  // la misma altura), cada uno al centro de su espacio libre y saludando hacia adentro; si los dos no caben sin tapar nada,
  // uno solo, al centro del espacio libre más grande. La pantalla va en una grilla (celdas de 1/80 del lado corto) con
  // sumas acumuladas, para probar rápido cada lugar y tamaño.
  function buscar(W, H, occ) {
    var lado = Math.min(W, H); var c = Math.max(5, lado / 80); var gw = Math.ceil(W / c); var gh = Math.ceil(H / c);
    var x; var y; var G = gw + 1; var k;
    var g = new Uint8Array(gw * gh); var S = new Int32Array(G * (gh + 1));
    for (k = 0; k < occ.length; k++) {
      var r = occ[k]; var x0 = Math.max(0, Math.floor(r[0] / c)); var x1 = Math.min(gw, Math.ceil(r[2] / c)); var y0 = Math.max(0, Math.floor(r[1] / c)); var y1 = Math.min(gh, Math.ceil(r[3] / c));
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) g[y * gw + x] = 1;
    }
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) S[(y + 1) * G + x + 1] = g[y * gw + x] + S[y * G + x + 1] + S[(y + 1) * G + x] - S[y * G + x];
    function libre(cx, cy, cw, ch) {
      if (cx < 0 || cy < 0 || cx + cw > gw || cy + ch > gh) return false;
      return S[(cy + ch) * G + cx + cw] - S[cy * G + cx + cw] - S[(cy + ch) * G + cx] + S[cy * G + cx] === 0;
    }
    var borde = Math.ceil((lado * 0.015) / c); var K = 60;
    // cuánto espacio libre queda a cada lado del conejo (hasta algo o hasta el borde): el más centrado es el que tiene los
    // dos lados más parejos
    function holgura(cx, cy, cw, ch) {
      var l = 0; var rr = 0; var t = 0; var bb = 0;
      while (l < K && cx - l - 1 >= borde && libre(cx - l - 1, cy, 1, ch)) l++;
      while (rr < K && cx + cw + rr < gw - borde && libre(cx + cw + rr, cy, 1, ch)) rr++;
      while (t < K && cy - t - 1 >= borde && libre(cx, cy - t - 1, cw, 1)) t++;
      while (bb < K && cy + ch + bb < gh - borde && libre(cx, cy + ch + bb, cw, 1)) bb++;
      return [Math.min(l, rr), Math.min(t, bb), Math.abs(l - rr) + Math.abs(t - bb)];
    }
    var ASPECTO = modoMx ? 1 : ASPECTO0; // los monitos de relleno son cuadrados
    var hMax = lado * 0.28; var hMin = lado * 0.13; var h; var cw; var ch; var d; var best; var sc; var xr; var hl; var hr;
    // 1) los dos, en espejo
    for (h = hMax; h >= hMin; h -= lado * 0.015) {
      ch = Math.ceil(h / c); cw = Math.ceil((h * ASPECTO) / c) + 1; best = null;
      for (d = borde; d * c + h * ASPECTO / 2 <= W * 0.35; d++) { // cada uno en su lado (no los dos juntos al medio)
        xr = Math.floor((W - d * c - h * ASPECTO) / c);
        for (y = borde; y <= gh - borde - ch; y++) {
          if (!libre(d, y, cw, ch) || !libre(xr, y, cw, ch)) continue;
          hl = holgura(d, y, cw, ch); hr = holgura(xr, y, cw, ch);
          sc = Math.min(hl[0], hr[0]) * 2 + Math.min(hl[1], hr[1]) * 2 - hl[2] - hr[2] - Math.abs((y + ch / 2) - gh / 2) * 5; // a media altura de la pantalla (Cote: «al centro, mirándolo verticalmente»)
          if (!best || sc > best.sc) best = { sc: sc, d: d, y: y };
        }
      }
      if (best) {
        var w = h * ASPECTO; var yy = best.y * c + (ch * c - h) / 2;
        return [{ x: best.d * c, y: yy, w: w, h: h, espejo: false }, { x: W - best.d * c - w, y: yy, w: w, h: h, espejo: true }];
      }
    }
    // 2) uno solo, al centro del espacio libre más grande
    for (h = hMax; h >= hMin; h -= lado * 0.015) {
      ch = Math.ceil(h / c); cw = Math.ceil((h * ASPECTO) / c) + 1; best = null;
      for (y = borde; y <= gh - borde - ch; y++) {
        for (x = borde; x <= gw - borde - cw; x++) {
          if (!libre(x, y, cw, ch)) continue;
          hl = holgura(x, y, cw, ch);
          sc = (hl[0] + hl[1]) * 2 - hl[2];
          if (!best || sc > best.sc) best = { sc: sc, x: x, y: y };
        }
      }
      if (best) return [{ x: best.x * c + (cw * c - h * ASPECTO) / 2, y: best.y * c + (ch * c - h) / 2, w: h * ASPECTO, h: h, espejo: best.x + cw / 2 > gw / 2 }];
    }
    return [];
  }

  function dibujo(color, espejo) {
    var d = document.createElement('div'); d.className = 'kcj' + (espejo ? ' kcj-espejo' : '');
    if (modoMx) { d.className += ' kcj-mx'; d.innerHTML = '<img alt="" src="' + base.replace(/conejos\/$/, 'loteria/relleno/') + color + '.webp">'; return d; } // el monito de relleno (el de la derecha, dado vuelta)
    var n = base + 'saludo-' + color + (espejo ? '-espejo' : '');
    if (!anim) { d.innerHTML = '<img alt="" src="' + n + '.png">'; return d; }
    d.innerHTML = '<img alt="" src="' + n + '-cuerpo.png"><img alt="" class="kcj-mano" src="' + n + '-mano.png"><img alt="" class="kcj-ojos" src="' + base + 'saludo-ojos' + (espejo ? '-espejo' : '') + '.png">';
    var imgs = d.getElementsByTagName('img');
    imgs[1].style.animationDelay = (-Math.random() * 7).toFixed(2) + 's'; imgs[2].style.animationDelay = (-Math.random() * 5).toFixed(2) + 's';
    return d;
  }
  function sigue() { if (modoMx) { turnoMx++; return OBJETOS[turnoMx % OBJETOS.length]; } var c = COLORES[turno % COLORES.length]; turno++; return c; }
  function quitar(p, ya) { var el = p.el; if (ya) { if (el.parentNode) el.parentNode.removeChild(el); return; } el.className += ' kcj-sale'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400); }
  function quitarTodos(ya) { for (var i = 0; i < puestos.length; i++) quitar(puestos[i], ya); puestos = []; }
  // ¿Quedó algo encima de un monito? Entonces se van al tiro, sin desvanecerse (antes se iban en 0,4 s y, mientras, tapaban)
  function tapados(W, H, occ) { for (var i = 0; i < puestos.length; i++) { var p = puestos[i]; if (choca([p.x, p.y, p.x + p.w, p.y + p.h], occ) || p.x + p.w > W || p.y + p.h > H) return true; } return false; }
  // Con monitos en pantalla, cada cambio se revisa antes de que se dibuje (requestAnimationFrame), no 120 ms después
  // (revisión 3, 3 ene: al salir el ganador de La Corona, los monitos del tercer lugar tapaban un instante las puntas del nombre)
  var cuadro = null;
  function yaMismo() {
    cuadro = null;
    if (!vivo || !capa || !puestos.length) return;
    var wh = medidas(); if (!wh[0] || !wh[1]) return;
    if (tapados(wh[0], wh[1], ocupado(wh[0], wh[1]))) quitarTodos(true);
    if (creciendo.length && puestos.length) antesDeDibujar(); // mientras algo crece, se mira cuadro a cuadro
  }
  function antesDeDibujar() { if (cuadro || !puestos.length) return; var raf = window.requestAnimationFrame; cuadro = raf ? raf(yaMismo) : setTimeout(yaMismo, 16); }
  // una animación que empieza fuera de la capa de los monitos (sin las que se repiten sin fin, como el confeti): se anota
  // mientras dura, para medirla con su tamaño entero
  var creciendo = [];
  function empieza(e) {
    var el = e.target; if (!el || el.nodeType !== 1 || !capa || fuera(el)) return;
    var cs = getComputedStyle(el); if (/infinite/.test(cs.animationIterationCount)) return;
    var dur = 0; var ds = String(cs.animationDuration).split(','); var dl = String(cs.animationDelay).split(',');
    for (var k = 0; k < ds.length; k++) dur = Math.max(dur, (parseFloat(ds[k]) || 0) + (parseFloat(dl[k] || dl[0]) || 0));
    creciendo.push({ el: el, hasta: Date.now() + Math.min(2000, dur * 1000) + 100 });
    antesDeDibujar();
  }

  var probado = 0; // con uno solo puesto, cada tanto se prueba si ya caben los dos
  function revisar() {
    pend = null;
    if (!vivo || !capa) return;
    var wh = medidas(); var W = wh[0]; var H = wh[1]; if (!W || !H) return;
    var occ = ocupado(W, H); var i;
    if (esMx() !== modoMx) { quitarTodos(); modoMx = esMx(); probado = 0; } // cambió la sala (mexicana o normal): otros dibujos
    // si algo quedó encima de un conejo (o fuera de la pantalla), se van los dos al tiro: van siempre ordenados
    if (tapados(W, H, occ)) quitarTodos(true);
    if (puestos.length === 1 && Date.now() - puestos[0].desde > CAMBIO_MS) { // uno solo: otro color, en el mismo lugar
      var p1 = puestos[0]; var c1 = sigue();
      var e1 = dibujo(c1, p1.espejo); e1.style.cssText = p1.el.style.cssText; capa.appendChild(e1); quitar(p1);
      puestos = [{ el: e1, x: p1.x, y: p1.y, w: p1.w, h: p1.h, color: c1, espejo: p1.espejo, desde: Date.now() }];
    }
    if (puestos.length >= MAX || Date.now() < quietoHasta) return; // la pantalla se está armando: se espera
    if (puestos.length && Date.now() - probado < 6000) return;
    probado = Date.now();
    var lugares = buscar(W, H, occ);
    if (!lugares.length || (puestos.length && lugares.length <= puestos.length)) return;
    quitarTodos();
    var obj = modoMx ? sigue() : ''; // sala mexicana: los dos, el mismo personaje (en espejo)
    for (i = 0; i < lugares.length; i++) {
      var color = modoMx ? obj : COLORES[turno % COLORES.length]; if (!modoMx) turno++; // de distintos colores
      var b = lugares[i]; var el = dibujo(color, b.espejo);
      el.style.left = Math.round(b.x) + 'px'; el.style.top = Math.round(b.y) + 'px'; el.style.width = Math.round(b.w) + 'px'; el.style.height = Math.round(b.h) + 'px';
      capa.appendChild(el);
      puestos.push({ el: el, x: b.x, y: b.y, w: b.w, h: b.h, color: color, espejo: b.espejo, desde: Date.now() });
    }
  }
  function pronto(ms) { if (!pend) pend = setTimeout(revisar, ms); }
  // cada cambio en la pantalla: se revisa enseguida si algo quedó tapado, y los conejos nuevos esperan a que se calme
  // (en pantallas que cambian todo el rato, como un reloj o un sorteo girando, la espera no se alarga: a lo más 0,9 s)
  function cambio() { var t = Date.now(); if (t >= quietoHasta + 1500) quietoHasta = t + 900; antesDeDibujar(); pronto(120); }

  function on(o) {
    anim = !(o && o.anim === false);
    if (vivo) return;
    marco = (o && o.marco) || null; quietoHasta = Date.now() + 1200;
    vivo = true;
    capa = document.createElement('div'); capa.className = 'kcj-capa' + (anim ? ' kcj-anim' : '') + (marco ? ' kcj-marco' : ''); capa.setAttribute('aria-hidden', 'true');
    (marco || document.body).appendChild(capa);
    if (window.MutationObserver) {
      obs = new MutationObserver(function (list) { for (var i = 0; i < list.length; i++) { var t = list[i].target; if (!(capa && (t === capa || capa.contains(t)))) { cambio(); return; } } });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    timer = setInterval(function () { pronto(0); }, 1500);
    window.addEventListener('resize', cambio);
    document.addEventListener('animationstart', empieza, true); document.addEventListener('animationend', antesDeDibujar, true); // algo que entra o crece
    pronto(120);
  }
  function off() {
    if (!vivo) return;
    vivo = false;
    clearInterval(timer); timer = null; if (obs) obs.disconnect(); obs = null; if (pend) clearTimeout(pend); pend = null;
    window.removeEventListener('resize', cambio);
    document.removeEventListener('animationstart', empieza, true); document.removeEventListener('animationend', antesDeDibujar, true); creciendo = [];
    if (cuadro) { if (window.cancelAnimationFrame) cancelAnimationFrame(cuadro); else clearTimeout(cuadro); } cuadro = null;
    if (capa && capa.parentNode) capa.parentNode.removeChild(capa);
    capa = null; puestos = [];
  }
  // otra pantalla (otro juego): los conejos se van y se buscan los espacios de la pantalla nueva
  function nueva() { if (!vivo) return; quitarTodos(true); probado = 0; quietoHasta = Date.now() + 1200; pronto(120); }
  root.krbConejos = { on: on, off: off, nueva: nueva };
})(window);
