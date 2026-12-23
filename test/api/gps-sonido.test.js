// /gps ronda 7: el sonido del celular del piloto (public/gpsim/gp-sonido.js). Cote, 22 dic: «Debería tener sonido: el sonido
// de los neumáticos, los golpes y, por ejemplo, el motor del auto de adelante»; el motor «tipo karting»; «Sin botón de silenciar».
// Se carga el archivo en un contexto aparte con un AudioContext simulado (sin navegador) y se revisa:
//  1) carga sin errores y sin el toque no se crea el AudioContext ni suena nada;
//  2) con el toque (iniciar) se crea uno solo y el motor suena; el tono es de karting (~95 Hz en ralentí, ~430 Hz a fondo);
//  3) el volumen del motor de adelante baja con la distancia (y con el lado, el paneo);
//  4) chirrido en la curva fuerte y al frenar fuerte; golpe con el evento 'gp-choque' y de respaldo con una caída brusca;
//  5) ?mudo no crea nada; los enganches de carrera-ui.js (cargar, iniciar con el toque, cada cuadro); sin sintaxis nueva.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'gp-sonido.js'), 'utf8');
const UI = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'carrera-ui.js'), 'utf8');

// un AudioContext simulado: cada parámetro recuerda su último valor pedido
const simulado = () => {
  const reg = { creados: 0, nodos: [], resumes: 0 };
  const param = (v) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  const nodo = (tipo, extra) => { const n = Object.assign({ tipo, conn: [], connect(d) { this.conn.push(d); return d; }, disconnect() {}, start() { this.started = true; }, stop() {} }, extra || {}); reg.nodos.push(n); return n; };
  class AC {
    constructor() { reg.creados++; this.currentTime = 0; this.sampleRate = 8000; this.state = 'suspended'; this.destination = nodo('destino'); }
    resume() { reg.resumes++; this.state = 'running'; return Promise.resolve(); }
    createGain() { return nodo('gain', { gain: param(1) }); }
    createOscillator() { return nodo('osc', { type: 'sine', frequency: param(440), detune: param(0) }); }
    createBiquadFilter() { return nodo('filtro', { type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) }); }
    createWaveShaper() { return nodo('shaper', { curve: null }); }
    createStereoPanner() { return nodo('pan', { pan: param(0) }); }
    createDynamicsCompressor() { return nodo('comp', { threshold: param(0), ratio: param(1), attack: param(0), release: param(0) }); }
    createBufferSource() { return nodo('buffer', { buffer: null, loop: false }); }
    createBuffer(ch, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  }
  return { AC, reg };
};

const cargar = (search) => {
  const { AC, reg } = simulado(); const ev = {};
  const window = { location: { search: search || '' }, AudioContext: AC, addEventListener(t, f) { (ev[t] || (ev[t] = [])).push(f); } };
  window.dispatchEvent = (e) => (ev[e.type] || []).forEach((f) => f(e));
  vm.runInNewContext(SRC, { window, Date, Math, Float32Array, Number, console });
  return { window, reg, G: window.GPSonido };
};
// el estado del piloto: S (v en unidades de pista; vmax 16)
const S0 = (o) => Object.assign({ v: 12, k: 1, th: 1, br: 0, d: 100, lat: 0, steer: 0, kk: 0, sl: 0, hit: 0, hl: 0, o: [], oAt: Date.now() }, o || {});
const D = (S, o) => Object.assign({ S, on: true, go: true, vmax: 16, freno: 12, mpu: 4.17 }, o || {});

test('/gps sonido: carga sin errores y sin el toque no se crea el AudioContext ni suena', () => {
  const { G, reg } = cargar();
  assert.ok(G && typeof G.cuadro === 'function' && typeof G.iniciar === 'function');
  for (let i = 0; i < 20; i++) G.cuadro(D(S0()), null); // cada cuadro, sin el toque: gpAC es null
  G.golpe(1);
  assert.equal(reg.creados, 0, 'sin el toque no se crea el AudioContext');
  assert.equal(G.activo(), false); assert.equal(G.estado().motor, 0);
});

