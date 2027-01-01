// ¿Quién quiere ser ganador? (antes «billonario»): escalera de 12 preguntas, comodines, voto del público desde el celular,
// premios por etapa y reemplazos (pedidos de Cote, 25 nov).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let srv; let sid; let people;
before(async () => {
  srv = await startServer({ env: { DESAFIO_AUDIENCE_MS: '1200', DESAFIO_RANK_AFTER_MS: '300' } });
  ({ sid } = await srv.openRoom());
  people = [];
  for (const n of ['ANA', 'LUIS', 'PEDRO']) people.push(await srv.join(sid, n, 'PRUEBA'));
});
after(async () => { await srv.stop(); });

const h = (action, b = {}) => srv.admin.post('/api/desafio/host', { action, ...b });
const hErr = async (action, b = {}) => (await srv.admin.call('POST', '/api/desafio/host', { action, ...b })).body.error;
const pub = () => srv.ok('GET', '/api/desafio');
// Responde bien la pregunta en juego y pasa a la siguiente
const answerRight = async () => { const st = await srv.admin.get('/api/desafio/host'); await h('lock', { choice: st.answer }); await h('reveal'); return h('next'); };

test('partida con comodines: la respuesta nunca se filtra antes de revelar', async () => {
  assert.equal(await hErr('new', { player: '  ' }), 'Escribe el nombre del participante');
  let st = await h('new', { player: 'Camila Rojas', safe: [3, 6] });
  assert.equal(st.phase, 'intro');
  assert.equal(st.player, 'CAMILA ROJAS');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'desafio');
  st = await h('next');
  assert.equal(st.step, 1);
  assert.equal(st.q.level, 'f');
  assert.equal(st.q.options.length, 4);
  let p = await pub();
  assert.equal(p.correct, null);
  assert.equal(p.answer, undefined);
  assert.equal(await hErr('reveal'), 'Primero marca la respuesta del concursante');

  // 50:50 quita dos incorrectas, una sola vez
  st = await h('fifty');
  assert.equal(st.hidden.length, 2);
  assert.ok(!st.hidden.includes(st.answer));
  assert.equal(await hErr('fifty'), 'El 50:50 no está disponible');

  // Pregunta al público: el público ya respondió en paralelo (la Trivia); el comodín descubre al tiro el porcentaje
  // (Cote, 26 nov). Solo cuentan los de la sala y las opciones a la vista
  const vote = (tok, choice) => srv.call('POST', '/api/desafio/answer', { sid, token: tok, choice });
  for (const x of people) assert.equal((await vote(x.token, st.answer)).status, 200);
  assert.equal((await vote('extraño', 0)).status, 403);
  assert.equal((await srv.ok('GET', `/api/desafio?sid=${sid}&token=${people[1].token}`)).mine, st.answer);
  st = await h('audience');
  assert.equal(st.audience.open, false);
  assert.equal(st.audience.pct[st.answer], 100);
  assert.equal((await pub()).audience.pct[st.answer], 100);
  assert.equal((await vote(people[0].token, st.answer)).status, 409); // con el comodín, la pregunta se cierra para el público
  assert.equal(await hErr('audience'), 'La pregunta al público no está disponible');

  st = await h('lock', { choice: st.answer });
  assert.equal((await pub()).chosen, st.answer);
  assert.equal((await pub()).correct, null);
  st = await h('reveal');
  p = await pub();
  assert.equal(p.right, true);
  assert.equal(p.correct, st.answer);

  st = await h('next');
  assert.equal(st.step, 2);
  assert.equal(st.audience, null);
  // la llamada en dos pasos (Cote, 26 nov): primero se llama (sin reloj) y el animador parte el tiempo con la persona conectada
  st = await h('phone');
  assert.equal(st.phoneWait, true); assert.equal(st.phoneUntil, 0);
  st = await h('phonestart');
  assert.equal(st.phoneWait, false);
  assert.ok(st.phoneUntil > Date.now());
  const before = st.q.text;
  st = await h('swap');
  assert.notEqual(st.q.text, before);
  assert.equal(st.phoneUntil, 0);
  assert.deepEqual(st.used, { fifty: true, audience: true, phone: true, swap: true });
});

