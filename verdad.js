// «La Hora de la Verdad» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic): «El juego de escrúpulos que se llame
// La Hora De La Verdad»; la gente vota «En el celular»; «tiene que ser con inscripción y sorteo posterior entre las personas
// que estén inscritas». Cote: «es tomar la estructura de los juegos que ya hay… hacer una copia, no me vayan a cambiar los
// otros juegos»: es una copia aparte de la estructura de El Festival (vote.js), que no cambia.
// Cote, 1 ene: «Si son tres personas, y son tres preguntas, hay que hacer una pregunta por persona. Y al final, las personas
// tienen que votar por el que le creen.»
//   1) Inscripción desde el celular (90 s, como El Festival). Si se inscriben más que los cupos (3 por omisión), sorteo
//      con la misma tómbola en pantalla (drawRoll, como El Festival).
//   2) Suben las personas sorteadas: el animador le hace UNA pregunta picante del banco (questions-verdad.js) a cada una,
//      por turno; se ve en el panel, en las pantallas y en los celulares.
//   3) Recién al final, UNA sola votación en el celular con los nombres de todas: cada uno vota por la persona a la que más
//      le cree. Sin reloj (la cierra el animador, como El Festival). Las personas del escenario no votan.
//   4) La más votada gana el premio: festejo y «📣 Para anunciar». Empate arriba: el animador vuelve a abrir la votación,
//      ahora solo entre las empatadas.
// Con menos inscritos que cupos se juega con los que hay (una pregunta por persona), pero nunca con 1 sola: es un juego de
// varias personas (Cote, 2 ene: «si es multijugador, no puede ser monojugador»; «No es que no se pueda jugar, sino que no se
// puede avanzar nomás»). Con 1 inscrita no parte: el animador reabre la inscripción y, apenas hay 2, sigue.
const crypto = require('crypto');
const { BANK, NAME } = require('./questions-verdad.js');

const SIGNUP_MS = 90000; // la inscripción dura 90 segundos, como en El Festival
const MAX = 3; // cupos por omisión: «Si son tres personas, y son tres preguntas» (Cote, 1 ene; se cambia en el panel)
const DRAW_STEP_MS = 1300; // la tómbola: uno cada 1,3 s (como El Festival)
const MIN_JUGADORES = 2; // mínimo 2 personas para partir (Cote, 2 ene)
const FORMA = 2; // forma de los datos: 2 = una pregunta por persona y una sola votación al final (1 ene)

