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
  const win = {
    innerWidth: w, innerHeight: h, localStorage: { d: mudo ? { 'gps-mudo': '1' } : {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = String(v); } },
  };
  const doc = { addEventListener(ev, f) { (listeners[ev] = listeners[ev] || []).push(f); }, createElement: () => ({ setAttribute() {}, addEventListener() {}, classList: { toggle() {} }, isConnected: true }), body: { appendChild() {} } };
  const sfx = { ready: () => true, unlock: () => ctx };
  const fetchFn = () => Promise.resolve({ json: () => Promise.resolve({ on: true, vol: 80, prueba: 0 }) });
  const fn = new Function('window', 'document', 'location', 'sfx', 'fetch', 'setInterval', 'setTimeout', `${SRC}; return window.GPSonido;`);
  const G = fn(win, doc, { search }, sfx, fetchFn, (f) => { timers.push(f); return timers.length; }, (f, ms) => 0);
  return { G, ctx, made, timers, listeners };
}
const horses = (list) => list.map(([horse, d, v, lat, batOn]) => ({ horse, d, v, lat, batOn, color: '#e5413a' }));
const stOf = (now, start, hs, extra = {}) => ({ cfg: { modo: 'gp', vueltas: 3, gpVmax: 16 }, meta: 300, gen: 1, race: 1, phase: 'race', now, run: { start, fin: 0, roces: [] }, horses: horses(hs), ...extra });

test('Tele: semáforo (5 pitidos y la salida), motores, turbo, choque, adelantamiento, última vuelta, bandera y festejo', () => {
  const { G, timers } = fakeWorld();
  const t0 = Date.now();
  G.estado(stOf(t0, t0 + 5000, [[0, 0, 0, -0.4], [1, 0, 0, 0.4]]), 'tele');
  let info = G.info();
  assert.equal(info.papel, 'tele');
  assert.equal(info.log.filter((x) => x.k === 'pitido').length, 5, '5 pitidos');
  assert.equal(info.log.filter((x) => x.k === 'salida').length, 1, 'y la salida');
  // corriendo: el 1 va adelante; luego el 0 lo pasa con turbo; el 1 se estrella contra el muro
  G.estado(stOf(t0 + 6000, t0, [[0, 40, 12, -0.4], [1, 45, 12, 0.4]]), 'tele');
  G.estado(stOf(t0 + 6250, t0, [[0, 48, 13, -0.4, true], [1, 46, 12, 0.95]]), 'tele');
  G.estado(stOf(t0 + 6500, t0, [[0, 52, 13, -0.4, true], [1, 47, 4, 0.99]]), 'tele');
  timers.forEach((f) => f()); // el bucle de los motores
  info = G.info();
  const ks = info.log.map((x) => x.k);
  for (const k of ['turbo', 'adelanta', 'muro']) assert.ok(ks.includes(k), `${k}: ${ks}`);
  assert.equal(info.motores, 2, 'un motor por auto'); assert.ok(info.motorVol.every((v) => v > 0), 'los motores suenan');
  assert.ok(info.master > 0 && info.salida > 0, 'la salida tiene volumen'); assert.ok(info.nodos > 30);
  G.estado(stOf(t0 + 7000, t0, [[0, 210, 13, -0.4], [1, 200, 12, 0.4]]), 'tele');
  assert.ok(G.info().log.some((x) => x.k === 'ultima'), 'última vuelta');
  G.estado(stOf(t0 + 9000, t0, [[0, 300, 13, -0.4], [1, 290, 12, 0.4]]), 'tele');
  assert.ok(G.info().log.some((x) => x.k === 'bandera'), 'bandera a cuadros');
  G.estado(stOf(t0 + 9500, t0, [[0, 300, 0, 0], [1, 300, 0, 0]], { phase: 'result', last: { race: 1, order: [{ horse: 0 }] } }), 'tele');
  assert.ok(G.info().log.some((x) => x.k === 'festejo'), 'festejo del ganador');
  assert.deepEqual(G.info().errores, []);
  assert.equal(G.manda({ cfg: { modo: 'gp' } }), true, 'en el Grand Prix el sonido antiguo calla');
  assert.equal(G.manda({ cfg: { modo: 'tap' } }), false, 'el modo clásico sigue con el suyo');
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
  w = fakeWorld({ search: '?sonido=1' }); w.G.estado(stOf(Date.now(), Date.now() + 4000, [[0, 0, 0, 0]]), 'gc');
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
  assert.equal(info.papel, 'piloto'); assert.ok(ks.includes('muro') && ks.includes('turbo') && ks.includes('adelanta'), String(ks));
  assert.ok(info.motorVol[0] > 0, 'su motor suena'); assert.ok(info.salida > 0);
  assert.equal(G.mudo(), false);
  const muted = fakeWorld({ mudo: true }); muted.G.piloto(S, pst, 0);
  assert.equal(muted.G.mudo(), true, 'silenciado (queda guardado en el celular)'); assert.equal(muted.G.info().salida, 0);
  const pub = fakeWorld(); assert.equal(pub.G.desafio('bien'), true); assert.equal(pub.G.info().papel, 'publico');
  assert.ok(pub.G.info().salida < 0.85, 'bajito');
});
