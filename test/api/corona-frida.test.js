// La Corona de Frida (sala mexicana; antes «El Rosko de Frida»). Pedidos de Cote, 1 ene:
// 1) «Se llama la corona de Frida»: en todo lo que se ve de la sala mexicana; en las salas normales sigue «El Rosko».
// 2) Diseño aprobado del GC: cuatro alternativas que calzan con la letra, un minuto por participante, la alternativa elegida
//    en verde o roja (la respuesta no se muestra), «PASA», y si empatan en correctas gana quien guardó más tiempo.
// 3) «cuando no esté el rosco en pantalla… tiene que ir siempre el GC. Abajo. Con lo que estamos jugando» (El Rosko y La
//    Corona), y en la sala mexicana el botón «📺 Poner corona en pantalla».
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ROOT } = require('../helpers');
const FRIDA = require('../../questions-frida.js');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const norm = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
let srv;
before(async () => { srv = await startServer({ env: { CORONA_RESULT_MS: '400' } }); });
after(async () => { await srv.stop(); });
const act = (id, action, b = {}) => srv.admin.post(`/api/wheels/${id}/act`, { action, ...b });

test('nombre: «La Corona de Frida» en el banco, el rosko, el cartón del GC y los textos de las pantallas', async () => {
  assert.equal(FRIDA.NAME, 'La Corona de Frida');
  const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'] });
  assert.equal((await srv.admin.get(`/api/wheels/${id}`)).name, 'La Corona de Frida');
  await srv.admin.del(`/api/wheels/${id}`);
  // en nada de lo que se ve de la sala mexicana queda «Rosko de Frida»
  for (const f of ['public/app.js', 'public/cc.html', 'public/pv.html', 'public/gameintro.js', 'public/raffle-ui.js', 'public/wheel-ui.js', 'server.js', 'wheel.js', 'raffle.js']) {
    assert.ok(!/Rosko de Frida/.test(read(f).replace(/antes «El Rosko de Frida»/g, '')), `${f} todavía dice «Rosko de Frida»`);
  }
  // los textos que eran «El Rosko» en el sorteo y en el GC dicen la corona cuando el juego es el de la sala mexicana
  const rf = read('public/raffle-ui.js');
  assert.match(rf, /¿Quién jugará \$\{gName\}\?/);
  assert.match(rf, /¡A jugar \$\{st\.frida \? 'La Corona de Frida' : 'El Rosko'\}!/);
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /game: 'La Corona de Frida', trivia: 'Trivia de la Corona'/);
  assert.match(wu, /game: 'El Rosko', trivia: 'Trivia del Rosko'/); // las salas normales, igual
});

test('botón «📺 Poner corona en pantalla» en la sala mexicana (panel y /cc); «📺 Poner rosko en pantalla» en las normales', () => {
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /obj: 'corona', Obj: 'Corona'/);
  assert.match(wu, /obj: 'rosko', Obj: 'Rosko'/);
  assert.match(wu, /\$\('#w-show'\)\.textContent = st\.onScreen \? `📺 \$\{N\.Obj\} en pantalla ✓` : `📺 Poner \$\{N\.obj\} en pantalla`/);
  const cc = read('public/cc.html');
  assert.match(cc, /var OB = w\.frida \? 'corona' : 'rosko';/);
  assert.match(cc, /'📺 Poner ' \+ OB \+ ' en pantalla'/);
});

test('cuatro alternativas por pregunta, todas con la letra (empieza o contiene), sin repetir, y datos distintos', () => {
  assert.equal(FRIDA.BANK.length, 46);
  for (const b of FRIDA.BANK) {
    const all = [b.a, ...b.alts];
    assert.equal(b.alts.length, 3, `${b.a}: tres falsas`);
    assert.equal(new Set(all.map(norm)).size, 4, `${b.a}: sin repetidas`);
    for (const x of all) assert.ok(b.contains ? norm(x).includes(b.letter) : norm(x).startsWith(b.letter), `${b.letter} (${b.contains ? 'contiene' : 'empieza'}): «${x}» en la pregunta de ${b.a}`);
  }
});

