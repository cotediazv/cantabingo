/* Festival del Despecho (sala mexicana de los sábados en Frida Kahlo): la lista de canciones. Cote, 31 dic: «debería ser de
   una lista», «La lista tiene que ser de 30 canciones», «Partiendo por Rata de dos patas… Yo no soy esa mujer».
   Cote, 31 dic (después): la lista queda como SUGERENCIAS y cada persona puede también escribir la canción que quiera.
   LISTA EN UN SOLO LUGAR (canción | artista, una por línea). La usan el servidor (vote.js), el celular (vote-ui.js) y la
   sala simulada (simulador-mx.js). */
(function (root) {
  var RAW = [
    'Rata de dos patas | Paquita la del Barrio',
    'Yo no soy esa mujer | Paulina Rubio',
    'Tres veces te engañé | Paquita la del Barrio',
    'Él me mintió | Amanda Miguel',
    'Así no te amará jamás | Amanda Miguel',
    'La gata bajo la lluvia | Rocío Dúrcal',
    'Fue tan poco tu cariño | Rocío Dúrcal',
    'Qué ganas de no verte nunca más | Lupita D\'Alessio',
    'Mentiras | Lupita D\'Alessio',
    'Ese hombre | Myriam Hernández',
    'Se nos rompió el amor | Rocío Jurado',
    'Olvídame y pega la vuelta | Pimpinela',
    'Quién como tú | Ana Gabriel',
    'Cosas del amor | Vikki Carr y Ana Gabriel',
    'Hasta que te conocí | Juan Gabriel',
    'Así fue | Juan Gabriel',
    'Se me olvidó otra vez | Juan Gabriel',
    'Por tu maldito amor | Vicente Fernández',
    'Acá entre nos | Vicente Fernández',
    'Te solté la rienda | José Alfredo Jiménez',
    'Tu cárcel | Los Bukis',
    'Si no te hubieras ido | Marco Antonio Solís',
    'Me dediqué a perderte | Alejandro Fernández',
    'Adiós amor | Christian Nodal',
    'Te quedó grande la yegua | Alicia Villarreal',
    'Basta ya | Jenni Rivera',
    'Tu falta de querer | Mon Laferte',
    'Y volveré | Los Ángeles Negros',
    'Mentira | La Ley',
    'Tusa | Karol G y Nicki Minaj'
  ];
  var LISTA = [];
  for (var i = 0; i < RAW.length; i++) { var p = RAW[i].split('|'); LISTA.push({ cancion: p[0].trim(), artista: p[1].trim() }); }
  var out = { NOMBRE: 'Festival del Despecho', LISTA: LISTA };
  if (typeof module !== 'undefined' && module.exports) module.exports = out; else root.DESPECHO = out;
})(this);
