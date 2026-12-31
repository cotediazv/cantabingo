// Solo para las pruebas (test/api/bingo-mexicano.test.js): levanta el servidor con otra lista de cartas en uso (40), para probar
// que todo sale de la única lista de public/loteria-cartas.js (ACTIVAS). La lista llega en LOTERIA_PRUEBA (números separados
// por comas). Es una lista cualquiera de prueba.
const LOTERIA = require('../public/loteria-cartas.js');
if (process.env.LOTERIA_PRUEBA) LOTERIA.ACTIVAS = process.env.LOTERIA_PRUEBA.split(',').map(Number);
