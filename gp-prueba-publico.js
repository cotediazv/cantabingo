// /gpp: el Grand Prix nuevo desde el celular del PÚBLICO (Cote, 26 dic: quiere jugar desde su celular los desafíos como
// público, con la batería, el turbo automático y el puntaje nuevo; «Publica», pero solo esta página: el Grand Prix de los
// locales no cambia todavía).
// - Es una instancia APARTE, como /gps (gp-prueba.js): sus propias copias del motor nuevo del vivo en gpp/ (turbo automático
//   al llenarse la batería con 3 desafíos completados, 50 puntos por desafío más los puntos del equipo, el pedal nuevo) y sus
//   datos en memoria. No toca db.sessions, db.stage, las salas light, data.json, puntos ni registros, ni el juego de los
//   locales ni /gps.
// - Rutas bajo /gpp/api/… (la página /gpp reescribe /api/carrera, /api/live y /api/stage hacia aquí). Todo con la clave del
//   moderador, salvo lo que manda un celular (el de Cote o una persona virtual), que se valida con su ficha de /gpp.
// - 5 pilotos virtuales que manejan solos + público virtual (gpp/simulador.js) + Cote en el público de un equipo.
// - Parte como el juego en vivo (Cote, 27 dic: «la prueba tiene que ser eh, igual al juego»): sin pilotos y con la
//   inscripción cerrada; el botón de la barra la abre («📲 Abrir inscripciones»), las personas virtuales se inscriben de a
//   poco, se cierra (con el botón o sola, como en vivo) y «🎲 Sortear los 5 pilotos» sortea entre los inscritos; después
//   «▶ Abrir la carrera». Desde ahí avanza solo, como lo haría el panel: configuración → práctica → clasificación →
//   parrilla → carrera → podio. «⏭ Siguiente» apura la etapa; «🔁 Otra carrera» parte de nuevo.
const crypto = require('crypto');
const express = require('express');

const PAUSA = Number(process.env.GPP_PAUSA_MS) || 6000; // entre una etapa y la siguiente (más corta solo en las pruebas)
const PUBLICO = Number(process.env.GPP_PUBLICO) || 30; // personas virtuales en el público
const APELLIDOS = ['ROJAS', 'MUÑOZ', 'SOTO', 'CONTRERAS', 'SILVA', 'MARTÍNEZ', 'SEPÚLVEDA', 'MORALES', 'FUENTES', 'VALENZUELA', 'ARAYA', 'TAPIA', 'REYES', 'CASTILLO', 'PIZARRO', 'VERGARA'];
const NOMBRES = ['MATÍAS', 'VALENTINA', 'JAVIERA', 'TOMÁS', 'CATALINA', 'BENJAMÍN', 'ANTONIA', 'VICENTE', 'ISIDORA', 'JOAQUÍN', 'SOFÍA', 'AGUSTÍN', 'MARTINA', 'DIEGO', 'JOSEFA', 'FELIPE'];
const nombreBot = (i) => `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[(i + Math.floor(i / NOMBRES.length) * 5) % APELLIDOS.length]}`;

