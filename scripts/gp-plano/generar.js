// Grand Prix: el PLANO MAESTRO (Cote por Code 0, 22 dic: «el porte de la pista es exactamente igual al que se ve alrededor de
// los participantes… tiene que tener directa relación con lo que se ve desde arriba y con lo que se ve en la transmisión en
// vivo desde las distintas cámaras. Las proporciones se tienen que mantener… Creo que es momento de vectorizar. Tanto los
// autos como las pistas, como los tamaños, y eso primero definirlo, y luego, en base a eso, el resto ir superponiéndolo»).
//
// Este script es la única fuente de las medidas. Deja:
//   public/gp-plano.json        los números (línea central en metros, anchos, alturas, auto, conejo, cámaras, letreros, parrilla)
//   public/gp-plano.js          el lector (window.GP_PLANO), con los mismos datos adentro (entre las marcas)
//   docs/gran-premio-plano.svg  el plano dibujado a escala, para Cote
// Uso: node scripts/gp-plano/generar.js
//
// La forma del óvalo es EXACTAMENTE la de la tele (carrera-ui.js): la línea central del carril del medio de
// laneRect(geoFor(1600, 900, 'full'), 2), con pointAt; la misma que ya usan la vista 3D, el video y el mapa. La escala la da
// el ancho: los 5 carriles de la tele (g.T px) son 5 x 2,6 m = 13 m.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '../..');
const GLB = require('./auto-medidas.json'); // medido con medir-glb.js sobre docs/entregas/gp-matriz/auto-1-rojo.glb (rama code0/gp-matriz)

const r3 = (n) => Math.round(n * 1000) / 1000;
const r2 = (n) => Math.round(n * 100) / 100;
const D2R = Math.PI / 180;

// ---------- 1. El óvalo de la tele, en píxeles (copia fiel de geoFor + laneRect de carrera-ui.js, modo 'full' apaisado) ----------
const LIENZO = { W: 1600, H: 900, modo: 'full', carril: 2 };
const g = (() => {
  const { W, H } = LIENZO; const mx = W * 0.014; const my = H * 0.028; const T = H * 0.142;
  const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2);
  return { W, H, mx, my, T, R, lw: T / 5 };
})();
const inset = g.T - g.lw * (LIENZO.carril + 0.5); // = T / 2: la línea central
const PISTA = { ancho: 13, carriles: 5, anchoCarril: 2.6 };
const K = PISTA.ancho / g.T; // metros por píxel del lienzo de 1600 x 900
const CL = { semiX: (g.W / 2 - g.mx - inset) * K, semiY: (g.H / 2 - g.my - inset) * K, radio: (g.R - inset) * K }; // la línea central
const HW = PISTA.ancho / 2;
const rectaLarga = 2 * (CL.semiX - CL.radio); const rectaCorta = 2 * (CL.semiY - CL.radio);
const VUELTA = 2 * rectaLarga + 2 * rectaCorta + 2 * Math.PI * CL.radio;

// un rectángulo redondeado (semiX, semiY, radio) recorrido como pointAt: parte abajo al medio (la meta), va a la derecha, sube,
// va por arriba a la izquierda, baja y vuelve. x a la derecha, y hacia abajo del plano (la tribuna principal). off: + afuera
function punto(f, off) {
  const a = CL.semiX; const b = CL.semiY; const r = CL.radio; const hs = 2 * (a - r); const vs = 2 * (b - r); const arc = (Math.PI / 2) * r;
  const seg = [hs / 2, arc, vs, arc, hs, arc, vs, arc, hs / 2]; const total = seg.reduce((s, v) => s + v, 0);
  let d = (((f % 1) + 1) % 1) * total; let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
  const t = seg[i] ? d / seg[i] : 0;
  const corner = (cx, cy, a0) => { const an = a0 - t * (Math.PI / 2); return { x: cx + r * Math.cos(an), y: cy + r * Math.sin(an), h: an - Math.PI / 2 }; };
  let p;
  switch (i) {
    case 0: p = { x: d, y: b, h: 0 }; break;
    case 1: p = corner(a - r, b - r, Math.PI / 2); break;
    case 2: p = { x: a, y: b - r - d, h: -Math.PI / 2 }; break;
    case 3: p = corner(a - r, -b + r, 0); break;
    case 4: p = { x: a - r - d, y: -b, h: -Math.PI }; break;
    case 5: p = corner(-a + r, -b + r, -Math.PI / 2); break;
    case 6: p = { x: -a, y: -b + r + d, h: Math.PI / 2 }; break;
    case 7: p = corner(-a + r, b - r, Math.PI); break;
    default: p = { x: -a + r + d, y: b, h: 0 };
  }
  const o = off || 0; const nx = -Math.sin(p.h); const ny = Math.cos(p.h); // la normal hacia afuera
  return { x: p.x + nx * o, y: p.y + ny * o, h: p.h, nx, ny };
}

// ---------- 2. El auto medido (GLB) y su escala ----------
// El GLB es una sola malla: el autito con el conejo sentado. Medidas en unidades del modelo (normalizado a 1 de largo).
const ASIENTO_Y = -0.30; // la base del conejo (el cojín del asiento), medida en la vista de lado del GLB
const VISOR_Y = 0.09; // el centro de la pantalla de la cara (los ojos)
const CASCO_Y = 0.235; // lo alto del casco, donde nacen las orejas
const CASCO_Z = -0.105; // el centro del casco, hacia atrás del centro del auto
const conejoMod = GLB.max[1] - ASIENTO_Y; // del asiento a la punta de las orejas
const CONEJO_M = 1.5; // Cote, 22 dic: «conejo de 1,5 m con orejas»
const AUTO_LARGO = r2(CONEJO_M / (conejoMod / GLB.caja.largo_z)); // el largo que deja al conejo en 1,5 m
const SA = AUTO_LARGO / GLB.caja.largo_z; // metros por unidad del modelo
const y0m = GLB.min[1]; const alt = (y) => r3((y - y0m) * SA); // altura sobre el asfalto
const AUTO = {
  largo: AUTO_LARGO, ancho: r3(GLB.caja.ancho_x * SA), alto: r3(GLB.caja.alto_y * SA),
  escalaGLB: r3(SA), alturaCapot: alt(-0.08),
  glb: {
    archivo: 'docs/entregas/gp-matriz/auto-1-rojo.glb (rama code0/gp-matriz)', medidoCon: 'scripts/gp-plano/medir-glb.js (accessors del GLB con las transformaciones de los nodos)',
    unidades: 'del modelo (normalizado a 1 de largo)', ejes: GLB.ejes, largo: GLB.caja.largo_z, ancho: GLB.caja.ancho_x, alto: GLB.caja.alto_y, min: GLB.min, max: GLB.max,
    vertices: GLB.vertices, triangulos: GLB.triangulos,
  },
  // las siluetas del modelo, ya en metros: de lado [adelante, alto], de frente [lado, alto], desde arriba [adelante, lado];
  // el centro del auto en 0 y el asfalto en alto 0 (para dibujar el auto vectorizado en la tele, el GC o el video)
  siluetas: {
    lado: GLB.siluetas.lado.map(([z, y]) => [r3(z * SA), alt(y)]),
    frente: GLB.siluetas.frente.map(([x, y]) => [r3(x * SA), alt(y)]),
    arriba: GLB.siluetas.arriba.map(([z, x]) => [r3(z * SA), r3(x * SA)]),
  },
};
const CONEJO = {
  altoConOrejas: r3(conejoMod * SA), medido: 'sentado, del asiento a la punta de las orejas',
  asiento: alt(ASIENTO_Y), puntaOrejas: alt(GLB.max[1]), casco: alt(CASCO_Y), ojos: alt(VISOR_Y),
  relacionConAuto: r3((conejoMod * SA) / AUTO_LARGO),
  nota: 'En el GLB el conejo va sentado; parado (con piernas) mediría cerca de 0,9 largos del auto.',
};
const GENTE = { alto: 1.7, sentada: 1.3, ojos: 1.58 };
const OJOS_ABORDO = { alto: CONEJO.ojos, atras: r3(-CASCO_Z * SA) };

