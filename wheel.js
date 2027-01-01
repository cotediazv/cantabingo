// Juego «Rueda de palabras»: una rueda de letras por concursante, con reloj.
// El moderador marca acierto, fallo o paso desde su panel; el público solo ve la rueda.
const crypto = require('crypto');
const { BANK, CONTAINS } = require('./questions-bank.js');
const ALTERNATIVES = require('./questions-alternatives.js');
const { crowdStep, podiumView } = require('./podio.js');
// La Corona de Frida (antes «La Corona de Frida»; sala mexicana; Cote, 31 dic y 1 ene): el mismo juego con las letras
// F-R-I-D-A y su propio banco de preguntas sobre Frida Kahlo y México. Solo cambia lo que va marcado con «w.frida»; El Rosko
// normal queda igual. Diseño aprobado por Cote (1 ene): un minuto por participante, cuatro alternativas, la alternativa
// elegida en verde o rojo (la respuesta no se muestra) y, si empatan en correctas, gana quien guardó más tiempo.
const FRIDA = require('./questions-frida.js');

const LETTERS = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ';
const OPEN = (st) => st === 'pending' || st === 'pass';
const REVEAL_MS = 4000; // tiempo que la respuesta acertada queda en pantalla
const CORONA_SECONDS = 60; // La Corona de Frida: un minuto por participante (Cote, 1 ene, diseño aprobado)
const CORONA_RESULT_MS = Number(process.env.CORONA_RESULT_MS) || 3000; // La Corona: la alternativa en verde o rojo (o «PASA») queda 3 s en pantalla
// Aviso al acabarse el tiempo (Cote, 2 ene, en La Corona: «no tiene que decir turno de Macarena Hernández inmediatamente. Tiene que
// decir, se le acabó el tiempo a Juanito, completó tantas positivas, tantas negativas… Felicitaciones. Y cambia a los 3 segundos»;
// y «Eso mismo tiene que pasar en el rosco real»): 3 s en El Rosko y en La Corona. Completar las cinco letras de La Corona (Cote:
// «tienes que hacer una celebración, tirar papelitos… Completó la corona de Frida»): 4 s, para que se vean los papelitos.
const envMs = (k, d) => (process.env[k] != null && process.env[k] !== '' && Number.isFinite(Number(process.env[k])) ? Number(process.env[k]) : d); // (las pruebas ponen 0 para no esperar)
const AVISO_MS = envMs('ROSKO_AVISO_MS', 3000);
const CORONA_FULL_MS = envMs('CORONA_FULL_MS', 4000);
// La Corona: al terminar, primero el tercer lugar y después el ganador (Cote, 2 ene: «tercero y luego el ganador»)
const TERCERO_MS = envMs('CORONA_TERCERO_MS', 6000);

