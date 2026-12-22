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
const SVG = fs.readFileSync(path.join(RAIZ, 'docs/gran-premio-plano.svg'), 'utf8');
const cerca = (a, b, tol, n) => assert.ok(Math.abs(a - b) <= tol, `${n || ''}: ${a} vs ${b}`);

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
  for (const k of ['medioAncho', 'vuelta', 'pianoAncho', 'barreraOff', 'barreraAlto', 'barreraGrueso', 'letreroAncho', 'pitsVia', 'ojosAbordo', 'dronAltura']) assert.equal(typeof J.escena[k], 'number', k); // lo que lee gp3d.js
  // una sola fuente por clave: el auto solo en la clave auto (A1, A4)
  for (const k of ['autoLargo', 'autoAncho', 'conejoAlto', 'medioAnchoAbordo', 'vueltaM', 'pianoAlto']) assert.equal(k in J.escena, false, `escena.${k} no va`);
  assert.equal('ojosAbordo' in J, false); assert.ok(J.convenciones && /horizontal/.test(J.convenciones.planta) && /apoyo/.test(J.convenciones.alto));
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
  const o = J.ovalo;
  cerca(o.vuelta, 1042, 0.01, 'vuelta'); cerca(o.rectaLarga, 241.8, 0.1, 'recta de la meta'); cerca(o.rectaCorta, 50.2, 0.1, 'lados');
  cerca(o.lineaCentral.radio, 72.9, 0.1, 'radio'); cerca(o.metrosPorPixel, 0.2715, 0.0001, 'metros por unidad');
  assert.equal(J.escena.vuelta, o.vuelta);
  // los valores de hoy, tal como están en el código de esta rama (A1)
  const h = o.tele.hoy; assert.equal(h.ojos.valor, 1.42); assert.equal(h.carriles.valor, 5); assert.match(fs.readFileSync(path.join(PUB, 'gp3d.js'), 'utf8'), /var EYE_A = 1\.42;/);
  assert.match(ui, /const GP_PISTA_M = 1042;/); assert.equal(h.vuelta.valor, 1042); assert.equal('estadioHoy' in o.tele, false);
});

test('la pista entera del tablero: 34,7 m en planta, 4 carriles de 8,675 que marcan el ancho del auto (Cote, 22 dic)', () => {
  const o = J.ovalo; assert.equal(J.pista.carriles, 4);
  cerca(J.pista.ancho, o.lienzo.T * o.metrosPorPixel, 0.01, 'la pista del tablero'); cerca(J.pista.ancho, 34.7, 0.05); cerca(J.pista.anchoCarril, 8.675, 0.001);
  cerca(J.pista.carriles * J.pista.anchoCarril, J.pista.ancho, 0.01); assert.equal(P.ancho(0.37), J.pista.ancho);
  assert.equal(J.pista.lineasCarriles.length, 3); assert.equal(J.pista.centrosCarriles.length, 4);
  assert.equal(J.escena.medioAncho, J.pista.ancho / 2); cerca(o.bordeExterior.semiX - o.bordeInterior.semiX, J.pista.ancho, 0.01);
});

test('peralte: 15° en curvas y lados; en la recta larga baja a 3° en 60 m y queda plano entre las líneas amarillas (S2)', () => {
  const pr = J.peralte; const RS = J.ovalo.rectaLarga / 2;
  assert.equal(pr.curvas, 15); assert.equal(pr.ladosAngostos, 15); assert.equal(pr.rectaLarga, 3); assert.equal(pr.cambio.largo, 60);
  cerca(pr.cambio.desde, RS, 0.01); cerca(pr.cambio.desde - pr.cambio.hasta, 60, 0.01);
  for (const m of [0, 30, -60, 60, pr.cambio.hasta - 0.01]) assert.equal(P.peralte(P.fraccion(m)), 3, `plano en ${m}`);
  cerca(P.peralte(P.fraccion(RS)), 15, 0.001, 'al empezar la curva'); cerca(P.peralte(P.fraccion(RS - 30)), 9, 0.001, 'a la mitad del cambio');
  const lado = RS + J.ovalo.curva + J.ovalo.rectaCorta / 2; assert.equal(P.peralte(P.fraccion(lado)), 15, 'lado angosto');
  assert.equal(P.peralte(0.5), 3, 'la recta opuesta, igual');
  for (let m = 0; m < 1042; m += 0.5) { const a = P.peralte(P.fraccion(m)); const b = P.peralte(P.fraccion(m + 0.5)); assert.ok(Math.abs(a - b) <= 0.11, `salto en ${m}`); }
});

