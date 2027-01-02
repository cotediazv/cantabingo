const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const PATTERNS = require('./public/patterns.js');

const PORT = process.env.PORT || 3000;
// Si existe un disco permanente montado en /var/data, los datos se guardan ahí y sobreviven a los reinicios
const DISK_DIR = '/var/data';
const hasDisk = (() => { try { fs.accessSync(DISK_DIR, fs.constants.W_OK); return true; } catch { return false; } })();
const DATA_FILE = process.env.DATA_FILE || path.join(hasDisk ? DISK_DIR : __dirname, 'data.json');
// Modo evento (pedido de Cote, 27 nov, respuesta 37.1: «una sala aparte… que le sirva para eventos externos»): una segunda
// copia de la Sala en Render, con MODO_EVENTO=1, para eventos fuera de los locales (la primera: «Colada Continua», domingo
// 29 nov). Nombre libre al crear la sala, colores de la marca y sin logos de locales, solo Bingo y ¿Quién quiere ser
// ganador?, y sin nada automático de los locales (salas, karaoke, luces).
const EVENTO = process.env.MODO_EVENTO === '1';
// Nombre del evento de la sala abierta («Los Juegos de Colada Continua» → «Colada Continua»): lo usan los juegos que en un
// local llevan su nombre, como «El Festival de <local>» (orden 12 de Code 0, 28 nov)
const eventoNombre = () => { const s = Object.values(db.sessions || {})[0]; return String((s && s.name) || '').replace(/^Los Juegos de\s+/i, '').trim(); };
const SESSION_HOURS = EVENTO ? 14 : 8; // cuánto dura una sesión de bingo desde que se activa (un evento puede ir de 9:00 a 18:00)

// ---------- Almacenamiento (JSON en disco) ----------
let db = { projects: {}, sessions: {} };
try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { /* primera ejecución */ }
for (const s of Object.values(db.sessions)) s.auto = { on: false, interval: 10, stopOnWin: true };
// Nombre de la sala de juegos de cada local (orden 15 de Code 0, pedido de Cote, 28 nov: «Sí, sí, va el cambio»; antes
// «Los Juegos de <local>»): «Noche de juegos» en Mercado Kennedy y Tobalaba, «Tarde de juegos» en Frida. SALA_CON_LOCAL
// decide si lleva el local («Noche de juegos de Mercado Kennedy») o no («Noche de juegos»): lo elige Cote. «El Bingo de
// <local>» dentro del bingo no cambia (se arma con el local de la sala, no con su nombre). La copia de eventos sigue con
// «Los Juegos de <evento>».
const SALA_CON_LOCAL = false;
const SALA_LOCAL = { frida: 'Frida', kennedy: 'Mercado Kennedy', tobalaba: 'Tobalaba' };
// Bingo con temática mexicana (Cote, 31 dic): el bingo de siempre en que cada número es una carta de lotería. Se elige al
// crear la sala (tematica: 'mexicana'); sin ella el bingo queda exactamente igual. Las cartas y el nombre: public/loteria-cartas.js
const LOTERIA = require('./public/loteria-cartas.js');
const LOTERIA_DIR = path.join(__dirname, 'public', 'img', 'loteria'); // las láminas finales (31 dic)
let loteriaImgsAt = 0; let loteriaImgsList = [];
const loteriaImgs = () => { // los dibujos que ya existen (img/loteria/NN.webp); se vuelve a mirar cada minuto
  if (Date.now() - loteriaImgsAt < 60e3) return loteriaImgsList;
  loteriaImgsAt = Date.now();
  try { loteriaImgsList = fs.readdirSync(LOTERIA_DIR).map((f) => (/^(\d\d)\.webp$/.exec(f) || [])[1]).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= LOTERIA.CARTAS.length).sort((x, y) => x - y); } catch (e) { loteriaImgsList = []; }
  return loteriaImgsList;
};
const temaMx = (s) => !!s && s.tematica === 'mexicana';
// Lotería Enchilada (Cote, 31 dic): cartón clásico de lotería de 4x4 (arriba dice TACO: columnas T, A, C, O; Cote, 31 dic),
// con las cartas en uso (la lista única LOTERIA.CARTAS: la tómbola sortea del 1 al total) repartidas por columnas (LOTERIA.reparto). Los cartones de la
// sala mexicana van en la sala (s.mxCards: 16 casillas, la casilla de la fila r y la columna c es la r*4+c); los del bingo de
// siempre (5x5, en el proyecto) no se tocan.
function makeCardMx() {
  const cols = LOTERIA.reparto();
  const card = new Array(16);
  // cada columna (T, A, C, O) de menor a mayor, de arriba abajo (orden de Cote, 2 ene)
  for (let c = 0; c < 4; c++) { const pool = shuffle(cols[c].slice()).slice(0, 4).sort((a, b) => a - b); for (let r = 0; r < 4; r++) card[r * 4 + c] = pool[r]; }
  return card;
}
function makeCardsMx(count) {
  const seen = new Set(); const cards = [];
  for (let k = 0; cards.length < count && k < count * 50; k++) { const card = makeCardMx(); const key = card.join(','); if (!seen.has(key)) { seen.add(key); cards.push(card); } }
  return cards;
}
const mxValues = () => LOTERIA.activas(); // las cartas que pueden salir en la tómbola
// Lotería Enchilada (orden de Cote, 2 ene): «el sistema detecta al ganador al salir la carta… y a los 2 segundos aparece el
// ganador en todas las pantallas». Mientras tanto el resultado queda guardado (el cartón ya se completó) pero no se publica.
const MX_WIN_MS = Math.max(0, Number(process.env.MX_WIN_MS || 2000));
const mxOculto = (s, r) => temaMx(s) && !!r.showAt && r.showAt > Date.now();
// hay un ganador de la Lotería sin confirmar (visible o por aparecer): no se sacan más cartas hasta «Confirmar» o «Seguir jugando»
const mxGanadorPendiente = (s) => temaMx(s) && s.results.some((r) => r.validated && !r.dismissed && !r.confirmed);
const patDone = (s, pid, m) => (temaMx(s) ? LOTERIA.completa(pid, m) : PATTERNS.completed(pid, m)); // figura completa (4x4 o 5x5)
const SALA_TIPO = { frida: 'Tarde de juegos', kennedy: 'Noche de juegos', tobalaba: 'Noche de juegos' };
const salaNombre = (v) => (SALA_TIPO[v] ? (SALA_CON_LOCAL ? `${SALA_TIPO[v]} de ${SALA_LOCAL[v]}` : SALA_TIPO[v]) : '');
// Un nombre de sala «de siempre» de un local (Los Juegos de…, El Bingo de…, Noche/Tarde de juegos, con o sin local) pasa
// al nombre de ahora; un nombre escrito a mano («Otro nombre») queda igual
const NOMBRE_LOCAL_RE = /^(?:Los Juegos de|El Bingo de|Noche de juegos de|Tarde de juegos de)\s+(?:Frida(?: Kahlo)?|Tobalaba|(?:Mercado )?Kennedy)$|^(?:Noche|Tarde) de juegos$/i;
const nombreSala = (name, theme) => (SALA_TIPO[theme] && (!String(name || '').trim() || NOMBRE_LOCAL_RE.test(String(name).trim())) ? salaNombre(theme) : name);
// Las salas se llaman «Los Juegos de…»; las ya creadas con el nombre anterior se renombran al arrancar
for (const x of [...Object.values(db.sessions || {}), ...Object.values(db.projects || {})]) {
  if (typeof x.name === 'string') x.name = x.name.replace(/^El Bingo de /, 'Los Juegos de ');
  // y, desde el 28 nov, al nombre de ahora del local (Noche / Tarde de juegos); si se cambia SALA_CON_LOCAL, también
  if (x && typeof x.name === 'string' && x.theme) x.name = nombreSala(x.name, x.theme);
}
// Datos anteriores: los nombres ya guardados también pasan a mayúsculas
{
  const up = (n) => String(n || '').toLocaleUpperCase('es');
  for (const s of Object.values(db.sessions)) { for (const pl of Object.values(s.players || {})) pl.name = up(pl.name); for (const r of s.results || []) r.name = up(r.name); if (s.tieWinner) s.tieWinner.name = up(s.tieWinner.name); }
  for (const p of Object.values(db.people || {})) p.name = up(p.name);
  if (db.raffle) { db.raffle.picked = (db.raffle.picked || []).map(up); for (const k of ['roll', 'tie']) if (db.raffle[k]) { db.raffle[k].winner = up(db.raffle[k].winner); db.raffle[k].names = (db.raffle[k].names || []).map(up); } }
  for (const w of Object.values(db.wheels || {})) { for (const c of w.players || []) c.name = up(c.name); if (w.setup && w.setup.players) w.setup.players = w.setup.players.map(up); }
}
let saveTimer = null;
let writing = false;
let dirty = false;
// Escribe primero un archivo temporal y luego lo renombra: si el proceso muere a mitad,
// el archivo anterior queda intacto.
function writeNow() {
  if (writing) { dirty = true; return; }
  writing = true;
  fs.writeFile(`${DATA_FILE}.tmp`, JSON.stringify(db), (err) => {
    const done = () => { writing = false; if (dirty) { dirty = false; writeNow(); } };
    if (err) { console.error('No se pudo guardar:', err.message); return done(); }
    fs.rename(`${DATA_FILE}.tmp`, DATA_FILE, done);
  });
}
// Guarda como mucho una vez por segundo, aunque haya cientos de cambios seguidos
const save = () => {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; writeNow(); }, 1000);
};
// Al apagarse o reiniciarse el servicio, guarda todo antes de salir
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    try { fs.writeFileSync(`${DATA_FILE}.tmp`, JSON.stringify(db)); fs.renameSync(`${DATA_FILE}.tmp`, DATA_FILE); } catch (err) { console.error('No se pudo guardar al salir:', err.message); }
    process.exit(0);
  });
}
// Una sola vez (pedido de Cote, 21 nov: «el local se llama Mercado Kennedy»): las salas y proyectos guardados con el nombre
// corto pasan a «Los Juegos de Mercado Kennedy» (así el bingo dice «El Bingo de Mercado Kennedy»)
if (!db.mercadoKennedy) {
  for (const x of [...Object.values(db.sessions || {}), ...Object.values(db.projects || {})]) if (x && x.name === 'Los Juegos de Kennedy') x.name = 'Los Juegos de Mercado Kennedy';
  db.mercadoKennedy = true;
  save();
}
const id = (n = 8) => crypto.randomBytes(n).toString('hex');
const shortId = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out;
  do out = Array.from(crypto.randomBytes(6), (b) => abc[b % abc.length]).join(''); while (db.sessions[out]);
  return out;
};
const clamp = (v, lo, hi, def) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
const str = (v, max, def = '') => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : def);

// ---------- Generación de cartones ----------
// Los valores van de 1 a N. La columna c usa el rango floor(c*N/5)+1 .. floor((c+1)*N/5).
const columnRange = (c, n) => [Math.floor((c * n) / 5) + 1, Math.floor(((c + 1) * n) / 5)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function makeCard(n, freeCenter) {
  const card = new Array(25);
  for (let c = 0; c < 5; c++) {
    const [lo, hi] = columnRange(c, n);
    const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
    for (let r = 0; r < 5; r++) card[r * 5 + c] = pool[r];
  }
  if (freeCenter) card[12] = 0; // 0 = casilla libre
  return card;
}
function makeCards(count, n, freeCenter) {
  const seen = new Set();
  const cards = [];
  while (cards.length < count) {
    const card = makeCard(n, freeCenter);
    const key = card.join(',');
    if (!seen.has(key)) { seen.add(key); cards.push(card); }
  }
  return cards;
}

// Una vez (20 nov, regla de Cote: junto al QR siempre «Escanea el código QR con tu celular»): las franjas del GC
// guardadas con el texto anterior pasan al nuevo
if (!db.qrPhraseFix) {
  const fix = (g) => { if (g && g.top === 'Escanea el código QR y participa') g.top = 'Escanea el código QR con tu celular y participa'; if (g && g.bottom === 'Pon tu nombre y apellido y participa') g.bottom = 'Pon tu nombre, apellido y participa'; };
  fix(db.gcDefaults);
  for (const s of Object.values(db.sessions || {})) fix(s.gc);
  db.qrPhraseFix = true;
}
const gcDefaults = () => db.gcDefaults || { top: 'Escanea el código QR con tu celular y participa', bottom: 'Pon tu nombre, apellido y participa' };

// ---------- Lógica de sesión ----------
const clients = {}; // sessionId -> Set<res> (SSE)
const timers = {}; // sessionId -> intervalo de modo automático

function cardOf(s, cardNo) {
  if (temaMx(s)) { if (!s.mxCards) s.mxCards = makeCardsMx(db.projects[s.projectId].cards.length); return s.mxCards[cardNo - 1]; } // Lotería Enchilada: cartón 4x4
  return db.projects[s.projectId].cards[cardNo - 1];
}
function drawnMask(s, cardNo) {
  const drawn = new Set(s.drawn);
  return cardOf(s, cardNo).reduce((m, v, i) => (v === 0 || drawn.has(v) ? m | (1 << i) : m), 0);
}
function markMask(s, cardNo) {
  const marks = s.marks[cardNo] || [];
  const free = cardOf(s, cardNo)[12] === 0 ? 1 << 12 : 0;
  return (marks.reduce((m, i) => m | (1 << i), 0) | free) & drawnMask(s, cardNo);
}
// Detecta patrones completados. Devuelve true si aparece un resultado nuevo.
function evaluate(s) {
  // Con el ganador confirmado la ronda terminó: nadie más puede ganar (aunque se reconecte o marque después)
  if (roundOver(s)) return false;
  const owners = {};
  // Solo puede ganar quien tiene su cartón abierto en este momento (conexión en vivo activa)
  const online = new Set([...(clients[s.id] || [])].map((res) => res.playerToken));
  const spots = {};
  for (const [token, pl] of Object.entries(s.players)) if (online.has(token)) for (const c of pl.cards) { owners[c] = pl.name; spots[c] = pl.place || ''; }
  let added = false;
  for (const cardNo of Object.keys(owners).map(Number)) {
    const dm = drawnMask(s, cardNo);
    for (const pid of s.patterns) {
      if (s.results.some((r) => r.cardNo === cardNo && r.pattern === pid)) continue;
      if (patDone(s, pid, dm)) {
        // Gana apenas los números sorteados completan la figura, aunque la persona no haya marcado su cartón:
        // se le marcan solas las casillas ya anunciadas y la celebración sale en todas las pantallas.
        const drawnNow = new Set(s.drawn);
        s.marks[cardNo] = cardOf(s, cardNo).reduce((all, v, i) => (v !== 0 && drawnNow.has(v) ? [...all, i] : all), []);
        const showAt = temaMx(s) && MX_WIN_MS ? Date.now() + MX_WIN_MS : 0; // Lotería Enchilada: aparece a los 2 s
        s.results.push({ cardNo, pattern: pid, name: owners[cardNo], place: spots[cardNo], validated: true, at: s.drawn.length, ...(showAt ? { showAt } : {}) });
        s.hideWin = false;
        s.celebrateAt = showAt || Date.now(); // desde cuándo hay celebración: a los 6 s el GC la recoge abajo
        if (showAt) setTimeout(() => { if (db.sessions[s.id]) { broadcast(s, true); aviso(); } }, MX_WIN_MS + 30); // a los 2 s, todas las pantallas
        added = true;
      }
    }
  }
  // Un cartón se valida solo cuando el jugador marca la última casilla del patrón.
  for (const r of s.results) {
    if (!r.validated && patDone(s, r.pattern, markMask(s, r.cardNo))) { r.validated = true; s.hideWin = false; s.celebrateAt = Date.now(); } // cada ganador nuevo vuelve a mostrar la celebración
  }
  return added;
}
// El moderador recibe la lista completa de resultados; los participantes solo los cartones
// ganadores (sin nombres), que es lo único que necesitan y pesa mucho menos.
// El bingo de la ronda empezó: se eligió su figura (en #/figura o al pasar de ronda) o ya hay números
const bingoStarted = (s) => s.drawn.length > 0 || s.figRound === s.round;
// Juego en curso en la sala (para «Volver al juego en curso» en Juegos): lo que está en pantalla y aún no termina
const currentGame = (s) => {
  const st = db.stage || 'bingo';
  if (st === 'rueda') {
    const w = Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0];
    // Termina con el ganador aceptado y el de la Trivia ya mostrado (pedido de Cote: el ganador de la Trivia sale sí o sí)
    return w && !(w.winAccepted && (w.crowd || {}).winner) ? { game: w.frida ? 'roskofrida' : 'rosco', wheel: w.id } : null; // (roskofrida: La Corona de Frida, sala mexicana)
  }
  if (st === 'sorteo') { // el desempate (del bingo o de El Rosko) usa el mismo sorteo
    const r = db.raffle || {};
    if (r.mode !== 'tie') return { game: r.game === 'desafio' ? 'desafio' : db.roskoFrida ? 'roskofrida' : 'rosco' }; // el sorteo del principal y el suplente vuelve al panel de ¿Quién quiere ser ganador?
    if ((r.tie || {}).game !== 'rosco') return { game: 'bingo' };
    const w = Object.values(db.wheels || {}).sort((x, y) => y.created - x.created)[0];
    return w ? { game: 'rosco', wheel: w.id } : { game: 'rosco' }; // vuelve al panel de El Rosko, donde se acepta al ganador
  }
  if (st === 'voto') { const v = db.vote || {}; return v.winner ? null : { game: v.mode === 'karaoke' ? (v.variante === 'despecho' ? 'despecho' : 'festival') : 'objeto' }; }
  if (st === 'verdad') return verdadApi.done() ? null : { game: 'verdad' }; // La Hora de la Verdad (sala mexicana, 31 dic)
  if (st === 'enpie') { const e = db.enpie || {}; return e.phase && e.phase !== 'done' ? { game: 'enpie' } : null; }
  if (st === 'carrera') { const c = db.carrera || {}; return c.phase && c.phase !== 'done' ? { game: 'carrera' } : null; }
  if (st === 'desafio') { const d = db.desafio || {}; return d.phase && d.phase !== 'setup' && d.phase !== 'end' ? { game: 'desafio' } : null; }
  if (st === 'bingo') return bingoStarted(s) && !roundOver(s) ? { game: 'bingo' } : null;
  return null;
};
// Lotería Enchilada (orden de Cote, 2 ene): lo que necesitan tablero, GC y celulares para la figura y el ganador
function mxEstado(s, visibles) {
  const f = LOTERIA.figura((s.patterns || [])[0]) || LOTERIA.figura(LOTERIA.FIGURA);
  const espera = s.results.filter((r) => r.validated && !r.dismissed && mxOculto(s, r));
  const gan = visibles.filter((r) => r.validated && !r.dismissed);
  const g = gan.find((r) => r.confirmed) || gan[0];
  return {
    mxFigura: { id: f.id, name: f.name }, // la figura elegida (cartón lleno, mitades)
    mxFiguras: LOTERIA.ELEGIBLES.map((id) => ({ id, name: LOTERIA.figura(id).name })), // las seis que se pueden elegir
    mxWinPending: espera.length > 0, // hay ganador detectado, todavía en los 2 s (no se muestra)
    mxWinAt: espera.length ? Math.min(...espera.map((r) => r.showAt)) : 0, // cuándo aparece
    mxCompletos: [...new Set(espera.map((r) => r.cardNo))], // cartones que ya completaron la figura (en los 2 s): el celular de ese cartón se completa solo al tiro
    mxGanador: g ? { name: g.name || '', cardNo: g.cardNo, place: g.place || '', figura: (LOTERIA.figura(g.pattern) || f).name, confirmed: !!g.confirmed, tie: new Set(gan.map((r) => r.cardNo)).size > 1 } : null, // el ganador en pantalla (desde los 2 s)
  };
}
function publicState(s, full = false) { // eslint-disable-line complexity
  const p = db.projects[s.projectId];
  const visibles = s.results.filter((r) => !mxOculto(s, r)); // Lotería Enchilada: el ganador, a los 2 s
  const results = full ? visibles : visibles.filter((r) => r.validated && !r.dismissed).map((r) => ({ cardNo: r.cardNo, pattern: r.pattern, validated: true, name: r.name }));
  return {
    id: s.id, name: s.name, round: s.round, closed: !!s.closed, expires: s.expires,
    format: p.format, headers: temaMx(s) ? LOTERIA.COLUMNAS : p.headers, values: temaMx(s) ? mxValues().length : p.values, items: p.items, showName: s.showName, // Lotería Enchilada: columnas G A N A y las cartas en uso
    gc: s.gc || gcDefaults(), startNumber: p.startNumber, theme: s.theme || 'frida',
    // Celebración a pantalla completa mientras haya ganadores y el moderador no la haya quitado
    bigQr: !!s.bigQr, tieWinner: s.tieWinner || null, rollMs: 6500, figAt: s.figAt || 0,
    celebrate: !s.hideWin && visibles.some((r) => r.validated && !r.dismissed),
    // Durante El Rosko los celulares cambian el cartón por las preguntas del rosko en curso
    luzKar: luzKar(), // el karaoke de la sala light está en pantalla: el celular puede pedir canciones
    stage: db.stage || 'bingo', roscoId: db.stage === 'rueda' ? (Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0] || {}).id || null : null,
    celebrateAt: s.celebrateAt || 0,
    voteRev: (db.vote || {}).rev || 0, // los celulares vuelven a leer la votación cuando cambia
    desafioRev: (db.desafio || {}).rev || 0, // ídem para ¿Quién quiere ser ganador? (la Trivia del público)
    inscGen: db.stage === 'sorteo' && (db.raffle || {}).signup ? (db.raffle || {}).signupAt || 0 : 0, // inscripción abierta (Cote, 26 dic): sus instrucciones en el celular
    desafioGen: (db.desafio || {}).gen || 0, // cada partida de ¿Quién quiere ser ganador?: sus instrucciones en el celular
    carreraRev: ((db.carrera || {}).phase || '') + ((db.carrera || {}).race || 0) + ((db.carrera || {}).gen || 0), // «La carrera de caballos» (versión de prueba): cambia solo con cada paso del juego, no con cada elección de equipo
    verdadRev: (db.verdad || {}).rev || 0, verdadGen: (db.verdad || {}).gen || 0, // La Hora de la Verdad (sala mexicana, 31 dic): los celulares vuelven a leer cuando cambia
    enpieRev: (db.enpie || {}).rev || 0, // «El último en pie» (versión de prueba): los celulares vuelven a leer cuando cambia
    voteGen: (db.vote || {}).gen || 0, // cambia con cada concurso nuevo (El Festival u objeto): los celulares muestran sus instrucciones
    gameVoteRev: (db.gameVote || {}).rev || 0, // votación del juego: cambia al abrir o cerrar cada vuelta (no con cada voto)
    // El juego en pantalla ya terminó (concurso con ganador o rosco con ganador aceptado): los celulares no muestran sus instrucciones
    stageDone: db.stage === 'verdad' ? verdadApi.done() : db.stage === 'carrera' ? (db.carrera || {}).phase === 'done' : db.stage === 'enpie' ? (db.enpie || {}).phase === 'done' : db.stage === 'desafio' ? (db.desafio || {}).phase === 'end' && !!((db.desafio || {}).crowd || {}).winner : db.stage === 'voto' ? !!(db.vote || {}).winner : db.stage === 'rueda' ? !!(Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0] || {}).winAccepted : false,
    winConfirmed: roundOver(s), winConfirmedAt: s.confirmedAt || 0, now: Date.now(),
    started: bingoStarted(s),
    publico: { at: PUBLICO_AT, due: needsPublico(s), done: s.publicoRound === s.round }, // «Anda al público» (luces) // el bingo de esta ronda empezó (figura elegida o ya hay números); antes, la sala espera el primer juego
    patterns: s.patterns, drawn: s.drawn, results, finalists: s.finalists || null,
    auto: s.auto, cardsPerPlayer: s.cardsPerPlayer, totalCards: p.cards.length,
    players: Object.values(s.players).length,
    ...(full ? { current: currentGame(s) } : {}),
    // Temática mexicana: la carta de cada número cantado (en el orden de drawn) y los dibujos que ya existen. Sin la temática, nada
    ...(temaMx(s) ? { tematica: 'mexicana', cartas: s.drawn.map((v) => LOTERIA.nombre(v)), loteriaImgs: loteriaImgs(), ...mxEstado(s, visibles) } : {}),
  };
}
// Los avisos se agrupan: si llegan muchos cambios seguidos (cientos de personas entrando o
// marcando a la vez) se envía un solo estado cada 150 ms en vez de uno por cada cambio.
const pending = {};
function send(s) {
  const all = clients[s.id];
  if (!all || !all.size) return;
  const slim = `data: ${JSON.stringify(publicState(s))}\n\n`;
  let full = null;
  for (const res of all) {
    if (res.isAdmin) res.write(full ||= `data: ${JSON.stringify(publicState(s, true))}\n\n`);
    else res.write(slim);
  }
}
function broadcast(s, now = false) {
  save();
  if (now) { clearTimeout(pending[s.id]); delete pending[s.id]; send(s); return; }
  if (pending[s.id]) return;
  pending[s.id] = setTimeout(() => { delete pending[s.id]; if (db.sessions[s.id]) send(s); }, 150);
}
function stopAuto(s) { clearInterval(timers[s.id]); delete timers[s.id]; s.auto.on = false; }
// Con el ganador confirmado el sorteo terminó: no salen más números hasta la siguiente ronda
const roundOver = (s) => s.results.some((r) => r.confirmed && !r.dismissed);
// «Anda al público» (pedido de Cote, 24 nov, para las luces): después de los primeros ocho números del bingo, el
// animador tiene que bajar al público antes de seguir; el panel no deja sacar el noveno número hasta que lo acepta.
const PUBLICO_AT = 8;
const needsPublico = (s) => !temaMx(s) && s.drawn.length >= PUBLICO_AT && s.publicoRound !== s.round && !roundOver(s);
function draw(s, value) {
  if (roundOver(s)) return false;
  if (mxGanadorPendiente(s)) { stopAuto(s); return false; } // Lotería Enchilada: con ganador, solo «Confirmar» o «Seguir jugando»
  if (needsPublico(s)) { stopAuto(s); return false; }
  const p = db.projects[s.projectId];
  const mx = temaMx(s) ? mxValues() : null; // Lotería Enchilada: solo las cartas en uso
  if (value == null) {
    const drawn = new Set(s.drawn);
    const left = [];
    if (mx) { for (const v of mx) if (!drawn.has(v)) left.push(v); } else for (let v = 1; v <= p.values; v++) if (!drawn.has(v)) left.push(v);
    if (!left.length) return false;
    value = left[crypto.randomInt(left.length)];
  } else if (!(mx ? mx.includes(value) : value >= 1 && value <= p.values) || s.drawn.includes(value)) return false;
  s.drawn.push(value);
  require('./momentos.js').emit('bingo_numero');
  if (db.stage === 'qr') setStage('bingo');
  s.bigQr = false; // al salir el primer número se retira el QR grande de la pantalla
  const added = evaluate(s);
  if (added) require('./momentos.js').emit('bingo_ganador_aparece'); // hay ganador: las luces vuelven al escenario
  if ((added && s.auto.stopOnWin) || s.drawn.length >= (mx ? mx.length : p.values)) stopAuto(s);
  return true;
}
function closeSession(s) {
  stopAuto(s);
  s.closed = true;
  broadcast(s, true);
  for (const res of clients[s.id] || []) res.end();
  delete clients[s.id];
  const p = db.projects[s.projectId];
  if (p && p.sessionId === s.id) p.sessionId = null;
  delete db.sessions[s.id];
  if (!Object.keys(db.sessions).length) resetEvent(); // terminó la jornada: no queda nada para la siguiente
  save();
}
// Deja en blanco lo que pertenece a una jornada: lista de participantes del sorteo, elegidos y roscos.
// Se hace al cerrarse la sala (a mano o a las 8 horas) y al crear una nueva.
function resetEvent() {
  db.people = {};
  db.gameDraw = { played: [], last: null, rule2: true, list: [], ready: null, free: !!(db.gameDraw || {}).free, how: (db.gameDraw || {}).how }; // sorteo del siguiente juego: parte de cero en cada sala
  gvStopTimer(); db.gameVote = gvBlank(); // y la votación del juego también
  db.raffle = { picked: [], roll: null };
  wheel.clear();
  vote.clear();
  desafio.clear(); // ¿Quién quiere ser ganador? y su Trivia
  db.verdad = null; db.roskoFrida = false; // sala mexicana (31 dic): La Hora de la Verdad en blanco y El Rosko vuelve a ser el de siempre
  if (db.carrera) db.carrera = { cfg: db.carrera.cfg }; // El Gran Premio en blanco (Cote, 13 dic: en Frida salió el juego de la sala simulada)
  db.stage = 'bingo';
  if (db.gcper) db.gcper.on = false;
}
setInterval(() => {
  for (const s of Object.values(db.sessions)) if (Date.now() > s.expires) closeSession(s);
  // Roskos sueltos (creados sin sala abierta) también vencen a las 8 horas
  if (wheel.clear(Date.now() - SESSION_HOURS * 3600e3)) save();
  // Sin sala abierta no debe quedar gente en la lista del sorteo (por ejemplo, de una jornada anterior)
  if (!Object.keys(db.sessions).length && (Object.keys(db.people || {}).length || ((db.raffle || {}).picked || []).length)) {
    db.people = {};
    db.raffle = { picked: [], roll: null };
    save();
  }
}, 30000).unref();