test('/gps sonido: con el toque se crea uno solo, se reanuda y el motor de karting suena', () => {
  const { G, reg } = cargar();
  assert.equal(G.iniciar(), true); G.iniciar();
  assert.equal(reg.creados, 1, 'un solo AudioContext'); assert.ok(reg.resumes >= 1, 'se reanuda en el toque');
  G.cuadro(D(S0()), null);
  assert.ok(G.estado().motor > 0, 'el motor suena');
  assert.ok(G.estado().motor <= 0.2, 'volumen moderado');
  // karting: ralentí ~95 Hz, a fondo ~430 Hz (nada de F1); el acelerador sube las revoluciones al tiro
  assert.ok(Math.abs(G.motorHz(0) - 95) < 10 && Math.abs(G.motorHz(1) - 430) < 30);
  assert.ok(G.rpmDe(0.3, 1) > G.rpmDe(0.3, 0) + 0.2, 'el acelerador sube las revoluciones');
  G.cuadro(D(S0({ v: 0, th: 0 })), null); const ral = G.estado().hz;
  G.cuadro(D(S0({ v: 16, th: 1 })), null); const fondo = G.estado().hz;
  assert.ok(ral >= 90 && ral <= 130, `ralentí ${ral}`); assert.ok(fondo >= 380 && fondo <= 460, `a fondo ${fondo}`);
  // sin carrera, el motor se apaga
  G.cuadro(D(S0(), { on: false }), null); assert.equal(G.estado().motor, 0);
  // el que ya creó la página con el toque (gpAC) también sirve: no se crea otro
  const b = cargar(); const ac = new (b.window.AudioContext)(); b.G.cuadro(D(S0()), ac);
  assert.equal(b.reg.creados, 1); assert.ok(b.G.estado().motor > 0);
});

test('/gps sonido: el motor del auto de adelante baja con la distancia y tiene su lado', () => {
  const { G } = cargar();
  const ms = [0.5, 3, 7, 10, 15, 30, 50, 59, 60, 100];
  const vs = ms.map((m) => G.volAdelante(m));
  for (let i = 1; i < vs.length; i++) assert.ok(vs[i] <= vs[i - 1], `baja con la distancia (${ms[i]} m)`);
  assert.ok(vs[0] > 0.9 && Math.abs(G.volAdelante(10) - 0.5) < 0.01 && G.volAdelante(60) === 0 && G.volAdelante(null) === 0);
  G.iniciar();
  const vol = (dU, lat) => { G.cuadro(D(S0({ o: [[2, 100 + dU, 12, lat || 0]] })), null); return G.estado(); };
  const cerca = vol(1); const lejos = vol(8); const nada = vol(20);
  assert.ok(cerca.adelante > lejos.adelante && lejos.adelante > nada.adelante, `${cerca.adelante} > ${lejos.adelante} > ${nada.adelante}`);
  assert.equal(nada.adelante, 0); assert.ok(Math.abs(cerca.adelanteM - 4.17) < 0.2, 'la distancia en metros de pista');
  assert.ok(vol(1, 0.5).pan > 0 && vol(1, -0.5).pan < 0, 'paneo según el lado');
  assert.equal(vol(-1).adelante, 0, 'el de atrás no cuenta como el de adelante');
  // la distancia es en la pista: un auto una vuelta adelante (o doblado) que va 1 unidad atrás no suena como «el de adelante»
  G.cuadro(D(S0({ o: [[3, 100 + 250 - 1, 12, 0]] }), { vuelta: 250 }), null); assert.equal(G.estado().adelante, 0);
  G.cuadro(D(S0({ o: [[3, 100 + 250 + 1, 12, 0]] }), { vuelta: 250 }), null); assert.ok(G.estado().adelante > 0.1 && G.estado().adelanteM < 5);
});

