// El Gran Premio, equipos asignados por la Sala (Cote, 13 dic: en Frida el GC mostró 8 minutos «0 apoyando» mientras el
// público elegía equipo): en cuanto hay pilotos, cada persona conectada queda en el equipo vivo con menos gente (empate:
// el de menor número); quien llega tarde también; la gente de un equipo eliminado se reparte al abrir la carrera
// siguiente. Y el desempate del público: corren solo los conectados y larga solo con el botón.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
const teams = async () => (await srv.admin.get('/api/carrera/host')).teams;
const count = (tm, h) => Object.values(tm).filter((x) => x === h).length;
const NAMES = ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS', 'MARA', 'NICO', 'OLGA', 'PEPE', 'QUIQUE', 'ROSA', 'SARA', 'TITO'];

// Abre la sala con N personas conectadas (la sala abierta en el celular) y sortea y confirma a los 5 pilotos
const setup = async (n) => {
  const { sid } = await srv.openRoom({ theme: 'frida', count: 30 }); OPEN.sid = sid;
  const people = [];
  for (const nm of NAMES.slice(0, n)) people.push(await srv.join(sid, nm, 'PRUEBA'));
  const conns = {};
  for (const p of people) { conns[p.token] = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await conns[p.token].next(); }
  await host('new'); await host('cfg', { cfg: { metaToques: 400, desempateToques: 10, tabla: '0 / 0 / 400,250,100' } }); // la tabla de antes (solo la final): así empatan varios
  let st = await host('riders');
  for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const R = st.horses.map((h) => h.token);
  return { sid, people, conns, R, fans: people.filter((p) => !R.includes(p.token)), st };
};
// Al terminar cada prueba se cierra la sala (solo puede haber una abierta)
const closeAll = async (conns) => { for (const c of Object.values(conns)) await c.close(); if (OPEN.sid) await srv.admin.post(`/api/sessions/${OPEN.sid}/host/close`); OPEN.sid = ''; };
const OPEN = { sid: '' };
// Una carrera con el orden de llegada pedido (de primero a último), terminada por el animador
const race = async (sid, R, order) => {
  await host('open');
  let st = await host('go');
  await wait(Math.max(0, st.run.start - st.now) + 1200);
  for (const [i, h] of order.entries()) await srv.ok('POST', '/api/carrera/tap', { sid, token: R[h], n: (order.length - i) * 3 });
  st = await host('stop');
  return st;
};

test('El Gran Premio: la Sala reparte al público conectado, parejo; quien llega tarde también queda en un equipo', async () => {
  const { sid, conns, R, fans, st } = await setup(13); // 5 pilotos y 8 del público
  let tm = await teams();
  assert.deepEqual([0, 1, 2, 3, 4].map((h) => count(tm, h)), [2, 2, 2, 1, 1], 'parejos; empate: el de menor número');
  assert.deepEqual(st.horses.map((h) => h.nb), [2, 2, 2, 1, 1], 'las tarjetas «Lo apoyan N» no quedan en 0');
  assert.ok(fans.every((p) => tm[p.token] != null) && R.every((t) => tm[t] == null));
  // Ya no se elige ni se cambia de equipo
  assert.equal((await srv.call('POST', '/api/carrera/team', { sid, token: fans[0].token, horse: 4 })).status, 409);
  // El celular dice su equipo
  const ph = await srv.ok('GET', `/api/carrera?token=${fans[0].token}`);
  assert.equal(ph.me.team, tm[fans[0].token]);
  // Quien entra a la sala sin abrir el juego todavía no cuenta; al abrirlo en su celular queda en el más chico (N°4)
  const late = await srv.join(sid, 'PEDRO', 'PRUEBA');
  assert.equal((await teams())[late.token], undefined);
  assert.equal((await srv.ok('GET', `/api/carrera?token=${late.token}`)).me.team, 3);
  // Y quien se conecta (sala abierta en el celular) queda asignado solo, sin leer el juego: el reparto de cada 3 s
  const late2 = await srv.join(sid, 'QUIQUE', 'PRUEBA');
  const c2 = srv.sse(`/api/sessions/${sid}/events?token=${late2.token}`); await c2.next();
  await wait(3300);
  assert.equal((await teams())[late2.token], 4, 'el que quedaba más chico');
  // En plena carrera: quien llega queda en el equipo más chico al abrir el juego (todos tienen 2: el de menor número)
  await host('open'); let s2 = await host('go');
  await wait(Math.max(0, s2.run.start - s2.now) + 300);
  const late3 = await srv.join(sid, 'RAÚL', 'PRUEBA');
  assert.equal((await srv.ok('GET', `/api/carrera?token=${late3.token}`)).me.team, 0);
  s2 = await srv.admin.get('/api/carrera/host');
  assert.equal(s2.teams[late3.token], 0, 'alienta en esta carrera');
  assert.equal(s2.horses[0].sup, 3);
  await host('stop');
  await c2.close(); await closeAll(conns);
});