// ---------- API ----------
const app = express();
app.set('trust proxy', 1); // detrás del proxy del hosting, para ver la IP real
app.use(express.json({ limit: '1mb' }));
// Paneles sincronizados (pedido de Cote, 26 nov: «en el caso de tener dos paneles de control de animador abiertos, uno
// para ir supervisando y otro para ir operando… que la otra sesión también vaya avanzando… porque ahí se producen de
// repente conflictos»): si dos paneles distintos (cabecera x-panel, una marca por página abierta) mandan el mismo paso
// de un juego con 3 s o menos de diferencia, el segundo no se hace (el otro panel todavía no veía el paso nuevo)
const STEP_RE = /^\/api\/(sessions\/[^/]+\/host\/[a-z]+|wheels\/[^/]+\/act|desafio\/host|enpie\/host|verdad\/host|carrera\/host|vote\/host|raffle\/(draw|open|confirm|tiebreak|signup)|gamedraw(\/(ready|pick|free))?|gamevote\/(intro|next|start))$/;
let lastStep = null;
const DUP_MS = 1200;
app.use((req, res, next) => {
  const panel = String(req.get('x-panel') || '');
  if (req.method !== 'POST' || !panel || !STEP_RE.test(req.path)) return next();
  const sig = req.path + JSON.stringify(req.body || {});
  const now = Date.now();
  if (lastStep && lastStep.sig === sig && lastStep.panel !== panel && now - lastStep.at < 3000) return res.status(409).json({ error: 'Ese paso ya se hizo desde el otro panel' });
  // Doble toque en el mismo panel (11 dic, revisión de los juegos: dos toques en «Correcta» marcaban dos letras; en el
  // bingo sacaban dos números): el mismo paso desde el mismo panel antes de 1,2 s no se hace, y el panel no muestra aviso
  // («Un paso atrás» sí se puede repetir seguido: a veces hay dos marcas equivocadas)
  if (lastStep && lastStep.sig === sig && lastStep.panel === panel && now - lastStep.at < DUP_MS && !/"action":"undo"/.test(sig)) return res.status(409).json({ error: 'Ese paso ya se hizo', dup: true });
  // se anota solo si el paso se hizo: un paso que el juego rechazó (con su aviso) se puede volver a intentar al tiro
  res.on('finish', () => { if (res.statusCode < 300) lastStep = { sig, panel, at: now }; });
  return next();
});
// Programación KRB (Code 3): plataforma aparte para la cartelera y los turnos (va antes de las páginas de la sala)
const prog = require('./programacion.js')({ app, dir: path.dirname(DATA_FILE), glosaShows: (v, y, m) => (lightApi && lightApi.showsMes ? lightApi.showsMes(v, y, m) : null), glosaHorarios: (v, y, m) => (lightApi && lightApi.horariosMes ? lightApi.horariosMes(v, y, m) : null), alEnviarGlosa: () => { if (lightApi) lightApi.releer().catch(() => {}); } });
// Sin caché: así cada celular recibe siempre la última versión publicada
// tv.krbstage.cl (Cote, 30 dic: «¿no puede ser krbstage.cl o tv.krbstage.cl?»): quien abre esa dirección a secas ve el canal
// 24/7 de Kennedy (canal.js). Falta crear «tv» en Cloudflare (CNAME a cantabingo.onrender.com) y agregarlo en Render
app.use((req, res, next) => (req.method === 'GET' && req.path === '/' && /^tv\./i.test(String(req.headers.host || '')) ? res.redirect(302, '/canal?l=kennedy') : next()));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
// Enlace corto de la pantalla vertical de Kennedy (pedido de Cote: fácil de escribir con el control del decodificador;
// solo esta, los demás enlaces siguen como están porque los OBS ya están configurados). Lo que vaya después de «?»
// (por ejemplo ?diag=1) se mantiene.
// /cc: Centro de control liviano para el iPad viejo (pedido de Cote, 21 nov; public/cc.html)
const SHORT_LINKS = { vk: '/pv.html?p=kennedy&girar=1', cc: '/cc.html', emision: '/emision.html?p=kennedy', emisor: '#/emisor', ca: '/cc.html?animador=1#/login' }; // /ca: el animador en el iPad viejo (25 nov) // /emision: ver la emisión de la vertical de Kennedy (26 nov)
app.get('/:short', (req, res, next) => {
  const to = SHORT_LINKS[String(req.params.short).toLowerCase()];
  if (!to) return next();
  const i = req.originalUrl.indexOf('?');
  // /vk va directo a la versión liviana con el video ya girado (Cote, 23 dic: link corto para TV Bro en las pantallas de pie
  // de Kennedy); lo que vaya después de «?» se suma (ej. /vk?diag=1)
  if (to.startsWith('/')) return res.redirect(302, i >= 0 ? to + (to.includes('?') ? '&' : '?') + req.originalUrl.slice(i + 1) : to);
  res.redirect(302, `/${i >= 0 ? req.originalUrl.slice(i) : ''}${to}`);
});

// (simulación del 26 nov: con location.replace el aviso de cambio de dirección llegaba antes de que cargaran todas las
// partes de la página y a veces se dibujaba la portada encima; con history.replaceState no hay aviso y la página arranca
// directo en la vista)
// Sala de juegos en el teléfono (pedido de Cote, 22 nov): /sala abre la versión móvil del GC Master («Sala KRB») con su
// propio nombre e inicio, para guardarla en la pantalla de inicio del iPhone aparte del Centro de control («Control KRB»)
app.get('/sala', (_req, res) => {
  require('fs').readFile(path.join(__dirname, 'public', 'index.html'), 'utf8', (err, html) => {
    if (err) return res.status(500).send('No se pudo abrir la página');
    return res.set('Cache-Control', 'no-cache').type('html').send(html
      .replace('href="manifest.webmanifest"', 'href="manifest-sala.webmanifest"')
      .replace('content="Control KRB"', 'content="Sala KRB"')
      .replace('<title>KRB Stage · Sala de juegos</title>', '<title>Sala KRB</title>')
      .replace('<body>', '<body>\n  <script>if (!location.hash || location.hash === "#/") history.replaceState(null, "", location.pathname + location.search + "#/master/movil");</script>'));
  });
});

// Sesión del animador (pedido de Cote, 25 nov: «un ingreso distinto… tanto en el celular como en la tablet… mostrar
// solamente lo justo y necesario para él»; 26.1: dirección propia con una clave solo para animadores): /animador abre la
// misma plataforma en modo animador (#/animador), con su propio nombre para guardarla en el inicio del teléfono
app.get('/animador', (_req, res) => {
  require('fs').readFile(path.join(__dirname, 'public', 'index.html'), 'utf8', (err, html) => {
    if (err) return res.status(500).send('No se pudo abrir la página');
    return res.set('Cache-Control', 'no-cache').type('html').send(html
      .replace('href="manifest.webmanifest"', 'href="manifest-animador.webmanifest"')
      .replace('content="Control KRB"', 'content="Animador KRB"')
      .replace('<title>KRB Stage · Sala de juegos</title>', '<title>Animador KRB</title>')
      .replace('<body>', '<body>\n  <script>if (!location.hash || location.hash === "#/") history.replaceState(null, "", location.pathname + location.search + "#/animador");</script>'));
  });
});

const fail = (res, code, error) => res.status(code).json({ error });
const summary = (p) => ({
  id: p.id, name: p.name, theme: p.theme || 'frida', format: p.format, count: p.cards.length, values: p.values,
  created: p.created, sessionId: p.sessionId || null,
});
function ownProject(req, res) {
  const p = db.projects[req.params.id];
  if (!p) { fail(res, 404, 'Proyecto no encontrado'); return null; }
  return p;
}
function hostSession(req, res) {
  const s = db.sessions[req.params.sid];
  if (!s) { fail(res, 404, 'Sesión no encontrada'); return null; }
  return s;
}

// ---------- Acceso del moderador ----------
// Usuario y contraseña se leen de variables de entorno; nunca se guardan en el código.
const ADMIN_USER = process.env.ADMIN_USER || '';
const ADMIN_PASS = process.env.ADMIN_PASS || '';
const AUTH_READY = Boolean(ADMIN_USER && ADMIN_PASS);
const AUTH_KEY = crypto.createHash('sha256').update(`cantabingo:${ADMIN_USER}:${ADMIN_PASS}`).digest();
const TOKEN_MS = 7 * 24 * 3600e3;
const sha = (v) => crypto.createHash('sha256').update(String(v ?? '')).digest();
const sign = (exp) => crypto.createHmac('sha256', AUTH_KEY).update(String(exp)).digest('hex');
function validToken(token) {
  if (!AUTH_READY || typeof token !== 'string') return false;
  const [exp, sig] = token.split('.');
  return Number(exp) > Date.now() && crypto.timingSafeEqual(sha(sig), sha(sign(exp)));
}
const requireAdmin = (req, res, next) => (validToken(req.get('x-admin')) ? next() : fail(res, 401, 'Inicia sesión como moderador'));
// Registro de clientes (pedido de Cote, 22 nov): va antes de las rutas, porque mira pasar lo que el público hace desde el
// celular (entrar, responder la Trivia, votar, pedir canciones…) y lo anota en la ficha de cada persona (clientes.js)
require('./clientes.js')({ app, db, requireAdmin, dir: path.dirname(DATA_FILE), port: PORT });
// Respaldo diario de los datos (Code 0, 28 nov): en el disco (14 días) y, si se configura, en el Drive de Cote
require('./respaldo.js')({ app, db, save, requireAdmin, dataFile: DATA_FILE, reloj: () => ahora() });
// Informe para la contadora (Cote por Duet, 17 dic): /contadora con la clave CONTADORA_CLAVE de Render; el archivo vive en
// el disco, nunca en el repositorio (contadora.js)
require('./contadora.js')({ app, dir: path.dirname(DATA_FILE) });
// Semáforo del Dell de las luces de Kennedy (orden 13 de Code 0, 28 nov; contrato de Code 4): /api/luces/latido y /api/luces/salud
// Lo ven el moderador y el equipo de Mercado Kennedy (va en el panel de la sala light de Kennedy: Cote, 28 nov, por Code 0)
const requireKennedy = (req, res, next) => ((validToken(req.get('x-admin')) || staffVenue(req.get('x-staff')) === 'kennedy') ? next() : fail(res, 401, 'Solo el moderador o el equipo de Mercado Kennedy'));
require('./dell.js')({ app, db, save, puedeVer: requireKennedy, fail, reloj: () => ahora() });
require('./tomas.js')({ app, db, save, fail }); // revisión de tomas del video de números (Cote por Duet, 19 dic)
const attempts = {}; // ip -> { n, until }: frena los intentos de adivinar la contraseña

// ---------- Acceso del equipo de cada local (sala light) ----------
// Una clave común del equipo, que el moderador pone en el Centro de control (se guarda cifrada, nunca en el código).
// Con ella, cada local entra por su enlace (#/equipo/<local>) y solo maneja SU sala light: no la sala principal ni otros locales.
const STAFF_VENUES = ['frida', 'kennedy', 'tobalaba'];
const STAFF_MS = 16 * 3600e3;
const staffSign = (v, exp) => crypto.createHmac('sha256', AUTH_KEY).update(`staff:${v}:${exp}`).digest('hex');
function staffVenue(token) {
  if (!AUTH_READY || typeof token !== 'string') return '';
  const [v, exp, sig] = token.split('.');
  if (!STAFF_VENUES.includes(v) || !(Number(exp) > Date.now()) || !sig) return '';
  return crypto.timingSafeEqual(sha(sig), sha(staffSign(v, exp))) ? v : '';
}
const reqVenue = (req) => String((req.query || {}).local || (req.body || {}).local || (req.body || {}).venue || '');
// Moderador, o equipo del mismo local que se está manejando
const requireLocal = (req, res, next) => {
  if (validToken(req.get('x-admin'))) return next();
  const v = staffVenue(req.get('x-staff'));
  if (v && v === reqVenue(req)) return next();
  return fail(res, 401, 'Entra con la clave del equipo de este local');
};
const staffHash = (clave, salt) => crypto.scryptSync(String(clave), salt, 32).toString('hex');