test('/gps sonido: chirrido en la curva fuerte y al frenar; golpe por evento y de respaldo', () => {
  const { G } = cargar(); G.iniciar();
  G.cuadro(D(S0({ kk: 0, steer: 0 })), null); assert.equal(G.estado().chirrido, 0, 'en la recta no chirría');
  G.cuadro(D(S0({ v: 15, kk: 1, steer: 0.5 })), null); assert.ok(G.estado().chirrido > 0, 'curva fuerte');
  G.cuadro(D(S0({ v: 6, kk: 1, steer: 0.5 })), null); assert.equal(G.estado().chirrido, 0, 'curva lenta: nada');
  G.cuadro(D(S0({ v: 14, br: 1, th: 0 })), null); assert.ok(G.estado().chirrido > 0, 'frenada fuerte');
  // el contrato: window.dispatchEvent(new CustomEvent('gp-choque', { detail: { fuerza } }))
  // (en una instancia nueva: arriba la velocidad cae de 15 a 6 entre dos cuadros y, si pasó algún milisegundo entre ellos
  // —con el computador cargado—, eso ya suena como golpe de respaldo con fuerza 1, y en los 150 ms siguientes un golpe más
  // suave no lo reemplaza: era la falla intermitente de la suite completa)
  const e = cargar(); e.G.iniciar();
  e.window.dispatchEvent({ type: 'gp-choque', detail: { fuerza: 0.8 } }); assert.ok(Math.abs(e.G.estado().golpeF - 0.8) < 1e-9, `golpe por evento: ${e.G.estado().golpeF}`);
  // respaldo: la velocidad cae de golpe (más de lo que frena el freno)
  const b = cargar(); b.G.iniciar(); b.G.cuadro(D(S0({ v: 15 })), null);
  const t0 = Date.now(); while (Date.now() - t0 < 30) { /* espera un poco */ }
  b.G.cuadro(D(S0({ v: 7 })), null); assert.ok(b.G.estado().golpeF > 0.3, `caída brusca: ${b.G.estado().golpeF}`);
  // respaldo: sube el contador de muros
  const c = cargar(); c.G.iniciar(); c.G.cuadro(D(S0({ hit: 0 })), null); c.G.cuadro(D(S0({ hit: 1, hl: 0.3 })), null);
  assert.ok(c.G.estado().golpeF > 0.5);
});