// ---------- 3. Lo que rodea la pista (todo medido desde la línea central; + afuera, - adentro) ----------
const PIANO = { lado: 'adentro, en toda la vuelta', desde: -HW, hasta: -HW - 1.3, ancho: 1.3, altoAfuera: 0.09, altoAdentro: 0.012, bloque: 3, colores: ['#e3141c', '#f6f4ee'], forma: 'plano, con una rampa suave que baja hasta el asfalto (0,09 m junto al pasto a 0,012 m junto a la pista), en degradé' };
const BARRERA = { lado: 'adentro, en todo el borde', distanciaDelBorde: 1.5, desde: -HW - 1.5, hasta: -HW - 1.5 - 0.35, alto: 0.9, grueso: 0.35, bloque: 2, colores: ['#d9161e', '#f2f2f4'] };
const APRON = { ancho: 7, inclinacion: 3, nota: 'franja de pasto de adentro, desde el borde, con 3° de peralte' };
const LINEA_BLANCA = { desde: HW + 0.05, hasta: HW + 0.35, ancho: 0.3 };
const MURO = { desde: HW + 0.35, alto: 1.15, grueso: 0.9, nota: 'muro SAFER justo afuera de la pista; arriba, una losa de 0,9 m' };
const REJA = { distancia: HW + 0.35 + 0.8, desdeAlto: 1.15, hastaAlto: 5.2, postesCada: 7 };
const LETREROS = {
  distancia: HW + 0.35 + 0.3, ancho: 6.2, alto: 1.15, centroAlto: 1.75, cada: 7, deCaraA: 'la pista (nunca en espejo)',
  textos: ['KRB', '{local}', 'Espacio gastronómico'],
  colores: [{ fondo: '#0c0b12', letra: '#ffffff' }, { fondo: '#7350c8', letra: '#ffffff' }, { fondo: '#f4bf5a', letra: '#1a1424' }],
  locales: { frida: 'Frida Kahlo', kennedy: 'Mercado Kennedy', tobalaba: 'Tobalaba' }, sinLocal: 'KRB Stage',
  nota: '{local} es el local de la sala abierta (st.venue)',
};
const TRIBUNAS = {
  desde: HW + 0.35 + 4, profundidadFila: 0.85, subidaFila: 0.5, base: 1.6, butacaCada: 0.8, tramo: 0.055, cada: 0.062, primera: 0.004,
  filas: { rectaMeta: 18, rectaOpuesta: 14, resto: 11 }, techo: { alto: 4.2, vuelo: 9 },
  colores: ['#2e52b8', '#bf2933', '#7350c8', '#33383f'],
};
const filasDe = (fm) => (fm < 0.13 || fm > 0.87 ? TRIBUNAS.filas.rectaMeta : fm > 0.37 && fm < 0.63 ? TRIBUNAS.filas.rectaOpuesta : TRIBUNAS.filas.resto);
const tramos = []; for (let f0 = TRIBUNAS.primera; f0 < 0.99; f0 += TRIBUNAS.cada) { const f1 = Math.min(f0 + TRIBUNAS.tramo, 0.999); const fm = (f0 + f1) / 2; tramos.push({ f0: r3(f0 + 0), f1: r3(f1), filas: filasDe(fm) }); }
TRIBUNAS.tramos = tramos;
const PERALTE = { curva: 15, recta: 3, transicion: 12, nota: 'grados; entra de a poco en unos 12 m a cada lado del comienzo de la curva' };

// ---------- 4. Meta, parrilla, pits y boxes ----------
const META = { f: 0, x: 0, y: r3(CL.semiY), cuadros: 0.65 };
const EQUIPOS = [['Rojo', '#e5413a'], ['Celeste', '#3fb8ea'], ['Verde', '#2fb35a'], ['Amarillo', '#f2c12e'], ['Morado', '#9b5de5']];
const PARRILLA = {
  regla: 'reglamentaria, como la F1: la pole por dentro, la nariz 8 m antes de la meta; cada puesto 8 m detrás del anterior y del otro lado (16 m entre dos del mismo lado)',
  narizPole: 8, entrePuestos: 8, lado: 2.6,
  puestos: [0, 1, 2, 3, 4].map((i) => {
    const x = -(8 + AUTO_LARGO / 2) - 8 * i; const lat = i % 2 ? 2.6 : -2.6;
    return { puesto: i + 1, fila: i % 2 ? 'afuera' : 'adentro', atrasDeLaMeta: r3(-x), f: r3(1 + x / VUELTA), lateral: lat, x: r3(x), y: r3(CL.semiY + lat) };
  }),
};
const pitY0 = CL.semiY - HW - 1.5 - 0.35; // el borde de adentro de la barrera en la recta de la meta
const PITS = {
  lado: 'en el pasto del centro, en fila y paralela a la recta principal (la de la meta), detrás de la barrera, que hace de muro de pits; nada en las curvas ni en los lados angostos del óvalo (Cote, 22 dic)',
  orientacion: 'paralela a la recta de la meta (eje x)',
  ancho: 7, carrilRapido: 4, carrilTrabajo: 3, desdeX: -32, hastaX: 32, y0: r3(pitY0), y1: r3(pitY0 - 7),
  entrada: { desde: { x: -43, y: r3(CL.semiY - HW + 0.3) }, hasta: { x: -32, y: r3(pitY0 - 3.5) } },
  salida: { desde: { x: 32, y: r3(pitY0 - 3.5) }, hasta: { x: 43, y: r3(CL.semiY - HW + 0.3) } },
  velocidad: '60 km/h',
};
const BOXES = EQUIPOS.map(([n, c], i) => ({ equipo: n, color: c, mira: 'a la recta de la meta (la puerta hacia la calle de pits)', x: -24 + 12 * i, y: r3(pitY0 - 7 - 4), ancho: 10, fondo: 8 }));

// ---------- 5. Las cámaras ----------
const ESQ1 = { x: CL.semiX - CL.radio, y: CL.semiY - CL.radio }; const RC = CL.radio + HW + 0.35 + 0.9 + 0.6; const AN1 = 30 * D2R;
const fovH = (v) => r2((2 * Math.atan(Math.tan((v * D2R) / 2) * (16 / 9))) / D2R);
const CAMARAS = [
  { id: 'dron', nombre: 'Dron', tipo: 'fija que gira', x: 0, y: 0, alto: 48, mira: { x: 0, y: r3(CL.semiY), alto: 0 }, fov: 46, sigue: 'al líder (solo gira, nunca se traslada; 2,5 s de suavizado)', nota: 'sobre el centro del pasto; el líder queda un poco arriba del centro de la pantalla' },
  { id: 'frente', nombre: 'Frente', tipo: 'fija que gira', x: r3(ESQ1.x + RC * Math.cos(AN1)), y: r3(ESQ1.y + RC * Math.sin(AN1)), alto: 6, mira: { x: 5, y: r3(CL.semiY), alto: 0.8 }, fov: 24, sigue: 'a los autos que vienen por la recta de la meta, de frente', nota: 'en un poste detrás de la reja, a la salida de la recta (curva 1)' },
  { id: 'costado', nombre: 'Costado', tipo: 'fija que gira', x: 0, y: r3(-(CL.semiY + HW + 0.35 + 0.9 + 0.6)), alto: 3.5, mira: { x: 0, y: r3(-CL.semiY), alto: 0.8 }, fov: 34, sigue: 'al auto que pasa, de lado', nota: 'detrás del muro, al medio de la recta opuesta' },
  { id: 'atras', nombre: 'Por detrás', tipo: 'va con el auto', atras: 6.2, alto: 1.9, inclinacion: -7, fov: 50, nota: 'detrás del auto, un poco más alta que las orejas del conejo' },
  { id: 'abordo', nombre: 'A bordo', tipo: 'va con el auto', atras: OJOS_ABORDO.atras, alto: OJOS_ABORDO.alto, inclinacion: -1, fov: 52, nota: 'a la altura del casco: en los ojos del conejo (la pantalla de su cara)' },
  { id: 'meta', nombre: 'Meta', tipo: 'fija', x: 0, y: r3(CL.semiY + HW + 0.35 + 0.9 + 0.8), alto: 4, mira: { x: 0, y: r3(CL.semiY - HW), alto: 0.5 }, fov: 30, sigue: 'la línea de meta (foto final)', nota: 'en la torre de la meta, afuera del muro, mirando la línea a lo ancho' },
].map((c) => Object.assign(c, { fovH: fovH(c.fov) }));

// ---------- 6. La línea central como puntos ----------
const NPTS = 360;
const puntos = []; for (let i = 0; i < NPTS; i++) { const p = punto(i / NPTS); puntos.push([r3(p.x), r3(p.y)]); }
puntos.push(puntos[0].slice());

// el GC (modo 'gc', 1920 x 1080) tiene otros márgenes: se informa la diferencia
const gGC = (() => { const W = 1920; const H = 1080; const mx = W * 0.012; const my = H * 0.022; const T = H * 0.138; const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2); const k = 13 / T; const sx = (W / 2 - mx - T / 2) * k; const sy = (H / 2 - my - T / 2) * k; const r = (R - T / 2) * k; return { semiX: r3(sx), semiY: r3(sy), radio: r3(r), vuelta: r2(4 * (sx - r) + 4 * (sy - r) + 2 * Math.PI * r) }; })();