app.post('/api/login', (req, res) => {
  if (!AUTH_READY) return fail(res, 503, 'El acceso de moderador aún no está configurado en el servidor (ADMIN_USER y ADMIN_PASS)');
  const a = (attempts[req.ip] ||= { n: 0, until: 0 });
  if (Date.now() < a.until) return fail(res, 429, 'Demasiados intentos. Espera 10 minutos.');
  const b = req.body || {};
  const okUser = crypto.timingSafeEqual(sha(b.user), sha(ADMIN_USER));
  const okPass = crypto.timingSafeEqual(sha(b.pass), sha(ADMIN_PASS));
  if (!(okUser && okPass)) {
    if (++a.n >= 8) { a.n = 0; a.until = Date.now() + 10 * 60e3; }
    return fail(res, 401, 'Usuario o contraseña incorrectos');
  }
  delete attempts[req.ip];
  const exp = Date.now() + TOKEN_MS;
  res.json({ token: `${exp}.${sign(exp)}` });
});
// Una clave por local (decisión de Cote). Si quedó guardada la clave común de antes, sirve para los 3 hasta cambiarla.
db.staff ||= {};
if (db.staff.hash) { const old = { salt: db.staff.salt, hash: db.staff.hash }; db.staff = {}; for (const v of STAFF_VENUES) db.staff[v] = old; }
app.get('/api/staff/clave', requireAdmin, (_req, res) => res.json(Object.fromEntries(STAFF_VENUES.map((v) => [v, Boolean((db.staff[v] || {}).hash)]))));
app.post('/api/staff/clave', requireAdmin, (req, res) => {
  const b = req.body || {};
  const v = String(b.local || '');
  const clave = String(b.clave || '').trim();
  if (!STAFF_VENUES.includes(v)) return fail(res, 400, 'Elige el local');
  if (clave.length < 4) return fail(res, 400, 'La clave debe tener al menos 4 caracteres');
  if (clave.toLowerCase() === 'admin') return fail(res, 400, 'Elige una clave distinta de «admin»');
  const salt = crypto.randomBytes(16).toString('hex');
  db.staff[v] = { salt, hash: staffHash(clave, salt), at: Date.now() };
  save();
  res.json({ ok: true });
});
app.post('/api/staff/login', (req, res) => {
  const b = req.body || {};
  const v = String(b.local || '');
  if (!STAFF_VENUES.includes(v)) return fail(res, 400, 'Local no válido');
  const k = db.staff[v] || {};
  if (!AUTH_READY || !k.hash) return fail(res, 503, 'Todavía no hay clave para este local. Pídesela a Cote.');
  const a = attempts[`staff:${req.ip || 'x'}`] ||= { n: 0, until: 0 };
  if (Date.now() < a.until) return fail(res, 429, 'Demasiados intentos. Espera 10 minutos.');
  const ok = crypto.timingSafeEqual(Buffer.from(staffHash(String(b.clave || ''), k.salt), 'hex'), Buffer.from(k.hash, 'hex'));
  if (!ok) { a.n++; if (a.n >= 8) { a.n = 0; a.until = Date.now() + 10 * 60e3; } return fail(res, 401, 'Clave incorrecta'); }
  a.n = 0;
  const exp = Date.now() + STAFF_MS;
  res.json({ token: `${v}.${exp}.${staffSign(v, exp)}`, venue: v });
});
app.get('/api/staff/me', (req, res) => res.json({ venue: staffVenue(req.get('x-staff')) }));
// Clave del animador (pedido de Cote, 25 nov, 26.1): una sola, la pone el moderador en el Centro de control (se guarda
// cifrada, nunca en el código). Con ella el animador entra por /animador y maneja los juegos de la sala (la misma
// sesión que el moderador, pero su página muestra solo lo del juego)
const ANIM_MS = 16 * 3600e3;
app.get('/api/animador/clave', requireAdmin, (_req, res) => res.json({ hay: Boolean((db.animador || {}).hash) }));
app.post('/api/animador/clave', requireAdmin, (req, res) => {
  const clave = String((req.body || {}).clave || '').trim();
  if (clave.length < 4) return fail(res, 400, 'La clave debe tener al menos 4 caracteres');
  if (clave.toLowerCase() === 'admin') return fail(res, 400, 'Elige una clave distinta de «admin»');
  const salt = crypto.randomBytes(16).toString('hex');
  db.animador = { salt, hash: staffHash(clave, salt), at: Date.now() };
  save();
  res.json({ ok: true });
});
app.post('/api/animador/login', (req, res) => {
  const k = db.animador || {};
  if (!AUTH_READY || !k.hash) return fail(res, 503, 'Todavía no hay clave de animador. Pídesela a Cote.');
  const a = attempts[`anim:${req.ip || 'x'}`] ||= { n: 0, until: 0 };
  if (Date.now() < a.until) return fail(res, 429, 'Demasiados intentos. Espera 10 minutos.');
  const ok = crypto.timingSafeEqual(Buffer.from(staffHash(String((req.body || {}).clave || ''), k.salt), 'hex'), Buffer.from(k.hash, 'hex'));
  if (!ok) { a.n++; if (a.n >= 8) { a.n = 0; a.until = Date.now() + 10 * 60e3; } return fail(res, 401, 'Clave incorrecta'); }
  a.n = 0;
  const exp = Date.now() + ANIM_MS;
  res.json({ token: `${exp}.${sign(exp)}` });
});
app.get('/api/me', (req, res) => res.json({ admin: validToken(req.get('x-admin')) }));
// Paneles sincronizados (Cote, 26 nov): el panel que pasa a otra vista de juego la anuncia y los demás la siguen
// (public/app.js y cc.html). El iPad viejo usa sus propias rutas: aquí se pasan a las de la plataforma.
const panelRuta = { seq: 0, hash: '', from: '' };
const normRuta = (h) => {
  const s = Object.values(db.sessions)[0]; const pid = s ? s.projectId : '';
  const w = Object.values(db.wheels || {}).sort((x, y) => y.created - x.created)[0];
  const m = { '#/bingo': `#/anfitrion/${pid}`, '#/figura': `#/figura/${pid}`, '#/ronda': `#/ronda/${pid}`, '#/rosco': w ? `#/ruedactl/${w.id}` : '#/sorteoctl',
    '#/festival': '#/votoctl/festival', '#/objeto': '#/votoctl/objeto', '#/desafio': '#/desafioctl',
    '#/despecho': '#/votoctl/despecho', '#/verdad': '#/verdadctl' }; // sala mexicana (31 dic)
  return m[h] || h;
};
app.get('/api/panel/ruta', requireAdmin, (_req, res) => res.json(panelRuta));
app.post('/api/panel/ruta', requireAdmin, (req, res) => {
  const h = normRuta(String((req.body || {}).hash || '').slice(0, 80));
  if (!/^#\/[a-z0-9/_-]*$/i.test(h)) return fail(res, 400, 'Vista no válida');
  if (h !== panelRuta.hash) Object.assign(panelRuta, { seq: panelRuta.seq + 1, hash: h, from: String(req.get('x-panel') || '') });
  res.json(panelRuta);
});
app.use('/api/projects', requireAdmin);
app.use('/api/sessions/:sid/host', requireAdmin);

app.get('/api/projects', (req, res) => {
  res.json(Object.values(db.projects).sort((a, b) => b.created - a.created).map(summary));
});

app.post('/api/projects', (req, res) => {
  const b = req.body || {};
  const format = ['numbers', 'words', 'emojis'].includes(b.format) ? b.format : 'numbers';
  let items = null;
  let values = clamp(b.values, 25, 150, 75);
  if (format !== 'numbers') {
    items = [...new Set((Array.isArray(b.items) ? b.items : []).map((x) => str(x, 60)).filter(Boolean))];
    if (items.length < 25) return fail(res, 400, 'Se necesitan al menos 25 palabras o emojis distintos');
    items = items.slice(0, 150);
    values = items.length;
  }
  const headers = [...str(b.headers, 5, 'BINGO').toUpperCase()];
  while (headers.length < 5) headers.push(' ');
  const p = {
    id: id(), created: Date.now(), format, values, items,
    name: EVENTO ? str(b.name, 60, 'Proyecto de bingo') : nombreSala(str(b.name, 60, 'Proyecto de bingo'), b.theme), // Noche / Tarde de juegos (orden 15)
    theme: EVENTO ? 'evento' : ['frida', 'tobalaba', 'kennedy'].includes(b.theme) ? b.theme : 'frida', // colores en pantalla según el local
    headers: headers.slice(0, 5).join(''), freeCenter: b.freeCenter !== false,
    startNumber: clamp(b.startNumber, 1, 999999, 1),
    sessionId: null,
  };
  p.cards = makeCards(clamp(b.count, 25, 3000, 320), values, p.freeCenter);
  db.projects[p.id] = p;
  save();
  res.json(summary(p));
});

app.get('/api/projects/:id', (req, res) => { const p = ownProject(req, res); if (p) res.json(p); });

app.delete('/api/projects/:id', (req, res) => {
  const p = ownProject(req, res);
  if (!p) return;
  if (p.sessionId && db.sessions[p.sessionId]) closeSession(db.sessions[p.sessionId]);
  delete db.projects[p.id];
  save();
  res.json({ ok: true });
});

const cleanPatterns = (list, mx) => {
  if (mx) return [LOTERIA.elegible((Array.isArray(list) ? list : [])[0])]; // Lotería Enchilada: una de las seis figuras (orden de Cote, 2 ene); si no, cartón lleno
  const out = [...new Set((Array.isArray(list) ? list : []).filter((x) => (mx ? LOTERIA.figura(x) : PATTERNS.byId[x])))].slice(0, 1); // un patrón por ronda (Lotería Enchilada: las figuras de 4x4)
  return out.length ? out : ['linea'];
};

// Activar el generador de números de un proyecto
app.post('/api/projects/:id/session', (req, res) => {
  const p = ownProject(req, res);
  if (!p) return;
  if (p.sessionId && db.sessions[p.sessionId]) return res.json({ id: p.sessionId });
  // Una sola sala a la vez: mientras haya una abierta no se puede activar otra
  const open = Object.values(db.sessions)[0];
  if (open) return fail(res, 409, `Ya hay una sala abierta (${open.name}). Ciérrala en el Centro de control para crear otra.`);
  const started = startSession(p, req.body || {});
  require('./momentos.js').emit('sala_abierta');
  res.json({ id: started.id });
});
function startSession(p, b) {
  db.salaAt = Date.now(); // al abrir la sala, el GC Light del local pasa a la sala de juegos
  const s = {
    id: shortId(), projectId: p.id, name: EVENTO ? str(b.name, 50, p.name) : nombreSala(str(b.name, 50, p.name), b.theme || p.theme), password: str(b.password, 40),
    cardsPerPlayer: clamp(b.cardsPerPlayer, 1, 4, 1),
    showName: b.showName !== false, isPublic: b.isPublic !== false, patterns: cleanPatterns(b.patterns),
    bigQr: false, // el bingo parte con su GC (corrección de Cote, 24 nov); el QR grande se pone con su botón
    theme: EVENTO ? 'evento' : ['frida', 'tobalaba', 'kennedy'].includes(b.theme) ? b.theme : 'frida', // colores de la gráfica según el local
    gc: { ...gcDefaults() }, // textos de la gráfica de OBS: se heredan de la última sesión
    round: 1, drawn: [], results: [], marks: {}, players: {}, finalists: null,
    auto: { on: false, interval: 10, stopOnWin: true },
    created: Date.now(), expires: Date.now() + SESSION_HOURS * 3600e3,
  };
  if (!EVENTO && b.tematica === 'mexicana') { s.tematica = 'mexicana'; s.mxCards = makeCardsMx(p.cards.length); s.patterns = cleanPatterns(b.patterns, true); } // bingo con cartas de lotería (Cote, 31 dic), con su cartón 4x4 GANA; sin ella, la sala de siempre
  resetEvent(); // una sala nueva parte limpia: sin participantes ni roscos de jornadas anteriores
  db.sessions[s.id] = s;
  // Al crear la sala, las pantallas muestran la portada «KRB Stage · Sala de juegos» con el QR grande para que la gente
  // entre (Cote, 25 nov, por el Registro: «en el GC, en los fondos y en todo le muestra el bingo de Mercado Kennedy…
  // en ese momento tiene que aparecer en la pantalla grande el QR para que la gente participe»). El bingo pasa a su GC
  // cuando se elige (cualquier acción del bingo retira el QR).
  setStage('qr', { invita: true }); // en el GC, la franja de invitación (Cote, 10 dic); el cartel grande, solo a mano
  p.sessionId = s.id;
  evaluate(s);
  save();
  return s;
}

app.post('/api/sessions/:sid/host/:action', (req, res) => {
  const s = hostSession(req, res);
  if (!s) return;
  const b = req.body || {};
  if (db.stage === 'qr') setStage('bingo'); // cualquier acción del bingo retira el QR a pantalla completa
  switch (req.params.action) {
    case 'draw':
      if (roundOver(s)) return fail(res, 400, 'El ganador ya fue confirmado: para seguir hay que iniciar la siguiente ronda');
      if (mxGanadorPendiente(s)) return fail(res, 409, 'Hay un ganador: confirma el ganador o sigue jugando');
      if (needsPublico(s)) return fail(res, 409, 'Primero anda al público: toca «Anda al público»');
      if (!draw(s, b.value == null ? null : parseInt(b.value, 10))) return fail(res, 400, 'No se pudo generar ese valor');
      break;
    case 'publico': // el animador acepta bajar al público: las luces pasan a seguirlo
      if (s.drawn.length < PUBLICO_AT) return fail(res, 409, `Todavía no: se baja al público después de los primeros ${PUBLICO_AT} números`);
      s.publicoRound = s.round;
      require('./momentos.js').emit('bingo_al_publico');
      break;
    case 'auto':
      stopAuto(s);
      if (b.on && roundOver(s)) return fail(res, 400, 'El ganador ya fue confirmado: para seguir hay que iniciar la siguiente ronda');
      s.auto.interval = clamp(b.interval, 5, 60, s.auto.interval);
      s.auto.stopOnWin = !!b.stopOnWin;
      if (b.on) {
        s.auto.on = true;
        timers[s.id] = setInterval(() => { draw(s); broadcast(s); }, s.auto.interval * 1000);
      }
      break;
    case 'restart':
      stopAuto(s);
      Object.assign(s, { round: s.round + 1, figRound: s.round + 1, drawn: [], results: [], marks: {}, finalists: null, tieWinner: null, hideWin: false, confirmedAt: 0, patterns: cleanPatterns(b.patterns, temaMx(s)) });
      setStage('bingo'); // la ronda nueva devuelve la pantalla a la gráfica del bingo
      evaluate(s);
      break;
    case 'confirmwin': { // el animador da por bueno al ganador que está en pantalla
      if (temaMx(s) && !s.results.some((r) => r.validated && !r.dismissed && !mxOculto(s, r))) return fail(res, 400, 'Todavía no hay un ganador en pantalla'); // Lotería Enchilada: el ganador aparece a los 2 s
      const tied = new Set(s.results.filter((r) => r.validated && !r.dismissed).map((r) => r.cardNo)).size > 1;
      if (tied && !s.tieWinner) return fail(res, 400, 'Hay un empate: primero hay que desempatar por sorteo');
      for (const r of s.results) {
        if (!r.validated || r.dismissed) continue;
        // Tras un desempate gana solo el elegido; los demás empatados quedan fuera de la celebración
        if (tied && r.cardNo !== s.tieWinner.cardNo) r.dismissed = true; else r.confirmed = true;
      }
      stopAuto(s);
      s.confirmedAt = Date.now();
      festejo('final'); // el confeti en el GC, al tiro (sin la cortina desde el 2 ene)
      require('./momentos.js').emit('bingo_ganador_confirmado'); require('./momentos.js').emitLater('premio_entrega', PREMIO_MS);
      // Quien no fue confirmado queda fuera: el cartel muestra solo al ganador aceptado
      for (const r of s.results) if (!r.confirmed) r.dismissed = true;
      if (tied) { s.hideWin = false; setStage('bingo'); } // vuelve la gráfica del bingo, con la celebración del ganador único
      break;
    }
    case 'keepplaying': // se descartan los ganadores sin confirmar y el juego sigue: esos cartones ya no vuelven a ganar en la ronda
      for (const r of s.results) if (r.validated && !r.confirmed) r.dismissed = true;
      s.tieWinner = null;
      break;
    case 'bigqr': s.bigQr = b.on !== false; break; // cartel con el QR en grande, para antes de empezar
    // Figura del bingo antes de sacar el primer número (pedido de Cote, 21 nov: la sala ya no parte con el bingo; cuando
    // el bingo sale en el sorteo o se elige, primero se elige la figura)
    case 'patterns':
      if (s.drawn.length || roundOver(s)) return fail(res, 400, 'El bingo ya empezó: la figura se cambia en la ronda siguiente');
      // una figura que no existe no pasa a ser «Línea» sin avisar (13 dic: «salta un bingo de línea si la figura era otra»)
      if (!temaMx(s) && !(Array.isArray(b.patterns) && b.patterns.some((x) => PATTERNS.byId[x]))) return fail(res, 400, 'Esa figura no existe: elige otra');
      s.patterns = cleanPatterns(b.patterns, temaMx(s)); // Lotería Enchilada: siempre cartón lleno, venga lo que venga
      s.figRound = s.round; // figura elegida: el bingo de esta ronda empezó
      s.figAt = Date.now(); // las pantallas y los celulares muestran la figura en grande unos segundos (Cote, 24 nov)
      setTimeout(() => emisorCheck(), 0); // en Kennedy, el emisor de la pantalla vertical
      break;
    case 'hidewin': s.hideWin = b.hide !== false; break; // quitar o volver a mostrar la celebración en pantalla
    case 'gc':
      // Textos de las franjas de la gráfica de OBS; quedan como predeterminados para las próximas sesiones
      s.gc = { top: str(b.top, 90), bottom: str(b.bottom, 140) };
      db.gcDefaults = { ...s.gc };
      break;
    case 'final': {
      stopAuto(s);
      const done = [...new Set(s.results.filter((r) => r.validated).map((r) => r.cardNo))];
      s.finalists = shuffle(done).slice(0, clamp(b.keep, 1, 3000, 1));
      break;
    }
    case 'close':
      closeSession(s);
      return res.json({ ok: true });
    default:
      return fail(res, 404, 'Acción desconocida');
  }
  broadcast(s);
  res.json({ ok: true });
});

// Estado completo del bingo para el Centro de control liviano del iPad viejo (/cc), que no usa conexiones en vivo
app.get('/api/sessions/:sid/host/state', (req, res) => { const s = hostSession(req, res); if (s) res.json(publicState(s, true)); });
app.get('/api/sessions/:sid/host', (req, res) => {
  const s = hostSession(req, res);
  if (s) res.json({ password: s.password, isPublic: s.isPublic, round: s.round, patterns: s.patterns, gc: s.gc || gcDefaults(), roundOver: roundOver(s), drawn: s.drawn.length, started: bingoStarted(s), ...(temaMx(s) ? { tematica: 'mexicana' } : {}) });
});

// Sesiones activas: a ellas llevan el enlace y el QR fijos
app.get('/api/current', (_req, res) => {
  res.json({ sessions: Object.values(db.sessions).sort((a, b) => b.created - a.created)
    .map((s) => ({ id: s.id, name: s.name, round: s.round, locked: !!s.password, theme: s.theme || 'frida', projectId: s.projectId, ...(temaMx(s) ? { tematica: 'mexicana' } : {}) })) }); // sala mexicana: las pantallas se ponen su estética
});

// Lista pública de sesiones activas
app.get('/api/sessions', (_req, res) => {
  res.json(Object.values(db.sessions).filter((s) => s.isPublic).sort((a, b) => b.created - a.created)
    .map((s) => ({ id: s.id, name: s.name, round: s.round, locked: !!s.password })));
});

app.get('/api/sessions/:sid', (req, res) => {
  const s = db.sessions[req.params.sid];
  if (!s) return fail(res, 404, 'La sesión no existe o ya terminó');
  // Lugares del local (los mismos del formulario de karaoke): se eligen al entrar, para saber dónde está cada persona
  res.json({ id: s.id, name: s.name, locked: !!s.password, cardsPerPlayer: s.cardsPerPlayer, places: karaoke.placesFor(s.theme || 'frida') });
});

// Estado público del bingo (lo mismo que reciben los celulares), para la pantalla liviana de los navegadores antiguos (pv.html)
app.get('/api/sessions/:sid/state', (req, res) => {
  const s = db.sessions[req.params.sid];
  if (!s) return fail(res, 404, 'La sesión no existe o ya terminó');
  res.json(publicState(s));
});

// Un participante se une (o recupera sus cartones con su token)
app.post('/api/sessions/:sid/join', (req, res) => {
  const s = db.sessions[req.params.sid];
  if (!s) return fail(res, 404, 'La sesión no existe o ya terminó');
  const b = req.body || {};
  const p = db.projects[s.projectId];
  let token = typeof b.token === 'string' ? b.token : '';
  let pl = s.players[token];
  if (!pl) {
    if (!b.name && !b.password) return fail(res, 401, 'Únete con tu nombre y la contraseña');
    if (s.password && b.password !== s.password) return fail(res, 403, 'Contraseña incorrecta');
    // Nombre y apellido son obligatorios para entrar
    // Los nombres se guardan siempre en mayúsculas, para que se vean parejos en pantalla
    const first = str(b.name, 20).replace(/\s+/g, ' ').toLocaleUpperCase('es');
    const last = str(b.surname, 25).replace(/\s+/g, ' ').toLocaleUpperCase('es');
    if (!first || !last) return fail(res, 400, 'Escribe tu nombre y tu apellido para participar');
    const places = karaoke.placesFor(s.theme || 'frida');
    const place = places.find((x) => x === String(b.place || '').trim()) || '';
    if (places.length && !place) return fail(res, 400, 'Elige el lugar donde estás');
    const taken = new Set(Object.values(s.players).flatMap((x) => x.cards));
    const cards = [];
    for (let c = 1; c <= p.cards.length && cards.length < s.cardsPerPlayer; c++) if (!taken.has(c)) cards.push(c);
    if (!cards.length) return fail(res, 409, 'Ya no quedan cartones disponibles en esta sesión');
    token = id(12);
    pl = s.players[token] = { name: `${first} ${last}`, first, cards, place };
    // Lista de participantes para el sorteo de concursantes del rosko (sin repetir nombres)
    (db.people ||= {})[pl.name.toLowerCase().replace(/\s+/g, ' ')] = { name: pl.name, at: Date.now() };
    evaluate(s);
    broadcast(s);
  }
  res.json({
    token, name: pl.name, place: pl.place || '', startNumber: p.startNumber,
    cards: pl.cards.map((no) => ({ no, cells: cardOf(s, no), marks: s.marks[no] || [] })),
  });
});

app.post('/api/sessions/:sid/mark', (req, res) => {
  const s = db.sessions[req.params.sid];
  const b = req.body || {};
  const pl = s && s.players[b.token];
  if (!pl || !pl.cards.includes(b.cardNo)) return fail(res, 403, 'Cartón no asignado');
  const cell = clamp(b.cell, 0, 24, -1);
  const value = cardOf(s, b.cardNo)[cell];
  if (cell < 0 || value === 0 || value == null) return fail(res, 400, 'Casilla no válida');
  const marks = new Set(s.marks[b.cardNo] || []);
  if (b.on) {
    if (!s.drawn.includes(value)) return fail(res, 409, 'Ese valor todavía no ha sido anunciado');
    marks.add(cell);
  } else marks.delete(cell);
  s.marks[b.cardNo] = [...marks];
  const before = s.results.filter((r) => r.validated).length;
  evaluate(s);
  if (s.results.filter((r) => r.validated).length !== before) broadcast(s); else save();
  res.json({ marks: s.marks[b.cardNo] });
});

// Marca por el participante todos los valores ya anunciados que le falten
app.post('/api/sessions/:sid/sync', (req, res) => {
  const s = db.sessions[req.params.sid];
  const pl = s && s.players[(req.body || {}).token];
  if (!pl) return fail(res, 403, 'No estás en esta sesión');
  const drawn = new Set(s.drawn);
  const marks = {};
  for (const cardNo of pl.cards) {
    const all = [];
    cardOf(s, cardNo).forEach((v, i) => { if (v !== 0 && drawn.has(v)) all.push(i); });
    marks[cardNo] = s.marks[cardNo] = all;
  }
  const before = s.results.filter((r) => r.validated).length;
  evaluate(s);
  if (s.results.filter((r) => r.validated).length !== before) broadcast(s); else save();
  res.json({ marks, state: publicState(s) });
});

// Flujo de eventos en tiempo real (anfitrión, participantes y tablero)
app.get('/api/sessions/:sid/events', (req, res) => {
  const s = db.sessions[req.params.sid];
  if (!s) return fail(res, 404, 'La sesión no existe o ya terminó');
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.isAdmin = validToken(req.query.admin);
  res.playerToken = String(req.query.token || ''); // permite saber qué participantes están conectados ahora
  const comesBack = Boolean(s.players[res.playerToken]);
  res.write(`data: ${JSON.stringify(publicState(s, res.isAdmin))}\n\n`);
  (clients[s.id] ||= new Set()).add(res);
  // Si vuelve alguien cuyo cartón ya completaba la figura, gana en ese momento
  if (comesBack && evaluate(s)) broadcast(s);
  const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); clients[s.id]?.delete(res); });
});

