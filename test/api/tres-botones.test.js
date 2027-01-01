// Si faltan jugadores, tres botones en el control del animador (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos,
// inscribir a alguien con QR.» «Cosa que lo apriete y se le despliegue el QR en pantalla en grande… desde el momento que la
// persona ingresa, pone su nombre, y acepta… se tiene que cerrar el QR y aparecer la nueva persona inscrita.» «Comenzar el
// juego así nomás»; «Para todos»). El QR grande es la llave del juego en curso (POST /api/llave/qr; /api/stage.llaveQr).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let srv; let sid;
before(async () => { srv = await startServer(); ({ sid } = await srv.openRoom()); });
after(async () => { await srv.stop(); });

test('Las 500 Millas: el QR grande en las pantallas; quien entra queda de piloto, el QR se cierra solo y sale su nombre', async () => {
  const ppl = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI']) ppl.push(await srv.join(sid, n, 'QR'));
  const conns = [];
  for (const p of ppl) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); }
  const host = (b) => srv.admin.post('/api/carrera/host', b);
  await srv.admin.post('/api/stage', { show: 'carrera' });
  await host({ action: 'new' }); await host({ action: 'cfg', cfg: { modo: 'gp' } });
  await host({ action: 'inscribir', on: true });
  for (const p of ppl.slice(0, 3)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
  await host({ action: 'inscribir', on: false });
  let h = await host({ action: 'riders' }); assert.equal(h.horses.length, 3, 'faltan 2: hay 3 de 5');
  assert.equal(h.insc.libres, 0, 'no quedan inscritos por sortear (el «Nuevo sorteo» reabre la inscripción)');
  assert.equal((await srv.admin.get('/api/stage')).llaveQr, null, 'sin QR grande hasta que el animador lo pide');
  // solo el moderador o el animador
  assert.equal((await srv.call('POST', '/api/llave/qr', { juego: 'carrera', on: true })).status, 401);
  assert.equal((await srv.admin.call('POST', '/api/llave/qr', { juego: 'bingo', on: true })).status, 400);
  // «📱 Inscribir a alguien con QR»
  const r = await srv.admin.post('/api/llave/qr', { juego: 'carrera', on: true });
  assert.equal(r.llaveQr.fam, 'carrera'); assert.equal(r.llaveQr.juego, 'Las 500 Millas');
  const k = await srv.admin.get('/api/llave?juego=carrera');
  assert.equal(r.llaveQr.code, k.code, 'el QR grande es la misma llave del animador');
  let st = await srv.ok('GET', '/api/stage'); assert.equal(st.llaveQr.code, k.code, 'las pantallas (tablero, GC, pv.html) lo leen de /api/stage');
  // DANI lo escanea, pone su nombre y acepta
  const e = await srv.call('POST', '/api/llave', { sid, token: ppl[3].token, llave: k.code });
  assert.equal(e.status, 200);
  st = await srv.ok('GET', '/api/stage');
  assert.ok(!st.llaveQr.code, 'el QR se cierra solo'); assert.equal(st.llaveQr.ok, 'DANI QR', 'y sale el nombre de quien entró');
  h = await srv.admin.get('/api/carrera/host');
  assert.equal(h.horses.length, 4); assert.ok(h.horses.some((x) => x.name === 'DANI QR' && x.ok), 'entra de piloto, confirmado');
  await wait(7300);
  assert.equal((await srv.ok('GET', '/api/stage')).llaveQr, null, 'el nombre se ve unos 7 s y se va');
  // «✕ Cerrar el QR de la pantalla»
  await srv.admin.post('/api/llave/qr', { juego: 'carrera', on: true });
  assert.ok((await srv.ok('GET', '/api/stage')).llaveQr.code);
  await srv.admin.post('/api/llave/qr', { on: false });
  assert.equal((await srv.ok('GET', '/api/stage')).llaveQr, null);
  // con otro juego (partida nueva) el QR viejo se apaga solo
  await srv.admin.post('/api/llave/qr', { juego: 'carrera', on: true });
  await host({ action: 'new' });
  assert.equal((await srv.ok('GET', '/api/stage')).llaveQr, null, 'partida nueva: el QR viejo ya no sale');
  // «▶ Comenzar el juego con los que hay» = abrir la carrera con los pilotos que hay (mínimo 2)
  for (const c of conns) await c.close();
});