// Premios por etapa (pedido de Cote, 25 nov): pasar la pregunta 4 da el premio 1, la 8 el premio 2 y ganar (la 12) el
// premio 3; quien gana se lleva los 3. Los premios se escriben al empezar y quedan para la próxima vez.
// Reemplazos: si alguien pierde, se sortea otro participante que sigue desde la misma pregunta; hasta 4 en total.
const wrong = async () => { const st = await srv.admin.get('/api/desafio/host'); await h('lock', { choice: (st.answer + 1) % 4 }); await h('reveal'); return h('next'); };
test('premios por etapa: se retira, gana los 3, y los premios quedan escritos', async () => {
  let st = await h('new', { player: 'Retira', prizes: ['Una pizza', 'Un vino', 'Una cena'] });
  assert.deepEqual(st.prizes, ['Una pizza', 'Un vino', 'Una cena']);
  assert.equal(st.steps, 12);
  await h('next');
  for (let i = 1; i < 6; i++) await answerRight();
  st = await h('retire'); // se retira en la 6: pasó la etapa 1
  assert.equal(st.outcome, 'retired'); assert.equal(st.won, 'Una pizza'); assert.deepEqual(st.wonList, ['Una pizza']);
  st = await h('new', { player: 'Gana' }); // sin escribirlos, quedan los de la vez anterior
  assert.deepEqual(st.prizes, ['Una pizza', 'Un vino', 'Una cena']);
  await h('next');
  const seen = new Set(); const levels = [];
  for (let i = 0; i < 12; i++) { st = await srv.admin.get('/api/desafio/host'); seen.add(st.q.text); levels.push(st.q.level); st = await answerRight(); }
  assert.equal(seen.size, 12);
  assert.deepEqual(levels, ['f', 'f', 'f', 'f', 'm', 'm', 'm', 'm', 'd', 'd', 'd', 'd']);
  assert.equal(st.outcome, 'won'); assert.equal(st.won, 'Una pizza, Un vino y Una cena');
  await h('reset');
});

test('reemplazos: hasta 4 participantes, cada uno sigue desde la pregunta en que quedó el anterior', async () => {
  let st = await h('new', { player: 'Ana', prizes: ['P1', 'P2', 'P3'] });
  assert.deepEqual(st.team, ['ANA']);
  await h('next');
  for (let i = 1; i < 6; i++) await answerRight();
  st = await wrong(); // pierde en la 6
  assert.equal(st.phase, 'swap'); assert.equal(st.outcome, null); assert.equal(st.out, 'ANA');
  assert.equal((await srv.admin.call('POST', '/api/desafio/host', { action: 'next' })).status, 400); // primero el sorteo del reemplazo
  assert.equal(await hErr('sub', { player: 'ana' }), 'Esa persona ya jugó en esta partida');
  st = await h('sub', { player: 'Luis' });
  assert.equal(st.phase, 'subintro'); assert.equal(st.player, 'LUIS'); assert.equal(st.step, 6);
  st = await h('next');
  assert.equal(st.phase, 'question'); assert.equal(st.step, 6); // misma pregunta del escalón (otra pregunta)
  st = await wrong(); assert.equal(st.phase, 'swap');
  await h('sub', { player: 'Pedro' }); await h('next');
  st = await wrong(); assert.equal(st.phase, 'swap');
  await h('sub', { player: 'Rosa' }); await h('next');
  assert.deepEqual((await srv.admin.get('/api/desafio/host')).team, ['ANA', 'LUIS', 'PEDRO', 'ROSA']);
  st = await wrong(); // el cuarto pierde: termina; el premio de la etapa 1 es de quien la pasó (ANA, respuesta 25.2 de Cote)
  assert.equal(st.phase, 'end'); assert.equal(st.outcome, 'lost'); assert.equal(st.won, ''); assert.equal(st.player, 'ROSA');
  assert.deepEqual(st.prizeWinners, [{ prize: 'P1', by: 'ANA', stage: 1 }]);
  await h('reset');
});