// Segundo juego de la plataforma
// Pantalla única de OBS: qué gráfica se muestra ahora. Cambia sola al activar un bingo,
// crear un rosko o lanzar un sorteo; el moderador también puede cambiarla a mano.
const STAGES = ['bingo', 'rueda', 'sorteo', 'qr', 'karaoke', 'show', 'voto', 'insta', 'juego', 'votojuego', 'enpie', 'carrera', 'desafio', 'verdad', 'none']; // verdad: La Hora de la Verdad (sala mexicana, 31 dic)
// Pedido de Cote: el juego que está en actividad tiene prioridad. Mientras haya un rosko en juego, la pantalla queda en
// El Rosko aunque se apriete otra cosa (un botón del bingo, el escenario a mano o el karaoke automático); al terminar
// el rosko (ganador, empate o se acabó), todo vuelve a funcionar como siempre. Devuelve false si no se cambió.
let roscoRef = null; // El Rosko (wheel.js), una vez cargado
// Aviso inmediato a las pantallas (pedido de Cote, 22 nov: que el GC y los efectos respondan fluido). Las pantallas (GC de
// OBS, tableros, pantallas de los locales y la capa gráfica) preguntaban cada 1 a 3 segundos qué mostrar; ahora además
// quedan escuchando aquí y, cuando cambia el escenario, el GC de una sala light o se dispara un efecto, vuelven a
// preguntar al instante. Si esta conexión falla, siguen preguntando cada pocos segundos como siempre.
const avisoClients = new Set();
const aviso = () => { for (const res of avisoClients) res.write('data: cambio\n\n'); };
// Momento de las luces para el tablero de Kennedy (evento con nombre: las páginas que solo escuchan «cambio» no lo ven)
const momentoLive = (m) => { const msg = `event: momento\ndata: ${JSON.stringify(m)}\n\n`; for (const res of avisoClients) res.write(msg); };
// El Gran Premio: dónde va cada auto, 4 veces por segundo mientras corren (evento con nombre «carrera»; carrera.js)
const carreraLive = (p) => { if (!avisoClients.size) return; const msg = `event: carrera\ndata: ${JSON.stringify(p)}\n\n`; for (const res of avisoClients) res.write(msg); };
app.get('/api/live', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('data: hola\n\n');
  avisoClients.add(res);
  const ping = setInterval(() => res.write('event: p\ndata: 1\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); avisoClients.delete(res); });
});
// Con El Rosko en juego, ningún botón lo saca de pantalla (Cote, 20 nov); se cierra solo al elegir otro juego en el menú, después
// del aviso «¿Seguro que quieres salir del juego?» (Cote, 27 dic): lo borran /api/juego/salir y salirDe() al elegir el juego,
// nunca setStage (consejo KRB, 27 dic: el GC Master o «Siguiente ronda» del bingo lo borraban sin preguntar)
const roscoLock = (show) => show !== 'rueda' && !!roscoRef && roscoRef.inPlay();
// «GC PER» de la sala de juegos (pedido de Cote, 22 nov: «que vuelva al panel de control la opción de GC personalizado…
// «GC PER»… puesto en el lugar donde normalmente va el GC»): un texto escrito en el GC Master que sale en la franja de
// abajo del GC de OBS, en lugar del GC, y que en el tablero, la pantalla de pie y las pantallas del local se agrega como
// una franja sin quitar lo que muestran. Lo que va entre comillas sale destacado (las comillas no se ven). No es un
// escenario: `db.stage` no cambia (celulares y juegos siguen igual); se apaga al tocar cualquier botón del GC o cuando
// un juego cambia el escenario. En las salas light es el escenario `custom` de siempre (light.js).
const perClean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
const perMain = () => { const g = db.gcper || {}; return { on: !!(g.on && g.text), text: g.text || '' }; };
const perOff = () => { if (db.gcper && db.gcper.on) { db.gcper.on = false; save(); return true; } return false; };
// El texto que les toca a las pantallas de un local: el de la sala de juegos si la sala abierta es de ese local; si no,
// el GC PER de su sala light
const perOf = (venue) => {
  const main = Object.values(db.sessions)[0]; const m = perMain();
  if (m.on && main && (main.theme || 'frida') === venue) return { text: m.text, from: 'main' };
  const l = (db.lights || {})[venue];
  return l && l.stage === 'custom' && l.text ? { text: l.text, from: 'light' } : null;
};
// ¿Quién quiere ser ganador? se carga en pantalla (con la cortina): el tablero toca la música del comienzo (Cote, 26 nov)
let desafioIntroAt = 0;
// Inicio de la sala en el GC (Cote, 10 dic: «al momento de partir la sala de juegos, empieza con el cartón completo en la pantalla
// y eso no debería ser así… solamente si yo pongo el GC grande»; «tiene que decir Te invitamos a jugar en la sala de juegos y abajo…
// los cinco juegos… el QR más grande… a un costado»): el QR que pone el servidor solo (al abrir la sala, al cancelar un sorteo o
// una votación) va con invita = true y el GC de OBS muestra la franja de invitación; el QR puesto a mano, el cartel grande.
// El bingo se cierra solo al cambiar de juego sin confirmar al ganador (Cote, 26 dic; ajustado tras el consejo): si se
// pone a propósito otro JUEGO en pantalla (familyOf distinto de null y del bingo) con un bingo empezado y sin ganador
// confirmado, esa ronda se descarta y al volver al bingo se parte de cero (se elige la figura). No lo cierran las pantallas
// que no son juego (QR, Karaoke, Show, Instagram, Nada) ni el desempate del bingo, ni abrir el panel de un juego (opts.abrir:
// el Festival/objeto y el sorteo de concursantes ponen su pantalla al abrirse); sí el primer paso que se hace en ese juego.
const bingoBusy = (s) => bingoStarted(s) && !roundOver(s);
const bingoAbandon = (show) => {
  const fam = familyOf(show);
  if (!fam || fam === 'bingo') return false;
  return bingoCierra();
};
const bingoCierra = () => {
  let closed = false;
  for (const s of Object.values(db.sessions)) {
    if (!bingoBusy(s)) continue;
    stopAuto(s);
    Object.assign(s, { round: s.round + 1, figRound: 0, figAt: 0, drawn: [], results: [], marks: {}, finalists: null, tieWinner: null, hideWin: false, confirmedAt: 0, bigQr: false, patterns: cleanPatterns() });
    closed = true;
  }
  return closed;
};
const setStage = (show, opts) => {
  if (roscoLock(show)) { if (db.stage !== 'rueda') { db.stage = 'rueda'; save(); for (const s of Object.values(db.sessions)) broadcast(s); aviso(); } return false; }
  const changed = db.stage !== show;
  const famBefore = familyOf(db.stage);
  const bingoClosed = !(opts && opts.abrir) && bingoAbandon(show);
  db.stage = show;
  const invita = show === 'qr' && !!(opts && opts.invita);
  if (!!db.qrInvita !== invita) { db.qrInvita = invita; if (!changed) aviso(); }
  if (changed && familyOf(show) && familyOf(show) !== famBefore) { cortinaJuego(); setTimeout(() => emisorCheck(), 0); if (familyOf(show) === 'desafio') { desafioIntroAt = Date.now(); require('./momentos.js').emit('desafio_inicio'); } } // desafio_inicio: 15 s de fiesta de luces con la música del comienzo (pedido de Cote por Code 4, 26 nov) // se cargó otro juego: la cortina (y en Kennedy, el emisor de la pantalla vertical)
  if (changed) { perOff(); if (db.carton) db.carton.on = false; db.salaAt = Date.now(); } // un juego tomó la pantalla: el GC PER y el cartón salen
  save();
  if (changed || bingoClosed) for (const s of Object.values(db.sessions)) broadcast(s); // los celulares se enteran del cambio de juego
  if (changed) aviso(); // y las pantallas, al instante
};
// Confeti en el GC de OBS cada vez que hay un ganador (pedido de Cote, 23 nov: «tiene que haber confeti en el GC cada vez
// que haya un ganador»): bingo (ganador confirmado), El Rosko y su Trivia, El Festival y El objeto más extraño. Es el
// mismo efecto «Confeti» de la capa gráfica, disparado solo, en el local de la sala abierta.
let capaFire = () => {};
// Luces: después de la secuencia del ganador viene la entrega del premio (Cote, 24 nov: «después de la celebración, sube
// el ganador y le entregan el vino: fondo rojo»; y «puede ser en el botón cuando se acepta el ganador»)
const PREMIO_MS = 9000;
// Antes del ganador final de cada juego, la cortina (pedido de Cote, 25 nov: «esa transición quisiera que la usáramos al
// momento de cargar un juego, siempre, y antes de dar el ganador final»): primero la cortina y, cuando sale, el confeti
// (la capa muestra un efecto a la vez). Desde el 2 ene (Cote: «cuando se despliega el ganador, aparece KRB Stage encima, no, no, que
// no aparezca KRB Stage encima, por favor. Nunca.»): en ningún juego va la cortina antes del ganador; festejo('final') y festejo()
// son el confeti al tiro (así tampoco vuelve la figura completa de la Lotería tras la cortina, antes de la chaya)
let festejoT = null;
const festejo = (kind) => {
  const s = Object.values(db.sessions)[0]; if (!s) return;
  const v = s.theme || 'frida';
  clearTimeout(festejoT);
  capaFire(v, 'confeti'); // (kind 'final': antes la cortina y el confeti 3,5 s después; ya no)
};
// Al cargar un juego, siempre, la cortina (pedido de Cote, 25 nov): cuando la pantalla pasa a otro juego. El sorteo de
// concursantes es parte de El Rosko (o de ¿Quién quiere ser ganador?) y el desempate, del juego que desempata
const familyOf = (st) => {
  if (st === 'bingo') return 'bingo';
  if (st === 'rueda') return 'rosco';
  if (st === 'sorteo') { const r = db.raffle || {}; return r.mode === 'tie' ? ((r.tie || {}).game === 'rosco' ? 'rosco' : 'bingo') : r.game === 'desafio' ? 'desafio' : 'rosco'; }
  return ['voto', 'desafio', 'enpie', 'carrera', 'verdad'].includes(st) ? (st === 'voto' ? `voto:${(db.vote || {}).mode || ''}` : st) : null;
};
const cortinaJuego = () => { const s = Object.values(db.sessions)[0]; if (s) capaFire(s.theme || 'frida', 'cortina'); };
// Emisor de la pantalla vertical de Mercado Kennedy (pedido de Cote, 25 nov: «que el emisor parta solo cuando empieza
// un juego en Kennedy, sin Trigger Run ni horario»): cuando hay un juego en pantalla en la sala de Kennedy y el emisor
// no está corriendo (no ha avisado en los últimos 90 s), se le pide a Render que lo arranque (Cron Job emisor-kennedy).
// Necesita en Render RENDER_API_KEY (clave de la API de Render; nunca en el repositorio) y EMISOR_CRON (el id del Cron
// Job, crn-…). El emisor se apaga solo tras 10 minutos sin juego.
const emisor = { latido: 0, pedido: 0, error: '' };
// Solo el emisor puede avisar que corre, mandar su foto o las imágenes del plan B (orden de Code 0, 28 nov: «que rechace por
// defecto»): con EMISOR_CLAVE puesta en Render, en el servicio y en el Cron Job, con el mismo valor (nunca en el
// repositorio). Sin ella, el emisor queda apagado: la Sala no lo arranca y rechaza sus avisos.
const emisorClave = () => String(process.env.EMISOR_CLAVE || '');
const emisorAuth = (req) => {
  const k = emisorClave(); const v = String(req.get('x-emisor') || '');
  if (!k || v.length !== k.length) return false;
  return crypto.timingSafeEqual(Buffer.from(v), Buffer.from(k));
};
const BOOT_AT = Date.now(); let emisorBootDone = false;
app.post('/api/emisor/latido', (req, res) => {
  if (!emisorAuth(req)) return res.status(403).json({ error: 'No autorizado' });
  if (String((req.body || {}).pantalla || '') !== 'kennedy') return res.json({ ok: true });
  emisor.latido = Date.now();
  // Tras cada publicación (la Sala recién arrancada), el emisor que ya venía corriendo se reinicia una vez: su página pudo
  // recargarse mientras la Sala no respondía y quedar en algo que no es la pantalla vertical (26 nov: transmitió el ingreso
  // del moderador). Solo en los primeros 3 minutos tras arrancar y una sola vez (el turno nuevo ya no se reinicia)
  if (!emisorBootDone && Date.now() - BOOT_AT < 180000 && process.env.RENDER_API_KEY && process.env.EMISOR_CRON) { emisorBootDone = true; setTimeout(() => { emisor.latido = 0; emisorCheck(true); }, 1000); }
  res.json({ ok: true });
});
// Panel del DJ de las luces de Kennedy dentro del karaoke de la sala light (pedido de Cote, 25 nov, por Claude 1 y Code 4:
// «que se pueda cambiar la pestaña… y que se transforme en la página que ve el DJ para mover las luces… todo en un solo
// lugar»). La sesión de las luces la saca este servidor con LUCES_URL y LUCES_CLAVE (solo en Render) y se guarda en los
// datos (nunca en el repositorio); se entrega solo al moderador y al equipo de Kennedy. ?nuevo=1 pide una sesión nueva.
app.get('/api/luces/dj', async (req, res) => {
  if (!validToken(req.get('x-admin')) && staffVenue(req.get('x-staff')) !== 'kennedy') return fail(res, 401, 'Entra con la clave del equipo de Mercado Kennedy');
  const base = String(process.env.LUCES_URL || '').replace(/\/$/, ''); const key = process.env.LUCES_CLAVE;
  if (!base || !key) return fail(res, 503, 'Faltan LUCES_URL y LUCES_CLAVE en Render');
  // Si la sesión no llega, el panel del DJ se abre igual y pide la clave dentro del recuadro (Code 4: «si no la trae, pide la
  // clave dentro del mismo recuadro y también la recuerda»); el aviso dice el motivo exacto (Cote, 26 nov: «desde el panel
  // del DJ en GC Kennedy Light las luces no funcionan… en luces.krbstage.cl sí funcionan perfecto»)
  if (!db.lucesTk || req.query.nuevo) {
    let why = '';
    try {
      const r = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: key, signal: AbortSignal.timeout(8000) });
      const txt = await r.text().catch(() => '');
      let j = {}; try { j = JSON.parse(txt); } catch (e) { j = {}; }
      const cf = /cloudflare|cf-ray|challenge/i.test(txt) || !!r.headers.get('cf-mitigated');
      if (r.ok && j.tk) { db.lucesTk = String(j.tk); save(); }
      else if (cf && !r.ok) why = `Cloudflare no deja pasar al servidor de la Sala hasta las luces (respuesta ${r.status}): revisar en Cloudflare la protección de bots de luces.krbstage.cl`;
      else if (r.status === 401 || r.status === 403) why = `la clave LUCES_CLAVE de Render no es la clave de las luces (respuesta ${r.status})`;
      else if (r.ok || r.status === 404) why = `el computador de las luces tiene una versión anterior que no entrega la sesión (respuesta ${r.status}): actualizarlo con el ZIP nuevo de Code 4 (INSTALAR.bat)`;
      else why = `las luces respondieron con un error (${r.status})`;
      if (why) console.log('Luces DJ:', why, txt.slice(0, 120).replace(/\s+/g, ' '));
    } catch (e) { why = 'el servidor de la Sala no pudo hablar con las luces (¿el computador de las luces o su túnel están apagados?)'; }
    if (why) return res.json({ url: `${base}/dj`, aviso: `Pon la clave de las luces aquí abajo, una vez. No entró solo porque ${why}.` });
  }
  res.json({ url: `${base}/dj#tk=${encodeURIComponent(db.lucesTk)}` });
});
// Registro de las luces del Dell, en línea (pedido de Cote, 28 nov: «no voy a ir a buscar el registro al Dell semana a
// semana; búsquense una forma en la cual puedan verlo online»). El Dell lo sube solo cada 10 minutos (solo si cambió) con la
// clave de las luces (la misma LUCES_CLAVE de Render, que nunca está en el repositorio): las últimas noches y el diagnóstico.
// Lo leen el moderador (#/lucesreg) y Code 4 con un enlace de lectura (?k=…; solo lee, no toca nada; se cambia con ?nueva=1).
app.post('/api/luces/registro', (req, res) => {
  const key = process.env.LUCES_CLAVE || '';
  const got = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!key || !got || got.length !== key.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(key))) return fail(res, 401, 'Clave de las luces incorrecta');
  const b = req.body || {};
  const r = db.lucesReg ||= { noches: {} };
  const corta = (t, n) => String(t || '').slice(-n);
  for (const n of Array.isArray(b.noches) ? b.noches.slice(0, 3) : []) {
    if (n && /^\d{4}-\d{2}-\d{2}$/.test(String(n.noche || ''))) r.noches[n.noche] = { texto: corta(n.texto, 300000), at: Date.now() };
  }
  const fechas = Object.keys(r.noches).sort();
  while (fechas.length > 21) delete r.noches[fechas.shift()];
  if (b.diagnostico) r.diag = { texto: corta(b.diagnostico, 200000), at: Date.now() };
  r.version = String(b.version || '').slice(0, 80); r.at = Date.now();
  save();
  res.json({ ok: true });
});
app.get('/api/luces/registro', (req, res) => {
  db.lucesLectura ||= crypto.randomBytes(12).toString('hex');
  const admin = validToken(req.get('x-admin'));
  const k = String(req.query.k || '');
  const okK = k.length === db.lucesLectura.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(db.lucesLectura));
  if (!admin && !okK) return fail(res, 401, 'Sin permiso');
  if (admin && req.query.nueva) { db.lucesLectura = crypto.randomBytes(12).toString('hex'); save(); }
  const r = db.lucesReg || { noches: {} };
  const noches = Object.keys(r.noches).sort().reverse();
  const noche = noches.includes(String(req.query.noche)) ? String(req.query.noche) : noches[0] || '';
  const out = { at: r.at || 0, version: r.version || '', noches, noche, texto: noche ? r.noches[noche].texto : '', diag: (r.diag || {}).texto || '', diagAt: (r.diag || {}).at || 0 };
  if (admin) out.enlace = `${/^localhost|^127\./.test(req.get('host') || '') ? 'http' : 'https'}://${req.get('host')}/api/luces/registro?k=${db.lucesLectura}&formato=texto`;
  if (req.query.formato === 'texto') {
    res.type('text/plain; charset=utf-8');
    return res.send(`REGISTRO DE LAS LUCES (Dell de Kennedy) · subido ${out.at ? new Date(out.at).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) : 'nunca'} · versión ${out.version}\nNoches guardadas: ${noches.join(', ')}\n\n=== NOCHE ${noche} ===\n${out.texto}\n\n=== DIAGNÓSTICO (${out.diagAt ? new Date(out.diagAt).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) : 'sin diagnóstico'}) ===\n${out.diag}\n`);
  }
  if (!admin) { delete out.enlace; }
  res.json(out);
});
// Qué está mostrando cada pantalla liviana (pv.html, el deco): avisa cada 30 s (pedido de Cote, 25 nov: verlo desde la
// casa en el Centro de control). Solo en memoria.
const decos = {};
const DECO_VISTAS = { video: 'el video de la cartelera', logo: 'el logo', sala: 'los juegos de la sala', info: 'la información del local', 'info-qr': 'el QR grande y la lista', 'info-show': 'el show', 'info-kar': 'la información del karaoke', karaoke: 'el karaoke' };
app.post('/api/deco', (req, res) => {
  const b = req.body || {}; const p = String(b.p || '').toLowerCase().replace(/[^a-z-]/g, '').slice(0, 20);
  if (!p) return res.json({ ok: false });
  decos[p] = { at: Date.now(), vista: String(b.vista || '').slice(0, 20), emi: !!b.emi, cuadros: !!b.cuadros, emiUrl: !!b.emiUrl, intentando: !!b.intentando, rtc: !!b.rtc, fallos: Number(b.fallos) || 0, err: String(b.err || '').slice(0, 120), ice: String(b.ice || '').slice(0, 20), codecs: String(b.codecs || '').slice(0, 80), saltos: Number(b.saltos) || 0, vw: Number(b.vw) || 0, vh: Number(b.vh) || 0, soloA: !!b.soloA, ver: String(b.ver || '').slice(0, 60), ua: String(b.ua || '').slice(0, 160), w: Number(b.w) || 0, h: Number(b.h) || 0,
    // Video de la cartelera y salud de la página (Cote por Code 0, 23 dic: el Chrome del deco de Kennedy se cerraba a los pocos minutos)
    cvw: Number(b.cvw) || 0, cvh: Number(b.cvh) || 0, ct: Number(b.ct) || 0, cerr: Number(b.cerr) || 0, crs: Number(b.crs) || 0, arreglos: Number(b.arreglos) || 0,
    mem: Number(b.mem) || 0, memMax: Number(b.memMax) || 0, min: Number(b.min) || 0, giro: String(b.giro || '').slice(0, 10),
    antes: b.antes && typeof b.antes === 'object' ? { min: Number(b.antes.min) || 0, hace: Number(b.antes.hace) || 0, mem: Number(b.antes.mem) || 0, vista: String(b.antes.vista || '').slice(0, 20) } : null,
    caidas: Number(b.caidas) || 0 };
  res.json({ ok: true });
});
app.get('/api/deco', requireAdmin, (_req, res) => res.json(Object.fromEntries(Object.entries(decos).map(([k, d]) => [k, { ...d, hace: Math.round((Date.now() - d.at) / 1000), que: d.emi ? 'la transmisión en vivo (emisión)' : d.cuadros ? 'el plan B (imagen cuadro a cuadro)' : (DECO_VISTAS[d.vista] || d.vista || '¿?') }]))));
// Quién lee cada pantalla en los últimos 10 minutos (página y navegador), y recargar a distancia una pantalla (las páginas de
// las pantallas se recargan solas cuando cambia `recargar` en /api/vertical/<pantalla>)
app.get('/api/deco/lectores', requireAdmin, (req, res) => {
  const v = String(req.query.p || 'kennedy');
  res.json(Object.values(lectores[v] || {}).sort((a, b) => b.at - a.at).map((r) => ({ ...r, hace: Math.round((Date.now() - r.at) / 1000) })));
});
app.post('/api/deco/recargar', requireAdmin, (req, res) => {
  const v = String((req.body || {}).p || 'kennedy').replace(/[^a-z-]/g, '').slice(0, 20);
  db.decoReload = db.decoReload || {}; db.decoReload[v] = Date.now(); save(); aviso();
  res.json({ ok: true, at: db.decoReload[v] });
});
// Foto de lo que está transmitiendo el emisor (26 nov: la emisión se veía negra; así se ve desde la casa qué página
// abrió y si la captura sale negra). La manda el emisor cada minuto; solo en memoria, solo la última.
let emisorFoto = null;
app.post('/api/emisor/foto', express.raw({ type: 'image/jpeg', limit: '700kb' }), (req, res) => {
  if (!emisorAuth(req)) return res.status(403).json({ error: 'No autorizado' });
  if (!Buffer.isBuffer(req.body) || req.body.length < 100) return res.json({ ok: false });
  emisorFoto = { img: req.body, at: Date.now(), luz: Number(req.get('x-luz')), cap: (() => { const c = String(req.get('x-cap') || ''); try { return decodeURIComponent(c).slice(0, 300); } catch (e) { return c.slice(0, 300); } })() }; // con lo que ve el navegador del emisor (26 nov)
  res.json({ ok: true });
});
app.get('/api/emisor/foto', requireAdmin, (_req, res) => {
  if (!emisorFoto) return fail(res, 404, 'Todavía no hay foto');
  res.set('Cache-Control', 'no-store').set('x-at', String(emisorFoto.at)).set('x-luz', String(emisorFoto.luz)).set('x-cap', encodeURIComponent(emisorFoto.cap)).type('jpeg').send(emisorFoto.img);
});
// PLAN B de la pantalla vertical (Cote, 26 nov, por el Registro: «tener preparado un plan B en el caso de no poder hacerlo
// funcionar… otro tipo de transmisión, otro formato, algo más antiguo»): además de la transmisión en vivo (WebRTC), el
// emisor manda una imagen por segundo de la misma página; la pantalla liviana (pv.html) la muestra cuando su navegador no
// tiene WebRTC, cuando la transmisión no llega o cuando está puesto el plan B en /emisor. Solo en memoria, solo la última.
// Las imágenes solo las acepta del emisor: con EMISOR_CLAVE en Render (las dos partes; desde el 28 nov ya no hay marca sin
// clave: sin EMISOR_CLAVE se rechazan)
let emisorCuadro = null;
app.post('/api/emisor/cuadro', express.raw({ type: 'image/jpeg', limit: '500kb' }), (req, res) => {
  if (!emisorAuth(req)) return res.status(403).json({ error: 'No autorizado' });
  if (!Buffer.isBuffer(req.body) || req.body.length < 100) return res.json({ ok: false });
  emisorCuadro = { img: req.body, at: Date.now(), p: String(req.get('x-pantalla') || 'kennedy') };
  res.json({ ok: true });
});
app.get('/api/emisor/cuadro.jpg', (_req, res) => {
  if (!emisorCuadro || Date.now() - emisorCuadro.at > 15000) return res.status(404).end();
  res.set('Cache-Control', 'no-store').type('jpeg').send(emisorCuadro.img);
});
// Modo del deco (Cote, 26 nov: «primero desactivar el plan B, probar y ajustar el plan A lo más posible»): 'auto' (la
// transmisión y, si no le llega, el plan B), 'a' (solo la transmisión: el plan B no entra nunca) o 'b' (plan B siempre)
const emisorModo = () => (['auto', 'a', 'b'].includes(db.emisorModo) ? db.emisorModo : db.emisorPlanB ? 'b' : 'auto');
app.post('/api/emisor/modo', requireAdmin, (req, res) => {
  const m = String((req.body || {}).modo || ''); if (!['auto', 'a', 'b'].includes(m)) return fail(res, 400, 'Modo desconocido');
  db.emisorModo = m; db.emisorPlanB = m === 'b'; save(); aviso(); res.json({ modo: m, planB: m === 'b' });
});
app.post('/api/emisor/planb', requireAdmin, (req, res) => { db.emisorModo = (req.body || {}).on ? 'b' : 'auto'; db.emisorPlanB = db.emisorModo === 'b'; save(); aviso(); res.json({ planB: db.emisorPlanB, modo: db.emisorModo }); });
app.get('/api/emisor/foto/info', requireAdmin, (_req, res) => res.json(emisorFoto ? { at: emisorFoto.at, hace: Math.round((Date.now() - emisorFoto.at) / 1000), luz: emisorFoto.luz, cap: emisorFoto.cap } : null));
// Para la página de la emisión (/emision): solo si el emisor está encendido, sin nada secreto
app.get('/api/emisor/estado', (_req, res) => res.json({ corriendo: Date.now() - emisor.latido < 90000, prueba: !!db.emisorPrueba, codec: db.emisorCodec || 'vp8', res: db.emisorRes || 720 }));
// Resolución de la emisión (26 nov: con 1080 el deco de Kennedy mostraba por momentos una copia chica arriba a la izquierda;
// Cote había dicho al principio «1080×1920 y, si se traba, 720×1280»): 720 por defecto. El emisor la lee al partir, así
// que al cambiarla se reinicia solo
app.post('/api/emisor/res', requireAdmin, (req, res) => {
  const r = Number((req.body || {}).res); if (![720, 1080].includes(r)) return fail(res, 400, 'Resolución desconocida');
  db.emisorRes = r; save(); emisor.latido = 0; emisorCheck(true); res.json({ res: r });
});
// Formato del video de la emisión (26 nov: el deco recibía «406» de Cloudflare con H.264): VP8 (por defecto, lo recibe
// cualquier navegador con WebRTC) o H.264. El emisor lo lee cada 3 s y, si cambia, vuelve a partir la emisión
app.post('/api/emisor/codec', requireAdmin, (req, res) => {
  const c = String((req.body || {}).codec || ''); if (!['vp8', 'h264'].includes(c)) return fail(res, 400, 'Formato desconocido');
  db.emisorCodec = c; save(); res.json({ codec: c });
});
app.post('/api/emisor/prueba', requireAdmin, (req, res) => { db.emisorPrueba = !!(req.body || {}).on; save(); setTimeout(() => emisorCheck(), 0); res.json({ prueba: db.emisorPrueba }); });
app.get('/api/emisor', requireAdmin, (_req, res) => res.json({ planB: emisorModo() === 'b', modo: emisorModo(), codec: db.emisorCodec || 'vp8', res: db.emisorRes || 720, cuadro: emisorCuadro ? Math.round((Date.now() - emisorCuadro.at) / 1000) : null, corriendo: Date.now() - emisor.latido < 90000, prueba: !!db.emisorPrueba, latido: emisor.latido, pedido: emisor.pedido, error: emisor.error, configurado: !!(process.env.RENDER_API_KEY && process.env.EMISOR_CRON), clave: !!emisorClave() }));
// Hay un juego de verdad en pantalla (no solo la sala abierta con el QR): lo mismo que hace pasar la pantalla vertical a la sala
const juegoEnPantalla = (s) => {
  const st = db.stage;
  if (!familyOf(st)) return false;
  if (st === 'bingo') return !!((s.drawn || []).length || s.figRound === s.round || s.bigQr);
  if (st === 'rueda') return Object.keys(db.wheels || {}).length > 0;
  return true;
};
const emisorCheck = (forzar) => {
  const key = process.env.RENDER_API_KEY; const cron = process.env.EMISOR_CRON;
  const s = Object.values(db.sessions)[0];
  if (!key || !cron || !emisorClave()) return; // sin EMISOR_CLAVE no se arranca: sus avisos se rechazarían
  // Modo prueba (Cote, 25 nov: «hoy necesita que se quede en prueba y prendido todo el tiempo»): el emisor corre y transmite
  // siempre, haya o no juego (se enciende y apaga en el Centro de control)
  if (!db.emisorPrueba && !forzar) {
    if (!s || (s.theme || 'frida') !== 'kennedy' || !juegoEnPantalla(s)) return;
    if (((db.vertical || {}).kennedy || {}).mode === 'video') return; // la pantalla está en «Siempre el video»: no se vería
  }
  if (!forzar && (Date.now() - emisor.latido < 90000 || Date.now() - emisor.pedido < 10 * 60000)) return; // ya corre, o se pidió hace poco (puede tardar minutos en partir; pedirlo de nuevo cancela el turno en curso)
  emisor.pedido = Date.now();
  fetch(`${process.env.RENDER_API_URL || 'https://api.render.com'}/v1/cron-jobs/${encodeURIComponent(cron)}/runs`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) })
    .then(async (r) => { emisor.error = r.ok ? '' : `Render respondió ${r.status}: ${(await r.text()).slice(0, 160)}`; if (!r.ok) console.log('Emisor:', emisor.error); })
    .catch((e) => { emisor.error = String(e.message || e); console.log('Emisor:', emisor.error); });
};
setInterval(emisorCheck, 30000);
// «↻ Reiniciar el emisor» (26 nov): pide un turno nuevo a Render, que cancela el que está corriendo y parte de cero (con la
// última versión del emisor). Para cuando la emisión quedó pegada en algo raro.
app.post('/api/emisor/reiniciar', requireAdmin, (_req, res) => {
  if (!process.env.RENDER_API_KEY || !process.env.EMISOR_CRON) return fail(res, 409, 'Falta poner RENDER_API_KEY y EMISOR_CRON en Render');
  if (!emisorClave()) return fail(res, 409, 'Falta poner EMISOR_CLAVE en Render (en cantabingo y en el Cron Job del emisor, el mismo valor)');
  emisor.latido = 0; emisorCheck(true); res.json({ ok: true });
});
require('./momentos.js').init({ app, db, aviso, momentoLive }); // momentos de los juegos para las luces (lista acordada con Code 4)
// Lugar donde está cada concursante (pedido de Cote, 26 nov: «mostrar bajo el nombre del concursante en Kennedy en qué
// lugar está»): el que eligió al entrar a la sala (en Kennedy, el local del mercado); vacío si el local no pide lugar
const placeOf = (name) => {
  const n = String(name || '').trim(); if (!n) return '';
  for (const s of Object.values(db.sessions)) for (const pl of Object.values(s.players || {})) if (pl.name === n && pl.place) return pl.place;
  return '';
};
const wheel = require('./wheel.js')({ placeOf, app, db, save, requireAdmin, fail, setStage, festejo, findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null });
roscoRef = wheel;
// Tras corregir un nombre, se vuelve a enviar el estado a todas las pantallas abiertas
const refreshAll = () => { Object.values(db.sessions).forEach((s) => broadcast(s)); wheel.refresh(); };
// Nombres de quienes tienen su cartón abierto en este momento (conexión en vivo activa)
const connectedNames = () => {
  const out = new Set();
  for (const s of Object.values(db.sessions)) {
    for (const res of clients[s.id] || []) {
      const pl = s.players[res.playerToken];
      if (pl) out.add(pl.name);
    }
  }
  return out;
};
// Llave del QR del teléfono del animador (Cote, 26 dic: «el participante escanee este código QR y tenga ingreso directo al
// juego»): el QR lleva a #/jugar?llave=<código>; el código es aleatorio, lo genera el servidor para el juego en curso y se
// guarda en los datos (db.llaves[familia] = { code, gen }). Nunca va en el repositorio.
// Punto de enganche: llaveJuego[familia] = ({ sid, token, name }) => texto de error o null. Familias: rosco, desafio,
// festival, objeto y carrera (El Grand Prix lo conecta carrera.js: llaveJuego.carrera = …). llaveVigente[familia]() dice
// si ese juego es el que está en curso y llaveGen[familia]() cambia cuando empieza otra partida (el código viejo deja de valer).
const llaveJuego = {};
const llaveVigente = {};
const llaveGen = {};
const llaveLlena = {}; // llaveLlena[familia]() = true si el juego ya está cargado con todos sus participantes (la llave no suma a nadie)
const LLAVE_LLENA = { celular: 'Ya están los 3 concursantes; espera el próximo juego', panel: 'Ya están los 3 elegidos' };
const LLAVE_TXT = { rosco: 'El Rosko', desafio: '¿Quién quiere ser ganador?', festival: 'El Festival', objeto: 'El objeto más extraño', carrera: 'Las 500 Millas', despecho: 'Festival del Despecho', verdad: 'La Hora de la Verdad' };
const llaveNombre = (fam) => (fam === 'rosco' && salaMx() ? 'La Corona de Frida' : LLAVE_TXT[fam]); // sala mexicana: La Corona de Frida (Cote, 1 ene)
// El código de la llave del juego en curso (nuevo si empezó otra partida)
const llaveCode = (fam) => {
  db.llaves ||= {};
  const gen = llaveGen[fam] ? String(llaveGen[fam]()) : '';
  let k = db.llaves[fam];
  if (!k || k.gen !== gen) { k = db.llaves[fam] = { code: crypto.randomBytes(6).toString('hex'), gen, ...(k ? { prev: k.code } : {}) }; save(); } // prev: el anterior, para explicar por qué ya no entra (3.ª revisión, 2 ene)
  return k;
};
// «📱 Inscribir a alguien con QR» (Cote, 1 ene: «Cosa que lo apriete y se le despliegue el QR en pantalla en grande. Para que
// la otra persona pueda escanearlo. Y desde el momento que la persona ingresa, pone su nombre, y acepta… se tiene que cerrar el
// QR y aparecer la nueva persona inscrita»): la llave del juego, en grande en el tablero, el GC y la pantalla liviana
// (db.llaveQr = { fam, at } abierto; { fam, ok: nombre, okAt } cuando alguien entra: el QR se cierra solo y sale su nombre).
const LLAVE_OK_MS = 7000; // cuánto se ve en pantalla el nombre de quien entró con el QR
const llaveQrPub = () => {
  const q = db.llaveQr; if (!q || !LLAVE_TXT[q.fam]) return null;
  if (q.ok) return Date.now() - q.okAt < LLAVE_OK_MS ? { fam: q.fam, juego: llaveNombre(q.fam), ok: q.ok, okAt: q.okAt, place: placeOf(q.ok) } : null;
  if (llaveVigente[q.fam] && !llaveVigente[q.fam]()) return null; // el juego ya no está en curso (o Las 500 Millas ya corrió)
  if (llaveLlena[q.fam] && llaveLlena[q.fam]()) return null; // El Rosko ya cargado con los 3 (3.ª revisión, 2 ene)
  const k = llaveCode(q.fam); if (k.code !== q.code) return null; // empezó otra partida: el QR viejo ya no vale
  return { fam: q.fam, juego: llaveNombre(q.fam), code: q.code, at: q.at };
};
app.post('/api/llave/qr', requireAdmin, (req, res) => {
  const b = req.body || {}; const fam = String(b.juego || '');
  if (b.on === false || b.on === 0 || b.on === '0') { db.llaveQr = null; save(); aviso(); return res.json({ llaveQr: null }); }
  if (!LLAVE_TXT[fam]) return fail(res, 400, 'Juego desconocido');
  if (llaveLlena[fam] && llaveLlena[fam]()) return fail(res, 409, LLAVE_LLENA.panel); // (3.ª revisión, 2 ene)
  if (!llaveJuego[fam]) return fail(res, 409, `${LLAVE_TXT[fam]} todavía no recibe participantes por QR`);
  if (llaveVigente[fam] && !llaveVigente[fam]()) return fail(res, 409, `${llaveNombre(fam)} no está en juego ahora`);
  db.llaveQr = { fam, code: llaveCode(fam).code, at: Date.now() }; save(); aviso();
  res.json({ llaveQr: llaveQrPub() });
});
app.get('/api/llave', requireAdmin, (req, res) => {
  const fam = String(req.query.juego || '');
  if (!LLAVE_TXT[fam]) return fail(res, 400, 'Juego desconocido');
  const k = llaveCode(fam);
  const lleno = !!(llaveLlena[fam] && llaveLlena[fam]()); // El Rosko y La Corona ya cargados: sin QR, con el motivo (3.ª revisión, 2 ene)
  res.json({ code: k.code, juego: fam, listo: !!llaveJuego[fam], vigente: lleno ? false : fam === 'carrera' && llaveVigente[fam] ? !!llaveVigente[fam]() : true, ...(lleno ? { lleno: LLAVE_LLENA.panel } : {}) }); // Las 500 Millas: el QR, solo mientras se definen los pilotos (Cote, 27 dic)
});
app.post('/api/llave', (req, res) => {
  const b = req.body || {};
  const sid = String(b.sid || ''); const token = String(b.token || '');
  const pl = ((db.sessions[sid] || {}).players || {})[token];
  if (!pl) return fail(res, 403, 'Primero únete a la sala con tu nombre');
  const code = String(b.llave || '');
  // El QR de un auto del desempate del público de Las 500 Millas (Cote, 27 dic: «yo a través de mi celular escaneo el QR y le
  // presto mi teléfono»): <código>h<auto>; ese celular maneja el auto de la persona empatada
  const dq = code.match(/^([0-9a-f]+)h([0-9])$/);
  if (dq) { const err = carreraApi.dspLlave(dq[1], Number(dq[2]), token); if (err) return fail(res, 409, err); return res.json({ ok: true, juego: 'carrera', nombre: 'Las 500 Millas', name: pl.name }); }
  const fam = Object.keys(db.llaves || {}).find((f) => code && db.llaves[f].code === code);
  const k = fam && db.llaves[fam];
  // juego ya cargado con todos (antes que «ya no vale»: el código cambia al cargar el rosko y el panel pudo mostrar el anterior
  // unos segundos; 3.ª revisión, 2 ene)
  const famLleno = fam || Object.keys(db.llaves || {}).find((f) => code && db.llaves[f].prev === code);
  if (famLleno && llaveLlena[famLleno] && llaveLlena[famLleno]()) return fail(res, 409, LLAVE_LLENA.celular);
  if (!k || (llaveGen[fam] && String(llaveGen[fam]()) !== k.gen)) return fail(res, 410, 'Este código QR ya no vale: pídele al animador el nuevo');
  if (llaveVigente[fam] && !llaveVigente[fam]()) return fail(res, 409, `${LLAVE_TXT[fam]} no está en juego ahora`);
  if (!llaveJuego[fam]) return fail(res, 409, `${LLAVE_TXT[fam]} todavía no recibe participantes por QR`);
  const err = llaveJuego[fam]({ sid, token, name: pl.name });
  if (err) return fail(res, 409, err);
  // con el QR grande en pantalla: se cierra solo y sale el nombre de quien entró (Cote, 1 ene)
  if (db.llaveQr && db.llaveQr.fam === fam && !db.llaveQr.ok) { db.llaveQr = { fam, ok: pl.name, okAt: Date.now() }; save(); aviso(); }
  res.json({ ok: true, juego: fam, nombre: llaveNombre(fam), name: pl.name }); // sala mexicana: La Corona de Frida (Cote, 1 ene)
});
const raffleApi = require('./raffle.js')({ roscoEnJuego: () => !!roscoRef && roscoRef.inPlay(), placeOf, app, db, save, requireAdmin, fail, setStage, refreshAll, connectedNames, festejo, notify: () => { Object.values(db.sessions).forEach((s) => broadcast(s)); aviso(); } }); // aviso(): las pantallas leen al instante la inscripción