const DATOS = {
  nombre: 'Grand Prix KRB: plano maestro', version: '2026-12-22', unidades: 'metros y grados',
  fuente: 'scripts/gp-plano/generar.js (no editar a mano: cambiar el script y volver a generar)',
  ejes: 'x a la derecha (la recta de la meta), y hacia abajo del plano (hacia la tribuna principal; es la z de three.js), alto hacia arriba; el origen es el centro del óvalo',
  sentido: 'los autos doblan a la izquierda (contra el reloj visto desde arriba); la fracción 0 de la vuelta es la meta, abajo al medio, y crece hacia la derecha',
  ovalo: {
    fuente: "public/carrera-ui.js: pointAt(laneRect(geoFor(1600, 900, 'full'), 2), f), el óvalo que rodea a los participantes en la tele; la misma forma usan la vista 3D, el video y el mapa",
    lienzo: { W: LIENZO.W, H: LIENZO.H, modo: LIENZO.modo, carril: LIENZO.carril, T: r3(g.T), R: r3(g.R), mx: r3(g.mx), my: r3(g.my) },
    metrosPorPixel: +K.toFixed(6), forma: 'rectángulo con las esquinas redondeadas (dos rectas largas, dos cortas y cuatro curvas de 90°)',
    lineaCentral: { semiX: r3(CL.semiX), semiY: r3(CL.semiY), radio: r3(CL.radio) },
    bordeInterior: { semiX: r3(CL.semiX - HW), semiY: r3(CL.semiY - HW), radio: r3(CL.radio - HW) },
    bordeExterior: { semiX: r3(CL.semiX + HW), semiY: r3(CL.semiY + HW), radio: r3(CL.radio + HW) },
    rectaLarga: r3(rectaLarga), rectaCorta: r3(rectaCorta), curva: r3((Math.PI / 2) * CL.radio), vuelta: r3(VUELTA),
    largoTotal: r3(2 * (CL.semiX + HW)), anchoTotal: r3(2 * (CL.semiY + HW)),
    gc: Object.assign({ nota: "el GC de OBS (modo 'gc', 1920 x 1080) dibuja otro óvalo: mismos radios, rectas algo más largas; debe pasar a esta misma forma" }, gGC),
  },
  lineaCentral: { cerrada: true, n: NPTS, nota: 'puntos [x, y] cada 1/360 de la vuelta, desde la meta; el último repite el primero', puntos },
  pista: Object.assign({}, PISTA, { medioAncho: HW, vuelta: r3(VUELTA), lineasCarriles: [-3.9, -1.3, 1.3, 3.9], centrosCarriles: [-5.2, -2.6, 0, 2.6, 5.2], nota: 'carril 1 por dentro (lateral -5,2) a carril 5 por fuera (+5,2)' }),
  peralte: PERALTE, pianos: PIANO, barreraInterior: BARRERA, apron: APRON, lineaBlanca: LINEA_BLANCA, muroExterior: MURO, reja: REJA, letreros: LETREROS, tribunas: TRIBUNAS,
  meta: META, parrilla: PARRILLA, pits: PITS, boxes: BOXES,
  auto: AUTO, conejo: CONEJO, gente: GENTE, ojosAbordo: OJOS_ABORDO, equipos: EQUIPOS.map(([n, c]) => ({ nombre: n, color: c })),
  camaras: CAMARAS,
  // las claves que lee gp3d.js (ESCENA, rama gp-visual): lo de aquí reemplaza sus valores
  escena: {
    medioAncho: HW, medioAnchoAbordo: HW, autoLargo: AUTO_LARGO, genteSentada: GENTE.sentada, vuelta: r3(VUELTA),
    pianoAncho: PIANO.ancho, pianoAlto: PIANO.altoAfuera, barreraOff: BARRERA.distanciaDelBorde, barreraAlto: BARRERA.alto, barreraGrueso: BARRERA.grueso,
    letreroAncho: LETREROS.ancho, letreroAlto: LETREROS.alto, letreroCada: LETREROS.cada, letreroAltura: LETREROS.centroAlto,
    dronAltura: 48, dronLente: 46, dronArriba: 0.12, dronGiro: 2.5, ojosAbordo: OJOS_ABORDO.alto, conejoAlto: CONEJO.altoConOrejas,
  },
};

