// Grand Prix: los sonidos (frente D, 22 dic). El ajuste del panel y /cc (/api/gp-sonido) y la mezcla de public/gp-sonido.js
// con un AudioContext de mentira: cada suceso crea sus nodos, el volumen general llega a la salida, nunca más de 12
// sonidos a la vez, el piloto se puede silenciar y el público solo oye sus desafíos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

const PUB = path.join(__dirname, '..', '..', 'public');
const SRC = fs.readFileSync(path.join(PUB, 'gp-sonido.js'), 'utf8');

test('/api/gp-sonido: encendido y volumen general, solo el moderador lo cambia', async () => {
  const srv = await startServer();
  try {
    let r = await srv.call('GET', '/api/gp-sonido');
    assert.equal(r.status, 200); assert.deepEqual({ on: r.body.on, vol: r.body.vol }, { on: true, vol: 80 });
    r = await srv.call('POST', '/api/gp-sonido', { vol: 10 });
    assert.equal(r.status, 401, 'sin clave no se cambia');
    r = await srv.admin.post('/api/gp-sonido', { vol: 250 }); assert.equal(r.vol, 100, 'tope 100');
    r = await srv.admin.post('/api/gp-sonido', { vol: -3, on: false }); assert.equal(r.vol, 0); assert.equal(r.on, false);
    r = await srv.admin.call('POST', '/api/gp-sonido', { vol: 'fuerte' }); assert.equal(r.status, 400);
    r = await srv.admin.post('/api/gp-sonido', { vol: 55, on: true, prueba: true }); assert.ok(r.prueba > 0);
    r = await srv.call('GET', '/api/gp-sonido'); assert.deepEqual({ on: r.body.on, vol: r.body.vol }, { on: true, vol: 55 }, 'queda guardado');
  } finally { await srv.stop(); }
});

test('Los ganchos: index.html carga gp-sonido.js y carrera-ui.js lo llama (tele, GC, piloto, panel)', () => {
  const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
  assert.ok(html.indexOf('carrera-ui.js') < html.indexOf('gp-sonido.js'), 'después de carrera-ui.js');
  const ui = fs.readFileSync(path.join(PUB, 'carrera-ui.js'), 'utf8');
  for (const g of ["GPSonido.estado(st, 'tele')", "GPSonido.estado(st, 'gc')", 'GPSonido.piloto(S, pst, myH())', 'GPSonido.manda(st)', 'GPSonido.panel(', 'GPSonido.mudo()']) assert.ok(ui.includes(g), g);
  const cc = fs.readFileSync(path.join(PUB, 'cc.html'), 'utf8');
  assert.ok(cc.includes("'/api/gp-sonido'") && cc.includes('A.gps = function'), '/cc tiene el volumen');
});

