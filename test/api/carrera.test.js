// «El Gran Premio» (antes «La carrera de caballos»; versión de prueba, 12 dic): pilotos, apuestas, toques, la barra, sin reloj (gana el primero
// que llega a la meta), reparto del pozo, ventaja y campeón.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('La carrera de caballos: jinetes, apuestas, carrera, pozo, ventaja y campeón', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
  const people = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO']) people.push(await srv.join(sid, n, 'PRUEBA'));
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  let st = await host('new');
  assert.equal(st.phase, 'lobby');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'carrera');
  await srv.ok('POST', '/api/carrera/vol', { sid, token: people[6].token }); // Gabi pide ser jinete
  await host('cfg', { cfg: { metaToques: 20, apuestaSeg: 0 } });
  st = await host('riders');
  assert.equal(st.horses.length, 5);
  assert.ok(st.horses.some((h) => h.name.startsWith('GABI')), 'quien pidió ser jinete entra primero');
  const riderTok = new Set(st.horses.map((h) => h.token));
  const fans = people.filter((p) => !riderTok.has(p.token));
  assert.equal(fans.length, 3);
  const [x, y, z] = fans; // z no apuesta: alienta a un caballo
  const r0 = st.horses[0]; const r1 = st.horses[1];
  // Antes de abrir las apuestas no se apuesta
  assert.equal((await srv.call('POST', '/api/carrera/bet', { sid, token: x.token, horse: 0, amt: 100 })).status, 409);
  st = await host('open');
  assert.equal(st.phase, 'bets');
  assert.equal(st.races, 4);
  assert.equal((await srv.call('POST', '/api/carrera/bet', { sid, token: r0.token, horse: 0, amt: 100 })).status, 409); // el jinete no apuesta
  assert.equal((await srv.call('POST', '/api/carrera/bet', { sid, token: x.token, horse: 0, amt: 1001 })).status, 400); // no tiene tanto
  assert.equal((await srv.call('POST', '/api/carrera/bet', { sid, token: 'nadie', horse: 0, amt: 10 })).status, 403);
  await srv.ok('POST', '/api/carrera/bet', { sid, token: x.token, horse: 1, amt: 300 });
  const changed = await srv.ok('POST', '/api/carrera/bet', { sid, token: x.token, horse: r0.horse, amt: 600 }); // cambia su apuesta
  assert.equal(changed.coins, 400);
  await srv.ok('POST', '/api/carrera/bet', { sid, token: y.token, horse: r1.horse, amt: 400 });
  st = await host('go');
  assert.equal(st.phase, 'race');
  await wait(900);
  // Toques: el servidor no acepta más de lo que un dedo puede tocar
  const t0 = await srv.ok('POST', '/api/carrera/tap', { sid, token: r0.token, n: 500 });
  assert.ok(t0.taps < 30, `tope de toques (${t0.taps})`);
  await srv.ok('POST', '/api/carrera/tap', { sid, token: r1.token, n: 4 });
  // Sin reloj: mientras nadie llega a la meta, la carrera sigue
  await wait(400);
  st = await srv.ok('GET', `/api/carrera?token=${x.token}`);
  assert.equal(st.phase, 'race');
  assert.equal(st.run.fin, 0);
  // La barra: los que le apostaron tocan y le dan potencia a su jinete (hasta 25 %)
  await srv.ok('POST', '/api/carrera/tap', { sid, token: x.token, n: 18 });
  const zz = await srv.ok('POST', '/api/carrera/tap', { sid, token: z.token, n: 0, horse: r1.horse }); // elige a quién alentar
  assert.equal(zz.horse, r1.horse);
  await srv.ok('POST', '/api/carrera/tap', { sid, token: y.token, n: 6 }); // el equipo de r1 son 2 (y apostó, z alienta): toca uno solo
  st = await srv.ok('GET', `/api/carrera?token=${z.token}`);
  const h0 = st.horses.find((h) => h.horse === r0.horse);
  assert.ok(h0.barra > 0 && h0.barra <= 25, `barra (${h0.barra})`);
  // La barra se mide contra el tamaño del equipo: uno solo tocando rápido llena la de un equipo de 1,
  // pero en un equipo de 2 solo aporta su parte
  assert.equal(h0.barra, 25, `equipo de 1 a todo (${h0.barra})`);
  const h1 = st.horses.find((h) => h.horse === r1.horse);
  assert.ok(h1.barra > 0 && h1.barra < 25, `equipo de 2 con uno solo tocando (${h1.barra})`);
  assert.ok(h0.v > 0, 'velocidad para mover el auto suave');
  assert.ok(h0.tps > 0, 'toques por segundo del jinete');
  assert.equal(st.me.sup, r1.horse);
  assert.equal(st.horses.find((h) => h.horse === r1.horse).sup, 2); // y apostó y z alienta
  // El jinete llega a la meta: termina al tiro
  await srv.ok('POST', '/api/carrera/tap', { sid, token: r0.token, n: 40 });
  st = await srv.ok('GET', `/api/carrera?token=${x.token}`);
  assert.equal(st.phase, 'result');
  assert.equal(st.last.winner, r0.horse);
  assert.equal(st.last.pot, 1000);
  assert.equal(st.last.jinete, 100); // 10 % para el jinete
  assert.equal(st.last.share, 900); // el 90 % para los que le apostaron
  assert.equal(st.me.coins, 400 + 900);
  assert.equal(st.me.won, 900);
  assert.equal((await srv.ok('GET', `/api/carrera?token=${y.token}`)).me.coins, 600);
  assert.equal(st.horses.filter((h) => h.out).length, 1); // el último queda fuera
  assert.ok(st.horses.find((h) => h.horse === r0.horse).adv > 0, 'lo del jinete pasa a ventaja');
  assert.equal((await srv.ok('GET', `/api/sessions/${sid}/state`)).stage, 'carrera');
  // Las demás carreras, hasta la final de 2
  for (let race = 2; race <= 4; race++) {
    st = await host('open');
    assert.equal(st.race, race);
    if (race === 4) await srv.ok('POST', '/api/carrera/bet', { sid, token: y.token, horse: st.horses.find((h) => !h.out && h.horse !== r0.horse).horse, amt: 600 });
    await host('go');
    await wait(400);
    const lead = st.horses.find((h) => !h.out);
    await srv.ok('POST', '/api/carrera/tap', { sid, token: lead.token, n: 5 });
    st = await host('stop'); // el animador la termina con el orden de ese momento
    assert.ok(st.phase === 'result' || st.phase === 'done');
    assert.equal(st.last.winner, lead.horse);
  }
  st = await srv.ok('GET', `/api/carrera?token=${y.token}`);
  assert.equal(st.phase, 'done');
  assert.ok(st.champion && st.champion.name);
  assert.equal(st.horses.filter((h) => !h.out).length, 1);
  assert.equal(st.best.name.startsWith('ANA') || st.best.name.startsWith('BETO') || st.best.name.length > 0, true);
  assert.equal((await srv.ok('GET', `/api/sessions/${sid}/state`)).stageDone, true);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
});