// ---------- 7. El plano en SVG ----------
const S = 8.4; const OX = 960; const OY = 750; // px por metro y el centro del óvalo en el dibujo
const X = (x) => +(OX + x * S).toFixed(1); const Y = (y) => +(OY + y * S).toFixed(1); const L = (m) => +(m * S).toFixed(2);
const coma = (n, d) => (d == null ? String(n) : n.toFixed(d)).replace('.', ',');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rr = (off) => { // el contorno a «off» de la línea central (también es un rectángulo redondeado)
  const a = CL.semiX + off; const b = CL.semiY + off; const r = CL.radio + off;
  return `M${X(-a + r)} ${Y(-b)}H${X(a - r)}A${L(r)} ${L(r)} 0 0 1 ${X(a)} ${Y(-b + r)}V${Y(b - r)}A${L(r)} ${L(r)} 0 0 1 ${X(a - r)} ${Y(b)}H${X(-a + r)}A${L(r)} ${L(r)} 0 0 1 ${X(-a)} ${Y(b - r)}V${Y(-b + r)}A${L(r)} ${L(r)} 0 0 1 ${X(-a + r)} ${Y(-b)}Z`;
};
const tramo = (f0, f1, off, paso) => { const pts = []; const st = paso || 0.0015; for (let f = f0; f < f1 + 1e-9; f += st) { const p = punto(Math.min(f, f1), off); pts.push(`${X(p.x)} ${Y(p.y)}`); } return pts; };
const C = { fondo: '#0c0b12', panel: '#15131f', borde: '#2b2740', oro: '#f4bf5a', texto: '#f3f0fa', suave: '#a8a2bd', morado: '#7350c8', moradoClaro: '#a58bf0', asfalto: '#3a3c45', pasto1: '#2f7d35', pasto2: '#35893b', cota: '#f4bf5a' };
const F = { titulo: "'Big Shoulders Display','Arial Narrow',Arial,sans-serif", texto: "Manrope,'Helvetica Neue',Arial,sans-serif", mono: "'JetBrains Mono','DejaVu Sans Mono',monospace" };
const out = [];
const t = (x, y, s, o) => { o = o || {}; out.push(`<text x="${x}" y="${y}" font-family="${o.f || F.texto}" font-size="${o.s || 18}" font-weight="${o.w || 600}" fill="${o.c || C.texto}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}${o.halo ? ` stroke="${o.halo}" stroke-width="${o.hw || 5}" paint-order="stroke" stroke-linejoin="round"` : ''}>${esc(s)}</text>`); };
const W0 = 2560; const H0 = 2120;
out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}">`);
out.push('<title>Grand Prix KRB: plano maestro (vista desde arriba, a escala, en metros)</title>');
out.push('<style>@import url(\'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;900&amp;family=Manrope:wght@500;700;800&amp;family=JetBrains+Mono:wght@500&amp;display=swap\');</style>');
out.push('<defs>');
out.push(`<pattern id="pasto" patternUnits="userSpaceOnUse" x="${X(0)}" y="0" width="${L(16)}" height="10"><rect width="${L(8)}" height="10" fill="${C.pasto1}"/><rect x="${L(8)}" width="${L(8)}" height="10" fill="${C.pasto2}"/></pattern>`);
out.push(`<pattern id="cuadros" patternUnits="userSpaceOnUse" x="${X(-0.65)}" y="${Y(CL.semiY - HW)}" width="${L(1.3)}" height="${L(1.3)}"><rect width="${L(1.3)}" height="${L(1.3)}" fill="#fff"/><rect width="${L(0.65)}" height="${L(0.65)}" fill="#111"/><rect x="${L(0.65)}" y="${L(0.65)}" width="${L(0.65)}" height="${L(0.65)}" fill="#111"/></pattern>`);
out.push(`<linearGradient id="piano" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>`);
out.push('<marker id="flecha" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + C.cota + '"/></marker>');
out.push('<marker id="flechaB" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker>');
out.push('</defs>');
out.push(`<rect width="${W0}" height="${H0}" fill="${C.fondo}"/>`);

// --- título ---
out.push(`<rect x="0" y="0" width="${W0}" height="8" fill="${C.oro}"/>`);
t(40, 92, 'GRAND PRIX KRB · PLANO MAESTRO', { f: F.titulo, s: 64, w: 900, c: C.oro, ls: 1 });
t(40, 128, 'Vista desde arriba, a escala, en metros. La única fuente de medidas de la tele, el GC, la vista 3D y el video (public/gp-plano.json).', { s: 21, w: 500, c: C.suave });
t(W0 - 40, 92, 'KRB STAGE', { f: F.titulo, s: 40, w: 900, a: 'end' });
t(W0 - 40, 128, '22 dic 2026 · versión 1', { f: F.mono, s: 18, w: 500, c: C.suave, a: 'end' });

// --- el plano ---
const PX0 = 30; const PY0 = 150; const PW = 1860; const PH = 1270;
out.push(`<rect x="${PX0}" y="${PY0}" width="${PW}" height="${PH}" rx="14" fill="#101019" stroke="${C.borde}"/>`);
// tribunas (debajo de todo lo demás)
const T0 = TRIBUNAS.desde;
tramos.forEach((tr, k) => {
  const back = T0 + tr.filas * TRIBUNAS.profundidadFila; const col = TRIBUNAS.colores[k % TRIBUNAS.colores.length];
  const a = tramo(tr.f0, tr.f1, T0); const b = tramo(tr.f0, tr.f1, back).reverse();
  out.push(`<path d="M${a.join('L')}L${b.join('L')}Z" fill="#22202c" stroke="#3a3650" stroke-width="1"/>`);
  for (let r = 0; r < tr.filas; r++) { const o = T0 + (r + 0.5) * TRIBUNAS.profundidadFila; out.push(`<path d="M${tramo(tr.f0 + 0.0012, tr.f1 - 0.0012, o).join('L')}" fill="none" stroke="${col}" stroke-width="${L(0.42)}" stroke-dasharray="${L(0.5)} ${L(0.3)}"/>`); }
  // el techo (contorno)
  const c0 = tramo(tr.f0, tr.f1, back - TRIBUNAS.techo.vuelo); const c1 = tramo(tr.f0, tr.f1, back).reverse();
  out.push(`<path d="M${c0.join('L')}L${c1.join('L')}Z" fill="none" stroke="#8f89a8" stroke-width="1.4" stroke-dasharray="6 5" opacity=".75"/>`);
});
// asfalto y pasto
out.push(`<path d="${rr(MURO.desde)}" fill="${C.asfalto}"/>`);
out.push(`<path d="${rr(-HW)}" fill="url(#pasto)"/>`);
// calle de pits y boxes
const pe = PITS.entrada; const ps = PITS.salida;
out.push(`<rect x="${X(-32)}" y="${Y(PITS.y1)}" width="${L(64)}" height="${L(PITS.ancho)}" fill="${C.asfalto}"/>`);
out.push(`<line x1="${X(-32)}" y1="${Y(PITS.y1 + PITS.carrilTrabajo)}" x2="${X(32)}" y2="${Y(PITS.y1 + PITS.carrilTrabajo)}" stroke="#fff" stroke-width="1.6" stroke-dasharray="${L(2)} ${L(2)}"/>`);
BOXES.forEach((bx, i) => {
  out.push(`<rect x="${X(bx.x - bx.ancho / 2)}" y="${Y(bx.y - bx.fondo / 2)}" width="${L(bx.ancho)}" height="${L(bx.fondo)}" fill="#24222e" stroke="${bx.color}" stroke-width="3"/>`);
  out.push(`<rect x="${X(bx.x - bx.ancho / 2)}" y="${Y(bx.y + bx.fondo / 2) - 8}" width="${L(bx.ancho)}" height="8" fill="${bx.color}"/>`);
  t(X(bx.x), Y(bx.y) - 2, `BOX ${i + 1}`, { f: F.titulo, s: 22, w: 900, a: 'middle' });
  t(X(bx.x), Y(bx.y) + 20, bx.equipo, { s: 14, w: 700, c: bx.color, a: 'middle' });
});
// pianos (degradé hacia el asfalto) y barrera de adentro
out.push(`<path d="${rr(-HW - PIANO.ancho / 2)}" fill="none" stroke="#f6f4ee" stroke-width="${L(PIANO.ancho)}"/>`);
out.push(`<path d="${rr(-HW - PIANO.ancho / 2)}" fill="none" stroke="#e3141c" stroke-width="${L(PIANO.ancho)}" stroke-dasharray="${L(3)} ${L(3)}"/>`);
out.push(`<path d="${rr(-HW - 0.25)}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="${L(0.5)}"/>`);
out.push(`<path d="${rr(-HW - 1.5 - 0.175)}" fill="none" stroke="#f2f2f4" stroke-width="${Math.max(2.6, L(0.35))}"/>`);
out.push(`<path d="${rr(-HW - 1.5 - 0.175)}" fill="none" stroke="#d9161e" stroke-width="${Math.max(2.6, L(0.35))}" stroke-dasharray="${L(2)} ${L(2)}"/>`);
// entrada y salida de pits: cortan los pianos y la barrera
[[pe.desde.x, pe.desde.y, -32.5, PITS.y1 + PITS.ancho / 2], [32.5, PITS.y1 + PITS.ancho / 2, ps.hasta.x, ps.hasta.y]].forEach(([x1, y1, x2, y2]) => out.push(`<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" stroke="${C.asfalto}" stroke-width="${L(6)}"/>`));
// carriles
[-3.9, -1.3, 1.3, 3.9].forEach((o) => out.push(`<path d="${rr(o)}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="${L(3)} ${L(6)}"/>`));
out.push(`<path d="${rr(-HW + 0.1)}" fill="none" stroke="#fff" stroke-width="1.6"/>`);
out.push(`<path d="${rr(LINEA_BLANCA.desde + 0.15)}" fill="none" stroke="#fff" stroke-width="${L(0.3)}"/>`);
// muro, letreros y reja
out.push(`<path d="${rr(MURO.desde + MURO.grueso / 2)}" fill="none" stroke="#c8ccd2" stroke-width="${L(MURO.grueso)}"/>`);
LETREROS.colores.forEach((c, i) => out.push(`<path d="${rr(LETREROS.distancia + 0.45)}" fill="none" stroke="${c.fondo === '#0c0b12' ? '#000' : c.fondo}" stroke-width="${L(0.75)}" stroke-dasharray="${L(LETREROS.ancho)} ${L(3 * LETREROS.cada - LETREROS.ancho)}" stroke-dashoffset="${-L(i * LETREROS.cada)}"/>`));
out.push(`<path d="${rr(REJA.distancia)}" fill="none" stroke="#8a8f99" stroke-width="1.2" stroke-dasharray="2 3"/>`);
// meta
out.push(`<rect x="${X(-0.65)}" y="${Y(CL.semiY - HW)}" width="${L(1.3)}" height="${L(PISTA.ancho)}" fill="url(#cuadros)"/>`);
// parrilla y autos (la silueta del GLB desde arriba, a escala)
const autoArriba = (x, y, col, ang) => `<path d="M${AUTO.siluetas.arriba.map(([u, v]) => `${(u * S).toFixed(1)} ${(v * S).toFixed(1)}`).join('L')}Z" transform="translate(${X(x)} ${Y(y)}) rotate(${ang || 0})" fill="${col}" stroke="#0c0b12" stroke-width="1"/>`;
PARRILLA.puestos.forEach((p, i) => {
  const nx = p.x + AUTO_LARGO / 2 + 0.4; // la marca blanca delante de la nariz
  out.push(`<path d="M${X(nx)} ${Y(p.y - 1.1)}H${X(nx + 0.3)}V${Y(p.y + 1.1)}H${X(nx)}" fill="none" stroke="#fff" stroke-width="2"/>`);
  out.push(autoArriba(p.x, p.y, EQUIPOS[i][1]));
  t(X(p.x - AUTO_LARGO / 2) - 6, Y(p.y) + 6, String(p.puesto), { f: F.titulo, s: 17, w: 900, a: 'end', halo: '#0c0b12', hw: 4 });
});
// el sentido de la carrera
out.push(`<path d="M${X(-18)} ${Y(-CL.semiY)}H${X(-50)}" stroke="#fff" stroke-width="3" marker-end="url(#flechaB)" opacity=".9"/>`);
out.push(`<path d="M${X(CL.semiX)} ${Y(8)}V${Y(-8)}" stroke="#fff" stroke-width="3" marker-end="url(#flechaB)" opacity=".9"/>`);

// --- cámaras ---
const camN = {}; CAMARAS.forEach((c, i) => { camN[c.id] = i + 1; });
const cuña = (x, y, tx, ty, fovh, largo, col) => {
  const an = Math.atan2(ty - y, tx - x); const h = (fovh * D2R) / 2; const p1 = [x + largo * Math.cos(an - h), y + largo * Math.sin(an - h)]; const p2 = [x + largo * Math.cos(an + h), y + largo * Math.sin(an + h)];
  return `<path d="M${X(x)} ${Y(y)}L${X(p1[0])} ${Y(p1[1])}A${L(largo)} ${L(largo)} 0 0 1 ${X(p2[0])} ${Y(p2[1])}Z" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-opacity=".7" stroke-width="1.5"/>`;
};
const marca = (x, y, n, txt, lado) => {
  out.push(`<circle cx="${x}" cy="${y}" r="17" fill="${C.oro}" stroke="#0c0b12" stroke-width="3"/>`);
  t(x, y + 7, String(n), { f: F.titulo, s: 22, w: 900, c: '#0c0b12', a: 'middle' });
  if (txt) t(x + (lado === 'izq' ? -26 : 26), y + 7, txt, { s: 17, w: 800, c: C.oro, a: lado === 'izq' ? 'end' : 'start', halo: '#101019', hw: 6 });
};
// el dron: sobre el centro, gira
{ const c = CAMARAS[0]; out.push(`<circle cx="${X(0)}" cy="${Y(0)}" r="${L(9)}" fill="none" stroke="${C.oro}" stroke-width="2" stroke-dasharray="8 6"/>`); out.push(`<path d="M${X(9 * Math.cos(-0.4))} ${Y(9 * Math.sin(-0.4))}A${L(9)} ${L(9)} 0 0 1 ${X(9 * Math.cos(0.5))} ${Y(9 * Math.sin(0.5))}" fill="none" stroke="${C.oro}" stroke-width="3" marker-end="url(#flecha)"/>`); marca(X(0), Y(0), camN.dron, `Dron · ${c.alto} m · gira con el líder`); }
// fijas
['frente', 'costado', 'meta'].forEach((id) => { const c = CAMARAS[camN[id] - 1]; out.push(cuña(c.x, c.y, c.mira.x, c.mira.y, c.fovH, id === 'frente' ? 30 : 12, C.oro)); });
{ const c = CAMARAS[camN.frente - 1]; marca(X(c.x), Y(c.y), camN.frente, `Frente · ${coma(c.alto)} m`, 'der'); }
{ const c = CAMARAS[camN.costado - 1]; marca(X(c.x), Y(c.y), camN.costado, `Costado · ${coma(c.alto)} m`, 'der'); }
{ const c = CAMARAS[camN.meta - 1]; marca(X(c.x), Y(c.y), camN.meta, `Meta · ${coma(c.alto)} m`, 'der'); }
// las que van con el auto: un auto de ejemplo en la recta opuesta (va hacia la izquierda)
{ const ax = 14; const ay = -CL.semiY + 2.6; out.push(autoArriba(ax, ay, EQUIPOS[1][1], 180));
  const ca = CAMARAS[camN.atras - 1]; const cb = CAMARAS[camN.abordo - 1];
  out.push(cuña(ax + ca.atras, ay, ax - 20, ay, ca.fovH, 9, '#ffffff'));
  out.push(`<line x1="${X(ax)}" y1="${Y(ay)}" x2="${X(ax + ca.atras)}" y2="${Y(ay)}" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3"/>`);
  marca(X(ax + ca.atras + 2.2), Y(ay) + 46, camN.atras, `Por detrás · ${coma(ca.atras)} m atrás, ${coma(ca.alto)} m de alto`, 'der');
  out.push(`<line x1="${X(ax + ca.atras + 2.2)}" y1="${Y(ay) + 29}" x2="${X(ax + ca.atras)}" y2="${Y(ay) + 3}" stroke="${C.oro}" stroke-width="1.5"/>`);
  marca(X(ax - 3), Y(ay) + 46, camN.abordo, `A bordo · ojos a ${coma(cb.alto, 2)} m`, 'izq');
  out.push(`<line x1="${X(ax - 3)}" y1="${Y(ay) + 29}" x2="${X(ax + cb.atras * 0)}" y2="${Y(ay) + 3}" stroke="${C.oro}" stroke-width="1.5"/>`); }

// --- nombres ---
const nom = (x, y, s, o) => t(X(x), Y(y), s, Object.assign({ a: 'middle', halo: '#101019', hw: 6 }, o || {}));
nom(0, CL.semiY + T0 + 9.2, 'TRIBUNA PRINCIPAL · 18 FILAS', { f: F.titulo, s: 26, w: 900, ls: 2 });
nom(-30, -CL.semiY - T0 - 15.4, 'TRIBUNA DE LA RECTA OPUESTA · 14 FILAS', { f: F.titulo, s: 22, w: 900, ls: 2 });
t(X(0) - 26, Y(CL.semiY + HW) + 34, 'META', { f: F.titulo, s: 24, w: 900, c: '#fff', a: 'end', halo: '#101019', hw: 6 });
nom(0, PITS.y1 - 9.6, 'BOXES Y CALLE DE PITS · PARALELOS A LA RECTA DE LA META', { f: F.titulo, s: 22, w: 900, c: '#fff', ls: 2, halo: 'rgba(16,40,18,.9)', hw: 7 });
t(X(-44), Y(CL.semiY) + 6, 'PARRILLA', { f: F.titulo, s: 18, w: 900, c: C.oro, ls: 2, a: 'end', halo: '#101019', hw: 5 });
nom(0, -6, 'PASTO', { f: F.titulo, s: 30, w: 900, c: 'rgba(255,255,255,.55)', ls: 8, halo: 0 });
nom(0, -2.2, 'aquí van los participantes en la tele', { s: 16, w: 600, c: 'rgba(255,255,255,.7)', halo: 0 });
const curvaN = (k, xs, ys) => nom(xs * (CL.semiX - 4), ys * (CL.semiY - 4), `CURVA ${k}`, { f: F.titulo, s: 18, w: 900, c: '#fff', ls: 2, halo: 'rgba(16,40,18,.9)' });
curvaN(1, 1, 1); curvaN(2, 1, -1); curvaN(3, -1, -1); curvaN(4, -1, 1);
// entrada y salida de pits
nom(pe.desde.x + 1, pe.desde.y - 9.6, 'entrada a pits', { s: 15, w: 700, c: '#fff', halo: 'rgba(16,40,18,.9)' });
nom(ps.hasta.x - 1, ps.hasta.y - 9.6, 'salida de pits', { s: 15, w: 700, c: '#fff', halo: 'rgba(16,40,18,.9)' });

// --- cotas ---
const cota = (x1, y1, x2, y2, txt, o) => {
  o = o || {}; out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.cota}" stroke-width="2" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`);
  const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2; const rot = o.rot || 0;
  t(mx + (o.dx || 0), my + (o.dy == null ? -10 : o.dy), txt, { f: F.mono, s: o.s || 18, w: 500, c: C.cota, a: 'middle', rot, halo: o.halo === 0 ? 0 : '#101019', hw: 6 });
};
const ext = (x1, y1, x2, y2) => out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.cota}" stroke-width="1" stroke-dasharray="4 4" opacity=".8"/>`);
const bE = DATOS.ovalo.bordeExterior; const yBot = CL.semiY + T0 + 18 * TRIBUNAS.profundidadFila + 3.5;
// largo total (borde exterior), abajo
ext(X(-bE.semiX), Y(CL.semiY), X(-bE.semiX), Y(yBot + 1.5)); ext(X(bE.semiX), Y(CL.semiY), X(bE.semiX), Y(yBot + 1.5));
cota(X(-bE.semiX), Y(yBot), X(bE.semiX), Y(yBot), `${coma(DATOS.ovalo.largoTotal, 1)} m · largo por el borde exterior de la pista`, { dy: 24 });
// ancho total (borde exterior), a la izquierda
const xIzq = -CL.semiX - T0 - 11 * TRIBUNAS.profundidadFila - 5;
ext(X(-CL.semiX), Y(-bE.semiY), X(xIzq - 1.5), Y(-bE.semiY)); ext(X(-CL.semiX), Y(bE.semiY), X(xIzq - 1.5), Y(bE.semiY));
cota(X(xIzq), Y(-bE.semiY), X(xIzq), Y(bE.semiY), `${coma(DATOS.ovalo.anchoTotal, 1)} m · ancho por el borde exterior`, { rot: -90, dx: -12, dy: 0 });
// recta larga (línea central), en el pasto arriba
const yR = -CL.semiY + HW + 5.2;
ext(X(-CL.semiX + CL.radio), Y(-CL.semiY), X(-CL.semiX + CL.radio), Y(yR + 1.5)); ext(X(CL.semiX - CL.radio), Y(-CL.semiY), X(CL.semiX - CL.radio), Y(yR + 1.5));
cota(X(-CL.semiX + CL.radio), Y(yR), X(CL.semiX - CL.radio), Y(yR), `recta: ${coma(rectaLarga, 1)} m (línea central)`, { dy: 24, halo: 'rgba(16,40,18,.95)' });
// el radio de la curva 2 (arriba a la derecha)
{ const cx = CL.semiX - CL.radio; const cy = -CL.semiY + CL.radio; const an = -Math.PI / 4; const px = cx + CL.radio * Math.cos(an); const py = cy + CL.radio * Math.sin(an);
  out.push(`<circle cx="${X(cx)}" cy="${Y(cy)}" r="4" fill="${C.cota}"/>`);
  out.push(`<line x1="${X(cx)}" y1="${Y(cy)}" x2="${X(px)}" y2="${Y(py)}" stroke="${C.cota}" stroke-width="2" marker-end="url(#flecha)"/>`);
  t(X(cx) - 10, Y(cy) + 30, `R ${coma(CL.radio, 1)} m`, { f: F.mono, s: 18, w: 500, c: C.cota, a: 'end', halo: 'rgba(16,40,18,.95)', hw: 6 });
  t(X(cx) - 10, Y(cy) + 52, `adentro ${coma(CL.radio - HW, 1)} · afuera ${coma(CL.radio + HW, 1)}`, { f: F.mono, s: 14, w: 500, c: C.cota, a: 'end', halo: 'rgba(16,40,18,.95)', hw: 6 }); }
