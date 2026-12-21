// El Gran Premio (Cote, 12 dic): todos parten con 0 puntos; al final, el podio con la copa (1.º al medio, 2.º y 3.º);
// después el ganador del público y, si empatan, una carrera de desempate entre los empatados desde su celular.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const okAll = async (host) => { let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse }); return st; }; // los pilotos confirman (Cote, 13 dic)
test('El Gran Premio: podio, empate del público y el animador corta el desempate', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
  const people = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE', 'KATI', 'LUIS', 'MARA', 'NICO', 'OLGA']) people.push(await srv.join(sid, n, 'PRUEBA'));
  const conns = people.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); // con la sala abierta en el celular
  await Promise.all(conns.map((c) => c.next()));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new');
  await host('cfg', { cfg: { metaToques: 400, desempateToques: 10, largadaToques: 1, tabla: '0 / 0 / 400,250,100' } }); // la tabla de antes (solo la final): así empatan
  let st = await okAll(host);
  const R = st.horses.map((h) => h.token);
  const fans = people.filter((p) => !R.includes(p.token));
  assert.equal(fans.length, 10);
  for (const p of fans) assert.equal((await srv.ok('GET', `/api/carrera?token=${p.token}`)).me.pts, 0, 'parte con 0 puntos');
  // La Sala reparte los equipos (Cote, 13 dic): 10 personas, 2 por equipo; nadie elige
  assert.deepEqual(st.horses.map((h) => h.nb), [2, 2, 2, 2, 2]);
  assert.equal((await srv.call('POST', '/api/carrera/team', { sid, token: fans[0].token, horse: 0 })).status, 409);
  let taps = {}; // los toques de cada carrera (el celular manda la cuenta de esa carrera)
  const race = async (order) => {
    taps = {}; st = await host('open');
    st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 1200);
    for (const [i, h] of order.entries()) { taps[R[h]] = (taps[R[h]] || 0) + (order.length - i) * 3; await srv.ok('POST', '/api/carrera/tap', { sid, token: R[h], n: taps[R[h]] }); }
    return host('stop');
  };
  st = await race([0, 1, 2, 3, 4]);
  // el eliminado: el último, con la hora para la pantalla completa
  assert.equal(st.last.out, 4); assert.ok(st.last.at > 0);
  // la largada siguiente: en el orden en que llegaron (Cote, 13 dic), lo dicen las tarjetas («Larga 1.º»)
  st = await host('open'); assert.equal(st.phase, 'bets');
  assert.deepEqual(st.horses.filter((h) => !h.out).map((h) => [h.horse, h.lar, h.adv]), [[0, 1, 3], [1, 2, 2], [2, 3, 1], [3, 4, 0]]);
  taps = {}; st = await host('go'); assert.equal(st.run.early, null);
  await wait(Math.max(0, st.run.start - st.now) + 1200);
  for (const [i, h] of [0, 1, 2, 3].entries()) { taps[R[h]] = (taps[R[h]] || 0) + (4 - i) * 3; await srv.ok('POST', '/api/carrera/tap', { sid, token: R[h], n: taps[R[h]] }); }
  st = await host('stop'); assert.equal(st.last.out, 3);
  // La final la corren 3 pilotos (Cote por Code 0, 13 dic: 5 → 4 → 3) y nadie se elimina: es el podio
  assert.equal(st.races, 3);
  st = await race([1, 0, 2]);
  assert.equal(st.phase, 'done'); assert.equal(st.last.final, true); assert.equal(st.last.out, null);
  assert.equal(st.reveal, 'podio');
  assert.deepEqual(st.podium.map((p) => p.horse), [1, 0, 2], 'el podio es el orden de llegada de la final');
  assert.equal(st.best, null);
  // los del equipo campeón empatan en 400: carrera de desempate
  const champ = st.all.filter((x) => x.pts === 400);
  assert.ok(champ.length >= 2, `empatan los del equipo campeón (${champ.length})`);
  const tied = champ.map((x) => people.find((p) => p.token === x.token));
  st = await host('publico');
  assert.equal(st.reveal, 'tb'); assert.equal(st.tb.n, tied.length);
  const ph = (await srv.ok('GET', `/api/carrera?token=${tied[0].token}`));
  assert.ok(ph.me.tb); assert.equal(ph.me.best, false); assert.equal(ph.top.length, 0);
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'tbstop' })).status, 409, 'antes de largar, no');
  // primero la explicación: no larga hasta «Largar el desempate» (Cote, 13 dic)
  assert.equal(st.tb.wait, true); assert.equal(st.tb.live, false);
  await wait(400);
  assert.equal((await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[0].token, n: 3 })).ok, false, 'mientras se explica, no cuentan los toques');
  st = await host('tbgo'); assert.equal(st.tb.wait, false);
  assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'tbgo' })).status, 409, 'no larga dos veces');
  assert.ok(st.tb.all.every((x) => x.f && !/\s/.test(x.f)), 'cada auto con el nombre, sin apellido');
  await wait(st.tb.start - st.now + 400);
  await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[0].token, n: 3 });
  await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[1].token, n: 5 });
  const vel = (await srv.admin.get('/api/carrera/host')).tb.all; // la velocidad de cada auto, para que se mueva fluido
  assert.ok(vel.every((x) => typeof x.v === 'number') && vel.find((x) => x.taps === 5).v > 0, 'velocidad de los autos del desempate');
  st = await host('tbstop');
  assert.equal(st.reveal, 'publico');
  assert.equal(st.best.name, tied[1].name, 'gana quien tocó más');
  assert.match(st.best.why, new RegExp(`Empate en 400 puntos entre ${tied.length} personas: ganó el Gran Premio Final`));
  const mine = await srv.ok('GET', `/api/carrera?token=${tied[1].token}`);
  assert.equal(mine.me.best, true); assert.ok(mine.top.length > 0);
  // ya terminó: no hay más desempate
  assert.equal((await srv.ok('POST', '/api/carrera/tap', { sid, token: tied[0].token, n: 9 })).ok, false);
  for (const c of conns) await c.close();
});

test('El Gran Premio: un juego guardado con las reglas del 12 dic pasa a las del 13 dic', async () => {
  const old = await startServer({ data: { projects: {}, sessions: {}, carrera: { tb3: true, rev: 1, gen: 1, phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, team: {}, results: [], cfg: { tabla: '300,200,100 / 400,250,100 / 600,300 / 1000', ventajaSeg: 2, metaToques: 400, apuestaSeg: 30 } } } });
  try {
    const st = await old.admin.get('/api/carrera/host');
    assert.equal(st.cfg.tabla, '400,250,100');
    assert.equal(st.cfg.ventajaSeg, 0); assert.equal(st.cfg.largadaToques, 6);
    assert.equal(st.cfg.apuestaSeg, 0, 'sin los 30 s para elegir equipo (la Sala los reparte; Cote, 13 dic)');
    assert.equal(st.cfg.metaToques, 750, 'largo 750 (Cote por Duet, 19 dic)'); assert.equal(st.cfg.vueltas, 3, 'Cote por Duet, 19 dic: «Prefiero que sean tres vueltas»'); assert.equal(st.cfg.topePiloto, 0); assert.equal(st.cfg.baseToques, 3); assert.equal(st.cfg.turbosPorCarrera, 0);
  } finally { await old.stop(); }
});
