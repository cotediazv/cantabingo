// Mínimo 2 participantes en los juegos de varias personas (Cote, 2 ene): «no tiene sentido hacer una competencia con una sola
// persona cuando es una competencia de varias personas»; «O sea, si es multijugador, no puede ser monojugador»; «No es que no
// se pueda jugar, sino que no se puede avanzar nomás». Con 1 inscrito, El Festival, el Festival del Despecho, El objeto más
// extraño y La Hora de la Verdad no parten (409) y el juego no se borra: el animador reabre las inscripciones y, apenas hay 2,
// se sigue. Si durante el juego queda 1, tampoco se declara ganador solo.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ROOT } = require('../helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let srv = null;
before(async () => { srv = await startServer({ env: { VOTE_OPEN_MS: '1500' } }); });
after(async () => { await srv.stop(); });

const host = (action, b = {}) => srv.admin.post('/api/vote/host', { action, ...b });
const call = (action, b = {}) => srv.admin.call('POST', '/api/vote/host', { action, ...b });
const sala = async (tematica) => {
  const cur = await srv.ok('GET', '/api/current').catch(() => null);
  for (const s of (cur && cur.sessions) || []) await srv.admin.post(`/api/sessions/${s.id}/host/close`).catch(() => {});
  const project = await srv.admin.post('/api/projects', { name: 'Prueba', theme: 'frida', count: 30 });
  const { id } = await srv.admin.post(`/api/projects/${project.id}/session`, { theme: 'frida', ...(tematica ? { tematica } : {}) });
  const P = {};
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) P[n] = await srv.join(id, n, 'PRUEBA');
  return { sid: id, P };
};
const inscribe = (sid, p, karaoke) => srv.ok('POST', '/api/vote/join', karaoke ? { sid, token: p.token, song: 'Te quiero tanto', artist: 'Ana Gabriel' } : { sid, token: p.token, thing: 'Un zapato' });
const no409 = async (action, b) => { const r = await call(action, b); assert.equal(r.status, 409, `${action}: con 1 no avanza`); assert.match(r.body.error, /Se necesitan al menos 2 participantes: falta al menos 1 persona más \(hay 1\)/); };

for (const [juego, tematica, karaoke] of [['El Festival', '', true], ['El objeto más extraño', '', false], ['Festival del Despecho', 'mexicana', true]]) {
  test(`${juego}: con 1 inscrito no parte (409), no se borra; reabriendo las inscripciones y con 2, se sigue`, async () => {
    const { sid, P } = await sala(tematica);
    await host('reset'); await host('mode', { mode: karaoke ? 'karaoke' : 'objeto' });
    let st = await host('signup', { on: true });
    if (tematica) assert.equal(st.variante, 'despecho');
    await inscribe(sid, P.ANA, karaoke);
    st = await host('signup', { on: false });
    const id = st.players[0].id;
    await no409('present', { id }); await no409('open', { id }); await no409('results');
    st = await srv.admin.get('/api/vote/host');
    assert.deepEqual([st.phase, st.players.length, st.open, st.onstage], ['voting', 1, null, null]);
    await host('signup', { on: true }); // «📲 Reabrir inscripciones»
    await inscribe(sid, P.BETO, karaoke);
    st = await host('signup', { on: false });
    assert.equal(st.players.length, 2);
    if (!karaoke) await host('present', { id });
    st = await host('open', { id });
    assert.equal(st.open.id, id, 'con 2 ya parte');
    await host('reset');
  });
}

test('Si durante el juego queda 1 (el otro salió antes de su turno): no gana solo; no sube a nadie; con otro inscrito, sigue', async () => {
  const { sid, P } = await sala('');
  await host('reset'); await host('mode', { mode: 'objeto' });
  await host('signup', { on: true });
  await inscribe(sid, P.ANA, false); await inscribe(sid, P.BETO, false);
  let st = await host('signup', { on: false });
  const [a, b] = st.players;
  await host('present', { id: a.id }); await host('open', { id: a.id });
  await srv.ok('POST', '/api/vote/cast', { sid, token: P.CATA.token, value: 8, id: a.id });
  await host('close');
  await host('remove', { id: b.id }); // BETO se va
  await no409('results');
  await no409('present');
  await sleep(8000 + 700); // salen las 5 notas: el repaso no sube a nadie
  st = await srv.admin.get('/api/vote/host');
  assert.deepEqual([st.phase, st.onstage, st.winner], ['voting', null, null], 'sin ganador solo');
  await host('signup', { on: true });
  await inscribe(sid, P.DANI, false);
  st = await host('signup', { on: false });
  const d = st.players.find((p) => !p.done);
  st = await host('present', { id: d.id });
  assert.equal(st.onstage.id, d.id, 'con 2, sigue');
  await host('reset');
});