test('alturas con el peralte: nada enterrado (A2)', () => {
  const al = J.alturas; const tan = (g) => Math.tan(g * Math.PI / 180);
  cerca(al.bordeInterior, J.apron.ancho * tan(J.apron.inclinacion), 0.001);
  cerca(al.bordeExterior.curvasYLados, al.bordeInterior + J.pista.ancho * tan(15), 0.002); cerca(al.bordeExterior.rectaPlana, al.bordeInterior + J.pista.ancho * tan(3), 0.002);
  cerca(P.altoBordeExterior(0), al.bordeExterior.rectaPlana, 0.002); cerca(P.altoBordeExterior(0.25), al.bordeExterior.curvasYLados, 0.002);
  assert.equal(J.muroExterior.apoyo.curvasYLados, al.bordeExterior.curvasYLados); assert.equal(J.reja.apoyo.curvasYLados, al.bordeExterior.curvasYLados);
  // cada tramo de tribuna se apoya en el borde exterior más alto que tiene al frente
  for (const tr of J.tribunas.tramos) for (let f = tr.f0; f <= tr.f1; f += 0.002) assert.ok(tr.apoyo >= P.altoBordeExterior(f) - 0.002, `tribuna ${tr.f0}`);
  // las cámaras fijas, sobre su apoyo (la de frente, en la curva)
  const fr = P.camara('frente'); assert.equal(fr.apoyo, al.bordeExterior.curvasYLados); cerca(fr.altoAbsoluto, fr.apoyo + fr.alto, 0.002);
  for (const c of J.camaras) if (c.x != null && c.id !== 'dron') { const dd = Math.hypot(c.x, c.y); assert.ok(c.apoyo >= al.bordeExterior.rectaPlana, `${c.id} enterrada`); assert.ok(dd > 0); }
  assert.equal(J.barreraInterior.apoyo, 0); assert.equal(J.pianos.alto, 0); assert.equal('techo' in J.tribunas, false); assert.equal('peralteRecta' in J.escena, false); assert.equal(J.escena.peralteRectaLarga, 3); assert.match(J.convenciones.miraAlto, /pista/); assert.equal('altoAfuera' in J.pianos, false, 'sin rampa (A7)');
});

test('pits en proporción al auto, todo con nombre en el JSON', () => {
  const pi = J.pits; const HW = J.pista.medioAncho; const a = J.auto; const pr = pi.proporcion;
  assert.equal(pi.apron.ancho, 7); assert.equal(pi.muroPits.alto, J.barreraInterior.alto); assert.equal(pi.muroPits.grueso, J.barreraInterior.grueso); assert.equal(pi.muroPits.reja, true);
  // los mínimos en largos o anchos del auto
  assert.ok(pi.filaBoxes.ancho >= pr.boxLargos * a.largo - 1e-9, 'box ≥ 1,3 largos'); assert.equal(pr.boxLargos, 1.3);
  assert.ok(pi.viaRapida.ancho >= pr.viaAnchos * a.ancho - 1e-9, 'vía rápida ≥ 1,3 anchos'); assert.equal(pr.viaAnchos, 1.3);
  assert.ok(pi.zonaTrabajo.ancho >= pr.trabajoAnchos * a.ancho - 1e-9, 'zona de trabajo ≥ 1,3 anchos'); assert.equal(pr.trabajoAnchos, 1.3);
  assert.ok(pi.garajes.fondo >= pr.garajeLargos * a.largo - 1e-9, 'garajes ≥ 1,2 largos'); assert.equal(pr.garajeLargos, 1.2);
  const fr = [pi.apron, pi.muroPits, pi.viaRapida, pi.zonaTrabajo, pi.garajes];
  for (let i = 1; i < fr.length; i++) cerca(fr[i].desdeBorde, fr[i - 1].hastaBorde, 1e-9);
  for (const f of fr) { cerca(f.off[0], -HW - f.desdeBorde, 0.01); cerca(f.off[1], -HW - f.hastaBorde, 0.01); }
  // caben en el pasto de adentro
  cerca(pi.fondoTotal, pi.garajes.hastaBorde, 1e-9); assert.ok(pi.fondoTotal < pi.pastoDisponible, 'los pits caben en el pasto');
  for (const k of ['muroPits', 'zonaTrabajo', 'garajes']) assert.ok(pi[k].aLoLargo && pi[k].aLoLargo.hasta > pi[k].aLoLargo.desde, `${k}.aLoLargo`);
  // la fila de boxes: 5 pegados, la meta al medio del box 3; las líneas amarillas, 10 m o más afuera
  const fb = pi.filaBoxes; cerca(fb.hasta - fb.desde, 5 * fb.ancho, 1e-6); cerca(fb.desde, -fb.hasta, 1e-9);
  assert.ok(pi.lineasAmarillas[1] >= fb.hasta + 10 && pi.lineasAmarillas[0] <= fb.desde - 10);
  assert.ok(pi.muroPits.aLoLargo.hasta > pi.lineasAmarillas[1]);
  assert.equal(pi.limiteVelocidad, 60);
  assert.equal(J.escena.pitsVia, pi.viaRapida.centroOff); assert.ok(J.escena.pitsVia < -HW, 'pitsVia: off, negativo = adentro');
  assert.equal('boxes' in pi, false); assert.equal(J.boxes.length, 5);
  for (let i = 0; i < 5; i++) { const b = J.boxes[i]; cerca(b.aLoLargo.hasta - b.aLoLargo.desde, fb.ancho, 1e-9); if (i) cerca(b.aLoLargo.desde, J.boxes[i - 1].aLoLargo.hasta, 1e-9); assert.deepEqual(b.off, pi.garajes.off); assert.equal(b.cajaParada.color, b.color); }
  assert.equal(J.boxes[2].x, 0); assert.equal(new Set(J.boxes.map((b) => b.y)).size, 1);
  assert.equal(J.pianos.ancho, 1); assert.equal(J.barreraInterior.distanciaDelBorde, 7, 'la barrera sigue a 7 m del borde');
  cerca(J.barreraInterior.hasta - J.barreraInterior.desde, -J.barreraInterior.grueso, 1e-9); cerca(J.barreraInterior.desde, -HW - 7, 1e-9);
  cerca(pi.muroPits.desdeBorde, 7, 1e-9); cerca(pi.muroPits.hastaBorde, 7 + J.barreraInterior.grueso, 1e-9);
  // garajes y portones a la escala humana, y el auto con el conejo y sus orejas cabe bajo el techo y por el portón
  assert.ok(pi.garajes.portonAlto > a.alto, `portón de ${pi.garajes.portonAlto} m para un auto de ${a.alto}`); assert.ok(pi.garajes.alto > pi.garajes.portonAlto);
  for (const b of J.boxes) { assert.equal(b.porton.alto, pi.garajes.portonAlto); assert.equal(b.techo, pi.garajes.alto); }
});