// recta corta (línea central), a la derecha
{ const xx = CL.semiX - 15; ext(X(CL.semiX), Y(-CL.semiY + CL.radio), X(xx - 1.5), Y(-CL.semiY + CL.radio)); ext(X(CL.semiX), Y(CL.semiY - CL.radio), X(xx - 1.5), Y(CL.semiY - CL.radio));
  cota(X(xx), Y(-CL.semiY + CL.radio), X(xx), Y(CL.semiY - CL.radio), `recta corta ${coma(rectaCorta, 1)} m`, { rot: -90, dx: -12, dy: 0, s: 15, halo: 'rgba(16,40,18,.95)' }); }
// el ancho de la pista, en la recta corta de la izquierda
{ const yy = 0; const x1 = -CL.semiX - HW; const x2 = -CL.semiX + HW;
  cota(X(x1), Y(yy), X(x2), Y(yy), '13 m', { dy: -12, s: 18 });
  t(X(x2) + 10, Y(yy) + 26, '5 carriles × 2,6 m', { f: F.mono, s: 15, w: 500, c: C.cota, halo: 'rgba(16,40,18,.95)', hw: 6 }); }

// --- regla de escala ---
{ const x0 = PX0 + 40; const y0 = PY0 + PH - 46; const seg = 10; out.push(`<rect x="${x0 - 14}" y="${y0 - 44}" width="${L(50) + 120}" height="74" rx="8" fill="#101019" opacity=".92"/>`);
  for (let i = 0; i < 5; i++) out.push(`<rect x="${X(0) - X(0) + x0 + L(seg * i)}" y="${y0}" width="${L(seg)}" height="10" fill="${i % 2 ? '#fff' : C.oro}"/>`);
  for (let i = 0; i <= 5; i++) t(x0 + L(seg * i), y0 + 28, String(seg * i), { f: F.mono, s: 14, w: 500, c: C.suave, a: 'middle' });
  t(x0 + L(50) + 14, y0 + 10, 'm', { f: F.mono, s: 16, w: 500, c: C.suave });
  t(x0, y0 - 14, `Escala: 1 m = ${coma(S, 1)} px · 10 m = ${coma(10 * S, 0)} px`, { s: 15, w: 700, c: C.texto }); }