// La Trivia del Billonario (pedido de Gabriel, 25 nov): el público responde cada pregunta desde el celular
test('Trivia del Billonario: puntos por rapidez al revelar, cierre, 50:50, cambio de pregunta, ranking y ganador', async () => {
  const [ana, luis, pedro] = people;
  const answer = (x, choice, qid) => srv.call('POST', '/api/desafio/answer', { sid, token: x.token, choice, qid });
  const mine = async (x) => srv.ok('GET', `/api/desafio?sid=${sid}&token=${x.token}`);
  let st = await h('new', { player: 'Trivia' });
  assert.equal((await answer(ana, 0)).status, 409); // en la presentación todavía no hay pregunta
  st = await h('next');
  assert.equal(st.crowd.open, true);
  const qid = st.crowd.qid;
  // ANA responde al tiro y bien; LUIS bien pero 2 s después; PEDRO mal
  assert.equal((await answer(ana, st.answer, qid)).status, 200);
  assert.equal((await answer(ana, (st.answer + 1) % 4, qid)).status, 409); // una sola respuesta por pregunta
  await sleep(2000);
  assert.equal((await answer(luis, st.answer, qid)).status, 200);
  assert.equal((await answer(pedro, (st.answer + 1) % 4, qid)).status, 200);
  assert.equal((await answer({ token: 'extraño' }, 0, qid)).status, 403);
  let m = await mine(ana);
  assert.equal(m.mine, st.answer);
  assert.equal(m.mineResult, null); // no se sabe si acertó hasta revelar
  assert.equal(m.me.score, 0);
  assert.equal((await pub()).crowd.answered, 3);
  // Con la respuesta definitiva se cierra
  await h('lock', { choice: st.answer });
  assert.equal((await pub()).crowd.open, false);
  assert.equal((await answer(ana, st.answer, qid)).status, 409);
  await h('reveal');
  m = await mine(ana);
  assert.equal(m.mineResult.ok, true);
  assert.ok(m.mineResult.pts >= 95);
  const luisM = await mine(luis);
  assert.ok(luisM.me.score < m.me.score && luisM.me.score >= 40); // más rápido, más puntos
  assert.equal(m.me.rank, 1);
  assert.equal((await mine(pedro)).mineResult.ok, false);
  assert.deepEqual(m.top.map((x) => x.name), [ana.name, luis.name]);

  // Pregunta 2: con 50:50 la oculta no se puede elegir; al cambiarla, las respuestas a la anterior no suman
  st = await h('next');
  const q2 = st.crowd.qid;
  assert.notEqual(q2, qid);
  st = await h('fifty');
  assert.equal((await answer(luis, st.hidden[0], q2)).status, 400);
  assert.equal((await answer(luis, st.answer, q2)).status, 200);
  st = await h('swap');
  assert.notEqual(st.crowd.qid, q2);
  assert.equal((await answer(luis, st.answer, q2)).status, 409); // era la pregunta anterior
  // Ranking en pantalla
  st = await h('rank', { on: true });
  assert.equal(st.rank.length, 2);
  assert.equal(st.rank[0].name, ana.name);
  assert.equal((await pub()).rankPlayers, 3);
  st = await h('lock', { choice: st.answer });
  await h('reveal');
  st = await h('next'); // la siguiente pregunta recoge el ranking
  assert.equal(st.rank, null);
  assert.equal((await mine(luis)).me.hits, 1); // la respuesta de la pregunta cambiada no sumó

  // El ganador se muestra solo al terminar y como en El Festival (Cote, 27 dic): primero los lugares, después el ganador
  assert.match(await hErr('crowdwin'), /al terminar/);
  st = await h('retire');
  const scored = (await h('rank', { on: true })).rank.length; await h('rank', { on: false });
  assert.equal(scored, 2); // sumaron dos: se revela el 2.º y después el ganador
  const capa0 = (await srv.ok('GET', '/api/capa?local=kennedy')).id || 0;
  st = await h('crowdwin');
  assert.equal(st.crowdWinner, null);
  assert.deepEqual(st.crowdPodium.places.map((x) => [x.place, x.name]), [[2, luis.name]]);
  assert.equal(st.crowdPodium.next, 1);
  assert.equal(st.rank, null);
  st = await h('crowdwin');
  assert.equal(st.crowdWinner.name, ana.name);
  assert.equal(st.crowdWinner.roll, null); // sin empate arriba, sin tómbola: el ganador sale al tiro
  assert.equal(st.crowdWinner.rollMs, 0);
  assert.match(await hErr('crowdwin'), /ya está en pantalla/);
  // papelitos en el GC con el ganador del público (Cote, 27 dic: «cada vez que hay un ganador, tiene que haber papelitos»)
  await sleep(100);
  const cf = await srv.ok('GET', '/api/capa?local=kennedy');
  assert.equal(cf.kind, 'confeti'); assert.ok(cf.id > capa0);
  // la tabla de posiciones entra después de que sale el ganador (Cote, 27 dic)
  assert.equal(st.rank, null);
  await sleep(800);
  st = await srv.admin.get('/api/desafio/host');
  assert.ok(st.rank && st.rank.length >= 1);
  assert.equal(st.rank[0].name, ana.name);
  // Partida nueva: la Trivia parte de cero; sin puntos no hay ganador
  await h('new', { player: 'Otra' });
  st = await h('next');
  assert.equal((await mine(ana)).me, null);
  await h('retire');
  st = await h('crowdwin');
  assert.equal(st.crowdWinner.none, true);
  await h('reset');
});