test('la barrera por tramos y la calle de pits: no se cruzan, y la calle sale y vuelve al carril 1', () => {
  const B = J.barreraInterior; const tr = B.tramos; const half = J.ovalo.vuelta / 2; const pi = J.pits;
  cerca(tr[0].desde, -half, 0.01); cerca(tr[tr.length - 1].hasta, half, 0.01);
  for (let i = 1; i < tr.length; i++) assert.equal(tr[i].desde, tr[i - 1].hasta, 'tramos pegados');
  const ab = tr.filter((x) => x.tipo === 'abertura'); assert.equal(ab.length, 2);
  assert.deepEqual([ab[0].desde, ab[0].hasta], pi.entrada.cruzaLaBarrera); assert.deepEqual([ab[1].desde, ab[1].hasta], pi.salida.cruzaLaBarrera);
  const mp = tr.find((x) => x.tipo === 'muroPits'); assert.deepEqual([mp.desde, mp.hasta], [pi.muroPits.aLoLargo.desde, pi.muroPits.aLoLargo.hasta]);
  assert.deepEqual(B.amortiguadores.map((a) => a.en), [ab[0].desde, mp.desde, mp.hasta, ab[1].hasta], 'en las puntas del muro y donde empieza la barrera');
  // la calle de pits nunca pisa la barrera fuera de las aberturas, y pisa la pista solo en sus rampas
  const sobre = (m) => (m >= pi.entrada.sobreLaPista[0] - 1e-9 && m <= pi.entrada.sobreLaPista[1] + 1e-9) || (m >= pi.salida.sobreLaPista[0] - 1e-9 && m <= pi.salida.sobreLaPista[1] + 1e-9);
  for (let m = pi.entrada.separa; m <= pi.salida.dentroDelCarril1; m += 0.25) {
    const o = P.callePits(m); assert.ok(o != null, `calle en ${m}`); const w = P.anchoCallePits(m) / 2;
    const pisa = o + w > B.hasta + 1e-6 && o - w < B.desde - 1e-6; if (pisa) assert.equal(P.barreraEn(m).tipo, 'abertura', `choca con la barrera en ${m}`);
    if (!sobre(m)) assert.ok(o + w <= -J.pista.medioAncho + 1e-6, `pisa la pista en ${m}`);
  }
  assert.equal(P.callePits(pi.entrada.separa - 1), null);
  cerca(P.callePits(pi.entrada.separa), J.pista.centrosCarriles[0], 0.001, 'sale del centro del carril 1');
  cerca(P.callePits(pi.salida.dentroDelCarril1), J.pista.centrosCarriles[0], 0.001, 'termina al centro del carril 1');
  assert.equal(pi.lineaContinua.desde, pi.salida.cruzaLaBarrera[0]); assert.equal(pi.lineaContinua.hasta, pi.salida.dentroDelCarril1);
  // las rampas (experto en carreras): curva suave de 95 m o más, giro máximo de 15°; la calle sale con el ancho del carril 1 y se abre a 10,2
  const ab0 = Math.max(166, pi.entrada.cruzaLaBarrera[0] * -1); assert.equal(pi.entrada.aberturaExperto, 166);
  assert.deepEqual(pi.entrada.cruzaLaBarrera, [-ab0, -110]); assert.deepEqual(pi.salida.cruzaLaBarrera, [110, ab0]); assert.ok(ab0 <= 170, 'la abertura, cerca de la del experto');
  assert.ok(pi.muroPits.aLoLargo.desde - pi.entrada.separa >= 95 && pi.salida.dentroDelCarril1 - pi.muroPits.aLoLargo.hasta >= 95, 'rampas de 95 m o más');
  for (let m = pi.entrada.separa; m < pi.salida.dentroDelCarril1; m += 0.5) { const giro = Math.atan(Math.abs(P.callePits(m + 0.5) - P.callePits(m)) / 0.5) * 180 / Math.PI; assert.ok(giro <= 15 + 1e-6, `giro de ${giro}° en ${m}`); }
  for (let m = pi.entrada.separa + 0.5; m < pi.salida.dentroDelCarril1; m += 0.5) { const g0 = P.callePits(m) - P.callePits(m - 0.5); const g1 = P.callePits(m + 0.5) - P.callePits(m); assert.ok(Math.abs(g1 - g0) < 0.02, `quiebre en ${m}`); }
  cerca(P.anchoCallePits(pi.entrada.separa), J.pista.anchoCarril, 1e-3, 'sale con el ancho del carril 1'); cerca(P.anchoCallePits(pi.salida.dentroDelCarril1), J.pista.anchoCarril, 1e-3);
  cerca(P.anchoCallePits(0), pi.viaRapida.ancho, 1e-3, 'en la vía rápida, 10,2'); assert.match(pi.lineaContinua.nota, /solo el auto que sale de pits/);
  const nd = pi.trazadoNodos; assert.ok(nd[0][0] === pi.entrada.separa && nd[nd.length - 1][0] === pi.salida.dentroDelCarril1 && pi.trazado.length > 40);
});

