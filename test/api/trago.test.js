// Un tequilazo para el público (Cote, 1 ene: «siempre que hayan juegos con votación del público y que requieran varias
// votaciones, entre todas las personas que participen de todas las votaciones, al final hacemos un sorteo entre todo el
// público y le regalamos un trago. un tequilazo, no sé.»). Por ahora solo en la sala mexicana, en los juegos de vote.js (el
// Festival del Despecho y El objeto más extraño). Los participantes del concurso no entran; si nadie votó en todas, entre
// quienes votaron en más; si nadie votó, no hay sorteo.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });
const host = (action, b = {}) => srv.admin.post('/api/vote/host', { action, ...b });
const call = (action, b = {}) => srv.admin.call('POST', '/api/vote/host', { action, ...b });
const sala = async (tematica) => {
  const cur = await srv.ok('GET', '/api/current').catch(() => null);
  for (const s of (cur && cur.sessions) || []) await srv.admin.post(`/api/sessions/${s.id}/host/close`).catch(() => {});
  const project = await srv.admin.post('/api/projects', { name: 'Prueba', theme: 'frida', count: 30 });
  const { id } = await srv.admin.post(`/api/projects/${project.id}/session`, { theme: 'frida', ...(tematica ? { tematica } : {}) });
  return id;
};

// El objeto más extraño: 2 participantes (inscritos desde su celular), 3 votaciones (2 notas y la gran final)
const concurso = async (sid, votos) => {
  const P = {};
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) P[n] = await srv.join(sid, n, 'MX');
  await host('reset'); await host('mode', { mode: 'objeto' });
  await host('signup', { on: true });
  await srv.ok('POST', '/api/vote/join', { sid, token: P.ANA.token, thing: 'Un zapato' });
  await srv.ok('POST', '/api/vote/join', { sid, token: P.BETO.token, thing: 'Una tetera' });
  let st = await host('signup', { on: false });
  const [a, b] = st.players;
  const cast = (n, value, id) => srv.ok('POST', '/api/vote/cast', { sid, token: P[n].token, value, id });
  for (const [i, p] of [a, b].entries()) {
    await host('present', { id: p.id }); await host('open', { id: p.id });
    for (const n of votos[i]) await cast(n, n === 'ANA' ? 10 : 7, p.id);
    st = await host('close');
  }
  await host('results'); st = await host('final');
  for (const n of votos[2]) await cast(n, a.id);
  await host('closefinal'); st = await host('winner');
  assert.equal(st.phase, 'winner');
  return { P, st };
};

test('sala mexicana: el tequilazo se sortea entre quienes votaron en todas (sin los participantes) y el ganador se entera', async () => {
  const sid = await sala('mexicana');
  // CATA votó en las 3; DANI en 2; ELI en 1; ANA (participante) votó en las 3, pero no entra
  const { P, st } = await concurso(sid, [['CATA', 'DANI', 'ELI', 'ANA'], ['CATA', 'DANI', 'ANA'], ['CATA', 'ANA']]);
  assert.deepEqual(st.tragoPuede, { entre: 1, n: 3, of: 3, todas: true }, 'solo CATA votó en las 3 votaciones');
  assert.equal(st.trago, null);
  const r = await host('trago');
  assert.equal(r.trago.winner, 'CATA MX'); assert.equal(r.trago.todas, true); assert.equal(r.trago.of, 3);
  assert.ok(r.trago.ms >= 3000, 'la tómbola gira unos segundos');
  assert.equal(r.tragoPuede, null, 'ya no se ofrece de nuevo');
  assert.equal((await call('trago')).status, 400, 'una sola vez');
  const me = await srv.ok('GET', `/api/vote?sid=${sid}&token=${P.CATA.token}`); assert.equal(me.tragoMe, true, 'su celular sabe que ganó');
  const otro = await srv.ok('GET', `/api/vote?sid=${sid}&token=${P.DANI.token}`); assert.equal(otro.tragoMe, false);
  const pant = await srv.ok('GET', '/api/vote'); assert.equal(pant.trago.winner, 'CATA MX', 'las pantallas lo leen'); assert.ok(!('token' in pant.trago), 'sin el código de nadie');
  // empieza otro concurso: sin tequilazo
  await host('reset'); assert.equal((await srv.ok('GET', '/api/vote')).trago, null);
});

