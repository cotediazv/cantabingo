// Bingo: al cambiar de juego sin confirmar al ganador, el bingo se cierra solo (Cote, 26 dic). Al volver al bingo se parte
// de cero, como un bingo nuevo: sin números, sin la figura anterior y eligiendo la figura otra vez.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });
const close = (sid) => srv.admin.post(`/api/sessions/${sid}/host/close`);
// Solo gana quien tiene el celular abierto: cada participante entra y deja abierta su conexión en vivo
const lives = [];
const enter = async (sid, name) => {
  const p = await srv.join(sid, name, 'PRUEBA');
  const l = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await l.next(); lives.push(l);
  return p;
};
const closeLives = async () => { while (lives.length) await lives.pop().close(); };
const host = (sid) => srv.admin.get(`/api/sessions/${sid}/host/state`);
// Saca números hasta n (con «Anda al público» después de los primeros 8)
const drawN = async (sid, n) => {
  for (let i = 0; i < n; i++) {
    if (i === 8) await srv.admin.post(`/api/sessions/${sid}/host/publico`);
    await srv.admin.post(`/api/sessions/${sid}/host/draw`, {});
  }
};

test('bingo a medio jugar: al pasar a otro juego se cierra y al volver parte de cero', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
  const p = await srv.join(sid);
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['lleno'] });
  await drawN(sid, 5);
  let st = await host(sid);
  assert.equal(st.started, true);
  assert.equal(st.drawn.length, 5);
  assert.deepEqual(st.patterns, ['lleno']);
  const round = st.round;
  assert.deepEqual(st.current, { game: 'bingo' });

  // El QR a pantalla completa es una pausa dentro del bingo: no lo cierra, y el número siguiente vuelve al bingo
  await srv.admin.post('/api/stage', { show: 'qr' });
  assert.equal((await host(sid)).drawn.length, 5);
  await srv.admin.post(`/api/sessions/${sid}/host/draw`, {});
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'bingo');
  assert.equal((await host(sid)).drawn.length, 6);

  // El animador elige otro juego (El Rosko) sin haber confirmado ganador: el bingo se cierra
  await srv.admin.post('/api/stage', { show: 'rueda' });
  st = await host(sid);
  assert.equal(st.started, false);
  assert.equal(st.drawn.length, 0);
  assert.equal(st.results.length, 0);
  assert.equal(st.winConfirmed, false);
  assert.equal(st.round, round + 1); // ronda nueva: los celulares borran sus marcas
  assert.deepEqual(st.patterns, ['linea']); // el selector vuelve a partir en «Línea (cualquiera)»
  assert.equal(st.current, null); // Juegos ya no ofrece «Volver al juego en curso» del bingo
  const info = await srv.admin.get(`/api/sessions/${sid}/host`);
  assert.equal(info.started, false); // el panel manda a elegir la figura (#/figura)
  assert.equal(info.roundOver, false);
  const phone = await srv.ok('GET', `/api/sessions/${sid}/state?token=${p.token}`);
  assert.equal(phone.drawn.length, 0);

  // Volver al bingo: sigue sin empezar hasta elegir la figura; se juega como un bingo nuevo
  await srv.admin.post('/api/stage', { show: 'bingo' });
  assert.equal((await host(sid)).started, false);
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['diagonal'] });
  st = await host(sid);
  assert.deepEqual(st.patterns, ['diagonal']);
  assert.equal(st.started, true);
  assert.equal(st.drawn.length, 0);
  await drawN(sid, 2);
  assert.equal((await host(sid)).drawn.length, 2);

  // Lo mismo con una actividad (Karaoke) o con el sorteo del juego siguiente
  await srv.admin.post('/api/stage', { show: 'karaoke' });
  assert.equal((await host(sid)).started, false);
  await closeLives();
  await close(sid);
});

test('bingo con ganador confirmado: cambiar de juego no lo borra (al volver se pasa a la ronda siguiente)', async () => {
  const { sid } = await srv.openRoom({ theme: 'frida', count: 2 });
  await enter(sid, 'ANA');
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
  await drawN(sid, 75);
  let st = await host(sid);
  assert.ok(st.results.some((r) => r.validated));
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  st = await host(sid);
  assert.equal(st.winConfirmed, true);
  const round = st.round;
  await srv.admin.post('/api/stage', { show: 'rueda' });
  st = await host(sid);
  assert.equal(st.winConfirmed, true);
  assert.equal(st.round, round);
  assert.equal(st.drawn.length, 75);
  assert.equal((await srv.admin.get(`/api/sessions/${sid}/host`)).roundOver, true); // backToBingo lleva a #/ronda
  await closeLives();
  await close(sid);
});

test('desempate del bingo: la tómbola del desempate no cierra el bingo', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 2 });
  await enter(sid, 'ANA');
  await enter(sid, 'LUIS');
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
  await drawN(sid, 75);
  let st = await host(sid);
  assert.ok(new Set(st.results.filter((r) => r.validated).map((r) => r.cardNo)).size >= 2);
  const { winner } = await srv.admin.post('/api/raffle/tiebreak', { sid });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'sorteo');
  st = await host(sid);
  assert.equal(st.drawn.length, 75); // sigue el mismo bingo
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  st = await host(sid);
  assert.equal(st.winConfirmed, true);
  assert.equal(st.results.find((r) => r.confirmed).name, winner);
  await closeLives();
  await close(sid);
});
