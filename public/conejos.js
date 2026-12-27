// Los conejos de KRB en las pantallas de los juegos (Cote, 27 dic: «aprovecha los conejos, tienen que aparecer, po. Ya
// habíamos dicho que los conejos se tenían que integrar a las pantallas de los juegos» · «Es simplemente meter a los conejos
// entre medio de lo que ya hay.» · «Sin tapar.» · «En los espacios que queden hay que meterlos» · «Que aparezcan saludando,
// sonriendo»).
// Se buscan en la pantalla los espacios libres (sin textos, imágenes, QR, videos ni recuadros, como el aviso de KRB Kids) y en
// los más grandes se para un conejo sonriendo que saluda con la mano. Si después algo aparece donde está un conejo, el conejo
// se va al tiro (y se busca otro espacio libre); si no queda espacio, no hay conejos.
// Escrito en JavaScript antiguo (ES5): lo usan el tablero (app.js) y la pantalla liviana de los decodificadores (pv.html).
// Dibujos livianos en img/conejos/saludo-<color>*.png (300 px de alto): el conejo entero (pv.html, quieto) y, para el
// tablero, el cuerpo, el brazo que saluda (gira en el hombro) y los ojos cerrados de un parpadeo feliz.
// Uso: krbConejos.on({ anim: true }) · krbConejos.nueva() al cambiar de pantalla · krbConejos.off().
(function (root) {
  var COLORES = ['rojo', 'morado', 'celeste', 'verde'];
  var ASPECTO = 164 / 300; // ancho / alto de los dibujos
  var MAX = 2; // conejos por pantalla
  var src = document.currentScript && document.currentScript.src;
  var base = (src ? src.replace(/[^/]*$/, '') : '') + 'img/conejos/';
  var marco = null; // pv.html: los conejos van dentro de la pantalla dibujada (#cv), que puede ir girada 90° (?girar=1)
  var capa = null; var anim = true; var timer = null; var obs = null; var pend = null; var quietoHasta = 0; var vivo = false;
  var puestos = []; // { el, x, y, w, h, color }
  var turno = 0;
  var TRANSP = /rgba\(.*,\s*0\)|transparent/;

  function fuera(el) { // el confeti y las capas de fuegos artificiales (casi siempre vacías) pasan volando; la capa de los conejos no cuenta
    for (var p = el; p && p !== document.body; p = p.parentElement) { var c = p.className; if (p === capa || p.id === 'neural-bg' || p.id === 'kids-ad' || (typeof c === 'string' && /(^| )(confetti|gp-fx|cr-fx)( |$)/.test(c))) return true; }
    return false;
  }
  function visible(el) {
    if (el.checkVisibility) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.opacity !== '0' && el.getClientRects().length > 0;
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
        if (!bg && !bd && !letras(el)) continue;
      }
      if (fuera(el) || !visible(el)) continue;
      out.push([r.left - m, r.top - m, r.right + m, r.bottom + m]);
    }
    return out;
  }
  // textos puestos con CSS (::before / ::after con letras, p. ej. «Van » del bingo): cuenta la caja del elemento
  var LETRA = /[A-Za-z0-9\u00C0-\u024F]/;
  function letras(el) {
    for (var k = 0; k < 2; k++) { var c = getComputedStyle(el, k ? '::after' : '::before').content; if (c && c !== 'none' && c !== 'normal' && !/^url\(/.test(c) && LETRA.test(c)) return true; }
    return false;
  }
  function choca(a, list) { for (var i = 0; i < list.length; i++) { var r = list[i]; if (a[0] < r[2] && a[2] > r[0] && a[1] < r[3] && a[3] > r[1]) return true; } return false; }

  // Espacios libres: la pantalla en una grilla (celdas de 1/80 del lado corto) con sumas acumuladas, para probar rápido cada
  // lugar y tamaño. Primero el conejo más grande que cabe; a igual tamaño, parado (sobre el borde de abajo o sobre algo) y lo
  // más abajo posible.
  function buscar(W, H, occ, otros, maxH) {
    var lado = Math.min(W, H); var c = Math.max(5, lado / 80); var gw = Math.ceil(W / c); var gh = Math.ceil(H / c);
    var x; var y; var G = gw + 1;
    // dos grillas: lo que hay en pantalla (donde un conejo se puede parar) y eso más los otros conejos (donde no puede ir)
    function grilla(lists) {
      var g = new Uint8Array(gw * gh); var S = new Int32Array(G * (gh + 1)); var k; var j;
      for (j = 0; j < lists.length; j++) for (k = 0; k < lists[j].length; k++) {
        var r = lists[j][k]; var x0 = Math.max(0, Math.floor(r[0] / c)); var x1 = Math.min(gw, Math.ceil(r[2] / c)); var y0 = Math.max(0, Math.floor(r[1] / c)); var y1 = Math.min(gh, Math.ceil(r[3] / c));
        for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) g[y * gw + x] = 1;
      }
      for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) S[(y + 1) * G + x + 1] = g[y * gw + x] + S[y * G + x + 1] + S[(y + 1) * G + x] - S[y * G + x];
      return S;
    }
    var SC = grilla([occ]); var SA = otros.length ? grilla([occ, otros]) : SC;
    function vacio(S, cx, cy, cw, ch) { return S[(cy + ch) * G + cx + cw] - S[cy * G + cx + cw] - S[(cy + ch) * G + cx] + S[cy * G + cx] === 0; }
    function libre(cx, cy, cw, ch) { return vacio(SA, cx, cy, cw, ch); }
    var borde = Math.ceil((lado * 0.015) / c);
    var hMax = Math.min(maxH || lado * 0.3, lado * 0.3); var hMin = lado * 0.13;
    // primero parados (aunque sean más chicos); si en ninguna parte se puede, flotando en el espacio libre
    for (var pasada = 0; pasada < 2; pasada++) for (var h = hMax; h >= hMin; h -= lado * 0.015) {
      var ch = Math.ceil(h / c); var cw = Math.ceil((h * ASPECTO) / c); var best = null;
      for (y = gh - borde - ch; y >= borde; y--) {
        for (x = borde; x <= gw - borde - cw; x++) {
          if (!libre(x, y, cw, ch)) continue;
          var abajo = Math.min(2, gh - borde - y - ch);
          var apoyo = abajo <= 0 || !vacio(SC, x, y + ch, cw, abajo); // (nunca parado encima de otro conejo)
          var sc = (apoyo ? 1e6 : 0) + y * 100 + Math.abs(x + cw / 2 - gw / 2); // a igual altura, más hacia los costados
          if (!best || sc > best.sc) best = { sc: sc, x: x * c + (cw * c - h * ASPECTO) / 2, y: (y + ch) * c - h, h: h, w: h * ASPECTO };
        }
        if (best && best.sc >= 1e6) break; // la fila más baja con apoyo ya está
      }
      if (best && (pasada || best.sc >= 1e6)) return best;
    }
    return null;
  }

  function dibujo(color) {
    var d = document.createElement('div'); d.className = 'kcj';
    if (!anim) { d.innerHTML = '<img alt="" src="' + base + 'saludo-' + color + '.png">'; return d; }
    d.innerHTML = '<img alt="" src="' + base + 'saludo-' + color + '-cuerpo.png"><img alt="" class="kcj-mano" src="' + base + 'saludo-' + color + '-mano.png"><img alt="" class="kcj-ojos" src="' + base + 'saludo-ojos.png">';
    var imgs = d.getElementsByTagName('img');
    imgs[1].style.animationDelay = (-Math.random() * 7).toFixed(2) + 's'; imgs[2].style.animationDelay = (-Math.random() * 5).toFixed(2) + 's';
    return d;
  }
  function quitar(p) { var el = p.el; el.className += ' kcj-sale'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400); }

  function revisar() {
    pend = null;
    if (!vivo || !capa) return;
    var wh = medidas(); var W = wh[0]; var H = wh[1]; if (!W || !H) return;
    var occ = ocupado(W, H); var i;
    var quedan = []; // el que quedó tapado (o fuera de la pantalla) se va al tiro
    for (i = 0; i < puestos.length; i++) { var p = puestos[i]; if (choca([p.x, p.y, p.x + p.w, p.y + p.h], occ) || p.x + p.w > W || p.y + p.h > H) quitar(p); else quedan.push(p); }
    puestos = quedan;
    if (puestos.length >= MAX || Date.now() < quietoHasta) return; // la pantalla se está armando: se espera
    var sep = Math.min(W, H) * 0.04; var otros = [];
    for (i = 0; i < puestos.length; i++) otros.push([puestos[i].x - sep, puestos[i].y - sep, puestos[i].x + puestos[i].w + sep, puestos[i].y + puestos[i].h + sep]);
    while (puestos.length < MAX) {
      var b = buscar(W, H, occ, otros, puestos.length ? puestos[0].h : 0);
      if (!b) break;
      var usados = {}; for (i = 0; i < puestos.length; i++) usados[puestos[i].color] = 1;
      var color = COLORES[turno % COLORES.length];
      for (i = 0; i < COLORES.length && usados[color]; i++) { turno++; color = COLORES[turno % COLORES.length]; }
      turno++;
      var el = dibujo(color);
      el.style.left = Math.round(b.x) + 'px'; el.style.top = Math.round(b.y) + 'px'; el.style.width = Math.round(b.w) + 'px'; el.style.height = Math.round(b.h) + 'px';
      capa.appendChild(el);
      puestos.push({ el: el, x: b.x, y: b.y, w: b.w, h: b.h, color: color });
      otros.push([b.x - sep, b.y - sep, b.x + b.w + sep, b.y + b.h + sep]);
    }
  }
  function pronto(ms) { if (!pend) pend = setTimeout(revisar, ms); }
  // cada cambio en la pantalla: se revisa enseguida si algo quedó tapado, y los conejos nuevos esperan a que se calme
  // (en pantallas que cambian todo el rato, como un reloj o un sorteo girando, la espera no se alarga: a lo más 0,9 s)
  function cambio() { var t = Date.now(); if (t >= quietoHasta + 1500) quietoHasta = t + 900; pronto(120); }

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
    pronto(120);
  }
  function off() {
    if (!vivo) return;
    vivo = false;
    clearInterval(timer); timer = null; if (obs) obs.disconnect(); obs = null; if (pend) clearTimeout(pend); pend = null;
    window.removeEventListener('resize', cambio);
    if (capa && capa.parentNode) capa.parentNode.removeChild(capa);
    capa = null; puestos = [];
  }
  // otra pantalla (otro juego): los conejos se van y se buscan los espacios de la pantalla nueva
  function nueva() { if (!vivo) return; for (var i = 0; i < puestos.length; i++) quitar(puestos[i]); puestos = []; quietoHasta = Date.now() + 1200; pronto(120); }
  root.krbConejos = { on: on, off: off, nueva: nueva };
})(window);
