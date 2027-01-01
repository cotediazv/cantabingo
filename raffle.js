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
// Inscripción desde el celular, como en El Festival (Cote, 26 dic: «Sí, porque de la otra manera perdemos mucho tiempo
// llamando gente que no quiere participar»): el animador abre las inscripciones (60 s; El Festival, 90 s), la gente se anota
// sola desde su celular y, si hay más anotados que cupos, se sortea entre ellos con la tómbola de El Festival (uno cada
// 1,3 s). Si hay menos anotados que cupos, entran todos y el animador sigue con los que hay. Si nadie se anotó (o ya se
// usaron todos los anotados), se reabre la inscripción: nunca se sortea entre todos los conectados (Cote, 1 ene: «todos los
// juegos eran con inscripción voluntaria. No por sorteo así a cualquiera»; antes, el sorteo de siempre entre los conectados).
// Quien se anotó ya dijo que quiere jugar: queda confirmado al salir. Cupos: El Rosko 3; ¿Quién quiere ser ganador?, uno a la vez.
const SIGNUP_MS = Number(process.env.RAFFLE_SIGNUP_MS) || 60000; // la inscripción de El Rosko y ¿Quién quiere ser ganador? dura 60 s (Cote, 26 dic: «Debe durar 60 segundos»; El Festival sigue en 90)
const DRAW_STEP_MS = 1300; // la misma tómbola de El Festival: uno cada 1,3 s
const CUPOS = { rosco: 3, desafio: 1 };

