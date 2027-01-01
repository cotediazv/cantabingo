// Llave del QR del teléfono del animador (Cote, 26 dic: «alguien quiera anotarse indirectamente o el animador requiera, el
// participante escanee este código QR y tenga ingreso directo al juego»; «si tenemos 4 confirmados y necesito 5, yo poder
// con el QR agregar a alguien manualmente»). El QR lleva a #/jugar?llave=<código>; el código lo da el servidor para el juego
// en curso y quien lo usa queda agregado directo, sin sorteo y sin «¿Quieres jugar?».
// También: «Reabrir inscripciones» mantiene a los que ya están («mantienes a los que ya están, para agregar a los que falten»).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid;
before(async () => { srv = await startServer(); ({ sid } = await srv.openRoom()); });
after(async () => { await srv.stop(); });

const code = async (juego) => (await srv.admin.get(`/api/llave?juego=${juego}`)).code;
const usar = (p, llave) => srv.call('POST', '/api/llave', { sid, token: p.token, llave });

test('llave: solo el moderador o el animador pide el código; es aleatorio y no vale para otro juego', async () => {
  assert.equal((await srv.call('GET', '/api/llave?juego=rosco')).status, 401);
  assert.equal((await srv.admin.call('GET', '/api/llave?juego=bingo')).status, 400);
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  const a = await code('rosco');
  assert.match(a, /^[0-9a-f]{12}$/);
  assert.equal(await code('rosco'), a); // el mismo mientras dure el juego
  assert.notEqual(await code('desafio'), a);
  const p = await srv.join(sid, 'NORA', 'LLAVE');
  assert.equal((await usar(p, 'no-existe')).status, 410);
  assert.equal((await usar({ token: 'x' }, a)).status, 403);
  // el código de ¿Quién quiere ser ganador? no sirve mientras el juego en curso es El Rosko
  assert.equal((await usar(p, await code('desafio'))).status, 409);
  // El Grand Prix: el enganche (llaveJuego.carrera) está conectado a carreraLlave de carrera.js (ver carrera-qr-llave.test.js)
  const g = await srv.admin.get('/api/llave?juego=carrera');
  assert.equal(g.listo, true);
});

test('llave en El Rosko: queda como sorteado y confirmado, sin tómbola; otra partida cambia el código', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  await srv.admin.post('/api/raffle/reset');
  const k = await code('rosco');
  const p = await srv.join(sid, 'OMAR', 'LLAVE');
  const r1 = await usar(p, k);
  assert.equal(r1.status, 200); assert.equal(r1.body.juego, 'rosco');
  const r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, ['OMAR LLAVE']); assert.equal(r.confirm['OMAR LLAVE'], 'ok');
  assert.equal(r.drawRoll, null); assert.equal(r.roll, null);
  assert.deepEqual(r.llaves, ['OMAR LLAVE']); // el panel anuncia «📱 Entró con el QR»
  assert.equal((await usar(p, k)).status, 200); // dos veces: queda una sola
  assert.deepEqual((await srv.ok('GET', '/api/raffle')).picked, ['OMAR LLAVE']);
  await srv.admin.post('/api/raffle/reset');
  assert.equal((await usar(p, k)).status, 410); // partida nueva: el código viejo ya no vale
  assert.notEqual(await code('rosco'), k);
});

test('llave en ¿Quién quiere ser ganador?: entra como el siguiente concursante, confirmado', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  const a = await srv.join(sid, 'PIA', 'LLAVE'); const b = await srv.join(sid, 'RAUL', 'LLAVE');
  const k = await code('desafio');
  await srv.ok('POST', '/api/llave', { sid, token: a.token, llave: k });
  await srv.ok('POST', '/api/llave', { sid, token: b.token, llave: k });
  const r = await srv.ok('GET', '/api/raffle');
  assert.equal(r.game, 'desafio');
  assert.deepEqual(r.picked, ['PIA LLAVE', 'RAUL LLAVE']); // RAUL, el siguiente
  assert.equal(r.confirm['RAUL LLAVE'], 'ok');
  await srv.admin.post('/api/raffle/reset');
});

