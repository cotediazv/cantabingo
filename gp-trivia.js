// /gpt: la TRIVIA de carreras en el celular del público (Cote, 26 dic: «crea una página con los nuevos juegos para que yo lo
// apruebe y luego de eso se lo agregamos»; «trivia con preguntas y respuestas con cuatro alternativas y que tenga 4 segundos
// para responder»; «Trivia con cosas de carrera»).
// - Es una copia de /gpp (gp-prueba-publico.js) con sus propias copias en gpt/ y public/gptsim/: los desafíos del celular del
//   público se reemplazan por una pregunta de carreras (gpt/trivia.js) con 4 alternativas y 4 segundos para responder. Una
//   correcta cuenta como un desafío completado (50 puntos y carga de batería; con 3, turbo, igual que en /gpp); una
//   incorrecta o sin respuesta a tiempo da 0 y no suma. La batería, el turbo y los puntos quedan iguales.
// - Instancia APARTE, con sus datos en memoria: no toca db.sessions, db.stage, las salas light, data.json, el Grand Prix de
//   los locales, /gps ni /gpp.
// - Rutas bajo /gpt/api/… (la página /gpt reescribe /api/carrera, /api/live y /api/stage hacia aquí). Todo con la clave del
//   moderador, salvo lo que manda un celular (el de Cote o una persona virtual), que se valida con su ficha de /gpt.
// - 5 pilotos virtuales que manejan solos + público virtual (gpt/simulador.js) + Cote en el público de un equipo.
// - Avanza solo, como lo haría el panel: configuración → práctica → clasificación → parrilla → carrera → podio.
//   «⏭ Siguiente» apura la etapa; «🔁 Otra carrera» parte de nuevo.
const crypto = require('crypto');
const express = require('express');

const PAUSA = Number(process.env.GPT_PAUSA_MS) || 6000; // entre una etapa y la siguiente (más corta solo en las pruebas)
const PUBLICO = Number(process.env.GPT_PUBLICO) || 30; // personas virtuales en el público
const APELLIDOS = ['ROJAS', 'MUÑOZ', 'SOTO', 'CONTRERAS', 'SILVA', 'MARTÍNEZ', 'SEPÚLVEDA', 'MORALES', 'FUENTES', 'VALENZUELA', 'ARAYA', 'TAPIA', 'REYES', 'CASTILLO', 'PIZARRO', 'VERGARA'];
const NOMBRES = ['MATÍAS', 'VALENTINA', 'JAVIERA', 'TOMÁS', 'CATALINA', 'BENJAMÍN', 'ANTONIA', 'VICENTE', 'ISIDORA', 'JOAQUÍN', 'SOFÍA', 'AGUSTÍN', 'MARTINA', 'DIEGO', 'JOSEFA', 'FELIPE'];
const nombreBot = (i) => `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[(i + Math.floor(i / NOMBRES.length) * 5) % APELLIDOS.length]}`;

