// Sala mexicana (sábados en Frida Kahlo; Cote, 31 dic): La Corona de Frida (antes «El Rosko de Frida»), el Festival del Despecho y La Hora de la Verdad.
// Son copias aparte: El Rosko, El Festival y los demás juegos quedan igual (sus pruebas no cambian).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const FRIDA = require('../../questions-frida.js');
const DESPECHO = require('../../public/despecho-canciones.js');
const VERDAD = require('../../questions-verdad.js');

let srv;
before(async () => { srv = await startServer({ env: { CORONA_FULL_MS: '0', CORONA_TERCERO_MS: '0', ROSKO_AVISO_MS: '0' } }); }); // los avisos entre turnos y el tercer lugar (2 ene) se prueban en corona-frida.test.js
after(async () => { await srv.stop(); });

const openMx = async (tematica = 'mexicana') => {
  const project = await srv.admin.post('/api/projects', { name: 'Prueba', theme: 'frida', count: 30 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { theme: 'frida', ...(tematica ? { tematica } : {}) });
  return sid;
};
const close = (sid) => srv.admin.post(`/api/sessions/${sid}/host/close`);
const act = (id, action, b = {}) => srv.admin.post(`/api/wheels/${id}/act`, { action, ...b });
// Juega el turno completo: acierta `hits` letras y falla el resto (desplegando el ranking cuando toca)
async function playTurn(id, hits) {
  for (let k = 0; k < 5; k++) {
    if ((await srv.admin.get(`/api/wheels/${id}`)).rankDue) await act(id, 'rank');
    await act(id, 'start');
    await act(id, k < hits ? 'hit' : 'miss');
    if (k >= hits) return; // con el fallo pasa el turno
  }
}

test('Banco de La Corona de Frida: las letras F-R-I-D-A, al menos 4 preguntas por letra y alternativas', () => {
  assert.equal(FRIDA.LETTERS, 'FRIDA');
  for (const L of 'FRIDA') {
    const qs = FRIDA.BANK.filter((b) => b.letter === L);
    assert.ok(qs.length >= 4, `letra ${L}: ${qs.length}`);
    for (const b of qs) {
      assert.ok(b.q && b.a, `${L}: pregunta y respuesta`);
      const a = b.a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      assert.ok(b.contains ? a.includes(L) : a.startsWith(L), `${b.a} ${b.contains ? 'contiene' : 'empieza con'} la ${L}`);
      assert.ok((FRIDA.ALTS[b.a] || []).length >= 2, `${b.a}: dos alternativas`);
    }
  }
});

test('Banco de La Corona de Frida: cultura general de México, al menos 2 por letra, letra correcta y sin repetidas', () => {
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  assert.ok(FRIDA.BANK.filter((b) => b.cat === 'f').length >= 26, 'se quedan todas las de Frida');
  for (const L of 'FRIDA') {
    const mx = FRIDA.BANK.filter((b) => b.letter === L && b.cat === 'mx');
    assert.ok(mx.length >= 2, `letra ${L}: ${mx.length} de México`);
    for (const b of mx) assert.ok(b.contains ? norm(b.a).includes(L) : norm(b.a).startsWith(L), `${b.a} ${b.contains ? 'contiene' : 'empieza con'} la ${L}`);
  }
  const answers = FRIDA.BANK.map((b) => norm(b.a));
  assert.equal(new Set(answers).size, answers.length, 'respuestas repetidas');
  const qs = FRIDA.BANK.map((b) => b.q);
  assert.equal(new Set(qs).size, qs.length, 'preguntas repetidas');
  for (const b of FRIDA.BANK) assert.ok(!b.alts.map(norm).includes(norm(b.a)), `${b.a}: la correcta no va entre las falsas`);
});

test('La Corona de Frida: cada rueda trae preguntas de Frida y de México', async () => {
  const cat = new Map(FRIDA.BANK.map((b) => [b.a, b.cat]));
  for (let k = 0; k < 5; k++) {
    const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'], seconds: 120 });
    const w = await srv.admin.get(`/api/wheels/${id}`);
    for (const fila of w.questions) {
      const cats = new Set(fila.map((x) => cat.get(x.a)));
      assert.ok(cats.has('f') && cats.has('mx'), `rueda con los dos grupos: ${fila.map((x) => x.a).join(', ')}`);
      fila.forEach((x, i) => assert.ok(x.q.includes(` ${'FRIDA'[i]}: `), x.q));
    }
    await srv.admin.del(`/api/wheels/${id}`);
  }
});

test('La Corona de Frida: completar las 5 no gana al tiro, juegan todos y gana quien tiene más correctas', async () => {
  const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'], seconds: 120 });
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.frida, true);
  assert.equal(w.name, 'La Corona de Frida'); // Cote, 1 ene: «Se llama la corona de Frida»
  assert.deepEqual(w.letters, ['F', 'R', 'I', 'D', 'A']);
  assert.ok(w.questions[0].every((q) => /^(Con|Contiene) la [FRIDA]: /.test(q.q)));
  assert.ok((await srv.ok('GET', '/api/wheel-current')).wheels[0].frida);
  await playTurn(id, 5); // Ana completa las 5
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.winner, null); // no gana todavía: le da paso a la siguiente
  assert.equal(w.turn, 1);
  await playTurn(id, 2); // Beto: 2 correctas
  await playTurn(id, 3); // Cata: 3 correctas
  // Beto y Cata siguen con letras pendientes (fallaron): siguen jugando hasta terminar
  for (let i = 0; i < 6; i++) {
    w = await srv.admin.get(`/api/wheels/${id}`);
    if (w.finished) break;
    if (w.rankDue) await act(id, 'rank');
    await act(id, 'start'); await act(id, 'miss');
  }
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.finished, true);
  assert.equal(w.winner.name, 'ANA');
  assert.equal(w.winner.hits, 5);
  assert.equal(w.tie, null);
  assert.equal(w.extra, null);
  await srv.admin.del(`/api/wheels/${id}`);
});