// --- Un navegador de mentira con WebAudio contado ---
function fakeWorld({ search = '', w = 1280, h = 720, mudo = false } = {}) {
  const made = []; const listeners = {};
  const param = (v) => ({ value: v, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  const node = (kind) => { const n = { kind, connect(x) { return x; }, disconnect() {}, start() {}, stop() {}, gain: param(1), frequency: param(440), Q: param(1), pan: param(0), threshold: param(0), knee: param(0), ratio: param(1), attack: param(0), release: param(0) }; made.push(n); return n; };
  const ctx = {
    state: 'running', currentTime: 0, sampleRate: 8000, destination: node('dest'),
    resume() { this.state = 'running'; return Promise.resolve(); },
    createOscillator: () => node('osc'), createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createWaveShaper: () => node('ws'),
    createDynamicsCompressor: () => node('comp'), createStereoPanner: () => node('pan'),
    createBufferSource: () => node('src'), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }),
  };
  const timers = [];
  const evs = {};
  const clk = { t: Date.now() };
  const win = {
    addEventListener(ev, f) { (evs[ev] = evs[ev] || []).push(f); }, fire(ev, detail) { (evs[ev] || []).forEach((f) => f({ detail })); },
    innerWidth: w, innerHeight: h, localStorage: { d: mudo ? { 'gps-mudo': '1' } : {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = String(v); } },
  };
  const doc = { addEventListener(ev, f) { (listeners[ev] = listeners[ev] || []).push(f); }, createElement: () => ({ setAttribute() {}, addEventListener() {}, classList: { toggle() {} }, isConnected: true }), body: { appendChild() {} } };
  const sfx = { ready: () => true, unlock: () => ctx };
  const fetchFn = () => Promise.resolve({ json: () => Promise.resolve({ on: true, vol: 80, prueba: 0 }) });
  const fn = new Function('window', 'document', 'location', 'sfx', 'fetch', 'setInterval', 'setTimeout', 'Date', `${SRC}; return window.GPSonido;`);
  const G = fn(win, doc, { search }, sfx, fetchFn, (f) => { timers.push(f); return timers.length; }, (f, ms) => 0, { now: () => clk.t });
  /* avanza el reloj de mentira corriendo el bucle de 100 ms */
  const tick = (ms) => { const end = clk.t + ms; while (clk.t < end) { clk.t = Math.min(end, clk.t + 100); timers.forEach((f) => f()); } };
  return { G, ctx, made, timers, listeners, clk, tick, win };
}
const horses = (list) => list.map(([horse, d, v, lat, batOn]) => ({ horse, d, v, lat, batOn, color: '#e5413a' }));
const stOf = (now, start, hs, extra = {}) => ({ cfg: { modo: 'gp', vueltas: 3, gpVmax: 16 }, meta: 300, gen: 1, race: 1, phase: 'race', now, run: { start, fin: 0, roces: [] }, horses: horses(hs), ...extra });

