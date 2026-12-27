// Ganador del público en las Trivias (El Rosko y ¿Quién quiere ser ganador?), como en El Festival (Cote, 27 dic: «Que
// mostráramos primero, como es en el festival, casi similar, a mostrar el tercer lugar, luego el segundo y luego el gran
// ganador. Con papelitos.»). Cada toque del botón «Resultados del público» (acción `crowdwin`) da un paso:
//   1.º toque: 3.er lugar (o 2.º, si sumaron solo dos personas) · 2.º toque: 2.º lugar · último toque: el ganador.
// Con empate arriba, el ganador sale de una tómbola entre los empatados (al revelarlo); sin empate, sin tómbola. El orden
// del podio se fija en el primer toque: si hay empate arriba, se sortea ahí quién gana y los demás empatados siguen.
// La tabla de posiciones entra después del ganador (la pone cada juego).
const crypto = require('crypto');

// crowd: donde queda guardado (`podium` y `winner`); table: posiciones con puntos (de mayor a menor); players: cuántos jugaron
// Devuelve 'place' (se reveló un lugar), 'winner' (se reveló al ganador o que nadie sumó) o un texto de error.
function crowdStep(crowd, table, players, { rollMs, extra = {} }) {
  if (crowd.winner) return 'El ganador de la Trivia ya está en pantalla';
  const now = Date.now();
  if (!crowd.podium) {
    if (!table.length) { crowd.winner = { none: true, name: '', score: 0, hits: 0, players, at: now, ...extra }; return 'winner'; }
    const top = table.filter((t) => t.score === table[0].score && t.hits === table[0].hits);
    const pick = top[crypto.randomInt(top.length)];
    const order = [pick, ...table.filter((t) => t !== pick)].slice(0, 3).map((t) => ({ name: t.name, score: t.score, hits: t.hits }));
    crowd.podium = { order, k: Math.min(2, order.length - 1), shown: 0, tie: top.length > 1 ? top.map((t) => t.name) : null, at: now };
  }
  const p = crowd.podium;
  if (p.shown < p.k) { p.shown++; p.at = now; return 'place'; }
  const w = p.order[0];
  crowd.winner = { name: w.name, score: w.score, hits: w.hits, players, at: now, roll: p.tie, rollMs: p.tie ? rollMs : 0, ...extra };
  return 'winner';
}

// Lo que ven las pantallas: los lugares ya revelados (del 3.º al 2.º), y cuál viene
function podiumView(crowd) {
  const p = crowd && crowd.podium;
  if (!p || !p.shown) return null;
  const places = [];
  for (let i = 0; i < p.shown; i++) { const place = p.k + 1 - i; places.push({ place, ...p.order[place - 1] }); }
  return { places, next: crowd.winner ? 0 : p.shown < p.k ? p.k - p.shown + 1 : 1, at: p.at };
}

module.exports = { crowdStep, podiumView };
