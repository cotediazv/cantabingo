// Grand Prix: el plano maestro (Cote por Code 0, 22 dic: «el porte de la pista es exactamente igual al que se ve alrededor de
// los participantes… Las proporciones se tienen que mantener… Creo que es momento de vectorizar»). Una sola fuente de medidas:
// public/gp-plano.json (lo escribe scripts/gp-plano/generar.js), su lector public/gp-plano.js (window.GP_PLANO) y el plano
// docs/gran-premio-plano.svg. Aquí se revisa que los números cuadren entre sí y con el óvalo de la tele (carrera-ui.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '../..');
const PUB = path.join(RAIZ, 'public');
const J = JSON.parse(fs.readFileSync(path.join(PUB, 'gp-plano.json'), 'utf8'));
const P = require(path.join(PUB, 'gp-plano.js'));
const ui = fs.readFileSync(path.join(PUB, 'carrera-ui.js'), 'utf8');

// saca una función flecha `const nombre = (...) => {...};` de carrera-ui.js (termina en la primera línea «  };»)
const sacar = (nombre) => { const i = ui.indexOf(`const ${nombre} = `); assert.ok(i >= 0, nombre); const f = ui.indexOf('\n  };\n', i); return ui.slice(i, f + 5); };
const tele = (() => {
  const src = `${sacar('geoFor')}\n${sacar('laneRect')}\n${sacar('pointAt')}\n({ geoFor, laneRect, pointAt });`;
  return vm.runInNewContext(src, { Math });
})();

test('el JSON es válido y el lector trae los mismos datos', () => {
  assert.equal(J.unidades, 'metros y grados');
  assert.ok(P && typeof P.punto === 'function');
  assert.deepEqual(P.datos, J, 'los datos de public/gp-plano.js son los del JSON (volver a correr scripts/gp-plano/generar.js)');
  for (const k of ['medioAncho', 'autoLargo', 'pianoAncho', 'pianoAlto', 'barreraOff', 'barreraAlto', 'letreroAncho', 'dronAltura']) assert.equal(typeof J.escena[k], 'number', k); // lo que lee gp3d.js
});

test('la línea central está cerrada y mide lo que dice la vuelta', () => {
  const pts = J.lineaCentral.puntos; assert.equal(J.lineaCentral.cerrada, true);
  assert.deepEqual(pts[0], pts[pts.length - 1]);
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  assert.ok(Math.abs(L - J.ovalo.vuelta) < 0.2, `${L} vs ${J.ovalo.vuelta}`);
  assert.ok(Math.abs(P.vuelta - J.ovalo.vuelta) < 0.01);
  const a = P.punto(0); const b = P.punto(1); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9);
});

test('la pista mide 13 m: 5 carriles de 2,6 m', () => {
  assert.equal(J.pista.ancho, 13); assert.equal(J.pista.carriles, 5); assert.equal(J.pista.anchoCarril, 2.6);
  assert.equal(J.pista.carriles * J.pista.anchoCarril, J.pista.ancho); assert.equal(P.ancho(0.37), 13); assert.equal(J.escena.medioAncho, 6.5);
  const o = J.ovalo; assert.ok(Math.abs(o.bordeExterior.semiX - o.bordeInterior.semiX - 13) < 0.01);
});

test('el conejo con orejas (1,5 m) y el auto (unos 2 m) guardan la proporción del GLB; la gente mide 1,70', () => {
  const a = J.auto; const c = J.conejo;
  assert.ok(a.largo >= 1.9 && a.largo <= 2.3, `auto ${a.largo}`);
  assert.ok(Math.abs(c.altoConOrejas - 1.5) < 0.03, `conejo ${c.altoConOrejas}`);
  const rel = c.altoConOrejas / a.largo; assert.ok(rel >= 0.65 && rel <= 1, `conejo/auto ${rel}`);
  assert.ok(Math.abs(a.largo / a.glb.largo * a.glb.alto - a.alto) < 0.01); // la misma escala en todo el modelo
  assert.equal(J.gente.alto, 1.7); assert.ok(c.ojos > 0.8 && c.ojos < c.casco && c.casco < c.puntaOrejas);
  for (const k of ['lado', 'frente', 'arriba']) assert.ok(a.siluetas[k].length > 20, k);
});