// Como los otros juegos: al cerrar la sala (fin de la jornada) la partida queda en blanco, y la pantalla lo sabe
// (stageDone) cuando ya se mostró el ganador de la Trivia
test('¿Quién quiere ser billonario?: al cerrar la sala la partida queda en blanco; con el ganador de la Trivia el juego cuenta como terminado', async () => {
  await h('new', { player: 'Marta' });
  await h('next');
  await h('retire');
  await h('crowdwin');
  assert.equal((await srv.admin.get(`/api/sessions/${sid}/host/state`)).stageDone, true);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  const st = await pub();
  assert.equal(st.phase, 'setup');
  assert.equal(st.player, '');
  assert.equal(st.crowdWinner, null);
});

// Luces (pedido de Cote por Code 4, 26 nov): al cargar el juego en pantalla, el momento desafio_inicio (15 s de fiesta
// con la música del comienzo); solo cuando la pantalla pasa al juego, no al repetir el mismo escenario
test('¿Quién quiere ser ganador?: al cargarlo en pantalla avisa desafio_inicio a las luces', async () => {
  await srv.admin.post('/api/stage', { show: 'qr' });
  const { seq } = await srv.ok('GET', '/api/momentos');
  await srv.admin.post('/api/stage', { show: 'desafio' });
  let m = (await srv.ok('GET', `/api/momentos?desde=${seq}`)).momentos.map((x) => x.nombre || x.name);
  assert.ok(m.includes('desafio_inicio'), JSON.stringify(m));
  const { seq: s2 } = await srv.ok('GET', '/api/momentos');
  await srv.admin.post('/api/stage', { show: 'desafio' });
  m = (await srv.ok('GET', `/api/momentos?desde=${s2}`)).momentos.map((x) => x.nombre || x.name);
  assert.ok(!m.includes('desafio_inicio'));
});