test('La Corona de Frida: empate entre los tres → pregunta extra para cada uno, hasta que quede uno', async () => {
  const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'], seconds: 120 });
  for (let i = 0; i < 3; i++) await playTurn(id, 2); // los tres: 2 correctas y un fallo
  for (let i = 0; i < 12; i++) {
    const w = await srv.admin.get(`/api/wheels/${id}`);
    if (w.finished) break;
    if (w.rankDue) await act(id, 'rank');
    await act(id, 'start'); await act(id, 'miss');
  }
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.finished, true);
  assert.equal(w.winner, null);
  assert.equal(w.tie, null); // sin tómbola
  assert.equal((await srv.admin.call('POST', `/api/wheels/${id}/tiebreak`)).status, 400);
  assert.deepEqual(w.extra.names, ['ANA', 'BETO', 'CATA']);
  assert.equal(w.extra.name, 'ANA');
  assert.ok(w.extraAns); // la respuesta solo para el panel
  const q1 = w.extra.q;
  // Ronda 1: Ana y Beto aciertan, Cata falla → siguen empatados Ana y Beto
  w = await act(id, 'xhit'); assert.equal(w.extra.name, 'BETO'); assert.notEqual(w.extra.q, q1); // otra pregunta para cada uno
  w = await act(id, 'xhit'); assert.equal(w.extra.name, 'CATA');
  w = await act(id, 'xmiss');
  assert.equal(w.winner, null);
  assert.deepEqual(w.extra.names, ['ANA', 'BETO']);
  assert.equal(w.extra.n, 2);
  // Ronda 2: los dos fallan → siguen los dos (otra pregunta extra)
  await act(id, 'xmiss'); w = await act(id, 'xmiss');
  assert.deepEqual(w.extra.names, ['ANA', 'BETO']);
  assert.equal(w.extra.n, 3);
  // Ronda 3: acierta Beto → gana Beto
  await act(id, 'xmiss'); w = await act(id, 'xhit');
  assert.equal(w.winner.name, 'BETO');
  assert.equal(w.winner.byExtra, true);
  assert.equal(w.extra, null);
  assert.equal((await srv.admin.call('POST', `/api/wheels/${id}/act`, { action: 'xhit' })).status, 400);
  await srv.admin.del(`/api/wheels/${id}`);
});