test('el óvalo del plano es el mismo que rodea a los participantes en la tele (carrera-ui.js)', () => {
  const g = tele.geoFor(J.ovalo.lienzo.W, J.ovalo.lienzo.H, 'full'); const q = tele.laneRect(g, J.ovalo.lienzo.carril);
  const k = 13 / g.T; assert.ok(Math.abs(k - J.ovalo.metrosPorPixel) < 1e-5);
  let peor = 0;
  for (let i = 0; i <= 200; i++) {
    const f = i / 200; const t = tele.pointAt(q, f); const m = P.punto(f);
    peor = Math.max(peor, Math.hypot((t.x - g.W / 2) * k - m.x, (t.y - g.H / 2) * k - m.y));
  }
  assert.ok(peor < 0.05, `diferencia ${peor} m`);
  J.lineaCentral.puntos.slice(0, -1).forEach((p, i) => { const t = tele.pointAt(q, i / J.lineaCentral.n); assert.ok(Math.hypot((t.x - g.W / 2) * k - p[0], (t.y - g.H / 2) * k - p[1]) < 0.02, `punto ${i}`); });
  const e = P.aLienzo(P.punto(0.3).x, P.punto(0.3).y, 1600, 900); const t = tele.pointAt(q, 0.3); assert.ok(Math.hypot(e.x - t.x, e.y - t.y) < 0.5);
});

test('normal, peralte, parrilla, cámaras y el plano dibujado', () => {
  const n = P.normal(0); assert.ok(Math.abs(n.x) < 1e-9 && Math.abs(n.y - 1) < 1e-9); // en la meta, afuera es hacia la tribuna principal
  assert.equal(P.peralte(0), J.peralte.recta); assert.equal(P.peralte(P.fraccion(J.ovalo.rectaLarga / 2 + J.ovalo.curva / 2)), J.peralte.curva);
  assert.equal(J.parrilla.puestos.length, 5); assert.equal(J.parrilla.puestos[0].fila, 'adentro');
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(J.parrilla.puestos[i - 1].x - J.parrilla.puestos[i].x - 8) < 0.01);
  assert.deepEqual(J.camaras.map((c) => c.id), ['dron', 'frente', 'costado', 'atras', 'abordo', 'meta']);
  assert.deepEqual(P.letreros('kennedy'), ['KRB', 'Mercado Kennedy', 'Espacio gastronómico']); assert.equal(P.letreros('frida')[1], 'Frida Kahlo');
  // los pits: en el pasto del centro, paralelos a la recta de la meta, sin tocar las curvas ni los lados angostos (Cote, 22 dic)
  const recta = J.ovalo.lineaCentral.semiX - J.ovalo.lineaCentral.radio; const pi = J.pits;
  for (const x of [pi.desdeX, pi.hastaX, pi.entrada.desde.x, pi.entrada.hasta.x, pi.salida.desde.x, pi.salida.hasta.x]) assert.ok(Math.abs(x) < recta, `pits fuera de la recta: ${x}`);
  assert.ok(pi.y0 > 0 && pi.y1 > 0 && pi.y0 < J.ovalo.bordeInterior.semiY, 'del lado de la recta de la meta, adentro');
  assert.equal(new Set(J.boxes.map((b) => b.y)).size, 1, 'los 5 boxes en una fila'); assert.equal(J.boxes.length, 5);
  for (const b of J.boxes) { assert.ok(Math.abs(b.x) + b.ancho / 2 < recta); assert.ok(b.ancho >= b.fondo, 'el frente del box mira a la recta'); assert.ok(b.y > 0 && b.y < pi.y1); }
  const svg = fs.readFileSync(path.join(RAIZ, 'docs/gran-premio-plano.svg'), 'utf8');
  assert.match(svg, /^<svg xmlns/); assert.match(svg, /PLANO MAESTRO/); assert.match(svg, /390,4 m/);
});