module.exports = function raffle({ placeOf = () => '', app, db, save, requireAdmin, fail, setStage, refreshAll, connectedNames, festejo = () => {}, notify = () => {}, roscoEnJuego = () => false }) {
  const key = (name) => String(name).trim().toLowerCase().replace(/\s+/g, ' ');
  db.people ||= {}; // clave normalizada -> { name, at }
  db.raffle ||= { picked: [], roll: null };
  // Pedido de Cote (21 nov): quien sale sorteado confirma en su celular si quiere jugar en el escenario
  // («Sí, quiero jugar») o no («No, gracias, prefiero jugar online»); si no quiere, sale de la lista y no vuelve a entrar
  // al sorteo de este rosco. confirm: nombre -> 'pending' | 'ok'; declined: los que prefirieron jugar online
  const conf = () => (db.raffle.confirm ||= {});
  const declined = () => (db.raffle.declined ||= []);
  // Inscripción: signups = nombres de quienes se anotaron en esta ronda del sorteo (en el orden en que se anotaron)
  const signups = () => (db.raffle.signups ||= []);
  const signupOn = () => !!db.raffle.signup && (db.raffle.signupUntil || 0) > Date.now();
  // Anotados que todavía pueden salir: ni elegidos ni (después de anotarse) arrepentidos
  // Solo los inscritos que siguen conectados (con el celular abierto, como en el sorteo de siempre): quien se fue no sale
  const pending = (on = connectedNames()) => signups().filter((n) => on.has(n) && !db.raffle.picked.includes(n) && !declined().includes(n));
  // Cupos que faltan: El Rosko, hasta 3; ¿Quién quiere ser ganador?, uno a la vez (0 mientras el último sorteado todavía no sube)
  const need = () => (gameOf(db.raffle) === 'desafio' ? (((db.desafio || {}).team || []).length < db.raffle.picked.length ? 0 : 1) : Math.max(0, CUPOS.rosco - db.raffle.picked.length));
  const rollingDraw = (r) => !!(r.drawRoll && Date.now() - r.drawRoll.at < r.drawRoll.ms);
  const blankInsc = () => ({ signup: false, signupUntil: 0, signupAt: 0, signups: [], drawRoll: null, batch: null, llaves: [] });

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
    for (const n of signups()) { const p = placeOf(n); if (p) places[n] = p; }
    const dr = r.drawRoll && Date.now() - r.drawRoll.at < r.drawRoll.ms + 3000 ? r.drawRoll : null;
    return res.json({ mode: 'rosco', game: gameOf(r), picked: r.picked, places, confirm: conf(), declined: declined(), roll: r.roll, rollMs: ROLL_MS, now: Date.now(), pool: names().filter((n) => on.has(n) && !no.has(n)).length,
      // Inscripción (Cote, 26 dic): abierta o no, el reloj, los anotados, cuántos cupos quedan y la tómbola de El Festival
      signup: signupOn(), clockUntil: signupOn() ? r.signupUntil : 0, clockMs: SIGNUP_MS, signupAt: r.signupAt || 0, signups: signups(), away: signups().filter((n) => !on.has(n)), pending: pending(on).length, need: need(),
      overflow: !signupOn() && need() > 0 && pending(on).length > need(), drawRoll: dr, batch: r.batch || null, llaves: (r.llaves || []).filter((n) => r.picked.includes(n)),
      // Con un rosko en juego no se carga otro encima (Cote, 27 dic: «la idea es que no se vuelva a trabar»): el panel no ofrece «Cargar El Rosko»
      roscoEnJuego: roscoEnJuego(), ...(db.roskoFrida && gameOf(r) === 'rosco' ? { frida: true } : {}) }); // La Corona de Frida (sala mexicana, 31 dic)
  });

  app.get('/api/people', requireAdmin, (_req, res) => { const on = connectedNames(); res.json({ names: names(), connected: names().filter((n) => on.has(n)) }); });

  app.delete('/api/people', requireAdmin, (_req, res) => {
    db.people = {};
    db.raffle = { picked: [], roll: null, confirm: {}, declined: [], ...blankInsc() };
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
    db.raffle.signups = signups().map(fix);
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
    db.raffle.signups = signups().filter((n) => n !== name);
    delete conf()[name];
    if (db.raffle.roll && db.raffle.roll.winner === name) db.raffle.roll = null;
    save();
    res.json({ ok: true });
  });

  app.post('/api/raffle/draw', requireAdmin, (_req, res) => {
    const r = db.raffle;
    const max = GAMES[gameOf(r)].max;
    if (r.picked.length >= max) return fail(res, 400, gameOf(r) === 'desafio' ? 'Ya se sortearon los 4 participantes de esta partida' : `Ya hay ${max} concursantes elegidos`);
    if ((r.roll && Date.now() - r.roll.at < ROLL_MS) || rollingDraw(r)) return fail(res, 400, 'Espera a que termine el sorteo en curso');
    // Con anotados: el sorteo es entre ellos (si caben todos, entran todos, sin tómbola)
    const ins = pending();
    if (ins.length) { // solo entre los inscritos que siguen conectados
      const n = Math.min(need() || 1, max - r.picked.length);
      shuffle(ins);
      const picks = ins.slice(0, n);
      r.signup = false; r.signupUntil = 0;
      r.roll = null; r.mode = 'rosco';
      if (ins.length > n) { // más anotados que cupos: la tómbola de El Festival en pantalla
        r.drawRoll = { at: Date.now(), ms: picks.length * DRAW_STEP_MS + 900, pool: ins.slice(), picks };
        require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', r.drawRoll.ms); // luces
      } else r.drawRoll = null;
      r.batch = { at: Date.now(), names: picks, drawn: ins.length > n, of: ins.length };
      // Quien se inscribió ya lo hizo voluntariamente: queda confirmado al salir, sin «¿Quieres jugar?» (Cote por Duet, 27 dic:
      // «Sacar el botón "Sí, quiero jugar"»). Si no sube, el animador lo quita y reabre la inscripción
      for (const p of picks) { r.picked.push(p); conf()[p] = 'ok'; }
      setStage('sorteo');
      save(); notify();
      return res.json({ winner: picks[0], picks, picked: r.picked, drawn: ins.length > n });
    }
    // Sin inscritos no se sortea a cualquiera (Cote, 1 ene: «habíamos dejado que los roscos, que todos los juegos eran con
    // inscripción voluntaria. No por sorteo así a cualquiera»): el paso que sigue es abrir (o reabrir) la inscripción.
    // Antes, si nadie se inscribía o ya habían salido todos, se sorteaba entre todos los conectados, con «¿Quieres jugar?»
    return fail(res, 400, signups().length ? 'No quedan inscritos por sortear: reabre la inscripción' : 'No hay inscritos: abre la inscripción');
  });

  // El panel del sorteo pone la tómbola en pantalla al abrirse. Si cambia el juego (El Rosko ↔ ¿Quién quiere ser
  // ganador?), el sorteo parte de nuevo: los elegidos de un juego no pasan al otro
  app.post('/api/raffle/open', requireAdmin, (req, res) => {
    const game = GAMES[(req.body || {}).game] ? req.body.game : 'rosco';
    if (gameOf(db.raffle) !== game) Object.assign(db.raffle, { picked: [], roll: null, confirm: {}, declined: [], partida: (db.raffle.partida || 0) + 1 }, blankInsc()); // otro juego: otra partida (la llave del QR cambia)
    db.raffle.game = game;
    db.raffle.mode = 'rosco';
    save();
    setStage('sorteo', { abrir: true }); // abrir el panel no cierra un bingo a medias (Cote, 26 dic); sí sortear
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
    if ((r.roll && r.roll.winner === name && Date.now() - r.roll.at < ROLL_MS) || (rollingDraw(r) && r.drawRoll.picks.includes(name))) return fail(res, 409, 'Espera a que termine el sorteo en pantalla');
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
    db.raffle.signups = signups().filter((n) => n !== name); // quitado por el animador: no vuelve a salir de los anotados
    delete conf()[name];
    if (db.raffle.roll && db.raffle.roll.winner === name) db.raffle.roll = null;
    save();
    res.json({ picked: db.raffle.picked });
  });

  app.post('/api/raffle/reset', requireAdmin, (_req, res) => {
    db.raffle = { picked: [], roll: null, confirm: {}, declined: [], game: gameOf(db.raffle), partida: (db.raffle.partida || 0) + 1, ...blankInsc() }; // otra partida: la llave del QR cambia
    save(); notify();
    res.json({ ok: true });
  });

  // ---------- Inscripción desde el celular (Cote, 26 dic) ----------
  // El animador abre (60 s) o cierra las inscripciones
  app.post('/api/raffle/signup', requireAdmin, (req, res) => {
    const r = db.raffle;
    const on = !!(req.body || {}).on;
    if (on && r.picked.length >= GAMES[gameOf(r)].max) return fail(res, 400, 'Ya están todos los participantes');
    if (on && rollingDraw(r)) return fail(res, 400, 'Espera a que termine el sorteo en curso');
    r.signup = on;
    r.signupUntil = on ? Date.now() + SIGNUP_MS : 0;
    if (on) { r.signupAt = Date.now(); r.mode = 'rosco'; r.roll = null; r.batch = null; setStage('sorteo'); }
    save(); notify();
    res.json({ signup: signupOn(), clockUntil: r.signupUntil });
  });
  // Desde el celular: «Anotarme». Con el nombre con que entró a la sala; una vez por persona
  app.post('/api/raffle/join', (req, res) => {
    const b = req.body || {};
    const pl = (((db.sessions || {})[String(b.sid || '')] || {}).players || {})[String(b.token || '')];
    if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
    if (!signupOn()) return fail(res, 409, 'Las inscripciones están cerradas en este momento');
    const r = db.raffle;
    if (r.picked.some((n) => key(n) === key(pl.name))) return fail(res, 409, 'Ya saliste elegido');
    if (signups().some((n) => key(n) === key(pl.name))) return res.json({ ok: true, n: signups().length });
    if (signups().length >= 500) return fail(res, 409, 'Ya se completaron las inscripciones');
    addSignup(pl.name);
    return res.json({ ok: true, n: signups().length });
  });
  function addSignup(name) {
    signups().push(name);
    db.raffle.declined = declined().filter((n) => key(n) !== key(name)); // se inscribió: vuelve a poder salir
    save(); notify();
  }
  // Sala simulada: las personas virtuales también se inscriben (más o menos 1 de cada 12, y al menos 4; cada una a su ritmo). Va aquí y
  // no en simulador.js porque ese archivo es del Grand Prix en vivo (resumen fijo en test/api/gp-simulacion.vivos.json)
  let simAt = 0;
  const simInsc = () => {
    const m = db.sim; const r = db.raffle;
    if (!m || !Array.isArray(m.bots) || !signupOn() || simAt === r.signupAt) return;
    simAt = r.signupAt;
    const s = (db.sessions || {})[m.sid];
    // Como ya no se sortea entre todos los conectados (Cote, 1 ene), siempre se inscriben al menos 4 (los cupos de El Rosko
    // y uno más), para que la sala simulada se pueda jugar también con pocas personas virtuales
    const yaEsta = (b) => { const pl = s && s.players && s.players[b.token]; return !pl || signups().some((n) => key(n) === key(pl.name)) || r.picked.some((n) => key(n) === key(pl.name)); };
    const seguro = new Set(shuffle(m.bots.filter((b) => !yaEsta(b))).slice(0, 4));
    for (const b of m.bots) {
      if (!seguro.has(b) && crypto.randomInt(1000) >= 85) continue;
      setTimeout(() => {
        const pl = s && s.players && s.players[b.token];
        if (!pl || !signupOn() || db.raffle.signupAt !== simAt) return;
        if (signups().some((n) => key(n) === key(pl.name)) || db.raffle.picked.some((n) => key(n) === key(pl.name))) return;
        addSignup(pl.name);
      }, seguro.has(b) ? 1500 + crypto.randomInt(5000) : 2000 + crypto.randomInt(16000)).unref(); // los 4 seguros, en los primeros segundos
    }
  };
  // El Rosko elegido otra vez en el menú de juegos: si los sorteados ya se cargaron en un rosko, el sorteo parte en blanco
  // (sin los anotados del rosko anterior)
  const fresh = () => {
    const r = db.raffle;
    if (gameOf(r) !== 'rosco' || r.mode === 'tie') return;
    const lastAt = Math.max((r.roll || {}).at || 0, (r.batch || {}).at || 0);
    const w = Object.values(db.wheels || {}).sort((x, y) => y.created - x.created)[0];
    if (w && lastAt && w.created > lastAt) { db.raffle = { picked: [], roll: null, confirm: {}, declined: [], game: 'rosco', ...blankInsc() }; save(); }
  };
  // Al agotarse el reloj, las inscripciones se cierran solas
  setInterval(() => {
    const r = db.raffle;
    if (r && r.signup && r.signupUntil && Date.now() >= r.signupUntil) { r.signup = false; save(); notify(); }
    simInsc();
  }, 500).unref();
  // Llave del QR del animador (Cote, 26 dic: «si tenemos 4 confirmados y necesito 5, yo poder con el QR agregar a alguien
  // manualmente»): la persona queda como sorteada y confirmada, sin tómbola y sin «¿Quieres jugar?» (el animador la llamó).
  // En ¿Quién quiere ser ganador?, como el siguiente concursante. Devuelve un texto de error o null.
  const llave = (name) => {
    const r = db.raffle; const g = gameOf(r);
    if (r.mode === 'tie') return 'Ahora hay un desempate del bingo';
    if ((r.roll && Date.now() - r.roll.at < ROLL_MS) || rollingDraw(r)) return 'Espera a que termine el sorteo en pantalla';
    const have = r.picked.find((n) => key(n) === key(name));
    if (!have && r.picked.length >= GAMES[g].max) return g === 'desafio' ? 'Ya están los 4 participantes de esta partida' : 'Ya están todos los participantes';
    if (have) conf()[have] = 'ok';
    else { r.picked.push(name); conf()[name] = 'ok'; r.mode = 'rosco'; }
    r.llaves = (r.llaves || []).filter((n) => key(n) !== key(name)).concat(have || name); // el panel anuncia «Entró con el QR»
    r.llaveAt = Date.now(); // (pickAt: si después se carga el rosko, ya están en el juego)
    r.declined = declined().filter((n) => key(n) !== key(name));
    save(); notify();
    return null;
  };
  // Cuándo salieron los últimos sorteados (la tómbola o la inscripción): si después se cargó un rosko, ya están en el juego
  const pickAt = () => { const r = db.raffle || {}; return Math.max((r.roll || {}).at || 0, (r.batch || {}).at || 0, (r.drawRoll || {}).at || 0, r.llaveAt || 0); };
  return { fresh, llave, pickAt, game: () => gameOf(db.raffle) };
};