test('El Rosko normal sigue igual: completar las letras gana al tiro y sin preguntas extra', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  for (let k = 0; k < 5; k++) { await act(id, 'start'); await act(id, 'hit'); }
  const w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.winner.name, 'ANA');
  assert.equal(w.frida, undefined);
  assert.equal(w.extra, undefined);
  assert.equal((await srv.admin.call('POST', `/api/wheels/${id}/act`, { action: 'xhit' })).status, 400);
  await srv.admin.del(`/api/wheels/${id}`);
});

test('Sala mexicana: los tres juegos aparecen solo con la temática mexicana', async () => {
  let sid = await openMx('');
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  let g = await srv.ok('GET', '/api/gamedraw');
  assert.equal(g.mx, undefined);
  for (const k of ['roskofrida', 'despecho', 'verdad']) assert.equal((await srv.admin.call('POST', '/api/gamedraw/free', { game: k })).status, 400);
  await close(sid);
  sid = await openMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  g = await srv.ok('GET', '/api/gamedraw');
  assert.equal(g.mexicana, true);
  assert.deepEqual(g.mx, ['roskofrida', 'despecho', 'verdad']);
  assert.ok(g.games.includes('verdad')); // también en el sorteo y la votación (Cote, 31 dic: «Sí, suma los tres»)
  // La Corona de Frida: el sorteo de concursantes con su nombre
  await srv.admin.post('/api/gamedraw/free', { game: 'roskofrida' });
  assert.equal((await srv.ok('GET', '/api/raffle')).frida, true);
  // El Rosko de siempre no está en la sala mexicana (Cote, 31 dic): no se puede elegir
  assert.equal((await srv.admin.call('POST', '/api/gamedraw/free', { game: 'rosco' })).status, 400);
  await close(sid);
  // en la sala normal, El Rosko de siempre con su sorteo de siempre
  sid = await openMx('');
  await srv.admin.post('/api/gamedraw/free', { game: 'rosco' });
  assert.equal((await srv.ok('GET', '/api/raffle')).frida, undefined);
  await close(sid);
});