test('si nadie votó en todas, entre quienes votaron en más; si nadie votó, no hay sorteo', async () => {
  const sid = await sala('mexicana');
  let { st } = await concurso(sid, [['CATA', 'DANI'], ['DANI', 'ELI'], ['CATA']]);
  assert.deepEqual(st.tragoPuede, { entre: 2, n: 2, of: 3, todas: false }, 'CATA y DANI votaron en 2 de 3');
  const r = await host('trago');
  assert.ok(['CATA MX', 'DANI MX'].includes(r.trago.winner)); assert.equal(r.trago.todas, false); assert.equal(r.trago.n, 2);
  ({ st } = await concurso(sid, [[], [], []]));
  assert.equal(st.tragoPuede, null, 'nadie votó: no aparece el botón');
  assert.equal((await call('trago')).status, 400);
});

test('fuera de la sala mexicana no hay tequilazo (por ahora)', async () => {
  const sid = await sala('');
  const { st } = await concurso(sid, [['CATA'], ['CATA'], ['CATA']]);
  assert.equal(st.tragoPuede, null);
  assert.equal((await call('trago')).status, 400);
});

test('el paso del animador, la tómbola con su sonido y el ganador en el panel, /cc, las pantallas y el celular', async () => {
  const ui = lee('public/vote-ui.js'); const cc = lee('public/cc.html'); const pv = lee('public/pv.html');
  assert.match(ui, /<button class="primary big paso" data-act="trago">🍹 Sortear un tequilazo entre los que votaron en todas<\/button>/, 'botón verde (paso) en el panel y en /animador');
  assert.match(cc, /btn\('🍹 Sortear un tequilazo entre los que votaron en todas', 'vote', d\('x', 'trago'\), 'big primary paso'\)/, '/cc');
  assert.match(ui, /window\.annHtml\('🍹 Un tequilazo para el público', \[tg\.winner\]/, '«📣 Para anunciar» con el nombre');
  assert.match(cc, /ann\('🍹 Un tequilazo para el público', \[tg\.winner\]/);
  assert.match(ui, /tragoShow\(st\);/, 'tablero y GC');
  assert.match(ui, /window\.drawRollShow\(\{ at: tg\.at, ms: tg\.ms, pool: tg\.pool, picks: \[tg\.winner\] \}/, 'la tómbola de siempre (que suena con sfx.tombola(true))');
  assert.match(ui, /if \(snd\) \{ sfx\.unlock\(\); sfx\.tombola\(true\); \}/);
  assert.match(ui, /st\.tragoMe \? `<div class="pvote-in vtg-me">🍹 ¡Ganaste un tequilazo!/, 'el celular del ganador');
  assert.match(pv, /se\('🍹 Un tequilazo para el público'\)/, 'la pantalla liviana');
  // en el GC, abajo en la franja (Cote, 1 ene: «ya no más sobre las cabezas»)
  assert.match(ui, /if \(gc && vr && vr !== had\) \{ vr\.classList\.add\('vr-trago'\); franja\(vr\.querySelector\('\.vr-card'\)\); \}/);
  assert.match(ui, /if \(gc\) franja\(el\.querySelector\('\.vtg-card'\)\);/);
  const css = lee('public/styles.css');
  assert.match(css, /body\.obs\.vtg-on #vg \.vg-bar \{ visibility: hidden; \}/, 'la franja del GC se reemplaza mientras dura');
  assert.match(css, /body\.obs #vroll\.vr-trago \.vr-card, #vtrago\.vtg-gc \.vtg-card \{ position: fixed; left: 2\.8vw; right: 2\.8vw; bottom: 6vh;/, 'abajo');
  await wait(0);
});
