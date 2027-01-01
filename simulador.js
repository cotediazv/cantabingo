// El simulador con el motor nuevo del Grand Prix (26 dic: el de /gps, gps/simulador.js, también en vivo). `base`: las
// personas virtuales de /gps llaman a /gps/api/… (en la sala simulada, sin `base`)
// Sala simulada (pedido de Cote, 23 nov: «crear sala simulada… que hayan 120 personas virtuales jugando de manera como
// lo hacen las personas… para poder probar los juegos de buena manera… responden todos los juegos y participan para
// hacer una simulación completa sin tener que yo loguearme con distintos celulares»).
// Es una sala de juegos normal (las pantallas, el GC y los paneles funcionan igual) con N personas virtuales dentro.
// Cada persona virtual entra con nombre, apellido y lugar, y juega por el mismo camino que un celular: llama a las mismas
// direcciones del servidor que el celular (así se prueba de verdad), con su propio nivel de acierto y su propia rapidez:
//   - Bingo: tienen su cartón abierto (cuentan como conectadas), así que ganan solas como cualquier persona.
//   - Sorteo de concursantes: si salen sorteadas, contestan «Sí, quiero jugar» (a veces «prefiero jugar online»).
//   - El Rosko: contestan la Trivia del Rosko con las 3 alternativas.
//   - El Festival y El objeto más extraño: algunas se inscriben con su canción u objeto, votan del 1 al 10 y en la final.
//   - Votación del juego: votan por un juego.
//   - El último en pie: contestan cada pregunta.
//   - El Gran Premio: algunas piden ser piloto, eligen equipo (y a veces se cambian), los pilotos virtuales tocan su
//     botón y el público toca para darle barra a su equipo (y su turbo).
//   - ¿Quién quiere ser ganador?: contestan la Trivia del Ganador (4 alternativas, antes de la respuesta definitiva).
// No piden canciones de karaoke (eso escribiría en la planilla real del local). No quedan en el registro de clientes ni
// en los registros de conectados. Al cerrar la sala, desaparecen.
const crypto = require('crypto');

const FIRST = ['Camila', 'Valentina', 'Javiera', 'Catalina', 'Fernanda', 'Constanza', 'Francisca', 'Daniela', 'Antonia', 'Martina', 'Isidora', 'Sofía', 'Josefa', 'Carolina', 'Paula', 'Macarena', 'Bárbara', 'Gabriela', 'María José', 'Trinidad',
  'Matías', 'Sebastián', 'Benjamín', 'Nicolás', 'Felipe', 'Diego', 'Joaquín', 'Tomás', 'Cristóbal', 'Vicente', 'Martín', 'Ignacio', 'Francisco', 'Rodrigo', 'Gonzalo', 'Pablo', 'Andrés', 'Juan Pablo', 'Agustín', 'Maximiliano'];
const LAST = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Rodríguez', 'López', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores', 'Espinoza', 'Valenzuela',
  'Castillo', 'Tapia', 'Reyes', 'Gutiérrez', 'Castro', 'Pizarro', 'Álvarez', 'Vásquez', 'Sánchez', 'Fernández', 'Ramírez', 'Carrasco', 'Gómez', 'Cortés', 'Herrera', 'Núñez', 'Jara', 'Vergara', 'Rivera', 'Figueroa'];
const SONGS = [['Lamento boliviano', 'Enanitos Verdes'], ['Ella baila sola', 'Peso Pluma'], ['La flaca', 'Jarabe de Palo'], ['De música ligera', 'Soda Stereo'], ['Tren al sur', 'Los Prisioneros'], ['Rayando el sol', 'Maná'],
  ['Mi gran noche', 'Raphael'], ['Hijo de la luna', 'Mecano'], ['Bailando', 'Enrique Iglesias'], ['Corazón espinado', 'Santana'], ['Vivir mi vida', 'Marc Anthony'], ['Despacito', 'Luis Fonsi'], ['La bicicleta', 'Shakira'], ['El aprendiz', 'Malú']];