test('Sala mexicana (Cote, 31 dic): cinco juegos en Manual, sorteo y votación; sin El Rosko, El Festival, ¿Quién quiere ser ganador? ni Las 500 Millas', async () => {
  const FUERA = ['rosco', 'festival', 'desafio', 'carrera'];
  // sala normal: los seis juegos de siempre
  let sid = await openMx('');
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  let g = await srv.ok('GET', '/api/gamedraw');
  const todos = g.games;
  for (const k of ['bingo', 'objeto', ...FUERA]) assert.ok(todos.includes(k), k);
  assert.equal(g.mexicana, undefined);
  await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
  await srv.admin.post('/api/gamevote/intro');
  let v = await srv.ok('GET', '/api/gamevote');
  assert.deepEqual(v.options, todos);
  assert.equal(v.mexicana, undefined);
  assert.equal(v.intro.last, undefined);
  await srv.admin.post('/api/gamevote/reset');
  await close(sid);
  // sala mexicana: Lotería (bingo), El objeto más extraño y sus tres juegos («Sí, suma los tres»)
  const CINCO = ['bingo', 'objeto', 'roskofrida', 'despecho', 'verdad'];
  sid = await openMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  g = await srv.ok('GET', '/api/gamedraw');
  assert.deepEqual(g.games, CINCO);
  assert.ok(g.games.includes('bingo') && g.games.includes('objeto'));
  assert.deepEqual(g.mx, ['roskofrida', 'despecho', 'verdad']);
  for (const k of FUERA) assert.equal((await srv.admin.call('POST', '/api/gamedraw/free', { game: k })).status, 400, k);
  await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
  // sorteo: entre los cinco (los cuatro sacados nunca); con muchas vueltas salen los cinco
  await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
  await srv.admin.post('/api/gamedraw/ready');
  assert.deepEqual([...(await srv.ok('GET', '/api/gamedraw')).ready.pool].sort(), [...CINCO].sort()); // los cinco pueden salir
  const salieron = new Set();
  for (let i = 0; i < 60 && salieron.size < 5; i++) {
    const r = await srv.admin.call('POST', '/api/gamedraw', {});
    if (r.status !== 200) break;
    const ult = (await srv.ok('GET', '/api/gamedraw')).last.game;
    assert.ok(CINCO.includes(ult), ult);
    salieron.add(ult);
  }
  assert.deepEqual([...salieron].sort(), [...CINCO].sort());
  // elegir uno directo en el sorteo: también los de la sala mexicana; los sacados no
  await srv.admin.post('/api/gamedraw/ready');
  assert.equal((await srv.admin.call('POST', '/api/gamedraw/pick', { game: 'rosco' })).status, 400);
  await srv.admin.post('/api/gamedraw/pick', { game: 'verdad' });
  assert.equal((await srv.ok('GET', '/api/gamedraw')).last.game, 'verdad');
  // votación: los cinco, y la presentación con 7 pasos (reglas, los cinco juegos, ¡A votar!)
  await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
  await srv.admin.post('/api/gamevote/intro');
  v = await srv.ok('GET', '/api/gamevote');
  assert.equal(v.mexicana, true);
  assert.deepEqual(v.options, CINCO);
  for (const k of FUERA) assert.ok(!v.options.includes(k), k);
  assert.equal(v.intro.last, 6);
  for (let i = 0; i < 9; i++) await srv.admin.call('POST', '/api/gamevote/next', {});
  assert.equal((await srv.ok('GET', '/api/gamevote')).intro.current, 6);
  // la presentación de la sala mexicana tiene una lámina por juego
  const GI = {}; require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'public', 'gameintro.js'), 'utf8'), GI);
  assert.deepEqual(Array.from(GI.GAME_INTRO.slides('Frida', true), (x) => x.key), ['reglas', ...CINCO, 'votar']);
  assert.equal(GI.GAME_INTRO.slides('Frida').length, 8); // la de siempre, igual
  await srv.admin.post('/api/gamevote/reset');
  // /api/tema avisa a las pantallas
  assert.equal((await srv.ok('GET', '/api/tema')).mx, true);
  await close(sid);
  assert.equal((await srv.ok('GET', '/api/tema')).mx, undefined);
});