test('la corona: un minuto por participante, cuatro alternativas en los celulares; El Rosko sigue con dos minutos y tres', async () => {
  let { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'] });
  let w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.seconds, 60);
  assert.ok(w.players.every((c) => c.remainingMs === 60000));
  w = await act(id, 'start');
  assert.equal(w.crowd.options.length, 4);
  const q = w.questions[0][0];
  assert.ok(w.crowd.options.includes(q.a));
  for (const o of w.crowd.options) assert.ok(norm(o).startsWith('F') || norm(o).includes('F'), o);
  await srv.admin.del(`/api/wheels/${id}`);
  ({ id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'] }));
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.seconds, 120);
  w = await act(id, 'start');
  assert.equal(w.crowd.options.length, 3);
  await srv.admin.del(`/api/wheels/${id}`);
});

test('la alternativa elegida: verde si es correcta, roja si no; la respuesta no se muestra; «Pasa»; el reloj sigue solo tras «Correcta»', async () => {
  const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'] });
  let w = await act(id, 'start');
  const opts = w.crowd.options; const right = w.questions[0][0].a;
  w = await act(id, 'hit', { pick: opts.indexOf(right) });
  assert.equal(w.result.kind, 'hit');
  assert.equal(w.result.pick, opts.indexOf(right));
  assert.deepEqual(w.result.options, opts);
  assert.equal(w.reveal, null); // «La respuesta no se muestra»
  assert.equal(w.runningSince, null); // el reloj se detiene mientras se ve la alternativa en verde…
  await sleep(700);
  w = await srv.admin.get(`/api/wheels/${id}`);
  assert.ok(w.runningSince, '…y sigue solo con la letra siguiente');
  assert.equal(w.players[0].current, 1);
  assert.equal(w.result, null);
  // incorrecta: la elegida queda en rojo; la correcta no se dice
  const o2 = w.crowd.options; const r2 = w.questions[0][1].a; const wrong = o2.findIndex((o) => o !== r2);
  w = await act(id, 'miss', { pick: wrong });
  assert.equal(w.result.kind, 'miss');
  assert.equal(w.result.pick, wrong);
  assert.equal(w.flash.answer, '');
  assert.equal(w.turn, 1);
  // una «incorrecta» sobre la alternativa correcta no la marca en rojo
  await act(id, 'start');
  const o3 = (await srv.admin.get(`/api/wheels/${id}`)).crowd.options; const r3 = w.questions[1][0].a;
  w = await act(id, 'miss', { pick: o3.indexOf(r3) });
  assert.equal(w.result.pick, -1);
  // pasa
  await act(id, 'start');
  w = await act(id, 'pass');
  assert.equal(w.result.kind, 'pass');
  assert.equal(w.result.pick, -1);
  // El Rosko normal: la respuesta se sigue revelando como siempre y no hay «result»
  await srv.admin.del(`/api/wheels/${id}`);
  const n = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE' });
  await act(n.id, 'start'); w = await act(n.id, 'hit');
  assert.ok(w.reveal && w.reveal.answer);
  assert.equal(w.result, undefined);
  assert.ok(w.runningSince, 'El Rosko: con «Correcta» el reloj sigue corriendo');
  await srv.admin.del(`/api/wheels/${n.id}`);
});

test('empate en correctas: gana quien guardó más tiempo; si empatan también en tiempo, pregunta extra (como antes)', async () => {
  const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto'] });
  // Ana: 2 correctas y tarda 1,3 s más; Beto: 2 correctas, rápido
  const turno = async (slow) => {
    await act(id, 'start'); await act(id, 'hit');
    await act(id, 'start'); await act(id, 'hit');
    await act(id, 'start'); if (slow) await sleep(1300); await act(id, 'miss');
  };
  await turno(true); await turno(false);
  for (let i = 0; i < 10; i++) {
    const w = await srv.admin.get(`/api/wheels/${id}`);
    if (w.finished) break;
    if (w.rankDue) await act(id, 'rank');
    await act(id, 'start'); await act(id, 'miss');
  }
  const w = await srv.admin.get(`/api/wheels/${id}`);
  assert.equal(w.winner.name, 'BETO');
  assert.equal(w.winner.byTime, true);
  assert.equal(w.extra, null);
  await srv.admin.del(`/api/wheels/${id}`);
});

test('GC abajo con lo que estamos jugando cuando la rueda no está en pantalla (El Rosko y La Corona)', () => {
  const wu = read('public/wheel-ui.js');
  // El Rosko: en el GC, sin la rueda en pantalla, va el zócalo de abajo
  assert.match(wu, /\$\{flashCard\(st\)\}\$\{!onGC && !st\.rank && !st\.extra && !document\.body\.classList\.contains\('full'\) \? \(st\.aviso \? barAviso\(st\) : barHTML\(st\)\) : ''\}/); // (2 ene: con el aviso de tiempo, el aviso)
  // La Corona: lo mismo (con el marcador y los logos)
  assert.match(wu, /const bar = !full && !crown && !st\.rank \? \(av \? barAviso\(st\) : barHTML\(st\)\) : '';/);
  assert.match(wu, /<small>Estamos jugando<\/small><b>\$\{esc\(N\.game\)\}<\/b>/);
});

// ---------- Pedidos de Cote del 2 ene ----------
// Aviso al acabarse el tiempo (La Corona y El Rosko: «Se le acabó el tiempo a Juanito… Felicitaciones. Y cambia a los 3
// segundos»), celebración al completar La Corona («tirar papelitos… Completó la corona de Frida») y, al final, el tercer lugar
// antes del ganador («tercero y luego el ganador»). Con tiempos cortos para no esperar.
test('avisos entre turnos: se acabó el tiempo (El Rosko y La Corona), completó la corona, y el tercer lugar antes del ganador', async () => {
  const s2 = await startServer({ env: { ROSKO_MIN_SECONDS: '1', ROSKO_AVISO_MS: '700', CORONA_FULL_MS: '900', CORONA_TERCERO_MS: '800', CORONA_RESULT_MS: '100' } });
  try {
    const a2 = (id, action, b = {}) => s2.admin.call('POST', `/api/wheels/${id}/act`, { action, ...b });
    // El Rosko normal: se acaba el reloj de ANA → 0,7 s de aviso, con el reloj de BETO detenido, y después sigue BETO
    let { id } = await s2.admin.post('/api/wheels', { players: ['ana', 'beto'], seconds: 1 });
    await a2(id, 'start'); await sleep(1300);
    let w = await s2.admin.get(`/api/wheels/${id}`);
    assert.equal(w.aviso.kind, 'tiempo'); assert.equal(w.aviso.name, 'ANA'); assert.equal(w.aviso.hits, 0); assert.equal(w.aviso.next, 'BETO');
    assert.equal(w.runningSince, null);
    let r = await a2(id, 'start'); assert.equal(r.status, 400); assert.match(r.body.error, /se le acabó el tiempo a ANA/);
    await sleep(800);
    w = await s2.admin.get(`/api/wheels/${id}`); assert.equal(w.aviso, null); assert.equal(w.players[w.turn].name, 'BETO');
    r = await a2(id, 'start'); assert.equal(r.status, 200); assert.ok(r.body.runningSince);
    await s2.admin.del(`/api/wheels/${id}`);

    // La Corona: ANA completa las cinco → «¡ANA completó La Corona de Frida!» 0,9 s (no gana al tiro; el reloj de BETO espera)
    ({ id } = await s2.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto', 'cata'], seconds: 1 }));
    await a2(id, 'start');
    for (let k = 0; k < 5; k++) r = await a2(id, 'hit');
    assert.equal(r.body.aviso.kind, 'corona'); assert.equal(r.body.aviso.name, 'ANA'); assert.equal(r.body.aviso.hits, 5); assert.equal(r.body.aviso.next, 'BETO');
    assert.equal(r.body.winner, null);
    assert.equal((await a2(id, 'start')).status, 400);
    await sleep(1000);
    // BETO: se le acaba el tiempo → aviso; después CATA
    assert.equal((await a2(id, 'start')).status, 200); await sleep(1300);
    w = await s2.admin.get(`/api/wheels/${id}`); assert.equal(w.aviso.kind, 'tiempo'); assert.equal(w.aviso.name, 'BETO');
    await sleep(800);
    // CATA falla las cinco → termina: primero el tercer lugar (BETO: 0 correctas y sin tiempo guardado), el ganador todavía no
    assert.equal((await a2(id, 'start')).status, 200);
    for (let k = 0; k < 5; k++) r = await a2(id, 'miss');
    assert.equal(r.body.winner, null); assert.equal(r.body.tercero.name, 'BETO');
    assert.equal(r.body.winAccepted, false);
    await sleep(1000);
    w = await s2.admin.get(`/api/wheels/${id}`);
    assert.equal(w.tercero, null); assert.equal(w.winner.name, 'ANA'); assert.equal(w.winAccepted, true); // y se celebra (festejo)
    await s2.admin.del(`/api/wheels/${id}`);
  } finally { await s2.stop(); }
});

test('pantallas y paneles de los avisos, el tercer lugar, la corona del ganador, la inscripción y el control del animador (2 ene)', () => {
  const wu = read('public/wheel-ui.js'); const app = read('public/app.js'); const cc = read('public/cc.html'); const rf = read('public/raffle-ui.js'); const css = read('public/tema-mexicana.css');
  assert.match(wu, /Se le acabó el tiempo a/); assert.match(wu, /completó La Corona de Frida!/); assert.match(wu, /papelitos\(av\.at\)/);
  assert.match(wu, /3\.er lugar de \$\{esc\(nm\(st\)\.game\)\}/);
  assert.match(wu, /st\.frida \? window\.coronaMini\('crn-win'\)/); assert.match(wu, /window\.coronaMini\('crn-wl'\)/);
  assert.match(rf, /st\.frida \? window\.coronaMini\('crn-insc'\)/); assert.match(app, /r\.frida \? window\.coronaMini\('crn-cel'\)/);
  assert.match(app, /img\/corona-frida\.webp/);
  assert.match(rf, /filaFrida/); assert.match(css, /#rf\.rf-frida \.rf-picked/);
  assert.match(css, /#corona \.crn-ring \{ left: 491\.4px; top: 30px; width: 937\.2px; height: 943\.2px; \}/);
  assert.match(css, /#corona \.crn-ps \{ left: 212px; top: auto; bottom: 40px;/);
  assert.match(wu, /N\.laTrivia, st\.frida \? 3 : 0\)/); assert.match(cc, /TR, w\.frida \? 3 : 0\)/);
  assert.match(wu, /const waDone = !!st\.frida && !!\(st\.crowdPodium \|\| st\.crowdWinner \|\| st\.rank\)/);
  assert.match(cc, /if \(w\.winner && !\(w\.frida && \(w\.crowdPodium \|\| w\.crowdWinner \|\| w\.rank\)\)\)/);
  assert.match(read('public/animador-ui.js'), /\.rank-ann:not\(\.rank-ann-corta\)/);
});
