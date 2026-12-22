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

test('la escala del experto: vuelta de 1.042 m, rectas de 241,8 y 50,2, curvas de 72,9 m', () => {
  const o = J.ovalo; const cerca = (a, b, t, n) => assert.ok(Math.abs(a - b) < t, `${n}: ${a} vs ${b}`);
  cerca(o.vuelta, 1042, 0.01, 'vuelta'); cerca(o.rectaLarga, 241.8, 0.1, 'recta de la meta'); cerca(o.rectaCorta, 50.2, 0.1, 'lados');
  cerca(o.lineaCentral.radio, 72.9, 0.1, 'radio'); cerca(o.metrosPorPixel, 0.2715, 0.0001, 'metros por unidad');
  assert.equal(J.escena.vuelta, 1042); assert.equal(o.tele.antes.ancho, 13); assert.ok(o.tele.estadioHoy && o.tele.vistaABordoHoy);
});

test('la pista entera del tablero (Cote: «tiene que tener el ancho completo»): 34,7 m, 5 carriles de 6,94', () => {
  const o = J.ovalo; assert.equal(J.pista.carriles, 5);
  assert.ok(Math.abs(J.pista.ancho - o.lienzo.T * o.metrosPorPixel) < 0.01, 'la pista del tablero, entera');
  assert.ok(Math.abs(J.pista.ancho - 34.7) < 0.05); assert.ok(Math.abs(J.pista.anchoCarril - 6.94) < 0.01);
  assert.ok(Math.abs(J.pista.carriles * J.pista.anchoCarril - J.pista.ancho) < 0.01); assert.equal(P.ancho(0.37), J.pista.ancho);
  assert.equal(J.escena.medioAncho, J.pista.ancho / 2); assert.ok(Math.abs(o.bordeExterior.semiX - o.bordeInterior.semiX - J.pista.ancho) < 0.01);
  assert.ok(J.auto.medidoHoy3D.largo / J.pista.ancho < 0.1, 'autos chicos, pista amplia');
});

test('pits reglamentarios en la recta de la meta (experto en sim racing, 22 dic)', () => {
  const pi = J.pits; const HW = J.pista.medioAncho;
  assert.equal(pi.apron.ancho, 7); assert.equal(pi.muroPits.alto, 1); assert.equal(pi.muroPits.grueso, 0.6); assert.equal(pi.muroPits.reja, true);
  assert.equal(pi.viaRapida.ancho, 3.3); assert.equal(pi.zonaTrabajo.ancho, 8.2); assert.equal(pi.zonaTrabajo.recuadros, 5); assert.equal(pi.garajes.fondo, 6); assert.equal(pi.anchoPitLane, 11.5);
  // las franjas, pegadas una tras otra desde la línea blanca interior
  const fr = [pi.apron, pi.muroPits, pi.viaRapida, pi.zonaTrabajo, pi.garajes];
  for (let i = 1; i < fr.length; i++) assert.equal(fr[i].desde, fr[i - 1].hasta);
  for (const f of fr) { assert.ok(Math.abs(f.off[0] - (-HW - f.desde)) < 0.01); assert.ok(Math.abs(f.off[1] - (-HW - f.hasta)) < 0.01); }
  assert.equal(pi.limiteVelocidad, 60); assert.deepEqual(pi.lineasAmarillas, [-60, 60]); assert.equal(pi.entrada, -166); assert.equal(pi.salida, 235);
  const RS = J.ovalo.rectaLarga / 2; assert.ok(pi.entrada < -RS && pi.salida > RS, 'entra en la curva 4 y sale por la curva 1');
  for (const x of pi.lineasAmarillas) assert.ok(Math.abs(x) < RS);
  assert.equal(pi.trazado[0][0], -166); assert.ok(pi.trazado.every((p) => p[1] < -HW), 'la calle de pits va siempre adentro de la pista');
  // 5 boxes de 6 m, pegados, de -15 a +15; la meta al medio del box 3
  assert.equal(J.boxes.length, 5); assert.equal(J.boxes[0].desde, -15); assert.equal(J.boxes[4].hasta, 15);
  for (let i = 0; i < 5; i++) { const b = J.boxes[i]; assert.equal(b.hasta - b.desde, 6); if (i) assert.equal(b.desde, J.boxes[i - 1].hasta); assert.deepEqual(b.off, pi.garajes.off); }
  assert.equal(J.boxes[2].x, 0); assert.equal(new Set(J.boxes.map((b) => b.y)).size, 1, 'en una fila, paralelos a la recta');
  assert.ok(J.boxes[0].y > 0 && J.boxes[0].y < J.ovalo.bordeInterior.semiY, 'en el pasto, del lado de la recta de la meta');
  // pianos y barrera
  assert.equal(J.pianos.ancho, 1); assert.equal(J.escena.pianoAncho, 1);
  assert.equal(J.barreraInterior.alto, 1); assert.equal(J.barreraInterior.grueso, 0.6); assert.equal(J.barreraInterior.distanciaDelBorde, 7);
  assert.equal(J.escena.barreraOff, 7); assert.equal(J.escena.barreraAlto, 1); assert.equal(J.escena.barreraGrueso, 0.6);
});

