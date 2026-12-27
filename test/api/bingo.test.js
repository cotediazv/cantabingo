// Bingo: al cambiar a otro JUEGO sin confirmar al ganador, el bingo se cierra solo (Cote, 26 dic; ajustado tras el consejo).
// Al volver al bingo se parte de cero, como un bingo nuevo: sin números, sin la figura anterior y eligiendo la figura otra
// vez. Las pantallas que no son juego (QR, Instagram, Show, Nada, Karaoke) y abrir el panel de un juego no lo cierran; el
// karaoke automático del jueves espera a que el bingo tenga ganador confirmado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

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

  // Las pantallas que no son juego no lo cierran: QR, Instagram (también «📸 Redes sociales»), Show, Nada y Karaoke
  for (const show of ['qr', 'insta', 'show', 'none', 'karaoke']) {
    await srv.admin.post('/api/stage', { show });
    st = await host(sid);
    assert.equal(st.drawn.length, 5, show);
    assert.equal(st.round, round, show);
  }
  // Abrir el panel de un juego (pone su pantalla) tampoco: El Festival / El objeto, el sorteo de concursantes, El último en
  // pie y el Grand Prix
  await srv.admin.post('/api/stage', { show: 'voto', abrir: true });
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  await srv.admin.post('/api/enpie/host', { action: 'new', abrir: true });
  await srv.admin.post('/api/carrera/host', { action: 'new', abrir: true });
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'carrera');
  st = await host(sid);
  assert.equal(st.drawn.length, 5);
  assert.equal(st.started, true); // el bingo sigue guardado tal cual
  // El número siguiente vuelve al bingo, con la misma figura y los mismos números
  await srv.admin.post('/api/stage', { show: 'qr' });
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

  // Un paso hecho a propósito en otro juego también lo cierra (aunque su pantalla ya estuviera puesta al abrir el panel)
  await srv.admin.post('/api/stage', { show: 'voto', abrir: true });
  assert.equal((await host(sid)).drawn.length, 2);
  await srv.admin.post('/api/enpie/host', { action: 'new' });
  assert.equal((await host(sid)).started, false);
  await closeLives();
  await close(sid);
});

test('Grand Prix: abrir su panel (partida nueva) no cierra el bingo; un paso hecho a propósito sí', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
  await drawN(sid, 3);
  await srv.admin.post('/api/carrera/host', { action: 'new' }); // lo que hace el panel al abrirse
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'carrera');
  assert.equal((await host(sid)).drawn.length, 3);
  try {
    // un paso que el servidor rechaza no cuenta
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'open' })).status, 409);
    assert.equal((await host(sid)).drawn.length, 3);
    // un paso que resulta (la configuración de la carrera) sí lo cierra
    const r = await srv.admin.call('POST', '/api/carrera/host', { action: 'cfg', cfg: { largadaToques: 6 } });
    assert.ok(r.status < 300, JSON.stringify(r.body));
    const st = await host(sid);
    assert.equal(st.started, false);
    assert.equal(st.drawn.length, 0);
  } finally { await close(sid); }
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

test('jueves en Kennedy: el karaoke automático de las 21:45 espera a que el bingo tenga ganador confirmado', async () => {
  const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(500); } };
  const k = await startServer({ env: { KRB_FECHA: '2026-11-26T21:44:50-03:00' } });
  const ls = [];
  try {
    const cur = await until(async () => (await k.ok('GET', '/api/current')).sessions[0], 8000);
    const sid = cur.id;
    const p = await k.join(sid, 'ANA', 'PRUEBA');
    const l = k.sse(`/api/sessions/${sid}/events?token=${p.token}`); await l.next(); ls.push(l);
    await k.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
    await k.admin.post(`/api/sessions/${sid}/host/draw`, {});
    // Pasan las 21:45 (el reloj revisa cada 20 s): con el bingo a medias la pantalla sigue en el bingo
    await sleep(42000);
    assert.equal((await k.ok('GET', '/api/stage')).show, 'bingo');
    // Con el ganador confirmado, pasa sola a Karaoke
    for (let i = 1; i < 75; i++) {
      if (i === 8) await k.admin.post(`/api/sessions/${sid}/host/publico`);
      await k.admin.post(`/api/sessions/${sid}/host/draw`, {});
    }
    await k.admin.post(`/api/sessions/${sid}/host/confirmwin`);
    const show = await until(async () => ((await k.ok('GET', '/api/stage')).show === 'karaoke' ? 'karaoke' : ''), 25000);
    assert.equal(show, 'karaoke');
  } finally { for (const l of ls) await l.close(); await k.stop(); }
});

test('jueves en Kennedy: un bingo a medias que quedó detrás de otra pantalla no detiene el karaoke de las 21:45', async () => {
  const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await sleep(500); } };
  const k = await startServer({ env: { KRB_FECHA: '2026-11-26T21:44:50-03:00' } });
  try {
    const cur = await until(async () => (await k.ok('GET', '/api/current')).sessions[0], 8000);
    const sid = cur.id;
    await k.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
    await k.admin.post('/api/stage', { show: 'show' }); // se eligió la figura y después se puso el Show: el bingo queda a medias detrás
    const show = await until(async () => ((await k.ok('GET', '/api/stage')).show === 'karaoke' ? 'karaoke' : ''), 45000);
    assert.equal(show, 'karaoke');
  } finally { await k.stop(); }
});

// Frida, 27 dic (Cote: «cuando estaba jugando bingo, de repente el cartón se le desaparecía… y volvía a aparecer el tablero»;
// Code 0 lo vio en Twitch: unos 30 s de pantalla con «Último número» y el QR): con un bingo en juego, el cartón del celular no
// desaparece aunque la pantalla pase a QR, Show o Nada. Probado además en un celular simulado (Playwright).
test('con un bingo en juego, el cartón del celular no desaparece al pasar la pantalla a QR, Show o Nada', async () => {
  const app = await (await fetch(`${srv.url}/app.js`)).text();
  assert.ok(app.includes("if (['qr', 'show', 'none'].includes(s) && st.started && !st.winConfirmed && (st.drawn || []).length) return '';"));
});