test('llave en El Festival y El objeto más extraño: queda inscrita y dentro, sin pasar por el sorteo', async () => {
  await srv.admin.post('/api/vote/host', { action: 'reset' });
  await srv.admin.post('/api/vote/host', { action: 'mode', mode: 'karaoke' });
  const k = await code('festival');
  assert.equal((await usar(await srv.join(sid, 'SARA', 'LLAVE'), await code('objeto'))).status, 409); // no es el juego en curso
  await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
  const ppl = [];
  for (const n of ['TITO', 'UMA', 'VERA', 'WALDO', 'XIMENA']) {
    const p = await srv.join(sid, n, 'LLAVE'); ppl.push(p);
    await srv.ok('POST', '/api/vote/join', { sid, token: p.token, song: 'Gracias a la vida', artist: 'Violeta Parra' });
  }
  const yo = await srv.join(sid, 'YAEL', 'LLAVE');
  await srv.ok('POST', '/api/llave', { sid, token: yo.token, llave: k });
  await srv.admin.post('/api/vote/host', { action: 'signup', on: false });
  await srv.admin.post('/api/vote/host', { action: 'draw' }); // 6 inscritos, 3 cupos: YAEL no pasa por el sorteo
  let v = await srv.admin.get('/api/vote/host');
  const names = v.players.map((p) => p.name);
  assert.equal(names.length, 3); assert.ok(names.includes('YAEL LLAVE'));
  assert.equal(v.drawRoll.picks.length, 2); assert.ok(!v.drawRoll.pool.includes('YAEL LLAVE')); // la tómbola, solo con los demás
  await new Promise((ok) => setTimeout(ok, v.drawRoll.ms + 100));
  // ya sorteado y con los cupos llenos: otra llave suma un cupo («tenemos 4 y necesito 5»)
  const z = await srv.join(sid, 'ZOE', 'LLAVE');
  await srv.ok('POST', '/api/llave', { sid, token: z.token, llave: k });
  v = await srv.admin.get('/api/vote/host');
  assert.equal(v.players.length, 4); assert.equal(v.max, 4); assert.ok(v.players.some((p) => p.name === 'ZOE LLAVE'));
  // otro concurso: el código cambia
  await srv.admin.post('/api/vote/host', { action: 'reset' });
  assert.equal((await usar(z, k)).status, 410);
  await srv.admin.post('/api/vote/host', { action: 'mode', mode: 'objeto' });
  const ko = await code('objeto');
  await srv.ok('POST', '/api/llave', { sid, token: z.token, llave: ko });
  v = await srv.admin.get('/api/vote/host');
  assert.deepEqual(v.players.map((p) => p.name), ['ZOE LLAVE']);
  await srv.admin.post('/api/vote/host', { action: 'reset' });
});

test('Reabrir inscripciones: quedan los inscritos y los que ya salieron; se suman los nuevos', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  await srv.admin.post('/api/raffle/reset');
  const ppl = [];
  for (const n of ['ALBA', 'BRUNO']) ppl.push(await srv.join(sid, n, 'REABRE'));
  const conns = [];
  for (const p of ppl) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); }
  await srv.admin.post('/api/raffle/signup', { on: true });
  await srv.ok('POST', '/api/raffle/join', { sid, token: ppl[0].token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  await srv.admin.post('/api/raffle/draw'); // entra ALBA (menos inscritos que cupos)
  let r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, ['ALBA REABRE']);
  await srv.admin.post('/api/raffle/signup', { on: true }); // «Reabrir inscripciones»
  await srv.ok('POST', '/api/raffle/join', { sid, token: ppl[1].token });
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, ['ALBA REABRE']); assert.deepEqual(r.signups, ['ALBA REABRE', 'BRUNO REABRE']);
  await srv.admin.post('/api/raffle/signup', { on: false });
  await srv.admin.post('/api/raffle/draw');
  r = await srv.ok('GET', '/api/raffle');
  assert.deepEqual(r.picked, ['ALBA REABRE', 'BRUNO REABRE']);
  for (const c of conns) await c.close();
  // el botón está en el panel y en /cc
  const rui = await (await fetch(`${srv.url}/raffle-ui.js`)).text();
  assert.match(rui, /📲 Reabrir inscripciones/); assert.doesNotMatch(rui, /Abrir inscripciones otra vez/);
  const cc = await (await fetch(`${srv.url}/cc`)).text();
  assert.match(cc, /📲 Reabrir inscripciones/);
  await srv.admin.post('/api/raffle/reset');
});

