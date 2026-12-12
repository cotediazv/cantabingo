// «El Gran Premio» (antes «La carrera de caballos»; versión de prueba, 12 dic): pilotos, equipos (se pueden cambiar
// entre carreras), la barra según el tamaño del equipo, puntos por lugar para cada persona del equipo y su piloto
// (300/200/100 · 400/250/100 · 600/300 · 1.000; todos parten con 0), el podio, el piloto campeón y el ganador del público
// (si empatan, carrera de desempate desde el celular).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let sid = '';

test('El Gran Premio: equipos, barra, puntos por lugar, piloto campeón y ganador del público', async () => {
  ({ sid } = await srv.openRoom({ theme: 'kennedy', count: 20 }));
  const people = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS']) people.push(await srv.join(sid, n, 'PRUEBA'));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  const team = (p, horse) => srv.call('POST', '/api/carrera/team', { sid, token: p.token, horse });
  const me = async (p) => (await srv.ok('GET', `/api/carrera?token=${p.token}`)).me;
  let st = await host('new');
  assert.equal(st.phase, 'lobby');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'carrera');
  assert.equal((await team(people[0], 0)).status, 409); // sin pilotos todavía no hay equipos
  await srv.ok('POST', '/api/carrera/vol', { sid, token: people[6].token }); // Gabi pide ser piloto
  await host('cfg', { cfg: { metaToques: 400, apuestaSeg: 0, desempateToques: 10 } });
  assert.equal((await me(people[0])).pts, 0);
  st = await host('riders');
  assert.equal(st.horses.length, 5);
  assert.ok(st.horses.some((h) => h.name.startsWith('GABI')), 'quien pidió ser piloto entra primero');
  assert.deepEqual(st.horses.map((h) => h.hname), ['N°1', 'N°2', 'N°3', 'N°4', 'N°5']);
  const R = st.horses.map((h) => ({ horse: h.horse, token: h.token }));
  const riderTok = new Set(R.map((r) => r.token));
  const fans = people.filter((p) => !riderTok.has(p.token));
  assert.equal(fans.length, 7);
  assert.equal((await team(people.find((p) => p.token === R[0].token), 1)).status, 409); // el piloto no elige equipo
  // Modelo: el equipo de cada persona en cada carrera, para calcular los puntos esperados
  const tm = {}; const exp = Object.fromEntries(fans.map((p) => [p.token, 0])); // Cote: «todos deberían partir con cero puntos»
  const pick = async (p, horse) => { const r = await team(p, horse); assert.equal(r.status, 200, `equipo ${horse}`); tm[p.token] = horse; };
  await pick(fans[0], 0); // ya con los pilotos elegidos se puede elegir equipo
  st = await host('open');
  assert.equal(st.phase, 'bets');
  assert.equal(st.races, 4);
  assert.deepEqual(st.row, [300, 200, 100]);
  await pick(fans[1], 0); await pick(fans[2], 1); await pick(fans[3], 2); await pick(fans[4], 4);
  await pick(fans[5], 1); await pick(fans[5], 3); // se cambia de equipo antes de largar
  assert.equal((await team(fans[0], 9)).status, 400);
  // fans[6] no elige equipo: lo elegirá durante la carrera
  const tapsOf = {}; // toques acumulados de cada persona en la carrera
  const tap = async (tok, n, horse) => { tapsOf[tok] = (tapsOf[tok] || 0) + n; return srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n: tapsOf[tok], horse }); };
  // Corre una carrera con el orden de llegada pedido (de primero a último) y la termina el animador
  let prevWin = null;
  const race = async (order, during) => {
    st = await host('go');
    assert.equal(st.phase, 'race');
    // La ventaja: el que ganó la carrera anterior parte antes (2 s); en la primera, nadie
    if (prevWin == null) assert.equal(st.run.early, null);
    else {
      assert.equal(st.run.early.horse, prevWin); assert.equal(st.run.start - st.run.early.at, 2000);
      assert.match(st.run.say.text, new RegExp(`N°${prevWin + 1} ganó la anterior y parte 2 segundos antes`));
      await wait(st.run.early.at - st.now + 150); // ya salió el de la ventaja; los demás todavía no
      const other = R.find((x) => x.horse !== prevWin && order.includes(x.horse));
      const no = await srv.ok('POST', '/api/carrera/tap', { sid, token: other.token, n: 3 });
      assert.equal(no.ok, false); assert.ok(no.wait > 0, 'los demás esperan la largada');
      const yes = await srv.ok('POST', '/api/carrera/tap', { sid, token: R[prevWin].token, n: 2 });
      assert.equal(yes.ok, true, 'el de la ventaja ya puede correr');
      const s0 = await srv.ok('GET', '/api/carrera');
      assert.ok(s0.horses[prevWin].d > 0 && s0.horses.filter((h) => h.horse !== prevWin).every((h) => h.d === 0), 'va adelante antes de que larguen los demás');
    }
    await wait(Math.max(0, st.run.start - st.now) + 1300);
    prevWin = order[0];
    for (const k of Object.keys(tapsOf)) delete tapsOf[k];
    if (during) await during();
    const base = [15, 12, 9, 6, 3];
    for (let i = 0; i < order.length; i++) await tap(R[order[i]].token, base[i]);
    st = await srv.ok('GET', `/api/carrera?token=${fans[0].token}`);
    assert.deepEqual(st.horses.filter((h) => !h.out).sort((a, b) => b.d - a.d).map((h) => h.horse), order, 'el orden en la pista');
    st = await host('stop');
    return st;
  };
  const score = (order, row) => { for (const [t, h] of Object.entries(tm)) { const i = order.indexOf(h); if (i >= 0 && row[i]) exp[t] += row[i]; } };
  const checkAll = async () => { for (const p of fans) assert.equal((await me(p)).pts, exp[p.token], `puntos de ${p.token}`); };

  // ---- Carrera 1: llegan N°1, N°2, N°3, N°4, N°5 (sale el N°5)
  st = await race([0, 1, 2, 3, 4], async () => {
    // La barra se mide contra el tamaño del equipo: el N°3 tiene 1 persona y el N°1 tiene 2
    await tap(fans[3].token, 18);
    await tap(fans[0].token, 6); // 6 toques en 1,3 s: unos 4,6 por segundo, la mitad de lo que necesita un equipo de 2
    const s1 = await srv.ok('GET', `/api/carrera?token=${fans[0].token}`);
    const h0 = s1.horses.find((h) => h.horse === 0); const h2 = s1.horses.find((h) => h.horse === 2);
    assert.equal(h2.barra, 25, `equipo de 1 a todo (${h2.barra})`);
    assert.ok(h0.barra > 0 && h0.barra < 25, `equipo de 2 con uno solo tocando (${h0.barra})`);
    assert.equal(h0.sup, 2);
    // En plena carrera no se cambia de equipo, pero quien no tenía puede sumarse
    assert.equal((await team(fans[0], 1)).status, 409);
    const j = await srv.ok('POST', '/api/carrera/tap', { sid, token: fans[6].token, n: 0, horse: 1 });
    assert.equal(j.horse, 1); tm[fans[6].token] = 1;
  });
  assert.equal(st.phase, 'result');
  assert.deepEqual(st.last.order.map((o) => o.horse), [0, 1, 2, 3, 4]);
  assert.deepEqual(st.last.order.map((o) => o.pts), [300, 200, 100, 0, 0]);
  assert.equal(st.last.order[0].team, 2); // las 2 personas del N°1
  assert.equal(st.last.out, 4);
  score([0, 1, 2, 3, 4], [300, 200, 100]);
  await checkAll();
  const m4 = await me(fans[4]);
  assert.equal(m4.team, null); assert.ok(m4.lost, 'su equipo quedó fuera'); assert.equal(m4.won, 0);
  delete tm[fans[4].token];
  assert.equal((await me(fans[0])).won, 300);
  assert.equal((await me(fans[0])).lastTeam, 0);

  // ---- Carrera 2: llegan N°4, N°3, N°2, N°1 (sale el N°1)
  st = await host('open');
  assert.deepEqual(st.row, [400, 250, 100]);
  assert.equal((await team(fans[4], 4)).status, 400); // el N°5 ya no corre
  await pick(fans[4], 3); await pick(fans[0], 2); // elige otro / se cambia
  st = await race([3, 2, 1, 0]);
  score([3, 2, 1, 0], [400, 250, 100]);
  await checkAll();
  delete tm[fans[1].token]; // el N°1 quedó fuera

  // ---- Carrera 3: llegan N°3, N°4, N°2 (sale el N°2)
  st = await host('open');
  assert.deepEqual(st.row, [600, 300]);
  st = await race([2, 3, 1]);
  assert.deepEqual(st.last.order.map((o) => o.pts), [600, 300, 0]);
  score([2, 3, 1], [600, 300]);
  await checkAll();
  for (const [t, h] of Object.entries(tm)) if (h === 1) delete tm[t];

  // ---- La final: llega primero el N°4
  st = await host('open');
  assert.equal(st.race, 4);
  assert.deepEqual(st.row, [1000]);
  st = await race([3, 2]);
  assert.equal(st.phase, 'done');
  score([3, 2], [1000]);
  await checkAll();
  // El piloto campeón: el que gana la final (los pilotos también suman puntos con la misma tabla)
  // N°4: 0 + 400 + 300 + 1.000 = 1.700; N°3: 100 + 250 + 600 + 0 = 950; N°2: 200 + 100 = 300; N°1: 300; N°5: 0
  assert.equal(st.champion.horse, 3);
  assert.equal(st.champion.pts, 1700);
  assert.deepEqual(Object.fromEntries(st.pilots.map((p) => [p.horse, p.pts])), { 0: 300, 1: 300, 2: 950, 3: 1700, 4: 0 });
  // Primero el podio (Cote: «una escalerita con el primer lugar al medio»): 1.º el campeón, 2.º el que perdió la final,
  // 3.º el que quedó fuera en la carrera anterior; el ganador del público todavía no se conoce
  assert.equal(st.reveal, 'podio');
  assert.deepEqual(st.podium.map((p) => [p.pos, p.horse]), [[1, 3], [2, 2], [3, 1]]);
  assert.equal(st.best, null);
  const pub0 = await srv.ok('GET', '/api/carrera');
  assert.equal(pub0.top.length, 0, 'los puntos del público, después del ganador');
  assert.equal(pub0.best, null);
  // El eliminado de cada carrera queda con la hora (para mostrarlo a pantalla completa)
  assert.ok(st.last.at > 0);
  // El ganador del público: más puntos; si empatan, carrera de desempate entre los empatados (el primero en la meta)
  const all = st.all;
  const max = Math.max(...Object.values(exp));
  const tied = all.filter((x) => x.pts === max);
  assert.ok(tied.length >= 1);
  st = await host('publico');
  if (tied.length > 1) {
    assert.equal(st.reveal, 'tb');
    assert.equal(st.tb.n, tied.length); assert.equal(st.tb.pts, max); assert.equal(st.tb.meta, 10);
    assert.equal(st.best, null);
    const tok = (x) => people.find((p) => p.token === x.token);
    const outsider = all.find((x) => x.pts < max);
    if (outsider) assert.equal((await srv.ok('POST', '/api/carrera/tap', { sid, token: outsider.token, n: 5 })).ok, false, 'solo corren los empatados');
    assert.ok((await me(tok(tied[0]))).tb, 'su celular sabe que corre el desempate');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'publico' })).status, 409);
    await wait(st.tb.start - st.now + 800);
    await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[1].token, n: 4 });
    const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[0].token, n: 10 });
    assert.equal(r.winner, true);
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.reveal, 'publico');
    assert.equal(st.best.name, tied[0].name);
    assert.match(st.best.why, /ganó la carrera de desempate/);
    assert.equal(st.tb.winner, tied[0].name);
  } else {
    assert.equal(st.reveal, 'publico');
    assert.equal(st.best.name, tied[0].name);
  }
  assert.equal(st.best.pts, max);
  assert.ok(st.top[0].pts === max);
  const mb = await me(people.find((p) => all.find((x) => x.name === st.best.name && x.token === p.token)));
  assert.ok(mb.best, 'su celular le dice que ganó');
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'publico' })).status, 409);
  // Terminado: no se elige equipo y no se puede abrir otra carrera
  assert.equal((await team(fans[2], 3)).status, 409);
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'open' })).status, 409);
});