let lightApi = null; // sala light (light.js): se conecta más abajo
const karaoke = require('./karaoke.js')({ karAbierto: () => luzKar(), app, db, save, requireAdmin, requireLocal, fail, salaVenue: () => (Object.values(db.sessions)[0] || {}).theme || '',
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || (lightApi ? lightApi.findPlayer(sid, token) : null),
  lightVenue: (sid) => (lightApi ? lightApi.venueOf(sid) : ''), extraVenues: () => (lightApi ? lightApi.pollVenues() : []) });
// Votación del público (nota del 1 al 10 desde el celular)
const vote = require('./vote.js')({ eventoNombre, placeOf, app, db, save, requireAdmin, fail, setStage, festejo,
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null,
  venue: () => (Object.values(db.sessions)[0] || {}).theme || 'frida',
  salaMx: () => Object.values(db.sessions).some((s) => s.tematica === 'mexicana'), // en la sala mexicana el Festival es siempre el Festival del Despecho (31 dic)
  notify: () => Object.values(db.sessions).forEach((s) => broadcast(s)) });
// Llave del QR del animador: El Rosko y ¿Quién quiere ser ganador? (sorteado y confirmado), El Festival y El objeto más
// extraño (inscrito y dentro, sin sorteo)
for (const g of ['rosco', 'desafio']) { llaveJuego[g] = ({ name }) => raffleApi.llave(name); llaveVigente[g] = () => raffleApi.game() === g; }
// El Rosko y La Corona ya cargados con sus 3 concursantes (3.ª revisión, 2 ene: quien entraba con el QR veía «¡Estás dentro!» y no
// quedaba jugando; en los primeros segundos, «Este código QR ya no vale»): la llave ya no suma a nadie. El panel no muestra el QR
// (dice «Ya están los 3 elegidos») y el celular de quien lo escanee, «Ya están los 3 concursantes; espera el próximo juego».
llaveLlena.rosco = () => { const t = raffleApi.pickAt(); return raffleApi.game() === 'rosco' && !!roscoRef && !!t && roscoRef.cargadoDesde(t); };
// La llave cambia solo con otra partida (abrir o recargar el panel no la cambia: el QR sigue valiendo mientras alguien escribe
// su nombre; abogado del diablo, 26 dic): El Rosko, al cambiar de juego, «Empezar de nuevo» el sorteo, crear o reiniciar el
// rosko; ¿Quién quiere ser ganador?, al cambiar de juego, «Empezar de nuevo», empezar o terminar una partida
const lastWheel = () => Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0] || null;
llaveGen.rosco = () => { const w = lastWheel(); return `${(db.raffle || {}).partida || 0}:${w ? w.id : ''}:${(w && w.resetAt) || 0}`; };
llaveGen.desafio = () => `${(db.raffle || {}).partida || 0}:${(db.desafio || {}).gen || 0}:${(db.desafio || {}).partidas || 0}`;
llaveJuego.festival = ({ token, name }) => vote.llave(token, name); llaveVigente.festival = () => vote.mode() === 'karaoke'; llaveGen.festival = () => vote.gen();
llaveJuego.objeto = ({ token, name }) => vote.llave(token, name); llaveVigente.objeto = () => vote.mode() === 'objeto'; llaveGen.objeto = () => vote.gen();
// Festival del Despecho (sala mexicana): la misma llave de El Festival, con su nombre (Cote, 1 ene: «Todos con inscripción»)
llaveJuego.despecho = ({ token, name }) => vote.llave(token, name); llaveVigente.despecho = () => vote.mode() === 'karaoke' && vote.variante() === 'despecho'; llaveGen.despecho = () => vote.gen();
// «¿Quién quiere ser ganador?» (antes «billonario»): trivia de 12 escalones con un concursante en el escenario
const desafio = require('./desafio.js')({ placeOf, roscoBusy: () => roscoLock('desafio'), app, db, save, requireAdmin, fail, setStage, festejo,
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null,
  venue: () => (Object.values(db.sessions)[0] || {}).theme || 'frida',
  notify: () => Object.values(db.sessions).forEach((s) => broadcast(s)) });