module.exports = function gpPruebaPublico({ app, isAdmin, fail, port, venue = 'kennedy' }) {
  const secreto = crypto.randomBytes(16).toString('hex'); // las llamadas internas (el «panel» automático)
  const base = `http://127.0.0.1:${port}/gpp`;
  const interno = (req) => req.get('x-gpp-interno') === secreto;
  const admin = (req) => interno(req) || isAdmin(req) || isAdmin({ get: () => String((req.query || {}).a || '') });
  const requireAdmin = (req, res, next) => (admin(req) ? next() : fail(res, 401, 'Inicia sesión como moderador'));
  const r = express.Router();
  // Lo que manda un celular (Cote o una persona virtual): se valida con su ficha, como en la sala
  const DEL_CEL = /^\/api\/carrera\/(drive|des|vol|ok|tap|team|fps)$/;
  // Ver no pide clave (como en /gps): el tablero lee sin clave el estado, la carrera y los avisos (solo lectura, sin fichas)
  const VER = /^\/api\/(gpp|carrera|stage|live)$/;
  r.use((req, res, next) => ((req.method === 'POST' && DEL_CEL.test(req.path)) || (req.method === 'GET' && VER.test(req.path)) ? next() : requireAdmin(req, res, next)));

  // ---------- Los datos de /gpp, solo en memoria ----------
  const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null };
  let sid = ''; let human = ''; let gen = 0;
  const online = new Set();
  const live = new Set();
  const aviso = () => { for (const res of live) res.write('data: cambio\n\n'); };
  const push = (p) => { if (!live.size) return; const m = `event: carrera\ndata: ${JSON.stringify(p)}\n\n`; for (const res of live) res.write(m); };
  const carrera = require('./gpp/carrera.js')({ unaCarrera: true, // una carrera, como /gps
    dir: '', app: r, db, save: () => {}, requireAdmin, fail, setStage: (st) => { db.stage = st; }, festejo: () => {}, momento: () => {},
    sidOf: () => sid, placeOf: () => '', onlineOf: () => [...online], findPlayer: (s, t) => (s === sid && ((db.sessions[sid] || {}).players || {})[t]) || null,
    playersOf: () => (db.sessions[sid] || {}).players || {}, venue: () => venue, push, notify: aviso,
  });
  require('./gpp/simulador.js')({ app: r, db, save: () => {}, requireAdmin, fail, port, base, placesFor: () => [], fakeConnect: (_s, t) => online.add(t), wheel: null, carrera });

  const host = (action, extra) => fetch(`${base}/api/carrera/host`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gpp-interno': secreto }, body: JSON.stringify({ action, ...(extra || {}) }), signal: AbortSignal.timeout(8000) })
    .then(async (x) => ({ ok: x.ok, body: await x.json().catch(() => ({})) })).catch(() => ({ ok: false, body: {} }));

  const etapa = () => {
    const s = db.carrera; if (!s || !s.team || !sid) return 'nada';
    const G = s.gpx || {}; const run = s.run;
    if (s.phase === 'lobby') { // la inscripción, como en vivo (27 dic)
      if (!s.insc) return 'inscripcion';
      if (s.insc.open) return 'inscAbierta';
      return s.riders && s.riders.length ? 'pilotos' : 'inscCerrada';
    }
    if (s.phase === 'race' && run) return run.kind === 'prac' ? 'practica' : run.kind === 'clas' ? 'clas' : 'carrera';
    if (s.phase === 'bets') return G.clas && G.clas.done ? 'parrilla' : G.prac && G.prac.done ? 'trasPractica' : 'config';
    if (s.phase === 'result' || s.phase === 'done') return 'final';
    return 'preparando';
  };

  // Una carrera nueva, como el juego en vivo (Cote, 27 dic): en modo Las 500 Millas, sin pilotos y con la inscripción sin
  // abrir; la abre el botón de la barra. Cote queda en el público (si no se inscribe)
  let armando = false;
  const armar = async () => {
    armando = true; gen += 1;
    try {
      await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
    } finally { armando = false; }
    paso = { k: '', at: Date.now() };
  };
  // Mientras la inscripción está abierta, las personas virtuales se inscriben de a poco (además de las que inscribe el
  // simulador), una cada INSC_CADA ms, hasta INSC_MAX: así hay más inscritos que los 5 cupos y se ve el sorteo
  const INSC_CADA = Number(process.env.GPP_INSC_CADA_MS) || 1500; const INSC_MAX = 9; let inscAt = 0;
  const inscribeBot = async () => {
    const s = db.carrera; const now = Date.now(); if (now - inscAt < INSC_CADA) return; inscAt = now;
    const vols = s.vols || {}; if (Object.keys(vols).length >= INSC_MAX) return;
    const b = ((db.sim && db.sim.bots) || []).find((x) => !vols[x.token]); if (!b) return;
    await fetch(`${base}/api/carrera/vol`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid, token: b.token }), signal: AbortSignal.timeout(8000) }).catch(() => {});
  };
  const nuevaSala = () => {
    sid = `gpp-${crypto.randomBytes(4).toString('hex')}`; human = crypto.randomBytes(12).toString('hex'); online.clear();
    const players = { [human]: { name: 'COTE', surname: '', place: '' } };
    const bots = [];
    for (let i = 0; i < 5 + PUBLICO; i++) {
      const t = crypto.randomBytes(12).toString('hex'); const name = nombreBot(i);
      players[t] = { name, surname: '', place: '' };
      bots.push({ token: t, name, skill: 0.45 + Math.random() * 0.47, speed: 0.6 + Math.random(), active: 0.85 + Math.random() * 0.14 });
    }
    db.sessions = { [sid]: { id: sid, theme: venue, players } };
    db.sim = { sid, bots, n: bots.length };
    online.add(human); for (const b of bots) online.add(b.token);
  };

  // El «panel» automático: lo que haría el animador, solo
  let paso = { k: '', at: 0 };
  const auto = async () => {
    if (armando || !sid) return;
    if (etapa() === 'inscAbierta') { await inscribeBot(); await fetch(`${base}/api/carrera/host`, { headers: { 'x-gpp-interno': secreto }, signal: AbortSignal.timeout(8000) }).catch(() => {}); } // (leer el panel deja que la inscripción se cierre sola al terminar su reloj, como en vivo)
    const e = etapa(); const now = Date.now();
    if (e !== paso.k) { paso = { k: e, at: now }; return; }
    const ya = now - paso.at;
    if (e === 'config' && ya > PAUSA) await host('practica', { forzar: true });
    else if (e === 'trasPractica' && ya > PAUSA) await host('clasif', { forzar: true });
    else if (e === 'parrilla' && ya > PAUSA * 1.5) await host('go', { forzar: true });
  };
  const autoT = setInterval(() => { auto().catch(() => {}); }, 500); if (autoT.unref) autoT.unref();

  const estado = () => {
    const s = db.carrera || {}; const I = s.insc; const n = Object.keys(s.vols || {}).filter((t) => !(s.nope && s.nope[t])).length; const np = (s.riders || []).length;
    return { on: !!sid, sid, token: human, etapa: etapa(), venue, insc: I ? { open: !!I.open, n, left: I.open ? Math.max(0, Math.ceil((I.until - Date.now()) / 1000)) : 0 } : null, pilotos: np,
      rev: `${gen}:${s.phase || ''}:${s.race || 0}:${s.rstep || ''}:${s.reveal || ''}:${((s.gpx || {}).clas || {}).done ? 'c' : ''}:${I ? (I.open ? 'io' : 'ic') : ''}:${np}:${(s.riders || []).filter((x) => x.ok).length}` };
  };
  r.get('/api/gpp', (req, res) => { const e = estado(); if (admin(req)) return res.json(Object.assign(e, { admin: true })); delete e.token; delete e.sid; return res.json(Object.assign(e, { admin: false })); });
  r.post('/api/gpp/start', async (_req, res) => { if (!sid) { nuevaSala(); await armar(); } res.json(estado()); });
  r.post('/api/gpp/otra', async (_req, res) => { if (armando) return fail(res, 409, 'Ya se está armando la carrera'); nuevaSala(); await armar(); aviso(); res.json(estado()); });
  r.post('/api/gpp/siguiente', async (_req, res) => {
    const e = etapa();
    const n = ((db.carrera || {}).insc || {}).n || Object.keys((db.carrera || {}).vols || {}).length;
    const act = { inscripcion: ['inscribir', { on: 1 }], inscAbierta: ['inscribir', { on: 0 }], inscCerrada: n >= 2 ? ['riders'] : ['inscribir', { on: 1 }], pilotos: ['open'],
      config: ['practica', { forzar: true }], practica: ['practicastop'], trasPractica: ['clasif', { forzar: true }], clas: ['clasifstop'], parrilla: ['go', { forzar: true }] }[e];
    if (!act) return fail(res, 409, e === 'carrera' ? 'La carrera está corriendo' : 'Nada que apurar');
    const x = await host(act[0], act[1]); if (!x.ok) return fail(res, 409, x.body.error || 'No se pudo');
    // en vivo, el inscrito que sale sorteado queda confirmado (Cote por Duet, 27 dic: «quien se inscribió ya lo hizo
    // voluntariamente»); el motor de /gpp (el mismo de /gpt) todavía pregunta: aquí se confirma igual que en vivo
    if (act[0] === 'riders') for (const r of ((db.carrera || {}).riders || [])) if (!r.ok) await host('confirm', { horse: r.horse });
    return res.json(estado());
  });
  r.get('/api/stage', (_req, res) => res.json({ show: 'carrera', venue }));
  r.get('/api/live', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders(); res.write('data: hola\n\n'); live.add(res);
    const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); live.delete(res); });
  });

  // La página: la misma plataforma, con la interfaz nueva del vivo (public/gppsim/carrera-ui.js, que carga el 3D de
  // public/gpsim/, igual al del vivo nuevo) y sus llamadas hacia /gpp/api/…
  const fs = require('fs'); const path = require('path');
  const PATCH = `<script>
    // /gpp: lo del Grand Prix va a la carrera de prueba del público (gp-prueba-publico.js), nunca a la sala en vivo
    (function () {
      var re = /^\\/api\\/(carrera|live|stage)(?=$|[/?])/;
      var tok = function () { try { return localStorage.getItem('adminToken') || ''; } catch (e) { return ''; } };
      var f0 = window.fetch;
      window.fetch = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gpp' + u; return f0.call(this, u, o); };
      var E0 = window.EventSource;
      if (E0) { var E = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gpp' + u + (u.indexOf('?') < 0 ? '?' : '&') + 'a=' + encodeURIComponent(tok()); return new E0(u, o); }; E.prototype = E0.prototype; window.EventSource = E; }
      window.__gpp = true;
    })();
  </script>`;
  app.get('/gpp', (req, res) => {
    if (/\/$/.test(req.path)) return res.redirect(301, '/gpp' + (req.originalUrl.indexOf('?') >= 0 ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''));
    fs.readFile(path.join(__dirname, 'public', 'index.html'), 'utf8', (err, html) => {
      if (err) return res.status(500).send('No se pudo abrir la página');
      return res.set('Cache-Control', 'no-cache').type('html').send(html
        .replace('<title>KRB Stage · Sala de juegos</title>', '<title>Las 500 Millas · prueba del público</title>')
        .replace('<head>', `<head>\n  ${PATCH}`)
        .replace('<link rel="stylesheet" href="styles.css">', '<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="gpsim/gp.css">\n  <link rel="stylesheet" href="gppsim/gp-vivo.css">\n  <link rel="stylesheet" href="gppsim/gpp.css">')
        .replace('<script src="gp-trivia.js"></script>\n  ', '') // (27 dic) la trivia del vivo no: va la copia de esta página
        .replace('<script src="carrera-ui.js"></script>', '<script src="gppsim/gp-trivia.js"></script>\n  <script src="gpsim/gp-publico.js"></script>\n  <script src="gppsim/carrera-ui.js"></script>\n  <script src="gppsim/gpp-ui.js"></script>')
        .replace('<body>', '<body>\n  <script>if (!/^#\\/gpp/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#/gpp");</script>'));
    });
  });
  app.use('/gpp', r); // después de la página: /gpp abre sin clave (el ingreso lo pide la propia página)
  return { estado, db };
};
