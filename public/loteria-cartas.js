// Bingo con temática mexicana (Cote, 31 dic: «un bingo normal, pero que… sus números sean como una carta»): el bingo de
// siempre (75 números, figuras, ganador) en que cada número es una carta de lotería. Sábados en Frida Kahlo (Canta y Gana).
// Un solo archivo con los datos, para cambiar nombres fácil. Lo usan el servidor (server.js) y las pantallas (app.js,
// pv.html, cc.html). ES5: corre también en el Chrome antiguo de los decodificadores y en el iPad viejo.
// Láminas: public/img/loteria/NN.webp (01 a 54). Mientras no exista la lámina de una carta, va el marco con número y nombre.
(function (root) {
  var L = {
    // Nombre del bingo en pantalla con la temática puesta (Cote, 31 dic: «Lotería Enchilada»)
    NOMBRE: 'Lotería Enchilada',
    // Qué va en cada casilla del cartón del público: 'ambos' (número y carta), 'numero' (solo el número) o 'carta' (solo la carta)
    CARTON: 'ambos',
    // LA LISTA DE CARTAS (una sola): número = lugar en la lista (1, 2, 3…). De aquí salen la tómbola de la sala mexicana (1 al
    // total), el cartón 4x4 y su reparto T A C O, el tablero, el GC, las pantallas y las pruebas: para cambiar las cartas
    // (sacar, agregar, reordenar) se cambia solo esta lista. Lista de Cote del 31 dic: 54 cartas (2 El Pozole, 46 La Mariposa
    // Monarca, 47 El Trompo del Pastor, 29 Los Cuates, 33 El
    // Escuincle, 36 La Pirámide Maya, 40 El Molcajete, 45 El Popocatépetl, 48 El Elote y 54 El Jarabe Tapatío en vez de El
    // Cactus, El Gallo, El Diablito, La Paleta, La Rosa, El Trompetista y La Chilindrina).
    CARTAS: [
      'El Tequila', 'El Pozole', 'El Mariachi', 'El Mezcalito', 'La Margarita', 'El Taco', 'El Guacamole', 'El Nacho', 'La Michelada', 'El Tamal',
      'La Piñata', 'Limón y Sal', 'El Chipotle', 'El Habanero', 'La Tortilla', 'El Burrito', 'La Quesadilla', 'El Jalapeño', 'La Enchilada', 'El Mole',
      'La Cantina', 'La Frida', 'El Diego', 'La Catrina', 'La Calavera', 'El Charro', 'El Luchador', 'La Máscara', 'Los Cuates', 'El Agave',
      'El Tequilazo', 'El Brindis', 'El Escuincle', 'La Torta de Jamón', 'La Chancla', 'La Pirámide Maya', 'El Nopal', 'El Chilaquil', 'El Chicharrón', 'El Molcajete',
      'El Churro', 'La Horchata', 'El Cántaro', 'El Mariachi Loco', 'El Popocatépetl', 'La Mariposa Monarca', 'El Trompo del Pastor', 'El Elote', 'El Ajolote', 'El Cuajinais',
      'El Gusano', 'La Llorona', 'El Chapulín', 'El Jarabe Tapatío'
    ],
    // Las láminas finales: public/img/loteria/NN.webp (NN = número en la lista; 450x615). Cada una ya trae el dibujo, su
    // número con la letra (T, A, C, O) y el nombre: se muestran tal cual, sin nada encima. Para cambiar una lámina basta con reemplazar el
    // archivo.
    LAMINA: true,
    // Solo para las pruebas: otra lista de números en uso. null = todas las de CARTAS (lo normal)
    ACTIVAS: null,
    // Con 16 cartas se gana siempre con el cartón lleno (Cote, 31 dic: «Como ahora son 16 cartas nomás, siempre es a cartón
    // lleno.»): la única figura de la sala mexicana. Las otras figuras de 4x4 quedan abajo, sin usarse.
    FIGURA: 'lleno',
    // Las cuatro columnas del cartón 4x4 (Cote, 31 dic: arriba dice TACO; las láminas traen esa letra con su número)
    COLUMNAS: 'TACO',
    // Dibujos que ya existen (números). Lo manda el servidor en el estado del bingo (loteriaImgs); vacío = todas con el marco vacío
    imgs: [],
    nombre: function (n) { return L.CARTAS[n - 1] || ''; },
    // La lista de cartas en uso, ordenada y sin repetidas (lista: otra lista para probar; sin ella, ACTIVAS)
    activas: function (lista) {
      var l = lista || L.ACTIVAS; var out = []; if (!l) { for (var t = 1; t <= L.CARTAS.length; t++) out.push(t); return out; } var seen = {};
      for (var i = 0; i < l.length; i++) { var n = Number(l[i]); if (n >= 1 && n <= L.CARTAS.length && n === Math.floor(n) && !seen[n]) { seen[n] = 1; out.push(n); } }
      return out.sort(function (a, b) { return a - b; });
    },
    // Reparto de las cartas en las cuatro columnas T, A, C, O: tramos seguidos de la lista en uso; las primeras columnas
    // llevan una carta más cuando no da parejo (con las 54: T 1-14, A 15-28, C 29-41, O 42-54, como dicen las láminas)
    reparto: function (lista) {
      var l = L.activas(lista); var n = l.length; var cols = []; var base = Math.floor(n / 4); var resto = n % 4; var desde = 0;
      for (var c = 0; c < 4; c++) { var k = base + (c < resto ? 1 : 0); cols.push(l.slice(desde, desde + k)); desde += k; }
      return cols;
    },
    // Columna (0 a 3) de una carta; -1 si no está en uso
    columna: function (n, lista) { var cols = L.reparto(lista); for (var c = 0; c < 4; c++) for (var i = 0; i < cols[c].length; i++) if (cols[c][i] === n) return c; return -1; },
    // «T9»: la letra de su columna y el número (Cote: «T9 · La Michelada»)
    etiqueta: function (n, lista) { var c = L.columna(n, lista); return (c >= 0 ? L.COLUMNAS.charAt(c) : '') + n; },
    // Figuras del cartón de 4x4 (casilla de la fila r y la columna c = bit r*4+c). Mismos nombres que las del bingo de siempre
    // (patterns.js), adaptadas: línea de 4, dos líneas, cuatro esquinas, sello, cuadro central, marco, equis y cartón lleno.
    FIGURAS: null,
    figuras: function () {
      if (L.FIGURAS) return L.FIGURAS;
      var m = function (rows) { var x = 0; for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) if (rows[r].charAt(c) === 'X') x |= 1 << (r * 4 + c); return x; };
      var rows = []; var cols = []; var r; var i; var j;
      for (r = 0; r < 4; r++) { rows.push(15 << (r * 4)); cols.push(4369 << r); }
      var diags = [m(['X...', '.X..', '..X.', '...X']), m(['...X', '..X.', '.X..', 'X...'])];
      var lines = rows.concat(cols, diags); var pairs = [];
      for (i = 0; i < lines.length; i++) for (j = i + 1; j < lines.length; j++) pairs.push(lines[i] | lines[j]);
      var one = function (id, name, r4) { return { id: id, name: name, variants: [m(r4)] }; };
      L.FIGURAS = [
        { id: 'linea', name: 'Línea (cualquiera)', variants: lines },
        { id: 'horizontal', name: 'Línea horizontal', variants: rows },
        { id: 'vertical', name: 'Línea vertical', variants: cols },
        { id: 'diagonal', name: 'Diagonal', variants: diags },
        { id: 'dos-lineas', name: 'Dos líneas', variants: pairs },
        one('esquinas', 'Cuatro esquinas', ['X..X', '....', '....', 'X..X']),
        { id: 'sello', name: 'Sello (2×2 en una esquina)', variants: [m(['XX..', 'XX..', '....', '....']), m(['..XX', '..XX', '....', '....']), m(['....', '....', 'XX..', 'XX..']), m(['....', '....', '..XX', '..XX'])] },
        one('cuadro', 'Cuadro central', ['....', '.XX.', '.XX.', '....']),
        one('marco', 'Marco', ['XXXX', 'X..X', 'X..X', 'XXXX']),
        one('x', 'Figura X', ['X..X', '.XX.', '.XX.', 'X..X']),
        one('lleno', 'Cartón lleno', ['XXXX', 'XXXX', 'XXXX', 'XXXX'])
      ];
      return L.FIGURAS;
    },
    // Las figuras que se eligen en la Lotería Enchilada (orden de Cote, 2 ene: «cartón lleno (la de hoy), mitad superior, mitad
    // inferior, mitad izquierda, mitad derecha, cualquier mitad (gana la primera mitad que se complete)»). Cartón 4x4.
    ELEGIBLES: ['lleno', 'mitad-sup', 'mitad-inf', 'mitad-izq', 'mitad-der', 'mitad'],
    MITADES: null,
    mitades: function () {
      if (L.MITADES) return L.MITADES;
      var sup = 255; var inf = 65280; var izq = 13107; var der = 52428; // filas 0-1, filas 2-3, columnas 0-1, columnas 2-3
      L.MITADES = [
        { id: 'mitad-sup', name: 'Mitad superior', variants: [sup] },
        { id: 'mitad-inf', name: 'Mitad inferior', variants: [inf] },
        { id: 'mitad-izq', name: 'Mitad izquierda', variants: [izq] },
        { id: 'mitad-der', name: 'Mitad derecha', variants: [der] },
        { id: 'mitad', name: 'Cualquier mitad', variants: [sup, inf, izq, der] }
      ];
      return L.MITADES;
    },
    figura: function (id) { var f = L.figuras().concat(L.mitades()); for (var i = 0; i < f.length; i++) if (f[i].id === id) return f[i]; return null; },
    // Una figura que se puede elegir en la Lotería (si no, el cartón lleno)
    elegible: function (id) { for (var i = 0; i < L.ELEGIBLES.length; i++) if (L.ELEGIBLES[i] === id) return id; return L.FIGURA; },
    // Cuántas casillas le faltan a «m» para completar la figura (con varias variantes, la más cercana)
    faltan: function (id, m) {
      var f = L.figura(id) || L.figura(L.FIGURA); var best = 16;
      for (var i = 0; i < f.variants.length; i++) { var v = f.variants[i]; var k = 0; for (var b = 0; b < 16; b++) if ((v & (1 << b)) && !(m & (1 << b))) k++; if (k < best) best = k; }
      return best;
    },
    // La variante de la figura que completan las casillas de «m», o 0
    completa: function (id, m) { var f = L.figura(id); if (!f) return 0; for (var i = 0; i < f.variants.length; i++) if ((m & f.variants[i]) === f.variants[i]) return f.variants[i]; return 0; },
    // La grilla de 4x4 de una figura (16 <i>; las de la figura con class="x"), para dibujarla en cualquier pantalla
    figGrid: function (id, k) { var f = L.figura(id); var v = f ? f.variants[(k || 0) % f.variants.length] : 0; var o = ''; for (var i = 0; i < 16; i++) o += '<i' + (v & (1 << i) ? ' class="x"' : '') + '></i>'; return o; },
    img: function (n) { return 'img/loteria/' + (n < 10 ? '0' : '') + n + '.webp'; },
    tiene: function (n, imgs) { var l = imgs || L.imgs; for (var i = 0; i < l.length; i++) if (l[i] === n) return true; return false; },
    // La carta (Cote, 31 dic: «El mono bien grande y el número más pequeño arriba… el número podría ir en una esquina»): el
    // dibujo ocupa casi toda la carta, el número chico en la esquina de arriba a la izquierda y el nombre abajo. Todo en «em»:
    // cada pantalla fija el tamaño con font-size. El nombre va en una línea y, si es largo, con letra más chica (nunca cortado
    // con «…»); ajusta() lo vuelve a medir. muestra: 'ambos' (la carta completa), 'numero' o 'carta' (sin el número).
    // etq: lo que va en la esquina en vez del número solo (la carta cantada: «T9», con la columna del cartón)
    html: function (n, cls, imgs, muestra, etq) {
      var nom = L.nombre(n);
      // En la casilla del cartón el nombre puede ir en dos líneas (entre palabras): manda la palabra más larga
      var largo = nom.length; var pals = nom.split(' ');
      if (/lc-cell/.test(cls || '')) { largo = 0; for (var w = 0; w < pals.length; w++) largo = Math.max(largo, pals[w].length); }
      var k = Math.min(1, (/lc-cell/.test(cls || '') ? 10 : 9) / Math.max(1, largo));
      var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
      if (muestra === 'numero') return '<span class="lc lc-solonum ' + (cls || '') + '" data-n="' + n + '"><span class="lc-num">' + n + '</span></span>';
      var art = L.tiene(n, imgs) ? '<img src="' + L.img(n) + '" alt="">' : '';
      // La lámina final (31 dic): la imagen completa, tal cual (ya trae su número, su letra y su nombre)
      if (art && L.LAMINA) return '<span class="lc lc-lamina ' + (cls || '') + '" data-n="' + n + '"><img src="' + L.img(n) + '" alt="' + e(nom) + '"></span>';
      return '<span class="lc ' + (muestra === 'carta' ? 'lc-sinnum ' : '') + (art ? '' : 'lc-vacia ') + (cls || '') + '" data-n="' + n + '">' +
        (muestra === 'carta' ? '' : '<span class="lc-num">' + e(etq || n) + '</span>') +
        '<span class="lc-art">' + art + '</span>' +
        '<span class="lc-name"><span style="font-size:' + k.toFixed(3) + 'em">' + e(nom) + '</span></span></span>';
    },
    // Si un nombre no cabe en su carta, se achica la letra hasta que quepa (Cote, 20 nov: los nombres nunca se cortan)
    // La casilla del cartón del celular como un álbum (Cote, 31 dic: «como un álbum que no tiene láminas… solamente con su
    // número en grande y abajo el nombre… cuando sale la carta, presiona y se gira y aparece la lámina»): dos caras, el
    // espacio vacío del álbum (letra y número grandes, el nombre abajo, sin dibujo) y la lámina completa, tal cual. Cuál se
    // ve lo decide la clase de la casilla (vuelta = marcada); el giro, la clase girando (CSS al final de styles.css).
    // Detrás de la casilla vacía, un motivo mexicano muy suave (Cote, 31 dic: «motivos mexicanos, pero muy suavecito»):
    // img/loteria/motivos/*.png, uno según el número (lc-m0 a lc-m5), del color de su columna
    album: function (n, imgs) {
      var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
      var nom = L.nombre(n);
      var lam = L.tiene(n, imgs) ? '<img src="' + L.img(n) + '" alt="' + e(nom) + '">' : '<b>' + e(L.etiqueta(n)) + '</b><span class="lc-name"><span>' + e(nom) + '</span></span>';
      return '<span class="lc-alb lc-m' + (n % 6) + '" data-n="' + n + '"><b>' + e(L.etiqueta(n)) + '</b><span class="lc-name"><span>' + e(nom) + '</span></span></span>' +
        '<span class="lc-lam' + (L.tiene(n, imgs) ? '' : ' lc-lam-sin') + '">' + lam + '</span>';
    },
    ajusta: function (root) {
      if (!root || !root.querySelectorAll) return;
      var ns = root.querySelectorAll('.lc-name > span');
      for (var i = 0; i < ns.length; i++) {
        var s = ns[i]; var box = s.parentNode;
        if (!box.clientWidth) continue;
        var fs = parseFloat(window.getComputedStyle(s).fontSize);
        var no = function () { return Math.max(s.offsetWidth, s.scrollWidth) > box.clientWidth + 1 || s.offsetHeight > box.clientHeight + 1; };
        for (var j = 0; j < 30 && no() && fs > 4; j++) { fs *= 0.92; s.style.fontSize = fs.toFixed(1) + 'px'; }
      }
    }
  };
  if (typeof module === 'object' && module.exports) module.exports = L; else root.LOTERIA = L;
})(this);