test('La Hora de la Verdad: con 1 inscrita no parte (409), cupos desde 2', async () => {
  const { sid, P } = await sala('mexicana');
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'verdad' });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: true });
  await srv.ok('POST', '/api/verdad/join', { sid, token: P.ANA.token });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: false });
  const r = await srv.admin.call('POST', '/api/verdad/host', { action: 'present' });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /Se necesitan al menos 2 participantes/);
  assert.equal((await srv.admin.call('POST', '/api/verdad/host', { action: 'max', max: 1 })).status, 400);
  const st = await srv.admin.get('/api/verdad/host');
  assert.deepEqual([st.phase, st.players.length], ['insc', 1]);
});

test('Festival del Despecho y La Hora de la Verdad: con 1 inscrito, entra otra persona con el QR del animador y ya se puede avanzar', async () => {
  // Cote, 2 ene: «Para eso tenemos las instancias de volver a abrir las inscripciones, o inscribir con el QR directo del animador para que entre»
  const { sid, P } = await sala('mexicana');
  await host('reset'); await host('mode', { mode: 'karaoke' });
  await host('signup', { on: true });
  await inscribe(sid, P.ANA, true);
  let st = await host('signup', { on: false });
  await no409('open', { id: st.players[0].id });
  let k = await srv.admin.get('/api/llave?juego=despecho');
  await srv.ok('POST', '/api/llave', { sid, token: P.BETO.token, llave: k.code });
  st = await srv.admin.get('/api/vote/host');
  assert.equal(st.players.length, 2);
  st = await host('open', { id: st.players[0].id });
  assert.ok(st.open, 'con 2, el Despecho avanza');
  await host('reset');
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'verdad' });
  await srv.admin.post('/api/verdad/host', { action: 'reset' });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: true });
  await srv.ok('POST', '/api/verdad/join', { sid, token: P.CATA.token });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: false });
  assert.equal((await srv.admin.call('POST', '/api/verdad/host', { action: 'present' })).status, 409);
  k = await srv.admin.get('/api/llave?juego=verdad');
  await srv.ok('POST', '/api/llave', { sid, token: P.DANI.token, llave: k.code });
  const v = await srv.admin.post('/api/verdad/host', { action: 'present' });
  assert.deepEqual([v.phase, v.cur.of], ['juego', 2], 'con 2, La Hora de la Verdad parte');
});