test('el QR del animador lleva la llave del juego en curso y el celular la usa al entrar', async () => {
  const js = await (await fetch(`${srv.url}/app.js`)).text();
  assert.match(js, /#\/jugar\$\{c \? `\?llave=\$\{c\}` : ''\}/);
  assert.match(js, /api\('GET', `\/api\/llave\?juego=\$\{fam\}`\)/);
  assert.match(js, /location\.hash\.match\(\/\^#\\\/jugar\(\\\/\[\^\?\]\*\)\?\\\?llave=/);
  assert.match(js, /api\('POST', '\/api\/llave', \{ sid, token: me\.token, llave \}\)/);
});

// Abogado del diablo (26 dic): abrir o recargar el panel (con los paneles sincronizados se abre a cada rato) no cambia la
// llave; otra partida sí; la llave del Grand Prix vale solo con el Grand Prix en pantalla
test('llave: abrir el panel otra vez no la cambia; otra partida sí', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  const k = await code('rosco');
  const p = await srv.join(sid, 'BEA', 'PANEL');
  for (let i = 0; i < 3; i++) await srv.admin.post('/api/raffle/open', { game: 'rosco' }); // el panel se abre en otros equipos
  assert.equal(await code('rosco'), k);
  // crear un rosko es otra partida
  const w = await srv.admin.post('/api/wheels', { name: 'Rosko de prueba', players: ['UNO', 'DOS'], letters: 'ABCDE', seconds: 60 });
  assert.equal((await usar(p, k)).status, 410);
  const k2 = await code('rosco'); assert.notEqual(k2, k);
  await srv.admin.post(`/api/wheels/${w.id}/act`, { action: 'reset' });
  const k3 = await code('rosco'); assert.notEqual(k3, k2); // reiniciar el rosko también
  await srv.admin.del(`/api/wheels/${w.id}`);
  // ¿Quién quiere ser ganador?: abrir el panel no la cambia; empezar y terminar una partida, sí
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  const d = await code('desafio');
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  assert.equal(await code('desafio'), d);
  await srv.admin.post('/api/desafio/host', { action: 'new', player: 'BEA PANEL' });
  const d2 = await code('desafio'); assert.notEqual(d2, d);
  assert.equal((await usar(p, d)).status, 410);
  await srv.admin.post('/api/desafio/host', { action: 'reset' });
  assert.notEqual(await code('desafio'), d2);
  await srv.admin.post('/api/raffle/reset');
});

test('llave del Grand Prix: con otro juego en pantalla no vale', async () => {
  await srv.admin.post('/api/carrera/host', { action: 'new' });
  const k = await srv.admin.get('/api/llave?juego=carrera');
  await srv.admin.post('/api/raffle/open', { game: 'rosco' }); // otro juego en pantalla (el sorteo de El Rosko)
  const p = await srv.join(sid, 'CAMI', 'OTRO');
  const r = await usar(p, k.code);
  assert.equal(r.status, 409); assert.match(r.body.error, /Las 500 Millas no está en juego/);
});

// Frida, 27 dic (Cote: «Entró de público sin decirle nada»): el aviso «No pudiste entrar directo al juego» usa el mismo estilo
// que el QR agrandado (#qrs-big) y el sync del QR, que corre cada 700 ms también en el celular, lo borraba en menos de un
// segundo. Ahora ese sync solo cierra el QR agrandado (el que lleva data-u), nunca el aviso.
test('el aviso de rechazo de la llave no se borra solo en el celular', async () => {
  const app = await (await fetch(`${srv.url}/app.js`)).text();
  assert.ok(app.includes("const close = () => { const el = document.getElementById('qrs-big'); if (el && el.dataset.u) el.remove(); };"));
  assert.ok(app.includes("el.id = 'qrs-big'; el.dataset.u = url();")); // el QR agrandado sí lleva data-u
});

test('llave en El Rosko ya cargado con los 3 (3.ª revisión, 2 ene): no dice «¡Estás dentro!» ni «ya no vale»: «Ya están los 3 concursantes; espera el próximo juego»', async () => {
  await srv.admin.post('/api/raffle/open', { game: 'rosco' });
  await srv.admin.post('/api/raffle/reset');
  const ppl = []; for (const n of ['SARA', 'TITO', 'UMA', 'VERO']) ppl.push(await srv.join(sid, n, 'CARGADO'));
  const conns = []; for (const p of ppl) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); } // conectados (entran al sorteo)
  await srv.admin.post('/api/raffle/signup', { on: true });
  for (const p of ppl.slice(0, 3)) await srv.ok('POST', '/api/raffle/join', { sid, token: p.token });
  await srv.admin.post('/api/raffle/signup', { on: false });
  await srv.admin.post('/api/raffle/draw');
  const viejo = await code('rosco'); // el QR que tenía el panel antes de cargar
  assert.equal((await srv.admin.get('/api/llave?juego=rosco')).vigente, true, 'antes de cargar, el QR inscribe');
  const r = await srv.ok('GET', '/api/raffle');
  await new Promise((ok) => setTimeout(ok, (r.drawRoll ? r.drawRoll.ms : 0) + 100));
  await srv.admin.post('/api/wheels', { players: r.picked, letters: 'ABCDE', seconds: 60 }); // «Cargar el juego»
  const k = await srv.admin.get('/api/llave?juego=rosco');
  assert.equal(k.vigente, false, 'el panel ya no ofrece el QR');
  assert.equal(k.lleno, 'Ya están los 3 elegidos');
  for (const c of [viejo, k.code]) {
    const e = await usar(ppl[3], c);
    assert.equal(e.status, 409, 'ni «¡Estás dentro!» (200) ni «ya no vale» (410)');
    assert.equal(e.body.error, 'Ya están los 3 concursantes; espera el próximo juego');
  }
  assert.ok(!(await srv.ok('GET', '/api/raffle')).picked.includes('VERO CARGADO'));
  assert.equal((await srv.admin.call('POST', '/api/llave/qr', { juego: 'rosco', on: true })).status, 409, 'tampoco el QR grande');
  await srv.admin.post('/api/raffle/reset'); // otra partida: el QR vuelve
  assert.equal((await srv.admin.get('/api/llave?juego=rosco')).vigente, true);
  for (const c of conns) await c.close();
});