// «Síguenos en Instagram»: la cuenta del local de la sala abierta
const insta = require('./insta.js')({ app, db, save, requireAdmin, fail, venue: () => (Object.values(db.sessions)[0] || {}).theme || (db.karaoke || {}).venue || 'frida' });
// Sala light: karaoke, show y cartelera en otro local, al mismo tiempo que la sala principal
// GC Light de Mercado Kennedy: botón «FONDO KENNEDY» (pedidos de Cote, 27 nov: «que toda la semana esté puesto el fondo
// horizontal de Mercado Kennedy… y le dé paso al GC en los horarios de show»; después: «a las 7 de la tarde el botón
// fondo Kennedy queda presionado hasta que el DJ ponga el GC… así puede ajustar la cámara»). Es un GC más de la sala
// light (stage `fondo`, en lugar de «NADA»): muestra el video de la pantalla horizontal del local (kennedy-h) a pantalla
// completa y sin logos. Se aprieta solo a las 01:00 y a las 19:00 (hora de Chile, una vez cada una por día) y queda hasta
// que alguien toque otro botón del GC. Si esa tarde hay sala de juegos de Kennedy abierta, entre las 12:00 y la 01:00
// manda la sala (como antes).
const FONDO_GC = { kennedy: 'kennedy-h', frida: 'frida-h', tobalaba: 'tobalaba' }; // Frida y Tobalaba, igual (pedido de Cote, 27 nov)
const salaDe = (v) => { const m = Object.values(db.sessions)[0]; return !!(m && !m.sim && (m.theme || 'frida') === v); };
// Los días con sala de juegos, los botones del GC Light también mandan (reclamo de Cote, 27 nov, noche en Tobalaba: «les
// pedí que los botones funcionaran»): gana lo último que se tocó. Un botón del GC Light pone su GC; cuando la sala de
// juegos cambia lo que muestra (abrir la sala, cargar un juego, un botón de «En pantalla», el GC PER), el GC vuelve a la sala.
// El botón «Sala de juegos» del panel light también la devuelve (stageAt = 0). Lo que el servidor pone solo (el fondo de
// las 19:00 y la 01:00) no cuenta como toque.
// Con El Rosko en juego, la sala manda aunque se toque un botón del GC Light (regla del 20 nov, «El Rosko en juego tiene
// prioridad», que no cubría estos botones; Cote, 10 dic: en Kennedy el rosco «iba, venía» en el GC durante la pregunta).
const salaManda = (v) => salaDe(v) && ((!!roscoRef && roscoRef.inPlay()) || !((((db.lights || {})[v] || {}).stageAt || 0) > (db.salaAt || 0)));
// Un solo QR toda la noche de juegos (respuesta de Cote, 28 nov: «El QR durante la noche de juegos se mantiene igual hasta
// el final»): con la sala de juegos abierta, el GC KARAOKE y el QR GRANDE de la sala light muestran el QR de la sala de
// juegos y, mientras están en pantalla, el celular de la sala de juegos puede pedir canciones (como con su propio karaoke)
function luzKar() { try { const m = Object.values(db.sessions)[0]; if (!m || m.sim) return false; const v = m.theme || 'frida'; const l = (db.lights || {})[v]; return !!l && !salaManda(v) && ['karaoke', 'qr'].includes(l.stage); } catch (e) { return false; } } // función (no const): la usa el estado de la sala, que puede armarse antes de esta línea
const horaChile = () => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .formatToParts(ahora()).map((x) => [x.type, x.value]));
// El video horizontal del local, haya o no «FONDO» puesto: va de fondo detrás de la cartelera de la semana en el GC Light
// (pedido de Cote, 27 nov: «al poner la cartelera de la semana, que de fondo se vea siempre el fondo del local»)
const fondoVid = (v) => { const scr = FONDO_GC[v]; const c = scr && (db.vertical || {})[scr]; return c && c.video ? `/vertical/${scr}.mp4?v=${c.video}` : ''; };
const fondoDe = (v) => {
  const scr = FONDO_GC[v]; const c = scr && (db.vertical || {})[scr];
  if (!c || !c.video || ((db.lights || {})[v] || {}).stage !== 'fondo') return '';
  // Con la sala de juegos de este local abierta y mandando (gana lo último que se tocó), el GC muestra la sala, a cualquier
  // hora (Cote, 28 nov, 02:45: creó una sala en Tobalaba después de la 01:00 y el GC Light quedó pegado en el fondo)
  if (salaManda(v)) return '';
  return `/vertical/${scr}.mp4?v=${c.video}`;
};
const fondoAuto = () => {
  const p = horaChile(); const min = +p.hour * 60 + +p.minute; const day = `${p.year}-${p.month}-${p.day}`;
  db.fondoAuto ||= {};
  for (const v of Object.keys(FONDO_GC)) {
    const l = (db.lights || {})[v]; if (!l) continue;
    // Una sola vez al publicar este cambio: el GC Light de Kennedy queda en el fondo
    if (!db.fondoAuto[`${v}:ini`]) { db.fondoAuto[`${v}:ini`] = day; l.stage = 'fondo'; l.video = false; save(); aviso(); }
    for (const at of [60, 19 * 60]) { // 01:00 y 19:00 (si el servicio se estaba reiniciando justo ahí, hasta 15 minutos después)
      const k = `${v}:${at}`;
      // A la 01:00 el fondo le gana a la sala de juegos que siga abierta (cuenta como un toque); a las 19:00 no: si hay sala, manda la sala
      if (min >= at && min < at + 15 && db.fondoAuto[k] !== day) { db.fondoAuto[k] = day; l.stage = 'fondo'; l.video = false; if (at === 60) l.stageAt = Date.now(); save(); aviso(); }
    }
  }
};
let agendaApi = null; // horas de respaldo de la sala light (la cartelera pegada), orden 9 de Code 0, 28 nov
// Días cerrados de cada local según Programación (Cote por Duet, 19 dic: «Desde el momento que dice cerrado, no hay que mostrar
// esa información»): se leen de su tablero de la tele (/api/prog/tv/datos, las 4 semanas desde este lunes), sin tocar
// programacion.js. Fuera de esas 4 semanas o si no se pudo leer, valen los cerrados fijos de Programación (24 y 25 de diciembre, 31 de diciembre, 1 de enero).
const PROG_COD = { kennedy: 'MK', frida: 'FRIDA', tobalaba: 'TOB' };
const progCerr = { at: 0, ok: false, set: new Set(), busy: false };
const progCerrLee = () => {
  if (progCerr.busy || Date.now() - progCerr.at < 60e3) return; progCerr.busy = true; progCerr.at = Date.now();
  const port = httpServer && httpServer.address() ? httpServer.address().port : PORT;
  fetch(`http://127.0.0.1:${port}/api/prog/tv/datos`).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (d && Array.isArray(d.dias) && d.dias.length) { const set = new Set(); for (const x of d.dias) { if (x.cerrado) set.add(`*|${x.fecha}`); /* el día entero cerrado vale para todos los locales */ for (const l of x.locales || []) if (l.cerrado) set.add(`${l.local}|${x.fecha}`); } progCerr.set = set; progCerr.desde = d.dias[0].fecha; progCerr.hasta = d.dias[d.dias.length - 1].fecha; progCerr.ok = true; }
  }).catch(() => {}).then(() => { progCerr.busy = false; });
};
const progCerrado = (v, n) => {
  progCerrLee();
  const f = `${n.y}-${String(n.m).padStart(2, '0')}-${String(n.d).padStart(2, '0')}`;
  if (progCerr.ok && f >= progCerr.desde && f <= progCerr.hasta) return progCerr.set.has(`${PROG_COD[v]}|${f}`) || progCerr.set.has(`*|${f}`);
  return ['24-12', '25-12', '31-12', '1-1'].includes(`${n.d}-${n.m}`);
};
lightApi = require('./light.js')({ horasRespaldo: (v, dow) => (agendaApi ? agendaApi.horasDe(v, dow) : []), app, db, save, requireAdmin, requireLocal, fail, karaoke, insta, aviso, salaDe, salaManda, fondoDe, fondoVid, alCambiar: () => { for (const s of Object.values(db.sessions)) broadcast(s); }, reloj: () => ahora(), progShow: (v, n) => prog.showDe(n.y, n.m, n.d, { kennedy: 'MK', frida: 'FRIDA', tobalaba: 'TOB' }[v]), cerradoDe: (v, n) => progCerrado(v, n), progHoras: (v, y, m, dow) => prog.horasCartelera({ kennedy: 'MK', frida: 'FRIDA', tobalaba: 'TOB' }[v], y, m, dow) });
setTimeout(fondoAuto, 2000); setInterval(fondoAuto, 20e3);
// «El último en pie», versión de prueba (pedido de Cote, 23 nov)
const enpieApi = require('./enpie.js')({ placeOf, roscoBusy: () => roscoLock('enpie'), app, db, save, requireAdmin, fail, setStage, festejo,
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null,
  venue: () => (Object.values(db.sessions)[0] || {}).theme || 'frida',
  notify: () => { Object.values(db.sessions).forEach((s) => broadcast(s)); aviso(); } });
// La Hora de la Verdad (sala mexicana de Frida; Cote, 31 dic): copia aparte de la estructura de El Festival
const verdadApi = require('./verdad.js')({ placeOf, roscoBusy: () => roscoLock('verdad'), app, db, save, requireAdmin, fail, setStage, festejo,
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null,
  venue: () => (Object.values(db.sessions)[0] || {}).theme || 'frida',
  notify: () => { Object.values(db.sessions).forEach((s) => broadcast(s)); aviso(); } });
// La Hora de la Verdad: la llave del QR del animador deja a la persona inscrita y dentro, sin sorteo (Cote, 1 ene: «Todos con inscripción»)
llaveJuego.verdad = ({ token, name }) => verdadApi.llave(token, name); llaveVigente.verdad = () => (db.verdad || {}).phase !== 'fin'; llaveGen.verdad = () => verdadApi.gen();
// El Grand Prix y el bingo a medias (Cote, 26 dic): carrera.js (archivo del juego en vivo, con su resumen fijo en
// test/api/gp-simulacion.vivos.json) no se toca. Su panel parte solo una partida nueva al abrirse (acción «new») y pone la
// pantalla; eso no cierra un bingo a medias. Cualquier otro paso del Grand Prix que resulte bien sí lo cierra.
app.post('/api/carrera/host', (req, res, next) => {
  if (String((req.body || {}).action || '') !== 'new') {
    const json = res.json.bind(res); // justo antes de responder, si el paso resultó (antes de que el panel lea el bingo)
    res.json = (body) => { if (res.statusCode < 300 && db.stage === 'carrera' && bingoAbandon('carrera')) { for (const s of Object.values(db.sessions)) broadcast(s); } return json(body); };
  }
  next();
});
// «La carrera de caballos», versión de prueba (pedido de Cote, 12 dic)
const carreraApi = require('./carrera.js')({ dir: path.dirname(DATA_FILE), sidOf: () => Object.keys(db.sessions)[0] || '', placeOf,
  // quiénes tienen la sala abierta en el celular ahora (como «Conectados»; las personas virtuales de la sala simulada también)
  onlineOf: () => { const s = Object.values(db.sessions)[0]; return s ? [...(clients[s.id] || [])].map((r) => r.playerToken).filter((t) => t && s.players[t]) : []; }, roscoBusy: () => roscoLock('carrera'), app, db, save, requireAdmin, fail, setStage: (show, o) => setStage(show, { ...(o || {}), abrir: true }) /* el cierre del bingo a medias lo hace el paso de arriba */, festejo,
  findPlayer: (sid, token) => ((db.sessions[sid] || {}).players || {})[token] || null,
  playersOf: () => (Object.values(db.sessions)[0] || {}).players || {},
  venue: () => (Object.values(db.sessions)[0] || {}).theme || 'frida', push: carreraLive,
  notify: () => { Object.values(db.sessions).forEach((s) => broadcast(s)); aviso(); } });
// Llave del QR del animador en El Grand Prix (Cote, 26 dic): quien entra con ese QR queda de piloto directo, confirmado
// (carreraLlave de carrera.js). Vale solo en el lobby, antes de que corran; cada juego nuevo trae otro código (gen)
llaveJuego.carrera = ({ token }) => { const x = carreraApi.carreraLlave(token) || {}; return x.ok ? null : x.error || 'No se pudo agregar al piloto'; };
llaveVigente.carrera = () => (db.stage === 'carrera' || db.stage === 'qr') && !!db.carrera && db.carrera.phase === 'lobby'; // también con «QR en pantalla» mientras se definen los pilotos (Cote, 27 dic: la llave lo dejó de público) // solo con el Grand Prix en pantalla y antes de correr
llaveGen.carrera = () => (db.carrera && db.carrera.gen) || 0;
capaFire = require('./capa.js')({ app, requireLocal, fail, aviso }).fire; // capa gráfica sobre la cámara (botones del GC Master)
// Quién está leyendo cada pantalla (26 nov, para saber desde la casa qué página tiene abierta el deco aunque sea una versión
// antigua que no avisa): navegador, página y última vez. Solo en memoria.
const lectores = {};
app.get('/api/vertical/:local', (req, _res, next) => {
  const v = String(req.params.local || '').slice(0, 20);
  let ref = String(req.get('referer') || ''); try { const u = new URL(ref); ref = u.pathname + u.search.replace(/[?&](token|tk|como)=[^&]*/g, ''); } catch (e) { ref = ref ? '?' : ''; }
  const ua = String(req.get('user-agent') || '').slice(0, 160);
  const key = `${ua}|${ref}`;
  const L = lectores[v] || (lectores[v] = {});
  const r = L[key] || (L[key] = { ua, ref, n: 0, desde: Date.now() });
  r.n++; r.at = Date.now();
  for (const k of Object.keys(L)) if (Date.now() - L[k].at > 10 * 60000) delete L[k];
  next();
});
// El permiso de la tele lleva una firma PROPIA (consejo, 24 dic): nunca sirve como sesión de moderador
require('./conejo.js')(app, { validToken, firma: (s) => (AUTH_READY ? crypto.createHmac('sha256', AUTH_KEY).update(`conejo-voz:${s}`).digest('hex') : '') }); // el conejo que habla en la pantalla (24 dic)
require('./vertical.js')({ cuadroOf: (v) => (emisorCuadro && emisorCuadro.p === v && Date.now() - emisorCuadro.at < 8000 ? emisorCuadro.at : 0), planB: () => emisorModo() === 'b', soloA: () => emisorModo() === 'a', emisorVivo: () => Date.now() - emisor.latido < 90000, app, db, save, requireAdmin, fail, karaoke, perOf, luzManda: (v) => salaDe(v) && !salaManda(v), dir: path.dirname(DATA_FILE) }); // pantalla vertical: video del mes y actividades
// Canal 24/7 de prueba (Cote por Duet, 30 dic): /canal?l=<local>, fuente global o por local (canal.js)
require('./canal.js')({ app, db, save, requireAdmin, fail, aviso, dir: path.dirname(DATA_FILE) });
// Conectados (pedido de Cote, 22 nov): números en vivo por local, gráfico de las últimas 3 horas y registro por jornada
require('./conectados.js')({ app, db, save, requireAdmin, port: process.env.PORT || 3000,
  // personas de la sala de juegos de ese local: conectadas ahora (con la sala abierta en el celular) e inscritas en total
  salaOf: (venue) => {
    const s = Object.values(db.sessions)[0];
    if (!s || s.sim || (s.theme || 'frida') !== venue) return { now: 0, total: 0 }; // la sala simulada no cuenta en «Conectados»
    const on = new Set([...(clients[s.id] || [])].map((r) => r.playerToken).filter((t) => t && s.players[t]));
    return { now: on.size, total: Object.keys(s.players || {}).length };
  } });
// Sala simulada (pedido de Cote, 23 nov): personas virtuales que juegan todo, para probar los juegos sin celulares.
// Cuentan como conectadas (como quien tiene su cartón abierto) con una conexión de mentira, sin red de por medio.
const fakeConns = new Map();
const fakeConnect = (sid, token) => {
  const set = (clients[sid] ||= new Set());
  const k = `${sid}:${token}`; const old = fakeConns.get(k);
  if (old && set.has(old)) return;
  const r = { fake: true, playerToken: token, isAdmin: false, write() {}, end() {} };
  fakeConns.set(k, r); set.add(r);
};
require('./simulador.js')({ app, db, save, requireAdmin, fail, port: PORT, placesFor: (v) => karaoke.placesFor(v), fakeConnect, wheel, carrera: carreraApi });
require('./simulador-mx.js')({ db, port: PORT, listaLargo: require('./public/despecho-canciones.js').LISTA.length }); // sala mexicana (31 dic): Despecho y La Hora de la Verdad en la sala simulada
// ---------- /gps: el Grand Prix nuevo de prueba desde el celular (Cote por Code 0, 22 dic) ----------
// Instancia aparte del motor nuevo, con datos en memoria: no toca la sala en vivo, el escenario, las salas light ni data.json
require('./gp-prueba.js')({ app, isAdmin: (req) => validToken(req.get('x-admin')), fail, port: PORT });
// ---------- fin de /gps ----------
// ---------- /gpp: el Grand Prix nuevo desde el celular del público (Cote, 26 dic) ----------
// Instancia aparte con sus copias en gpp/ y public/gppsim/: no cambia el Grand Prix de los locales ni /gps
require('./gp-prueba-publico.js')({ app, isAdmin: (req) => validToken(req.get('x-admin')), fail, port: PORT });
// ---------- fin de /gpp ----------
// ---------- /gpt: la trivia de carreras en el celular del público (Cote, 26 dic: «crea una página con los nuevos juegos para que yo lo apruebe») ----------
// Copia de /gpp con sus copias en gpt/ y public/gptsim/: los desafíos del público son una trivia de carreras. No cambia el Grand Prix de los locales, /gps ni /gpp
require('./gp-trivia.js')({ app, isAdmin: (req) => validToken(req.get('x-admin')), fail, port: PORT });
// ---------- fin de /gpt ----------
require('./youtube.js')({ app }); // últimos videos del canal, para la página web
require('./twitch.js')({ app }); // videos y transmisiones en vivo de Twitch, para la página web
require('./instagram-web.js')({ app, db, save, insta }); // últimos videos de Instagram de cada local, para la página web
require('./historias.js')({ app, ahora: () => ahora() }); // historias de los shows para las pantallas verticales (14 dic)

// Consola general: en qué está cada local (sala principal o sala light), su bloque del horario y su karaoke
const STAGE_NAMES = { bingo: 'Bingo', rueda: 'El Rosko', sorteo: 'Sorteo', qr: 'QR grande', karaoke: 'Karaoke', show: 'Show', voto: 'Votación', enpie: 'El último en pie', verdad: 'La Hora de la Verdad', carrera: 'Las 500 Millas' /* (Cote, 27 dic) */, desafio: '¿Quién quiere ser ganador?', insta: 'Instagram', juego: 'Sorteo de juegos', votojuego: 'Votación del juego', none: 'Nada', cartelera: 'Cartelera de la semana', custom: 'GC personalizable', info: 'Información que va cambiando' };
app.get('/api/consola', requireAdmin, async (_req, res) => {
  const main = Object.values(db.sessions)[0] || null;
  const out = await Promise.all(['kennedy', 'frida', 'tobalaba'].map(async (v) => {
    const light = lightApi.pubOf(v);
    const isMain = !!main && (main.theme || 'frida') === v;
    const c = await lightApi.carteleraOf(v).catch(() => null);
    return {
      venue: v,
      main: isMain ? { name: main.name, stage: db.stage || 'bingo', stageName: (db.stage || 'bingo') === 'bingo' && !bingoStarted(main) ? 'Sala abierta (QR para entrar)' : ((db.stage || 'bingo') === 'bingo' && temaMx(main) ? LOTERIA.NOMBRE : db.stage === 'rueda' && temaMx(main) ? 'La Corona de Frida' : STAGE_NAMES[db.stage || 'bingo'] || db.stage), players: Object.keys(main.players || {}).length } : null,
      light: light.open ? { ...light, stageName: STAGE_NAMES[light.stage] || light.stage } : null,
      block: c ? { current: c.current, next: c.next, show: c.show } : null,
      karaoke: karaoke.nowOf(v),
    };
  }));
  // con el GC PER puesto, el botón encendido en el GC Master es ese (el escenario de la sala no cambia)
  for (const o of out) if (o.main) { const m = perMain(); o.main.perText = m.text; if (m.on) { o.main.stage = 'per'; o.main.stageName = 'GC PER'; } }
  res.json({ locales: out, at: Date.now() });
});
// Programación del local del día: el de la sala abierta o, si no hay, el elegido en la sección Karaoke
agendaApi = require('./agenda.js')({ glosaHoy: (v) => lightApi.hoyOf(v), reloj: () => ahora(), app, db, save, requireAdmin, fail, currentVenue: () => (Object.values(db.sessions)[0] || {}).theme || (db.karaoke || {}).venue || 'frida' });

