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
  for (const k of ['medioAncho', 'vuelta', 'pianoAncho', 'barreraOff', 'barreraAlto', 'barreraGrueso', 'letreroAncho', 'pitsVia', 'dronAltura']) assert.equal(typeof J.escena[k], 'number', k); // lo que lee gp3d.js
  // una sola fuente por clave, y sin lo que decide el consejo (A1, A4)
  for (const k of ['autoLargo', 'ojosAbordo', 'conejoAlto', 'medioAnchoAbordo', 'vueltaM', 'pianoAlto']) assert.equal(k in J.escena, false, `escena.${k} no va`);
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
  const h = o.tele.hoy; assert.equal(h.ojos.valor, 1.42); assert.match(fs.readFileSync(path.join(PUB, 'gp3d.js'), 'utf8'), /var EYE_A = 1\.42;/);
  assert.match(ui, /const GP_PISTA_M = 1042;/); assert.equal(h.vuelta.valor, 1042); assert.equal('estadioHoy' in o.tele, false);
});

test('la pista entera del tablero: 34,7 m en planta, 5 carriles de 6,94', () => {
  const o = J.ovalo; assert.equal(J.pista.carriles, 5);
  cerca(J.pista.ancho, o.lienzo.T * o.metrosPorPixel, 0.01, 'la pista del tablero'); cerca(J.pista.ancho, 34.7, 0.05); cerca(J.pista.anchoCarril, 6.94, 0.01);
  cerca(J.pista.carriles * J.pista.anchoCarril, J.pista.ancho, 0.01); assert.equal(P.ancho(0.37), J.pista.ancho);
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

test('pits reglamentarios en la recta de la meta, todo con nombre en el JSON (A3, A4)', () => {
  const pi = J.pits; const HW = J.pista.medioAncho;
  assert.equal(pi.apron.ancho, 7); assert.equal(pi.muroPits.alto, 1); assert.equal(pi.muroPits.grueso, 0.6); assert.equal(pi.muroPits.reja, true);
  assert.equal(pi.viaRapida.ancho, 3.3); assert.equal(pi.zonaTrabajo.ancho, 8.2); assert.equal(pi.zonaTrabajo.recuadros, 5); assert.equal(pi.garajes.fondo, 6); assert.equal(pi.anchoPitLane, 11.5);
  const fr = [pi.apron, pi.muroPits, pi.viaRapida, pi.zonaTrabajo, pi.garajes];
  for (let i = 1; i < fr.length; i++) assert.equal(fr[i].desdeBorde, fr[i - 1].hastaBorde);
  for (const f of fr) { cerca(f.off[0], -HW - f.desdeBorde, 0.01); cerca(f.off[1], -HW - f.hastaBorde, 0.01); }
  for (const k of ['muroPits', 'zonaTrabajo', 'garajes']) assert.ok(pi[k].aLoLargo && pi[k].aLoLargo.hasta > pi[k].aLoLargo.desde, `${k}.aLoLargo`);
  assert.equal(pi.limiteVelocidad, 60); assert.deepEqual(pi.lineasAmarillas, [-60, 60]); assert.equal(pi.entrada.separa, -166); assert.equal(pi.salida.dentroDelCarril1, 235);
  assert.equal(J.escena.pitsVia, pi.viaRapida.centroOff); assert.ok(J.escena.pitsVia < -HW, 'pitsVia: off, negativo = adentro');
  assert.equal('boxes' in pi, false); assert.equal(pi.filaBoxes.desde, -15); assert.equal(pi.filaBoxes.hasta, 15);
  assert.equal(J.boxes.length, 5);
  for (let i = 0; i < 5; i++) { const b = J.boxes[i]; assert.equal(b.aLoLargo.hasta - b.aLoLargo.desde, 6); if (i) assert.equal(b.aLoLargo.desde, J.boxes[i - 1].aLoLargo.hasta); assert.deepEqual(b.off, pi.garajes.off); assert.equal(b.cajaParada.color, b.color); }
  assert.equal(J.boxes[2].x, 0); assert.equal(new Set(J.boxes.map((b) => b.y)).size, 1);
  assert.equal(J.pianos.ancho, 1); assert.equal(J.barreraInterior.alto, 1); assert.equal(J.barreraInterior.grueso, 0.6); assert.equal(J.barreraInterior.distanciaDelBorde, 7);
});

test('la barrera por tramos y la calle de pits: no se cruzan, y la salida entra al carril 1 (S1, S4)', () => {
  const B = J.barreraInterior; const tr = B.tramos; const half = J.ovalo.vuelta / 2;
  cerca(tr[0].desde, -half, 0.01); cerca(tr[tr.length - 1].hasta, half, 0.01);
  for (let i = 1; i < tr.length; i++) assert.equal(tr[i].desde, tr[i - 1].hasta, 'tramos pegados');
  const ab = tr.filter((x) => x.tipo === 'abertura'); assert.deepEqual(ab.map((x) => [x.desde, x.hasta]), [[-144, -121], [119, 133]]);
  const mp = tr.find((x) => x.tipo === 'muroPits'); assert.deepEqual([mp.desde, mp.hasta], [-121, 119]); assert.deepEqual([J.pits.muroPits.aLoLargo.desde, J.pits.muroPits.aLoLargo.hasta], [-121, 119]);
  assert.deepEqual(B.amortiguadores.map((a) => a.en), [-144, -121, 119, 133]);
  assert.deepEqual(J.pits.entrada.cruzaLaBarrera, [-144, -121]); assert.deepEqual(J.pits.salida.cruzaLaBarrera, [119, 133]);
  // la calle de pits (3,3 m) nunca pisa la barrera fuera de las aberturas, y va siempre adentro de la pista hasta reincorporarse
  const w = J.pits.anchoCalle / 2; const pi = J.pits;
  for (let m = pi.entrada.separa; m <= pi.salida.dentroDelCarril1; m += 0.25) {
    const o = P.callePits(m); assert.ok(o != null, `calle en ${m}`);
    const pisa = o + w > B.hasta && o - w < B.desde; if (pisa) assert.equal(P.barreraEn(m).tipo, 'abertura', `choca con la barrera en ${m}`);
    if (m < pi.lineaContinua.hasta) assert.ok(o + w <= -J.pista.medioAncho + 1e-6, `pisa la pista en ${m}`);
  }
  assert.equal(P.callePits(pi.entrada.separa - 1), null);
  cerca(P.callePits(pi.salida.dentroDelCarril1), J.pista.centrosCarriles[0], 0.01, 'termina en el carril 1');
  cerca(P.callePits(pi.entrada.separa) + w, -J.pista.medioAncho, 0.01, 'se separa junto a la pista');
  assert.ok(pi.lineaContinua.desde === pi.salida.cruzaLaBarrera[0] && pi.lineaContinua.hasta < pi.salida.dentroDelCarril1);
  const nd = pi.trazadoNodos; assert.ok(nd[0][0] === -166 && nd[nd.length - 1][0] === 235 && pi.trazado[0][0] === -166 && pi.trazado.length > 40);
});

test('el auto y los ojos los decide el consejo; la parrilla sale del largo del auto (A1, S3)', () => {
  const a = J.auto; const c = J.conejo; const k = J.consejo;
  assert.ok(a.largo > 0 && /consejo/.test(a.estado));
  cerca(c.altoConOrejas / a.largo, c.relacionConAuto, 0.01); cerca(a.largo / a.glb.largo * a.glb.alto, a.alto, 0.01);
  assert.deepEqual(k.autoLargo.opciones.map((o) => o.largo), [a.largo, 2.76]); assert.equal(k.autoLargo.opciones[1].ancho, 1.8);
  assert.deepEqual(k.ojos.opciones.map((o) => o.alto).slice(1), [1.42, 0.8]); cerca(k.conejoSobreAuto.medido, 0.705, 0.01); assert.equal(k.curvas.g240, 6.2);
  assert.equal(P.camara('abordo').alto, null);
  const g = J.parrilla; assert.equal(g.factorLargoAuto, 1.43); cerca(g.narizPole, 1.43 * a.largo, 0.001); cerca(g.entrePuestos, 1.43 * a.largo, 0.001);
  cerca(-g.puestos[0].x - a.largo / 2, g.narizPole, 0.001);
  for (let i = 1; i < 5; i++) cerca(g.puestos[i - 1].x - g.puestos[i].x, g.entrePuestos, 0.002);
  assert.match(g.tele, /×9,7/);
  assert.equal(J.gente.alto, 1.7); for (const s of ['lado', 'frente', 'arriba']) assert.ok(a.siluetas[s].length > 20, s);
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
  const SC = fs.readFileSync(path.join(RAIZ, 'docs/gran-premio-plano-consejo.svg'), 'utf8'); assert.match(SC, /PARA EL CONSEJO/); assert.match(SC, /2,76/);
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


test('normal y cámaras', () => {
  const n = P.normal(0); assert.ok(Math.abs(n.x) < 1e-9 && Math.abs(n.y - 1) < 1e-9);
  assert.deepEqual(J.camaras.map((c) => c.id), ['dron', 'frente', 'costado', 'atras', 'abordo', 'meta']);
});