// Inscripción como la de El Festival (Cote, 26 dic): un participante a la vez; si hay más inscritos, sorteo entre ellos;
// los inscritos que no salen quedan para el reemplazo; al terminar la partida, la lista queda en blanco
test('¿Quién quiere ser ganador?: inscripción, el primero y los reemplazos salen de los inscritos', async () => {
  await h('reset');
  const { sid: id } = await srv.openRoom(); // la prueba anterior cerró la sala
  const ppl = [];
  for (const n of ['ANA', 'LUIS', 'PEDRO']) ppl.push(await srv.join(id, n, 'PRUEBA'));
  const conns = []; // con el celular abierto: solo salen los inscritos conectados
  for (const p of ppl) { const c = srv.sse(`/api/sessions/${id}/events?token=${p.token}`); await c.next(); conns.push(c); }
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  await srv.admin.post('/api/raffle/signup', { on: true });
  for (const p of ppl) await srv.ok('POST', '/api/raffle/join', { sid: id, token: p.token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  let r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.game, 'desafio'); assert.equal(r.need, 1); assert.equal(r.overflow, true);
  const d1 = await srv.admin.post('/api/raffle/draw'); // 3 inscritos, 1 cupo: tómbola
  assert.equal(d1.drawn, true); assert.equal(d1.picks.length, 1);
  r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.confirm[d1.winner], 'ok'); // se inscribió: queda confirmado al salir, sin «¿Quieres jugar?» (Cote por Duet, 27 dic)
  assert.equal((await srv.admin.call('POST', '/api/raffle/draw')).status, 400); // la tómbola sigue girando
  await sleep(2300);
  const d2 = await srv.admin.post('/api/raffle/draw'); // reemplazo: entre los 2 inscritos que quedan
  assert.equal(d2.drawn, true); assert.notEqual(d2.winner, d1.winner);
  assert.equal((await srv.ok('GET', '/api/raffle')).confirm[d2.winner], 'ok'); // el reemplazo inscrito también queda confirmado
  await sleep(2300);
  const d3 = await srv.admin.post('/api/raffle/draw'); // queda uno: entra sin tómbola
  assert.equal(d3.drawn, false);
  assert.deepEqual([d1.winner, d2.winner, d3.winner].sort(), ['ANA PRUEBA', 'LUIS PRUEBA', 'PEDRO PRUEBA']);
  // ya salieron todos los inscritos: el 4.º no sale de todos los conectados (Cote, 1 ene: «No por sorteo así a cualquiera»);
  // el paso es reabrir la inscripción
  const otro = await srv.join(id, 'ROSA', 'PRUEBA');
  const cr = srv.sse(`/api/sessions/${id}/events?token=${otro.token}`); await cr.next(); conns.push(cr);
  const d4 = await srv.admin.call('POST', '/api/raffle/draw');
  assert.equal(d4.status, 400); assert.match(d4.body.error, /No quedan inscritos por sortear: reabre la inscripción/);
  assert.equal((await srv.ok('GET', '/api/raffle')).picked.length, 3);
  for (const c of conns) await c.close();
  // Terminar la partida deja el sorteo y la inscripción en blanco
  await h('reset');
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, []); assert.deepEqual(r.signups, []); assert.equal(r.signup, false);
});