test('Paneles (plataforma, /animador y /cc): con 1, los tres botones con «Comenzar» gris y «Falta al menos 1 persona más»; si no, el verde «📲 Reabrir inscripciones» y el QR; sin «Participó solo 1»', () => {
  const ui = read('public/vote-ui.js'); const cc = read('public/cc.html'); const vd = read('public/verdad-ui.js'); const app = read('public/app.js');
  for (const [f, t] of [['vote-ui.js', ui], ['cc.html', cc], ['verdad-ui.js', vd]]) {
    assert.match(t, /Se necesitan al menos 2 participantes/, f);
    assert.match(t, /Falta al menos 1 persona más para (empezar|' \+ \(voted|\$\{voted)/, f);
    assert.match(t, /Comenzar el juego con los que hay: se necesitan al menos 2 participantes\./, `${f}: el verde de los tres botones, gris con el motivo`);
    assert.match(t, /sinSorteo: true/, `${f}: sin los tres botones, solo el QR (el verde reabre: sin botones repetidos)`);
    assert.doesNotMatch(t, /Participó solo 1/, f);
    assert.doesNotMatch(t, /la votación tiene un solo nombre/, f);
  }
  // el verde de los tres botones queda deshabilitado con el motivo
  assert.match(app, /const verde = \(o\) => `<button type="button" class="primary big paso tres-go" \$\{o\.comenzarNo \? 'disabled' : o\.attrComenzar \|\| ''\}>/);
  assert.match(ui, /step = `<button class="primary big paso" data-act="signup" data-on="1">📲 Reabrir inscripciones<\/button>\$\{window\.tresBotones \? window\.tresBotones\.barra\(\{ fam: fam1,/);
  assert.match(vd, /html = `<button class="primary big paso" data-act="signup" data-on="1">📲 Reabrir inscripciones<\/button>\$\{window\.tresBotones \? window\.tresBotones\.barra\(\{ fam: 'verdad',/);
  assert.match(cc, /else if \(st\.players\.length < 2\) o \+= btn\('📲 Reabrir inscripciones', 'vote', d\('x', 'signup'\) \+ d\('on', '1'\), 'big primary paso'\) \+ tresBarra\(/);
  assert.match(cc, /else if \(st\.players\.length < 2\) o \+= btn\('📲 Reabrir inscripciones', 'vd', d\('x', 'signup'\) \+ d\('on', '1'\), 'big primary paso'\) \+ tresBarra\(\{ fam: 'verdad'/);
});

// El Rosko y La Corona de Frida (Cote, 2 ene, a «El Rosko y La Corona todavía parten con una persona. ¿Les ponemos el mismo
// mínimo de dos?»: «Sí, a los dos»)
for (const [juego, tematica] of [['El Rosko', ''], ['La Corona de Frida', 'mexicana']]) {
  test(`${juego}: con 1 inscrito no se carga (409) y no se borra; reabriendo las inscripciones y con 2, se carga`, async () => {
    const { sid, P } = await sala(tematica);
    const conns = []; for (const p of Object.values(P)) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); } // conectados (entran al sorteo)
    for (const w of (await srv.ok('GET', '/api/wheel-current')).wheels || []) await srv.admin.del(`/api/wheels/${w.id}`);
    await srv.admin.post('/api/raffle/open', { game: 'rosco' });
    await srv.admin.post('/api/raffle/reset');
    await srv.admin.post('/api/raffle/signup', { on: true });
    await srv.ok('POST', '/api/raffle/join', { sid, token: P.ANA.token });
    await srv.admin.post('/api/raffle/signup', { on: false });
    await srv.admin.post('/api/raffle/draw');
    let r = await srv.ok('GET', '/api/raffle');
    assert.deepEqual(r.picked, ['ANA PRUEBA']);
    const frida = tematica ? { frida: true } : {};
    const c1 = await srv.admin.call('POST', '/api/wheels', { name: 'El Rosko', players: r.picked, ...frida }); // «Cargar» con 1
    assert.equal(c1.status, 409, 'con 1 no se carga');
    assert.match(c1.body.error, /Se necesitan al menos 2 participantes: falta al menos 1 persona más \(hay 1\)/);
    assert.equal((await srv.admin.call('POST', '/api/wheels', { players: [], ...frida })).status, 409, 'ni sin nadie (antes entraba «Concursante»)');
    assert.equal(((await srv.ok('GET', '/api/wheel-current')).wheels || []).length, 0);
    r = await srv.ok('GET', '/api/raffle');
    assert.deepEqual(r.picked, ['ANA PRUEBA'], 'no se borra: queda elegida, solo no avanza');
    await srv.admin.post('/api/raffle/signup', { on: true }); // «📲 Reabrir inscripciones»
    await srv.ok('POST', '/api/raffle/join', { sid, token: P.BETO.token });
    await srv.admin.post('/api/raffle/signup', { on: false });
    await srv.admin.post('/api/raffle/draw');
    r = await srv.ok('GET', '/api/raffle');
    await sleep((r.drawRoll ? r.drawRoll.ms : 0) + 100);
    r = await srv.ok('GET', '/api/raffle');
    assert.equal(r.picked.length, 2);
    const w = await srv.admin.post('/api/wheels', { name: 'El Rosko', players: r.picked, ...frida });
    const st = await srv.admin.post(`/api/wheels/${w.id}/act`, { action: 'start' });
    assert.ok(st.runningSince, 'con 2 se carga y parte');
    await srv.admin.post('/api/juego/salir', {});
    for (const x of (await srv.ok('GET', '/api/wheel-current')).wheels || []) await srv.admin.del(`/api/wheels/${x.id}`);
    for (const c of conns) await c.close();
  });
}

test('El Rosko y La Corona, paneles (plataforma, /animador y /cc): con 1, «Comenzar» gris y «Falta al menos 1 persona más»; sin los tres botones, el verde reabre y queda el QR; nunca «Cargar… con 1»', () => {
  const ui = read('public/raffle-ui.js'); const cc = read('public/cc.html');
  for (const [f, t] of [['raffle-ui.js', ui], ['cc.html', cc]]) {
    assert.match(t, /Comenzar el juego con los que hay: se necesitan al menos 2 participantes\./, f);
    assert.match(t, /Falta al menos 1 persona más para empezar \(hay 1\)/, f);
    assert.match(t, /fam: 'rosco', hay: 1, total: (G\.n|3), sinSorteo: true/, `${f}: sin los tres botones, solo el QR (el verde reabre)`);
  }
  assert.match(ui, /\$\('#rf-create'\)\.hidden = full \|\| picked\.length < 2 \|\| des \|\| tbOn;/, '«Cargar El Rosko con 1» ya no aparece');
  assert.match(ui, /canMore && !des && bt && picked\.length >= 2 && picked\.every/);
  assert.match(cc, /var cargaBt = !full && bt && allOk && ip\.reopen && picked\.length >= 2;/);
  assert.match(cc, /if \(picked\.length >= 2 && !full && !bt && !r\.roscoEnJuego && !toR\) o \+= btn\(/);
  assert.match(read('public/app.js'), /'Si se inscriben menos, jugamos con los que hay \(mínimo 2\)\.'/);
  assert.match(read('wheel.js'), /if \(players\.length < MIN_JUGADORES\) return fail\(res, 409, minDos\(players\.length\)\);/);
});
