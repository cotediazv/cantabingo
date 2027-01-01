// Presentación de los juegos antes de votar (pedido de Cote, 21 nov): al entrar en «Por votación», primero salen las
// reglas para el público y después cada juego, uno por uno, con un dibujo simple de cómo funciona; al final, «¡A votar!».
// Las pasa el animador, paso a paso (pedido de Cote, 24 nov), con «Siguiente»; después de la última parte la votación.
// Escrito en JavaScript antiguo (ES5): lo usan la plataforma completa y la pantalla liviana (pv.html) de los navegadores
// antiguos. Los dibujos son SVG; en la plataforma completa se mueven con las animaciones de styles.css (.gi …).
(function (root) {
  var MS = 10000;
  var C = { bingo: '#ff2e93', rosco: '#9b6bff', festival: '#ffc400', objeto: '#19d6b0', desafio: '#ff7a1a', carrera: '#e5413a', roskofrida: '#e4007c', despecho: '#c2185b', verdad: '#ff7a1a' };
  // mx: sala mexicana (Cote, 31 dic: «Sí, suma los tres»): sus cinco juegos del sorteo y la votación (Lotería Enchilada, El objeto
  // más extraño, La Corona de Frida, Festival del Despecho y La Hora de la Verdad)
  function slides(venueShort, mx) {
    if (mx) {
      var all = slides(venueShort);
      return [all[0], { key: 'bingo', art: 'loteria', icon: '🌶️', title: 'Lotería Enchilada', lines: ['Cada uno tiene su cartón de lotería en el celular: 16 cartas en las columnas T, A, C, O', 'Marca las cartas que van saliendo', 'Gana quien completa primero el cartón lleno'] }, all[4],
        { key: 'roskofrida', icon: '🌺', title: 'La Corona de Frida', lines: ['Te inscribes desde el celular y sorteamos 3 concursantes', 'Una pregunta por cada letra de F-R-I-D-A, sobre Frida Kahlo y lo más conocido de México', 'Gana quien acierta más. Tú juegas la Trivia desde el celular'] },
        { key: 'despecho', icon: '💔', title: 'Festival del Despecho', lines: ['Concurso de karaoke de canciones de despecho: te inscribes desde el celular con tu canción', 'Cantas y el público pone nota del 1 al 10', 'Gana el mejor promedio'] },
        { key: 'verdad', icon: '🔥', title: 'La Hora de la Verdad', lines: ['Te inscribes desde el celular y sorteamos 3 que suben', 'El animador le hace una pregunta picante a cada uno', 'Al final votas en el celular a quién le crees más: el más votado gana el premio'] } /* Cote, 1 ene */, all[7]];
    }
    return [
      { key: 'reglas', icon: '🗳️', title: '¡Tú eliges el próximo juego!', lines: ['Entra a la sala escaneando el código QR', 'Cuando parta la votación, toca en tu celular el juego que quieres', 'Tienes 30 segundos y puedes cambiar tu voto', 'Gana el que tenga más de la mitad de los votos. Si ninguno completa el quórum, habrá segunda vuelta entre los dos más votados.'] },
      { key: 'bingo', icon: '🎱', title: 'Bingo', lines: ['Cada uno tiene su cartón en el celular', 'Marca los números que van saliendo', 'Gana quien completa primero la figura: línea, cruz, corazón…'] },
      { key: 'rosco', icon: '🎡', title: 'El Rosko', lines: ['Te inscribes desde el celular y sorteamos 3 concursantes', 'Una pregunta por cada letra, contra el reloj: 2 minutos cada uno', 'Gana quien acierta más letras. Tú juegas la Trivia del Rosko desde el celular'] },
      { key: 'festival', icon: '🎤', title: 'El Festival de ' + (venueShort || 'Frida'), lines: ['Concurso de karaoke: te inscribes desde el celular con tu canción', 'Cantas una canción corta y el público pone nota del 1 al 10', 'Gana el mejor promedio'] },
      { key: 'objeto', icon: '🗳️', title: 'El objeto más extraño', lines: ['Te inscribes desde el celular con el objeto más raro que tengas a mano', 'Lo muestras en el escenario y el público pone nota del 1 al 10', 'Los 2 mejores van a la gran final y el público elige al ganador'] },
      { key: 'desafio', icon: '🏆', title: '¿Quién quiere ser ganador?', lines: ['Te inscribes desde el celular y sorteamos un participante', 'Sube 12 preguntas con 4 alternativas, en 3 etapas: un premio por etapa', 'Tú juegas la Trivia del Ganador desde el celular'] },
      { key: 'carrera', icon: '🏎️', title: 'Las 500 Millas', /* (Cote, 27 dic: «Ya, las 500 millas»; antes «El Gran Premio») */ lines: ['Suben hasta 5 voluntarios del público al escenario: cada uno representa un color de equipo y maneja un autito con su celular como volante', 'Son tres carreras: en las dos primeras se elimina el último, y la final la corren tres pilotos', 'Al terminar cada carrera, cada equipo gana un puntaje según su lugar: primer lugar, 400 puntos; segundo lugar, 250 puntos; tercer lugar, 100 puntos', 'El público participa de la trivia de las 500 Millas. Cada uno en su celular tendrá que responder preguntas de carreras (10 segundos para responder). Cada respuesta correcta vale 50 puntos, que se suman a los puntos que te da tu equipo, y cargas la batería del auto de tu escudería'] /* (Cote, 27 dic, revisado completo: «Es todo, publícalo») */ },
      { key: 'votar', icon: '🗳️', title: '¡A votar!', lines: ['La votación dura 30 segundos', 'Toca en tu celular el juego que quieres jugar'] },
    ];
  }
  // Dibujos (SVG de 220 x 140)
  function cells(marked) {
    var o = '';
    for (var r = 0; r < 5; r++) {
      for (var c = 0; c < 5; c++) {
        var x = 18 + c * 21; var y = 14 + r * 21; var on = marked(r, c);
        o += '<rect x="' + x + '" y="' + y + '" width="18" height="18" rx="3" fill="#ffffff" opacity=".92"/>';
        if (on) o += '<rect class="gi-mark" style="animation-delay:' + (on * 0.5).toFixed(1) + 's" x="' + x + '" y="' + y + '" width="18" height="18" rx="3" fill="' + C.bingo + '"/>';
      }
    }
    return o;
  }
  // Lotería Enchilada y La Corona de Frida con su propio dibujo (revisión 2, 2 ene: en «Por votación» la Lotería salía con un
  // cartón de bingo de 5x5 y «N 42», y La Corona con un rosko de la A a la M): el cartón de 4x4 con T A C O y una lámina que
  // cae; la corona de flores con F R I D A en pantallitas fucsia y el minuto de cada participante
  var TACO = [['T', '#e4007c'], ['A', '#00a6a6'], ['C', '#f39200'], ['O', '#2e9e4f']];
  function artLoteria() {
    var o = '';
    for (var c = 0; c < 4; c++) o += '<rect x="' + (14 + c * 27) + '" y="8" width="24" height="18" fill="' + TACO[c][1] + '"/><text x="' + (26 + c * 27) + '" y="22" text-anchor="middle" font-size="14" fill="#ffffff">' + TACO[c][0] + '</text>';
    for (var r = 0; r < 4; r++) {
      for (var k = 0; k < 4; k++) {
        var x = 14 + k * 27; var y = 30 + r * 27; var on = (r * 4 + k) % 3 === 0;
        o += '<rect x="' + x + '" y="' + y + '" width="24" height="24" rx="3" fill="#fff3dc" stroke="#e0742a" stroke-width="1.4" stroke-dasharray="3 2"/>';
        if (on) o += '<circle class="gi-mark" style="animation-delay:' + ((r + k) * 0.4).toFixed(1) + 's" cx="' + (x + 12) + '" cy="' + (y + 12) + '" r="7" fill="#7a4a1c" stroke="#3d2410" stroke-width="1.5"/>';
      }
    }
    return o + '<g class="gi-bounce"><g transform="rotate(8 172 70)"><rect x="142" y="18" width="62" height="88" rx="6" fill="#ffffff" stroke="#e4007c" stroke-width="3"/>' +
      '<image href="/img/loteria/21.webp" xlink:href="/img/loteria/21.webp" x="145" y="21" width="56" height="82" preserveAspectRatio="xMidYMid slice"/></g></g>' +
      '<text x="170" y="132" text-anchor="middle" font-size="16" fill="#ffb400">¡Lotería!</text>';
  }
  function artCorona() {
    var o = '<image href="/img/corona-frida.webp" xlink:href="/img/corona-frida.webp" x="50" y="6" width="120" height="121"/>';
    var L = ['F', 'R', 'I', 'D', 'A'];
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + (2 * Math.PI * i) / 5; var cx = 110 + Math.cos(a) * 49; var cy = 68 + Math.sin(a) * 49;
      o += '<circle' + (i === 2 ? ' class="gi-pulse"' : '') + ' cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="12" fill="' + (i < 2 ? '#2e9e4f' : '#e4007c') + '" stroke="' + (i === 2 ? '#ffe14a' : '#fff3dc') + '" stroke-width="' + (i === 2 ? 3 : 2) + '"/>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (cy + 5).toFixed(1) + '" text-anchor="middle" font-size="14" fill="#ffe14a">' + L[i] + '</text>';
    }
    return o + '<text x="110" y="64" text-anchor="middle" font-size="11" fill="#ffd76a">quedan</text><text x="110" y="84" text-anchor="middle" font-size="20" fill="#ffffff">1:00</text>';
  }
  function art(key) {
    var svg0 = '<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" font-family="Fredoka, Arial, sans-serif" font-weight="700">';
    if (key === 'loteria') return svg0 + artLoteria() + '</svg>';
    if (key === 'roskofrida') return svg0 + artCorona() + '</svg>';
    if (key === 'despecho') key = 'festival'; // el Festival del Despecho: el dibujo de El Festival
    var s = '<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg" font-family="Fredoka, Arial, sans-serif" font-weight="700">';
    if (key === 'reglas') {
      s += '<rect x="22" y="6" width="74" height="128" rx="13" fill="#1b1838" stroke="#ffffff" stroke-width="3"/><rect x="48" y="12" width="22" height="4" rx="2" fill="#ffffff" opacity=".5"/>' +
        '<rect x="32" y="26" width="25" height="30" rx="6" fill="' + C.bingo + '"/><rect class="gi-pulse" x="61" y="26" width="25" height="30" rx="6" fill="' + C.rosco + '"/>' +
        '<rect x="32" y="62" width="25" height="30" rx="6" fill="' + C.festival + '"/><rect x="61" y="62" width="25" height="30" rx="6" fill="' + C.objeto + '"/>' +
        '<circle class="gi-ring" cx="73.5" cy="41" r="17" fill="none" stroke="#ffffff" stroke-width="3"/>' +
        '<text x="59" y="118" text-anchor="middle" font-size="17" fill="#ffc400">0:30</text>' +
        '<circle cx="160" cy="62" r="40" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="13"/>' +
        '<circle class="gi-grow" cx="160" cy="62" r="40" fill="none" stroke="#ffc400" stroke-width="13" stroke-dasharray="151 252" transform="rotate(-90 160 62)"/>' +
        '<text x="160" y="69" text-anchor="middle" font-size="19" fill="#ffffff">+50%</text><text x="160" y="124" text-anchor="middle" font-size="13" fill="#ffffff">para ganar</text>';
    } else if (key === 'bingo') {
      s += cells(function (r, c) { return r === 2 ? c + 1 : 0; }) +
        '<circle class="gi-bounce" cx="170" cy="62" r="36" fill="#ffffff" stroke="#ffc400" stroke-width="6"/><text x="170" y="52" text-anchor="middle" font-size="14" fill="#c4175e">N</text><text x="170" y="80" text-anchor="middle" font-size="30" fill="#1a1a1a">42</text>';
    } else if (key === 'rosco') {
      var L = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M'];
      for (var i = 0; i < L.length; i++) {
        var a = (i / L.length) * 2 * Math.PI - Math.PI / 2; var cx = 110 + Math.cos(a) * 54; var cy = 70 + Math.sin(a) * 54;
        var fill = i < 5 ? '#2fbf71' : i === 5 ? '#e5484d' : i === 6 ? '#2b6fff' : '#3a3466';
        s += '<circle' + (i === 6 ? ' class="gi-pulse"' : '') + ' cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="12" fill="' + fill + '" stroke="#ffffff" stroke-width="2"/><text x="' + cx.toFixed(1) + '" y="' + (cy + 5).toFixed(1) + '" text-anchor="middle" font-size="13" fill="#ffffff">' + L[i] + '</text>';
      }
      s += '<text x="110" y="66" text-anchor="middle" font-size="12" fill="#ffd76a">quedan</text><text x="110" y="86" text-anchor="middle" font-size="22" fill="#ffffff">2:00</text>';
    } else if (key === 'festival') {
      s += '<rect x="44" y="18" width="34" height="50" rx="17" fill="#d8d3ff" stroke="#ffffff" stroke-width="3"/><path d="M38 52 a23 23 0 0 0 46 0" fill="none" stroke="#ffffff" stroke-width="4"/><rect x="58" y="76" width="6" height="34" fill="#ffffff"/><rect x="44" y="110" width="34" height="6" rx="3" fill="#ffffff"/>' +
        '<text class="gi-up" x="92" y="40" font-size="22" fill="#ffc400">♪</text><text class="gi-up" style="animation-delay:.8s" x="104" y="64" font-size="18" fill="#ff2e93">♫</text>' +
        '<rect x="128" y="34" width="78" height="60" rx="14" fill="#ffc400"/><text x="167" y="72" text-anchor="middle" font-size="26" fill="#1a1a1a">9,2</text>' +
        '<text x="167" y="114" text-anchor="middle" font-size="16" fill="#ffc400">★★★★★</text><text x="167" y="132" text-anchor="middle" font-size="11" fill="#ffffff">nota del 1 al 10</text>';
    } else if (key === 'objeto') {
      s += '<path d="M30 70 L110 70 L110 128 L30 128 Z" fill="#8a5a2b" stroke="#ffffff" stroke-width="3"/><path d="M30 70 L50 50 L130 50 L110 70 Z" fill="#b07a42" stroke="#ffffff" stroke-width="3"/>' +
        '<text x="70" y="112" text-anchor="middle" font-size="34" fill="#ffffff">?</text>' +
        '<circle class="gi-up" cx="60" cy="40" r="8" fill="' + C.objeto + '"/><rect class="gi-up" style="animation-delay:.7s" x="78" y="30" width="14" height="14" rx="3" fill="' + C.bingo + '"/><path class="gi-up" style="animation-delay:1.4s" d="M104 42 l8 -14 l8 14 z" fill="' + C.festival + '"/>' +
        '<rect x="140" y="34" width="66" height="54" rx="14" fill="' + C.objeto + '"/><text x="173" y="69" text-anchor="middle" font-size="24" fill="#1a1a1a">8,7</text><text x="173" y="112" text-anchor="middle" font-size="12" fill="#ffffff">gran final</text><text x="173" y="128" text-anchor="middle" font-size="12" fill="#ffffff">los 2 mejores</text>';
    } else if (key === 'desafio') {
      // escalera de 12 escalones con el que va subiendo y, al lado, las 4 alternativas
      for (var e = 0; e < 6; e++) s += '<rect x="20" y="' + (114 - e * 19) + '" width="64" height="14" rx="3" fill="' + (e < 3 ? C.desafio : '#3a3466') + '"' + (e === 3 ? ' class="gi-pulse"' : '') + ' stroke="#ffffff" stroke-width="1.5"/>';
      s += '<text x="52" y="' + (125 - 3 * 19) + '" text-anchor="middle" font-size="10" fill="#ffffff">4</text>';
      var AB = ['A', 'B', 'C', 'D'];
      for (var q = 0; q < 4; q++) s += '<rect' + (q === 2 ? ' class="gi-pulse"' : '') + ' x="' + (100 + (q % 2) * 58) + '" y="' + (44 + Math.floor(q / 2) * 34) + '" width="52" height="26" rx="6" fill="' + (q === 2 ? C.desafio : '#1b1838') + '" stroke="#ffffff" stroke-width="2"/><text x="' + (126 + (q % 2) * 58) + '" y="' + (62 + Math.floor(q / 2) * 34) + '" text-anchor="middle" font-size="14" fill="#ffffff">' + AB[q] + '</text>';
      s += '<text x="155" y="30" text-anchor="middle" font-size="20" fill="#ffc400">🏆</text>';
    } else if (key === 'carrera') {
      // Las 500 Millas (Cote, 27 dic): su imagen del conejo piloto en el autito chocador, con el nombre correcto, en pantalla completa
      // y a los costados del conejo solo los conceptos básicos («Corre desde el celular. Trivia del público… Premios para el público… Transmisión en vivo»)
      var tags = [[205, 262, 'Corre desde', 'el celular'], [205, 418, 'Trivia', 'del público'], [1075, 262, 'Premios para', 'el público'], [1075, 418, 'Transmisión', 'en vivo']];
      var t = '';
      for (var n = 0; n < tags.length; n++) {
        var tx = tags[n][0], ty = tags[n][1];
        t += '<g><rect x="' + (tx - 170) + '" y="' + (ty - 62) + '" width="340" height="124" rx="16" fill="#0c0b12" fill-opacity=".82" stroke="#e5413a" stroke-width="5"/>' +
          '<text x="' + tx + '" y="' + (ty - 9) + '" text-anchor="middle" font-size="42" font-weight="900" font-style="italic" fill="#ffffff">' + tags[n][2] + '</text>' +
          '<text x="' + tx + '" y="' + (ty + 40) + '" text-anchor="middle" font-size="42" font-weight="900" font-style="italic" fill="#ffffff">' + tags[n][3] + '</text></g>';
      }
      return '<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image href="/img/lamina-500-millas.jpg" xlink:href="/img/lamina-500-millas.jpg" x="0" y="0" width="1280" height="720"/>' + t + '</svg>';
    } else if (key === 'verdad') { // La Hora de la Verdad: el celular con los tres nombres para votar a quién le cree más (1 ene)
      s += '<rect x="70" y="6" width="80" height="128" rx="13" fill="#1b1838" stroke="#ffffff" stroke-width="3"/>' +
        '<text x="110" y="28" text-anchor="middle" font-size="18" fill="' + C.verdad + '">🔥</text>';
      for (var vq = 0; vq < 3; vq++) s += '<rect' + (vq === 1 ? ' class="gi-pulse"' : '') + ' x="80" y="' + (40 + vq * 30) + '" width="60" height="24" rx="7" fill="' + (vq === 1 ? '#ffc400' : '#2a2650') + '" stroke="#ffffff" stroke-width="1.5"/><text x="110" y="' + (57 + vq * 30) + '" text-anchor="middle" font-size="13" fill="' + (vq === 1 ? '#2a1030' : '#ffffff') + '">' + (vq + 1) + '</text>';
    } else {
      var ks = ['bingo', 'rosco', 'festival', 'objeto', 'desafio', 'carrera']; var hs = [62, 96, 48, 30, 74, 84];
      for (var k = 0; k < 6; k++) s += '<rect class="gi-bar" style="animation-delay:' + (k * 0.2).toFixed(1) + 's" x="' + (26 + k * 29) + '" y="' + (120 - hs[k]) + '" width="22" height="' + hs[k] + '" rx="6" fill="' + C[ks[k]] + '"/>';
      s += '<rect x="20" y="120" width="180" height="3" fill="#ffffff" opacity=".6"/><text x="110" y="18" text-anchor="middle" font-size="15" fill="#ffc400">30 segundos</text>';
    }
    return s + '</svg>';
  }
  // Lámina que toca según el tiempo: parte en «step» y avanza sola cada MS; la última queda hasta que parte la votación
  function stepOf(intro, now) {
    if (!intro) return 0;
    if (intro.current != null) return intro.current; // paso a paso: la que eligió el animador (Cote, 24 nov)
    var n = (intro.step || 0) + Math.floor(Math.max(0, now - intro.at) / MS);
    return Math.min(n, intro.last != null ? intro.last : 7);
  }
  root.GAME_INTRO = { ms: MS, count: 8, slides: slides, art: art, stepOf: stepOf };
})(this);