test('Festival del Despecho: su nombre, 30 canciones sugeridas y cada uno puede escribir la suya', async () => {
  assert.equal(DESPECHO.LISTA.length, 30);
  assert.equal(DESPECHO.LISTA[0].cancion, 'Rata de dos patas');
  const sid = await openMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'despecho' });
  let v = await srv.ok('GET', '/api/vote');
  assert.equal(v.mode, 'karaoke');
  assert.equal(v.variante, 'despecho');
  assert.equal(v.title, 'Festival del Despecho');
  assert.equal(v.lista.length, 30); // las sugerencias van al celular
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'voto');
  assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).enCurso || [], []);
  await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
  const ana = await srv.join(sid, 'ANA', 'UNO');
  const beto = await srv.join(sid, 'BETO', 'DOS');
  assert.equal((await srv.call('POST', '/api/vote/join', { sid, token: ana.token, pick: 0 })).status, 400); // se inscribe con canción y artista (la sugerencia solo los llena)
  await srv.ok('POST', '/api/vote/join', { sid, token: ana.token, song: 'Rata de dos patas', artist: 'Paquita la del Barrio' });
  await srv.ok('POST', '/api/vote/join', { sid, token: beto.token, song: 'Cualquier canción', artist: 'Quien sea' });
  v = await srv.admin.get('/api/vote/host');
  assert.match(v.players[0].thing, /Rata de dos patas/);
  assert.match(v.players[1].thing, /Cualquier canción · Quien sea/);
  assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).enCurso, ['despecho']);
  await srv.admin.post('/api/vote/host', { action: 'title', title: 'Otro nombre' });
  assert.equal((await srv.ok('GET', '/api/vote')).title, 'Festival del Despecho'); // el nombre no cambia
  // El Festival de siempre no está en la sala mexicana (Cote, 31 dic)
  assert.equal((await srv.admin.call('POST', '/api/gamedraw/free', { game: 'festival' })).status, 400);
  await close(sid);
  // en la sala normal, El Festival de siempre, sin la lista del Despecho
  const sid2 = await openMx('');
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'festival' });
  v = await srv.ok('GET', '/api/vote');
  assert.equal(v.variante, undefined);
  assert.equal(v.lista, undefined);
  assert.notEqual(v.title, 'Festival del Despecho');
  await close(sid2);
});

test('La Hora de la Verdad: banco de 30 o más, inscripción, sorteo, preguntas y «Le creo» gana el premio', async () => {
  assert.ok(VERDAD.BANK.length >= 30);
  const sid = await openMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'verdad' });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'verdad');
  const host = (action, b = {}) => srv.admin.post('/api/verdad/host', { action, ...b });
  const ppl = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) ppl.push(await srv.join(sid, n, 'PRUEBA'));
  assert.equal((await srv.call('POST', '/api/verdad/join', { sid, token: ppl[0].token })).status, 409); // inscripciones cerradas
  let st = await host('signup', { on: true });
  assert.equal(st.signup, true);
  for (const p of ppl.slice(0, 3)) await srv.ok('POST', '/api/verdad/join', { sid, token: p.token });
  assert.equal((await srv.call('POST', '/api/verdad/join', { sid, token: ppl[0].token })).status, 409); // una vez
  assert.equal((await srv.call('POST', '/api/verdad/join', { sid, token: 'nadie' })).status, 403);
  assert.equal((await srv.ok('GET', `/api/verdad?sid=${sid}&token=${ppl[0].token}`)).me, true);
  const rev0 = (await srv.ok('GET', `/api/sessions/${sid}/state`)).verdadRev;
  st = await host('signup', { on: false });
  assert.equal(st.overflow, true); // 3 inscritos y 1 cupo: sorteo
  assert.equal((await srv.admin.call('POST', '/api/verdad/host', { action: 'present' })).status, 400);
  st = await host('draw');
  assert.equal(st.players.length, 1);
  assert.ok(st.drawRoll && st.drawRoll.picks.length === 1);
  assert.ok((await srv.ok('GET', `/api/sessions/${sid}/state`)).verdadRev > rev0); // los celulares se enteran
  assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).enCurso, ['verdad']);
  // espera a que termine la tómbola en pantalla
  await new Promise((r) => setTimeout(r, st.drawRoll.ms));
  st = await host('present');
  const up = st.cur;
  assert.ok(VERDAD.BANK.includes(up.q));
  assert.equal(up.asked, 1);
  assert.equal((await srv.admin.call('POST', '/api/verdad/host', { action: 'open' })).status, 400); // al menos 2 preguntas
  st = await host('ask'); assert.equal(st.cur.asked, 2);
  const q2 = st.cur.q;
  st = await host('other'); assert.notEqual(st.cur.q, q2); // cambiar la pregunta
  st = await host('ask'); assert.equal(st.cur.asked, 3);
  assert.equal((await srv.admin.call('POST', '/api/verdad/host', { action: 'ask' })).status, 400); // 3 como máximo
  const pub = await srv.ok('GET', '/api/verdad');
  assert.equal(pub.cur.votes, undefined); // el conteo solo en el panel
  assert.equal((await srv.call('POST', '/api/verdad/vote', { sid, token: ppl[3].token, value: 'si' })).status, 409); // aún cerrada
  st = await host('open');
  const names = ['ANA', 'BETO', 'CATA', 'DANI', 'ELI'];
  const upTok = ppl[names.indexOf(st.cur.name.split(' ')[0])].token;
  assert.equal((await srv.call('POST', '/api/verdad/vote', { sid, token: upTok, value: 'si' })).status, 409); // no vota por sí misma
  assert.equal((await srv.call('POST', '/api/verdad/vote', { sid, token: ppl[3].token, value: 'tal vez' })).status, 400);
  const voters = ppl.filter((p) => p.token !== upTok);
  await srv.ok('POST', '/api/verdad/vote', { sid, token: voters[0].token, value: 'no' });
  await srv.ok('POST', '/api/verdad/vote', { sid, token: voters[0].token, value: 'si' }); // se puede cambiar
  await srv.ok('POST', '/api/verdad/vote', { sid, token: voters[1].token, value: 'si' });
  await srv.ok('POST', '/api/verdad/vote', { sid, token: voters[2].token, value: 'no' });
  assert.equal((await srv.ok('GET', `/api/verdad?sid=${sid}&token=${voters[0].token}`)).mine, 'si');
  st = await srv.admin.get('/api/verdad/host');
  assert.equal(st.cur.creen, 2); assert.equal(st.cur.no, 1);
  st = await host('close');
  assert.equal(st.cur.result.gana, true); // ¡le creen! gana el premio
  assert.deepEqual(st.winners, [up.name]);
  assert.equal(st.next, false);
  st = await host('next');
  assert.equal(st.phase, 'fin');
  assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).enCurso, []);
  assert.equal((await srv.ok('GET', `/api/sessions/${sid}/state`)).stageDone, true);
  await close(sid);
});