test('el auto lo marca el carril (Cote, 22 dic); el GLB sin deformar; la parrilla en 2 filas desde la clave auto', () => {
  const a = J.auto; const c = J.conejo; const CW = J.pista.anchoCarril;
  assert.equal(a.anchoEnCarril, 0.9); cerca(a.ancho, 0.9 * CW, 0.002); assert.ok(a.ancho < CW - 0.5, 'el auto cabe en su carril con aire');
  cerca(a.airePorLado, (CW - a.ancho) / 2, 0.002); assert.ok(a.airePorLado > 0.3);
  // una sola escala desde el GLB: largo, ancho y alto en la proporción del modelo
  cerca(a.ancho, a.glb.ancho * a.escalaGLB, 0.01); cerca(a.largo, a.glb.largo * a.escalaGLB, 0.01); cerca(a.alto, a.glb.alto * a.escalaGLB, 0.01);
  cerca(a.largo / a.ancho, a.glb.largo / a.glb.ancho, 0.001, 'sin deformar');
  cerca(c.altoConOrejas / a.largo, c.relacionConAuto, 0.01);
  // los ojos a bordo: los del conejo, con la misma escala
  assert.ok(c.ojos > c.asiento && c.ojos < c.puntaOrejas);
  // la cámara a bordo (Code 0, 22 dic: como el FF1600 de Cote): 5,35 m sobre la pista, bajo los ojos del conejo y 1,0 m detrás de ellos
  const ab = J.camaras.find((k) => k.id === 'abordo'); assert.equal(P.camara('abordo').alto, 5.35); assert.equal(ab.alto, 5.35); assert.equal(J.escena.ojosAbordo, 5.35); assert.ok(ab.alto < c.ojos);
  assert.equal(ab.detrasDeOjos, 1); assert.ok(ab.atras >= ab.detrasDeOjos);
  assert.equal(ab.fovH, 90); assert.equal(ab.horizonte, 0.45); assert.match(ab.decidio, /^Code 0, 22 dic: opción 1, cámara bajo los ojos del conejo, como el FF1600 de Cote/);
  // las preguntas resueltas ya no están en el consejo
  assert.deepEqual(J.consejo, {}, 'el plano no tiene nada abierto');
  assert.equal(J.decididos.conejoSobreAuto.decidio, 'Code 0, 22 dic: el conejo queda en la proporción del modelo aprobado (0,705 del largo), porque Cote aprobó ese modelo y esa matriz y pidió escalar "sin deformar el modelo aprobado"');
  cerca(J.decididos.conejoSobreAuto.medido, 0.705, 0.001, 'la proporción del modelo');
  assert.match(a.decidio, /Code 0, 22 dic: 0,9, con aire para que se vea el carril; tope por la curva/);
  // la velocidad del mundo (experto en carreras): × largo del auto / largo de un F3
  assert.equal(J.velocidad.factorMundo, 2.74); cerca(J.velocidad.factorMundo, a.largo / J.velocidad.f3Largo, 0.005); assert.match(J.velocidad.regla, /velocidad del mundo = velocidad mostrada × factorMundo/);
  assert.equal('autoLargo' in J.escena, false);
  // la parrilla: 2 filas como en la F1, al centro de los carriles 2 y 3, alternando, a 1,43 largos
  const g = J.parrilla; assert.equal(g.factorLargoAuto, 1.43); cerca(g.narizPole, 1.43 * a.largo, 0.001); cerca(g.entrePuestos, 1.43 * a.largo, 0.001);
  cerca(-g.puestos[0].x - a.largo / 2, g.narizPole, 0.001);
  g.puestos.forEach((p, i) => { assert.equal(p.carril, i % 2 ? 3 : 2); assert.equal(p.lateral, J.pista.centrosCarriles[p.carril - 1]); if (i) cerca(g.puestos[i - 1].x - p.x, g.entrePuestos, 0.002); });
  assert.ok(-g.puestos[4].x + a.largo / 2 < J.ovalo.rectaLarga / 2, 'la parrilla cabe en la recta');
  assert.equal(J.gente.alto, 4.25); for (const s of ['lado', 'frente', 'arriba']) assert.ok(a.siluetas[s].length > 20, s);
});

