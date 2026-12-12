// Sorteo de concursantes: elige al azar, entre las personas que se han unido al bingo,
// a quienes pasarán a jugar El Rosko. El sorteo se ve en la pantalla de OBS.
const crypto = require('crypto');

const ROLL_MS = 6500; // cuánto dura la animación antes de revelar el nombre
const MAX_PICKS = 4; // un rosko admite hasta 4 concursantes
// Para qué juego se sortea (pedido de Cote, 25 nov): El Rosko (3 concursantes, hasta 4) o ¿Quién quiere ser ganador?
// (uno a la vez: el primer participante y, cada vez que alguien pierde, un reemplazo; hasta 4). El juego del sorteo
// queda en db.raffle.game.
const GAMES = { rosco: { max: MAX_PICKS }, desafio: { max: 4 } };
const gameOf = (r) => (GAMES[r.game] ? r.game : 'rosco');

module.exports = function raffle({ placeOf = () => '', app, db, save, requireAdmin, fail, setStage, refreshAll, connectedNames, festejo = () => {} }) {
  const key = (name) => String(name).trim().toLowerCase().replace(/\s+/g, ' ');
  db.people ||= {}; // clave normalizada -> { name, at }
  db.raffle ||= { picked: [], roll: null };
  // Pedido de Cote (21 nov): quien sale sorteado confirma en su celular si quiere jugar en el escenario
  // («Sí, quiero jugar») o no («No, gracias, prefiero jugar online»); si no quiere, sale de la lista y no vuelve a entrar
  // al sorteo de este rosco. confirm: nombre -> 'pending' | 'ok'; declined: los que prefirieron jugar online
  const conf = () => (db.raffle.confirm ||= {});
  const declined = () => (db.raffle.declined ||= []);
  // Pedido de Cote (12 dic: «antes de sortear los participantes, preguntarle a todas las personas en su celular
  // ¿te gustaría participar en nuestro escenario? ¿Sí o no? De esa manera ahorramos tiempo»; aprobó lo recomendado):
  // el animador abre la pregunta, cada celular contesta Sí o No (se puede cambiar) y el sorteo es solo entre los del Sí,
  // que quedan confirmados al salir (sin el «¿Quieres jugar?»). La pregunta se cierra con el primer sorteo. Si no quedan
  // del Sí, se completa entre todos (menos los que dijeron No) con la confirmación de siempre.
  // ask: { open, at, yes: { nombre: hora }, no: { nombre: hora } }
  const ask = () => db.raffle.ask || null;
  const blankRaffle = (game) => ({ picked: [], roll: null, confirm: {}, declined: [], ask: null, game });
  const yesOn = (on) => { const a = ask(); if (!a) return []; return names().filter((n) => a.yes[n] && on.has(n)); };

  const names = () => Object.values(db.people).sort((a, b) => a.name.localeCompare(b.name, 'es')).map((p) => p.name);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // Lo que ve la pantalla pública: elegidos, el sorteo en curso y cuántas personas hay en la lista
  app.get('/api/raffle', (_req, res) => {
    const r = db.raffle;
    // Desempate del bingo: la misma tómbola, pero solo entre los ganadores empatados
    if (r.mode === 'tie' && r.tie) return res.json({ mode: 'tie', picked: [], roll: r.tie, rollMs: ROLL_MS, now: Date.now(), pool: r.tie.tied });
    const on = connectedNames(); const no = new Set(declined()); // una sola vez por consulta (la leen todos los celulares)
    const places = {}; for (const n of r.picked.concat(r.roll && r.roll.winner ? [r.roll.winner] : [])) { const p = placeOf(n); if (p) places[n] = p; } // dónde está cada sorteado
    const a = ask();
    let mine = null; // la respuesta de este celular a «¿Te gustaría participar?»
    const q = _req.query || {};
    if (a && q.token) { const pl = (((db.sessions || {})[String(q.sid || '')] || {}).players || {})[String(q.token)]; if (pl) { const n = names().find((x) => key(x) === key(pl.name)) || pl.name; mine = a.yes[n] ? 'yes' : a.no[n] ? 'no' : null; } }
    const askOut = a ? { open: !!a.open, yes: yesOn(on).filter((n) => !r.picked.includes(n)).length, total: Object.keys(a.yes).length, mine } : null;
    return res.json({ mode: 'rosco', game: gameOf(r), picked: r.picked, places, confirm: conf(), declined: declined(), roll: r.roll, rollMs: ROLL_MS, now: Date.now(), pool: names().filter((n) => on.has(n) && !no.has(n)).length, ask: askOut });
  });

  // El animador abre la pregunta «¿Te gustaría participar en nuestro escenario?» (on:false la quita)
  app.post('/api/raffle/ask', requireAdmin, (req, res) => {
    const r = db.raffle;
    if ((req.body || {}).on === false) r.ask = null;
    else if (!r.ask || !r.ask.open) r.ask = { open: true, at: Date.now(), yes: (r.ask && r.ask.yes) || {}, no: (r.ask && r.ask.no) || {} };
    r.mode = 'rosco';
    save();
    setStage('sorteo');
    refreshAll(); // los celulares cambian a la pregunta al tiro
    res.json({ ask: r.ask });
  });
  // La respuesta de cada celular: Sí o No (se puede cambiar mientras la pregunta está abierta)
  app.post('/api/raffle/want', (req, res) => {
    const b = req.body || {};
    const pl = (((db.sessions || {})[String(b.sid || '')] || {}).players || {})[String(b.token || '')];
    if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const a = ask();
    if (!a || !a.open) return fail(res, 409, 'La inscripción ya se cerró');
    const n = names().find((x) => key(x) === key(pl.name)) || pl.name;
    delete a.yes[n]; delete a.no[n];
    if (b.yes) a.yes[n] = Date.now(); else a.no[n] = Date.now();
    save();
    res.json({ mine: b.yes ? 'yes' : 'no' });
  });

  app.get('/api/people', requireAdmin, (_req, res) => { const on = connectedNames(); res.json({ names: names(), connected: names().filter((n) => on.has(n)) }); });

  app.delete('/api/people', requireAdmin, (_req, res) => {
    db.people = {};
    db.raffle = blankRaffle(gameOf(db.raffle));
    save();
    res.json({ ok: true });
  });

  // Corregir un nombre mal escrito: se cambia en la lista, entre los elegidos del sorteo,
  // en las sesiones de bingo abiertas (ganadores incluidos) y en los roskos ya creados.
  app.post('/api/people/rename', requireAdmin, (req, res) => {
    const from = String((req.body || {}).from || '');
    const to = String((req.body || {}).to || '').trim().replace(/\s+/g, ' ').slice(0, 50).toLocaleUpperCase('es');
    if (!to) return fail(res, 400, 'Escribe el nombre corregido');
    if (!db.people[key(from)]) return fail(res, 404, 'Esa persona ya no está en la lista');
    if (key(to) !== key(from) && db.people[key(to)]) return fail(res, 400, 'Ya hay otra persona con ese nombre');
    delete db.people[key(from)];
    db.people[key(to)] = { name: to, at: Date.now() };
    const fix = (n) => (n === from ? to : n);
    db.raffle.picked = db.raffle.picked.map(fix);
    if (conf()[from]) { conf()[to] = conf()[from]; delete conf()[from]; }
    db.raffle.declined = declined().map(fix);
    const a = ask(); if (a) for (const k of ['yes', 'no']) if (a[k][from] != null) { a[k][to] = a[k][from]; delete a[k][from]; }
    if (db.raffle.roll) { db.raffle.roll.winner = fix(db.raffle.roll.winner); db.raffle.roll.names = db.raffle.roll.names.map(fix); }
    for (const s of Object.values(db.sessions || {})) {
      for (const pl of Object.values(s.players)) pl.name = fix(pl.name);
      for (const r of s.results) r.name = fix(r.name);
    }
    for (const w of Object.values(db.wheels || {})) {
      w.setup.players = w.setup.players.map(fix);
      for (const c of w.players) c.name = fix(c.name);
    }
    save();
    refreshAll();
    res.json({ name: to });
  });

  // Sacar a alguien de la lista (ya no puede salir sorteado)
  app.post('/api/people/remove', requireAdmin, (req, res) => {
    const name = String((req.body || {}).name || '');
    delete db.people[key(name)];
    db.raffle.picked = db.raffle.picked.filter((n) => n !== name);
    delete conf()[name];
    if (db.raffle.roll && db.raffle.roll.winner === name) db.raffle.roll = null;
    save();
    res.json({ ok: true });
  });

  app.post('/api/raffle/draw', requireAdmin, (_req, res) => {
    const r = db.raffle;
    const max = GAMES[gameOf(r)].max;
    if (r.picked.length >= max) return fail(res, 400, gameOf(r) === 'desafio' ? 'Ya se sortearon los 4 participantes de esta partida' : `Ya hay ${max} concursantes elegidos`);
    if (r.roll && Date.now() - r.roll.at < ROLL_MS) return fail(res, 400, 'Espera a que termine el sorteo en curso');
    const all = names();
    // Solo entran al sorteo quienes están conectados en este momento
    const online = connectedNames();
    let eligible = all.filter((n) => online.has(n) && !r.picked.includes(n) && !declined().includes(n)); // quien prefirió jugar online no entra
    // Con la pregunta hecha: primero solo los del Sí (quedan confirmados); si no queda ninguno, todos menos los del No
    const a = ask(); let sure = false;
    if (a) {
      a.open = false; // la pregunta se cierra al sortear (pedido de Cote, 4.1)
      const yes = eligible.filter((n) => a.yes[n]);
      if (yes.length) { eligible = yes; sure = true; } else eligible = eligible.filter((n) => !a.no[n]);
    }
    if (!eligible.length) return fail(res, 400, !all.length ? 'Todavía no hay participantes: se agregan al unirse al bingo' : a ? 'No queda nadie conectado que quiera participar' : 'No hay participantes conectados por sortear en este momento');
    const winner = eligible[crypto.randomInt(eligible.length)];
    // Nombres que desfilan durante la animación (el elegido va incluido)
    const parade = shuffle(eligible.filter((n) => n !== winner)).slice(0, 24);
    r.roll = { winner, names: shuffle([...parade, winner]), at: Date.now() };
    r.mode = 'rosco';
    r.picked.push(winner);
    conf()[winner] = sure ? 'ok' : 'pending'; // del Sí: confirmado al tiro; si no, espera que confirme desde su celular
    if (sure) setTimeout(() => festejo(), ROLL_MS); // el confeti de siempre, cuando la tómbola se detiene
    if (a) refreshAll(); // los celulares dejan la pregunta
    setStage('sorteo');
    require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', ROLL_MS); // luces: todas las tómbolas
    save();
    res.json({ winner, picked: r.picked });
  });

  // El panel del sorteo pone la tómbola en pantalla al abrirse. Si cambia el juego (El Rosko ↔ ¿Quién quiere ser
  // ganador?), el sorteo parte de nuevo: los elegidos de un juego no pasan al otro
  app.post('/api/raffle/open', requireAdmin, (req, res) => {
    const game = GAMES[(req.body || {}).game] ? req.body.game : 'rosco';
    if (gameOf(db.raffle) !== game) Object.assign(db.raffle, blankRaffle(game));
    db.raffle.game = game;
    db.raffle.mode = 'rosco';
    save();
    setStage('sorteo');
    res.json({ ok: true });
  });

  // Desempate: sortea en pantalla un único ganador entre quienes hicieron bingo en la ronda
  app.post('/api/raffle/tiebreak', requireAdmin, (req, res) => {
    const s = (db.sessions || {})[String((req.body || {}).sid || '')];
    if (!s) return fail(res, 404, 'La sesión de bingo ya no existe');
    const r = db.raffle;
    if (r.tie && Date.now() - r.tie.at < ROLL_MS) return fail(res, 400, 'Espera a que termine el sorteo en curso');
    const seen = new Set();
    const tied = s.results.filter((x) => x.validated && !x.dismissed && !seen.has(x.cardNo) && seen.add(x.cardNo));
    if (tied.length < 2) return fail(res, 400, 'Para desempatar se necesitan al menos 2 ganadores');
    const pick = tied[crypto.randomInt(tied.length)];
    // Desfilan los nombres de los empatados, repetidos para que la tómbola tenga recorrido
    const parade = [];
    while (parade.length < 16) parade.push(...shuffle(tied.map((x) => x.name)));
    r.tie = { winner: pick.name, names: parade, at: Date.now(), tied: tied.length };
    r.mode = 'tie';
    s.tieWinner = { name: pick.name, cardNo: pick.cardNo, at: r.tie.at };
    setStage('sorteo');
    require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', ROLL_MS); // luces: desempate del bingo
    save();
    refreshAll();
    res.json({ winner: pick.name });
  });

  // Respuesta de quien salió sorteado, desde su celular: jugar en el escenario o preferir jugar online
  app.post('/api/raffle/answer', (req, res) => {
    const b = req.body || {};
    const pl = (((db.sessions || {})[String(b.sid || '')] || {}).players || {})[String(b.token || '')];
    if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const r = db.raffle;
    const name = r.picked.find((n) => key(n) === key(pl.name));
    if (!name) return fail(res, 409, 'No estás entre los sorteados');
    if (r.roll && r.roll.winner === name && Date.now() - r.roll.at < ROLL_MS) return fail(res, 409, 'Espera a que termine el sorteo en pantalla');
    if (b.play) { if (conf()[name] !== 'ok') festejo(); conf()[name] = 'ok'; } // acepta jugar: confeti en el GC (pedido de Cote, 24 nov)
    else {
      r.picked = r.picked.filter((n) => n !== name);
      delete conf()[name];
      if (!declined().includes(name)) declined().push(name);
      if (r.roll && r.roll.winner === name) r.roll = null; // la pantalla deja de anunciarlo
    }
    save();
    res.json({ picked: r.picked, confirm: conf(), declined: declined() });
  });
  // El animador confirma a mano (por ejemplo, la persona ya está en el escenario y no contestó en el celular)
  app.post('/api/raffle/confirm', requireAdmin, (req, res) => {
    const name = String((req.body || {}).name || '');
    if (!db.raffle.picked.includes(name)) return fail(res, 404, 'Esa persona no está entre los sorteados');
    conf()[name] = 'ok';
    save();
    res.json({ picked: db.raffle.picked, confirm: conf() });
  });
  app.post('/api/raffle/remove', requireAdmin, (req, res) => {
    const name = String((req.body || {}).name || '');
    db.raffle.picked = db.raffle.picked.filter((n) => n !== name);
    delete conf()[name];
    if (db.raffle.roll && db.raffle.roll.winner === name) db.raffle.roll = null;
    save();
    res.json({ picked: db.raffle.picked });
  });

  app.post('/api/raffle/reset', requireAdmin, (_req, res) => {
    db.raffle = blankRaffle(gameOf(db.raffle));
    save();
    res.json({ ok: true });
  });
};