module.exports = function wheelGame({ placeOf = () => '', app, db, save, requireAdmin, fail, setStage, findPlayer, festejo = () => {} }) {
  const api = { refresh: () => {} };
  db.wheels ||= {};
  db.bankUsed ||= {}; // cuántas veces se ha usado cada pregunta del banco
  const clients = {}; // id -> Set<res>
  const timers = {}; // id -> temporizador de fin de reloj
  const warns = {}; // id -> avisos de 30 y 10 s del reloj (luces)
  const showTimers = {}; // id -> temporizador del botón «Rosko en pantalla»
  const resumeTimers = {}; // id -> La Corona: tras «Correcta», el reloj sigue solo cuando se vio la alternativa en verde
  const SHOW_MS = Number(process.env.ROSKO_SHOW_MS) || 6000; // 6 s (pedido de Cote); ROSKO_SHOW_MS solo para las pruebas
  for (const w of Object.values(db.wheels)) { w.runningSince = null; w.history = []; } // tras reiniciar, el reloj queda en pausa

  const str = (v, max, def = '') => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : def);
  const clamp = (v, lo, hi, def) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const newId = () => {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    let out;
    do out = Array.from(crypto.randomBytes(6), (b) => abc[b % abc.length]).join(''); while (db.wheels[out]);
    return out;
  };

  // Elige del banco una pregunta por letra y concursante. Prefiere siempre las menos usadas,
  // así las preguntas van rotando solas de una partida a la siguiente.
  function pickQuestions(letters, nPlayers, cats, levels, frida) {
    const taken = new Set();
    const bank = frida ? FRIDA.BANK : BANK; // La Corona de Frida: su banco propio
    return Array.from({ length: nPlayers }, () => { const mix = crypto.randomInt(2); return letters.map((ch, li) => {
      const free = bank.filter((b) => b.letter === ch && !taken.has(b.key));
      // La Corona de Frida (Cote, 1 ene): cada rueda mezcla Frida Kahlo y cultura general de México, una y una
      const wanted = frida ? free.filter((b) => b.cat === ((li + mix) % 2 ? 'mx' : 'f')) : free.filter((b) => cats.includes(b.cat) && levels.includes(b.level));
      const pool = wanted.length ? wanted : free; // si no hay de esa categoría para la letra, usa otra
      if (!pool.length) return { q: '', a: '' };
      const min = Math.min(...pool.map((b) => db.bankUsed[b.key] || 0));
      const least = pool.filter((b) => (db.bankUsed[b.key] || 0) === min);
      const b = least[crypto.randomInt(least.length)];
      taken.add(b.key);
      db.bankUsed[b.key] = (db.bankUsed[b.key] || 0) + 1;
      return { q: `${(frida ? b.contains : CONTAINS.has(ch)) ? 'Contiene la' : 'Con la'} ${ch}: ${b.q}`, a: b.a, cat: b.cat, level: b.level };
    }); });
  }
  const keep = (list, allowed, def) => { const out = (Array.isArray(list) ? list : []).filter((x) => allowed.includes(x)); return out.length ? out : def; };

  const freshPlayers = (w) => w.setup.players.map((name) => ({
    name, status: Array.from(w.letters, () => 'pending'), current: 0, remainingMs: w.seconds * 1000,
  }));
  // Mínimo 2 participantes en El Rosko y La Corona de Frida (Cote, 2 ene: «Sí, a los dos»)
  const MIN_JUGADORES = 2;
  const minDos = (n) => `Se necesitan al menos ${MIN_JUGADORES} participantes: falta al menos ${MIN_JUGADORES - n} ${MIN_JUGADORES - n === 1 ? 'persona' : 'personas'} más (hay ${n}). Reabre las inscripciones o usa la llave del QR`;
  const active = (c) => c.remainingMs > 0 && c.status.some(OPEN);
  const liveRemaining = (w, i) => {
    const c = w.players[i];
    return w.runningSince && i === w.turn ? Math.max(0, c.remainingMs - (Date.now() - w.runningSince)) : c.remainingMs;
  };
  // Detiene el reloj y descuenta el tiempo transcurrido
  function settle(w) {
    clearTimeout(timers[w.id]);
    (warns[w.id] || []).forEach(clearTimeout); delete warns[w.id];
    if (w.runningSince) { w.players[w.turn].remainingMs = liveRemaining(w, w.turn); w.runningSince = null; }
  }
  function run(w) {
    const c = w.players[w.turn];
    if (w.runningSince || !active(c)) return;
    w.runningSince = Date.now();
    timers[w.id] = setTimeout(() => {
      settle(w); w.onScreen = false; w.ready = false;
      const out = w.players[w.turn];
      avisa(w, 'tiempo', out); // «Se le acabó el tiempo a…»: 3 s antes de pasar al siguiente (y antes del ganador, si era el último)
      passTurn(w); rankSeen(w); require('./momentos.js').emit('rosko_tiempo'); termina(w); crown(w); broadcast(w);
    }, c.remainingMs + 30); // se acabó el reloj (luces); si con eso hay ganador, se celebra (después del aviso)
    // Luces (Cote, 24 nov): con 30 s por delante el fondo pasa a rojo suave y en los últimos 10 s parpadea. Si el reloj
    // parte con menos, el aviso sale apenas después de «rosko_pregunta», para no quedar debajo de él
    const r = c.remainingMs;
    warns[w.id] = [[30000, 'rosko_30s', 300], [10000, 'rosko_10s', 600]].map(([ms, name, min]) => setTimeout(() => { if (w.runningSince) require('./momentos.js').emit(name); }, Math.max(r - ms, min)));
  }
  // Avanza a la siguiente letra abierta del concursante; false si ya no le quedan
  function nextLetter(c) {
    const n = c.status.length;
    for (let k = 1; k <= n; k++) {
      const i = (c.current + k) % n;
      if (OPEN(c.status[i])) { c.current = i; return true; }
    }
    return false;
  }
  const nextTurn = (w) => {
    for (let k = 1; k < w.players.length; k++) {
      const i = (w.turn + k) % w.players.length;
      if (active(w.players[i])) return i;
    }
    return -1;
  };
  // Entrega el turno a otro concursante activo (con el reloj en pausa). Devuelve si lo hubo.
  function passTurn(w) {
    endTurn(w); // se le acabó el turno al que estaba jugando (aunque no haya otro y siga él)
    const other = nextTurn(w);
    if (other < 0) return false;
    settle(w);
    w.turn = other;
    return true;
  }
  // Pedido de Cote (21 nov): cada 2 rondas (cuando los concursantes ya jugaron 2 veces cada uno) hay que mostrar sí o sí
  // el ranking de la Trivia del Rosko en pantalla antes de seguir con la próxima pregunta. Se cuentan los turnos que jugó
  // cada concursante desde el último ranking (w.plays): un turno cuenta si alcanzó a iniciar una pregunta (w.turnPlayed).
  // Queda pendiente hasta desplegar el ranking (cambiar el turno a mano no lo salta) y solo cuentan los que siguen jugando.
  const RANK_EVERY = 2;
  function endTurn(w) {
    if (!w.turnPlayed) return;
    w.plays = Array.isArray(w.plays) ? w.plays : [];
    w.plays[w.turn] = (w.plays[w.turn] || 0) + 1;
    w.turnPlayed = false;
    if (rankDue(w)) w.rankOk = true; // ya se completaron 2 rondas: desde aquí se ve «Desplegar ranking» (Cote, 27 dic)
  }
  // Los últimos 60 segundos (pedido de Cote, 24 nov: «cuando ya vayan quedando los últimos 60 segundos (la suma), ya no
  // desplegar más el ranking ni mostrarlo en pantalla, para que podamos revelarlo al final»): la suma del tiempo que les
  // queda a los que siguen jugando
  const LATE_MS = 60000;
  const CROWD_ROLL_MS = 5500; // la «tómbola» del ganador de la Trivia
  const RANK_AFTER_MS = Number(process.env.DESAFIO_RANK_AFTER_MS) || 4000; // la tabla, 4 s después del ganador (como en ¿Quién quiere ser ganador?)
  const CROWD_HOLD_MS = 6000; // y después de detenerse, el ganador queda 6 s en pantalla y sale solo (Cote, 27 nov)
  // La Corona de Frida (un minuto por participante, no dos): los últimos 30 s, la misma proporción que en El Rosko
  const late = (w) => winnerOf(w) < 0 && w.players.reduce((t, c, i) => t + (active(c) ? liveRemaining(w, i) : 0), 0) <= (w.frida ? LATE_MS / 2 : LATE_MS);
  const rankDue = (w) => {
    if (winnerOf(w) >= 0 || late(w)) return false;
    const live = w.players.map((c, i) => (active(c) ? i : -1)).filter((i) => i >= 0);
    const plays = Array.isArray(w.plays) ? w.plays : [];
    return live.length > 0 && live.every((i) => (plays[i] || 0) >= RANK_EVERY);
  };
  // Si el ranking ya está en pantalla cuando se cumplen las 2 rondas, cuenta como mostrado
  function rankSeen(w) { if (w.rankShow && rankDue(w)) w.plays = []; }
  function remember(w) {
    w.history.push(JSON.stringify({ turn: w.turn, plays: Array.isArray(w.plays) ? w.plays : [], turnPlayed: !!w.turnPlayed, players: w.players.map((c, i) => ({ ...c, remainingMs: liveRemaining(w, i) })), ...(w.frida ? { extra: w.extra || null } : {}) }));
    if (w.history.length > 40) w.history.shift();
  }
  // ---------- Aviso entre turnos y revelación del final (Cote, 2 ene) ----------
  // w.aviso: «Se le acabó el tiempo a <nombre>» (kind 'tiempo', El Rosko y La Corona) o «¡<nombre> completó La Corona de Frida!»
  // (kind 'corona', con papelitos), con sus correctas e incorrectas y «¡Felicitaciones!». Mientras dura, el reloj del siguiente
  // no parte («Iniciar pregunta» espera) y, si era el último, el ganador tampoco se ve todavía. w.tercero (solo La Corona, con 3
  // concursantes): al terminar, primero el tercer lugar y después el ganador. Cada cambio se avisa solo a las pantallas (later).
  const avisoTimers = {};
  const avisoOn = (w) => !!w.aviso && Date.now() < w.aviso.at + w.aviso.ms;
  const avisoEnd = (w) => (avisoOn(w) ? w.aviso.at + w.aviso.ms : 0);
  const terceroOn = (w) => !!w.tercero && Date.now() >= w.tercero.at && Date.now() < w.tercero.at + w.tercero.ms;
  const hideWin = (w) => avisoOn(w) || (!!w.tercero && Date.now() < w.tercero.at + w.tercero.ms);
  function avisa(w, kind, c) {
    w.aviso = { kind, at: Date.now(), ms: kind === 'corona' ? CORONA_FULL_MS : AVISO_MS, name: c.name, place: placeOf(c.name), hits: count(c, 'hit'), misses: count(c, 'miss') };
    later(w);
  }
  // Terminó la partida de La Corona (hay ganador): el tercer lugar va primero, cuando termina el aviso
  function termina(w) {
    if (!w.frida || w.tercero || winnerOf(w) < 0 || w.players.length < 3) return;
    const order = w.players.map((c, i) => i).sort((a, b) => count(w.players[b], 'hit') - count(w.players[a], 'hit') || secs(w.players[b]) - secs(w.players[a]));
    const wi = winnerOf(w); const rest = order.filter((i) => i !== wi); const c = w.players[rest[rest.length - 1]];
    w.tercero = { at: Math.max(Date.now(), avisoEnd(w)), ms: TERCERO_MS, name: c.name, place: placeOf(c.name), hits: count(c, 'hit'), misses: count(c, 'miss'), left: Math.max(0, c.remainingMs) };
    later(w);
  }
  // Las pantallas se enteran solas cuando termina el aviso o el tercer lugar; si ahí aparece el ganador, se celebra
  function later(w) {
    clearTimeout(avisoTimers[w.id]);
    const now = Date.now();
    const next = [avisoEnd(w), w.tercero ? w.tercero.at : 0, w.tercero ? w.tercero.at + w.tercero.ms : 0].filter((t) => t > now).sort((a, b) => a - b)[0];
    if (!next) return;
    avisoTimers[w.id] = setTimeout(() => { if (!db.wheels[w.id]) return; crown(w); broadcast(w); later(w); }, next - now + 30);
  }
  // Gana quien acierta todas las letras de su rosko
  // Si nadie lo completa y todos terminaron, gana quien tiene más puntos: cada acierto suma 1 y cada 2 fallos
  // quitan 1 (pedido de Cote; un fallo suelto no resta). A igualdad de puntos, gana quien tiene menos fallos.
  // Con dos o más igualados hay empate, que el animador resuelve por sorteo en pantalla.
  const FLASH_MS = 1500; // aviso de «Incorrecto» / «pasa» en el GC
  const TIE_ROLL_MS = 6500; // lo que dura la tómbola
  const count = (c, what) => c.status.filter((x) => x === what).length;
  const score = (c) => (count(c, 'hit') - Math.floor(count(c, 'miss') / 2)) * 1000 - count(c, 'miss');
  const leaders = (w) => {
    if (w.players.length < 2 || w.players.some(active)) return [];
    const best = Math.max(...w.players.map(score));
    return w.players.map((c, i) => (score(c) === best ? i : -1)).filter((i) => i >= 0);
  };
  const tieRolling = (w) => !!w.tieWinner && Date.now() - w.tieWinner.at < TIE_ROLL_MS;
  // La Corona de Frida (Cote, 31 dic: «la persona que responde las cinco respuestas no gana inmediatamente. Le da paso a la
  // siguiente»; «el que hace más respuestas correctas gana»; «si las tres personas empatan, se hace otra pregunta para cada
  // uno»; si empatan dos, «Pregunta extra»): juegan todos su rosko; al terminar, gana quien tenga más correctas. Si hay
  // empate, cada empatado recibe una pregunta extra (w.extra.rounds); siguen empatados los que acertaron (si nadie acertó o
  // acertaron todos, siguen todos) y se repite hasta que quede uno. Sin tómbola.
  // Empate en correctas (Cote, 1 ene, diseño aprobado): gana quien tenga más tiempo guardado (en segundos enteros, como se ve
  // en el marcador). Si empatan también en tiempo, sigue la pregunta extra de antes (eso Cote no lo ha decidido todavía).
  const secs = (c) => Math.ceil(Math.max(0, c.remainingMs) / 1000);
  const byHits = (w) => { const best = Math.max(...w.players.map((c) => count(c, 'hit'))); return w.players.map((c, i) => (count(c, 'hit') === best ? i : -1)).filter((i) => i >= 0); };
  const fridaTied = (w) => {
    if (w.players.length < 2 || w.players.some(active)) return [];
    let ids = byHits(w);
    const most = Math.max(...ids.map((i) => secs(w.players[i])));
    ids = ids.filter((i) => secs(w.players[i]) === most);
    for (const r of ((w.extra || {}).rounds || [])) {
      if (ids.some((i) => !r.res[i])) break; // ronda a medias: siguen empatados
      const won = ids.filter((i) => r.res[i] === 'hit');
      if (won.length) ids = won;
    }
    return ids;
  };
  // La ronda extra en curso (la crea cuando hace falta) y a quién le toca la pregunta
  const extraNow = (w) => {
    const ids = fridaTied(w);
    if (ids.length < 2) return null;
    w.extra ||= { rounds: [], used: [] };
    let r = w.extra.rounds[w.extra.rounds.length - 1];
    if (!r || ids.every((i) => r.res[i])) {
      const used = new Set([...w.questions.flat().map((x) => x.a), ...w.extra.used]);
      const pool = FRIDA.BANK.filter((b) => !used.has(b.a));
      const qs = {};
      for (const i of ids) {
        const from = pool.length ? pool : FRIDA.BANK.slice();
        const b = from.splice(crypto.randomInt(from.length), 1)[0];
        w.extra.used.push(b.a);
        qs[i] = { q: `${b.contains ? 'Contiene la' : 'Con la'} ${b.letter}: ${b.q}`, a: b.a };
      }
      r = { ids, qs, res: {} };
      w.extra.rounds.push(r);
    }
    const turn = r.ids.find((i) => !r.res[i]);
    return { n: w.extra.rounds.length, ids: r.ids, turn, q: r.qs[turn], res: r.res };
  };
  const winnerOf = (w) => {
    if (w.frida) { const ids = fridaTied(w); return ids.length === 1 ? ids[0] : -1; }
    const full = w.players.findIndex((c) => c.status.every((x) => x === 'hit'));
    if (full >= 0) return full;
    const top = leaders(w);
    if (top.length === 1) return top[0];
    if (top.length > 1 && w.tieWinner && top.includes(w.tieWinner.index) && !tieRolling(w)) return w.tieWinner.index;
    return -1;
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // ---------- Rosko en línea ----------
  // El público juega la misma pregunta desde su celular, eligiendo entre 3 alternativas. Vale más responder rápido.
  // La respuesta correcta solo se conoce cuando la letra se resuelve en el escenario (acierto o fallo).
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const crowdOf = (w) => (w.crowd ||= { opts: {}, ans: {}, shown: {}, last: '', winner: null });
  const liveKey = (w) => (w.runningSince && active(w.players[w.turn]) ? `${w.turn}:${w.players[w.turn].current}` : '');
  const answerOf = (w, key) => { const [p, l] = key.split(':').map(Number); return ((w.questions[p] || [])[l] || {}).a || ''; };
  // Las 3 alternativas de una pregunta: la correcta y dos falsas del mismo tipo
  function optionsFor(w, key) {
    const cr = crowdOf(w);
    if (cr.opts[key]) return cr.opts[key];
    const right = answerOf(w, key);
    if (!right) return null;
    const ch = w.letters[Number(key.split(':')[1])];
    const used = new Set([norm(right)]);
    // Primero las alternativas escritas para esa respuesta (mismo tipo y misma letra); si la pregunta
    // la escribió el moderador y no las tiene, se completa con respuestas del banco de la misma letra.
    const nWrong = w.frida ? 3 : 2; // La Corona de Frida: cuatro alternativas (Cote, 1 ene); El Rosko, tres
    const wrong = ((w.frida ? FRIDA.ALTS : ALTERNATIVES)[right] || []).filter((x) => !used.has(norm(x)) && used.add(norm(x))).slice(0, nWrong);
    const bk = w.frida ? FRIDA.BANK : BANK;
    for (const b of [...shuffle(bk.filter((x) => x.letter === ch)), ...shuffle(bk.filter((x) => x.letter !== ch))]) {
      if (wrong.length >= nWrong) break;
      if (used.has(norm(b.a))) continue;
      used.add(norm(b.a));
      wrong.push(b.a);
    }
    cr.opts[key] = shuffle([right, ...wrong]);
    return cr.opts[key];
  }
  const points = (ms) => Math.max(40, Math.round(100 - (ms / 1000) * 6)); // 100 al instante, baja 6 por segundo, mínimo 40
  const solvedKeys = (w) => {
    const out = {};
    w.players.forEach((c, p) => c.status.forEach((st, l) => { if (st === 'hit' || st === 'miss') out[`${p}:${l}`] = answerOf(w, `${p}:${l}`); }));
    return out;
  };
  // La tabla se calcula una sola vez por cada novedad del escenario y se comparte con todos los celulares:
  // con 150 personas, al resolverse una letra son 150 consultas seguidas y antes cada una la recalculaba entera.
  const rankCache = {}; // id del rosko -> { table, place: token -> puesto }
  const fresh = (w) => { delete rankCache[w.id]; };
  function standings(w) {
    if (rankCache[w.id]) return rankCache[w.id].table;
    const solved = solvedKeys(w);
    const tot = {};
    for (const [key, by] of Object.entries(crowdOf(w).ans)) {
      const done = key in solved;
      for (const [token, r] of Object.entries(by)) {
        const t = (tot[token] ||= { token, name: r.name, score: 0, hits: 0, answered: 0 });
        t.answered++;
        if (done && (r.ok === undefined ? norm(r.text) === norm(solved[key]) : r.ok)) { t.score += points(r.ms); t.hits++; }
      }
    }
    const table = Object.values(tot).sort((a, b) => b.score - a.score || b.hits - a.hits);
    rankCache[w.id] = { table, place: new Map(table.map((t, i) => [t.token, i])), top: table.filter((t) => t.score > 0).slice(0, 5).map((t) => ({ name: t.name, score: t.score })) };
    return table;
  }

  // El ganador de El Rosko ya es un hecho apenas aparece (pedido de Cote, 27 nov: «quitar aceptar el ganador; el ganador
  // no hay que aceptarlo, ya es un hecho»): queda aceptado solo y en ese momento parte la celebración (cortina y confeti
  // en el GC; las luces y la canción, con el momento «rosko_ganador» en la suite de Code 4). Una sola vez por ganador.
  function crown(w, quiet) {
    if (winnerOf(w) < 0 || w.winAccepted || hideWin(w)) return false; // con el aviso o el tercer lugar en pantalla, el ganador espera (later)
    w.winAccepted = true; w.winAcceptedAt = Date.now();
    if (quiet) return true;
    festejo('final');
    require('./momentos.js').emit('rosko_ganador'); require('./momentos.js').emitLater('premio_entrega', 9000);
    // tras un desempate, la pantalla vuelve al rosko cuando ya se vio el resultado de la tómbola
    if (db.stage === 'sorteo') setTimeout(() => { if (db.stage === 'sorteo' && db.wheels[w.id] && winnerOf(w) >= 0) { setStage('rueda'); broadcast(w); } }, 4000);
    return true;
  }

  function act(w, action, b) {
    const c = w.players[w.turn];
    clearTimeout(resumeTimers[w.id]); // cualquier botón del panel manda sobre la vuelta sola del reloj (La Corona)
    if (winnerOf(w) >= 0 && ['hit', 'miss', 'pass', 'start', 'turn'].includes(action)) return 'La partida terminó: alguien completó el rosko';
    switch (action) {
      // La Corona de Frida: la pregunta extra del desempate, Correcta o Incorrecta para el empatado que le toca
      case 'xhit':
      case 'xmiss': {
        const x = w.frida ? extraNow(w) : null;
        if (!x || x.turn == null) return 'No hay una pregunta extra en juego';
        remember(w);
        w.extra.rounds[w.extra.rounds.length - 1].res[x.turn] = action === 'xhit' ? 'hit' : 'miss';
        require('./momentos.js').emit(action === 'xhit' ? 'rosko_correcta' : 'rosko_incorrecta');
        if (winnerOf(w) < 0) extraNow(w); // sigue el empate: la ronda que viene queda lista
        return null;
      }
      case 'hit':
      case 'miss':
      case 'pass': {
        if (!OPEN(c.status[c.current])) return 'Esa letra ya está resuelta';
        remember(w);
        // Al acertar, la respuesta se revela al público durante unos segundos
        const solved = ((w.questions[w.turn] || [])[c.current] || {}).a;
        // La Corona de Frida (Cote, 1 ene, diseño aprobado): «La respuesta no se muestra»: la alternativa elegida se pone verde
        // (correcta) o roja (incorrecta); con «Pasa», «PASA» grande. Queda 3 s en pantalla con la corona y la pregunta (w.result)
        const key = `${w.turn}:${c.current}`;
        const opts = w.frida ? optionsFor(w, key) || [] : [];
        const pk = Number.isInteger(b.pick) && b.pick >= 0 && b.pick < opts.length ? b.pick : -1;
        if (w.frida) w.result = { at: Date.now(), kind: action, turn: w.turn, li: c.current, q: ((w.questions[w.turn] || [])[c.current] || {}).q || '', options: opts,
          pick: action === 'hit' ? opts.indexOf(solved) : action === 'miss' && pk >= 0 && opts[pk] !== solved ? pk : -1 };
        w.reveal = action === 'hit' && solved && !w.frida ? { letter: w.letters[c.current], answer: solved, at: Date.now() } : null;
        // Aviso en el centro del GC (pedido de Cote): «Incorrecto» con la respuesta correcta, o «<concursante> pasa», 1,5 s
        w.flash = action === 'miss' ? { kind: 'miss', letter: w.letters[c.current], answer: w.frida ? '' : solved || '', at: Date.now() }
          : action === 'pass' ? { kind: 'pass', name: c.name, letter: w.letters[c.current], at: Date.now() } : null;
        c.status[c.current] = action;
        const more = nextLetter(c);
        // La Corona: con «Correcta» el reloj se detiene mientras se ve la alternativa en verde y sigue solo a los 3 s con la
        // letra siguiente (así el concursante no pierde tiempo); «Iniciar pregunta» también la adelanta
        if (w.frida && action === 'hit' && more) {
          settle(w);
          const r = w.result;
          resumeTimers[w.id] = setTimeout(() => {
            if (!db.wheels[w.id] || w.result !== r || w.runningSince || w.rankShow || winnerOf(w) >= 0 || rankDue(w) || !active(w.players[w.turn])) return;
            run(w); if (w.runningSince) { w.onScreen = true; w.turnPlayed = true; require('./momentos.js').emit('rosko_pregunta'); }
            broadcast(w);
          }, CORONA_RESULT_MS);
          return null;
        }
        if (!more) {
          settle(w); w.onScreen = false; w.ready = false;
          // La Corona: completó las cinco (Cote, 2 ene: «tienes que hacer una celebración, tirar papelitos… Completó la corona de
          // Frida… Y luego, felicitaciones… El turno de María José López»): aviso con papelitos y después sigue el siguiente
          if (w.frida && c.status.every((x) => x === 'hit')) { avisa(w, 'corona', c); festejo(); }
          if (winnerOf(w) < 0) passTurn(w);
        } // terminó su rosko; si lo completó, la partida se detiene
        else if (action !== 'hit') { settle(w); w.onScreen = false; w.ready = false; passTurn(w); } // fallo o paso: el reloj se detiene siempre y sigue otro, si queda alguno
        // (pedido de Cote: con un fallo o un paso el rosko sale al instante del GC y queda solo el marcador, hasta la próxima pregunta)
        return null;
      }
      // Ganador del público como en El Festival (Cote, 27 dic: «mostrar el tercer lugar, luego el segundo y luego el gran
      // ganador. Con papelitos»): cada toque revela un lugar y el último, al ganador (tómbola solo si hay empate arriba).
      // Sin puntos no hay ganador, pero se puede seguir: queda anotado que nadie sumó (pedido de Cote: el paso es obligatorio)
      case 'crowdwin': {
        const r = crowdStep(crowdOf(w), standings(w).filter((t) => t.score > 0), standings(w).length, { rollMs: CROWD_ROLL_MS, extra: { holdMs: CROWD_HOLD_MS } });
        if (r !== 'place' && r !== 'winner') return r;
        w.rankShow = false; // el ranking se recoge para que se vean los lugares y el ganador; vuelve después del ganador
        return null;
      }
      case 'acceptwin': // ya no hay botón (Cote, 27 nov: el ganador es un hecho); queda por compatibilidad con paneles viejos
        if (winnerOf(w) < 0) return 'Todavía nadie completó el rosko';
        crown(w);
        return null;
      case 'start':
        if (w.players.length < MIN_JUGADORES) return { status: 409, error: minDos(w.players.length) }; // mínimo 2 (Cote, 2 ene: «Sí, a los dos»)
        if (avisoOn(w)) return `Espera un momento: se está mostrando ${w.aviso.kind === 'corona' ? `que ${w.aviso.name} completó La Corona de Frida` : `que se le acabó el tiempo a ${w.aviso.name}`}`;
        if (rankDue(w)) return 'Terminaron 2 rondas: primero despliega el ranking de la Trivia en pantalla';
        run(w); if (w.runningSince) { w.ready = false; w.onScreen = true; w.rankShow = false; w.turnPlayed = true; } return null; // «Iniciar pregunta»: el rosko vuelve al GC
      case 'show': { // botón «Rosko en pantalla» (sin correr el tiempo)
        if (b.on !== false && avisoOn(w)) return `Espera un momento: se está mostrando el aviso de ${w.aviso.name}`;
        if (b.on !== false && rankDue(w)) return 'Terminaron 2 rondas: primero despliega el ranking de la Trivia en pantalla';
        w.onScreen = b.on !== false; w.ready = false;
        // Pedido de Cote: si en 6 s no se inicia la pregunta, el rosko sale solo de pantalla y hay que volver a apretarlo
        clearTimeout(showTimers[w.id]);
        if (w.onScreen) {
          const at = w.onScreenAt = Date.now();
          showTimers[w.id] = setTimeout(() => { if (db.wheels[w.id] && w.onScreen && !w.runningSince && w.onScreenAt === at) { w.onScreen = false; w.ready = true; broadcast(w); require('./momentos.js').emit('rosko_pantalla_fin'); } }, SHOW_MS);
        }
        return null;
      }
      case 'rank':
        if (b.on !== false && late(w)) return 'Quedan menos de 60 segundos en total: el ranking de la Trivia se revela al final';
        w.rankShow = b.on !== false; if (w.rankShow) w.plays = []; return null; // botón «Desplegar ranking»: top 10 de la Trivia en pantalla y en el GC (cuenta 2 rondas de nuevo)
      case 'pause': settle(w); return null;
      case 'turn': remember(w); settle(w); w.result = null; w.aviso = null; w.onScreen = false; w.ready = false; endTurn(w); w.turn = (w.turn + 1) % w.players.length; return null;
      case 'select': // Cote (12 dic): un toque sin querer en la rueda del panel saltó las letras hasta la Q («no debería existir
        // esa opción»). El panel ya no deja tocar la rueda y aquí se rechaza también para los paneles abiertos de antes.
        return 'Elegir la letra tocando la rueda ya no existe: para corregir usa «⬅️ Un paso atrás»';
      case 'undo': {
        const last = w.history.pop();
        if (!last) return 'No hay nada que deshacer';
        settle(w);
        Object.assign(w, JSON.parse(last));
        w.reveal = null; w.flash = null; w.result = null; w.winAccepted = false; w.tieWinner = null; w.ready = false; w.aviso = null; w.tercero = null;
        return null;
      }
      // «Reiniciar» también trae preguntas nuevas del banco (Cote, 27 dic: «El juego tiene que ir refrescando sus preguntas cada vez
      // que se juega»): las menos usadas, así no repite las que se acaban de jugar (`b.mismas`: «Preguntas nuevas» ya las eligió)
      case 'reset': settle(w); w.aviso = null; w.tercero = null; if (w.frida) w.extra = null; if (w.bank && !(b && b.mismas)) { w.questions = pickQuestions(w.letters, w.players.length, w.bank.cats, w.bank.levels, w.frida); w.crowd = null; } w.resetAt = Date.now(); w.rankOk = false; w.onScreen = false; w.ready = false; if (w.crowd) { w.crowd.ans = {}; w.crowd.shown = {}; w.crowd.winner = null; w.crowd.podium = null; } w.winAccepted = false; w.tieWinner = null; w.history = []; w.turn = 0; w.plays = []; w.turnPlayed = false; w.reveal = null; w.result = null; w.players = freshPlayers(w); return null;
      default: return 'Acción desconocida';
    }
  }

  const extraPub = (w) => {
    const x = winnerOf(w) < 0 ? extraNow(w) : null;
    if (!x) return null;
    return { n: x.n, names: x.ids.map((i) => w.players[i].name), turn: x.turn, name: w.players[x.turn].name, place: placeOf(w.players[x.turn].name), q: x.q.q, done: x.ids.filter((i) => x.res[i]).map((i) => ({ name: w.players[i].name, ok: x.res[i] === 'hit' })) };
  };
  // la respuesta de la pregunta extra: solo para el panel (respuestas de /act y GET del moderador)
  const extraAns = (w) => { const x = w.frida && winnerOf(w) < 0 ? extraNow(w) : null; return x ? x.q.a : ''; };
  const enJuego = (w) => w.players.some(active) && winnerOf(w) < 0
    && !!(w.runningSince || w.turnPlayed || w.players.some((c) => c.status.some((x) => x !== 'pending')));
  const publicState = (w) => ({
    id: w.id, name: w.name, letters: w.letters, seconds: w.seconds, turn: w.turn, runningSince: w.runningSince, now: Date.now(),
    onScreen: !!(w.onScreen || w.runningSince), // el rosko se ve en el GC (con el tiempo corriendo o con el botón «Rosko en pantalla»)
    // El rosko salió solo del GC a los 6 s sin iniciar la pregunta: «Iniciar pregunta» sigue disponible (Cote, 11 dic, P3: «Sí, claro»)
    ready: !!(w.ready && !w.onScreen && !w.runningSince),
    // El rosko en el GC de OBS: solo desde «Iniciar pregunta» o «Rosko en pantalla»; con Pasa, Incorrecta, reloj agotado o
    // cambio de turno sale al instante y queda el marcador (Cote, 13 dic, Frida: «Hoy el rosco no dejaba de estar en pantalla…
    // después de pasar, el rosco desaparece de pantalla»). Entre el 11 y el 13 dic quedaba fijo toda la partida (pedido del 10 dic).
    onGC: !!(w.onScreen || w.runningSince),
    finished: !w.players.some(active), canUndo: w.history.length > 0,
    // Aviso entre turnos y tercer lugar (Cote, 2 ene): mientras se ven, el ganador todavía no
    aviso: avisoOn(w) ? { ...w.aviso, next: (w.players[w.turn] || {}).name !== w.aviso.name && active(w.players[w.turn] || { status: [] }) ? w.players[w.turn].name : '' } : null,
    ...(w.frida ? { tercero: terceroOn(w) ? w.tercero : null } : {}),
    winner: winnerOf(w) >= 0 && !hideWin(w) ? { name: w.players[winnerOf(w)].name, place: placeOf(w.players[winnerOf(w)].name), full: !w.frida && w.players[winnerOf(w)].status.every((x) => x === 'hit'), // (en La Corona de Frida completar no gana: gana quien tiene más correctas)
      ...(w.frida && byHits(w).length > 1 && !(w.extra && w.extra.rounds.length) ? { byTime: true } : {}), // empate en correctas: ganó por más tiempo guardado
      hits: count(w.players[winnerOf(w)], 'hit'), misses: count(w.players[winnerOf(w)], 'miss'), byDraw: !w.frida && leaders(w).length > 1, ...(w.frida && w.extra && w.extra.rounds.length ? { byExtra: true } : {}) } : null,
    // Empate pendiente: nombres de los igualados (mientras no se haya sorteado) y si la tómbola está girando
    tie: !w.frida && winnerOf(w) < 0 && !avisoOn(w) && leaders(w).length > 1 ? { names: leaders(w).map((i) => w.players[i].name), rolling: tieRolling(w) } : null,
    // La Corona de Frida: el desempate con pregunta extra (el enunciado; la respuesta solo va al panel, en extraAns)
    ...(w.frida ? { frida: true, extra: avisoOn(w) ? null : extraPub(w), result: w.result && Date.now() - w.result.at < CORONA_RESULT_MS ? { ...w.result, ms: CORONA_RESULT_MS } : null } : {}),
    wonAt: w.wonAt || 0,
    winAccepted: winnerOf(w) >= 0 && !!w.winAccepted, winAcceptedAt: w.winAcceptedAt || 0,
    reveal: w.reveal && Date.now() - w.reveal.at < REVEAL_MS ? w.reveal : null,
    flash: w.flash && Date.now() - w.flash.at < FLASH_MS ? w.flash : null,
    // Al público va solo el enunciado de la letra en juego; la respuesta nunca sale del panel del moderador
    // y solo mientras su reloj está corriendo.
    question: w.runningSince && active(w.players[w.turn]) ? ((w.questions[w.turn] || [])[w.players[w.turn].current] || {}).q || '' : '',
    // Rosko en línea: alternativas de la pregunta en juego, respuestas de las letras ya resueltas y ganador del público
    crowd: liveKey(w) && optionsFor(w, liveKey(w)) ? { key: liveKey(w), options: optionsFor(w, liveKey(w)) } : null,
    crowdSolved: solvedKeys(w),
    crowdWinner: (w.crowd || {}).winner || null, crowdPodium: podiumView(w.crowd),
    // Ranking de la Trivia del Rosko desplegado (pedido de Cote): los 10 primeros puestos, en pantalla y en el GC
    rank: w.rankShow ? standings(w).filter((t) => t.score > 0).slice(0, 10).map((t) => ({ name: t.name, score: t.score, hits: t.hits })) : null,
    rankPlayers: w.rankShow ? standings(w).length : 0,
    // Ranking obligatorio cada 2 rondas (pedido de Cote): hay que desplegarlo antes de la próxima pregunta
    rankDue: rankDue(w), rankEvery: RANK_EVERY, rankLate: late(w),
    // «Desplegar ranking» solo una vez completadas 2 rondas (Cote, 27 dic: «tiene que aparecer una vez que se completaron dos rondas»)
    rankReady: !!(w.rankOk || rankDue(w) || w.rankShow),
    players: w.players.map((c) => ({
      name: c.name, place: placeOf(c.name), status: c.status, current: c.current, remainingMs: c.remainingMs, active: active(c),
      hits: c.status.filter((x) => x === 'hit').length, misses: c.status.filter((x) => x === 'miss').length,
    })),
  });
  function broadcast(w) {
    // Desde cuándo hay ganador: a los 6 s el GC recoge la felicitación abajo
    if (winnerOf(w) >= 0) { if (!hideWin(w)) w.wonAt ||= Date.now(); } else w.wonAt = null;
    fresh(w); // cambió algo en el escenario: la tabla del público se vuelve a calcular en la próxima consulta
    // Desde cuándo está a la vista la pregunta en juego: de ahí sale el puntaje por rapidez
    { const cr = crowdOf(w); const k = liveKey(w); if (k && cr.last !== k) cr.shown[k] = Date.now(); cr.last = k; }
    save();
    const msg = `data: ${JSON.stringify(publicState(w))}\n\n`;
    for (const res of clients[w.id] || []) res.write(msg);
  }
  const find = (req, res) => { const w = db.wheels[req.params.id]; if (!w) fail(res, 404, 'Ese rosko no existe o fue eliminado'); return w; };

  // ---------- API ----------
  app.use('/api/wheels', (req, res, next) => ((req.method === 'GET' && /^\/[^/]+\/(events|ranking)$/.test(req.path)) || /^\/[^/]+\/crowd$/.test(req.path) ? next() : requireAdmin(req, res, next)));

  // Ranking completo de la Trivia del Rosko (pedido de Cote: la pantalla vertical muestra a todos los que juegan, con páginas).
  // Aparte del estado en vivo, para no cargar a los celulares con la lista entera; la pantalla lo pide cada pocos segundos.
  app.get('/api/wheels/:id/ranking', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    const table = standings(w);
    // Antes de empezar (pedido de Cote): todos los que están en la sala, para mostrar la cantidad de gente con sus nombres
    const sala = Object.values(db.sessions || {})[0];
    const people = sala ? Object.values(sala.players || {}).map((x) => x.name).filter(Boolean).slice(0, 600) : [];
    res.json({ players: table.length, final: !!((w.crowd || {}).winner || winnerOf(w) >= 0), list: table.slice(0, 400).map((t) => ({ name: t.name, score: t.score })), people });
  });

  // Rosko en línea: puntaje y puesto de una persona del público, y lo que ya respondió
  app.get('/api/wheels/:id/crowd', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    const token = String(req.query.token || '');
    if (!findPlayer(String(req.query.sid || ''), token)) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const table = standings(w);
    const rank = rankCache[w.id];
    const i = rank.place.has(token) ? rank.place.get(token) : -1;
    const mine = {};
    // A quien ya respondió se le dice de inmediato si acertó (su alternativa queda verde o roja)
    for (const [key, by] of Object.entries(crowdOf(w).ans)) { const r = by[token]; if (r) mine[key] = { text: r.text, ok: r.ok === undefined ? norm(r.text) === norm(answerOf(w, key)) : r.ok }; }
    res.json({ top: rank.top, players: table.length, me: i >= 0 ? { score: table[i].score, hits: table[i].hits, answered: table[i].answered, rank: i + 1 } : null, mine });
  });
  // Una respuesta por pregunta, solo mientras está en juego en el escenario
  app.post('/api/wheels/:id/crowd', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    const b = req.body || {};
    const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const key = liveKey(w);
    if (!key || key !== String(b.key)) return fail(res, 409, 'Esa pregunta ya se resolvió');
    const options = optionsFor(w, key) || [];
    const text = options.find((o) => o === b.choice);
    if (!text) return fail(res, 400, 'Elige una de las alternativas');
    const cr = crowdOf(w);
    const by = (cr.ans[key] ||= {});
    if (by[token]) return fail(res, 409, 'Ya respondiste esta pregunta');
    const ok = norm(text) === norm(answerOf(w, key)); // se decide una vez, al responder
    by[token] = { text, name: pl.name, ok, ms: Math.max(0, Date.now() - (cr.shown[key] || Date.now())) };
    save();
    res.json({ ok: true, correct: ok });
  });

  app.get('/api/wheels', (_req, res) => {
    res.json(Object.values(db.wheels).sort((a, b) => b.created - a.created)
      .map((w) => ({ id: w.id, name: w.name, players: w.setup.players, seconds: w.seconds, letters: w.letters.length, created: w.created })));
  });

  app.post('/api/wheels', (req, res) => {
    // Un rosko nuevo no se carga encima de uno en juego (Frida, 27 dic: el nuevo partía desde la A en el panel y la pantalla
    // quedaba pegada en el viejo hasta cerrar la sala; Cote: «la idea es que no se vuelva a trabar»). Para salir de El Rosko
    // se elige otro juego (eso lo cierra)
    if (api.inPlay()) return fail(res, 409, `${Object.values(db.wheels).some((x) => x.frida) ? 'La Corona de Frida' : 'El Rosko'} ya está en juego: termina esa partida o elige otro juego para cerrarla`);
    // Uno solo a la vez: al cargar uno nuevo, los anteriores (sin empezar o terminados) se borran y las pantallas pasan solas al
    // nuevo (consejo KRB, 27 dic: con un doble toque y mala señal, la pantalla tomaba el primero y el panel el segundo)
    api.clear();
    const b = req.body || {};
    const frida = b.frida === true; // La Corona de Frida: letras F-R-I-D-A y su banco propio
    const letters = [...new Set([...(frida ? FRIDA.LETTERS : str(b.letters, 40, LETTERS)).toUpperCase()].filter((ch) => /\p{L}/u.test(ch)))];
    if (letters.length < 5) return fail(res, 400, 'El rosko necesita al menos 5 letras');
    const players = (Array.isArray(b.players) ? b.players : []).map((x) => str(x, 50).toLocaleUpperCase('es')).filter(Boolean).slice(0, 4);
    // Mínimo 2 participantes (Cote, 2 ene, a «El Rosko y La Corona todavía parten con una persona. ¿Les ponemos el mismo mínimo
    // de dos?»: «Sí, a los dos»; como en El Festival: «si es multijugador, no puede ser monojugador»): con menos de 2 no se carga
    if (players.length < MIN_JUGADORES) return fail(res, 409, minDos(players.length));
    // Preguntas: del banco (por defecto) o escritas por el moderador, una por letra { q, a }
    const bank = frida ? { cats: ['f', 'mx'], levels: ['f'] } : b.source === 'own' ? null : { cats: keep(b.cats, ['g', 'm', 'a'], ['g', 'm', 'a']), levels: keep(b.levels, ['f', 'm'], ['f', 'm']) };
    const questions = bank ? pickQuestions(letters, players.length, bank.cats, bank.levels, frida) : players.map((_, pi) => letters.map((ch) => {
      const item = ((Array.isArray(b.questions) && b.questions[pi]) || {})[ch] || {};
      return { q: str(item.q, 300), a: str(item.a, 80) };
    }));
    const w = {
      id: newId(), name: frida ? FRIDA.NAME : str(b.name, 50, 'El Rosko'), created: Date.now(), letters, seconds: clamp(b.seconds, envMs('ROSKO_MIN_SECONDS', 20), 900, frida ? CORONA_SECONDS : 120), // La Corona de Frida: un minuto por participante
      setup: { players }, bank, questions, turn: 0, runningSince: null, history: [], ...(frida ? { frida: true } : {}),
    };
    w.players = freshPlayers(w);
    db.wheels[w.id] = w;
    setStage('rueda'); // al crear un rosko, la pantalla de OBS pasa sola a mostrarlo
    save();
    res.json({ id: w.id });
  });

  app.get('/api/wheels/:id', (req, res) => { const w = find(req, res); if (w) res.json({ ...publicState(w), questions: w.questions, fromBank: !!w.bank, ...(w.frida ? { extraAns: extraAns(w) } : {}) }); });

  // Cambia todas las preguntas por otras del banco y reinicia la rueda
  app.post('/api/wheels/:id/newquestions', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    if (!w.bank) return fail(res, 400, 'Este rosco usa preguntas escritas a mano');
    w.questions = pickQuestions(w.letters, w.players.length, w.bank.cats, w.bank.levels, w.frida);
    w.crowd = null; // preguntas nuevas: alternativas y respuestas del público parten de cero
    act(w, 'reset', { mismas: true });
    broadcast(w);
    res.json({ ok: true });
  });

  app.delete('/api/wheels/:id', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    settle(w);
    for (const c of clients[w.id] || []) { c.write('data: {"closed":true}\n\n'); c.end(); }
    delete clients[w.id];
    delete db.wheels[w.id];
    save();
    res.json({ ok: true });
  });

  app.post('/api/wheels/:id/act', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    if (db.stage === 'qr') setStage('rueda'); // cualquier acción del rosko retira el QR a pantalla completa
    rankSeen(w);
    const had = winnerOf(w) >= 0; const hadCrowd = !!((w.crowd || {}).winner);
    const wasOn = !!w.onScreen;
    const error = act(w, String((req.body || {}).action), req.body || {});
    // Luces (lista acordada con Code 4): el momento de cada botón del panel
    if (!error) {
      const act2 = String((req.body || {}).action); const on = (req.body || {}).on !== false;
      // el rosko entra o sale de pantalla con su botón o con «Cambiar turno» (cámaras del demo)
      const name = { start: 'rosko_pregunta', hit: 'rosko_correcta', miss: 'rosko_incorrecta', pass: 'rosko_pasa' }[act2] || (act2 === 'rank' ? (on ? 'rosko_ranking' : 'rosko_ranking_fin') : '')
        || (act2 === 'show' ? (on ? 'rosko_pantalla' : 'rosko_pantalla_fin') : '') || (act2 === 'turn' && wasOn ? 'rosko_pantalla_fin' : '');
      if (act2 === 'start' && !w.runningSince) { /* no partió (sin letras): nada */ } else if (name) require('./momentos.js').emit(name);
      if (act2 === 'crowdwin' && !hadCrowd && (w.crowd || {}).winner && !w.crowd.winner.none) { // luces: la tómbola (si hay empate) y el ganador
        const ms = w.crowd.winner.rollMs || 0;
        if (ms) require('./momentos.js').emit('tombola_gira');
        setTimeout(() => { require('./momentos.js').emit('trivia_ganador'); require('./momentos.js').emitLater('premio_entrega', 9000); }, ms);
      }
    }
    rankSeen(w);
    if (error) return fail(res, error.status || 400, error.error || error); // { status: 409, error } para el mínimo de 2
    // Confeti en el GC cuando aparece el ganador de El Rosko o el de la Trivia (pedido de Cote, 23 nov)
    const cw = (w.crowd || {}).winner;
    termina(w); // La Corona: terminó la partida → primero el tercer lugar (después del aviso, si hay)
    if (!had) crown(w); else crown(w, true); // apareció el ganador: celebración al tiro (si ya estaba, solo queda aceptado; con aviso o tercer lugar, después)
    if (!hadCrowd && cw && !cw.none) {
      setTimeout(festejo, cw.rollMs || 0); // el de la Trivia, al revelarlo (con empate, cuando la tómbola se detiene)
      // y después del ganador, la tabla de posiciones (Cote, 27 dic: primero los lugares y el ganador; la tabla, después)
      setTimeout(() => { if ((w.crowd || {}).winner === cw) { w.rankShow = true; broadcast(w); save(); } }, (cw.rollMs || 0) + RANK_AFTER_MS);
    }
    broadcast(w);
    // El estado completo en la respuesta: el panel del iPad se dibuja al instante, sin volver a leer (pedido de Cote, 21 nov)
    res.json({ ok: true, ...publicState(w), questions: w.questions, fromBank: !!w.bank, ...(w.frida ? { extraAns: extraAns(w) } : {}) });
  });

  // Desempate por sorteo: la tómbola de la pantalla elige entre los concursantes igualados
  app.post('/api/wheels/:id/tiebreak', (req, res) => {
    const w = find(req, res);
    if (!w) return;
    if (winnerOf(w) >= 0) return fail(res, 400, 'Ya hay un ganador');
    if (w.frida) return fail(res, 400, 'En La Corona de Frida el empate se define con una pregunta extra');
    const top = leaders(w);
    if (top.length < 2) return fail(res, 400, 'No hay un empate que resolver');
    if (tieRolling(w)) return fail(res, 400, 'Espera a que termine el sorteo en curso');
    const index = top[crypto.randomInt(top.length)];
    const names = top.map((i) => w.players[i].name);
    const parade = [];
    while (parade.length < 16) parade.push(...shuffle([...names]));
    const at = Date.now();
    w.tieWinner = { index, at };
    db.raffle ||= { picked: [], roll: null };
    db.raffle.tie = { winner: w.players[index].name, names: parade, at, tied: top.length, game: 'rosco' };
    db.raffle.mode = 'tie';
    setStage('sorteo');
    broadcast(w);
    setTimeout(() => { crown(w); broadcast(w); }, TIE_ROLL_MS + 200);
    require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', TIE_ROLL_MS); // al terminar la tómbola, el panel recibe al ganador
    res.json({ ok: true });
  });

  // Ruedas abiertas: a ellas lleva el enlace fijo del público (sin sesión de moderador)
  app.get('/api/wheel-current', (_req, res) => {
    res.json({ wheels: Object.values(db.wheels).sort((a, b) => b.created - a.created).map((w) => ({ id: w.id, name: w.name, ...(w.frida ? { frida: true } : {}) })) });
  });

  app.get('/api/wheels/:id/events', (req, res) => {
    const w = db.wheels[req.params.id];
    if (!w) return fail(res, 404, 'Ese rosko no existe o fue eliminado');
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify(publicState(w))}\n\n`);
    (clients[w.id] ||= new Set()).add(res);
    const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); clients[w.id]?.delete(res); });
    return undefined;
  });

  api.refresh = () => Object.values(db.wheels).forEach(broadcast);
  // ¿Hay un rosko en juego? (empezó, alguien sigue jugando y todavía no hay ganador). Mientras lo hay, la pantalla
  // queda en El Rosko aunque se apriete otra cosa (pedido de Cote, tras sacarlo de pantalla sin querer con un botón del bingo)
  api.inPlay = () => Object.values(db.wheels).some((w) => (w.players && w.players.some(active) && winnerOf(w) < 0
    && (w.runningSince || w.players.some((c) => c.status.some((x) => x !== 'pending')))) || (!!w.frida && !!w.players && fridaTied(w).length > 1)); // La Corona de Frida: también durante la pregunta extra
  // ¿Ya se cargó un rosko (o La Corona) después de t, con concursantes que siguen y sin ganador? (3.ª revisión, 2 ene: con el
  // juego ya cargado, la llave del QR del animador sumaba a alguien al sorteo pero no al juego: «¡Estás dentro!» sin jugar)
  api.cargadoDesde = (t) => Object.values(db.wheels).some((w) => w.created > t && w.players && w.players.length && w.players.some(active) && winnerOf(w) < 0);
  // La Corona de Frida en juego (para el aviso «¿Seguro que quieres salir del juego?» del menú)
  api.fridaEnJuego = () => Object.values(db.wheels).some((w) => !!w.frida && w.players && ((w.players.some(active) && winnerOf(w) < 0) || fridaTied(w).length > 1));
  // Borra roscos: todos, o solo los creados antes de cierta fecha. Corta sus conexiones y relojes.
  api.clear = (before = Infinity) => {
    let removed = 0;
    for (const w of Object.values(db.wheels)) {
      if (w.created >= before) continue;
      clearTimeout(timers[w.id]); (warns[w.id] || []).forEach(clearTimeout); delete warns[w.id];
      for (const res of clients[w.id] || []) res.end();
      delete clients[w.id];
      delete db.wheels[w.id];
      removed++;
    }
    return removed;
  };
  // Sala simulada (pedido de Cote, 23 nov): la pregunta del público que está en juego ahora, con su respuesta, para que las
  // personas virtuales contesten como el público (la respuesta nunca sale del servidor)
  api.crowdNow = () => {
    const w = Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0];
    if (!w) return null;
    const key = liveKey(w);
    const options = key ? optionsFor(w, key) : null;
    return key && options ? { id: w.id, key, options, answer: answerOf(w, key) } : null;
  };
  return api;
};