module.exports = function gpTrivia({ app, isAdmin, fail, port, venue = 'kennedy' }) {
  const secreto = crypto.randomBytes(16).toString('hex'); // las llamadas internas (el «panel» automático)
  const base = `http://127.0.0.1:${port}/gpt`;
  const interno = (req) => req.get('x-gpt-interno') === secreto;
  const admin = (req) => interno(req) || isAdmin(req) || isAdmin({ get: () => String((req.query || {}).a || '') });
  const requireAdmin = (req, res, next) => (admin(req) ? next() : fail(res, 401, 'Inicia sesión como moderador'));
  const r = express.Router();
  // Lo que manda un celular (Cote o una persona virtual): se valida con su ficha, como en la sala
  const DEL_CEL = /^\/api\/carrera\/(drive|des|vol|ok|tap|team|fps)$/;
  // Ver no pide clave (como en /gps): el tablero lee sin clave el estado, la carrera y los avisos (solo lectura, sin fichas)
  const VER = /^\/api\/(gpt|carrera|stage|live)$/;
  r.use((req, res, next) => ((req.method === 'POST' && DEL_CEL.test(req.path)) || (req.method === 'GET' && VER.test(req.path)) ? next() : requireAdmin(req, res, next)));

  // ---------- Los datos de /gpt, solo en memoria ----------
  const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null };
  let sid = ''; let human = ''; let gen = 0;
  const online = new Set();
  const live = new Set();
  const aviso = () => { for (const res of live) res.write('data: cambio\n\n'); };
  const push = (p) => { if (!live.size) return; const m = `event: carrera\ndata: ${JSON.stringify(p)}\n\n`; for (const res of live) res.write(m); };
  const carrera = require('./gpt/carrera.js')({ unaCarrera: true, // una carrera, como /gps
    dir: '', app: r, db, save: () => {}, requireAdmin, fail, setStage: (st) => { db.stage = st; }, festejo: () => {}, momento: () => {},
    sidOf: () => sid, placeOf: () => '', onlineOf: () => [...online], findPlayer: (s, t) => (s === sid && ((db.sessions[sid] || {}).players || {})[t]) || null,
    playersOf: () => (db.sessions[sid] || {}).players || {}, venue: () => venue, push, notify: aviso,
  });
  require('./gpt/simulador.js')({ app: r, db, save: () => {}, requireAdmin, fail, port, base, placesFor: () => [], fakeConnect: (_s, t) => online.add(t), wheel: null, carrera });

  const host = (action, extra) => fetch(`${base}/api/carrera/host`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gpt-interno': secreto }, body: JSON.stringify({ action, ...(extra || {}) }), signal: AbortSignal.timeout(8000) })
    .then(async (x) => ({ ok: x.ok, body: await x.json().catch(() => ({})) })).catch(() => ({ ok: false, body: {} }));

  const etapa = () => {
    const s = db.carrera; if (!s || !s.team || !sid) return 'nada';
    const G = s.gpx || {}; const run = s.run;
    if (s.phase === 'race' && run) return run.kind === 'prac' ? 'practica' : run.kind === 'clas' ? 'clas' : 'carrera';
    if (s.phase === 'bets') return G.clas && G.clas.done ? 'parrilla' : G.prac && G.prac.done ? 'trasPractica' : 'config';
    if (s.phase === 'result' || s.phase === 'done') return 'final';
    return 'preparando';
  };

  // Una carrera nueva: los 5 pilotos son virtuales (inscritos), todos confirmados; Cote queda en el público
  let armando = false;
  const armar = async () => {
    armando = true; gen += 1;
    try {
      await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
      const s = db.carrera; const bots = ((db.sim && db.sim.bots) || []).slice(0, 5);
      s.insc = { open: false, at: Date.now(), until: Date.now(), re: false }; s.vols = {}; for (const b of bots) s.vols[b.token] = true;
      await host('riders');
      for (const x of db.carrera.riders) await host('confirm', { horse: x.horse });
      await host('open');
    } finally { armando = false; }
    paso = { k: '', at: Date.now() };
  };
  const nuevaSala = () => {
    sid = `gpt-${crypto.randomBytes(4).toString('hex')}`; human = crypto.randomBytes(12).toString('hex'); online.clear();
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
    const e = etapa(); const now = Date.now();
    if (e !== paso.k) { paso = { k: e, at: now }; return; }
    const ya = now - paso.at;
    if (e === 'config' && ya > PAUSA) await host('practica', { forzar: true });
    else if (e === 'trasPractica' && ya > PAUSA) await host('clasif', { forzar: true });
    else if (e === 'parrilla' && ya > PAUSA * 1.5) await host('go', { forzar: true });
  };
  const autoT = setInterval(() => { auto().catch(() => {}); }, 500); if (autoT.unref) autoT.unref();

  const estado = () => { const s = db.carrera || {}; return { on: !!sid, sid, token: human, etapa: etapa(), venue, rev: `${gen}:${s.phase || ''}:${s.race || 0}:${s.rstep || ''}:${s.reveal || ''}:${((s.gpx || {}).clas || {}).done ? 'c' : ''}` }; };
  r.get('/api/gpt', (req, res) => { const e = estado(); if (admin(req)) return res.json(Object.assign(e, { admin: true })); delete e.token; delete e.sid; return res.json(Object.assign(e, { admin: false })); });
  r.post('/api/gpt/start', async (_req, res) => { if (!sid) { nuevaSala(); await armar(); } res.json(estado()); });
  r.post('/api/gpt/otra', async (_req, res) => { if (armando) return fail(res, 409, 'Ya se está armando la carrera'); nuevaSala(); await armar(); aviso(); res.json(estado()); });
  r.post('/api/gpt/siguiente', async (_req, res) => {
    const e = etapa();
    const act = { config: ['practica', { forzar: true }], practica: ['practicastop'], trasPractica: ['clasif', { forzar: true }], clas: ['clasifstop'], parrilla: ['go', { forzar: true }] }[e];
    if (!act) return fail(res, 409, e === 'carrera' ? 'La carrera está corriendo' : 'Nada que apurar');
    const x = await host(act[0], act[1]); if (!x.ok) return fail(res, 409, x.body.error || 'No se pudo');
    return res.json(estado());
  });
  r.get('/api/stage', (_req, res) => res.json({ show: 'carrera', venue }));
  r.get('/api/live', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders(); res.write('data: hola\n\n'); live.add(res);
    const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); live.delete(res); });
  });

  // La página: la misma plataforma, con la interfaz nueva del vivo (public/gptsim/carrera-ui.js, que carga el 3D de
  // public/gpsim/, igual al del vivo nuevo) y sus llamadas hacia /gpt/api/…
  const fs = require('fs'); const path = require('path');
  const PATCH = `<script>
    // /gpt: lo del Grand Prix va a la carrera de prueba de la trivia (gp-trivia.js), nunca a la sala en vivo
    (function () {
      var re = /^\\/api\\/(carrera|live|stage)(?=$|[/?])/;
      var tok = function () { try { return localStorage.getItem('adminToken') || ''; } catch (e) { return ''; } };
      var f0 = window.fetch;
      window.fetch = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gpt' + u; return f0.call(this, u, o); };
      var E0 = window.EventSource;
      if (E0) { var E = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gpt' + u + (u.indexOf('?') < 0 ? '?' : '&') + 'a=' + encodeURIComponent(tok()); return new E0(u, o); }; E.prototype = E0.prototype; window.EventSource = E; }
      window.__gpt = true;
    })();
  </script>`;
  app.get('/gpt', (req, res) => {
    if (/\/$/.test(req.path)) return res.redirect(301, '/gpt' + (req.originalUrl.indexOf('?') >= 0 ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''));
    fs.readFile(path.join(__dirname, 'public', 'index.html'), 'utf8', (err, html) => {
      if (err) return res.status(500).send('No se pudo abrir la página');
      return res.set('Cache-Control', 'no-cache').type('html').send(html
        .replace('<title>KRB Stage · Sala de juegos</title>', '<title>La trivia de las 500 Millas · prueba</title>')
        .replace('<head>', `<head>\n  ${PATCH}`)
        .replace('<link rel="stylesheet" href="styles.css">', '<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="gpsim/gp.css">\n  <link rel="stylesheet" href="gptsim/gp-vivo.css">\n  <link rel="stylesheet" href="gptsim/gpt.css">')
        .replace('<script src="gp-trivia.js"></script>\n  ', '') // (27 dic) la trivia del vivo no: va la copia de esta página
        .replace('<script src="carrera-ui.js"></script>', '<script src="gptsim/gp-trivia.js"></script>\n  <script src="gpsim/gp-publico.js"></script>\n  <script src="gptsim/carrera-ui.js"></script>\n  <script src="gptsim/gpt-ui.js"></script>')
        .replace('<body>', '<body>\n  <script>if (!/^#\\/gpt/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#/gpt");</script>'));
    });
  });
  app.use('/gpt', r); // después de la página: /gpt abre sin clave (el ingreso lo pide la propia página)
  return { estado, db };
};