test('/gps sonido: ?mudo no crea nada; los enganches de carrera-ui.js y sin sintaxis nueva', () => {
  const { G, reg } = cargar('?mudo=1'); assert.equal(G.iniciar(), false); G.cuadro(D(S0()), null); assert.equal(reg.creados, 0);
  assert.match(UI, /el\.src = '\/gpsim\/gp-sonido\.js'/, 'carrera-ui.js lo carga en /gps');
  assert.match(UI, /const gpGo = \(\) => \{ gpsSonOn\(\);/, 'se inicia con el toque de «Toca aquí»');
  assert.match(UI, /window\.GPSonido\.cuadro\(\{ S, on: !!run, go/, 'se llama en cada cuadro de la cabina');
  assert.doesNotMatch(SRC, /\?\?|\?\.|\|\|=|&&=/);
  assert.doesNotMatch(SRC, /localStorage/, 'sin botón de silencio ni nada guardado');
});

// «🔁 VOLVER A JUGAR» (gps-ui.js llama GPSonido.reset si existe): motor en ralentí, nada de chirrido ni golpes sonando, el
// estado de la carrera anterior olvidado y el mismo AudioContext (sin cerrarlo: la carrera nueva suena sin otro toque)
test('/gps sonido: reset() deja el motor en ralentí, corta chirridos y golpes y no crea otro AudioContext', () => {
  const { window, G, reg } = cargar();
  // el simulado anota qué fuentes se detienen y qué nodos se desconectan
  reg.nodos.length = 0;
  const AC0 = window.AudioContext; let cerrado = 0;
  AC0.prototype.close = function () { cerrado++; return Promise.resolve(); };
  const marca = (n) => { n.stop = function () { this.stopped = true; }; n.disconnect = function () { this.desc = true; }; return n; };
  ['createOscillator', 'createBufferSource'].forEach((k) => { const f = AC0.prototype[k]; AC0.prototype[k] = function () { return marca(f.call(this)); }; });
  assert.equal(typeof G.reset, 'function', 'GPSonido.reset existe');
  G.reset(); // antes del toque: no falla ni crea nada
  assert.equal(reg.creados, 0);
  assert.equal(G.iniciar(), true); assert.equal(reg.creados, 1);
  const ctxNodos = reg.nodos.slice();
  const motorOsc = ctxNodos.find((n) => n.tipo === 'osc' && n.type === 'sawtooth'); // el primer motor (el propio)
  const masterOut = ctxNodos.find((n) => n.tipo === 'gain' && Math.abs(n.gain.value - G.K.master) < 1e-9);
  // a fondo, en curva fuerte (chirrido), con un auto adelante y dos golpes sonando
  G.cuadro(D(S0({ v: 16, th: 1, kk: 1, steer: 0.8, sl: 0.9, o: [[1, 101, 12, 0.3]] }), { vuelta: 1000 }), null);
  const st = G.estado();
  assert.ok(st.chirrido > 0, 'suena el chirrido'); assert.ok(st.adelante > 0, 'suena el de adelante'); assert.ok(st.hz > 300, 'motor a fondo');
  const antes = reg.nodos.length;
  G.golpe(0.9); window.dispatchEvent({ type: 'gp-choque', detail: { fuerza: 1 } });
  const golpeNodos = reg.nodos.slice(antes);
  const golpeFuentes = golpeNodos.filter((n) => n.tipo === 'osc' || n.tipo === 'buffer');
  assert.ok(golpeFuentes.length >= 3, 'hay golpes sonando'); assert.ok(G.estado().golpes >= 1);
  const chirrGain = ctxNodos.filter((n) => n.tipo === 'gain').find((n) => Math.abs(n.gain.value - st.chirrido) < 1e-9);
  assert.ok(chirrGain, 'la ganancia del chirrido');

  G.reset();
  const r = G.estado();
  // no queda ningún golpe sonando: cada fuente detenida y desconectada, y su volumen en 0
  for (const f of golpeFuentes) { assert.ok(f.stopped, `fuente de golpe (${f.tipo}) detenida`); assert.ok(f.desc, 'y desconectada'); }
  for (const g of golpeNodos.filter((n) => n.tipo === 'gain')) assert.equal(g.gain.value, 0, 'el volumen del golpe en 0');
  assert.equal(r.golpes, 0); assert.equal(r.golpeF, 0);
  // ni chirrido ni auto de adelante
  assert.equal(r.chirrido, 0); assert.equal(chirrGain.gain.value, 0, 'el chirrido en 0');
  assert.equal(r.adelante, 0); assert.equal(r.adelanteM, null); assert.equal(r.pan, 0);
  // el motor vuelve al tono de ralentí; el estado anterior se olvida (velocidad anterior)
  const ral = G.motorHz(G.rpmDe(0, 0, false));
  assert.ok(Math.abs(r.hz - ral) < 1e-9, `ralentí ${r.hz}`); assert.ok(Math.abs(motorOsc.frequency.value - ral) < 1e-9, `el oscilador del motor en ralentí: ${motorOsc.frequency.value}`);
  assert.equal(r.prevV, null, 'sin la velocidad anterior');
  // un solo AudioContext, sin cerrarlo, y la salida sigue conectada
  assert.equal(reg.creados, 1); assert.equal(cerrado, 0); assert.equal(G.activo(), true); assert.equal(masterOut.gain.value, G.K.master);
  // sin la velocidad anterior, el primer cuadro de la carrera nueva (parado en la parrilla) no suena a golpe
  const n0 = reg.nodos.length; G.cuadro(D(S0({ v: 0, th: 0, hit: 0 })), null);
  assert.equal(reg.nodos.length, n0, 'ningún golpe falso al partir'); assert.equal(G.estado().golpeF, 0);
  // y sigue sonando sin otro toque: con el acelerador el motor sube
  G.cuadro(D(S0({ v: 10, th: 1 })), null); assert.ok(G.estado().motor > 0 && G.estado().hz > ral, 'suena sin otro toque');
  assert.equal(reg.creados, 1);
  assert.match(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'gps-ui.js'), 'utf8'), /window\.GPSonido\.reset\(\)/, 'gps-ui.js lo llama al volver a jugar');
});

// ronda 8 (Cote, 22 dic: «Que no aparezcan esas barras rojas a los costados cuando estás derrapando»; «que se sienta que las
// ruedas están forzándose; si estoy frenando muy cerrado, que suene un poquito el neumático chirriando»)
test('/gps ronda 8: el chirrido sube con la fuerza lateral y la frenada, 0 en recta y curva suave, bajo el motor y se calla con reset', () => {
  const { G } = cargar(); G.iniciar();
  const ch = (S, o) => { G.cuadro(D(S, o), null); return G.estado().chirrido; };
  assert.equal(ch(S0({ v: 16, kk: 0 })), 0, 'recta a fondo: nada');
  assert.equal(ch(S0({ v: 16, kk: 0.15 })), 0, 'curva suave: nada');
  assert.equal(ch(S0({ v: 10, kk: 1, push: 0.8 }), { lim: 1.98 }), 0, 'curva cerrada lejos del límite: nada');
  const l1 = ch(S0({ v: 14, kk: 1, push: 1.5 }), { lim: 1.98 }); const l2 = ch(S0({ v: 15, kk: 1, push: 1.9 }), { lim: 1.98 });
  assert.ok(l1 > 0 && l2 > l1, `sube con la fuerza lateral (${l1} < ${l2})`);
  const f1 = ch(S0({ v: 14, br: 0.7, th: 0 })); const f2 = ch(S0({ v: 14, br: 1, th: 0 }));
  assert.ok(f1 > 0 && f2 > f1, `sube con la frenada (${f1} < ${f2})`);
  const juntas = ch(S0({ v: 14, kk: 1, push: 1.5, br: 1, th: 0 }), { lim: 1.98 });
  assert.ok(juntas > l1 + f2 * 0.5 && juntas > f2, `juntas, más (${juntas})`);
  // a lo más, bajo el motor
  const max = ch(S0({ v: 16, kk: 1, push: 5, sl: 1, br: 1, th: 0 }), { lim: 1.98 }); const st = G.estado();
  assert.ok(max <= 0.08 + 1e-9 && max < st.motor, `a lo más 0,08, bajo el motor: ${max} (motor ${st.motor})`); // ronda 8b: «No escucho el chirrido»
  // la física puede mandar fLat y fFreno directo
  assert.equal(G.gpsFuerzaRuedas({ S: S0(), fLat: 0, fFreno: 0 }).f, 0);
  assert.ok(G.gpsFuerzaRuedas({ S: S0(), fLat: 1, fFreno: 1 }).f === 1);
  G.reset(); assert.equal(G.estado().chirrido, 0, 'reset lo calla');
});

test('/gps ronda 8: vibración leve con tope de frecuencia; nada quieto, en el semáforo ni sin vibrate', () => {
  const { G, window } = cargar(); const pulsos = [];
  const forz = D(S0({ v: 15, kk: 1, push: 1.9, br: 1, th: 0 }), { lim: 1.98 });
  assert.equal(G.vibrar(forz, 1000), 0, 'sin navigator.vibrate (iPhone): nada, sin error');
  window.navigator = { vibrate: (ms) => { pulsos.push(ms); return true; } };
  for (let t = 0; t <= 2000; t += 16) G.vibrar(forz, 10000 + t);
  assert.ok(pulsos.length >= 7 && pulsos.length <= 9, `un pulso cada 250 ms como mucho (${pulsos.length} en 2 s)`);
  assert.ok(pulsos.every((ms) => ms >= 10 && ms <= 20), `pulsos cortos: ${pulsos}`);
  pulsos.length = 0;
  for (let t = 0; t <= 2000; t += 16) {
    G.vibrar(D(S0({ v: 0, kk: 1, push: 3, br: 1 }), { lim: 1.98 }), 20000 + t); // quieto
    G.vibrar(Object.assign({}, forz, { go: false }), 30000 + t); // semáforo
    G.vibrar(D(S0({ v: 16, kk: 0 })), 40000 + t); // recta a fondo
  }
  assert.equal(pulsos.length, 0, 'quieto, en el semáforo o en recta: ninguno');
});

test('/gps ronda 8: sin las barras rojas de los costados en ningún estado de derrape', () => {
  // el destello de los costados (S.warn, que incluye S.sl > 0) no se dibuja en /gps
  const linea = UI.split('\n').find((l) => l.includes("'rgba(255,40,20,.45)'"));
  assert.ok(linea && /if \(!window\.__gps && now - \(S\.warn/.test(linea), 'el destello solo fuera de /gps');
  // dibujando gpExtras con un lienzo simulado, derrapando a cada lado: ningún rectángulo rojo en los bordes
  const m = UI.indexOf("'rgba(255,40,20,.45)'"); assert.ok(m > 0);
  const cuerpo = linea.trim();
  const rects = [];
  const x = { fillRect: (a, b, w) => rects.push([a, w]), set fillStyle(v) { this._f = v; }, get fillStyle() { return this._f; } };
  for (const lat of [-0.8, 0.8]) for (const sl of [0.2, 1]) {
    const S = { warn: 1000, lat, sl }; // recién avisado
    vm.runInNewContext(cuerpo, { window: { __gps: true }, S, now: 1120, x, W: 844, H: 390, Math });
  }
  assert.equal(rects.length, 0, 'en /gps nunca se dibujan');
  vm.runInNewContext(cuerpo, { window: {}, S: { warn: 1000, lat: 0.8, sl: 1 }, now: 1120, x, W: 844, H: 390, Math });
  assert.equal(rects.length, 1, '(la prueba sí detecta la barra fuera de /gps)');
  // y la vibración de /gps es la de gp-sonido.js (con tope), no la de cada 120 ms
  assert.ok(/if \(!window\.__gps && warn && navigator\.vibrate/.test(UI));
  assert.ok(/GPSonido\.vibrar\(\{ S, go,/.test(UI));
});

// Ronda 8b (Cote, 22 dic): «No escucho el chirrido de los neumáticos cuando hay giros» y «Después de que se acaba el juego,
// sigue acelerado, como al máximo»
test('/gps ronda 8b: el chirrido se oye en una curva a fondo con el agarre 0,74, y tras la meta el motor baja a ralentí y se apaga', () => {
  const { G } = cargar(); G.iniciar();
  const ch = (S, o) => { G.cuadro(D(S, o), null); return G.estado().chirrido; };
  // curva a fondo, por dentro, con GP_GRIP 0,74: push = kk · (1/0,74)² = 1,83 (lim 1,98), sin patinar
  const fondo = ch(S0({ v: 16, kk: 1, push: 1.83, sl: 0 }), { lim: 1.98 });
  assert.ok(fondo >= 0.04, `curva a fondo: se oye (${fondo} ≥ 0,04)`);
  const media = ch(S0({ v: 13, kk: 1, push: 1.83 * Math.pow(13 / 16, 2) }), { lim: 1.98 });
  assert.ok(media > 0 && media < fondo, `curva fuerte a 80 %: menos (${media})`);
  assert.equal(ch(S0({ v: 16, kk: 0.15, push: 0.27 }), { lim: 1.98 }), 0, 'curva suave: nada');
  assert.ok(ch(S0({ v: 14, br: 1, th: 0 })) >= 0.03, 'frenada cerrada: se oye');
  // tras la meta (go falso, S.fin): sin chirrido, el motor baja con la velocidad y en 0 se apaga
  const fin = { pl: 1 };
  assert.equal(ch(S0({ v: 16, kk: 1, push: 1.83, fin }), { go: false, lim: 1.98 }), 0, 'tras la meta: sin chirrido');
  G.cuadro(D(S0({ v: 16, th: 1, fin }), { go: false }), null); const m1 = G.estado();
  G.cuadro(D(S0({ v: 2, th: 1, fin }), { go: false }), null); const m2 = G.estado();
  G.cuadro(D(S0({ v: 0, th: 1, fin }), { go: false }), null); const m3 = G.estado();
  assert.ok(m2.motor < m1.motor, `baja con la velocidad (${m1.motor} → ${m2.motor})`);
  assert.equal(m3.motor, 0, 'detenido: apagado');
  assert.ok(m3.hz <= 95 + 0.1 * (430 - 95) + 1e-6, `en ralentí, sin acelerador (${m3.hz} Hz)`);
});

test('/gps ronda 8b: tras la meta el celular traba el acelerador y frena suave hasta 0', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/gpsim/carrera-ui.js'), 'utf8');
  assert.match(ui, /const GPS_FIN_FRENA_S = 3;/);
  assert.match(ui, /S\.th = 0; S\.br = 0; S\.v = Math\.max\(0, S\.v - \(c\.gpVmax \/ GPS_FIN_FRENA_S\) \* dt\);/);
  assert.match(ui, /const go = run && snow\(\) >= myStart\(\) && !run\.fin && !S\.fin;/, 'tras la meta go es falso: sin vibración ni acelerador');
  // simulación de la frenada: de la máxima a 0 en 3 s, cuadros de 1/30 s
  let v = 16; let t = 0; while (v > 0 && t < 10) { v = Math.max(0, v - (16 / 3) * (1 / 30)); t += 1 / 30; }
  assert.ok(Math.abs(t - 3) < 0.1, `se detiene en ~3 s (${t.toFixed(2)})`);
});
