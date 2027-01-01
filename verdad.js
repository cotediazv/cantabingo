// «La Hora de la Verdad» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic): «El juego de escrúpulos que se llame
// La Hora De La Verdad»; después de dos o tres preguntas picantes, «la gente dice si le cree o no le cree», y si le cree, se
// gana el premio; la gente vota «En el celular»; «tiene que ser con inscripción y sorteo posterior entre las personas que
// estén inscritas». Cote: «es tomar la estructura de los juegos que ya hay… hacer una copia, no me vayan a cambiar los
// otros juegos»: es una copia aparte de la estructura de El Festival (vote.js), que no cambia.
//   1) Inscripción desde el celular (90 s, como El Festival). Si se inscriben más que los cupos (1 por omisión), sorteo
//      con la misma tómbola en pantalla (drawRoll, como El Festival).
//   2) Sube la persona sorteada: el animador le hace 2 o 3 preguntas picantes del banco (questions-verdad.js), que se ven
//      en el panel y en las pantallas.
//   3) Votación en el celular: «Le creo» o «No le creo», sin reloj (la cierra el animador, como El Festival).
//   4) Si gana «Le creo», gana el premio: confeti (festejo) y «📣 Para anunciar». Si gana «No le creo», no hay premio.
//      Empate: el animador abre la votación otra vez (Cote todavía no decide otra regla).
const crypto = require('crypto');
const { BANK, NAME } = require('./questions-verdad.js');

const SIGNUP_MS = 90000; // la inscripción dura 90 segundos, como en El Festival
const MAX = 1; // cupos por omisión: «sorteo posterior entre las personas que estén inscritas» (se cambia en el panel)
const ASK_MIN = 2; const ASK_MAX = 3; // «dos o tres preguntas picantes»
const DRAW_STEP_MS = 1300; // la tómbola: uno cada 1,3 s (como El Festival)

