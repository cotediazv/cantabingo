// Bingo con temática mexicana (Cote, 31 dic: «un bingo normal, pero que… sus números sean como una carta»): el bingo de
// siempre (75 números, figuras, ganador) en que cada número es una carta de lotería. Sábados en Frida Kahlo (Canta y Gana).
// Un solo archivo con los datos, para cambiar nombres fácil. Lo usan el servidor (server.js) y las pantallas (app.js,
// pv.html, cc.html). ES5: corre también en el Chrome antiguo de los decodificadores y en el iPad viejo.
// Dibujos: public/img/loteria/NN.webp (01 a 75). Mientras no exista el dibujo de una carta, va el marco vacío (sin dibujo).
(function (root) {
  var L = {
    // Nombre del bingo en pantalla con la temática puesta (Cote, 31 dic: «Lotería Enchilada»)
    NOMBRE: 'Lotería Enchilada',
    // Qué va en cada casilla del cartón del público: 'ambos' (número y carta), 'numero' (solo el número) o 'carta' (solo la carta)
    CARTON: 'ambos',
    // Número = carta (lista del 16 dic, con los cambios de Cote del 31 dic: 2 El Chile, 48 El Cantarito, 55 El Chilaquil y
    // 62 El Mariachi Loco). Las cartas 67 y 75 quedan por ahora; Cote está decidiendo otra cosa para esas dos.
    CARTAS: [
      'El Tequila', 'El Chile', 'El Mariachi', 'El Mezcalito', 'La Margarita', 'El Taco', 'La Guacamolera', 'El Nacho', 'La Michelada', 'El Sombrero',
      'La Piñata', 'El Limón', 'La Sal', 'El Habanero', 'La Tortilla', 'El Burrito', 'La Quesadilla', 'El Jalapeño', 'La Enchilada', 'El Mole',
      'La Cantina', 'El Cantinero', 'La Coqueta', 'El Galán', 'La Frida', 'El Diego', 'La Ceja', 'El Bigote', 'La Calavera', 'El Charro',
      'La Adelita', 'El Luchador', 'La Máscara', 'El Cactus', 'La Tuna', 'El Agave', 'La Cruda', 'El Shot', 'La Botella', 'El Brindis',
      'La Serenata', 'El Corazón', 'La Sirena', 'El Gallo', 'La Dama', 'El Valiente', 'La Chancla', 'El Cantarito', 'La Muñeca', 'El Diablito',
      'La Luna', 'El Sol', 'La Estrella', 'El Nopal', 'El Chilaquil', 'El Chicharrón', 'La Paleta', 'El Churro', 'La Horchata', 'El Pulque',
      'La Tequilera', 'El Mariachi Loco', 'La Rosa', 'El Beso', 'La Guitarra', 'El Trompetista', 'El Ajolote', 'El Bandido', 'La Fiesta', 'El Gusano',
      'La Llorona', 'El Coyote', 'La Paloma', 'El Chapulín', 'La Chilindrina'
    ],
    // Dibujos que ya existen (números). Lo manda el servidor en el estado del bingo (loteriaImgs); vacío = todas con el marco vacío
    imgs: [],
    nombre: function (n) { return L.CARTAS[n - 1] || ''; },
    img: function (n) { return 'img/loteria/' + (n < 10 ? '0' : '') + n + '.webp'; },
    tiene: function (n, imgs) { var l = imgs || L.imgs; for (var i = 0; i < l.length; i++) if (l[i] === n) return true; return false; },
    // La carta: número grande arriba, el dibujo (o el marco vacío) al medio y el nombre abajo. Todo en «em»: cada pantalla
    // fija el tamaño con font-size. El nombre va en una línea y, si es largo, con letra más chica (nunca cortado con «…»);
    // ajusta() lo vuelve a medir. muestra: 'ambos' (la carta completa), 'numero' o 'carta' (sin el número).
    html: function (n, cls, imgs, muestra) {
      var nom = L.nombre(n);
      // En la casilla del cartón el nombre puede ir en dos líneas (entre palabras): manda la palabra más larga
      var largo = nom.length; var pals = nom.split(' ');
      if (/lc-cell/.test(cls || '')) { largo = 0; for (var w = 0; w < pals.length; w++) largo = Math.max(largo, pals[w].length); }
      var k = Math.min(1, (/lc-cell/.test(cls || '') ? 10 : 9) / Math.max(1, largo));
      var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
      if (muestra === 'numero') return '<span class="lc lc-solonum ' + (cls || '') + '" data-n="' + n + '"><span class="lc-num">' + n + '</span></span>';
      var art = L.tiene(n, imgs) ? '<img src="' + L.img(n) + '" alt="">' : '';
      return '<span class="lc ' + (muestra === 'carta' ? 'lc-sinnum ' : '') + (art ? '' : 'lc-vacia ') + (cls || '') + '" data-n="' + n + '">' +
        (muestra === 'carta' ? '' : '<span class="lc-num">' + n + '</span>') +
        '<span class="lc-art">' + art + '</span>' +
        '<span class="lc-name"><span style="font-size:' + k.toFixed(3) + 'em">' + e(nom) + '</span></span></span>';
    },
    // Si un nombre no cabe en su carta, se achica la letra hasta que quepa (Cote, 20 nov: los nombres nunca se cortan)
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