test('Tele: semáforo como la cuenta de la pantalla (3 pitidos y la salida, a hora fija), motores (solo 3), líder, podio, choque, última vuelta, bandera y festejo', () => {
  const { G, clk, tick, win } = fakeWorld();
  const t0 = clk.t; const start = t0 + 3600;
  const st = (hs, extra = {}) => stOf(clk.t, start, hs, extra);
  const H = (d, v) => [[0, d[0], v, -0.4], [1, d[1], v, 0.4], [2, d[2], v, 0], [3, d[3], v, 0.2]];
  G.estado(st(H([0, 0, 0, 0], 0)), 'tele');
  tick(50);
  const at = (k) => G.info().log.filter((x) => x.k === k).map((x) => x.t - t0);
  assert.deepEqual(at('pitido'), [50], 'el 3, cuando aparece la cuenta');
  tick(1500); G.estado(st(H([0, 0, 0, 0], 0)), 'tele'); tick(2200);
  const p = at('pitido'); const ya = at('salida');
  assert.equal(p.length, 3, `3 pitidos: ${p}`); assert.equal(ya.length, 1, 'y la salida');
  assert.ok(Math.abs(p[1] - (start - 2000 - t0)) <= 100 && Math.abs(p[2] - (start - 1000 - t0)) <= 100, `el 2 y el 1 a la hora de la pantalla: ${p}`);
  assert.ok(Math.abs(ya[0] - (start - t0)) <= 100, `¡YA! en la largada: ${ya}`);
  tick(2500);
  G.estado(st(H([50, 48, 46, 44], 12)), 'tele'); tick(250);
  G.estado(st(H([52, 53, 48, 46], 12)), 'tele'); tick(250);
  assert.ok(at('lider').length === 1, 'cambio de líder');
  G.estado(st(H([55, 56, 49, 50], 12)), 'tele'); tick(250);
  assert.equal(at('adelanta').length, 1, 'el 3 entra al podio');
  G.estado(st(H([58, 59, 51, 52], 12)), 'tele'); tick(250);
  assert.equal(at('adelanta').length, 1, 'sin cambios, nada');
  win.fire('krb-carrera', { k: 'r', h: [[0, 60, 12, 1, 0, 0, 0, '', 0.9, 0, 0, 0, 0]] }); win.fire('krb-carrera', { k: 'r', h: [[0, 61, 5, 1, 0, 0, 0, '', 0.9, 0, 0, 0, 1]] });
  assert.equal(at('muro').length, 1, 'choque: sube el contador del servidor');
  G.estado(st([[0, 61, 13, -0.4, true], [1, 62, 12, 0.4], [2, 52, 12, 0], [3, 53, 12, 0.2]]), 'tele'); tick(250);
  assert.equal(at('turbo').length, 1, 'turbo');
  const info = G.info();
  assert.equal(info.motores, 4, 'un motor por auto'); assert.equal(info.motorVol.filter((v) => v > 0).length, 3, 'suenan solo los 3 primeros');
  assert.ok(info.master > 0 && info.salida > 0, 'la salida tiene volumen'); assert.ok(info.nodos > 30);
  G.estado(st(H([210, 200, 190, 180], 13)), 'tele'); tick(250);
  assert.equal(at('ultima').length, 1, 'última vuelta');
  assert.equal(G.info().motorBus, 0.9);
  G.estado(st(H([300, 290, 280, 270], 13)), 'tele'); tick(250);
  assert.equal(at('bandera').length, 1, 'bandera a cuadros'); assert.ok(G.info().motorBus < 0.5, 'los motores bajan al cruzar el primero');
  G.estado(st(H([310, 295, 284, 273], 13)), 'tele'); tick(1000);
  assert.ok(G.info().motorBus < 0.5, 'al segundo siguen bajos');
  for (let i = 0; i < 10; i++) { G.estado(st(H([310, 296 + i, 285 + i, 274 + i], 13)), 'tele'); tick(250); }
  assert.equal(G.info().motorBus, 0.9, 'a los 2,5 s vuelven: quedan autos peleando por no quedar eliminados');
  G.estado(st(H([300, 300, 300, 300], 0), { phase: 'result', last: { race: 1, order: [{ horse: 1 }] } }), 'tele'); tick(250);
  assert.equal(at('festejo').length, 1, 'festejo del ganador');
  assert.equal(G.info().motorBus, 0, 'en el festejo los motores bajan del todo');
  assert.deepEqual(G.info().errores, []);
  assert.equal(G.manda({ cfg: { modo: 'gp' } }), true, 'en el Grand Prix calla lo que este reemplaza');
  assert.equal(G.manda({ cfg: { modo: 'tap' } }), false, 'el modo clásico sigue con el suyo');
});

test('El sonido aprobado sigue en el Grand Prix: crSound solo calla la cuenta, los motores, el turbo, los adelantamientos, los roces y el festejo', () => {
  const ui = fs.readFileSync(path.join(PUB, 'carrera-ui.js'), 'utf8');
  const cr = ui.slice(ui.indexOf('const crSound = '), ui.indexOf('const elimShow = '));
  assert.ok(!/GPSonido\.manda\(st\)\) return/.test(cr), 'crSound no se apaga entero');
  for (const g of ['if (!gpm) champion()', 'if (!gpm) celebrate()', 'const engOn = (racing || tbOn) && !gpm', 'racing && !gpm) {', "ord !== lastOrder && !gpm) whoosh", 'racing && !gpm && st.run.roces']) assert.ok(cr.includes(g), g);
  for (const k of ['stinger();', 'squeal(t + 0.25', 'squeal(t, 0.9', 'roar = noise(', 'rollAt = t + gap']) assert.ok(cr.includes(k), `sigue: ${k}`);
  assert.match(ui, /const gsnd = \/\[\?&\]sonido=1/, 'el GC con ?sonido=1 también lleva el sonido aprobado');
  assert.ok(cr.includes('GPSonido.limitador(ctx)') && cr.includes('bus.a0.gain.value = lo ? 0 : 1'), 'en el Grand Prix, crSound pasa por el limitador de gp-sonido (uno solo)');
  const car = fs.readFileSync(path.join(__dirname, '..', '..', 'carrera.js'), 'utf8');
  assert.match(car, /\.dk \|\| 0\) \* 100\) \/ 100, \(\(run\.gp \|\| \{\}\)\[r\.token\] \|\| \{\}\)\.hit \|\| 0\]/, 'la lectura de 4 por segundo trae los choques contra el muro');
});