// Sorteo del siguiente juego (pedido de Cote): la sala parte en Juegos, sin bingo (21 nov), y se sortea entre todos los juegos
// (Bingo, El Rosko, El Festival y El objeto más extraño; el karaoke no es un juego), el bingo incluido desde el primer
// sorteo. El juego que sale queda bloqueado solo para el sorteo siguiente y después vuelve a estar disponible.
// El sorteo se ve en el tablero y en el GC (escenario «juego»).
// ¿Quién quiere ser ganador? entra a los juegos disponibles (Manual, Por sorteo y Por votación): Cote, 26 nov, respuesta 34.1
// («que lo deje dentro de los juegos ya disponibles, porque el juego ya está terminado»)
// Copia de eventos: todos los juegos, igual que en los locales (orden 12 de Code 0, pedido de Cote, 28 nov: «Quisiera que
// estuvieran todos los juegos»; antes solo Bingo y ¿Quién quiere ser ganador?)
const DRAW_GAMES = ['bingo', 'rosco', 'festival', 'objeto', 'desafio', 'carrera']; // El Gran Premio desde el 13 dic (Cote: «agregar a los juegos disponibles»)
// Sala mexicana (sábados en Frida Kahlo; Cote, 31 dic: «tienen que ser dos juegos distintos»… «no me vayan a cambiar los
// otros juegos»): con la temática mexicana elegida al crear la sala (s.tematica, la misma marca de la Lotería), «Manual»
// suma La Corona de Frida, el Festival del Despecho y La Hora de la Verdad. Solo en Manual: el sorteo y la votación del
// juego siguen con DRAW_GAMES, sin cambios. Sin la temática, nada cambia.
const MX_GAMES = ['roskofrida', 'despecho', 'verdad'];
const salaMx = () => Object.values(db.sessions).some((s) => s.tematica === 'mexicana');
// Sala mexicana (Cote, 31 dic): «salen El Rosko, El Festival de Frida, ¿Quién quiere ser ganador? y Las 500 Millas»; El objeto
// más extraño «sí podría ser». Con la temática, esos cuatro no están ni en Manual, ni en el sorteo, ni en la votación del juego
// (drawGames); sin la temática, DRAW_GAMES de siempre
const MX_FUERA = ['rosco', 'festival', 'desafio', 'carrera'];
// Cote, 31 dic: «Sí, suma los tres»: en la sala mexicana, el sorteo y la votación ofrecen cinco juegos: la Lotería Enchilada,
// El objeto más extraño, La Corona de Frida, el Festival del Despecho y La Hora de la Verdad
const drawGames = () => (salaMx() ? [...DRAW_GAMES.filter((x) => !MX_FUERA.includes(x)), ...MX_GAMES] : DRAW_GAMES);
db.gameDraw ||= { played: [], last: null };
if (!db.gameDraw.rule2) { db.gameDraw.played = db.gameDraw.last ? [db.gameDraw.last.game] : []; db.gameDraw.rule2 = true; }
// Sorteo de uno en uno (Cote, 26 dic: «Que el sorteo sea de una vez por vez… Si yo aplico sorteo, es la vez que aprieto
// sorteo. Después, si quiero hacer otro sorteo, hago otro sorteo. Pero no poner una limitancia»): ya no se fija cuántos
// juegos se sortean; cada sorteo da un juego y siempre queda el siguiente (total = los que ya salieron + 1)
// Salir de un juego con una partida en curso (Cote, 27 dic, tras El Rosko trabado en Frida: «si yo quiero salir del rosco,
// simplemente voy y elijo otro juego y en teoría se cierra»; «tiene que haber un pop-up que advierta, seguro que quiere salir
// del juego, esto va a borrar el juego»; «la idea es que no se vuelva a trabar»). enCurso(): los juegos con una partida a
// medias (el panel pregunta antes de elegir otro); salirDe(juego): al elegir otro juego (Manual, Por sorteo o Por votación)
// se borran las partidas a medias de los demás juegos, así ninguna deja la pantalla trabada
const enCurso = () => {
  const v = db.vote || {};
  return [
    Object.values(db.sessions).some(bingoBusy) && 'bingo',
    !!roscoRef && roscoRef.inPlay() && (roscoRef.fridaEnJuego() ? 'roskofrida' : 'rosco'),
    !!v.mode && !v.winner && (v.players || []).length > 0 && (v.mode === 'karaoke' ? (v.variante === 'despecho' ? 'despecho' : 'festival') : 'objeto'),
    verdadApi.enCurso() && 'verdad',
    !!db.desafio && !['setup', 'end'].includes(db.desafio.phase) && 'desafio',
    !!db.carrera && !['lobby', 'done'].includes(db.carrera.phase) && 'carrera',
    enpieApi.enCurso() && 'enpie',
  ].filter(Boolean);
};
const salirDe = (keep) => {
  const out = enCurso().filter((x) => x !== keep);
  for (const x of out) {
    if (x === 'bingo') bingoCierra();
    if (x === 'rosco' || x === 'roskofrida') roscoRef.clear();
    if (x === 'festival' || x === 'objeto' || x === 'despecho') vote.clear();
    if (x === 'verdad') verdadApi.clear();
    if (x === 'desafio') desafio.clear();
    if (x === 'carrera') carreraApi.clear();
    if (x === 'enpie') enpieApi.clear();
  }
  if (out.length) { save(); for (const s of Object.values(db.sessions)) broadcast(s); aviso(); }
  return out;
};
// El panel ya preguntó «¿Seguro que quieres salir…?» y el animador dijo que sí: se borran ahora (keep: el juego elegido)
app.post('/api/juego/salir', requireAdmin, (req, res) => {
  const keep = String((req.body || {}).keep || '');
  res.json({ ok: true, borrados: salirDe(keep), enCurso: enCurso() });
});
const drawPub = () => ({ enCurso: enCurso(), ...db.gameDraw, vista: vistaOf() || undefined, total: (db.gameDraw.list || []).length + 1, how: howOf(), free: howOf() === 'manual', undo: undefined, undoable: !!(db.gameDraw.undo || []).length, games: drawGames(), evento: EVENTO, ...(EVENTO ? { eventoNombre: eventoNombre() } : {}), venue: (Object.values(db.sessions)[0] || {}).theme || 'frida', now: Date.now(), ...(salaMx() ? { mexicana: true, mx: MX_GAMES } : {}) });
app.get('/api/gamedraw', (_req, res) => res.json(drawPub()));
// Los juegos sorteados de la noche, en orden: 1.º, 2.º, 3.º… (sin un total fijado antes: Cote, 26 dic)
db.gameDraw.list ||= [];
delete db.gameDraw.total;
// Cómo se elige el juego (pedido de Cote, 21 nov): tres pestañas en el lobby y bajo cada juego: «Manual» (el animador
// toca el juego), «Por sorteo» (tómbola) y «Por votación» (el público vota desde el celular). La elección queda
// guardada para las noches siguientes. Al cambiar de pestaña, un sorteo o una votación a medio hacer se cancela.
const HOWS = ['manual', 'sorteo', 'votacion'];
const howOf = () => (HOWS.includes(db.gameDraw.how) ? db.gameDraw.how : db.gameDraw.free ? 'manual' : 'sorteo'); // también en la copia de eventos (orden 13 de Code 0, 28 nov)
app.post('/api/gamedraw/mode', requireAdmin, (req, res) => {
  const b = req.body || {};
  const how = HOWS.includes(b.how) ? b.how : b.free ? 'manual' : 'sorteo';
  db.gameDraw.how = how;
  db.gameDraw.free = how === 'manual';
  if (how !== 'sorteo') {
    db.gameDraw.ready = null; // un sorteo a medio empezar se cancela
    if (db.stage === 'juego' && !roscoLock('qr')) setStage('qr', { invita: true }); // y las pantallas quedan con el QR para entrar (no vuelve un bingo viejo)
  }
  if (how !== 'votacion') {
    if (['voting', 'result', 'intro'].includes(db.gameVote.phase)) gvCancel(); // una votación (o su presentación) a medio hacer se cancela
    if (db.stage === 'votojuego' && !roscoLock('qr')) setStage('qr', { invita: true });
  }
  if (how !== 'sorteo') db.gameDraw.vista = null;
  if (salaMx()) mxPantalla(how);
  save();
  res.json(drawPub());
});
// Sala mexicana (Cote, llamada del 1 ene, 21:46: «si es manual, tiene que ir a la pantalla uno. Si es a sorteo, tiene que ir a
// la pantalla del sorteo. Si es a la votación, a la pantalla de la votación.»): apenas el animador aprieta «Manual», «Por
// sorteo» o «Por votación», el tablero, el GC, los celulares y pv.html pasan al tiro: Manual → la sala de juegos (el QR para
// entrar, la pantalla uno); Por sorteo → la pantalla del sorteo de juegos antes de girar (los juegos que pueden salir; el
// panel sigue con «Iniciar sorteo del N.º juego»: `vista`, no `ready`); Por votación → la votación del juego, antes de las
// instrucciones. Con una partida a medias no se saca el juego de pantalla (para eso está el aviso «¿Seguro que quieres salir
// del juego?» al elegir otro). Sin la temática mexicana, nada cambia.
const mxPantalla = (how) => {
  if (enCurso().length || roscoLock('qr')) return;
  const g = db.gameDraw;
  if (how === 'manual') { if (db.stage !== 'qr') setStage('qr', { invita: true }); return; }
  if (how === 'sorteo') {
    const ready = g.ready && (!g.last || g.ready.at > g.last.at);
    const rolling = g.last && !g.last.direct && Date.now() < g.last.at + 6000;
    if (db.stage === 'juego' && (ready || rolling)) return; // el sorteo ya está en pantalla
    g.vista = { at: Date.now(), pool: drawGames().filter((x) => !(g.last && g.last.game === x)) };
    setStage('juego');
    return;
  }
  if (db.stage === 'votojuego') return; // la votación ya está en pantalla
  const v = db.gameVote;
  if (!['intro', 'voting'].includes(v.phase) && !(v.phase === 'result' && v.runoff)) { gvStopTimer(); db.gameVote = gvBlank(); db.gameVote.options = drawGames().slice(); } // una votación vieja no vuelve: la de ahora, en cero
  setStage('votojuego');
};
// La pantalla del sorteo antes de «Iniciar sorteo» (sala mexicana): solo mientras no haya un sorteo iniciado ni uno nuevo
const vistaOf = () => {
  const g = db.gameDraw; const v = g.vista;
  if (!v || howOf() !== 'sorteo' || !salaMx()) return null;
  if (g.last && g.last.at >= v.at) return null;
  if (g.ready && (!g.last || g.ready.at > g.last.at)) return null;
  return v;
};
// El Festival o El objeto más extraño elegidos (a mano, por sorteo o por votación): si ya hay un concurso de ese tipo sin
// ganador, sigue el mismo (con sus inscritos, cupos y título); si no, empieza uno nuevo
const startContest = (game) => {
  const mode = game === 'festival' || game === 'despecho' ? 'karaoke' : 'objeto';
  const vari = game === 'despecho' ? 'despecho' : ''; // el Festival del Despecho (sala mexicana, 31 dic)
  const v = db.vote || {};
  if (v.winner) { vote.start(mode, vari); return; } // el anterior ya terminó: uno nuevo
  if ((v.mode || 'objeto') === mode && (v.variante || '') === vari) return; // del mismo tipo y sin ganador: sigue el mismo
  if ((v.players || []).length || v.signup) return; // otro concurso en curso: no se borra (el panel ofrece reemplazarlo)
  vote.start(mode, vari);
};
// Cualquier juego elegido (a mano, por sorteo o por votación): El Festival y el objeto quedan con su concurso listo y
// ¿Quién quiere ser ganador? con una partida nueva si la anterior ya terminó (una en curso no se borra)
const startGame = (game) => {
  if (game === 'festival' || game === 'objeto') startContest(game);
  if (game === 'desafio') desafio.fresh();
  if (game === 'rosco') { raffleApi.fresh(); db.roskoFrida = false; } // El Rosko de nuevo: sin los anotados del rosko anterior (y el de siempre, no el de Frida)
  if (game === 'carrera') carreraApi.fresh();
  // Sala mexicana (31 dic): también salen en el sorteo y la votación
  if (game === 'roskofrida' && !roscoRef.inPlay()) { raffleApi.fresh(); db.roskoFrida = true; }
  if (game === 'despecho') startContest('despecho');
  if (game === 'verdad') verdadApi.fresh();
};
// Cada pestaña permite solo su forma de elegir
const notFree = (res) => {
  const h = howOf();
  if (h === 'sorteo') return true;
  fail(res, 409, h === 'manual' ? 'Está elegida la pestaña «Manual»: no hay sorteo' : 'Está elegida la pestaña «Por votación»: el juego lo elige el público');
  return false;
};
// «Manual»: el juego elegido empieza de cero (como uno sorteado) pero sin número de la noche
app.post('/api/gamedraw/free', requireAdmin, (req, res) => {
  if (howOf() !== 'manual') return fail(res, 409, howOf() === 'sorteo' ? 'Está elegida la pestaña «Por sorteo»: el juego sale en el sorteo' : 'Está elegida la pestaña «Por votación»: el juego lo elige el público');
  const game = String((req.body || {}).game);
  if (!drawGames().includes(game) && !(MX_GAMES.includes(game) && salaMx())) return fail(res, 400, 'Juego no válido');
  salirDe(game); // las partidas a medias de los otros juegos se borran (el panel ya preguntó)
  // Sala mexicana (31 dic): La Corona de Frida es el sorteo de concursantes de El Rosko con la marca de Frida; el Festival del
  // Despecho, un Festival con su variante; La Hora de la Verdad, su propio juego
  if (game === 'roskofrida') { if (!roscoRef.inPlay()) { raffleApi.fresh(); db.roskoFrida = true; } }
  if (game === 'despecho') { startContest('despecho'); setStage('voto'); }
  if (game === 'verdad') { verdadApi.fresh(); setStage('verdad'); }
  if (game === 'festival' || game === 'objeto') {
    startContest(game); // un concurso del mismo tipo sin ganador no se borra: tocarlo en el menú solo vuelve a su panel
    setStage('voto'); // las pantallas y los celulares pasan de inmediato al juego elegido
  }
  if (game === 'desafio' || game === 'carrera' || game === 'rosco') startGame(game); // partida nueva si la anterior terminó; el panel lleva al sorteo del participante
  if (game === 'bingo' && familyOf(db.stage) === 'bingo') cortinaJuego(); // la pantalla ya estaba en el bingo: igual se carga con la cortina
  db.gameDraw.seq = (db.gameDraw.seq || 0) + 1;
  save();
  res.json(drawPub());
});
// Sorteo en dos pasos (pedido de Cote, 20 nov): 1) «Iniciar sorteo de juegos»: las pantallas muestran los juegos que
// pueden salir; 2) «Girar la tómbola». Entre los dos, el animador puede elegir un juego directo, sin tómbola
// (/api/gamedraw/pick): ese juego queda como el siguiente número de la noche.
// Deshacer (pedido de Cote, 20 nov): antes de cada paso (iniciar, girar la tómbola, elegir directo) se guarda cómo
// estaba el sorteo; «Deshacer» vuelve al paso anterior
const drawSnap = (g) => { g.undo = (g.undo || []).slice(-9); g.undo.push(JSON.stringify({ played: g.played, last: g.last, list: g.list, ready: g.ready || null })); };
app.post('/api/gamedraw/undo', requireAdmin, (_req, res) => {
  const g = db.gameDraw;
  if (!g.undo || !g.undo.length) return fail(res, 400, 'No hay nada que deshacer');
  Object.assign(g, JSON.parse(g.undo.pop()));
  if (howOf() !== 'sorteo') g.ready = null; // fuera de «Por sorteo» no vuelve un sorteo a medio empezar
  save();
  res.json(drawPub());
});
app.post('/api/gamedraw/ready', requireAdmin, (_req, res) => {
  if (!notFree(res)) return;
  const g = db.gameDraw;
  drawSnap(g);
  g.ready = { at: Date.now(), pool: drawGames().filter((x) => !(g.last && g.last.game === x)) };
  salirDe(); // el sorteo de juegos deja atrás el juego anterior: su partida a medias se borra (el panel ya preguntó)
  save();
  require('./momentos.js').emit('juego_siguiente');
  setStage('juego');
  res.json(drawPub());
});
app.post('/api/gamedraw/pick', requireAdmin, (req, res) => {
  if (!notFree(res)) return;
  const g = db.gameDraw;
  const game = String((req.body || {}).game);
  if (!drawGames().includes(game)) return fail(res, 400, 'Juego no válido');
  drawSnap(g);
  g.played = [game]; g.list.push(game); g.ready = null; g.seq = (g.seq || 0) + 1;
  g.last = { game, pool: [game], at: Date.now(), direct: true };
  require('./momentos.js').emit('juego_siguiente');
  salirDe(game);
  startGame(game);
  save();
  setStage('juego');
  res.json(drawPub());
});
app.post('/api/gamedraw', requireAdmin, (_req, res) => {
  if (!notFree(res)) return;
  const g = db.gameDraw;
  const pool = drawGames().filter((x) => !(g.last && g.last.game === x)); // el que salió recién queda fuera de este sorteo
  drawSnap(g);
  const game = pool[crypto.randomInt(pool.length)];
  g.played = [game]; // bloqueado solo para el sorteo siguiente
  g.list.push(game); // queda en su número (1.º, 2.º…) en la pantalla
  g.ready = null; g.seq = (g.seq || 0) + 1;
  g.last = { game, pool, at: Date.now() };
  startGame(game); // la votación queda lista con su título (o la partida nueva de ¿Quién quiere ser ganador?)
  save();
  require('./momentos.js').emit('tombola_gira'); require('./momentos.js').emitLater('tombola_resultado', 4800);
  setStage('juego');
  res.json(drawPub());
});

// Elegir el juego por votación del público (pedido de Cote, 21 nov): 30 segundos para votar desde el celular entre
// los juegos (Bingo, El Rosko, El Festival y El objeto más extraño). Gana el que tiene más de la mitad de los votos
// (50 % + 1, mayoría simple); si ninguno lo logra, hay segunda vuelta de 30 segundos entre los 2 primeros. Los empates
// (para pasar a la segunda vuelta o en la segunda vuelta) se deciden por sorteo. Se ve en el tablero y en el GC
// (escenario «votojuego») con un gráfico en círculo por juego, con sus votos y su porcentaje. Un voto por celular en
// cada vuelta (se puede cambiar mientras está abierta). Los celulares no reciben un aviso por cada voto: solo al
// abrir y al cerrar cada vuelta (gameVoteRev); las pantallas y el panel leen los votos cada segundo.
const GV_MS = 30000;
// Presentación antes de votar (pedido de Cote, 21 nov): las reglas para el público y cada juego con su dibujo, una lámina
// cada 10 s (public/gameintro.js); el animador puede adelantar («Siguiente») o iniciar la votación cuando quiera
const INTRO_MS = 10000; const INTRO_LAST = 7; // reglas, los 6 juegos (El Gran Premio desde el 13 dic) y «¡A votar!»
const introLast = () => (salaMx() ? 6 : INTRO_LAST); // sala mexicana (31 dic): reglas, sus 5 juegos y «¡A votar!»
// Paso a paso (pedido de Cote, 24 nov: «que las maneje el animador, para que sea fluido»): ya no avanzan solas
const introStep = (g) => (g.intro ? Math.min(introLast(), g.intro.step || 0) : 0);
function gvBlank() {
  const old = db.gameVote || {};
  return { id: old.id || 0, rev: (old.rev || 0) + 1, phase: 'idle', round: 0, options: [], votes: {}, until: 0, counts: null, total: 0, runoff: null, tie2: false, winner: null, tie: false, empty: false, decidedAt: 0 };
}
db.gameVote ||= gvBlank();
let gvTimer = null;
function gvStopTimer() { clearTimeout(gvTimer); gvTimer = null; }
const gvAll = () => { for (const s of Object.values(db.sessions)) broadcast(s); };
const gvCounts = (g) => {
  const c = Object.fromEntries(g.options.map((k) => [k, 0]));
  for (const k of Object.values(g.votes || {})) if (k in c) c[k]++;
  return c;
};
// Orden por votos, de más a menos; entre los que empatan, el orden sale de un sorteo
const gvOrder = (g, counts) => {
  const a = [...g.options];
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.sort((x, y) => counts[y] - counts[x]);
};
function gvClose() {
  const g = db.gameVote;
  if (g.phase !== 'voting') return;
  gvStopTimer();
  const counts = gvCounts(g);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  Object.assign(g, { counts, total, empty: !total });
  if (!total) g.phase = 'result'; // nadie votó: se puede repetir la vuelta
  else {
    const [a, b, c] = gvOrder(g, counts);
    if (g.round === 1 && counts[a] * 2 <= total) {
      // nadie pasó la mitad: segunda vuelta con los 2 primeros (si el 2.º lugar estaba empatado, se sorteó)
      g.phase = 'result'; g.runoff = [a, b]; g.tie2 = c !== undefined && counts[b] === counts[c];
    } else {
      g.phase = 'done'; g.winner = a; g.tie = g.round === 2 && counts[a] === counts[b]; g.decidedAt = Date.now();
      startGame(a); // el concurso (o la partida) queda listo
    }
  }
  g.rev++;
  save();
  gvAll();
}
function gvCancel() {
  gvStopTimer();
  db.gameVote = gvBlank();
  gvAll();
}
// Si el servicio se reinició en medio de una vuelta, se cierra a su hora
if (db.gameVote.phase === 'voting') gvTimer = setTimeout(gvClose, Math.max(0, db.gameVote.until - Date.now()) + 250);
const gvPub = () => {
  const g = db.gameVote;
  if (g.phase === 'voting' && Date.now() >= g.until + 250) gvClose();
  const counts = g.phase === 'voting' ? gvCounts(g) : g.counts || Object.fromEntries(g.options.map((k) => [k, 0]));
  return { id: g.id, rev: g.rev, phase: g.phase, round: g.round, options: g.options, until: g.until, ms: GV_MS, now: Date.now(),
    intro: g.phase === 'intro' && g.intro ? { at: g.intro.at, step: g.intro.step || 0, ms: INTRO_MS, current: introStep(g), ...(salaMx() ? { last: introLast() } : {}) } : null,
    counts, total: Object.values(counts).reduce((a, b) => a + b, 0), runoff: g.runoff, tie2: !!g.tie2, winner: g.winner, tie: !!g.tie,
    empty: !!g.empty, decidedAt: g.decidedAt || 0, how: howOf(), venue: (Object.values(db.sessions)[0] || {}).theme || 'frida', ...(salaMx() ? { mexicana: true } : {}) }; // sala mexicana: la presentación con sus juegos
};
app.get('/api/gamevote', (req, res) => {
  const out = gvPub();
  const sid = String(req.query.sid || ''); const token = String(req.query.token || '');
  if (token && ((db.sessions[sid] || {}).players || {})[token]) out.mine = (db.gameVote.votes || {})[token] || null;
  res.json(out);
});
// «Iniciar votación»: abre la 1.ª vuelta con todos los juegos; si la anterior terminó sin mayoría, abre la segunda
// vuelta con los 2 primeros; si nadie votó, repite la misma vuelta
app.post('/api/gamevote/start', requireAdmin, (_req, res) => {
  if (howOf() !== 'votacion') return fail(res, 409, 'Elige primero la pestaña «Por votación»');
  if (!Object.keys(db.sessions).length) return fail(res, 409, 'Primero crea la sala de juegos');
  const g = db.gameVote;
  if (g.phase === 'voting' && Date.now() >= g.until) gvClose(); // la vuelta ya terminó: primero se cuentan sus votos
  if (g.phase === 'voting' && Date.now() < g.until) return fail(res, 409, 'Ya hay una votación abierta');
  salirDe(); // elegir el juego por votación deja atrás el juego anterior: su partida a medias se borra (el panel ya preguntó)
  const second = g.phase === 'result' && Array.isArray(g.runoff) && g.runoff.length === 2;
  Object.assign(g, { phase: 'voting', round: second ? 2 : 1, options: second ? g.runoff.slice() : drawGames().slice(), votes: {}, until: Date.now() + GV_MS,
    counts: null, total: 0, winner: null, tie: false, empty: false, decidedAt: 0 });
  if (!second) { g.id = (g.id || 0) + 1; g.runoff = null; g.tie2 = false; }
  g.rev++;
  gvStopTimer();
  gvTimer = setTimeout(gvClose, GV_MS + 250);
  save();
  if (db.stage === 'votojuego') gvAll(); else setStage('votojuego'); // las pantallas y los celulares pasan a la votación
  res.json(gvPub());
});
// Presentar los juegos en pantalla (al entrar en «Por votación» o con el botón): reglas y juego por juego
app.post('/api/gamevote/intro', requireAdmin, (_req, res) => {
  if (howOf() !== 'votacion') return fail(res, 409, 'Elige primero «Por votación»');
  if (!Object.keys(db.sessions).length) return fail(res, 409, 'Primero crea la sala de juegos');
  const g = db.gameVote;
  if (g.phase === 'voting' && Date.now() < g.until) return fail(res, 409, 'Hay una votación abierta');
  salirDe(); // elegir el juego por votación deja atrás el juego anterior: su partida a medias se borra (el panel ya preguntó)
  gvStopTimer();
  Object.assign(g, { phase: 'intro', intro: { at: Date.now(), step: 0 }, round: 0, options: drawGames().slice(), votes: {}, until: 0, counts: null, total: 0, runoff: null, tie2: false, winner: null, tie: false, empty: false, decidedAt: 0 });
  g.rev++;
  save();
  if (db.stage === 'votojuego') gvAll(); else setStage('votojuego');
  res.json(gvPub());
});
// «Siguiente»: adelanta a la lámina que sigue
app.post('/api/gamevote/next', requireAdmin, (_req, res) => {
  const g = db.gameVote;
  if (g.phase !== 'intro' || !g.intro) return fail(res, 409, 'No hay una presentación en pantalla');
  g.intro = { at: Date.now(), step: Math.min(introLast(), introStep(g) + 1) };
  g.rev++;
  save();
  gvAll();
  res.json(gvPub());
});
// Voto desde el celular de quien está en la sala; mientras la vuelta está abierta, se puede cambiar
app.post('/api/gamevote/vote', (req, res) => {
  const b = req.body || {};
  const sid = String(b.sid || ''); const token = String(b.token || '');
  if (!((db.sessions[sid] || {}).players || {})[token]) return fail(res, 403, 'Primero únete a la sala con tu nombre');
  const g = db.gameVote;
  if (g.phase !== 'voting' || Date.now() > g.until + 250) return fail(res, 409, 'La votación está cerrada');
  const game = String(b.game || '');
  if (!g.options.includes(game)) return fail(res, 400, 'Elige uno de los juegos de la votación');
  g.votes[token] = game;
  save();
  return res.json({ ok: true, mine: game });
});
// Cancelar la votación (vuelve a cero); si estaba en pantalla, las pantallas vuelven a la sala
app.post('/api/gamevote/reset', requireAdmin, (_req, res) => {
  gvCancel();
  save();
  if (db.stage === 'votojuego' && !roscoLock('qr')) setStage('qr', { invita: true }); // las pantallas quedan con el QR para entrar
  res.json(gvPub());
});