test('El Gran Premio: la tabla de puntos se cambia en el panel y la carrera termina sola en la meta', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  let st = await host('cfg', { cfg: { metaToques: 20, apuestaSeg: 0, tabla: '500, 300, 100 / 700,400,200 / 900,500 / 2.000' } });
  assert.equal(st.cfg.tabla, '500,300,100 / 700,400,200 / 900,500 / 2000');
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'cfg', cfg: { tabla: 'hola' } })).status, 400);
  st = await host('riders');
  const fan = (await srv.ok('GET', '/api/carrera')).horses.length && st.horses;
  assert.ok(fan);
  st = await host('open');
  assert.deepEqual(st.row, [500, 300, 100]);
  st = await host('go');
  await wait(1700);
  // El primero que llega a la meta (20 toques) gana: no hace falta el animador
  const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: st.horses[2].token, n: 21 });
  assert.equal(r.ok, true);
  st = await srv.ok('GET', '/api/carrera');
  assert.equal(st.phase, 'result');
  assert.equal(st.last.winner, 2);
  assert.equal(st.last.order[0].pts, 500);
  assert.equal(st.pilots.find((p) => p.horse === 2).pts, 500);
});

test('El Gran Premio: roces entre autos vecinos que van pegados y sin el letrero de la barra', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  await host('cfg', { cfg: { metaToques: 400, apuestaSeg: 0 } });
  let st = await host('riders'); const R = st.horses;
  st = await host('open'); st = await host('go');
  await wait(st.run.start - st.now + 3200);
  // N°1 y N°2 (carriles vecinos) corren lado a lado; los demás no tocan
  for (const n of [4, 8]) { await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0].token, n }); await srv.ok('POST', '/api/carrera/tap', { sid, token: R[1].token, n }); await wait(150); }
  await wait(400);
  st = await srv.ok('GET', '/api/carrera');
  assert.ok(st.run.roces.some((x) => x.a === 0 && x.b === 1), 'roce entre N°1 y N°2');
  assert.ok(!st.run.roces.some((x) => x.a >= 2), 'los que no corren no se rozan');
  assert.equal(st.run.say.text, '¡Roce entre N°1 y N°2!');
  // la barra a todo no sale en el relato (Cote: «Sácalo»)
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../carrera.js'), 'utf8');
  assert.ok(!/está a todo/.test(src) && !/lo empuja/.test(src));
  await host('stop');
});