module.exports = function verdad({ placeOf = () => '', roscoBusy = () => false, app, db, save, requireAdmin, fail, setStage, findPlayer, notify = () => {}, festejo = () => {}, venue = () => 'frida' }) {
  const blank = () => ({ rev: ((db.verdad || {}).rev || 0) + 1, gen: ((db.verdad || {}).gen || 0) + 1, phase: 'insc', max: MAX, players: [], signup: false, signupUntil: 0, drawRoll: null, drawnAt: 0, cur: null, used: [] });
  const g = () => (db.verdad ||= blank());
  const changed = () => { const s = g(); s.rev = (s.rev || 0) + 1; save(); notify(); };
  const by = (id) => g().players.find((p) => p.id === id);
  const rollingNow = (s) => !!(s.drawRoll && Date.now() - s.drawRoll.at < s.drawRoll.ms - 300);
  const signupOn = (s) => !!s.signup && Date.now() < s.signupUntil;
  const tally = (c) => { const v = Object.values(c.votes || {}); return { creen: v.filter((x) => x === 'si').length, no: v.filter((x) => x === 'no').length }; };
  const pickQ = (s, n) => {
    const out = [];
    for (let k = 0; k < n; k++) {
      let free = BANK.map((q, i) => i).filter((i) => !s.used.includes(i));
      if (!free.length) { s.used = []; free = BANK.map((q, i) => i); }
      const i = free[crypto.randomInt(free.length)];
      s.used.push(i); out.push(i);
    }
    return out;
  };
  const curPub = (s, host) => {
    const c = s.cur; if (!c) return null;
    const p = by(c.id); if (!p) return null;
    const t = tally(c);
    return {
      id: p.id, name: p.name, place: placeOf(p.name), asked: c.asked, min: ASK_MIN, max: ASK_MAX, q: BANK[c.qs[c.asked - 1]] || '', open: !!c.open, opened: !!c.opened,
      result: c.result ? { ...c.result } : null, tie: !c.open && !c.result && c.tie ? { creen: c.tie.creen, no: c.tie.no } : null,
      ...(host ? { qs: c.qs.slice(0, c.asked).map((i) => BANK[i]), votes: t.creen + t.no, creen: t.creen, no: t.no } : {}),
    };
  };
  const pub = (host) => {
    const s = g();
    return {
      rev: s.rev, gen: s.gen, venue: venue(), title: NAME, phase: s.phase, now: Date.now(), max: s.max,
      signup: signupOn(s), clockUntil: signupOn(s) ? s.signupUntil : 0, clockMs: SIGNUP_MS, insc: !!s.signupAt,
      players: s.players.map((p) => ({ id: p.id, name: p.name, place: placeOf(p.name), done: !!p.done, won: !!p.won, ...(p.llave ? { llave: true } : {}) })),
      overflow: s.phase === 'insc' && !signupOn(s) && s.players.length > s.max,
      drawRoll: s.drawRoll && Date.now() - s.drawRoll.at < s.drawRoll.ms + 3000 ? s.drawRoll : null,
      drawn: s.drawnAt && s.phase === 'insc' && !rollingNow(s) ? s.players.map((p) => p.name) : null,
      cur: curPub(s, host),
      winners: s.players.filter((p) => p.won).map((p) => p.name),
      next: s.players.some((p) => !p.done && (!s.cur || p.id !== s.cur.id)),
    };
  };

  app.get('/api/verdad', (req, res) => {
    const out = pub(false);
    const token = String(req.query.token || '');
    if (token && findPlayer(String(req.query.sid || ''), token)) {
      const s = g();
      out.mine = s.cur && s.cur.votes ? s.cur.votes[token] || null : null;
      out.me = s.players.some((p) => p.by === token);
      out.onStage = !!(s.cur && by(s.cur.id) && by(s.cur.id).by === token); // la persona en el escenario no vota por sí misma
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

  // Voto desde el celular: «Le creo» (si) o «No le creo» (no); se puede cambiar mientras está abierta
  app.post('/api/verdad/vote', (req, res) => {
    const b = req.body || {};
    const token = String(b.token || '');
    if (!findPlayer(String(b.sid || ''), token)) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    const s = g();
    if (!s.cur || !s.cur.open) return fail(res, 409, 'La votación está cerrada en este momento');
    if (b.value !== 'si' && b.value !== 'no') return fail(res, 400, 'Elige «Le creo» o «No le creo»');
    const mineP = by(s.cur.id);
    if (mineP && mineP.by === token) return fail(res, 409, 'No puedes votar por ti');
    s.cur.votes[token] = b.value;
    save();
    return res.json({ ok: true, mine: b.value });
  });

  // Al agotarse el reloj, las inscripciones se cierran solas
  setInterval(() => { const s = g(); if (s.signup && s.signupUntil && Date.now() >= s.signupUntil) { s.signup = false; changed(); } }, 250).unref();

  const nextUp = (s) => s.players.find((p) => !p.done);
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
      if (!(n >= 1 && n <= 10)) return 'Los cupos van de 1 a 10';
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
      s.players = s.players.filter((p) => keep.includes(p));
      s.signup = false; s.drawnAt = Date.now();
      require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', s.drawRoll.ms);
      return null;
    },
    // Sube la persona (la primera que falta): en pantalla su nombre y la primera pregunta
    present: (s) => {
      if (rollingNow(s)) return 'Espera que termine el sorteo en pantalla';
      if (s.cur && !s.cur.result) return 'Primero termina con la persona que está en el escenario';
      if (s.phase === 'insc' && s.players.length > s.max) return `Se inscribieron ${s.players.length}: primero sortea a ${s.max === 1 ? 'la persona que sube' : `los ${s.max} que suben`}`;
      const p = nextUp(s);
      if (!p) return s.players.length ? 'Ya pasaron todos' : 'Nadie se inscribió todavía';
      s.phase = 'juego'; s.signup = false;
      s.cur = { id: p.id, qs: pickQ(s, ASK_MAX), asked: 1, open: false, opened: false, votes: {}, result: null };
      return null;
    },
    // La pregunta que sigue (hasta 3)
    ask: (s) => {
      const c = s.cur;
      if (!c || c.result || c.open || c.opened) return 'Ahora no se puede hacer otra pregunta';
      if (c.asked >= ASK_MAX) return `Ya se hicieron las ${ASK_MAX} preguntas`;
      c.asked++;
      return null;
    },
    // Cambiar la pregunta que está en pantalla por otra del banco
    other: (s) => {
      const c = s.cur;
      if (!c || c.result || c.open || c.opened) return 'Ahora no se puede cambiar la pregunta';
      c.qs[c.asked - 1] = pickQ(s, 1)[0];
      return null;
    },
    // Votación: ¿le creen o no le creen?
    open: (s) => {
      const c = s.cur;
      if (!c || c.result) return 'No hay nadie en el escenario';
      if (c.asked < ASK_MIN) return `Primero haz al menos ${ASK_MIN} preguntas`;
      c.open = true; c.opened = true; c.votes = {}; c.round = (c.round || 0) + 1; // (round: otra vuelta tras un empate)
      return null;
    },
    close: (s) => {
      const c = s.cur;
      if (!c || !c.open) return 'La votación no está abierta';
      c.open = false;
      const t = tally(c);
      const p = by(c.id);
      if (t.creen === t.no) { c.result = null; c.tie = { ...t, at: Date.now() }; return null; } // empate: se vota de nuevo
      c.result = { ...t, gana: t.creen > t.no, at: Date.now() };
      c.tie = null;
      if (p) { p.done = true; p.won = c.result.gana; }
      if (c.result.gana) festejo('final'); // ¡le creen! gana el premio: la cortina y el confeti en el GC
      return null;
    },
    // Siguiente persona (si hay más cupos) o fin del juego
    next: (s) => {
      if (!s.cur || !s.cur.result) return 'Primero cierra la votación';
      if (!nextUp(s)) { s.phase = 'fin'; return null; }
      s.cur = null;
      return actions.present(s);
    },
    reset: () => { db.verdad = blank(); return null; },
  };

  app.post('/api/verdad/host', requireAdmin, (req, res) => {
    const b = req.body || {};
    const run = actions[String(b.action)];
    if (!run) return fail(res, 400, 'Acción no válida');
    if (roscoBusy() && b.action !== 'reset') return fail(res, 409, 'El Rosko está en juego: termina esa partida o elige otro juego para cerrarla');
    const error = run(g(), b);
    if (error) return fail(res, 400, error);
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
    if (rollingNow(s)) return 'Espera a que termine el sorteo en pantalla';
    let p = s.players.find((x) => x.by === token || x.name === name);
    if (!p) { p = { id: crypto.randomBytes(4).toString('hex'), name, by: token }; s.players.push(p); }
    p.llave = true;
    if (s.players.length > s.max) s.max = Math.min(10, s.players.length); // entra sin sorteo: se suma el cupo
    changed();
    return null;
  };
  const enCurso = () => { const s = db.verdad; return !!s && s.phase !== 'fin' && (s.players.length > 0 || !!s.cur); };
  return {
    rev: () => g().rev, gen: () => g().gen, enCurso, llave,
    clear: () => { db.verdad = blank(); },
    fresh: () => { const s = g(); if (s.phase === 'fin' || !enCurso()) db.verdad = blank(); }, // una partida nueva si la anterior terminó (una en curso no se borra)
    done: () => { const s = db.verdad; return !!s && (s.phase === 'fin' || (!!s.cur && !!s.cur.result && !nextUp(s))); },
    // Sala simulada: lo que pueden hacer las personas virtuales ahora
    simNow: () => { const s = g(); return { signup: signupOn(s), open: !!(s.cur && s.cur.open), gen: s.gen, asked: s.cur ? s.cur.asked : 0, curBy: s.cur && by(s.cur.id) ? by(s.cur.id).by : '' }; },
  };
};