module.exports = function verdad({ placeOf = () => '', roscoBusy = () => false, app, db, save, requireAdmin, fail, setStage, findPlayer, notify = () => {}, festejo = () => {}, venue = () => 'frida' }) {
  const blank = () => ({ forma: FORMA, rev: ((db.verdad || {}).rev || 0) + 1, gen: ((db.verdad || {}).gen || 0) + 1, phase: 'insc', max: MAX, players: [], signup: false, signupUntil: 0, drawRoll: null, drawnAt: 0, turn: null, vote: null, used: [] });
  // una partida guardada con la forma de antes (una persona, «Le creo / No le creo») parte en blanco
  const g = () => { if (!db.verdad || db.verdad.forma !== FORMA) db.verdad = blank(); return db.verdad; };
  const changed = () => { const s = g(); s.rev = (s.rev || 0) + 1; save(); notify(); };
  const by = (id) => g().players.find((p) => p.id === id);
  const rollingNow = (s) => !!(s.drawRoll && Date.now() - s.drawRoll.at < s.drawRoll.ms - 300);
  const signupOn = (s) => !!s.signup && Date.now() < s.signupUntil;
  const pickQ = (s) => {
    let free = BANK.map((q, i) => i).filter((i) => !s.used.includes(i));
    if (!free.length) { s.used = []; free = BANK.map((q, i) => i); }
    const i = free[crypto.randomInt(free.length)];
    s.used.push(i);
    return i;
  };
  const nextUp = (s) => s.players.find((p) => !p.asked);
  // Conteo de la votación entre los que están en juego, de más a menos votos (con empate, en el orden de los que suben)
  const tally = (v) => {
    const n = {}; for (const id of v.among) n[id] = 0;
    for (const id of Object.values(v.votes || {})) if (id in n) n[id]++;
    return v.among.map((id, k) => ({ id, n: n[id], k })).sort((a, b) => b.n - a.n || a.k - b.k).map(({ id, n: x }) => ({ id, n: x }));
  };
  const person = (id) => { const p = by(id); return p ? { id: p.id, name: p.name, place: placeOf(p.name) } : { id, name: '', place: '' }; };
  const named = (rows) => rows.map((r) => ({ ...person(r.id), n: r.n }));
  const curPub = (s) => {
    const p = s.phase === 'juego' && s.turn ? by(s.turn) : null;
    if (!p) return null;
    return { id: p.id, name: p.name, place: placeOf(p.name), num: s.players.indexOf(p) + 1, of: s.players.length, q: BANK[p.q] || '' };
  };
  const votePub = (s, host) => {
    const v = s.vote; if (!v) return null;
    const t = tally(v);
    return {
      open: !!v.open, round: v.round || 1, among: v.among.map(person),
      tie: !v.open && v.tie ? { ...v.tie, rows: named(v.tie.rows) } : null,
      result: v.result ? { ...person(v.result.id), n: v.result.n, at: v.result.at, rows: named(v.result.rows) } : null,
      ...(host ? { total: t.reduce((a, r) => a + r.n, 0), rows: named(t) } : {}), // el conteo en vivo, solo en el panel
    };
  };
  const pub = (host) => {
    const s = g();
    const up = nextUp(s);
    return {
      rev: s.rev, gen: s.gen, venue: venue(), title: NAME, phase: s.phase, now: Date.now(), max: s.max,
      signup: signupOn(s), clockUntil: signupOn(s) ? s.signupUntil : 0, clockMs: SIGNUP_MS, insc: !!s.signupAt,
      players: s.players.map((p) => ({ id: p.id, name: p.name, place: placeOf(p.name), asked: !!p.asked, won: !!p.won, ...(p.llave ? { llave: true } : {}), ...(host && p.asked ? { q: BANK[p.q] || '' } : {}) })),
      overflow: s.phase === 'insc' && !signupOn(s) && s.players.length > s.max,
      drawRoll: s.drawRoll && Date.now() - s.drawRoll.at < s.drawRoll.ms + 3000 ? s.drawRoll : null,
      drawn: s.drawnAt && s.phase === 'insc' && !rollingNow(s) ? s.players.map((p) => p.name) : null,
      cur: curPub(s),
      vote: votePub(s, host),
      winners: s.players.filter((p) => p.won).map((p) => p.name),
      next: up ? up.name : '', // a quién le toca la pregunta que sigue ('' = ya preguntaron a todos: sigue la votación)
    };
  };

  app.get('/api/verdad', (req, res) => {
    const out = pub(false);
    const token = String(req.query.token || '');
    if (token && findPlayer(String(req.query.sid || ''), token)) {
      const s = g();
      out.mine = s.vote && s.vote.votes ? s.vote.votes[token] || null : null;
      out.me = s.players.some((p) => p.by === token);
      out.onStage = s.phase !== 'insc' && s.players.some((p) => p.by === token); // las personas del escenario no votan
    }
    res.json(out);
  });
  app.get('/api/verdad/host', requireAdmin, (_req, res) => res.json(pub(true)));

  // Inscripción desde el celular, con el nombre con que entró a la sala
  app.post('/api/verdad/join', (req, res) => {
    const b = req.body || {};
    const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const s = g();
    if (s.phase !== 'insc' || !signupOn(s)) return fail(res, 409, 'Las inscripciones están cerradas en este momento');
    if (s.players.some((p) => p.by === token)) return fail(res, 409, 'Ya estás inscrito');
    if (s.players.length >= 200) return fail(res, 409, 'Ya se completaron las inscripciones');
    s.players.push({ id: crypto.randomBytes(4).toString('hex'), name: pl.name, by: token });
    changed();
    return res.json({ ok: true });
  });

  // Voto desde el celular: por la persona a la que más le cree (su id); se puede cambiar mientras está abierta
  app.post('/api/verdad/vote', (req, res) => {
    const b = req.body || {};
    const token = String(b.token || '');
    if (!findPlayer(String(b.sid || ''), token)) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const s = g();
    const v = s.vote;
    if (!v || !v.open) return fail(res, 409, 'La votación está cerrada en este momento');
    if (s.players.some((p) => p.by === token)) return fail(res, 409, 'Estás en el escenario: vota el público');
    const id = String(b.value || '');
    if (!v.among.includes(id)) return fail(res, 400, 'Elige a una de las personas del escenario');
    v.votes[token] = id;
    save();
    return res.json({ ok: true, mine: id });
  });

  // Al agotarse el reloj, las inscripciones se cierran solas
  setInterval(() => { const s = g(); if (s.signup && s.signupUntil && Date.now() >= s.signupUntil) { s.signup = false; changed(); } }, 250).unref();

  const ask = (s, p) => { p.asked = true; p.q = pickQ(s); s.turn = p.id; };
  const actions = {
    signup: (s, b) => {
      if (s.phase !== 'insc') return 'El juego ya empezó';
      s.signup = !!b.on;
      s.signupUntil = s.signup ? Date.now() + SIGNUP_MS : 0;
      if (s.signup) { s.drawnAt = 0; s.signupAt = Date.now(); } // signupAt: ya se abrió la inscripción (los tres botones si faltan jugadores; Cote, 1 ene)
      return null;
    },
    max: (s, b) => {
      const n = Math.round(Number(b.max));
      if (!(n >= MIN_JUGADORES && n <= 10)) return `Los cupos van de ${MIN_JUGADORES} a 10`; // mínimo 2 (Cote, 2 ene; antes desde 1)
      if (s.phase !== 'insc') return 'El juego ya empezó';
      s.max = n;
      return null;
    },
    remove: (s, b) => {
      if (s.phase !== 'insc') return 'El juego ya empezó';
      s.players = s.players.filter((p) => p.id !== b.id);
      return null;
    },
    // Sorteo entre los inscritos (tómbola en pantalla, como El Festival)
    draw: (s) => {
      if (s.phase !== 'insc') return 'El juego ya empezó';
      if (rollingNow(s)) return 'Espera que termine el sorteo en pantalla';
      if (s.players.length <= s.max) return 'No hace falta sortear: caben todos';
      const fixed = s.players.filter((p) => p.llave); // quien entró con el QR del animador ya está dentro (Cote, 1 ene)
      const pool = s.players.filter((p) => !p.llave);
      for (let i = pool.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const keep = fixed.concat(pool.slice(0, Math.max(0, s.max - fixed.length)));
      const picks = keep.filter((p) => !p.llave);
      s.drawRoll = { at: Date.now(), ms: picks.length * DRAW_STEP_MS + 900, pool: pool.map((p) => p.name), picks: picks.map((p) => p.name) };
      s.players = keep; // primero los del QR del animador y después en el orden en que salieron de la tómbola: así les toca la pregunta
      s.signup = false; s.drawnAt = Date.now();
      require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', s.drawRoll.ms);
      return null;
    },
    // Suben al escenario: la pregunta para la primera persona
    present: (s) => {
      if (rollingNow(s)) return 'Espera que termine el sorteo en pantalla';
      if (s.phase !== 'insc') return 'El juego ya empezó';
      if (s.players.length > s.max) return `Se inscribieron ${s.players.length}: primero sortea a ${s.max === 1 ? 'la persona que sube' : `los ${s.max} que suben`}`;
      if (!s.players.length) return 'Nadie se inscribió todavía';
      if (s.players.length < MIN_JUGADORES) return { status: 409, error: `Se necesitan al menos ${MIN_JUGADORES} participantes: falta al menos 1 persona más (hay 1). Reabre la inscripción` }; // mínimo 2 (Cote, 2 ene)
      s.phase = 'juego'; s.signup = false; s.vote = null;
      ask(s, s.players[0]);
      return null;
    },
    // La pregunta para la persona que sigue (una por persona)
    ask: (s) => {
      if (s.phase !== 'juego') return 'Ahora no se puede hacer otra pregunta';
      const p = nextUp(s);
      if (!p) return 'Ya le hiciste la pregunta a cada persona: abre la votación';
      ask(s, p);
      return null;
    },
    // Cambiar la pregunta que está en pantalla por otra del banco
    other: (s) => {
      const p = s.phase === 'juego' && s.turn ? by(s.turn) : null;
      if (!p) return 'Ahora no se puede cambiar la pregunta';
      p.q = pickQ(s);
      return null;
    },
    // La votación del final: ¿a quién le creen más? (otra vez, tras un empate, solo entre los empatados)
    open: (s) => {
      if (s.phase === 'juego') {
        const p = nextUp(s);
        if (p) return `Falta la pregunta para ${p.name}`;
        s.phase = 'voto'; s.turn = null;
        s.vote = { open: true, round: 1, among: s.players.map((x) => x.id), votes: {}, tie: null, result: null };
        return null;
      }
      const v = s.vote;
      if (s.phase !== 'voto' || !v || v.open || v.result) return 'Ahora no se puede abrir la votación';
      if (!v.tie) return 'La votación ya se cerró';
      s.vote = { open: true, round: (v.round || 1) + 1, among: v.tie.rows.map((r) => r.id), votes: {}, tie: null, result: null };
      return null;
    },
    close: (s) => {
      const v = s.vote;
      if (s.phase !== 'voto' || !v || !v.open) return 'La votación no está abierta';
      v.open = false;
      const rows = tally(v);
      const top = rows.filter((r) => r.n === rows[0].n);
      if (top.length > 1) { v.tie = { rows: top, n: top[0].n, at: Date.now() }; v.result = null; return null; } // empate: se vota de nuevo entre ellos
      v.tie = null;
      v.result = { id: rows[0].id, n: rows[0].n, rows, at: Date.now() };
      const p = by(rows[0].id);
      if (p) p.won = true;
      s.phase = 'fin';
      festejo('final'); // la más votada gana el premio: el festejo de siempre en el GC
      return null;
    },
    reset: () => { db.verdad = blank(); return null; },
  };

  app.post('/api/verdad/host', requireAdmin, (req, res) => {
    const b = req.body || {};
    const run = actions[String(b.action)];
    if (!run) return fail(res, 400, 'Acción no válida');
    if (roscoBusy() && b.action !== 'reset') return fail(res, 409, 'El Rosko está en juego: termina esa partida o elige otro juego para cerrarla');
    const error = run(g(), b);
    if (error) return fail(res, error.status || 400, error.error || error); // { status: 409, error } para el mínimo de 2
    if (b.action !== 'max' && b.action !== 'remove') setStage('verdad'); // cualquier paso del juego lo pone en pantalla
    changed();
    return res.json(pub(true));
  });

  // Llave del QR del animador («📱 Inscribir a alguien con QR»; Cote, 1 ene: «Dos, inscribir a alguien con QR… desde el
  // momento que la persona ingresa, pone su nombre, y acepta, a ella le tiene que aparecer el juego… y aparecer la nueva
  // persona inscrita»): queda inscrita y dentro, sin sorteo; si ya no cabe, se suma un cupo. Devuelve un texto de error o null.
  const llave = (token, name) => {
    const s = g();
    if (s.phase === 'fin') return 'La Hora de la Verdad ya terminó';
    if (s.phase === 'voto') return 'La votación ya empezó'; // (con la pregunta en curso sí: le toca su pregunta después de los que ya están)
    if (rollingNow(s)) return 'Espera a que termine el sorteo en pantalla';
    let p = s.players.find((x) => x.by === token || x.name === name);
    if (!p) { p = { id: crypto.randomBytes(4).toString('hex'), name, by: token }; s.players.push(p); }
    p.llave = true;
    if (s.players.length > s.max) s.max = Math.min(10, s.players.length); // entra sin sorteo: se suma el cupo
    changed();
    return null;
  };
  const enCurso = () => { const s = g(); return s.phase !== 'fin' && s.players.length > 0; };
  return {
    rev: () => g().rev, gen: () => g().gen, enCurso, llave,
    clear: () => { db.verdad = blank(); },
    fresh: () => { const s = g(); if (s.phase === 'fin' || !enCurso()) db.verdad = blank(); }, // una partida nueva si la anterior terminó (una en curso no se borra)
    done: () => g().phase === 'fin',
    // Sala simulada: lo que pueden hacer las personas virtuales ahora
    simNow: () => { const s = g(); return { signup: signupOn(s), open: !!(s.vote && s.vote.open), gen: s.gen }; },
  };
};