// Comodines (Cote, 27 dic: «No me deja apretar los comodines… Se ve normal y no pasa nada… al recargarlo sí funcionó»):
// los paneles ya no usan la ventana confirm() del navegador, que puede quedar bloqueada hasta recargar; el primer toque
// arma el botón («Toca de nuevo») y el segundo hace la acción
test('comodines, retiro y terminar partida: confirmación dentro de la página, sin confirm()', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/desafio-ui.js'), 'utf8');
  const panel = ui.slice(ui.indexOf('views.desafioctl'), ui.indexOf('window.phoneDesafio'));
  assert.doesNotMatch(panel, /confirm\(/);
  assert.match(panel, /Toca de nuevo para usarlo/);
  assert.match(panel, /if \(arm\(b\.dataset\.life\)\) await act\(b\.dataset\.life\)/);
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  for (const fn of ['A.desLife', 'A.desReset']) { const line = cc.slice(cc.indexOf(fn), cc.indexOf('\n', cc.indexOf(fn))); assert.doesNotMatch(line, /confirm\(/); assert.match(line, /desArmTap\(/); }
  assert.doesNotMatch(cc.slice(cc.indexOf('A.des = function'), cc.indexOf('A.desPickOpt')), /confirm\(/);
});

// Música de derrota (Cote, 27 dic: «Cuando alguien pierde… una baja cromática… Cinco notas… como una orquesta»): la
// respuesta incorrecta toca «derrota» en el tablero (antes el error de siempre, «miss»)
test('respuesta incorrecta: música de derrota de cinco notas que bajan de a medio tono', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/desafio-ui.js'), 'utf8');
  assert.match(ui, /st\.phase === 'reveal' && prev\.phase !== 'reveal' && !st\.right\) sfx\.play\('derrota'\)/);
  const app = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');
  const m = app.match(/derrota: \(\) => \{\s*const f = \[([^\]]+)\]/);
  assert.ok(m, 'falta el sonido «derrota» en sfx');
  const f = m[1].split(',').map(Number);
  assert.equal(f.length, 5);
  for (let i = 1; i < 5; i++) { const semis = 12 * Math.log2(f[i - 1] / f[i]); assert.ok(Math.abs(semis - 1) < 0.02, `nota ${i + 1}: medio tono abajo`); }
});

// Papelitos en el GC al pasar las preguntas 4, 8 y 12 (Cote, 27 dic: «Al pasar la respuesta 4 las 8 y las 12 tiene que
// caer papelitos sobre las personas. En el GC»)
test('confeti en el GC al revelar la correcta de las preguntas 4, 8 y 12 (y no en las otras)', async () => {
  await srv.openRoom({ theme: 'kennedy' }).catch(() => {}); // la sala de Kennedy (si una prueba anterior la cerró)
  const capa = () => srv.ok('GET', '/api/capa?local=kennedy');
  const reveal = async () => { const st = await srv.admin.get('/api/desafio/host'); await h('lock', { choice: st.answer }); return h('reveal'); };
  await h('reset');
  await h('new', { player: 'Papelitos' });
  await h('next');
  for (let step = 1; step <= 12; step++) {
    const before = (await capa()).id;
    const st = await reveal();
    assert.equal(st.step, step);
    const c = await capa();
    if (step % 4 === 0) { assert.equal(c.kind, 'confeti', `pregunta ${step}`); assert.ok(c.id > before, `pregunta ${step}: confeti nuevo`); }
    else assert.equal(c.id, before, `pregunta ${step}: sin confeti`);
    await sleep(5);
    await h('next');
  }
  assert.equal((await srv.admin.get('/api/desafio/host')).outcome, 'won');
  await h('reset');
});

// Preguntas más difíciles (Cote, 27 dic: «son demasiado fáciles… que tengan un poco de picardía»): el banco mantiene sus
// cantidades por nivel, sin las regaladas que nombró Cote, con 4 alternativas distintas y sin preguntas repetidas
test('banco de preguntas: 175 fáciles, 221 medias y 168 difíciles, sin las regaladas', () => {
  const { BANK } = require('../../questions-desafio.js');
  const count = (lv) => BANK.filter((b) => b.level === lv).length;
  assert.equal(count('f'), 175); assert.equal(count('m'), 221); assert.equal(count('d'), 168);
  assert.ok(!BANK.some((b) => /minutos tiene una hora/.test(b.q)), '«¿Cuántos minutos tiene una hora?» ya no está');
  assert.ok(!BANK.some((b) => b.level !== 'f' && /De música ligera/.test(b.q)), '«De música ligera» no va en la pregunta 8');
  assert.equal(new Set(BANK.map((b) => b.key)).size, BANK.length);
  for (const b of BANK) assert.equal(new Set([b.a, ...b.wrong]).size, 4, b.q);
});

// Ganador del público como en El Festival (Cote, 27 dic: «mostrar el tercer lugar, luego el segundo y luego el gran
// ganador. Con papelitos»): 3.º, 2.º y ganador; con empate arriba, el ganador sale de una tómbola entre los empatados
test('podio del público: 3.º, 2.º y ganador; tómbola solo con empate arriba', () => {
  const { crowdStep, podiumView } = require('../../podio.js');
  const t = (name, score, hits) => ({ name, score, hits });
  let c = {};
  const table = [t('ANA', 90, 3), t('LUIS', 70, 2), t('EVA', 50, 2), t('JUAN', 10, 1)];
  assert.equal(crowdStep(c, table, 6, { rollMs: 5500 }), 'place');
  assert.deepEqual(podiumView(c).places, [{ place: 3, name: 'EVA', score: 50, hits: 2 }]);
  assert.equal(podiumView(c).next, 2);
  assert.equal(crowdStep(c, table, 6, { rollMs: 5500 }), 'place');
  assert.deepEqual(podiumView(c).places.map((x) => x.name), ['EVA', 'LUIS']);
  assert.equal(podiumView(c).next, 1);
  assert.equal(c.winner, undefined);
  assert.equal(crowdStep(c, table, 6, { rollMs: 5500 }), 'winner');
  assert.equal(c.winner.name, 'ANA');
  assert.equal(c.winner.rollMs, 0);
  assert.match(crowdStep(c, table, 6, { rollMs: 5500 }), /ya está en pantalla/);
  // empate arriba: tómbola entre los empatados al revelar al ganador; el otro empatado queda 2.º
  c = {};
  const tie = [t('ANA', 90, 3), t('LUIS', 90, 3), t('EVA', 50, 2)];
  crowdStep(c, tie, 3, { rollMs: 5500 }); crowdStep(c, tie, 3, { rollMs: 5500 });
  const second = podiumView(c).places[1].name;
  crowdStep(c, tie, 3, { rollMs: 5500 });
  assert.deepEqual(c.winner.roll.sort(), ['ANA', 'LUIS']);
  assert.equal(c.winner.rollMs, 5500);
  assert.deepEqual([c.winner.name, second].sort(), ['ANA', 'LUIS']);
  // uno solo con puntos: el primer toque ya es el ganador; nadie con puntos: «nadie sumó»
  c = {}; assert.equal(crowdStep(c, [t('ANA', 10, 1)], 2, { rollMs: 5500 }), 'winner'); assert.equal(c.winner.name, 'ANA');
  c = {}; assert.equal(crowdStep(c, [], 2, { rollMs: 5500 }), 'winner'); assert.equal(c.winner.none, true);
});

// Los paneles y el tablero tienen el podio: la pantalla muestra el lugar y el botón dice qué se revela
test('podio del público en el panel, /cc, tablero, GC y celular de ¿Quién quiere ser ganador? y El Rosko', () => {
  const fs = require('fs'); const path = require('path');
  const read = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
  for (const f of ['desafio-ui.js', 'wheel-ui.js', 'cc.html', 'app.js', 'pv.html']) assert.match(read(f), /crowdPodium/, f);
  for (const f of ['desafio-ui.js', 'wheel-ui.js', 'cc.html']) assert.match(read(f), /Revelar al gran ganador/, f);
  assert.doesNotMatch(read('wheel-ui.js'), /en 8 s sale el ganador/);
});

// «Y cada vez que hay un ganador, tiene que haber papelitos» (Cote, 27 dic): cada ganador de cada juego llama a festejo()
// (confeti en el GC). Revisión de todos los juegos: bingo (confirmar ganador), El Rosko (ganador y desempate), Trivia del
// Rosko, El Festival / El objeto más extraño, ¿Quién quiere ser ganador? (gana el juego, premios 4/8/12 y Trivia), El
// último en pie, Las 500 Millas / Grand Prix (cada carrera, campeón y ganador del público)
test('papelitos con cada ganador: todos los juegos llaman a festejo() al dar a conocer al ganador', () => {
  const fs = require('fs'); const path = require('path');
  const src = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
  const near = (code, mark, n = 900) => { const i = code.indexOf(mark); assert.ok(i >= 0, mark); return code.slice(i, i + n); };
  assert.match(near(src('server.js'), "case 'confirmwin'"), /festejo\('final'\)/); // bingo
  assert.match(near(src('wheel.js'), 'function crown(w, quiet)'), /festejo\('final'\)/); // El Rosko (también tras el desempate)
  assert.match(src('wheel.js'), /setTimeout\(festejo, cw\.rollMs \|\| 0\)/); // Trivia del Rosko
  assert.match(near(src('vote.js'), 's.tie = null;', 2600), /festejo\('final'\)/); // El Festival y El objeto más extraño
  assert.match(src('desafio.js'), /outcome === 'won'\) \{[^}]*festejo\('final'\)/); // ¿Quién quiere ser ganador?
  assert.match(src('desafio.js'), /trivia_ganador'\);[^}]*festejo\(\)/); // la Trivia del Ganador
  assert.match(src('enpie.js'), /const win = [^\n]*festejo\('final'\)/); // El último en pie
  assert.match(near(src('carrera.js'), 'const crown = (s, token'), /festejo\('final'\)/); // ganador del público de las carreras
  assert.match(src('carrera.js'), /s\.phase = 'result'; festejo\(\)/); // cada carrera
});