// --- barra lateral ---
const SX = 1920; let sy = 150;
const caja = (h, titulo) => { out.push(`<rect x="${SX}" y="${sy}" width="610" height="${h}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`); t(SX + 24, sy + 42, titulo, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 }); const y = sy + 42; sy += h + 18; return y; };
{ let y = caja(432, 'MEDIDAS CLAVE') + 16; const fila = (k, v) => { y += 32; t(SX + 24, y, k, { s: 18, w: 600, c: C.suave }); t(SX + 586, y, v, { f: F.mono, s: 18, w: 500, a: 'end' }); };
  fila('Vuelta (línea central)', `${coma(VUELTA, 1)} m`); fila('Ancho de la pista', '13 m = 5 × 2,6 m'); fila('Rectas largas / cortas', `${coma(rectaLarga, 1)} / ${coma(rectaCorta, 1)} m`);
  fila('Radio de las curvas (centro)', `${coma(CL.radio, 1)} m`); fila('Radio adentro / afuera', `${coma(CL.radio - HW, 1)} / ${coma(CL.radio + HW, 1)} m`);
  fila('Peralte curva / recta', `${PERALTE.curva}° / ${PERALTE.recta}°`); fila('Borde exterior', `${coma(DATOS.ovalo.largoTotal, 1)} × ${coma(DATOS.ovalo.anchoTotal, 1)} m`);
  fila('Auto (largo × ancho × alto)', `${coma(AUTO.largo, 2)} × ${coma(AUTO.ancho, 2)} × ${coma(AUTO.alto, 2)} m`); fila('Conejo con orejas (sentado)', `${coma(CONEJO.altoConOrejas, 2)} m`);
  fila('Gente', '1,70 m (sentada 1,30)'); fila('1 px de la tele (1600 × 900)', `${coma(K, 4)} m`); }
{ let y = caja(512, 'LEYENDA') + 4; const sw = (dib, txt, sub) => { y += 40; out.push(dib(SX + 24, y - 20)); t(SX + 92, y - 2, txt, { s: 18, w: 700 }); if (sub) { t(SX + 92, y + 17, sub, { s: 14, w: 500, c: C.suave }); y += 12; } };
  const r = (c, extra) => (x, y) => `<rect x="${x}" y="${y}" width="52" height="24" rx="3" fill="${c}"${extra || ''}/>`;
  sw(r(C.asfalto), 'Asfalto, 5 carriles de 2,6 m', 'líneas blancas cortadas entre carriles');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#f6f4ee"/><rect x="${x}" y="${y}" width="13" height="24" fill="#e3141c"/><rect x="${x + 26}" y="${y}" width="13" height="24" fill="#e3141c"/><rect x="${x}" y="${y + 18}" width="52" height="6" fill="url(#piano)"/>`, 'Pianos: 1,3 m, planos, en degradé', 'rampa suave de 9 cm a 1 cm hacia el asfalto');
  sw((x, y) => `<rect x="${x}" y="${y + 8}" width="52" height="8" fill="#f2f2f4"/><rect x="${x}" y="${y + 8}" width="13" height="8" fill="#d9161e"/><rect x="${x + 26}" y="${y + 8}" width="13" height="8" fill="#d9161e"/>`, 'Barrera interior: en todo el borde', 'a 1,5 m del borde · 0,9 m de alto');
  sw((x, y) => `<rect x="${x}" y="${y + 6}" width="52" height="12" fill="#c8ccd2"/><rect x="${x + 4}" y="${y + 8}" width="14" height="8" fill="#000"/><rect x="${x + 19}" y="${y + 8}" width="14" height="8" fill="${C.morado}"/><rect x="${x + 34}" y="${y + 8}" width="14" height="8" fill="${C.oro}"/>`, 'Muro exterior (1,15 m) con letreros', 'KRB · el local · Espacio gastronómico, cada 7 m');
  sw((x, y) => `<line x1="${x}" y1="${y + 12}" x2="${x + 52}" y2="${y + 12}" stroke="#8a8f99" stroke-width="2" stroke-dasharray="3 3"/>`, 'Reja de seguridad, hasta 5,2 m');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#22202c"/><line x1="${x + 3}" y1="${y + 6}" x2="${x + 49}" y2="${y + 6}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/><line x1="${x + 3}" y1="${y + 14}" x2="${x + 49}" y2="${y + 14}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/><rect x="${x}" y="${y}" width="52" height="24" fill="none" stroke="#8f89a8" stroke-dasharray="4 3"/>`, 'Tribunas con butacas y techo', 'una butaca cada 0,8 m · fila de 0,85 m · sube 0,5 m');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="url(#cuadros)"/>`, 'Meta y parrilla de 5 autos', 'escalonada, 8 m entre puestos');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#24222e" stroke="${EQUIPOS[0][1]}" stroke-width="3"/>`, 'Calle de pits y boxes (uno por equipo)');
  sw((x, y) => `<circle cx="${x + 26}" cy="${y + 12}" r="13" fill="${C.oro}"/><path d="M${x + 26} ${y + 12}l26 -12v24z" fill="${C.oro}" opacity=".35"/>`, 'Cámara y lo que ve (su lente)'); }
{ let y = caja(470, 'CÁMARAS') + 14; CAMARAS.forEach((c, i) => {
    y += 18; out.push(`<circle cx="${SX + 40}" cy="${y + 4}" r="15" fill="${C.oro}"/>`); t(SX + 40, y + 11, String(i + 1), { f: F.titulo, s: 20, w: 900, c: '#0c0b12', a: 'middle' });
    const pos = c.x != null ? `altura ${coma(c.alto)} m · lente ${c.fov}°` : `${coma(c.atras, 2)} m detrás · altura ${coma(c.alto, 2)} m · lente ${c.fov}°`;
    t(SX + 68, y + 4, c.nombre.toUpperCase(), { f: F.titulo, s: 22, w: 900, ls: 1 }); t(SX + 586, y + 4, pos, { f: F.mono, s: 14, w: 500, c: C.texto, a: 'end' });
    const mira = { dron: 'sobre el pasto; solo gira, sigue al líder', frente: 'a la salida de la recta; mira a los que vienen', costado: 'recta opuesta; mira de lado a la pista', atras: 'con el auto; mira hacia adelante', abordo: 'en el casco del conejo; mira adelante', meta: 'torre de la meta; mira la línea a lo ancho' }[c.id];
    t(SX + 68, y + 28, mira, { s: 15, w: 500, c: C.suave }); y += 50; }); }
{ const y = caja(H0 - sy - 40, 'LETREROS SOBRE EL MURO') + 22; const bw = 180; const bh = 34;
  LETREROS.colores.forEach((c, i) => { const x = SX + 24 + i * (bw + 13); out.push(`<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${c.fondo}" stroke="#55506b"/>`); t(x + bw / 2, y + 23, ['KRB', 'MERCADO KENNEDY', 'ESPACIO GASTRONÓMICO'][i], { f: F.titulo, s: i === 2 ? 15 : 18, w: 900, c: c.letra, a: 'middle' }); });
  t(SX + 24, y + 62, '6,2 × 1,15 m, de cara a la pista. El del medio dice el local', { s: 15, w: 500, c: C.suave });
  t(SX + 24, y + 84, 'de la sala abierta: «Mercado Kennedy» o «Frida Kahlo».', { s: 15, w: 500, c: C.suave }); }