test('Nunca más de 12 sonidos a la vez, y el mismo sonido no se repite encima', () => {
  const { G } = fakeWorld();
  G.estado(stOf(Date.now(), Date.now() - 60000, [[0, 10, 5, 0]]), 'tele');
  let n = 0; for (let i = 0; i < 40; i++) if (G.toca(['muro', 'autos', 'turbo', 'adelanta', 'campana', 'ultima', 'bandera', 'festejo', 'salida', 'pasado', 'pitido', 'dBien', 'dMal', 'dFin'][i % 14])) n++;
  assert.ok(G.info().voces <= 12, `voces: ${G.info().voces}`); assert.ok(n <= 12, `tocados: ${n}`);
  assert.equal(G.toca('muro'), false, 'el muro dos veces seguidas: una');
});

test('GC: sin ?sonido=1 calla (no suena doble); con ?sonido=1 suena la mezcla', () => {
  let w = fakeWorld(); w.G.estado(stOf(Date.now(), Date.now() + 4000, [[0, 0, 0, 0]]), 'gc');
  assert.equal(w.G.info().papel, '', 'sin el parámetro, el GC no suena'); assert.equal(w.G.manda({ cfg: { modo: 'gp' } }), false);
  w = fakeWorld({ search: '?sonido=1' }); w.G.estado(stOf(w.clk.t, w.clk.t + 4000, [[0, 0, 0, 0]]), 'gc'); w.tick(100);
  assert.equal(w.G.info().papel, 'gc'); assert.ok(w.G.info().log.some((x) => x.k === 'pitido'));
  w = fakeWorld({ search: '?mudo=1' }); w.G.estado(stOf(Date.now(), Date.now() + 4000, [[0, 0, 0, 0]]), 'tele');
  assert.equal(w.G.info().papel, '', 'el tablero ?mudo=1 no suena');
});

test('Piloto: su motor, su choque y su turbo; el botón lo silencia. Público: solo sus desafíos, bajito', () => {
  const { G } = fakeWorld();
  const t0 = Date.now();
  const pst = { cfg: { modo: 'gp', vueltas: 3, gpVmax: 16 }, meta: 300, gen: 1, race: 1, phase: 'race', now: t0, run: { start: t0 - 3000, fin: 0, roces: [] } };
  const S = { v: 10, k: 1, d: 30, wall: 0, batOn: 0, o: [[1, 35, 10, 0]] };
  G.piloto(S, pst, 0);
  G.piloto({ ...S, d: 40, wall: t0 + 10, batOn: 2 }, { ...pst, now: t0 + 100 }, 0);
  const info = G.info(); const ks = info.log.map((x) => x.k);
  assert.equal(info.papel, 'piloto'); assert.ok(ks.includes('muro') && ks.includes('turbo') && ks.includes('lider'), String(ks));
  assert.ok(info.motorVol[0] > 0, 'su motor suena'); assert.ok(info.salida > 0);
  assert.equal(G.mudo(), false);
  const muted = fakeWorld({ mudo: true }); muted.G.piloto(S, pst, 0);
  assert.equal(muted.G.mudo(), true, 'silenciado (queda guardado en el celular)'); assert.equal(muted.G.info().salida, 0);
  const pub = fakeWorld(); assert.equal(pub.G.desafio('bien'), true); assert.equal(pub.G.info().papel, 'publico');
  assert.ok(pub.G.info().salida < 0.85, 'bajito');
});