const THINGS = ['Un paraguas sin tela', 'Una cuchara doblada', 'Un calcetín sin par', 'Las llaves de un auto que ya no tengo', 'Un control remoto sin pilas', 'Una foto carnet de 1998', 'Un llavero de Viña del Mar',
  'Una tapa de botella de 1985', 'Un zapato de guagua', 'Un boleto de micro antiguo', 'Un cargador que no sirve para nada', 'Un huevo de chocolate vacío', 'Un peine sin dientes'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const { gpCurva, gpCarrilLat, GP_ANCHO, GP_LARGO, GP_LAT_MURO } = require('./gp-fisica.js'); // la curva de la pista del Grand Prix (0 en la recta, 1 en la curva)

// La velocidad de curva de los bots, en parte de la máxima por su ritmo (/gps ronda 6, consejo, videojuegos 1: con 0,62 el
// mejor bot quedaba 15 s atrás de una persona que maneja bien). Con 0,76 (test/api/gps-ronda6.test.js): el mejor (q 0,96)
// queda de 1 a 3 s atrás de una persona que maneja bien y el más lento (q 0,84) le gana a quien no dobla.
// Ronda 7 (pista ×1,4, Cote 22 dic): con el muro más lejos los virtuales tocaban menos el muro y el mejor quedaba a 0,3 s:
// 0,74 lo deja otra vez a 1,5 s (antes 0,76).
// Ronda 8 (Cote 22 dic: «uno no debería frenar para las curvas»): con más agarre (GP_GRIP 0,74 en el celular) quien maneja
// bien pasa las curvas a fondo (48,2 s); los virtuales tampoco frenan más para la curva que su ritmo (1): el mejor queda a 2,7 s
// y el más lento a 8,8 s (0,74 los dejaba a 12,9 s).
const GP_BOT_CURVA = 1;
const gpBotCon = (db, post) => (b, sid) => { // (/gps ronda 6: fuera del módulo, para probarlo con la carrera de prueba)
    const c0 = db.carrera; const run = c0 && c0.run; if (!c0 || c0.phase !== 'race' || !run || run.done) return;
    const me = (c0.riders || []).find((r) => r.token === b.token && !r.out); if (!me || run.reach[me.horse]) return;
    const cfg = c0.cfg || {}; const vmax = cfg.gpVmax || 16; const M = cfg.metaToques || 750; const V = Math.max(1, Math.round(cfg.vueltas || 5)); const per = M / V;
    const g0 = (run.gp || {})[b.token] || { v: 0 }; const d = (run.adv[me.horse] || 0) + (run.dist[b.token] || 0); const v = g0.v || 0; const now = Date.now();
    const lane = gpCarrilLat(me.horse); // su carril (4 carriles)
    if (b.gp == null || b.gp.gen !== `${c0.gen}:${c0.race}:${run.start}`) { // cada práctica, vuelta lanzada y carrera parte de cero
      const k = Math.max(0, Math.min(1, (b.skill - 0.45) / 0.47)); // 0 el más torpe, 1 el mejor
      b.gp = { gen: `${c0.gen}:${c0.race}:${run.start}`, q: 0.84 + 0.12 * k + rnd(-0.01, 0.01), err: 0.12 - 0.09 * k, hit: 0, lat: run.lat0 && run.lat0[me.horse] != null ? run.lat0[me.horse] : me.gl != null ? me.gl : lane /* parte donde lo pone el servidor: su cajón de la parrilla o, en la clasificación, la línea de meta (Cote, 27 dic) */, tl: null, curva: '', mal: false, drift: 0, def: 0 };
    }
    const G = b.gp; const top = vmax;
    if ((run.gp || {})[b.token] && g0.lat != null && G.env != null && Math.abs(g0.lat - G.env) > 0.02) G.lat = g0.lat; // (autos chocadores, Cote 22 dic: si un choque lo corrió de lado, el virtual sigue desde donde lo dejó el servidor) // Grand Prix sin tap (22 dic): sin el 70 % sin batería; el turbo lo piden abajo
    const vc = vmax * GP_BOT_CURVA * G.q; const f = d / per; const k0 = gpCurva(f);
    // ¿viene una curva? frena lo justo para llegar a su velocidad de curva
    let ahead = 0; for (let a = 1; a <= 30; a += 1) if (gpCurva((d + a) / per)) { ahead = a; break; }
    const dec = 4 + 4 * (v / vmax) * (v / vmax); const need = ahead && v > vc && (v * v - vc * vc) / (2 * dec) >= ahead - 1.5;
    const nC = k0 || ahead ? `${Math.floor((d + (ahead || 0)) / per)}:${gpCurva((d + (ahead || 0)) / per)}` : ''; if (nC && nC !== G.curva) { G.curva = nC; G.mal = chance(G.err); }
    let th = 1; let br = 0;
    if (k0) th = v < vc ? 0.9 : 0.1; else if (need && !G.mal) { th = 0; br = Math.min(1, (v - vc) / 2); } else if (v > top * G.q) th = 0.2;
    // se equivocó: entró pasado, se abre y toca el muro
    if (k0 && G.mal && v > vc * 1.08) { G.drift = Math.min(1, G.drift + 0.3); if (G.drift >= 1) { G.hit += 1; G.drift = 0.3; G.mal = false; } } else G.drift = Math.max(0, G.drift - 0.2);
    // de lado: su carril; en la curva, la cuerda si está libre; pasar al de adelante; defenderse del de atrás
    const otros = (c0.riders || []).filter((r) => !r.out && r.token !== b.token).map((r) => { const o = (run.gp || {})[r.token] || {}; return { d: (run.adv[r.horse] || 0) + (run.dist[r.token] || 0), v: o.v || 0, lat: o.lat != null ? o.lat : gpCarrilLat(r.horse) }; });
    const libre = (L) => !otros.some((o) => Math.abs(o.d - d) < GP_LARGO + 1.5 && Math.abs(o.lat - L) < GP_ANCHO); // (autos del ancho del carril, Cote 22 dic)
    let tgt = G.tl != null ? G.tl : lane;
    const tapa = otros.find((o) => o.d > d && o.d - d < GP_LARGO + 2.5 && Math.abs(o.lat - G.lat) < GP_ANCHO && v >= o.v);
    if (tapa) { const opts = [G.lat + 0.5, G.lat - 0.5].filter((L) => L > -GP_LAT_MURO - 0.01 && L < GP_LAT_MURO && libre(L)); /* un carril al lado */ if (opts.length) G.tl = opts[0]; tgt = G.tl != null ? G.tl : tgt; }
    else if ((k0 || ahead && ahead < 8) && libre(gpCarrilLat(0))) tgt = gpCarrilLat(0); // la cuerda (el carril de adentro)
    else if (G.tl != null && !otros.some((o) => Math.abs(o.d - d) < 8)) { G.tl = null; tgt = lane; }
    const atras = otros.find((o) => o.d < d && d - o.d < 3 && o.v > v + 0.5);
    if (atras && now - G.def > 2000 && chance(0.5)) { G.def = now; const L1 = gpCarrilLat(Math.max(0, Math.min(3, Math.round((atras.lat + 0.75) / 0.5)))); if (libre(L1) || Math.abs(L1 - G.lat) < 0.05) { G.tl = L1; tgt = G.tl; } } // se defiende: se pone en el carril del de atrás (si está libre)
    if (G.drift > 0) tgt = G.lat + (GP_LAT_MURO - G.lat) * G.drift;
    G.lat += (tgt - G.lat) * Math.min(1, 0.25 * (0.4 + v / vmax));
    G.env = Math.round(G.lat * 100) / 100;
    post('/api/carrera/drive', { sid, token: b.token, th: Math.round(th * 100) / 100, br: Math.round(br * 100) / 100, hit: G.hit, off: 0, lat: G.env, lb: 1 });
    // (el turbo ya no se pide: es automático al llenarse la batería del equipo; Cote, 26 dic)
    G.salio = !k0 && G.k0 > 0; G.k0 = k0;
  };

module.exports = function simulador({ app, db, save, requireAdmin, fail, port, placesFor, fakeConnect, wheel, carrera = { lastNow: () => null }, base: baseUrl = '' }) {
  const crTaps = new Map(); // toques de cada persona virtual en la carrera en curso
  // los 5 que se inscriben seguro en cada inscripción de Las 500 Millas (Cote, 1 ene: ya no hay sorteo entre todos los de la sala)
  let crSegK = ''; let crSegS = new Set();
  const crSeg = (k, bots) => { if (k !== crSegK) { crSegK = k; const a = bots.map((x) => x.token); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } crSegS = new Set(a.slice(0, 5)); } return crSegS; };
  const base = baseUrl || `http://127.0.0.1:${port}`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const sim = () => { const m = db.sim; return m && db.sessions[m.sid] ? m : null; };
  // Lo que ya hizo cada persona virtual en cada juego (en memoria: si el servidor se reinicia, vuelven a jugar desde ahí)
  const done = new Set();
  const once = (k) => (done.has(k) ? false : (done.add(k), true));

  // Crear: una sala ya abierta (la acaba de crear el panel) pasa a ser simulada y se llena de personas virtuales
  app.post('/api/sim/start', requireAdmin, async (req, res) => {
    const sid = String((req.body || {}).sid || '');
    const s = db.sessions[sid];
    if (!s) return fail(res, 404, 'La sala no existe');
    const n = Math.max(5, Math.min(300, Number((req.body || {}).n) || 120));
    const places = placesFor(s.theme || 'frida');
    s.sim = true;
    db.sim = { sid, bots: [], n };
    save();
    const used = new Set();
    const bots = [];
    for (let i = 0; i < n; i++) {
      let first; let last;
      do { first = pick(FIRST); last = `${pick(LAST)} ${pick(LAST)}`; } while (used.has(first + last));
      used.add(first + last);
      const r = await post(`/api/sessions/${sid}/join`, { name: first, surname: last, place: places.length ? pick(places) : '' });
      if (!r || !r.token) continue;
      // nivel de acierto propio (unos saben más que otros) y rapidez propia para contestar
      bots.push({ token: r.token, name: `${first} ${last}`.toLocaleUpperCase('es'), skill: rnd(0.45, 0.92), speed: rnd(0.6, 1.6), active: rnd(0.85, 0.99) });
    }
    db.sim.bots = bots;
    save();
    for (const b of bots) fakeConnect(sid, b.token);
    return res.json({ ok: true, n: bots.length });
  });
  app.get('/api/sim', (_req, res) => { const m = sim(); res.json(m ? { on: true, sid: m.sid, n: m.bots.length, vista: db.demoVista || '' } : { on: false, vista: db.demoVista || '' }); });

  // ---------- Demo del GC Master (pedido de Cote, 23 y 24 nov) ----------
  // Dirección de la vista 3D de Code 4 (la copia que calcula las luces en el navegador, sin tocar las luces reales)
  app.post('/api/sim/vista', requireAdmin, (req, res) => {
    const url = String((req.body || {}).url || '').trim();
    if (url && !/^(https:\/\/|\/)[^\s"'<>]+$/.test(url)) return fail(res, 400, 'La dirección tiene que empezar con https:// o con /');
    db.demoVista = url.slice(0, 400);
    save();
    res.json({ vista: db.demoVista });
  });
  // La persona protagonista: quien está en el escenario según el juego en pantalla (o la que se eligió)
  const byName = (s, name) => { if (!name) return null; const t = Object.keys(s.players).find((k) => s.players[k].name === name); return t || null; };
  function protagonist(s) {
    const st = db.stage;
    if (st === 'rueda') {
      const w = Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0];
      const c = w && w.players && w.players[w.turn];
      const t = c && byName(s, c.name); if (t) return { token: t, why: 'su turno en El Rosko' };
    }
    if (st === 'voto' && db.vote) {
      const v = db.vote; const id = v.open || v.onstage || (v.winner && v.winner.id);
      const p = (v.players || []).find((x) => x.id === id);
      if (p && p.by && s.players[p.by]) return { token: p.by, why: v.mode === 'karaoke' ? 'en El Festival' : 'muestra su objeto' };
    }
    if (st === 'enpie' && db.enpie) {
      const e = db.enpie; const f = e.fin;
      if (f && f.players && f.players[f.turn] && s.players[f.players[f.turn].token]) return { token: f.players[f.turn].token, why: 'su turno en la final' };
      const t = byName(s, e.winner && e.winner.name); if (t) return { token: t, why: 'ganó El último en pie' };
    }
    if (st === 'desafio' && db.desafio) { // ¿Quién quiere ser ganador?: quien está jugando (el principal o, si entró, el suplente)
      const d = db.desafio; const t = d.phase === 'swap' ? null : byName(s, d.player);
      if (t) return { token: t, why: (d.team || []).length > 1 ? 'el reemplazo en ¿Quién quiere ser ganador?' : 'en ¿Quién quiere ser ganador?' };
    }
    if (st === 'sorteo') {
      const r = db.raffle || {};
      const t = byName(s, s.tieWinner && s.tieWinner.name) || byName(s, (r.picked || [])[(r.picked || []).length - 1]);
      if (t) return { token: t, why: 'salió en el sorteo' };
    }
    const res = (s.results || []).filter((r) => r.validated && !r.dismissed);
    const w = res[res.length - 1]; const t = w && byName(s, w.name);
    if (t) return { token: t, why: 'ganó el bingo' };
    return null;
  }
  app.get('/api/sim/protagonista', requireAdmin, (req, res) => {
    const s = Object.values(db.sessions)[0];
    if (!s) return res.json({ sid: null, token: null, people: [] });
    const people = Object.entries(s.players).map(([token, p]) => ({ token, name: p.name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    const asked = String(req.query.token || '');
    let r = asked && s.players[asked] ? { token: asked, why: 'elegida' } : protagonist(s);
    if (!r && people.length) r = { token: people[0].token, why: 'nadie en el escenario todavía' };
    res.json({ sid: s.id, token: r ? r.token : null, name: r ? s.players[r.token].name : '', why: r ? r.why : '', people });
  });

  // ---------- Cada segundo: las personas virtuales miran lo que está pasando y actúan, cada una a su ritmo ----------
  const delay = (b, lo, hi) => rnd(lo, hi) * 1000 * b.speed;
  const tick = () => {
    const m = sim();
    if (!m) { if (db.sim) { db.sim = null; done.clear(); for (const t of timers) clearTimeout(t); timers.clear(); save(); } return; }
    const sid = m.sid;
    for (const b of m.bots) fakeConnect(sid, b.token); // también después de un reinicio del servidor
    const stage = db.stage || 'bingo';

    // Sorteo de concursantes: quien sale sorteado contesta si quiere jugar (también cada vez que sale entre los inscritos:
    // la tómbola de los inscritos no tiene roll, la marca es la del grupo que salió, batch.at; 26 dic)
    const r = db.raffle || {};
    for (const name of r.picked || []) {
      const b = m.bots.find((x) => x.name === name);
      if (!b || ((r.confirm || {})[name] === 'ok') || !once(`raffle:${(r.roll && r.roll.at) || (r.batch && r.batch.at) || ''}:${name}`)) continue;
      later(6800 + delay(b, 0.5, 2.5), () => post('/api/raffle/answer', { sid, token: b.token, play: chance(0.9) }));
    }

    // El Rosko: la Trivia del Rosko (3 alternativas)
    if (stage === 'rueda' && wheel && wheel.crowdNow) {
      const q = wheel.crowdNow();
      if (q && once(`rosco:${q.id}:${q.key}`)) {
        for (const b of m.bots) {
          if (!chance(b.active)) continue;
          const right = chance(b.skill);
          const wrong = q.options.filter((o) => o !== q.answer);
          later(delay(b, 1.5, 9), () => post(`/api/wheels/${q.id}/crowd`, { sid, token: b.token, key: q.key, choice: right ? q.answer : pick(wrong) }));
        }
      }
    }

    // El Festival y El objeto más extraño
    const v = db.vote;
    if (stage === 'voto' && v) {
      const karaoke = v.mode === 'karaoke';
      if (v.phase === 'voting' && v.signup) {
        // se inscribe más o menos 1 de cada 12 (con 120 personas, unas 10; si son más que los cupos, hay sorteo), y siempre al
        // menos 2: con 1 solo el concurso no avanza (Cote, 2 ene: «si es multijugador, no puede ser monojugador»)
        for (const [k, b] of m.bots.entries()) {
          if (!once(`join:${v.gen}:${b.token}`) || !(k < 2 || chance(0.08))) continue;
          const [song, artist] = pick(SONGS);
          later(delay(b, 3, 30), () => post('/api/vote/join', karaoke ? { sid, token: b.token, song, artist } : { sid, token: b.token, thing: pick(THINGS) }));
        }
      }
      if (v.phase === 'voting' && v.open) {
        const who = (v.players || []).find((p) => p.id === v.open);
        const taste = rnd(-1.5, 1.5); // a unos les gusta más que a otros
        for (const b of m.bots) {
          if (!who || who.by === b.token || !chance(b.active) || !once(`nota:${v.gen}:${v.open}:${b.token}`)) continue;
          const note = Math.max(1, Math.min(10, Math.round(rnd(5, 10) + taste)));
          later(delay(b, 1, karaoke ? 14 : 6), () => post('/api/vote/cast', { sid, token: b.token, value: note, id: v.open }));
        }
      }
      if (v.phase === 'final' && v.final && v.final.open) {
        const ids = v.final.ids || [];
        const fav = chance(0.5) ? 0 : 1;
        for (const b of m.bots) {
          if (!ids.length || !chance(b.active) || !once(`final:${v.gen}:${b.token}`)) continue;
          later(delay(b, 1, 6), () => post('/api/vote/cast', { sid, token: b.token, value: ids[chance(0.62) ? fav : 1 - fav] }));
        }
      }
    }

    // Votación del próximo juego
    const gv = db.gameVote;
    if (stage === 'votojuego' && gv && gv.phase === 'voting' && Date.now() < gv.until) {
      const favs = (gv.options || []).slice().sort(() => Math.random() - 0.5);
      for (const b of m.bots) {
        if (!favs.length || !chance(b.active) || !once(`gv:${gv.id}:${gv.round}:${b.token}`)) continue;
        const choice = chance(0.45) ? favs[0] : pick(favs);
        later(delay(b, 1, 14), () => post('/api/gamevote/vote', { sid, token: b.token, game: choice }));
      }
    }

    // El último en pie
    const e = db.enpie;
    if (stage === 'enpie' && e && e.phase === 'question' && e.q) {
      for (const b of m.bots) {
        if (!once(`enpie:${e.gen}:${e.n}:${b.token}`) || !chance(b.active)) continue;
        const p = Math.max(0.05, b.skill - (e.q.level === 'm' ? 0.2 : 0));
        const right = chance(p);
        const pickNo = right ? e.q.correct : pick([0, 1, 2].filter((x) => x !== e.q.correct));
        later(delay(b, 1.5, 8), () => { const now = db.enpie; if (now && now.phase === 'question' && now.n === e.n && now.gen === e.gen) post('/api/enpie/answer', { sid, token: b.token, pick: pickNo }); });
      }
    }
    // El Gran Premio: los pilotos tocan y el público le da barra a su equipo (el que le asignó la Sala)
    // Toques en este segundo: cada persona tiene su ritmo (10 a 12, algunos 9 o 13) y, después de unos 12 s tocando, se
    // cansa y baja de a poco hasta 8 o 9 (Cote, 13 dic)
    // Los pilotos tocan con UN dedo (Code 0 por Cote, 13 dic): de 6,5 a 8 por segundo al partir y, cansados, 5 a 6
    const tapsNow = (b, secs, pilot) => {
      if (b.crRate == null) { b.crRate = Math.max(8.5, Math.min(13.5, rnd(10, 12) + (b.skill - 0.6) * 3)); b.crTired = rnd(8, 9.2); }
      if (b.crRate1 == null) { b.crRate1 = Math.max(9.5, Math.min(13, rnd(10, 12) + (b.skill - 0.6) * 2)); b.crTired1 = rnd(8, 9); } // los pilotos tocan 10 a 12 por segundo (con el tope de 12; Cote, 13 dic)
      const k = Math.max(0, Math.min(1, (secs - 12) / 18));
      const r = pilot ? b.crRate1 - k * Math.max(0, b.crRate1 - b.crTired1) : b.crRate - k * Math.max(0, b.crRate - b.crTired);
      return Math.max(0, Math.round(r + rnd(-1, 1)));
    };
    const cr = db.carrera;
    // Grand Prix: los pilotos virtuales manejan como personas, cada uno con su nivel (Cote por Duet, 20 dic: «sigue siendo
    // automático»; «que de verdad se compita y no gane quien no mueve el teléfono»; «que haya emoción de sobrepasar»). Con la
    // misma física del servidor (gp-fisica.js), 4 veces por segundo mandan acelerador y freno de 0 a 1 y dónde van de lado:
    //   - su ritmo (q): el mejor hace un 96 % de una vuelta limpia de una persona que maneja bien y el peor un 85 %
    //     (calibrado con la física: velocidad de curva 77 % de la máxima por q, GP_BOT_CURVA, y en la recta hasta su tope por q);
    //   - frenan antes de cada curva lo justo para llegar a su velocidad de curva y buscan la cuerda (por adentro) si está libre;
    //   - aspiran detrás de otro y, si alcanzan al de adelante en su carril, se cambian de carril para pasarlo;
    //   - defienden: si uno más rápido viene pegado atrás, se le ponen delante (una vez cada 2 s);
    //   - a veces se equivocan: entran pasados a la curva y tocan el muro.
    // Sin batería (al 70 %) o con batería (al 100 %), igual que las personas. Así el que maneja bien les gana y el que deja el
    // celular quieto (en neutro no avanza; acostado sin doblar choca en cada curva) pierde.
    const gpBot = gpBotCon(db, post);
    // La trivia de carreras del público (Cote, 26 dic; en vivo desde el 27 dic): casi todos responden dentro de los 6 s; aciertan según su nivel
    // (skill) y a veces alguno no responde. GPT_SIM_TRIVIA=0 (solo en las pruebas): el público virtual no responde
    const desBot = (b, sid) => {
      if (process.env.GPT_SIM_TRIVIA === '0') return;
      const c0 = db.carrera; const G2 = c0 && c0.gpx; const d0 = G2 && G2.des; if (!d0 || d0.closed || Date.now() < d0.at - 1000) return;
      if (!once(`des:${c0.gen}:${d0.n}:${b.token}`) || !chance(Math.max(0.6, b.active || 0.85))) return;
      const bien = chance(b.skill || 0.6); const alt = bien ? d0.ok : (d0.ok + 1 + Math.floor(rnd(0, 3))) % 4;
      const at = d0.at + rnd(0.25, 0.9) * d0.dur - Date.now();
      later(Math.max(0, at), () => post('/api/carrera/des', { sid, token: b.token, n: d0.n, alt }));
    };
    if (stage === 'carrera' && cr && cr.team) {
      const riders = new Set((cr.riders || []).filter((r) => !r.out).map((r) => r.token));
      if (cr.phase === 'lobby' && !(cr.riders || []).length) {
        // Con la inscripción del Grand Prix en vivo (Cote, 26 dic: «igual que para el Festival»), se anotan mientras está abierta
        // (unos 8 de cada 100, en los primeros 20 s); sin inscripción, como antes
        const ins = cr.insc; const ik = ins ? (ins.open ? `i${ins.until}` : null) : '';
        // Como ya no se sortea entre todos los de la sala (Cote, 1 ene: «Saca ese sorteo»), con la inscripción abierta se
        // inscriben siempre al menos 5 (los 5 autos), en los primeros segundos, para que la sala simulada pueda seguir jugando
        const seg = ins && ik ? crSeg(`${cr.gen}:${ik}`, m.bots) : null;
        if (ik !== null) for (const b of m.bots) if (once(`crvol:${cr.gen}:${ik}:${b.token}`) && ((seg && seg.has(b.token)) || chance(0.08))) later(seg && seg.has(b.token) ? delay(b, 1, 6) : delay(b, 1, ins ? 20 : 10), () => post('/api/carrera/vol', { sid, token: b.token }));
      }
      // Los pilotos sorteados confirman en su celular («Sí, quiero»), casi siempre que sí
      if (cr.phase === 'lobby') for (const r of cr.riders || []) if (r.ok === false) { const bt = m.bots.find((x) => x.token === r.token); if (bt && once(`crok:${cr.gen}:${r.token}`)) later(delay(bt, 1, 4), () => post('/api/carrera/ok', { sid, token: r.token, yes: !chance(0.05) })); }
      // Ya no eligen equipo: la Sala reparte a las personas conectadas, parejo (Cote, 13 dic); las virtuales cuentan como conectadas
      const early = cr.run && cr.run.early; // el que ganó la carrera anterior parte antes (y su barra con él)
      if (cr.phase === 'race' && cr.run && !cr.run.done && Date.now() >= cr.run.start - (early ? early.ms : 0)) {
        const t0 = (h) => cr.run.start - (early && early.horse === h ? early.ms : 0);
        const key = `${cr.gen}:${cr.race}`;
        if (!crTaps.has(key)) { crTaps.clear(); crTaps.set(key, {}); }
        const n = crTaps.get(key); const last = carrera.lastNow();
        for (const b of m.bots) {
          // Los pilotos: tocan como la gente de verdad (Cote, 13 dic: entre 10 y 12 toques por segundo, algunos más y otros
          // menos, y al cansarse bajan a 8 o 9)
          if (riders.has(b.token) && Date.now() < t0((cr.riders.find((r) => r.token === b.token) || {}).horse)) continue;
          // Grand Prix: los pilotos virtuales manejan (acelerador casi siempre a fondo; a ratos frenan o levantan el pie)
          if (riders.has(b.token) && (cr.cfg || {}).modo === 'gp') { for (const ms of [0, 250, 500, 750]) later(ms, () => gpBot(b, sid)); continue; }
          if (riders.has(b.token)) { n[b.token] = (n[b.token] || 0) + tapsNow(b, (Date.now() - t0((cr.riders.find((r) => r.token === b.token) || {}).horse)) / 1000, true); post('/api/carrera/tap', { sid, token: b.token, n: n[b.token] }); continue; }
          if ((cr.cfg || {}).modo === 'gp') { desBot(b, sid); continue; } // Grand Prix sin tap: el público no toca; juega los desafíos
          // La barra: cada persona alienta a su equipo (más si va último); quien todavía no tiene, queda en uno al tocar
          const horse = cr.run.sup[b.token];
          if ((horse != null && Date.now() < t0(horse)) || !chance(last === horse ? 0.9 : 0.75)) continue; // a ratos descansan
          n[b.token] = (n[b.token] || 0) + tapsNow(b, (Date.now() - (horse != null ? t0(horse) : cr.run.start)) / 1000);
          post('/api/carrera/tap', { sid, token: b.token, n: n[b.token] });
        }
      }
      // (La clasificación de toques de los pilotos virtuales se quitó el 22 dic con el Grand Prix sin tap: ahora manejan la
      // práctica y la vuelta lanzada con gpBot, y el público juega los desafíos con desBot)
      // La carrera de desempate del público (si empataron en el primer lugar): los empatados tocan hasta la meta
      if (cr.phase === 'done' && cr.reveal === 'tb' && cr.tb && !cr.tb.wait && !cr.tb.winner && Date.now() >= cr.tb.start) {
        const key = `tb:${cr.gen}`;
        if (!crTaps.has(key)) { crTaps.clear(); crTaps.set(key, {}); }
        const n = crTaps.get(key); const tied = new Set(cr.tb.tokens);
        for (const b of m.bots) {
          if (!tied.has(b.token) || !chance(0.9)) continue;
          n[b.token] = (n[b.token] || 0) + tapsNow(b, (Date.now() - cr.tb.start) / 1000);
          post('/api/carrera/tap', { sid, token: b.token, n: n[b.token] });
        }
      }
    }
    // La Trivia del Ganador: responden cada pregunta antes de la respuesta definitiva (4 alternativas)
    const d = db.desafio;
    if (stage === 'desafio' && d && d.phase === 'question' && d.open && d.q) {
      for (const b of m.bots) {
        if (!once(`desafio:${d.gen}:${d.qid}:${b.token}`) || !chance(b.active)) continue;
        const p = Math.max(0.05, b.skill - (d.q.level === 'm' ? 0.15 : d.q.level === 'd' ? 0.3 : 0));
        const ok = [0, 1, 2, 3].filter((x) => !d.hidden.includes(x));
        const choice = chance(p) ? d.q.correct : pick(ok.filter((x) => x !== d.q.correct));
        const qid = d.qid;
        later(delay(b, 1.5, 12), () => { const now = db.desafio; if (now && now.qid === qid && now.open && !now.hidden.includes(choice)) post('/api/desafio/answer', { sid, token: b.token, qid, choice }); });
      }
    }
  };
  setInterval(() => { try { tick(); } catch (err) { console.error('Sala simulada:', err.message); } }, 1000).unref();
  return { isSim: (sid) => !!(db.sim && db.sim.sid === sid) };
};

module.exports.gpBotCon = gpBotCon; module.exports.GP_BOT_CURVA = GP_BOT_CURVA;