// --- abajo: corte transversal en la curva ---
const BY = 1440; const BH = H0 - BY - 40;
out.push(`<rect x="${PX0}" y="${BY}" width="1220" height="${BH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
t(PX0 + 24, BY + 42, `CORTE EN LA CURVA · PERALTE ${PERALTE.curva}°`, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
t(PX0 + 1196, BY + 40, 'misma escala a lo ancho y a lo alto · 1 m = 26 px', { s: 15, w: 500, c: C.suave, a: 'end' });
{ const s2 = 26; const ox = PX0 + 50 + 11 * s2; const oy = BY + BH - 100; const cx = (o) => +(ox + o * s2).toFixed(1); const cy = (h) => +(oy - h * s2).toFixed(1);
  const tb = Math.tan(PERALTE.curva * D2R); const Y0a = APRON.ancho * Math.tan(APRON.inclinacion * D2R);
  const hAt = (o) => (o < -HW - APRON.ancho ? 0 : o < -HW ? (o + HW + APRON.ancho) * Math.tan(APRON.inclinacion * D2R) : Y0a + (Math.min(o, MURO.desde + 0.5) + HW) * tb);
  // el suelo: pasto, apron, pista
  out.push(`<path d="M${cx(-10.5)} ${cy(0)}L${cx(-HW - APRON.ancho)} ${cy(0)}L${cx(-HW)} ${cy(Y0a)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}L${cx(MURO.desde)} ${cy(-0.6)}L${cx(-10.5)} ${cy(-0.6)}Z" fill="#2a2633"/>`);
  out.push(`<path d="M${cx(-10.5)} ${cy(0)}L${cx(-HW - APRON.ancho)} ${cy(0)}L${cx(-HW)} ${cy(Y0a)}" fill="none" stroke="${C.pasto2}" stroke-width="5"/>`);
  out.push(`<path d="M${cx(-HW)} ${cy(Y0a)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}" fill="none" stroke="#5d606b" stroke-width="6"/>`);
  // piano con rampa (exagerado x4 en alto para que se vea)
  const pz = (o, h) => `${cx(o)} ${(cy(hAt(o)) - h * s2 * 4).toFixed(1)}`;
  out.push(`<path d="M${pz(-HW - PIANO.ancho, 0)}L${pz(-HW - PIANO.ancho, PIANO.altoAfuera)}L${pz(-HW, PIANO.altoAdentro)}L${pz(-HW, 0)}Z" fill="#e3141c" stroke="#fff" stroke-width="1"/>`);
  // barrera interior
  { const o1 = -HW - BARRERA.distanciaDelBorde - BARRERA.grueso; const o0 = -HW - BARRERA.distanciaDelBorde; out.push(`<rect x="${cx(o1)}" y="${cy(hAt(o0) + BARRERA.alto)}" width="${(BARRERA.grueso * s2).toFixed(1)}" height="${(BARRERA.alto * s2).toFixed(1)}" fill="#d9161e" stroke="#fff" stroke-width="1.5"/>`); }
  // carriles
  for (let i = 0; i <= 5; i++) { const o = -HW + i * 2.6; out.push(`<line x1="${cx(o)}" y1="${cy(hAt(o)) - 5}" x2="${cx(o)}" y2="${cy(hAt(o)) + 5}" stroke="#fff" stroke-width="1.5"/>`); }
  // muro, letrero y reja
  const hw0 = hAt(MURO.desde); out.push(`<rect x="${cx(MURO.desde)}" y="${cy(hw0 + MURO.alto)}" width="${(MURO.grueso * s2).toFixed(1)}" height="${(MURO.alto * s2).toFixed(1)}" fill="#c8ccd2"/>`);
  out.push(`<rect x="${cx(LETREROS.distancia) - 2}" y="${cy(hw0 + LETREROS.centroAlto + LETREROS.alto / 2)}" width="4" height="${(LETREROS.alto * s2).toFixed(1)}" fill="${C.morado}"/>`);
  out.push(`<line x1="${cx(REJA.distancia)}" y1="${cy(hw0 + REJA.desdeAlto)}" x2="${cx(REJA.distancia)}" y2="${cy(hw0 + REJA.hastaAlto)}" stroke="#8a8f99" stroke-width="2" stroke-dasharray="4 3"/>`);
  // tribuna (11 filas en la curva) con gente sentada y techo
  const rows = 11; const base = hw0 + TRIBUNAS.base; let d = `M${cx(MURO.desde + MURO.grueso)} ${cy(hw0)}L${cx(T0)} ${cy(hw0)}L${cx(T0)} ${cy(base)}`;
  for (let r = 0; r < rows; r++) { d += `L${cx(T0 + r * TRIBUNAS.profundidadFila)} ${cy(base + (r + 1) * TRIBUNAS.subidaFila)}L${cx(T0 + (r + 1) * TRIBUNAS.profundidadFila)} ${cy(base + (r + 1) * TRIBUNAS.subidaFila)}`; }
  const back = T0 + rows * TRIBUNAS.profundidadFila; const top = base + rows * TRIBUNAS.subidaFila;
  d += `L${cx(back)} ${cy(hw0)}Z`; out.push(`<path d="${d}" fill="#4a4658" stroke="#8f89a8" stroke-width="1"/>`);
  out.push(`<path d="M${cx(back)} ${cy(top)}L${cx(back)} ${cy(top + TRIBUNAS.techo.alto)}L${cx(back - TRIBUNAS.techo.vuelo)} ${cy(top + 3.6)}L${cx(back - TRIBUNAS.techo.vuelo)} ${cy(top + 2.8)}" fill="none" stroke="#8f89a8" stroke-width="3"/>`);
  const persona = (o, h, alto, sentada, col) => { const k = alto * s2; const x = cx(o); const y = cy(h); return sentada
    ? `<g fill="${col}"><circle cx="${x}" cy="${(y - k * 0.86).toFixed(1)}" r="${(k * 0.085).toFixed(1)}"/><rect x="${(x - k * 0.09).toFixed(1)}" y="${(y - k * 0.76).toFixed(1)}" width="${(k * 0.18).toFixed(1)}" height="${(k * 0.42).toFixed(1)}" rx="3"/></g>`
    : `<g fill="${col}"><circle cx="${x}" cy="${(y - k * 0.93).toFixed(1)}" r="${(k * 0.07).toFixed(1)}"/><rect x="${(x - k * 0.08).toFixed(1)}" y="${(y - k * 0.85).toFixed(1)}" width="${(k * 0.16).toFixed(1)}" height="${(k * 0.42).toFixed(1)}" rx="3"/><rect x="${(x - k * 0.07).toFixed(1)}" y="${(y - k * 0.45).toFixed(1)}" width="${(k * 0.14).toFixed(1)}" height="${(k * 0.45).toFixed(1)}" rx="2"/></g>`; };
  for (let r = 0; r < rows; r += 2) out.push(persona(T0 + (r + 0.55) * TRIBUNAS.profundidadFila, base + (r + 1) * TRIBUNAS.subidaFila - 0.42, GENTE.alto * 0.95, true, '#d9d4ea'));
  // los autos de frente sobre el peralte (silueta del GLB), en los carriles 1, 3 y 5
  const autoFrente = (o, col) => { const h = hAt(o); const ang = -PERALTE.curva; return `<path d="M${AUTO.siluetas.frente.map(([u, v]) => `${(u * s2).toFixed(1)} ${(-v * s2).toFixed(1)}`).join('L')}Z" transform="translate(${cx(o)} ${cy(h)}) rotate(${ang})" fill="${col}" stroke="#0c0b12" stroke-width="1"/>`; };
  [[-5.2, EQUIPOS[0][1]], [0, EQUIPOS[2][1]], [5.2, EQUIPOS[4][1]]].forEach(([o, c]) => out.push(autoFrente(o, c)));
  // una persona parada junto a la barrera, para comparar
  out.push(persona(-HW - 4.6, hAt(-HW - 4.6), GENTE.alto, false, '#f3f0fa'));
  // cotas del corte
  const cc = (o1, o2, h, txt, dy) => { out.push(`<line x1="${cx(o1)}" y1="${cy(h)}" x2="${cx(o2)}" y2="${cy(h)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); t((cx(o1) + cx(o2)) / 2, cy(h) + (dy || -8), txt, { f: F.mono, s: 14, w: 500, c: C.cota, a: 'middle' }); };
  cc(-HW, HW, -2.6, 'pista 13 m (5 × 2,6) · el borde de afuera sube 3,5 m', 16);
  cc(-HW - PIANO.ancho, -HW, -0.8, 'piano 1,3 m', 18);
  cc(-HW - 1.85, -HW - 1.5, 3.1, '', 0); t(cx(-HW - 1.68), cy(3.1) - 8, 'barrera 0,9 m', { f: F.mono, s: 14, w: 500, c: C.cota, a: 'middle' });
  cc(T0, back, hw0 - 1, `tribuna: ${rows} filas (18 en la meta)`, 20);
  t(cx(-HW - 4.6), cy(hAt(-HW - 4.6) + GENTE.alto) - 10, 'persona 1,70 m', { f: F.mono, s: 14, w: 500, c: C.texto, a: 'middle' });
  t(cx(-10.3), cy(0) + 24, 'pasto', { s: 14, w: 600, c: C.suave });
  t(cx(MURO.desde) + 8, cy(hw0 + REJA.hastaAlto) - 8, 'reja 5,2 m', { f: F.mono, s: 14, w: 500, c: C.texto, a: 'middle' });
  t(cx(MURO.desde) + 2, cy(hw0) + 22, 'muro 1,15 m', { f: F.mono, s: 14, w: 500, c: C.texto });
  t(cx(LETREROS.distancia) + 14, cy(hw0 + LETREROS.centroAlto) + 4, 'letrero', { f: F.mono, s: 14, w: 500, c: C.moradoClaro });
  t(cx(back) + 16, cy(hw0) - 6, 'afuera ▸', { s: 14, w: 600, c: C.suave }); }

