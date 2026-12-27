// /gps: el Grand Prix nuevo de prueba desde el celular (pedido de Cote por Code 0, 22 dic: «Quisiera que existiera la forma
// de entrar al juego desde mi celular directo y correr unas carreras de simulación»; «que incluya todo el proceso, desde la
// configuración de la pantalla, después la práctica, o sea, una vuelta de reconocimiento, luego la clasificación y luego la
// carrera»).
// - Es una instancia APARTE del motor nuevo (gps/carrera.js, copia de la rama claude/gp-sintap) con sus datos en memoria:
//   no toca db.sessions, db.stage, las salas light, data.json, puntos ni registros. El Grand Prix en vivo sigue igual.
// - Rutas bajo /gps/api/… (la página /gps reescribe /api/carrera, /api/live y /api/stage hacia aquí). Todo con la clave del
//   moderador, salvo lo que manda el celular de un piloto o una persona virtual, que se valida con su ficha de /gps.
// - 1 piloto (quien abre /gps) + 4 pilotos virtuales + público virtual (gps/simulador.js, el mismo de la sala simulada).
// - Avanza solo, como lo haría el panel: configuración → práctica → clasificación (vuelta lanzada) → parrilla → carrera →
//   podio con fuegos. «Siguiente» apura la etapa; «Otra carrera» parte de nuevo.
// - «🔁 VOLVER A JUGAR» (Cote, 22 dic: «Que uno pueda volver a jugar el juego»): /api/gps/revancha reinicia solo la carrera,
//   con los mismos pilotos en sus autos y la parrilla de la clasificación anterior (sin ella, una parrilla por sorteo).
const crypto = require('crypto');
const express = require('express');
const GX = require('./gps/gp-sintap.js');

const PAUSA = Number(process.env.GPS_PAUSA_MS) || 6000; // entre una etapa y la siguiente (más corta solo en las pruebas)
const PUBLICO = Number(process.env.GPS_PUBLICO) || 30; // personas virtuales en el público
// nombres distintos, sin número y con apellido (consejo, 22 dic: «Isidora Rojas», no «Isidora 2»)
const APELLIDOS = ['ROJAS', 'MUÑOZ', 'SOTO', 'CONTRERAS', 'SILVA', 'MARTÍNEZ', 'SEPÚLVEDA', 'MORALES', 'FUENTES', 'VALENZUELA', 'ARAYA', 'TAPIA', 'REYES', 'CASTILLO', 'PIZARRO', 'VERGARA'];
const NOMBRES = ['MATÍAS', 'VALENTINA', 'JAVIERA', 'TOMÁS', 'CATALINA', 'BENJAMÍN', 'ANTONIA', 'VICENTE', 'ISIDORA', 'JOAQUÍN', 'SOFÍA', 'AGUSTÍN', 'MARTINA', 'DIEGO', 'JOSEFA', 'FELIPE'];

// el i-ésimo nombre: cada par nombre y apellido sale una sola vez (16 x 16 = 256 personas distintas)
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0].toLocaleUpperCase('es');
const nombreBot = (i) => `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[(i + Math.floor(i / NOMBRES.length) * 5) % APELLIDOS.length]}`;

