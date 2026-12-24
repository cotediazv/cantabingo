// Anti-eco de la voz del conejo (Cote por Code 0, 24 dic: «se escuchaba mi voz repetida y empezaba a procesarla de nuevo y
// de nuevo»): se simula el efecto de voz (public/conejo-prueba/voz-worklet.js) con la voz directa y el eco que vuelve de la
// tele (de 0,1 a 0,8 s después, de −20 a −6 dB). Con el anti-eco, la voz pasa (también las palabras suaves) y el eco no; sin
// él, el eco vuelve a entrar.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function cargar(sampleRate) {
  let Cls = null;
  const ctx = {
    sampleRate, Math, Float32Array,
    AudioWorkletProcessor: class { constructor() { this.port = { postMessage() {}, onmessage: null }; } },
    registerProcessor: (_n, c) => { Cls = c; },
  };
  vm.runInNewContext(`${fs.readFileSync(path.join(__dirname, '../../public/conejo-prueba/voz-worklet.js'), 'utf8')}\nregisterProcessor('voz', Voz);`, ctx);
  return Cls;
}

// Voz con palabras de distinta fuerza (una de cada dos, 12 dB más baja), como se habla
function voz(t) {
  const silaba = Math.floor(t * 5);
  const fuerza = silaba % 2 ? 0.25 : 1; // −12 dB
  return 0.2 * fuerza * (0.5 + 0.5 * Math.abs(Math.sin(Math.PI * 5 * t))) * Math.sin(2 * Math.PI * 180 * t);
}

// Escena (como en el show): al conectar con la tele, el celular manda el pitido de prueba (si «sonda»); luego habla
// 2 s, suelta 1 s, habla 2 s y se queda callado 1,5 s con el botón apretado (solo entra el eco). «siempre» = el botón
// apretado desde el inicio, sin soltarlo nunca. Mide cuánta voz pasa (en el segundo tramo) y cuánto eco entra al final.
function correr(Cls, sr, { acople, retraso = 0.35, eco, ruido = 0, sonda = true, siempre = false, previo = null, hablaSuelto = false, fondo = 0 }) {
  let semilla = 7; const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647 - 0.5; };
  const p = new Cls({ processorOptions: { semitonos: 5, umbral: -45, eco } });
  p.port.onmessage({ data: { efecto: true } });
  if (previo) p.port.onmessage({ data: { previo } });
  const N = 128; const D = Math.round(retraso * sr); const T0 = sonda ? 1.7 : 0; const total = Math.round((T0 + 6.5) * sr);
  const out = new Float32Array(total);
  let vozA = 0; let vozN = 0; let ecoA = 0; let ecoN = 0; let nan = false; let ini = false;
  for (let i = 0; i < total; i += N) {
    const t0 = i / sr - T0;
    if (sonda && !ini) { p.port.onmessage({ data: { sonda: true } }); ini = true; }
    const boton = t0 >= 0 && (siempre || t0 < 2 || t0 >= 3);
    p.port.onmessage({ data: { hablando: boton } });
    const x = new Float32Array(N); const y = [new Float32Array(N)];
    for (let k = 0; k < N; k++) {
      const n = i + k; const t = n / sr - T0;
      const directa = (t >= 0 && t < 2) || (t >= 3 && t < 5) || (hablaSuelto && t >= 2 && t < 3) ? voz(t) : 0;
      x[k] = directa + ruido * azar() + fondo * (Math.sin(2 * Math.PI * 440 * t) * (Math.floor(t * 4) % 2 ? 1 : 0.3)) + (acople != null && n >= D ? out[n - D] * 10 ** (acople / 20) : 0);
    }
    p.process([[x]], [y]);
    for (let k = 0; k < N; k++) { out[i + k] = y[0][k]; if (Number.isNaN(y[0][k])) nan = true; }
    if ((t0 > 0.05 && t0 < 2) || (t0 > 3.05 && t0 < 5)) { vozN++; if (p.abierta) vozA++; }
    if (t0 > 5.4) { ecoN++; if (p.abierta) ecoA++; }
  }
  return { voz: vozA / vozN, eco: ecoA / ecoN, nan, c: p.cEco, ms: Math.round(p.dEco * 128000 / sr) };
}