test('el conejo con orejas (1,5 m) y el auto (unos 2 m) guardan la proporción del GLB; la gente mide 1,70', () => {
  const a = J.auto; const c = J.conejo;
  assert.ok(a.largo >= 1.9 && a.largo <= 2.3, `auto ${a.largo}`);
  assert.ok(Math.abs(c.altoConOrejas - 1.5) < 0.03, `conejo ${c.altoConOrejas}`);
  const rel = c.altoConOrejas / a.largo; assert.ok(rel >= 0.65 && rel <= 1, `conejo/auto ${rel}`);
  assert.ok(Math.abs(a.largo / a.glb.largo * a.glb.alto - a.alto) < 0.01); // la misma escala en todo el modelo
  assert.equal(J.gente.alto, 1.7); assert.ok(c.ojos > 0.8 && c.ojos < c.casco && c.casco < c.puntaOrejas);
  for (const k of ['lado', 'frente', 'arriba']) assert.ok(a.siluetas[k].length > 20, k);
  // las dos cifras del auto quedan para el consejo (y la relación conejo/auto de 0,70 no se toca sin él)
  assert.equal(a.largoPropuesto, a.largo); assert.equal(a.medidoHoy3D.largo, 2.76); assert.equal(a.medidoHoy3D.ancho, 1.8); assert.match(a.decide, /consejo/);
  assert.equal(J.consejo.autoLargo.medidoHoy3D, 2.76); assert.ok(Math.abs(J.consejo.conejoSobreAuto.medido - 0.705) < 0.01);
  assert.equal(J.consejo.ojos.gp3dHoy, 0.98); assert.equal(J.consejo.ojos.pedido, 0.8); assert.equal(J.consejo.curvas.g240, 6.2);
});

test('el óvalo del plano es el mismo que rodea a los participantes en la tele (carrera-ui.js)', () => {
  const g = tele.geoFor(J.ovalo.lienzo.W, J.ovalo.lienzo.H, 'full'); const q = tele.laneRect(g, J.ovalo.lienzo.carril);
  const k = J.ovalo.metrosPorPixel; assert.ok(Math.abs(J.pista.ancho / g.T - k) < 1e-4, 'la pista del tablero, entera');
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
  const svg = fs.readFileSync(path.join(RAIZ, 'docs/gran-premio-plano.svg'), 'utf8');
  assert.match(svg, /^<svg xmlns/); assert.match(svg, /PLANO MAESTRO/); assert.match(svg, /1042,0 m/); assert.match(svg, /GRAND PRIX/); assert.match(svg, /PARA EL CONSEJO/); assert.match(svg, /60 km\/h/);
});