module.exports = function gpPrueba({ app, isAdmin, fail, port, venue = 'kennedy' }) {
  const secreto = crypto.randomBytes(16).toString('hex'); // las llamadas internas (el «panel» automático)
  const base = `http://127.0.0.1:${port}/gps`;
  const interno = (req) => req.get('x-gps-interno') === secreto;
  const admin = (req) => interno(req) || isAdmin(req) || isAdmin({ get: () => String((req.query || {}).a || '') });
  const requireAdmin = (req, res, next) => (admin(req) ? next() : fail(res, 401, 'Inicia sesión como moderador'));
  const r = express.Router();
  // Lo que manda un celular (el piloto o una persona virtual): se valida con su ficha, como en la sala
  const DEL_CEL = /^\/api\/carrera\/(drive|turbo|des|vol|ok|tap|team|fps)$/;
  // Ver no pide clave (Cote, 22 dic: en su tele «/gps?tablero=1#/gps-tablero» le pedía iniciar sesión; es simulación): el
  // tablero y el GC leen sin clave el estado, la carrera y los avisos (solo lectura, sin fichas). Todo lo que cambia algo
  // (iniciar, siguiente, otra, configurar, el panel) sigue con la clave del moderador.
  const VER = /^\/api\/(gps|carrera|carrera\/telemetria|stage|live|sim)$/;
  r.use((req, res, next) => ((req.method === 'POST' && DEL_CEL.test(req.path)) || (req.method === 'GET' && VER.test(req.path)) ? next() : requireAdmin(req, res, next)));
  // Carrera de prueba (demo, Cote 22 dic): cuándo manejó el celular del piloto de verdad (no el bot del demo)
  let demoHumAt = 0;
  r.use((req, _res, next) => { if (req.method === 'POST' && req.path === '/api/carrera/drive' && req.get('x-gps-demo') !== secreto && req.body && String(req.body.token || '') === human) demoHumAt = Date.now(); next(); });

  // ---------- Los datos de /gps, solo en memoria ----------
  const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null };
  let sid = ''; let human = ''; let gen = 0;
  const online = new Set();
  const live = new Set(); // pantallas de /gps escuchando
  const aviso = () => { for (const res of live) res.write('data: cambio\n\n'); };
  const push = (p) => { if (!live.size) return; const m = `event: carrera\ndata: ${JSON.stringify(p)}\n\n`; for (const res of live) res.write(m); };
  const carrera = require('./gps/carrera.js')({ unaCarrera: true, // /gps es UNA carrera (consejo, 22 dic)
    dir: '', app: r, db, save: () => {}, requireAdmin, fail, setStage: (st) => { db.stage = st; }, festejo: () => {}, momento: () => {},
    sidOf: () => sid, placeOf: () => '', onlineOf: () => [...online], findPlayer: (s, t) => (s === sid && ((db.sessions[sid] || {}).players || {})[t]) || null, // (sin sala, p. ej. tras un reinicio: null, no un error 500)
    playersOf: () => (db.sessions[sid] || {}).players || {}, venue: () => venue, push, notify: aviso,
  });
  require('./gps/simulador.js')({ app: r, db, save: () => {}, requireAdmin, fail, port, base, placesFor: () => [], fakeConnect: (_s, t) => online.add(t), wheel: null, carrera });

  const host = (action, extra) => fetch(`${base}/api/carrera/host`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gps-interno': secreto }, body: JSON.stringify({ action, ...(extra || {}) }), signal: AbortSignal.timeout(8000) })
    .then(async (x) => ({ ok: x.ok, body: await x.json().catch(() => ({})) })).catch(() => ({ ok: false, body: {} }));

  // La etapa en que va (la ve el celular arriba y la usa el «panel» automático)
  const etapa = () => {
    const s = db.carrera; if (!s || !s.team || !sid) return 'nada';
    const G = s.gpx || {}; const run = s.run;
    if (s.phase === 'race' && run) return run.kind === 'prac' ? 'practica' : run.kind === 'clas' ? 'clas' : 'carrera';
    if (s.phase === 'bets') return G.clas && G.clas.done ? 'parrilla' : G.prac && G.prac.done ? 'trasPractica' : 'config';
    if (s.phase === 'result' || s.phase === 'done') return 'final';
    return 'preparando';
  };
  const volOn = () => { const s = db.carrera; const me = s && s.riders.find((x) => x.token === human); const v = me && s.vol && s.vol[me.horse]; return !!(v && v.on && Date.now() - v.at < 4000); };

  // Una carrera nueva: juego en blanco del Grand Prix, el piloto humano en el auto 1 y 4 virtuales, todos confirmados
  let armando = false;
  const armar = async () => {
    armando = true; gen += 1;
    try {
      await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
      db.carrera.vols = { [human]: true }; // el humano primero (antes que los virtuales)
      await host('riders');
      pilotosDistintos();
      for (const x of db.carrera.riders) await host('confirm', { horse: x.horse });
      await host('open');
    } finally { armando = false; }
    paso = { k: '', at: Date.now() };
  };
  // los pilotos virtuales con nombres distintos entre sí y de los pilotos de verdad (Code 0, 22 dic: el aviso decía «MATÍAS
  // PASA A MATÍAS»; las pantallas muestran el nombre de pila): al que repite un nombre se le da uno de NOMBRES que no está
  const pilotosDistintos = () => {
    const rs = (db.carrera && db.carrera.riders) || []; const bots = new Map(((db.sim && db.sim.bots) || []).map((b) => [b.token, b]));
    const usados = new Set(rs.filter((x) => !bots.has(x.token)).map((x) => primerNombre(x.name)));
    for (const x of rs) {
      const b = bots.get(x.token); if (!b) continue;
      let n = primerNombre(x.name);
      if (usados.has(n)) {
        const libre = NOMBRES.find((q) => !usados.has(q)); if (!libre) continue;
        const nombre = `${libre} ${String(x.name).trim().split(/\s+/).slice(1).join(' ')}`.trim();
        x.name = nombre; b.name = nombre; const pl = db.sessions[sid] && db.sessions[sid].players[x.token]; if (pl) pl.name = nombre; n = libre;
      }
      usados.add(n);
    }
  };
  // «🔁 VOLVER A JUGAR»: otra carrera al tiro, directo a la parrilla. Un juego en blanco (el motor suelta su reloj de la
  // carrera anterior), los mismos 5 pilotos en el mismo auto, la clasificación anterior como parrilla y el volante que ya
  // estaba encendido. Nada se suma: la misma sala, los mismos virtuales y un solo reloj del «panel» automático.
  let rapida = false;
  const revancha = async () => {
    const old = db.carrera || {}; const G0 = old.gpx || {};
    const prev = (old.riders || []).map((x) => ({ horse: x.horse, token: x.token, name: x.name }));
    armando = true; gen += 1;
    try {
      await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
      const s = db.carrera;
      s.vols = { [human]: true }; for (const p of prev) s.vols[p.token] = true; // los mismos pilotos (el humano primero)
      await host('riders');
      const mismos = prev.length === s.riders.length && prev.every((p) => s.riders.some((x) => x.token === p.token));
      if (mismos) for (const x of s.riders) { const p = prev.find((q) => q.horse === x.horse); if (p) { x.token = p.token; x.name = p.name; } } // cada uno en su mismo auto
      pilotosDistintos();
      for (const x of s.riders) await host('confirm', { horse: x.horse });
      await host('open');
      const horses = s.riders.map((x) => x.horse); const now = Date.now();
      const G = s.gpx || (s.gpx = {});
      let order = mismos && G0.clas && G0.clas.done && Array.isArray(G0.clas.order) ? G0.clas.order.filter((h) => horses.includes(h)) : [];
      if (order.length === horses.length) G.clas = { ...G0.clas, done: true }; // la clasificación anterior
      else { // sin clasificación: la parrilla por sorteo
        order = horses.slice(); for (let i = order.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
        G.clas = { done: true, at: now, order, t: {}, cuts: {}, best: 0, sorteo: true };
      }
      G.prac = G0.prac && mismos ? { ...G0.prac } : { done: true, at: now, best: {} };
      G.pole = { horse: order[0], t: (G.clas.t || {})[order[0]] || 0, at: (G0.pole && mismos && G0.pole.horse === order[0] && G0.pole.at) || now };
      // la parrilla de dos filas, como gridSet de gps/carrera.js
      const step = Number((s.cfg || {}).largadaToques) || 0;
      for (const x of s.riders) { x.lar = 0; x.adv = 0; x.gl = null; }
      for (const p of GX.parrilla(order)) { const x = s.riders.find((q) => q.horse === p.horse); if (x) { x.lar = p.pos; x.adv = step ? p.adv : 0; x.gl = p.lat; } }
      G.fase = 'parrilla'; G.parrAt = now; s.pista = true;
      if (mismos && old.vol) s.vol = { ...old.vol }; // el volante que ya estaba encendido (mismo auto)
      s.rev = (s.rev || 0) + 1;
    } finally { armando = false; }
    paso = { k: '', at: Date.now() }; rapida = true;
  };
  const nuevaSala = () => {
    sid = `gps-${crypto.randomBytes(4).toString('hex')}`; human = crypto.randomBytes(12).toString('hex'); online.clear();
    const players = { [human]: { name: 'COTE', surname: '', place: '' } };
    const bots = [];
    for (let i = 0; i < 4 + PUBLICO; i++) {
      const t = crypto.randomBytes(12).toString('hex'); const name = nombreBot(i);
      players[t] = { name, surname: '', place: '' };
      bots.push({ token: t, name, skill: 0.45 + Math.random() * 0.47, speed: 0.6 + Math.random(), active: 0.85 + Math.random() * 0.14 });
    }
    db.sessions = { [sid]: { id: sid, theme: venue, players } };
    db.sim = { sid, bots, n: bots.length };
    online.add(human); for (const b of bots) online.add(b.token);
  };

  // El «panel» automático: lo que haría el animador, solo
  let paso = { k: '', at: 0 }; let fuegos = '';
  const auto = async () => {
    if (armando || !sid) return;
    const e = etapa(); const now = Date.now();
    if (e !== paso.k) { paso = { k: e, at: now }; return; }
    const ya = now - paso.at;
    if (e === 'config' && volOn() && ya > PAUSA / 2) await host('practica');
    else if (e === 'trasPractica' && ya > PAUSA) await host('clasif', { forzar: !volOn() && ya > PAUSA * 3 });
    else if (e === 'parrilla' && ya > PAUSA * (rapida ? 0.5 : 1.5) && (volOn() || ya > PAUSA * 3)) { rapida = false; await host('go', { forzar: !volOn() }); } // tras «Volver a jugar», larga al tiro
    else if (e === 'final' && ya > PAUSA / 2 && fuegos !== `${gen}:${db.carrera.race}`) { fuegos = `${gen}:${db.carrera.race}`; await host('fuegos'); }
  };
  const autoT = setInterval(() => { auto().catch(() => {}); }, 500); if (autoT.unref) autoT.unref();

  const estado = () => { const s = db.carrera || {}; return { demo: demoOn, on: !!sid, sid, token: human, etapa: etapa(), volante: volOn(), rev: `${gen}:${s.phase || ''}:${s.race || 0}:${s.rstep || ''}:${s.reveal || ''}:${((s.gpx || {}).clas || {}).done ? 'c' : ''}:${((s.gpx || {}).prac || {}).done ? 'p' : ''}`, venue }; };
  r.get('/api/gps', (req, res) => { const e = estado(); if (admin(req)) return res.json(Object.assign(e, { admin: true })); delete e.token; delete e.sid; return res.json(Object.assign(e, { admin: false })); }); // sin clave: sin la ficha del piloto
  r.post('/api/gps/start', async (_req, res) => { if (!sid) { demoOn = false; nuevaSala(); await armar(); } res.json(estado()); });
  r.post('/api/gps/otra', async (_req, res) => { demoOn = false; if (!sid) nuevaSala(); rapida = false; await armar(); aviso(); res.json(estado()); });
  // «▶ INICIAR CARRERA DE PRUEBA» y «🔁 OTRA» del tablero y del GC (Cote, 22 dic: «poder iniciar una carrera y verla desde
  // arriba… para ver qué está pasando, cómo va la transmisión»): sala nueva, directo a la parrilla y la carrera de 3 vueltas
  // con los 5 autos manejados por bots. El auto del piloto (COTE) lo maneja un bot, salvo que su celular esté manejando.
  // Un solo intervalo fijo (demoT, abajo): repetir el demo no suma timers ni bots (nuevaSala reemplaza todos los bots).
  let demoOn = false; const demoBot = { token: '', skill: 0.8 };
  const demoPost = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gps-demo': secreto }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) }).then((x) => x.json()).catch(() => null);
  const demoDrive = require('./gps/simulador.js').gpBotCon(db, demoPost);
  const demoT = setInterval(() => {
    const s = db.carrera; if (!demoOn || !sid || !s || s.phase !== 'race' || Date.now() - demoHumAt < 1500) return;
    if (demoBot.token !== human) { demoBot.token = human; demoBot.gp = null; }
    try { demoDrive(demoBot, sid); } catch (err) { /* sigue */ }
  }, 250); if (demoT.unref) demoT.unref();
  let demoArmando = false;
  r.post('/api/gps/demo', async (_req, res) => {
    if (demoArmando || armando) return fail(res, 409, 'Ya se está armando la carrera de prueba');
    demoArmando = true;
    try {
      nuevaSala(); demoOn = true; demoBot.gp = null; rapida = false; await armar();
      if (Number(process.env.GPS_DEMO_META) > 0) await host('cfg', { cfg: { metaToques: Number(process.env.GPS_DEMO_META) } }); // (solo las pruebas: carrera corta)
      const x = await host('go', { forzar: true }); if (!x.ok) return fail(res, 409, x.body.error || 'No se pudo largar');
      aviso(); return res.json({ ...estado(), demo: true });
    } finally { demoArmando = false; }
  });
  r.get('/api/gps/demo-n', (_req, res) => res.json({ on: demoOn, bots: ((db.sim && db.sim.bots) || []).length, timers: (process.getActiveResourcesInfo ? process.getActiveResourcesInfo() : []).filter((x) => x === 'Timeout').length })); // (para la prueba)
  // «🔁 VOLVER A JUGAR» del podio del celular: otra carrera al tiro con los mismos pilotos. Si venía de una carrera de prueba,
  // la apaga (el auto del piloto lo vuelve a manejar su celular, no el bot del demo)
  r.post('/api/gps/revancha', async (_req, res) => {
    if (armando || demoArmando) return fail(res, 409, 'Ya se está armando la carrera');
    demoOn = false;
    if (!sid) { nuevaSala(); await armar(); } else await revancha();
    aviso(); return res.json(estado());
  });
  r.post('/api/gps/siguiente', async (_req, res) => {
    const e = etapa();
    const act = { config: ['practica', { forzar: true }], practica: ['practicastop'], trasPractica: ['clasif', { forzar: true }], clas: ['clasifstop'], parrilla: ['go', { forzar: true }] }[e];
    if (!act) return fail(res, 409, e === 'carrera' ? 'La carrera está corriendo' : 'Nada que apurar');
    const x = await host(act[0], act[1]); if (!x.ok) return fail(res, 409, x.body.error || 'No se pudo');
    return res.json(estado());
  });
  // Lo que las pantallas de /gps leen de la Sala: el juego en pantalla es siempre el Grand Prix de prueba
  r.get('/api/stage', (_req, res) => res.json({ show: 'carrera', venue }));
  r.get('/api/live', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders(); res.write('data: hola\n\n'); live.add(res);
    const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); live.delete(res); });
  });

  // La página: la misma plataforma, con el Grand Prix nuevo (public/gpsim/) y sus llamadas hacia /gps/api/…
  const fs = require('fs'); const path = require('path');
  const PATCH = `<script>
    // /gps: lo del Grand Prix va a la carrera de prueba (gp-prueba.js), nunca a la sala en vivo
    (function () {
      var re = /^\\/api\\/(carrera|live|stage)(?=$|[/?])/;
      var tok = function () { try { return localStorage.getItem('adminToken') || ''; } catch (e) { return ''; } };
      var f0 = window.fetch;
      window.fetch = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gps' + u; return f0.call(this, u, o); };
      var E0 = window.EventSource;
      if (E0) { var E = function (u, o) { if (typeof u === 'string' && re.test(u)) u = '/gps' + u + (u.indexOf('?') < 0 ? '?' : '&') + 'a=' + encodeURIComponent(tok()); return new E0(u, o); }; E.prototype = E0.prototype; window.EventSource = E; }
      window.__gps = true;
    })();
  </script>`;
  app.get('/gps', (req, res) => {
    // /gps/ (con barra final): los archivos relativos irían a /gps/… (piden clave) y la pantalla quedaba en blanco → a /gps
    if (/\/$/.test(req.path)) return res.redirect(301, '/gps' + (req.originalUrl.indexOf('?') >= 0 ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''));
    fs.readFile(path.join(__dirname, 'public', 'index.html'), 'utf8', (err, html) => {
      if (err) return res.status(500).send('No se pudo abrir la página');
      return res.set('Cache-Control', 'no-cache').type('html').send(html
        .replace('<title>KRB Stage · Sala de juegos</title>', '<title>Grand Prix de prueba</title>')
        .replace('<head>', `<head>\n  ${PATCH}`)
        .replace('<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="gp.css">\n  <link rel="stylesheet" href="gp-vivo.css">', '<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="gpsim/gp.css">\n  <link rel="stylesheet" href="gpsim/gps.css">') // (las hojas del Grand Prix en vivo, 26 dic, se cambian por las de /gps)
        .replace('<script src="gp-trivia.js"></script>\n  <script src="gp-publico.js"></script>\n  <script src="carrera-ui.js"></script>', '<script src="gpsim/gp-desafios.js"></script>\n  <script src="gpsim/gp-publico.js"></script>\n  <script src="gpsim/carrera-ui.js"></script>\n  <script src="gpsim/gps-ui.js"></script>') // (27 dic: el vivo carga gp-trivia.js; /gps sigue con sus desafíos)
        .replace('<body>', '<body>\n  <script>if (!/^#\\/gps/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#/gps");</script>'));
    });
  });
  app.use('/gps', r); // después de la página: /gps abre sin clave (el ingreso lo pide la propia página)
  return { estado, db, demo: () => ({ on: demoOn, bots: ((db.sim && db.sim.bots) || []).length }) };
};
module.exports.nombreBot = nombreBot; module.exports.primerNombre = primerNombre; // (para las pruebas)