test('El Gran Premio: la gente del equipo eliminado se reparte entre los que siguen al abrir la carrera siguiente', async () => {
  const { sid, conns, R } = await setup(15); // 5 pilotos y 10 del público: 2 por equipo
  let tm = await teams();
  assert.deepEqual([0, 1, 2, 3, 4].map((h) => count(tm, h)), [2, 2, 2, 2, 2]);
  const outTeam = Object.keys(tm).filter((t) => tm[t] === 4);
  let st = await race(sid, R, [0, 1, 2, 3, 4]);
  assert.equal(st.last.out, 4);
  tm = await teams();
  assert.ok(outTeam.every((t) => tm[t] == null), 'quedan sin equipo hasta abrir la siguiente');
  st = await host('open');
  tm = await teams();
  assert.ok(outTeam.every((t) => [0, 1, 2, 3].includes(tm[t])), 'ya tienen otro equipo');
  // 2 del equipo eliminado y su piloto (pasa al público): 3 personas para los 4 que siguen, parejo
  assert.equal(tm[R[4]] != null, true, 'el piloto eliminado también queda en un equipo');
  const sz = [0, 1, 2, 3].map((h) => count(tm, h));
  assert.deepEqual(sz, [3, 3, 3, 2]);
  assert.deepEqual(st.horses.filter((h) => !h.out).map((h) => h.nb), sz);
  await host('new');
  await closeAll(conns);
});

// Juega una noche entera (3 carreras); el equipo que gana la final tiene varias personas: empatan en 400
const night = async () => {
  const s = await setup(20); // 20 personas (19 dic: los pilotos eliminados ya no suman como público)
  await race(s.sid, s.R, [0, 1, 2, 3, 4]);
  await race(s.sid, s.R, [0, 1, 2, 3]);
  const st = await race(s.sid, s.R, [0, 1, 2]);
  assert.equal(st.phase, 'done');
  const tied = st.all.filter((x) => x.pts === 400).map((x) => x.token);
  assert.ok(tied.length >= 3, `empatan varios (${tied.length})`);
  return { ...s, tied };
};
const drop = async (conns, toks) => { for (const t of toks) await conns[t].close(); await wait(250); };

test('El Gran Premio Final del público: corren solo los conectados y larga solo con el botón', async () => {
  const { sid, conns, tied } = await night();
  await drop(conns, tied.slice(2)); // de los empatados, solo 2 siguen conectados
  let st = await host('publico');
  assert.equal(st.reveal, 'tb');
  assert.equal(st.tb.n, 2, 'corren los 2 conectados'); assert.equal(st.tb.tied, tied.length);
  assert.equal(st.tb.wait, true, 'primero la explicación');
  assert.equal((await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[2], n: 5 })).ok, false, 'el desconectado no corre');
  // Sin tocar «Largar» no larga (Cote, 14 dic: «Que parta con el botón»)
  await wait(1200);
  st = await srv.admin.get('/api/carrera/host');
  assert.equal(st.tb.wait, true, 'sigue esperando el botón');
  st = await host('tbgo');
  assert.equal(st.tb.wait, false, 'largó con el botón'); assert.ok(st.tb.start > 0);
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'tbgo' })).status, 409, 'ya largó');
  await wait(Math.max(0, st.tb.start - st.now) + 800);
  const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[1], n: 10 });
  assert.equal(r.winner, true);
  st = await srv.admin.get('/api/carrera/host');
  assert.equal(st.best.name, st.all.find((x) => x.token === tied[1]).name);
  assert.match(st.best.why, new RegExp(`Empate en 400 puntos entre ${tied.length} personas: ganó el Gran Premio Final \\(corrieron las 2 conectadas\\)`));
  await closeAll(conns);
});

test('El Gran Premio Final del público: con un solo empatado conectado gana directo; sin ninguno, por sorteo', async () => {
  let n = await night();
  await drop(n.conns, n.tied.slice(1));
  let st = await host('publico');
  assert.equal(st.reveal, 'publico', 'sin carrera de desempate');
  assert.equal(st.tb, null);
  assert.equal(st.best.name, st.all.find((x) => x.token === n.tied[0]).name);
  assert.match(st.best.why, /era la única conectada/);
  assert.equal(st.best.tied, n.tied.length);
  await closeAll(n.conns);

  n = await night();
  await drop(n.conns, n.tied);
  st = await host('publico');
  assert.equal(st.reveal, 'publico');
  assert.ok(n.tied.includes(st.all.find((x) => x.name === st.best.name).token), 'uno de los empatados');
  assert.match(st.best.why, /nadie estaba conectado, ganó por sorteo/);
  await closeAll(n.conns);
});

test('El Gran Premio: un juego guardado con los 30 s para elegir equipo pasa a sin reloj', async () => {
  const old = await startServer({ data: { projects: {}, sessions: {}, carrera: { tb3: true, r13: true, r13b: true, r13c: true, r13d: true, r13e: true, rev: 1, gen: 1, phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, team: {}, results: [], cfg: { apuestaSeg: 30 } } } });
  try { assert.equal((await old.admin.get('/api/carrera/host')).cfg.apuestaSeg, 0); } finally { await old.stop(); }
});
