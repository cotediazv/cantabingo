// «El Gran Premio» (antes «La carrera de caballos»; versión de prueba, 12 dic; reglas de la lámina del 13 dic): pilotos,
// equipos (se pueden cambiar entre carreras), la barra según el tamaño del equipo, los pilotos sin puntos, el público
// suma solo con el podio final (1.º 400, 2.º 250, 3.º 100; todos parten con 0), la largada en el orden de llegada desde
// la 2.ª carrera, el podio, el piloto campeón y el ganador del público (si empatan, el Gran Premio Final desde el celular).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let sid = '';

const okAll = async (host) => { let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse }); return st; }; // los pilotos confirman (Cote, 13 dic)
test('El Gran Premio: equipos repartidos por la Sala, barra, puntos por lugar, piloto campeón y ganador del público', async () => {
  ({ sid } = await srv.openRoom({ theme: 'kennedy', count: 20 }));
  const people = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS']) people.push(await srv.join(sid, n, 'PRUEBA'));
  // Todos con la sala abierta en el celular (la conexión en vivo: cuentan como conectados)
  const conns = people.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`));
  await Promise.all(conns.map((c) => c.next()));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  const team = (p, horse) => srv.call('POST', '/api/carrera/team', { sid, token: p.token, horse });
  const me = async (p) => (await srv.ok('GET', `/api/carrera?token=${p.token}`)).me;
  const teams = async () => (await srv.admin.get('/api/carrera/host')).teams;
  const sizes = (tm, alive) => alive.map((h) => Object.values(tm).filter((x) => x === h).length);
  let st = await host('new');
  assert.equal(st.phase, 'lobby');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'carrera');
  assert.equal((await team(people[0], 0)).status, 409); // ya no se elige equipo
  await srv.ok('POST', '/api/carrera/vol', { sid, token: people[6].token }); // Gabi pide ser piloto
  let cf = await host('cfg', { cfg: { metaToques: 400, desempateToques: 10 } });
  assert.equal(cf.cfg.apuestaSeg, 0, 'sin reloj para elegir equipo: larga el animador (Cote, 13 dic)');
  assert.equal(cf.cfg.largadaToques, 6); assert.equal(cf.cfg.ventajaSeg, 0); assert.equal(cf.cfg.tabla, '400,250,100');
  cf = await host('cfg', { cfg: { largadaToques: 1 } }); // 1 toque por puesto: no da vuelta el orden de esta prueba
  assert.equal((await me(people[0])).pts, 0);
  assert.equal((await me(people[0])).team, null, 'sin pilotos todavía no hay equipos');
  st = await host('riders');
  assert.equal(st.horses.length, 5);
  assert.ok(st.horses.some((h) => h.name.startsWith('GABI')), 'quien pidió ser piloto entra primero');
  assert.deepEqual(st.horses.map((h) => h.hname), ['Equipo Rojo', 'Equipo Celeste', 'Equipo Verde', 'Equipo Amarillo', 'Equipo Morado']);
  const R = st.horses.map((h) => ({ horse: h.horse, token: h.token }));
  const riderTok = new Set(R.map((r) => r.token));
  const fans = people.filter((p) => !riderTok.has(p.token));
  assert.equal(fans.length, 7);
  // Apenas hay pilotos, la Sala reparte al público conectado, parejo (7 personas en 5 equipos: 2, 2, 1, 1, 1)
  let tm = await teams();
  assert.ok(fans.every((p) => tm[p.token] != null), 'todo el público tiene equipo');
  assert.ok(R.every((r) => tm[r.token] == null), 'los pilotos no son parte del público');
  assert.deepEqual(sizes(tm, [0, 1, 2, 3, 4]), [2, 2, 1, 1, 1]);
  assert.deepEqual(st.horses.map((h) => h.nb), [2, 2, 1, 1, 1], '«Lo apoyan N» no sale en 0');
  assert.equal((await me(fans[0])).team, tm[fans[0].token], 'el celular sabe su equipo');
  assert.equal((await team(people.find((p) => p.token === R[0].token), 1)).status, 409);
  // Los pilotos confirman en su celular («Sí, quiero»; Cote, 13 dic); sin todos confirmados no se abre la carrera
  assert.ok(st.horses.every((h) => h.ok === false));
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'open' })).status, 409);
  assert.equal((await srv.ok('GET', `/api/carrera?token=${R[0].token}`)).me.rider.ok, false);
  assert.equal((await srv.call('POST', '/api/carrera/ok', { sid, token: fans[0].token, yes: true })).status, 409, 'solo los pilotos confirman');
  await srv.ok('POST', '/api/carrera/ok', { sid, token: R[0].token, yes: true });
  assert.equal((await srv.ok('GET', `/api/carrera?token=${R[0].token}`)).me.rider.ok, true);
  for (const r of R.slice(1)) st = await host('confirm', { horse: r.horse }); // o a mano desde el panel
  assert.ok(st.horses.every((h) => h.ok));
  st = await host('open');
  assert.equal(st.phase, 'bets');
  assert.equal(st.betsUntil, 0, 'sin reloj');
  assert.equal(st.races, 3); // 5 → 4 → 3: la final la corren 3 pilotos (Cote por Code 0, 13 dic)
  assert.deepEqual(st.row, [400, 250, 100]); // cada carrera da puntos (Cote por Duet, 19 dic: «Cada carrera ellos suman»; antes, solo la final)
  assert.ok(st.horses.every((h) => h.lar === 0 && h.adv === 0), 'en la 1.ª largan todos juntos');
  assert.equal((await team(fans[0], 3)).status, 409, 'no se cambia de equipo');
  // Llega tarde, antes de largar: al abrir el juego en su celular queda en uno de los equipos más chicos (el Verde, N°3)
  const late1 = await srv.join(sid, 'MARA', 'PRUEBA');
  assert.equal((await me(late1)).team, 2);
  const exp = Object.fromEntries([...fans, late1].map((p) => [p.token, 0])); // Cote: «todos deberían partir con cero puntos»
  const tapsOf = {}; // toques acumulados de cada persona en la carrera
  const tap = async (tok, n) => { tapsOf[tok] = (tapsOf[tok] || 0) + n; return srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n: tapsOf[tok] }); };
  // Corre una carrera con el orden de llegada pedido (de primero a último) y la termina el animador
  let prevOrder = null; let raced = {};
  const race = async (order, during) => {
    st = await host('go');
    assert.equal(st.phase, 'race');
    assert.equal(st.run.early, null, 'ya nadie parte antes por tiempo');
    // La largada (Cote, 13 dic): en la 1.ª, todos juntos; desde la 2.ª, en el orden en que llegaron (mejor lugar, más adelante)
    if (prevOrder == null) { assert.ok(st.horses.every((h) => h.adv === 0)); assert.equal(st.run.say.text, '¡Y largaron!'); } else {
      const grid = prevOrder.filter((h) => order.includes(h));
      grid.forEach((h, i) => { const x = st.horses.find((y) => y.horse === h); assert.equal(x.lar, i + 1, `N°${h + 1} larga ${i + 1}.º`); assert.equal(x.adv, grid.length - 1 - i); assert.equal(x.d, grid.length - 1 - i, 'en la pista, más adelante'); });
      assert.equal(st.run.say.text, '¡Largan en el orden en que llegaron!');
    }
    await wait(Math.max(0, st.run.start - st.now) + 1300);
    prevOrder = order;
    for (const k of Object.keys(tapsOf)) delete tapsOf[k];
    if (during) await during();
    const base = [15, 12, 9, 6, 3];
    for (let i = 0; i < order.length; i++) await tap(R[order[i]].token, base[i]);
    st = await srv.ok('GET', `/api/carrera?token=${fans[0].token}`);
    assert.deepEqual(st.horses.filter((h) => !h.out).sort((a, b) => b.d - a.d).map((h) => h.horse), order, 'el orden en la pista');
    raced = await teams(); // con quién corrió cada persona en esta carrera
    st = await host('stop');
    return st;
  };
  const score = (order, row) => { for (const [t, h] of Object.entries(raced)) { const i = order.indexOf(h); if (i >= 0 && row[i] && exp[t] != null) exp[t] += row[i]; } };
  const checkAll = async () => { for (const t of Object.keys(exp)) assert.equal((await srv.ok('GET', `/api/carrera?token=${t}`)).me.pts, exp[t], `puntos de ${t}`); };
  let late2 = null;

  // ---- Carrera 1: llegan N°1, N°2, N°3, N°4, N°5 (sale el N°5)
  tm = await teams();
  const solo = fans.find((p) => tm[p.token] === 3); // el Amarillo (N°4) tiene 1 persona
  const duo = fans.find((p) => tm[p.token] === 0); // el Rojo (N°1) tiene 2
  st = await race([0, 1, 2, 3, 4], async () => {
    // La barra se mide contra el tamaño del equipo
    await tap(solo.token, 22); // 22 toques en la ventana de 2 s: 11 por segundo, sobre los 10 que llenan la barra
    await tap(duo.token, 6); // 6 toques en 1,3 s: unos 4,6 por segundo, la mitad de lo que necesita un equipo de 2
    const s1 = await srv.ok('GET', `/api/carrera?token=${duo.token}`);
    const h0 = s1.horses.find((h) => h.horse === 0); const h3 = s1.horses.find((h) => h.horse === 3);
    assert.equal(h3.barra, 25, `equipo de 1 a todo (${h3.barra})`);
    assert.ok(h0.barra > 0 && h0.barra < 25, `equipo de 2 con uno solo tocando (${h0.barra})`);
    assert.equal(h0.sup, 2);
    // Llega tarde, en plena carrera: al tocar queda en uno de los equipos más chicos (el Amarillo, N°4: los demás ya tienen 2)
    late2 = await srv.join(sid, 'NICO', 'PRUEBA'); exp[late2.token] = 0;
    const j = await srv.ok('POST', '/api/carrera/tap', { sid, token: late2.token, n: 0 });
    assert.equal(j.horse, 3);
  });
  assert.equal(st.phase, 'result');
  assert.deepEqual(st.last.order.map((o) => o.horse), [0, 1, 2, 3, 4]);
  assert.deepEqual(st.last.order.map((o) => o.pts), [400, 250, 100, 0, 0]);
  assert.equal(st.last.order[0].team, 2); // las 2 personas del N°1
  assert.equal(st.last.out, 4);
  score([0, 1, 2, 3, 4], [400, 250, 100]);
  await checkAll();
  const outFan = fans.find((p) => raced[p.token] === 4);
  const m4 = await me(outFan);
  assert.equal(m4.team, null); assert.ok(m4.lost, 'su equipo quedó fuera'); assert.equal(m4.won, 0);
  assert.equal((await me(duo)).won, 400, 'su equipo ganó la carrera: +400');
  assert.equal((await me(duo)).lastTeam, 0);

  // ---- Carrera 2: al abrirla, la gente del equipo eliminado se reparte, parejo; llegan N°4, N°3, N°2, N°1 (sale el N°1)
  st = await host('open');
  assert.deepEqual(st.row, [400, 250, 100]);
  tm = await teams();
  assert.ok([0, 1, 2, 3].includes(tm[outFan.token]), 'el del equipo eliminado ya tiene otro');
  const sz = sizes(tm, [0, 1, 2, 3]);
  assert.ok(Math.max(...sz) - Math.min(...sz) <= 1, `equipos parejos (${sz})`);
  assert.equal(Object.keys(tm).length, 10, 'todo el público sigue en un equipo, y el piloto eliminado pasa al público');
  assert.ok([0, 1, 2, 3].includes(tm[R[4].token]));
  st = await race([3, 2, 1, 0]);
  score([3, 2, 1, 0], [400, 250, 100]);
  await checkAll();

  // ---- La final, de 3 pilotos: llegan N°3, N°4, N°2 (nadie se elimina: es el podio)
  st = await host('open');
  assert.equal(st.race, 3);
  assert.deepEqual(st.row, [400, 250, 100]); // el podio de la final (Cote, 13 dic)
  tm = await teams();
  assert.ok(Object.values(tm).every((h) => [1, 2, 3].includes(h)), 'todos en los 3 que siguen');
  st = await race([2, 3, 1]);
  assert.equal(st.phase, 'done');
  assert.deepEqual(st.last.order.map((o) => o.pts), [400, 250, 100]);
  assert.equal(st.last.out, null);
  score([2, 3, 1], [400, 250, 100]);
  await checkAll();
  // El piloto campeón: el que gana la final. Los pilotos no suman puntos (Cote, 13 dic: «simplemente van pasando etapas»)
  assert.equal(st.champion.horse, 2);
  assert.ok(st.pilots.every((p) => p.pts === 0));
  // Primero el podio (Cote: «una escalerita con el primer lugar al medio»): el orden de llegada de la final
  // (Cote por Code 0, 13 dic); el ganador del público todavía no se conoce
  assert.equal(st.reveal, 'podio');
  assert.deepEqual(st.podium.map((p) => [p.pos, p.horse]), [[1, 2], [2, 3], [3, 1]]);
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
    const outsider = all.find((x) => x.pts < max);
    if (outsider) assert.equal((await srv.ok('POST', '/api/carrera/tap', { sid, token: outsider.token, n: 5 })).ok, false, 'solo corren los empatados');
    assert.ok((await srv.ok('GET', `/api/carrera?token=${tied[0].token}`)).me.tb, 'su celular sabe que corre el desempate');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'publico' })).status, 409);
    assert.equal(st.tb.wait, true, 'primero se explica el desempate');
    st = await host('tbgo'); // larga con el botón
    await wait(st.tb.start - st.now + 800);
    await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[1].token, n: 4 });
    const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[0].token, n: 10 });
    assert.equal(r.winner, true);
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.reveal, 'publico');
    assert.equal(st.best.name, tied[0].name);
    assert.match(st.best.why, /ganó el Gran Premio Final/);
    assert.equal(st.tb.winner, tied[0].name);
  } else {
    assert.equal(st.reveal, 'publico');
    assert.equal(st.best.name, tied[0].name);
  }
  assert.equal(st.best.pts, max);
  assert.ok(st.top[0].pts === max);
  const bestTok = all.find((x) => x.name === st.best.name).token;
  assert.ok((await srv.ok('GET', `/api/carrera?token=${bestTok}`)).me.best, 'su celular le dice que ganó');
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'publico' })).status, 409);
  // Terminado: no hay equipo y no se puede abrir otra carrera
  assert.equal((await team(fans[2], 3)).status, 409);
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'open' })).status, 409);
  for (const c of conns) await c.close();
});

test('El Gran Premio: la tabla de puntos se cambia en el panel y la carrera termina sola en la meta', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  let st = await host('cfg', { cfg: { metaToques: 20, apuestaSeg: 0, topePiloto: 0, tabla: '500, 300, 100 / 700,400,200 / 2.000' } });
  assert.equal(st.cfg.tabla, '500,300,100 / 700,400,200 / 2000');
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'cfg', cfg: { tabla: 'hola' } })).status, 400);
  st = await okAll(host);
  const fan = (await srv.ok('GET', '/api/carrera')).horses.length && st.horses;
  assert.ok(fan);
  st = await host('open');
  assert.deepEqual(st.row, [500, 300, 100]);
  st = await host('go');
  await wait(1700);
  // El primero que llega a la meta (20 toques) gana, pero la carrera sigue hasta que cruza el penúltimo (Cote, 13 dic)
  const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: st.horses[2].token, n: 21 });
  assert.equal(r.ok, true);
  assert.equal((await srv.ok('GET', '/api/carrera')).phase, 'race', 'con solo el primero en la meta, siguen corriendo');
  for (const i of [0, 4]) { await srv.ok('POST', '/api/carrera/tap', { sid, token: st.horses[i].token, n: 25 }); await wait(30); }
  assert.equal((await srv.ok('GET', '/api/carrera')).phase, 'race');
  await srv.ok('POST', '/api/carrera/tap', { sid, token: st.horses[1].token, n: 21 }); // el penúltimo cruza: termina
  st = await srv.ok('GET', '/api/carrera');
  assert.equal(st.phase, 'result');
  assert.equal(st.last.winner, 2);
  assert.equal(st.last.order[0].pts, 500);
  assert.deepEqual(st.last.order.map((o) => o.horse), [2, 0, 4, 1, 3], 'el orden es el de llegada a la meta (aunque después tocaran más)');
  assert.equal(st.last.out, 3);
  assert.equal(st.pilots.find((p) => p.horse === 2).pts, 0); // los pilotos no suman
});

test('El Gran Premio: roces entre autos vecinos que van pegados y sin el letrero de la barra', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  await host('cfg', { cfg: { metaToques: 400, apuestaSeg: 0, baseToques: 0 } }); // sin la velocidad base: los que no tocan quedan quietos
  let st = await okAll(host); const R = st.horses;
  st = await host('open'); st = await host('go');
  await wait(st.run.start - st.now + 3200);
  // N°1 y N°2 (carriles vecinos) corren lado a lado; los demás no tocan
  for (const n of [4, 8]) { await srv.ok('POST', '/api/carrera/tap', { sid, token: R[0].token, n }); await srv.ok('POST', '/api/carrera/tap', { sid, token: R[1].token, n }); await wait(150); }
  await wait(400);
  st = await srv.ok('GET', '/api/carrera');
  assert.ok(st.run.roces.some((x) => x.a === 0 && x.b === 1), 'roce entre N°1 y N°2');
  assert.ok(!st.run.roces.some((x) => x.a >= 2), 'los que no corren no se rozan');
  assert.equal(st.run.say.text, '¡Roce entre Equipo Rojo y Equipo Celeste!');
  // la barra a todo no sale en el relato (Cote: «Sácalo»)
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../carrera.js'), 'utf8');
  assert.ok(!/está a todo/.test(src) && !/lo empuja/.test(src));
  await host('stop');
});

test('El Gran Premio: el piloto sorteado que dice «No, gracias» sale y se sortea otro (y no vuelve a salir)', async () => {
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  let st = await host('riders');
  const no = st.horses[2].token;
  await srv.ok('POST', '/api/carrera/ok', { sid, token: no, yes: false });
  st = await host('cfg', { cfg: {} }); // el estado del panel
  assert.notEqual(st.horses[2].token, no, 'otro piloto en su lugar');
  assert.equal(st.horses[2].ok, false, 'el nuevo también tiene que confirmar');
  assert.ok(!st.horses.some((h) => h.token === no));
  for (let i = 0; i < 6; i++) { st = await host('swap', { horse: 2 }); assert.notEqual(st.horses[2].token, no, 'quien dijo que no, no vuelve a salir'); }
  await host('new');
});