test('La Hora de la Verdad y el Festival del Despecho también reciben por la llave (Cote: «Todos con inscripción»)', async () => {
  const a = await srv.join(sid, 'ELENA', 'VERDAD'); const b = await srv.join(sid, 'FABIAN', 'VERDAD');
  await srv.admin.post('/api/verdad/host', { action: 'reset' });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: true });
  await srv.ok('POST', '/api/verdad/join', { sid, token: a.token });
  let v = await srv.admin.post('/api/verdad/host', { action: 'signup', on: false });
  assert.equal(v.insc, true, 'la inscripción ya se abrió (para los tres botones)');
  const k = await srv.admin.get('/api/llave?juego=verdad'); assert.equal(k.listo, true);
  await srv.admin.post('/api/llave/qr', { juego: 'verdad', on: true });
  assert.equal((await srv.call('POST', '/api/llave', { sid, token: b.token, llave: k.code })).status, 200);
  v = await srv.admin.get('/api/verdad/host');
  assert.equal(v.players.length, 2); assert.equal(v.max, 3, 'cabe: los cupos siguen en 3 (La Hora de la Verdad «de tres»)');
  assert.ok(v.players.find((p) => p.name === 'FABIAN VERDAD').llave);
  assert.equal((await srv.ok('GET', '/api/stage')).llaveQr.ok, 'FABIAN VERDAD');
  const me = await srv.ok('GET', `/api/verdad?sid=${sid}&token=${b.token}`); assert.equal(me.me, true, 'su celular lo ve inscrito');
  // el sorteo (si sobran) deja siempre dentro a quien entró con el QR
  const c = await srv.join(sid, 'GINA', 'VERDAD'); const d = await srv.join(sid, 'HUGO', 'VERDAD');
  await srv.admin.post('/api/verdad/host', { action: 'max', max: 2 }); // (los cupos parten en 2: mínimo 2, Cote, 2 ene)
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: true });
  await srv.ok('POST', '/api/verdad/join', { sid, token: c.token }); await srv.ok('POST', '/api/verdad/join', { sid, token: d.token });
  await srv.admin.post('/api/verdad/host', { action: 'signup', on: false });
  v = await srv.admin.post('/api/verdad/host', { action: 'draw' });
  assert.equal(v.players.length, 2);
  assert.equal(v.players[0].name, 'FABIAN VERDAD', 'con 2 cupos queda quien entró con el QR (primero) y uno sorteado');
  assert.deepEqual(v.drawRoll.picks, [v.players[1].name], 'la tómbola saca solo al sorteado');
  // Festival del Despecho: su propia llave (con su nombre)
  const LX = lee('server.js');
  assert.match(LX, /llaveJuego\.despecho = \(\{ token, name \}\) => vote\.llave\(token, name\); llaveVigente\.despecho = \(\) => vote\.mode\(\) === 'karaoke' && vote\.variante\(\) === 'despecho';/);
  assert.match(LX, /despecho: 'Festival del Despecho', verdad: 'La Hora de la Verdad'/);
});

test('los tres botones en el panel, en el modo animador y en /cc, en todos los juegos con inscripción', () => {
  const app = lee('public/app.js'); const cc = lee('public/cc.html');
  for (const t of ['🎲 Nuevo sorteo (solo entre los inscritos)', '📱 Inscribir a alguien con QR', '▶ Comenzar el juego con los que hay', '✕ Cerrar el QR de la pantalla']) {
    assert.ok(app.includes(t), `app.js: ${t}`); assert.ok(cc.includes(t), `cc.html: ${t}`);
  }
  assert.match(app, /const verde = \(o\) => `<button type="button" class="primary big paso tres-go"/, 'el tercero es el verde de siempre (paso)');
  assert.match(app, /<div class="tres-row barra-abajo\$\{o\.sinSorteo \? ' solo-qr' : ''\}">/, 'en el teléfono, los otros dos fijos abajo, encima del verde');
  assert.match(lee('public/carrera-ui.js'), /const tb = st\.cfg\.modo === 'gp' \? tresGp\(st\) : '';/, 'Las 500 Millas');
  assert.match(lee('public/raffle-ui.js'), /fam: des \? 'desafio' : 'rosco'/, 'El Rosko, La Corona de Frida y ¿Quién quiere ser ganador?');
  assert.match(lee('public/vote-ui.js'), /const fam = which === 'despecho' \|\| st\.variante === 'despecho' \? 'despecho' : isK\(st\) \? 'festival' : 'objeto';/, 'El Festival, el Despecho y El objeto');
  assert.match(lee('public/verdad-ui.js'), /fam: 'verdad'/, 'La Hora de la Verdad');
  for (const f of ["fam: 'carrera'", "fam: 'rosco'", "fam: 'desafio'", "fam: 'verdad'", "'despecho' : isK ? 'festival' : 'objeto'"]) assert.ok(cc.includes(f), `/cc: ${f}`);
  // las pantallas: tablero y GC (app.js) y la pantalla liviana (pv.html)
  assert.equal((app.match(/window\.llaveQrOver\(sr\.llaveQr/g) || []).length, 2, 'tablero y GC');
  assert.match(lee('public/pv.html'), /if \(cur === 'sala'\) llaveOver\(r \? r\.llaveQr : null\);/);
  assert.match(app, /<b class="lq-t">Escanea el código QR con tu celular<\/b>/, 'junto al QR, el texto de siempre');
});