test('letreros: el del local, en el color del local del sitio (A5)', () => {
  const m = ui.match(/const VCOLOR = (\{[^}]+\});/); assert.ok(m, 'VCOLOR en carrera-ui.js');
  const VC = vm.runInNewContext(`(${m[1]})`);
  for (const k of ['kennedy', 'frida', 'tobalaba']) { assert.equal(J.letreros.colorLocal[k], VC[k], k); assert.equal(P.letrerosColores(k)[1].fondo, VC[k]); }
  assert.deepEqual(P.letreros('kennedy'), ['KRB', 'Mercado Kennedy', 'Espacio gastronómico']); assert.equal(P.letreros('frida')[1], 'Frida Kahlo');
  assert.notEqual(P.letrerosColores('kennedy')[0].fondo, '#0c0b12', 'el KRB con contraste');
});

test('el plano dibujado calza con el JSON (A6)', () => {
  const num = (s, a) => { const r = new RegExp(`${a}="(-?[\\d.]+)"`).exec(s); return r ? +r[1] : NaN; };
  // el detalle: cada box, cada tramo de la barrera y las líneas amarillas, a su escala
  const g = /<g id="detalle" clip-path="url\(#corteDetalle\)" data-d0="-?[\d.]+" data-d1="-?[\d.]+" data-ux0="([\d.]+)" data-vy0="([\d.]+)" data-escala="([\d.]+)">/.exec(SVG); assert.ok(g, 'grupo del detalle');
  const ux0 = +g[1]; const ds = +g[3]; const dd0 = +/data-d0="(-?[\d.]+)"/.exec(g[0])[1]; const dd1 = +/data-d1="(-?[\d.]+)"/.exec(g[0])[1]; const dM = (px) => (px - ux0) / ds;
  for (const b of J.boxes) { const r = new RegExp(`<rect [^>]*data-box="${b.box}"[^>]*>`).exec(SVG) || []; const el = r[0] || ''; const re = /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/.exec(el);
    assert.ok(re, `box ${b.box}`); cerca(dM(+re[1]), b.aLoLargo.desde, 0.05, `box ${b.box} desde`); cerca(+re[2] / ds, b.ancho, 0.05, `box ${b.box} ancho`); }
  const tramos = [...SVG.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*data-tramo="(\w+)" data-desde="(-?[\d.]+)" data-hasta="(-?[\d.]+)"/g)];
  assert.ok(tramos.length >= 3);
  for (const t of tramos) { const tr = J.barreraInterior.tramos.find((x) => x.tipo === t[3] && x.desde === +t[4]); assert.ok(tr, t[3]);
    cerca(dM(+t[1]), Math.max(tr.desde, dd0), 0.05, `${t[3]} desde`); cerca(dM(+t[1] + +t[2]), Math.min(tr.hasta, dd1), 0.05, `${t[3]} hasta`); }
  for (const x of J.pits.lineasAmarillas) { const r = new RegExp(`data-linea="${x}" x1="([\\d.]+)"`).exec(SVG); assert.ok(r); cerca(dM(+r[1]), x, 0.05, `línea ${x}`); }
  // el dibujo del detalle termina dentro de su tarjeta (diseñador)
  const card = /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="[\d.]+" rx="14"[^>]*\/>\s*<text[^>]*>DETALLE/.exec(SVG) || /<clipPath id="corteDetalle"><rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/.exec(SVG);
  assert.ok(card); assert.ok(ux0 + dd1 * ds < +card[1] + +card[2] - 20, 'el detalle se sale de su tarjeta');
  // el plano: su escala y el centro
  const p = /<g id="plano" data-ox="([\d.]+)" data-oy="([\d.]+)" data-escala="([\d.]+)">/.exec(SVG); assert.ok(p); assert.ok(num(p[0], 'data-escala') > 0);
  assert.match(SVG, /1042,0 m/); assert.match(SVG, /GRAND/); assert.match(SVG, /PRIX/); assert.match(SVG, /PLANO MAESTRO/);
  // nada de lo que decide el consejo en el plano para Cote (D18); va aparte
  assert.doesNotMatch(SVG, /PARA EL CONSEJO|decide el consejo|casi lo mismo|ojos a 1,05/);
  const SC = fs.readFileSync(path.join(RAIZ, 'docs/gran-premio-plano-consejo.svg'), 'utf8'); assert.match(SC, /PARA EL CONSEJO/); assert.match(SC, /Nada abierto/); assert.match(SC, /DECIDIDO · CONEJO Y AUTO/); assert.doesNotMatch(SC, /CURVAS|6,2 g/);
  assert.doesNotMatch(SC, /LARGO DEL AUTO|OJOS A BORDO|2,76|Propuesto/, 'nada de lo que ya decidió Cote');
  // letra mínima (D19): 16 px a 2560 de ancho = unos 11,5 px en un portátil de 1843
  for (const m of SVG.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+m[1] >= 16, `letra de ${m[1]} px`);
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


test('las cámaras, para el auto de 11 m: sobre los autos, fuera del muro y las tribunas, y ven los autos enteros', () => {
  const a = J.auto; const HW = J.pista.medioAncho; const C = J.pista.centrosCarriles; const T = J.tribunas; const cam = (id) => P.camara(id);
  const Y0A = J.alturas.bordeInterior; const zP = (o, g) => Y0A + (o + HW) * Math.tan((g * Math.PI) / 180);
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; const n = (p) => { const l = Math.sqrt(dot(p, p)); return p.map((v) => v / l); };
  // ¿se ven todos los puntos desde «c» mirando a «m», con lente vertical v y horizontal h (grados)?
  const ve = (c, m, pts, v, h) => { const f = n(sub(m, c)); const r = n(cr(f, [0, 0, 1])); const u = cr(r, f);
    return pts.every((q) => { const d = sub(q, c); const z = dot(d, f); return z > 0 && Math.abs(Math.atan2(dot(d, r), z)) <= (h * Math.PI) / 360 && Math.abs(Math.atan2(dot(d, u), z)) <= (v * Math.PI) / 360; }); };
  const caja = (sy, x, o) => { const pts = []; [-1, 1].forEach((i) => [-1, 1].forEach((j) => [0, a.alto].forEach((h) => pts.push([x + (i * a.largo) / 2, sy * (J.ovalo.lineaCentral.semiY + o + (j * a.ancho) / 2), zP(o, 3) + h])))); return pts; };
  const encuadre = (sy, x) => caja(sy, x, C[0]).concat(caja(sy, x, C[3]), [-1, 1].map((i) => [x + (i * a.largo) / 2, sy * (J.ovalo.lineaCentral.semiY - HW), zP(-HW, 3)]), [-1, 1].map((i) => [x + (i * a.largo) / 2, sy * (J.ovalo.lineaCentral.semiY + HW), zP(HW, 3)]));
  const pos = (c) => [c.x, c.y, c.altoAbsoluto]; const mira = (c) => [c.mira.x, c.mira.y, zP(0, 3) + c.mira.alto];
  // 1) cada cámara fija va 2 m o más sobre el techo de los autos (el borde exterior de la pista donde está + el alto del auto)
  const techo = { frente: J.alturas.bordeExterior.curvasYLados, costado: J.alturas.bordeExterior.rectaPlana, meta: J.alturas.bordeExterior.rectaPlana, dron: J.alturas.bordeExterior.curvasYLados };
  for (const id of ['dron', 'frente', 'costado', 'meta']) assert.ok(cam(id).altoAbsoluto >= techo[id] + a.alto + 2 - 1e-9, `${id} bajo los autos: ${cam(id).altoAbsoluto}`);
  assert.ok(a.alto > 11 && a.alto < 11.1);
  // la de por detrás, más alta que el auto; la de a bordo es la vista del conejo (justificado: va en sus ojos, dentro de su auto)
  assert.ok(cam('atras').alto > a.alto); assert.ok(cam('abordo').alto < J.conejo.ojos); assert.match(cam('abordo').nota, /bajo los ojos del conejo/);
  // 2) fuera del muro y de las tribunas: frente entre el muro y la tribuna; costado y meta detrás de su tribuna y sobre el público
  const fr = cam('frente'); assert.ok(fr.off > J.muroExterior.desde + J.muroExterior.grueso && fr.off < T.desde, 'frente entre el muro y la tribuna');
  const tr = J.camarasRegla.tribunas;
  for (const [id, t] of [['costado', tr.rectaOpuesta], ['meta', tr.rectaMeta]]) { const c = cam(id); assert.ok(c.off > t.hasta, `${id} detrás de la tribuna`); assert.ok(c.altoAbsoluto > t.arriba, `${id} sobre el público`); }
  cerca(tr.rectaOpuesta.hasta - tr.rectaOpuesta.desde, T.filas.rectaOpuesta * T.profundidadFila, 1e-6); cerca(tr.rectaMeta.hasta - tr.rectaMeta.desde, T.filas.rectaMeta * T.profundidadFila, 1e-6);
  // 3) cada una ve los autos enteros (carril 1 y carril 4, con orejas) y la pista a lo ancho
  assert.ok(ve(pos(cam('costado')), mira(cam('costado')), encuadre(-1, 0), cam('costado').fov, cam('costado').fovH), 'costado');
  assert.ok(ve(pos(cam('meta')), mira(cam('meta')), encuadre(1, 0), cam('meta').fov, cam('meta').fovH), 'meta');
  for (let x = fr.veDesde; x <= fr.veHasta; x += 5) { const pts = encuadre(1, x); const m = [0, 1, 2].map((k) => pts.reduce((s0, q) => s0 + q[k], 0) / pts.length); assert.ok(ve(pos(fr), m, pts, fr.fov, fr.fovH), `frente en ${x}`); }
  // por detrás: el auto entero y la pista a lo ancho
  const at = cam('atras'); const pa = caja(0, 0, 0).map((q) => [q[0], q[1], q[2] - zP(0, 3)]).concat([[0, -HW, 0], [0, HW, 0]]);
  const inc = (at.inclinacion * Math.PI) / 180; assert.ok(ve([-at.atras, 0, at.alto], [-at.atras + Math.cos(inc), 0, at.alto + Math.sin(inc)], pa, at.fov, at.fovH), 'por detrás');
  // el dron, mirando abajo: el óvalo entero (borde exterior) con los 5 autos
  const d = cam('dron'); const bx = J.ovalo.bordeExterior;
  assert.ok(bx.semiX <= d.alto * Math.tan((d.fovH * Math.PI) / 360) && bx.semiY <= d.alto * Math.tan((d.fov * Math.PI) / 360), 'el dron ve el óvalo entero');
  assert.equal(J.escena.dronAltura, d.alto); assert.equal(d.tipo, 'fija'); assert.equal('sigue' in d, false); assert.equal('dronGiro' in J.escena, false);
});

test('normal y cámaras', () => {
  const n = P.normal(0); assert.ok(Math.abs(n.x) < 1e-9 && Math.abs(n.y - 1) < 1e-9);
  assert.deepEqual(J.camaras.map((c) => c.id), ['dron', 'frente', 'costado', 'atras', 'abordo', 'meta']);
});

test('la escala humana (Cote, 22 dic: punto medio, ×2,5): la gente y lo construido para ella salen de un solo factor', () => {
  const E = J.escalaHumana; const k = E.factor; const b = E.base; const HW = J.pista.medioAncho; const x = (n) => Math.round(b[n] * k * 1000) / 1000;
  assert.equal(k, 2.5); assert.equal(E.decidio, 'Cote, 22 dic: punto medio (×2,5)'); assert.equal('opciones' in E, false);
  for (const n of Object.keys(b)) assert.equal(E.valores[n], x(n), n);
  // la gente
  assert.equal(J.gente.alto, x('persona')); assert.equal(J.gente.sentada, x('sentada')); assert.equal(J.gente.ojos, x('ojos')); assert.equal(J.escena.genteSentada, J.gente.sentada);
  // tribunas, muro, reja, letreros, barrera, muro de pits, amortiguadores y garajes
  const T = J.tribunas; assert.equal(T.profundidadFila, x('filaProfundidad')); assert.equal(T.subidaFila, x('filaSubida')); assert.equal(T.base, x('tribunaBase')); assert.equal(T.butacaCada, x('butaca'));
  cerca(T.desde, J.muroExterior.desde + x('pasilloTribuna'), 1e-9);
  const M = J.muroExterior; assert.equal(M.alto, x('muroAlto')); assert.equal(M.grueso, x('muroGrueso'));
  const R = J.reja; assert.equal(R.hastaAlto, x('rejaAlto')); assert.equal(R.desdeAlto, M.alto); assert.equal(R.postesCada, x('rejaPostes')); cerca(R.distancia, M.desde + x('rejaDistancia'), 1e-9);
  assert.ok(R.distancia > M.desde && R.distancia < M.desde + M.grueso, 'la reja va sobre el muro');
  const L = J.letreros; assert.equal(L.ancho, x('letreroAncho')); assert.equal(L.alto, x('letreroAlto')); assert.equal(L.centroAlto, x('letreroCentro')); assert.equal(L.cada, x('letreroCada'));
  cerca(L.distancia, M.desde, 1e-9, 'el letrero, en la cara del muro'); assert.ok(L.centroAlto - L.alto / 2 >= -1e-9 && L.centroAlto + L.alto / 2 <= M.alto + 1e-3, 'el letrero, pintado en el muro (no sube sobre él)'); assert.equal(J.escena.letreroAncho, L.ancho); assert.equal(J.escena.letreroAltura, L.centroAlto);
  const B = J.barreraInterior; assert.equal(B.alto, x('barreraAlto')); assert.equal(B.grueso, x('barreraGrueso')); assert.equal(J.escena.barreraAlto, B.alto); assert.equal(J.escena.barreraGrueso, B.grueso);
  for (const a of B.amortiguadores) { assert.equal(a.ancho, x('amortiguadorAncho')); cerca(a.hasta - a.desde, x('amortiguadorLargo'), 1e-9); cerca(a.off[1] - a.off[0], a.ancho, 1e-9, 'su ancho'); }
  assert.equal(J.pits.garajes.alto, Math.max(x('garajeAlto'), Math.ceil((J.auto.alto + 1.5) * 10 - 1e-9) / 10));
  // la pista, los carriles y el auto no cambian
  assert.equal(J.pista.ancho, 34.7); assert.equal(J.pista.anchoCarril, 8.675); cerca(J.auto.ancho, 0.9 * 8.675, 0.01); cerca(J.auto.alto, 11.036, 0.01);
  // las cámaras quedan sobre la gente (parada junto a ellas o sentada en la tribuna de enfrente)
  for (const c of J.camaras) if (c.altoAbsoluto != null && c.id !== 'dron') assert.ok(c.alto > J.gente.alto + 2, `${c.id} sobre la gente`);
  // las vistas del auto: recortes del GLB aprobado con fondo transparente, del tamaño del auto en metros
  const rc = J.auto.recortes; assert.ok(rc && rc.vistas.lado && rc.vistas.frente && rc.vistas.arriba);
  for (const v of Object.keys(rc.vistas)) for (const f of rc.vistas[v].archivos) { const png = fs.readFileSync(path.join(RAIZ, rc.carpeta, f)); assert.equal(png.readUInt32BE(0), 0x89504e47); assert.equal(png[25], 6, `${f}: RGBA con alfa`); }
  cerca(rc.vistas.lado.ancho, J.auto.largo, 0.05); cerca(rc.vistas.lado.alto, J.auto.alto, 0.05); cerca(rc.vistas.frente.ancho, J.auto.ancho, 0.05); cerca(rc.vistas.arriba.alto, J.auto.ancho, 0.05);
  assert.doesNotMatch(SVG, /siluetaLado|data-silueta/);
});

test('los amortiguadores (experto en carreras, 22 dic): de qué lado de la barrera van, con su ancho, y ninguno toca la calle de pits', () => {
  const B = J.barreraInterior; const pi = J.pits; const MPF = pi.muroPits.aLoLargo.hasta;
  assert.equal(B.amortiguadores.length, 4);
  for (const a of B.amortiguadores) {
    assert.equal(a.ancho, 2.5); assert.ok(a.off[0] < a.off[1]);
    if (Math.abs(a.en) === MPF) { assert.equal(a.sobresaleHacia, 'el apron'); assert.equal(a.off[0], B.hasta, 'pegado a la cara de la vía rápida, sobresale al apron'); }
    else { assert.equal(a.sobresaleHacia, 'el pasto'); assert.equal(a.off[1], B.desde, 'pegado a la cara del apron, sobresale al pasto'); }
    // ninguno toca la calle de pits (vía rápida ni rampas)
    for (let m = a.desde; m <= a.hasta + 1e-9; m += 0.1) { const o = P.callePits(m); if (o == null) continue; const w = P.anchoCallePits(m) / 2;
      assert.ok(o + w <= a.off[0] + 1e-6 || o - w >= a.off[1] - 1e-6, `el amortiguador en ${a.en} toca la calle en ${m.toFixed(1)}`); }
  }
  // el dibujo usa el ancho del JSON
  const d = /<g id="amortiguadores"[^>]*data-ancho="([\d.]+)"/.exec(SVG); assert.ok(d, 'los amortiguadores en el plano'); assert.equal(+d[1], B.amortiguadores[0].ancho);
});

test('Meta y Costado (experto en carreras, 22 dic): ven por encima del muro (letreros pintados en su cara) y del público', () => {
  const HW = J.pista.medioAncho; const M = J.muroExterior; const T = J.tribunas; const tr = J.camarasRegla.tribunas; const cs = J.pista.centrosCarriles; const a = J.auto;
  const Y0 = J.alturas.bordeInterior; const zP = (o) => Y0 + (o + HW) * Math.tan((J.peralte.rectaLarga * Math.PI) / 180); const apoyo = J.alturas.bordeExterior.rectaPlana;
  const tapa = (o, z, t) => { if (o >= M.desde && o <= M.desde + M.grueso && z <= apoyo + M.alto) return true;
    if (o >= t.desde && o <= t.hasta) { const fila = Math.min(t.hasta, o) - t.desde; if (z <= apoyo + T.base + (Math.floor(fila / T.profundidadFila) + 1) * T.subidaFila + J.gente.sentada) return true; } return false; };
  const ve = (c, t, o, z) => { for (let k = 1; k < 400; k++) { const s = k / 400; if (tapa(c.off + (o - c.off) * s, c.altoAbsoluto + (z - c.altoAbsoluto) * s, t)) return false; } return true; };
  const meta = J.camaras.find((c) => c.id === 'meta'); const cost = J.camaras.find((c) => c.id === 'costado');
  // los letreros no suben sobre el muro: el muro es lo más alto del borde
  assert.ok(J.letreros.centroAlto + J.letreros.alto / 2 <= M.alto + 1e-3);
  // Meta: la nariz de los autos de los 4 carriles sobre la línea de meta, del asfalto a las orejas
  for (const c of cs) for (let h = 0; h <= 1.0001; h += 0.05) assert.ok(ve(meta, tr.rectaMeta, c, zP(c) + h * a.alto), `Meta no ve la nariz del carril ${cs.indexOf(c) + 1} a ${h.toFixed(2)} del alto`);
  // Costado: los autos de los 4 carriles enteros (la cámara mira de lado: la línea de vista es la misma a lo largo del auto)
  for (const c of cs) for (let h = 0; h <= 1.0001; h += 0.05) assert.ok(ve(cost, tr.rectaOpuesta, c, zP(c) + h * a.alto), `Costado no ve el carril ${cs.indexOf(c) + 1} a ${h.toFixed(2)} del alto`);
  // y las tres cámaras fijas calculadas dicen quién las decidió
  for (const id of ['frente', 'costado', 'meta']) assert.equal(J.camaras.find((c) => c.id === id).decidio, 'autor (Code 1), por cálculo', id);
  assert.equal(J.pits.entrada.decidio, 'autor (Code 1), por cálculo'); assert.equal(J.pits.salida.decidio, 'autor (Code 1), por cálculo');
});