test('anti-eco: la voz pasa entera (también las palabras suaves) y el eco de la tele no vuelve a entrar', () => {
  for (const sr of [44100, 48000]) {
    const Cls = cargar(sr);
    const sin = correr(Cls, sr, { acople: -6, eco: 0 });
    assert.equal(sin.nan, false);
    assert.ok(sin.eco > 0.2, `sin anti-eco el eco entra (${sr}): ${sin.eco}`);
    for (const eco of [4, 7, 10]) {
      // sin eco (audífonos): pasa toda la voz, con palabras 12 dB más suaves, también con ruido de fondo parejo
      for (const ruido of [0, 0.01]) {
        const r = correr(Cls, sr, { eco, ruido });
        assert.ok(r.voz >= 0.9, `sin eco pasa la voz (${sr}, margen ${eco}, ruido ${ruido}): ${r.voz}`);
      }
      // con eco de la tele a distintos retrasos (el real es de 0,1 a 0,2 s) y fuerzas
      // (con un acople de −3 dB, la tele casi tan fuerte como la voz en el micrófono, no se puede separar: audífonos)
      for (const [acople, retraso] of [[-6, 0.1], [-6, 0.12], [-6, 0.15], [-6, 0.2], [-10, 0.12], [-6, 0.35], [-10, 0.35], [-6, 0.6], [-15, 0.8], [-20, 0.5]]) {
        for (const siempre of [false, true]) {
          const r = correr(Cls, sr, { acople, retraso, eco, siempre });
          const caso = `${sr}, margen ${eco}, ${acople} dB a ${retraso} s${siempre ? ', botón siempre apretado' : ''}`;
          assert.equal(r.nan, false);
          assert.ok(r.voz >= 0.9, `pasa la voz (${caso}): ${r.voz}`);
          assert.ok(r.eco <= 0.02, `el eco no entra (${caso}): ${r.eco}`);
        }
      }
    }
    // música o pitidos fuertes en el local (en el micrófono todo el rato): no se confunden con eco
    for (const [acople, fondo] of [[null, 0.03], [null, 0.3], [-10, 0.03], [-6, 0.01]]) {
      const f = correr(Cls, sr, { acople, retraso: 0.15, eco: 7, fondo });
      assert.ok(f.voz >= 0.9, `con música de fondo pasa la voz (${sr}, ${acople} dB, fondo ${fondo}): ${f.voz} (${f.c} dB a ${f.ms} ms)`);
      if (acople != null) assert.ok(Math.abs(f.c - acople) < 2, `con música de fondo aprende el eco (${sr}): ${f.c} dB`);
      else assert.ok(f.c <= -45, `la música de fondo no se toma por eco (${sr}, fondo ${fondo}): ${f.c} dB a ${f.ms} ms`);
    }
    // hablar con el botón suelto (conversando con alguien) no borra el eco aprendido
    for (const retraso of [0.12, 0.35]) {
      const h = correr(Cls, sr, { acople: -6, retraso, eco: 7, hablaSuelto: true });
      assert.ok(h.voz >= 0.9 && h.eco <= 0.02, `hablando con el botón suelto (${sr}, ${retraso} s): voz ${h.voz}, eco ${h.eco}`);
    }
    // sin el pitido (por ejemplo, la tele lo tapó) y con el botón apretado desde el inicio: el eco aprendido la vez
    // anterior (guardado en el celular) protege desde el primer momento
    const g = correr(Cls, sr, { acople: -6, retraso: 0.15, eco: 7 });
    const r = correr(Cls, sr, { acople: -6, retraso: 0.15, eco: 7, sonda: false, siempre: true, previo: { c: g.c, ms: g.ms } });
    assert.ok(r.voz >= 0.9 && r.eco <= 0.02, `con lo guardado (${sr}): voz ${r.voz}, eco ${r.eco}`);
  }
});