// Leer la pantalla actual es público, para que la fuente de OBS no necesite iniciar sesión; cambiarla es del moderador.
// Diseño nuevo de las pantallas (pedido de Cote, 22 nov): encendido salvo que se apague en el Centro de control
app.get('/api/tema', (_req, res) => { res.set('Cache-Control', 'no-store'); res.json({ on: db.tema !== false, pub: db.pubUrl || '', evento: EVENTO, ...(EVENTO ? { eventoNombre: eventoNombre() } : { salas: { frida: salaNombre('frida'), kennedy: salaNombre('kennedy'), tobalaba: salaNombre('tobalaba') } }), priv: !!db.privacidad, ...(salaMx() ? { mx: true } : {}) }); }); // mx: sala mexicana abierta (todas las pantallas se ponen su estética, tema-mexicana.css)
// Aviso de datos personales al entrar (decisión de Cote, pregunta 9.2: desde diciembre, Ley 21.719; preparado por orden de
// Code 0, 28 nov): una línea en la entrada de la sala de juegos y de la sala light. Apagado por defecto; se enciende en el
// Centro de control. El texto final y la fecha los confirma Cote.
app.post('/api/privacidad', requireAdmin, (req, res) => { db.privacidad = (req.body || {}).on === true; save(); aviso(); res.json({ on: db.privacidad }); });
app.post('/api/tema', requireAdmin, (req, res) => { db.tema = (req.body || {}).on !== false; save(); res.json({ on: db.tema }); });
// Dirección de los QR (pedido de Cote, 22 nov: llevar a la gente a krbstage.cl; eligió la opción A, juegos.krbstage.cl):
// la sala es la misma y las direcciones de siempre siguen funcionando (OBS, pantallas y decodificadores no se tocan);
// lo único que cambia es a dónde apuntan los QR que ve el público. Se elige en el Centro de control y, antes de
// aceptarla, el servidor comprueba que esa dirección responde de verdad (así un QR nunca queda apuntando a la nada).
const PUB_URLS = ['https://saladejuegos.krbstage.cl', 'https://juegos.krbstage.cl']; // saladejuegos: la que Cote quiere para el QR y los participantes (23 nov)
app.post('/api/pub', requireAdmin, async (req, res) => {
  const url = String((req.body || {}).url || '');
  if (url && !PUB_URLS.includes(url)) return fail(res, 400, 'Dirección no permitida');
  if (url && !process.env.PUB_SIN_PRUEBA) {
    try {
      const r = await fetch(`${url}/api/tema`, { signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      if (!r.ok || typeof j.on !== 'boolean') throw new Error('no es la sala');
    } catch (e) { return fail(res, 409, `${url.replace('https://', '')} todavía no responde (puede faltar el certificado). Los QR siguen como estaban.`); }
  }
  db.pubUrl = url; save(); aviso();
  res.json({ pub: url });
});
app.get('/api/stage', (_req, res) => res.json({ show: roscoLock(db.stage) ? 'rueda' : STAGES.includes(db.stage) ? db.stage : 'bingo', invita: !roscoLock(db.stage) && db.stage === 'qr' && !!db.qrInvita, venue: (() => { const m = Object.values(db.sessions)[0]; return m ? m.theme || 'frida' : null; })(), per: perMain(), carton: !!(db.carton && db.carton.on), desIntro: desafioIntroAt, desIntroHace: desafioIntroAt ? Date.now() - desafioIntroAt : null, llaveQr: llaveQrPub() }));
// «Cartón al centro» (pregunta 20 de Cote, 24 nov: «1 lo que recomienda, 2 siempre el QR y el nombre del juego»): en una
// pausa, el GC de OBS cambia la franja de abajo por un cartón mediano al centro con la información del juego en ese
// momento, el QR y el nombre del juego. Se pone y se quita con el mismo botón; sale solo cuando cambia lo que está en
// pantalla. Lo que muestra lo arma cartonInfo() según el juego en pantalla.
db.carton ||= { on: false };
const cartonInfo = () => {
  const s = Object.values(db.sessions)[0];
  const st = roscoLock(db.stage) ? 'rueda' : db.stage;
  const out = { on: !!db.carton.on, stage: st, venue: s ? s.theme || 'frida' : 'frida', title: s ? s.name : 'Sala de juegos', lines: [], big: '', small: '' };
  if (!s) return out;
  // ¿Hay un juego en curso en pantalla? Lo usa el «QR GRANDE» del GC Light (Cote, 10 dic: «si pongo el GC grande y estamos
  // en un juego, tiene que ser el GC grande para poder invitarnos al juego»)
  out.juego = !s.sim && !!juegoEnPantalla(s);
  if (st === 'bingo') {
    const p = db.projects[s.projectId] || {};
    out.title = SALA_LOCAL[s.theme] ? `El Bingo de ${SALA_LOCAL[s.theme]}` : String(s.name || '').replace(/^Los Juegos de /, 'El Bingo de '); // «El Bingo de <local>» no cambia
    if (temaMx(s)) out.title = LOTERIA.NOMBRE; // temática mexicana: el nombre de loteria-cartas.js
    const v = s.drawn[s.drawn.length - 1];
    const per = (p.values || 75) / 5;
    const letter = (x) => (p.format === 'numbers' && p.headers ? String(p.headers)[Math.min(4, Math.floor((x - 1) / per))] || '' : '');
    out.big = v != null ? (temaMx(s) ? LOTERIA.etiqueta(v) : `${letter(v)} ${v}`.trim()) : '¡Ya comienza!'; // Lotería Enchilada: «T9»
    out.small = v != null ? 'Último número' : 'Pon tu nombre y apellido y participa';
    if (temaMx(s) && v != null) { out.carta = LOTERIA.nombre(v); out.small = `Último número · ${out.carta}`; } // la carta del número
    if (s.drawn.length > 1) out.lines.push(`Anteriores: ${s.drawn.slice(-6, -1).reverse().map((x) => (temaMx(s) ? LOTERIA.etiqueta(x) : x)).join(' · ')}`);
    const pat = temaMx(s) ? LOTERIA.figura((s.patterns || [])[0]) : (PATTERNS.byId || {})[(s.patterns || [])[0]];
    if (pat) out.lines.push(`Figura: ${pat.name}`);
    out.lines.push(`Van ${s.drawn.length} de ${temaMx(s) ? mxValues().length : p.values || 75} · ${Object.keys(s.players || {}).length} participantes`);
  } else if (st === 'rueda') {
    out.title = 'El Rosko';
    const w = Object.values(db.wheels || {}).sort((a, b) => b.created - a.created)[0];
    if (w && w.frida && w.name) out.title = w.name; // La Corona de Frida (sala mexicana; antes «La Corona de Frida»)
    if (w) {
      const c = w.players[w.turn];
      out.big = c ? c.name : out.title; out.small = c ? 'Es el turno de' : '';
      for (const x of w.players) out.lines.push(`${x.name}: ${x.status.filter((y) => y === 'hit').length} aciertos · ${Math.ceil(Math.max(0, x.remainingMs) / 1000)} s`);
    }
  } else if (st === 'voto') {
    const v = db.vote || {};
    out.title = v.mode === 'karaoke' ? (v.title || (salaMx() ? 'Festival del Despecho' : '') || `El Festival de ${({ kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' })[out.venue] || (out.venue === 'evento' ? eventoNombre() : '')}`) : (v.title || 'El objeto más extraño');
    const id = v.open || v.onstage; const p = (v.players || []).find((x) => x.id === id);
    out.big = p ? p.name : v.winner ? v.winner.name : '¡Participa!'; out.small = p ? (v.mode === 'karaoke' ? 'En el escenario' : 'Presenta su objeto') : v.winner ? 'Ganó' : '';
    if (p && p.thing) out.lines.push(p.thing);
    const done = (v.players || []).filter((x) => x.done).length;
    if ((v.players || []).length) out.lines.push(`${done} de ${v.players.length} participantes ya pasaron`);
  } else if (st === 'enpie') {
    const e = db.enpie || {};
    out.title = 'El último en pie';
    const pl = Object.values(e.players || {}); const up = pl.filter((x) => x.up).length;
    out.big = `${up} de pie`; out.small = e.n ? `Pregunta ${e.n}` : '';
    out.lines.push(`${pl.length - up} en la banca`);
  } else if (st === 'carrera') {
    const c = db.carrera || {};
    out.title = c.cfg && c.cfg.modo === 'tap' ? 'El Gran Premio' : 'Las 500 Millas'; // (Cote, 27 dic: «Ya, las 500 millas»; El Gran Premio a toques sigue con su nombre)
    const left = (c.riders || []).filter((r) => !r.out);
    out.big = c.champion ? c.champion.name : c.race ? `Carrera ${c.race}` : '¡Elegimos a los pilotos!'; out.small = c.champion ? 'Campeón' : c.phase === 'bets' ? 'El público elige a qué piloto apoyar' : '';
    if (left.length) out.lines.push(`${left.length} ${left.length === 1 ? 'piloto' : 'pilotos'} en carrera: ${left.map((r) => r.name).join(' · ')}`);
  } else if (st === 'desafio') {
    const d = db.desafio || {};
    out.title = '¿Quién quiere ser ganador?';
    out.big = d.player || '¡Ya comienza!'; out.small = d.player ? ((d.team || []).length > 1 ? `Participante ${(d.team || []).length} de 4` : 'Concursante') : '';
    if (d.step) out.lines.push(`Va por la pregunta ${d.step} de 12 · etapa ${Math.ceil(d.step / 4)}${(d.prizes || [])[Math.ceil(d.step / 4) - 1] ? `: ${d.prizes[Math.ceil(d.step / 4) - 1]}` : ''}`);
    const crowd = new Set(Object.values((d.crowd || {}).ans || {}).flatMap((by) => Object.keys(by))).size;
    if (crowd) out.lines.push(`${crowd} ${crowd === 1 ? 'persona juega' : 'personas juegan'} la Trivia desde el celular`);
  } else {
    out.title = st === 'juego' ? 'El próximo juego' : st === 'votojuego' ? 'Votación del próximo juego' : st === 'sorteo' ? 'Sorteo de concursantes' : s.name;
    out.big = 'Escanea el código QR'; out.small = 'con tu celular y participa';
  }
  return out;
};
app.get('/api/carton', (_req, res) => { res.set('Cache-Control', 'no-store'); res.json(cartonInfo()); });
app.post('/api/carton', requireAdmin, (req, res) => {
  db.carton.on = (req.body || {}).on !== false;
  save(); aviso();
  res.json(cartonInfo());
});
app.post('/api/gcper', requireAdmin, (req, res) => {
  const b = req.body || {};
  const text = b.text != null ? perClean(b.text) : perMain().text;
  if (b.on !== false && !text) return fail(res, 400, 'Escribe el texto del GC PER');
  db.gcper = { on: b.on !== false, text };
  if (db.gcper.on) db.salaAt = Date.now();
  save(); aviso();
  res.json(perMain());
});
app.post('/api/stage', requireAdmin, (req, res) => {
  const show = String((req.body || {}).show);
  if (!STAGES.includes(show)) return fail(res, 400, 'Opción no válida');
  // abrir: el panel de un juego pone su pantalla al abrirse; eso no cierra un bingo a medias (solo un paso hecho a propósito)
  if (setStage(show, { abrir: !!(req.body || {}).abrir }) === false) return fail(res, 409, 'El Rosko está en juego: la pantalla sigue en El Rosko hasta que termine la partida');
  db.salaAt = Date.now(); aviso(); // un botón del GC de la sala de juegos: el GC Light vuelve a la sala (ver salaManda)
  if (perOff()) aviso(); // tocar un botón del GC saca el GC PER, aunque el escenario sea el mismo
  if (show === 'karaoke') karaoke.refresh(); // primera lectura inmediata, sin esperar al siguiente ciclo
  res.json({ show });
});

// La hora para el karaoke del jueves y las salas automáticas. En las pruebas automáticas, KRB_FECHA (fecha ISO) fija
// desde qué momento corre el reloj, para simular cualquier día; sin KRB_FECHA (en Render) es la hora real.
const RELOJ_DESDE = Date.now();
const RELOJ_BASE = process.env.KRB_FECHA ? Date.parse(process.env.KRB_FECHA) : NaN;
const ahora = () => new Date(Number.isNaN(RELOJ_BASE) ? Date.now() : RELOJ_BASE + (Date.now() - RELOJ_DESDE));

// Pedido de Cote: todos los jueves a las 21:45 (hora de Chile), si la sala abierta es la de Kennedy, el escenario
// pasa solo a Karaoke, para que el público siga pidiendo canciones desde su celular. Una vez por jueves; después
// se puede cambiar a mano. Si el servicio estaba reiniciándose justo a esa hora, se hace apenas vuelve (hasta las 22:00).
const AUTO_KARAOKE = { venue: 'kennedy', dow: 'Thu', from: 21 * 60 + 45, until: 22 * 60 };
setInterval(() => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(ahora()).map((x) => [x.type, x.value]));
  const min = +p.hour * 60 + +p.minute;
  const day = `${p.year}-${p.month}-${p.day}`;
  if (EVENTO || p.weekday !== AUTO_KARAOKE.dow || min < AUTO_KARAOKE.from || min >= AUTO_KARAOKE.until || db.autoKaraoke === day) return;
  const s = Object.values(db.sessions)[0];
  if (!s || s.theme !== AUTO_KARAOKE.venue) return;
  if (roscoLock('karaoke')) return; // con El Rosko en juego se espera a que termine (hasta las 22:00)
  if (familyOf(db.stage) === 'bingo' && bingoBusy(s)) return; // igual con un bingo en pantalla, empezado y sin ganador confirmado (Cote, 26 dic): se espera al ganador (hasta las 22:00); si el bingo quedó a medias detrás de otra pantalla, no se espera (consejo)
  db.autoKaraoke = day;
  if (db.stage !== 'karaoke') { setStage('karaoke'); karaoke.refresh(); console.log('Escenario a Karaoke automático (jueves 21:45, Mercado Kennedy)'); }
  save();
}, 20e3);

// Salas de juegos automáticas (pedido de Cote, 20 nov): a la hora de cada local la sala de juegos queda creada sola
// (hora de Chile): jueves desde las 18:30 Kennedy, viernes desde las 18:00 Tobalaba y domingo desde las 13:00 Frida.
// Una vez por día: si después se cierra a mano, no se vuelve a crear. Si ya hay una sala abierta de ese local, se deja;
// si la abierta es de otro local, se cierra y se crea la que toca. Usa los cartones del último bingo de ese local (si no
// hay, crea 320) y dura hasta las 4 de la mañana siguiente (para que no se cierre en medio de los juegos).
const AUTO_SALAS_FROM = '2026-11-21'; // la creación automática empieza el sábado 21 de noviembre (pedido de Cote)
const AUTO_SALAS = [
  { dow: 'Thu', from: 18 * 60 + 30, venue: 'kennedy', name: salaNombre('kennedy') }, // el local se llama Mercado Kennedy (pedido de Cote, 21 nov)
  { dow: 'Fri', from: 18 * 60, until: 22 * 60 + 45, venue: 'tobalaba', name: salaNombre('tobalaba') },
  { dow: 'Sun', from: 13 * 60, until: 17 * 60, venue: 'frida', name: salaNombre('frida') },
];
// Fin de los juegos (pedido de Cote, 20 nov): Tobalaba a las 22:45 y Frida (domingo) a las 17:00 la sala del local se
// cierra sola, aunque se haya creado a mano. Kennedy (21:30) no se cierra: los jueves a las 21:45 pasa sola a Karaoke
// para que el público siga pidiendo canciones. Si a esa hora hay un rosko en juego, se espera a que termine.
function autoSala() {
  if (EVENTO) return; // la copia de eventos no abre ni cierra salas de los locales
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(ahora()).map((x) => [x.type, x.value]));
  const min = +p.hour * 60 + +p.minute;
  const a = AUTO_SALAS.find((x) => x.dow === p.weekday && min >= x.from);
  if (!a) return;
  if (a.until && min >= a.until) {
    const endKey = `${p.year}-${p.month}-${p.day} ${a.venue}`;
    const open = Object.values(db.sessions)[0];
    if (db.autoEnd === endKey || !open || (open.theme || 'frida') !== a.venue || roscoLock('none')) return;
    db.autoEnd = endKey;
    closeSession(open);
    console.log(`Fin de los juegos: se cerró ${open.name}`);
    return;
  }
  const key = `${p.year}-${p.month}-${p.day} ${a.venue}`;
  if (`${p.year}-${p.month}-${p.day}` < AUTO_SALAS_FROM) return; // pedido de Cote: hoy (20 nov) la sala se inicia a mano
  if (db.autoSala === key) return;
  db.autoSala = key;
  const open = Object.values(db.sessions)[0];
  if (open && (open.theme || 'frida') === a.venue) { save(); return; } // ya estaba creada (a mano): se deja
  if (open) closeSession(open);
  let proj = Object.values(db.projects).filter((x) => x.theme === a.venue && x.format === 'numbers').sort((x, y) => y.created - x.created)[0];
  if (!proj) {
    proj = { id: id(), created: Date.now(), format: 'numbers', values: 75, items: null, name: a.name, theme: a.venue, headers: 'BINGO', freeCenter: false, startNumber: 1, sessionId: null };
    proj.cards = makeCards(320, 75, false);
    db.projects[proj.id] = proj;
  }
  const s = startSession(proj, { name: a.name, theme: a.venue, cardsPerPlayer: 1, isPublic: true, showName: true, patterns: ['linea'] });
  s.expires = Date.now() + ((24 * 60 - min) + 4 * 60) * 60e3; // hasta las 4 de la mañana
  save();
  console.log(`Sala de juegos automática: ${a.name}`);
}
setInterval(autoSala, 30e3);
setTimeout(autoSala, 5e3);

app.get('/api/qr', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=86400'); // el mismo texto da siempre el mismo QR: las pantallas no lo vuelven a pedir
    res.type('image/svg+xml').send(await QRCode.toString(String(req.query.text || '').slice(0, 500), { type: 'svg', margin: 1 }));
  } catch { fail(res, 400, 'Texto no válido'); }
});

const httpServer = app.listen(PORT, () => console.log(`Bingo listo en http://localhost:${PORT} · datos en ${DATA_FILE}${hasDisk ? ' (disco permanente)' : ' (se pierden al reiniciar)'}`));
// Conexiones que se reutilizan (keep-alive): el servidor las mantiene abiertas más tiempo que el intermediario de Render
// y que los celulares que consultan cada 4–6 s. Con el valor por defecto (5 s) a veces el servidor cerraba una conexión
// justo cuando llegaba una consulta, y esa consulta fallaba (se vio en la prueba de carga de 1 hora).
httpServer.keepAliveTimeout = 75000;
httpServer.headersTimeout = 76000;