test('La Hora de la Verdad: «No le creo» no gana, y el empate se vota de nuevo', async () => {
  const sid = await openMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'verdad' });
  const host = (action, b = {}) => srv.admin.post('/api/verdad/host', { action, ...b });
  const ana = await srv.join(sid, 'ANA', 'PRUEBA'); const beto = await srv.join(sid, 'BETO', 'PRUEBA'); const cata = await srv.join(sid, 'CATA', 'PRUEBA');
  await host('max', { max: 2 });
  await host('signup', { on: true });
  await srv.ok('POST', '/api/verdad/join', { sid, token: ana.token });
  await srv.ok('POST', '/api/verdad/join', { sid, token: beto.token });
  await host('signup', { on: false });
  let st = await host('present');
  assert.equal(st.cur.name, 'ANA PRUEBA');
  await host('ask'); await host('open');
  await srv.ok('POST', '/api/verdad/vote', { sid, token: beto.token, value: 'si' });
  await srv.ok('POST', '/api/verdad/vote', { sid, token: cata.token, value: 'no' });
  st = await host('close');
  assert.equal(st.cur.result, null);
  assert.deepEqual(st.cur.tie, { creen: 1, no: 1 }); // empate: se vota de nuevo
  st = await host('open');
  assert.equal(st.cur.votes, 0);
  await srv.ok('POST', '/api/verdad/vote', { sid, token: cata.token, value: 'no' });
  st = await host('close');
  assert.equal(st.cur.result.gana, false); // no le creen: sin premio
  assert.equal(st.next, true);
  st = await host('next'); // sube Beto
  assert.equal(st.cur.name, 'BETO PRUEBA');
  assert.deepEqual(st.winners, []);
  await close(sid);
  assert.equal((await srv.ok('GET', '/api/verdad')).players.length, 0); // al cerrar la sala queda en blanco
});