// --- abajo a la derecha: auto, conejo y persona a escala ---
{ const bx0 = PX0 + 1240; const bw = 620; out.push(`<rect x="${bx0}" y="${BY}" width="${bw}" height="${BH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(bx0 + 24, BY + 42, 'ESCALA: AUTO, CONEJO Y PERSONA', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  const s3 = 118; const gy = BY + BH - 58; const ax = bx0 + 60 + (AUTO.largo / 2) * s3; // el centro del auto
  out.push(`<line x1="${bx0 + 24}" y1="${gy}" x2="${bx0 + bw - 24}" y2="${gy}" stroke="#5d606b" stroke-width="3"/>`);
  out.push(`<path d="M${AUTO.siluetas.lado.map(([u, v]) => `${(ax + u * s3).toFixed(1)} ${(gy - v * s3).toFixed(1)}`).join('L')}Z" fill="${EQUIPOS[0][1]}" stroke="#0c0b12" stroke-width="1.2"/>`);
  // persona de 1,70 m
  const px = bx0 + bw - 92; const k = GENTE.alto * s3;
  out.push(`<g fill="#f3f0fa"><circle cx="${px}" cy="${(gy - k * 0.93).toFixed(1)}" r="${(k * 0.07).toFixed(1)}"/><rect x="${(px - k * 0.085).toFixed(1)}" y="${(gy - k * 0.85).toFixed(1)}" width="${(k * 0.17).toFixed(1)}" height="${(k * 0.42).toFixed(1)}" rx="5"/><rect x="${(px - k * 0.07).toFixed(1)}" y="${(gy - k * 0.45).toFixed(1)}" width="${(k * 0.14).toFixed(1)}" height="${(k * 0.45).toFixed(1)}" rx="3"/></g>`);
  const vc = (x, h0, h1, txt, lado) => { out.push(`<line x1="${x}" y1="${(gy - h0 * s3).toFixed(1)}" x2="${x}" y2="${(gy - h1 * s3).toFixed(1)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); t(x + (lado === 'izq' ? -8 : 8), (gy - ((h0 + h1) / 2) * s3 + 5), txt, { f: F.mono, s: 15, w: 500, c: C.cota, a: lado === 'izq' ? 'end' : 'start' }); };
  vc(px + 34, 0, GENTE.alto, '1,70 m', 'der');
  const xr = ax + AUTO.largo / 2 * s3 + 22; vc(xr, 0, AUTO.alto, `alto ${coma(AUTO.alto, 2)} m`, 'der');
  const xc = ax - 0.62 * s3; vc(xc - 26, CONEJO.asiento, CONEJO.puntaOrejas, `conejo ${coma(CONEJO.altoConOrejas, 2)} m`, 'izq');
  out.push(`<line x1="${xc - 34}" y1="${(gy - CONEJO.asiento * s3).toFixed(1)}" x2="${ax + 0.1 * s3}" y2="${(gy - CONEJO.asiento * s3).toFixed(1)}" stroke="${C.cota}" stroke-width="1" stroke-dasharray="4 3"/>`);
  // los ojos a bordo
  const ey = gy - CONEJO.ojos * s3; out.push(`<line x1="${ax - 0.5 * s3}" y1="${ey.toFixed(1)}" x2="${ax + AUTO.largo / 2 * s3 + 8}" y2="${ey.toFixed(1)}" stroke="#3ff0ff" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  t(ax + 0.08 * s3, ey + 20, `ojos ${coma(CONEJO.ojos, 2)} m`, { f: F.mono, s: 14, w: 500, c: '#3ff0ff' });
  // largo
  const yl = gy + 26; out.push(`<line x1="${(ax - AUTO.largo / 2 * s3).toFixed(1)}" y1="${yl}" x2="${(ax + AUTO.largo / 2 * s3).toFixed(1)}" y2="${yl}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`);
  t(ax, yl + 22, `largo ${coma(AUTO.largo, 2)} m · ancho ${coma(AUTO.ancho, 2)} m`, { f: F.mono, s: 15, w: 500, c: C.cota, a: 'middle' });
  t(bx0 + 24, BY + 72, 'El auto rojo aprobado (GLB), vectorizado y medido.', { s: 15, w: 500, c: C.suave });
  t(bx0 + 24, BY + 92, 'El conejo sentado mide 0,70 largos del auto.', { s: 15, w: 500, c: C.suave }); }

out.push('</svg>');
const SVG = out.join('\n') + '\n';

// ---------- 8. Escribir ----------
fs.writeFileSync(path.join(RAIZ, 'public/gp-plano.json'), JSON.stringify(DATOS, null, 1) + '\n');
fs.writeFileSync(path.join(RAIZ, 'docs/gran-premio-plano.svg'), SVG);
const lector = path.join(RAIZ, 'public/gp-plano.js'); const src = fs.readFileSync(lector, 'utf8');
const A = '// --- los datos (los escribe scripts/gp-plano/generar.js: no editar a mano) ---'; const B = '// --- fin de los datos ---';
const i0 = src.indexOf(A); const i1 = src.indexOf(B); if (i0 < 0 || i1 < 0) throw new Error('faltan las marcas de los datos en public/gp-plano.js');
fs.writeFileSync(lector, src.slice(0, i0 + A.length) + '\n  var DATOS = ' + JSON.stringify(DATOS) + ';\n  ' + src.slice(i1));
console.log(JSON.stringify({ vuelta: r3(VUELTA), ancho: PISTA.ancho, lineaCentral: DATOS.ovalo.lineaCentral, rectaLarga: r3(rectaLarga), rectaCorta: r3(rectaCorta), metrosPorPixel: K, auto: { largo: AUTO.largo, ancho: AUTO.ancho, alto: AUTO.alto }, conejo: CONEJO.altoConOrejas, gc: gGC }));
