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
// Fuente única (Cote por Code 0, 22 dic: «La pista tiene que tener el ancho completo… Está demasiado flaca… tiene que
// guardar proporciones»): la forma del tablero, laneRect(geoFor(1600, 900, 'full'), 2) con pointAt de carrera-ui.js, a
// 0,2715 m por unidad: una vuelta de 1.042 m por el centro (la escala del experto en sim racing y de la vista a bordo,
// GP_PISTA_M), con la pista entera del tablero (T = 127,8 unidades = 34,7 m, 5 carriles de 6,9 m). La tele y el GC son
// vistas de este plano. Los pits siguen las medidas reglamentarias del experto (FIA, F1, F3), a escala real.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '../..');
const GLB = require('./auto-medidas.json'); // medido con medir-glb.js sobre docs/entregas/gp-matriz/auto-1-rojo.glb (rama code0/gp-matriz)

const r3 = (n) => Math.round(n * 1000) / 1000;
const r2 = (n) => Math.round(n * 100) / 100;
const coma = (n, d) => (d == null ? String(n) : n.toFixed(d)).replace('.', ',');
const D2R = Math.PI / 180;

// ---------- 1. El óvalo de la tele, en píxeles (copia fiel de geoFor + laneRect de carrera-ui.js, modo 'full' apaisado) ----------
const LIENZO = { W: 1600, H: 900, modo: 'full', carril: 2 };
const g = (() => {
  const { W, H } = LIENZO; const mx = W * 0.014; const my = H * 0.028; const T = H * 0.142;
  const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2);
  return { W, H, mx, my, T, R, lw: T / 5 };
})();
const inset = g.T - g.lw * (LIENZO.carril + 0.5); // = T / 2: la línea central
const VUELTA_M = 1042; // la vuelta por el centro (experto en sim racing, 22 dic; la escala de la vista a bordo, GP_PISTA_M)
const lapPx = (() => { const r = g.R - inset; return 2 * (g.W - 2 * g.mx - 2 * inset - 2 * r) + 2 * (g.H - 2 * g.my - 2 * inset - 2 * r) + 2 * Math.PI * r; })();
const K = VUELTA_M / lapPx; // metros por unidad del lienzo de 1600 x 900 (0,2715)
const PISTA = { ancho: r3(g.T * K), carriles: 5, anchoCarril: r3((g.T * K) / 5) }; // la pista entera del tablero
const CL = { semiX: (g.W / 2 - g.mx - inset) * K, semiY: (g.H / 2 - g.my - inset) * K, radio: (g.R - inset) * K }; // la línea central
const HW = PISTA.ancho / 2; const CW = PISTA.anchoCarril;
const LINEAS = [1, 2, 3, 4].map((i) => r3(-HW + i * CW)); const CENTROS = [0, 1, 2, 3, 4].map((i) => r3(-HW + (i + 0.5) * CW));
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
const PIANO = { lado: 'adentro, en toda la vuelta', desde: -HW, hasta: -HW - 1.0, ancho: 1.0, altoAfuera: 0.09, altoAdentro: 0.012, bloque: 3, colores: ['#e3141c', '#f6f4ee'], forma: 'plano, con una rampa suave que baja hasta el asfalto (0,09 m junto al pasto a 0,012 m junto a la pista), en degradé hacia la pista' };
const BARRERA = { lado: 'en el borde interior del apron, en toda la vuelta; en la recta de la meta es el muro de pits (con reja)', distanciaDelBorde: 7.0, desde: -HW - 7.0, hasta: -HW - 7.6, alto: 1.0, grueso: 0.6, bloque: 2, colores: ['#d9161e', '#f2f2f4'] };
const APRON = { ancho: 7, desde: -HW, hasta: -HW - 7, inclinacion: 3, nota: 'franja de pasto de adentro, desde el borde, con 3° de peralte' };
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
  narizPole: 8, entrePuestos: 8, lado: CW, notaLado: 'al centro de los carriles 2 (adentro) y 4 (afuera)',
  puestos: [0, 1, 2, 3, 4].map((i) => {
    const x = -(8 + AUTO_LARGO / 2) - 8 * i; const lat = i % 2 ? CW : -CW;
    return { puesto: i + 1, fila: i % 2 ? 'afuera' : 'adentro', atrasDeLaMeta: r3(-x), f: r3(1 + x / VUELTA), lateral: lat, x: r3(x), y: r3(CL.semiY + lat) };
  }),
};
// Pits (experto en sim racing, 22 dic: FIA Anexo O, Reglamento Deportivo F1/F3 2026, NASCAR, IndyCar), a escala real. A lo
// ancho, desde la línea blanca interior de la recta de la meta hacia el pasto (y en «off», el de gp3d.js: negativo = adentro);
// a lo largo, en metros por la línea central desde la meta (0), + en el sentido de carrera.
const RS = rectaLarga / 2;
const PITS = {
  recta: 'la recta larga de la meta; nunca en los lados angostos ni en las curvas (Cote y el experto, 22 dic)',
  lugar: 'en el pasto del centro, en fila y paralelos a la recta de la meta',
  rectaLarga: r3(rectaLarga),
  fuente: 'experto en sim racing (FIA Anexo O, Reglamento Deportivo F1 y F3 2026, NASCAR, IndyCar), por Code 0, 22 dic',
  medidoDesde: 'a lo ancho, desde la línea blanca interior de la recta de la meta hacia el pasto; off = el de gp3d.js (negativo = adentro)',
  apron: { desde: 0, hasta: 7.0, ancho: 7.0, off: [r3(-HW), r3(-HW - 7.0)] },
  muroPits: { desde: 7.0, hasta: 7.6, alto: 1.0, grueso: 0.6, reja: true, off: [r3(-HW - 7.0), r3(-HW - 7.6)] },
  viaRapida: { desde: 7.6, hasta: 10.9, ancho: 3.3, off: [r3(-HW - 7.6), r3(-HW - 10.9)] },
  zonaTrabajo: { desde: 10.9, hasta: 19.1, ancho: 8.2, recuadros: 5, off: [r3(-HW - 10.9), r3(-HW - 19.1)] },
  garajes: { desde: 19.1, hasta: 25.1, fondo: 6.0, off: [r3(-HW - 19.1), r3(-HW - 25.1)] },
  anchoPitLane: 11.5, notaAncho: 'vía rápida + zona de trabajo; la FIA pide 12 m como mínimo, aquí × 0,95',
  limiteVelocidad: 60, unidadVelocidad: 'km/h', lineasAmarillas: [-60, 60], notaLimite: 'como en la F3: líneas amarillas a lo ancho de la calle de pits',
  entrada: -166, notaEntrada: 'se separa de la pista en la segunda mitad de la curva 4',
  salida: 235, notaSalida: 'sigue por el apron durante toda la curva 1 y se reincorpora; línea continua que no se puede cruzar',
  boxes: { cantidad: 5, ancho: 6, desde: -15, hasta: 15, nota: 'pegados; la meta queda al medio del box 3' },
};
const VR = -HW - 7.6 - 1.65; // el centro de la vía rápida (off)
const AP = -HW - 3.5; // el centro del apron (off)
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
// el centro de la calle de pits (off) a d metros de la meta: entra desde la curva 4, recorre la recta y sale por el apron de la curva 1
const offPit = (d) => {
  if (d <= -RS) return lerp(-HW - 1.65, VR, (d - PITS.entrada) / (-RS - PITS.entrada));
  if (d <= RS) return VR;
  if (d <= RS + 15) return lerp(VR, AP, (d - RS) / 15);
  if (d <= PITS.salida - 20) return AP;
  return lerp(AP, -HW - 1.65, (d - (PITS.salida - 20)) / 20);
};
PITS.trazado = [];
for (let d = PITS.entrada; d <= PITS.salida + 1e-9; d += 5) { const p = punto(((d / VUELTA) + 1) % 1, offPit(d)); PITS.trazado.push([r3(d), r3(offPit(d)), r3(p.x), r3(p.y)]); }
PITS.notaTrazado = 'el centro de la calle de pits: [metros desde la meta, off, x, y]';
const BOXES = EQUIPOS.map(([n, c], i) => ({ box: i + 1, equipo: n, color: c, desde: -15 + 6 * i, hasta: -9 + 6 * i, x: -12 + 6 * i, y: r3(CL.semiY - HW - 22.1), ancho: 6, fondo: 6, off: [r3(-HW - 19.1), r3(-HW - 25.1)], recuadro: { off: [r3(-HW - 10.9), r3(-HW - 19.1)], ancho: 6, largo: 8.2 }, mira: 'a la recta de la meta (la puerta hacia la calle de pits)' }));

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
const gGC = (() => { const W = 1920; const H = 1080; const mx = W * 0.012; const my = H * 0.022; const T = H * 0.138; const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2); const k = (g.T * K) / T; const sx = (W / 2 - mx - T / 2) * k; const sy = (H / 2 - my - T / 2) * k; const r = (R - T / 2) * k; return { semiX: r3(sx), semiY: r3(sy), radio: r3(r), vuelta: r2(4 * (sx - r) + 4 * (sy - r) + 2 * Math.PI * r) }; })();

const DATOS = {
  nombre: 'Grand Prix KRB: plano maestro', version: '2026-12-22', unidades: 'metros y grados',
  fuente: 'scripts/gp-plano/generar.js (no editar a mano: cambiar el script y volver a generar)',
  ejes: 'x a la derecha (la recta de la meta), y hacia abajo del plano (hacia la tribuna principal; es la z de three.js), alto hacia arriba; el origen es el centro del óvalo',
  sentido: 'los autos doblan a la izquierda (contra el reloj visto desde arriba); la fracción 0 de la vuelta es la meta, abajo al medio, y crece hacia la derecha',
  ovalo: {
    fuente: "public/carrera-ui.js: pointAt(laneRect(geoFor(1600, 900, 'full'), 2), f), el óvalo del tablero, a 0,2715 m por unidad (vuelta de 1.042 m, la del experto y de la vista a bordo)",
    tele: {
      nota: 'la tele y el GC son vistas de este plano: el tablero de 1600 x 900 es el plano a metrosPorPixel; su pista (T unidades) es la pista entera de 34,7 m',
      antes: { ancho: 13, vuelta: r2(lapPx * (13 / g.T)), metrosPorPixel: +(13 / g.T).toFixed(6), nota: 'la versión 1 del plano (13 m de ancho, 390 m de vuelta); Cote: «Está demasiado flaca»' },
      vistaABordoHoy: { vuelta: 1042, medioAncho: 8.5, nota: 'GP_PISTA_M y medioAnchoAbordo de gp3d.js: la vuelta ya calza; el ancho pasa de 17 a 34,7 m' },
      estadioHoy: { vuelta: 350, medioAncho: 6.5, nota: 'el estadio 3D de la tele (trackM 350): debe pasar a 1.042 m y medio ancho 17,35' },
    },
    lienzo: { W: LIENZO.W, H: LIENZO.H, modo: LIENZO.modo, carril: LIENZO.carril, T: r3(g.T), R: r3(g.R), mx: r3(g.mx), my: r3(g.my) },
    metrosPorPixel: +K.toFixed(6), vueltaPx: r3(lapPx), forma: 'rectángulo con las esquinas redondeadas (dos rectas largas, dos cortas y cuatro curvas de 90°)',
    lineaCentral: { semiX: r3(CL.semiX), semiY: r3(CL.semiY), radio: r3(CL.radio) },
    bordeInterior: { semiX: r3(CL.semiX - HW), semiY: r3(CL.semiY - HW), radio: r3(CL.radio - HW) },
    bordeExterior: { semiX: r3(CL.semiX + HW), semiY: r3(CL.semiY + HW), radio: r3(CL.radio + HW) },
    rectaLarga: r3(rectaLarga), rectaCorta: r3(rectaCorta), curva: r3((Math.PI / 2) * CL.radio), vuelta: r3(VUELTA),
    largoTotal: r3(2 * (CL.semiX + HW)), anchoTotal: r3(2 * (CL.semiY + HW)),
    gc: Object.assign({ nota: "el GC de OBS (modo 'gc', 1920 x 1080) dibuja otro óvalo (otros márgenes): con su pista al mismo ancho daría estas medidas; debe pasar a esta misma forma" }, gGC),
  },
  lineaCentral: { cerrada: true, n: NPTS, nota: 'puntos [x, y] cada 1/360 de la vuelta, desde la meta; el último repite el primero', puntos },
  pista: Object.assign({}, PISTA, { medioAncho: HW, vuelta: r3(VUELTA), lineasCarriles: LINEAS, centrosCarriles: CENTROS, nota: 'la pista entera del tablero (Cote: «tiene que tener el ancho completo»); carril 1 por dentro a carril 5 por fuera' }),
  peralte: PERALTE, pianos: PIANO, barreraInterior: BARRERA, apron: APRON, lineaBlanca: LINEA_BLANCA, muroExterior: MURO, reja: REJA, letreros: LETREROS, tribunas: TRIBUNAS,
  meta: META, parrilla: PARRILLA, pits: PITS, boxes: BOXES,
  auto: Object.assign(AUTO, {
    largoPropuesto: AUTO_LARGO, notaPropuesto: 'el largo que deja al conejo del GLB en 1,50 m con orejas',
    medidoHoy3D: { largo: 2.76, ancho: 1.8, fuente: 'el experto en sim racing, sobre el auto 3D de hoy (22 dic)' },
    decide: 'el consejo (autoLargo propuesto o medido hoy). En una pista de 34,7 m, los dos quedan chicos (Cote: «autos chicos y pista amplia»)',
  }),
  consejo: {
    nota: 'datos para el consejo: no cambiar sin pasarlo por él (experto en sim racing y Code 1, 22 dic)',
    autoLargo: { propuesto: AUTO_LARGO, medidoHoy3D: 2.76 },
    conejoSobreAuto: { medido: r3((conejoMod * SA) / AUTO_LARGO), pedido: 'casi lo mismo que el largo del auto (Cote)', nota: 'en el GLB el conejo va sentado: 0,70 largos del auto' },
    ojos: { plano: OJOS_ABORDO.alto, gp3dHoy: 0.98, pedido: 0.8 },
    curvas: { radio: r3(CL.radio), g240: 6.2, notaG: 'a 240 km/h una curva de 72,9 m exige 6,2 g; el IndyCar en Indianápolis anda en 4,2 g (un radio de unos 107 m)' },
  },
  conejo: CONEJO, gente: GENTE, ojosAbordo: OJOS_ABORDO, equipos: EQUIPOS.map(([n, c]) => ({ nombre: n, color: c })),
  camaras: CAMARAS,
  // las claves que lee gp3d.js (ESCENA, rama gp-visual): lo de aquí reemplaza sus valores
  escena: {
    medioAncho: HW, medioAnchoAbordo: HW, autoLargo: AUTO_LARGO, vueltaM: VUELTA_M, carril: CW, genteSentada: GENTE.sentada, vuelta: r3(VUELTA),
    pianoAncho: PIANO.ancho, pianoAlto: PIANO.altoAfuera, barreraOff: BARRERA.distanciaDelBorde, barreraAlto: BARRERA.alto, barreraGrueso: BARRERA.grueso,
    letreroAncho: LETREROS.ancho, letreroAlto: LETREROS.alto, letreroCada: LETREROS.cada, letreroAltura: LETREROS.centroAlto, pitsVia: r3(-VR), apronAncho: APRON.ancho,
    dronAltura: 48, dronLente: 46, dronArriba: 0.12, dronGiro: 2.5, ojosAbordo: OJOS_ABORDO.alto, conejoAlto: CONEJO.altoConOrejas,
  },
};

// ---------- 7. El plano en SVG ----------
const S = 3.55; const OX = 960; const OY = 785; // px por metro y el centro del óvalo en el dibujo
const X = (x) => +(OX + x * S).toFixed(1); const Y = (y) => +(OY + y * S).toFixed(1); const L = (m) => +(m * S).toFixed(2);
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
const W0 = 2560; const H0 = 2800;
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
t(40, 128, 'Vista desde arriba, a escala, en metros. La única fuente de medidas: la tele, el GC, la vista 3D y el video son vistas de este plano (public/gp-plano.json).', { s: 21, w: 500, c: C.suave });
t(W0 - 40, 92, 'KRB STAGE', { f: F.titulo, s: 40, w: 900, a: 'end' });
t(W0 - 40, 128, '22 dic 2026 · versión 3 (pista entera y pits reglamentarios)', { f: F.mono, s: 18, w: 500, c: C.suave, a: 'end' });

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
// «GRAND PRIX» escrito en el pasto (se lee desde la recta de la meta)
t(X(0), Y(-34), 'GRAND PRIX', { f: F.titulo, s: 150, w: 900, c: 'rgba(255,255,255,.30)', a: 'middle', ls: 14 });
// zona de trabajo y garajes (en el pasto, frente a la recta de la meta)
const tramoD = (d0, d1, offF, paso) => { const pts = []; const st = paso || 2; for (let d = d0; d < d1 + 1e-9; d += st) { const dd = Math.min(d, d1); const p = punto(((dd / VUELTA) + 1) % 1, offF(dd)); pts.push(`${X(p.x)} ${Y(p.y)}`); } return pts; };
const yOff = (o) => CL.semiY + o; // en la recta de la meta
out.push(`<rect x="${X(-60)}" y="${Y(yOff(PITS.zonaTrabajo.off[1]))}" width="${L(120)}" height="${L(PITS.zonaTrabajo.ancho)}" fill="#4a4c55"/>`);
BOXES.forEach((bx) => {
  out.push(`<rect x="${X(bx.desde)}" y="${Y(yOff(bx.off[1]))}" width="${L(bx.ancho)}" height="${L(bx.fondo)}" fill="${bx.color}" stroke="#0c0b12" stroke-width="1"/>`);
  out.push(`<rect x="${X(bx.desde) + 1}" y="${Y(yOff(bx.recuadro.off[1])) + 1}" width="${L(bx.ancho) - 2}" height="${L(bx.recuadro.largo) - 2}" fill="none" stroke="#fff" stroke-width="1"/>`);
});
// pianos (degradé hacia el asfalto) y barrera de adentro
out.push(`<path d="${rr(-HW - PIANO.ancho / 2)}" fill="none" stroke="#f6f4ee" stroke-width="${L(PIANO.ancho)}"/>`);
out.push(`<path d="${rr(-HW - PIANO.ancho / 2)}" fill="none" stroke="#e3141c" stroke-width="${L(PIANO.ancho)}" stroke-dasharray="${L(3)} ${L(3)}"/>`);
out.push(`<path d="${rr(-HW - 0.2)}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="${L(0.4)}"/>`);
out.push(`<path d="${rr(-HW - 7.3)}" fill="none" stroke="#f2f2f4" stroke-width="${Math.max(2.6, L(0.6))}"/>`);
out.push(`<path d="${rr(-HW - 7.3)}" fill="none" stroke="#d9161e" stroke-width="${Math.max(2.6, L(0.6))}" stroke-dasharray="${L(2)} ${L(2)}"/>`);
out.push(`<rect x="${X(-RS)}" y="${Y(yOff(-HW - 7.6)) - 1.5}" width="${L(2 * RS)}" height="3" fill="#c8ccd2"/>`); // el muro de pits con reja
// la calle de pits: entra en la curva 4 (−166 m), recorre la recta y sale por el apron de la curva 1 (+235 m); corta la barrera
out.push(`<path d="M${tramoD(PITS.entrada, PITS.salida, offPit).join('L')}" fill="none" stroke="${C.asfalto}" stroke-width="${L(3.3)}"/>`);
out.push(`<path d="M${tramoD(RS, PITS.salida, () => -HW - 0.05).join('L')}" fill="none" stroke="#fff" stroke-width="1.6"/>`); // la línea continua de la salida
[-60, 60].forEach((x) => out.push(`<line x1="${X(x)}" y1="${Y(yOff(-HW - 7.6))}" x2="${X(x)}" y2="${Y(yOff(-HW - 19.1))}" stroke="#ffd400" stroke-width="2.5"/>`));
// carriles
LINEAS.forEach((o) => out.push(`<path d="${rr(o)}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="${L(3)} ${L(6)}"/>`));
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
{ const c = CAMARAS[0]; out.push(`<circle cx="${X(0)}" cy="${Y(0)}" r="${L(22)}" fill="none" stroke="${C.oro}" stroke-width="2" stroke-dasharray="8 6"/>`); out.push(`<path d="M${X(22 * Math.cos(-0.4))} ${Y(22 * Math.sin(-0.4))}A${L(22)} ${L(22)} 0 0 1 ${X(22 * Math.cos(0.5))} ${Y(22 * Math.sin(0.5))}" fill="none" stroke="${C.oro}" stroke-width="3" marker-end="url(#flecha)"/>`); marca(X(0), Y(0), camN.dron, `Dron · ${c.alto} m · gira con el líder`); }
// fijas
['frente', 'costado', 'meta'].forEach((id) => { const c = CAMARAS[camN[id] - 1]; out.push(cuña(c.x, c.y, c.mira.x, c.mira.y, c.fovH, id === 'frente' ? 90 : 40, C.oro)); });
{ const c = CAMARAS[camN.frente - 1]; marca(X(c.x), Y(c.y), camN.frente, `Frente · ${coma(c.alto)} m`, 'der'); }
{ const c = CAMARAS[camN.costado - 1]; marca(X(c.x), Y(c.y), camN.costado, `Costado · ${coma(c.alto)} m`, 'der'); }
{ const c = CAMARAS[camN.meta - 1]; marca(X(c.x), Y(c.y), camN.meta, `Meta · ${coma(c.alto)} m`, 'der'); }
// las que van con el auto: un auto de ejemplo en la recta opuesta (va hacia la izquierda)
{ const ax = 60; const ay = -CL.semiY + CW; out.push(autoArriba(ax, ay, EQUIPOS[1][1], 180));
  const ca = CAMARAS[camN.atras - 1]; const cb = CAMARAS[camN.abordo - 1];
  out.push(cuña(ax + ca.atras, ay, ax - 20, ay, ca.fovH, 22, '#ffffff'));
  out.push(`<line x1="${X(ax)}" y1="${Y(ay)}" x2="${X(ax + ca.atras)}" y2="${Y(ay)}" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3"/>`);
  marca(X(ax + ca.atras + 2.2), Y(ay) + 46, camN.atras, `Por detrás · ${coma(ca.atras)} m atrás, ${coma(ca.alto)} m de alto`, 'der');
  out.push(`<line x1="${X(ax + ca.atras + 2.2)}" y1="${Y(ay) + 29}" x2="${X(ax + ca.atras)}" y2="${Y(ay) + 3}" stroke="${C.oro}" stroke-width="1.5"/>`);
  marca(X(ax - 3), Y(ay) + 46, camN.abordo, `A bordo · ojos a ${coma(cb.alto, 2)} m`, 'izq');
  out.push(`<line x1="${X(ax - 3)}" y1="${Y(ay) + 29}" x2="${X(ax + cb.atras * 0)}" y2="${Y(ay) + 3}" stroke="${C.oro}" stroke-width="1.5"/>`); }

// --- nombres ---
const nom = (x, y, s, o) => t(X(x), Y(y), s, Object.assign({ a: 'middle', halo: '#101019', hw: 6 }, o || {}));
nom(0, CL.semiY + T0 + 9.2, 'TRIBUNA PRINCIPAL · 18 FILAS', { f: F.titulo, s: 26, w: 900, ls: 2 });
nom(-30, -CL.semiY - T0 - 15.4, 'TRIBUNA DE LA RECTA OPUESTA · 14 FILAS', { f: F.titulo, s: 22, w: 900, ls: 2 });
t(X(0) - 26, Y(CL.semiY + HW) - 8, 'META', { f: F.titulo, s: 24, w: 900, c: '#fff', a: 'end', halo: '#101019', hw: 6 });
nom(0, yOff(-HW - 25.1) - 5, 'PITS Y 5 BOXES EN LA RECTA DE LA META (DETALLE ABAJO)', { f: F.titulo, s: 22, w: 900, c: '#fff', ls: 2, halo: 'rgba(16,40,18,.9)', hw: 7 });
t(X(-47), Y(CL.semiY) + 6, 'PARRILLA', { f: F.titulo, s: 18, w: 900, c: C.oro, ls: 2, a: 'end', halo: '#101019', hw: 5 });
nom(0, -12, 'pasto · aquí van los participantes en la tele', { s: 16, w: 600, c: 'rgba(255,255,255,.7)', halo: 0 });
const curvaN = (k, xs, ys) => nom(xs * (CL.semiX - HW - 35), ys * (CL.semiY - HW - 25), `CURVA ${k}`, { f: F.titulo, s: 18, w: 900, c: '#fff', ls: 2, halo: 'rgba(16,40,18,.9)' });
curvaN(1, 1, 1); curvaN(2, 1, -1); curvaN(3, -1, -1); curvaN(4, -1, 1);
// entrada y salida de pits
{ const pe = punto(((-110 / VUELTA) + 1) % 1, -HW - 30); const ps = punto(110 / VUELTA, -HW - 30);
  nom(pe.x, pe.y, 'entrada a pits (−166 m)', { s: 15, w: 700, c: '#fff', halo: 'rgba(16,40,18,.9)' });
  nom(ps.x, ps.y, 'salida (+235 m)', { s: 15, w: 700, c: '#fff', halo: 'rgba(16,40,18,.9)' }); }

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
const yR = -CL.semiY + HW + 14;
ext(X(-CL.semiX + CL.radio), Y(-CL.semiY), X(-CL.semiX + CL.radio), Y(yR + 1.5)); ext(X(CL.semiX - CL.radio), Y(-CL.semiY), X(CL.semiX - CL.radio), Y(yR + 1.5));
cota(X(-CL.semiX + CL.radio), Y(yR), X(CL.semiX - CL.radio), Y(yR), `recta: ${coma(rectaLarga, 1)} m (línea central)`, { dy: 24, halo: 'rgba(16,40,18,.95)' });
// el radio de la curva 2 (arriba a la derecha)
{ const cx = CL.semiX - CL.radio; const cy = -CL.semiY + CL.radio; const an = -Math.PI / 4; const px = cx + CL.radio * Math.cos(an); const py = cy + CL.radio * Math.sin(an);
  out.push(`<circle cx="${X(cx)}" cy="${Y(cy)}" r="4" fill="${C.cota}"/>`);
  out.push(`<line x1="${X(cx)}" y1="${Y(cy)}" x2="${X(px)}" y2="${Y(py)}" stroke="${C.cota}" stroke-width="2" marker-end="url(#flecha)"/>`);
  t(X(cx) - 10, Y(cy) + 30, `R ${coma(CL.radio, 1)} m`, { f: F.mono, s: 18, w: 500, c: C.cota, a: 'end', halo: 'rgba(16,40,18,.95)', hw: 6 });
  t(X(cx) - 10, Y(cy) + 52, `adentro ${coma(CL.radio - HW, 1)} · afuera ${coma(CL.radio + HW, 1)}`, { f: F.mono, s: 14, w: 500, c: C.cota, a: 'end', halo: 'rgba(16,40,18,.95)', hw: 6 }); }
// recta corta (línea central), a la derecha
{ const xx = CL.semiX - HW - 12; ext(X(CL.semiX), Y(-CL.semiY + CL.radio), X(xx - 1.5), Y(-CL.semiY + CL.radio)); ext(X(CL.semiX), Y(CL.semiY - CL.radio), X(xx - 1.5), Y(CL.semiY - CL.radio));
  cota(X(xx), Y(-CL.semiY + CL.radio), X(xx), Y(CL.semiY - CL.radio), `recta corta ${coma(rectaCorta, 1)} m`, { rot: -90, dx: -12, dy: 0, s: 15, halo: 'rgba(16,40,18,.95)' }); }
// el ancho de la pista, en la recta corta de la izquierda
{ const yy = 0; const x1 = -CL.semiX - HW; const x2 = -CL.semiX + HW;
  cota(X(x1), Y(yy), X(x2), Y(yy), `${coma(PISTA.ancho, 1)} m`, { dy: -12, s: 18 });
  t(X(x2) + 10, Y(yy) + 26, `5 carriles × ${coma(CW, 2)} m`, { f: F.mono, s: 15, w: 500, c: C.cota, halo: 'rgba(16,40,18,.95)', hw: 6 }); }

// --- regla de escala ---
{ const x0 = PX0 + 40; const y0 = PY0 + PH - 46; const seg = 20; out.push(`<rect x="${x0 - 14}" y="${y0 - 44}" width="${L(100) + 120}" height="74" rx="8" fill="#101019" opacity=".92"/>`);
  for (let i = 0; i < 5; i++) out.push(`<rect x="${X(0) - X(0) + x0 + L(seg * i)}" y="${y0}" width="${L(seg)}" height="10" fill="${i % 2 ? '#fff' : C.oro}"/>`);
  for (let i = 0; i <= 5; i++) t(x0 + L(seg * i), y0 + 28, String(seg * i), { f: F.mono, s: 14, w: 500, c: C.suave, a: 'middle' });
  t(x0 + L(100) + 14, y0 + 10, 'm', { f: F.mono, s: 16, w: 500, c: C.suave });
  t(x0, y0 - 14, `Escala: 1 m = ${coma(S, 2)} px · 100 m = ${coma(100 * S, 0)} px`, { s: 15, w: 700, c: C.texto }); }

// --- barra lateral ---
const SX = 1920; let sy = 150;
const caja = (h, titulo) => { out.push(`<rect x="${SX}" y="${sy}" width="610" height="${h}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`); t(SX + 24, sy + 42, titulo, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 }); const y = sy + 42; sy += h + 18; return y; };
{ let y = caja(520, 'MEDIDAS CLAVE') + 16; const fila = (k, v) => { y += 32; t(SX + 24, y, k, { s: 18, w: 600, c: C.suave }); t(SX + 586, y, v, { f: F.mono, s: 18, w: 500, a: 'end' }); };
  fila('Vuelta (línea central)', `${coma(VUELTA, 1)} m`); fila('Ancho de la pista', `${coma(PISTA.ancho, 1)} m = 5 × ${coma(CW, 2)} m`); fila('Recta de la meta / lados', `${coma(rectaLarga, 1)} / ${coma(rectaCorta, 1)} m`);
  fila('Radio de las curvas (centro)', `${coma(CL.radio, 1)} m`); fila('Radio adentro / afuera', `${coma(CL.radio - HW, 1)} / ${coma(CL.radio + HW, 1)} m`);
  fila('Peralte curva / recta', `${PERALTE.curva}° / ${PERALTE.recta}°`); fila('Borde exterior', `${coma(DATOS.ovalo.largoTotal, 1)} × ${coma(DATOS.ovalo.anchoTotal, 1)} m`);
  fila('Pianos / barrera interior', '1,0 m / 1,0 × 0,6 m'); fila('Pits: vía + trabajo + garajes', '3,3 + 8,2 + 6 m'); fila('Boxes', '5 × 6 m, de −15 a +15 m');
  fila('Auto propuesto (hoy en 3D)', `${coma(AUTO.largo, 2)} m (2,76 m)`); fila('Conejo con orejas (sentado)', `${coma(CONEJO.altoConOrejas, 2)} m`);
  fila('Gente', '1,70 m (sentada 1,30)'); fila('1 unidad del tablero (1600 × 900)', `${coma(K, 4)} m`); }
{ let y = caja(512, 'LEYENDA') + 4; const sw = (dib, txt, sub) => { y += 40; out.push(dib(SX + 24, y - 20)); t(SX + 92, y - 2, txt, { s: 18, w: 700 }); if (sub) { t(SX + 92, y + 17, sub, { s: 14, w: 500, c: C.suave }); y += 12; } };
  const r = (c, extra) => (x, y) => `<rect x="${x}" y="${y}" width="52" height="24" rx="3" fill="${c}"${extra || ''}/>`;
  sw(r(C.asfalto), `Asfalto: ${coma(PISTA.ancho, 1)} m, 5 carriles de ${coma(CW, 2)} m`, 'líneas blancas cortadas entre carriles');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#f6f4ee"/><rect x="${x}" y="${y}" width="13" height="24" fill="#e3141c"/><rect x="${x + 26}" y="${y}" width="13" height="24" fill="#e3141c"/><rect x="${x}" y="${y + 18}" width="52" height="6" fill="url(#piano)"/>`, 'Pianos: 1,0 m, planos, en degradé', 'rampa suave de 9 cm a 1 cm hacia el asfalto');
  sw((x, y) => `<rect x="${x}" y="${y + 8}" width="52" height="8" fill="#f2f2f4"/><rect x="${x}" y="${y + 8}" width="13" height="8" fill="#d9161e"/><rect x="${x + 26}" y="${y + 8}" width="13" height="8" fill="#d9161e"/>`, 'Barrera interior: borde del apron', 'a 7 m de la pista · 1,0 × 0,6 m · en la meta, muro de pits');
  sw((x, y) => `<rect x="${x}" y="${y + 6}" width="52" height="12" fill="#c8ccd2"/><rect x="${x + 4}" y="${y + 8}" width="14" height="8" fill="#000"/><rect x="${x + 19}" y="${y + 8}" width="14" height="8" fill="${C.morado}"/><rect x="${x + 34}" y="${y + 8}" width="14" height="8" fill="${C.oro}"/>`, 'Muro exterior (1,15 m) con letreros', 'KRB · el local · Espacio gastronómico, cada 7 m');
  sw((x, y) => `<line x1="${x}" y1="${y + 12}" x2="${x + 52}" y2="${y + 12}" stroke="#8a8f99" stroke-width="2" stroke-dasharray="3 3"/>`, 'Reja de seguridad, hasta 5,2 m');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#22202c"/><line x1="${x + 3}" y1="${y + 6}" x2="${x + 49}" y2="${y + 6}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/><line x1="${x + 3}" y1="${y + 14}" x2="${x + 49}" y2="${y + 14}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/><rect x="${x}" y="${y}" width="52" height="24" fill="none" stroke="#8f89a8" stroke-dasharray="4 3"/>`, 'Tribunas con público sentado y techo', 'una butaca cada 0,8 m · fila de 0,85 m · sube 0,5 m');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="url(#cuadros)"/>`, 'Meta y parrilla de 5 autos', 'escalonada, 8 m entre puestos');
  sw((x, y) => `<rect x="${x}" y="${y}" width="52" height="24" fill="#24222e" stroke="${EQUIPOS[0][1]}" stroke-width="3"/>`, 'Pits: vía rápida, zona de trabajo y 5 garajes');
  sw((x, y) => `<circle cx="${x + 26}" cy="${y + 12}" r="13" fill="${C.oro}"/><path d="M${x + 26} ${y + 12}l26 -12v24z" fill="${C.oro}" opacity=".35"/>`, 'Cámara y lo que ve (su lente)'); }
{ let y = caja(470, 'CÁMARAS') + 14; CAMARAS.forEach((c, i) => {
    y += 18; out.push(`<circle cx="${SX + 40}" cy="${y + 4}" r="15" fill="${C.oro}"/>`); t(SX + 40, y + 11, String(i + 1), { f: F.titulo, s: 20, w: 900, c: '#0c0b12', a: 'middle' });
    const pos = c.x != null ? `altura ${coma(c.alto)} m · lente ${c.fov}°` : `${coma(c.atras, 2)} m detrás · altura ${coma(c.alto, 2)} m · lente ${c.fov}°`;
    t(SX + 68, y + 4, c.nombre.toUpperCase(), { f: F.titulo, s: 22, w: 900, ls: 1 }); t(SX + 586, y + 4, pos, { f: F.mono, s: 14, w: 500, c: C.texto, a: 'end' });
    const mira = { dron: 'sobre el pasto; solo gira, sigue al líder', frente: 'a la salida de la recta; mira a los que vienen', costado: 'recta opuesta; mira de lado a la pista', atras: 'con el auto; mira hacia adelante', abordo: 'en el casco del conejo; mira adelante', meta: 'torre de la meta; mira la línea a lo ancho' }[c.id];
    t(SX + 68, y + 28, mira, { s: 15, w: 500, c: C.suave }); y += 50; }); }

// --- abajo: corte transversal en la curva ---
const BY = 2240; const BH = H0 - BY - 20;
// --- detalle: la recta de la meta y los pits (desarrollado a lo largo de la línea central) ---
{ const DY0 = 1700; const DW = 2500; const DH = 520; const DS = 5.6; out.push(`<rect x="${PX0}" y="${DY0}" width="${DW}" height="${DH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(PX0 + 24, DY0 + 42, 'DETALLE: RECTA DE LA META Y PITS', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  t(PX0 + DW - 24, DY0 + 40, 'pits con medidas reglamentarias (FIA, F1, F3) · 1 m = 5,6 px · a lo largo, metros desde la meta por la línea central', { s: 15, w: 500, c: C.suave, a: 'end' });
  const ux = (d) => +(PX0 + 1260 + d * DS).toFixed(1); const vy = (o) => +(DY0 + 345 + o * DS).toFixed(1); const D0 = -185; const D1 = 185;
  const band = (d0, d1, o0, o1, fill, extra) => out.push(`<rect x="${ux(d0)}" y="${vy(Math.min(o0, o1))}" width="${(ux(d1) - ux(d0)).toFixed(1)}" height="${(Math.abs(o1 - o0) * DS).toFixed(1)}" fill="${fill}"${extra || ''}/>`);
  band(D0, D1, -HW - 26, -HW, C.pasto1); band(D0, D1, -HW - 7, -HW, '#3f9c45');
  band(D0, D1, -HW, MURO.desde, C.asfalto); band(D0, D1, MURO.desde, MURO.desde + MURO.grueso, '#c8ccd2');
  LINEAS.forEach((o) => out.push(`<line x1="${ux(D0)}" y1="${vy(o)}" x2="${ux(D1)}" y2="${vy(o)}" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="${3 * DS} ${6 * DS}"/>`));
  out.push(`<line x1="${ux(D0)}" y1="${vy(-HW + 0.1)}" x2="${ux(D1)}" y2="${vy(-HW + 0.1)}" stroke="#fff" stroke-width="1.6"/>`);
  out.push(`<line x1="${ux(D0)}" y1="${vy(-HW - 0.5)}" x2="${ux(D1)}" y2="${vy(-HW - 0.5)}" stroke="#f6f4ee" stroke-width="${DS}"/><line x1="${ux(D0)}" y1="${vy(-HW - 0.5)}" x2="${ux(D1)}" y2="${vy(-HW - 0.5)}" stroke="#e3141c" stroke-width="${DS}" stroke-dasharray="${3 * DS} ${3 * DS}"/>`);
  band(-60, 60, -HW - 19.1, -HW - 10.9, '#4a4c55');
  const lane = []; const lane2 = []; for (let d = D0; d <= D1 + 1e-9; d += 1) { lane.push(`${ux(d)} ${vy(offPit(d) - 1.65)}`); lane2.unshift(`${ux(d)} ${vy(offPit(d) + 1.65)}`); }
  band(D0, -RS - 4, -HW - 7.6, -HW - 7.0, '#d9161e'); band(RS + 4, D1, -HW - 7.6, -HW - 7.0, '#d9161e'); // la barrera sigue en las curvas
  out.push(`<path d="M${lane.join('L')}L${lane2.join('L')}Z" fill="${C.asfalto}"/>`);
  band(-RS, RS, -HW - 7.6, -HW - 7.0, '#c8ccd2'); out.push(`<line x1="${ux(-RS)}" y1="${vy(-HW - 7.3)}" x2="${ux(RS)}" y2="${vy(-HW - 7.3)}" stroke="#6d7280" stroke-width="1.5" stroke-dasharray="3 3"/>`);
  out.push(`<line x1="${ux(RS)}" y1="${vy(-HW - 0.05)}" x2="${ux(D1)}" y2="${vy(-HW - 0.05)}" stroke="#fff" stroke-width="2.5"/>`); // la línea continua de la salida
  [-60, 60].forEach((x) => { out.push(`<line x1="${ux(x)}" y1="${vy(-HW - 7.6)}" x2="${ux(x)}" y2="${vy(-HW - 19.1)}" stroke="#ffd400" stroke-width="4"/>`); t(ux(x) + (x < 0 ? -8 : 8), vy(-HW - 16), x < 0 ? '60 km/h ▸' : '◂ fin 60 km/h', { f: F.titulo, s: 18, w: 900, c: '#ffd400', a: x < 0 ? 'end' : 'start', halo: '#20222a', hw: 4 }); });
  BOXES.forEach((bx) => {
    band(bx.desde, bx.hasta, bx.off[1], bx.off[0], bx.color, ' stroke="#0c0b12" stroke-width="1.5"');
    band(bx.desde + 0.3, bx.hasta - 0.3, bx.recuadro.off[1] + 0.3, bx.recuadro.off[0] - 0.3, 'none', ` stroke="${bx.color}" stroke-width="2"`);
    t(ux(bx.x), vy(-HW - 22.1) + 8, String(bx.box), { f: F.titulo, s: 22, w: 900, c: '#fff', a: 'middle', halo: '#0c0b12', hw: 3 });
  });
  out.push(`<rect x="${ux(-0.65)}" y="${vy(-HW)}" width="${(1.3 * DS).toFixed(1)}" height="${(PISTA.ancho * DS).toFixed(1)}" fill="#fff"/>`);
  for (let k = 0; k < Math.floor(PISTA.ancho / 0.65); k++) out.push(`<rect x="${(ux(-0.65) + (k % 2) * 0.65 * DS).toFixed(1)}" y="${(vy(-HW) + k * 0.65 * DS).toFixed(1)}" width="${(0.65 * DS).toFixed(1)}" height="${(0.65 * DS).toFixed(1)}" fill="#111"/>`);
  out.push(`<line x1="${ux(0)}" y1="${vy(-HW)}" x2="${ux(0)}" y2="${vy(-HW - 25.1)}" stroke="${C.oro}" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  PARRILLA.puestos.forEach((p, i) => out.push(`<path d="M${AUTO.siluetas.arriba.map(([u, v]) => `${(ux(p.x) + u * DS).toFixed(1)} ${(vy(p.lateral) + v * DS).toFixed(1)}`).join('L')}Z" fill="${EQUIPOS[i][1]}" stroke="#0c0b12" stroke-width="1"/>`));
  // cotas a lo ancho (a la izquierda)
  const cx0 = ux(D0) - 14; const vc = (o0, o1, txt, dy) => { out.push(`<line x1="${cx0}" y1="${vy(o0)}" x2="${cx0}" y2="${vy(o1)}" stroke="${C.cota}" stroke-width="1.6"/><line x1="${cx0 - 5}" y1="${vy(o1)}" x2="${cx0 + 5}" y2="${vy(o1)}" stroke="${C.cota}" stroke-width="1.6"/><line x1="${cx0 - 5}" y1="${vy(o0)}" x2="${cx0 + 5}" y2="${vy(o0)}" stroke="${C.cota}" stroke-width="1.6"/>`); t(cx0 - 10, (vy(o0) + vy(o1)) / 2 + 5 + (dy || 0), txt, { f: F.mono, s: 13, w: 500, c: C.cota, a: 'end' }); };
  vc(-HW, HW, `pista ${coma(PISTA.ancho, 1)}`); vc(-HW, -HW - 7, 'apron 7,0', 10); vc(-HW - 7, -HW - 7.6, 'muro 0,6', 4); vc(-HW - 7.6, -HW - 10.9, 'vía rápida 3,3', -6); vc(-HW - 10.9, -HW - 19.1, 'trabajo 8,2'); vc(-HW - 19.1, -HW - 25.1, 'garajes 6,0');
  // a lo largo (abajo)
  const ry = vy(MURO.desde + MURO.grueso) + 20; out.push(`<line x1="${ux(D0)}" y1="${ry}" x2="${ux(D1)}" y2="${ry}" stroke="${C.suave}" stroke-width="1"/>`);
  [-RS, -60, -15, 0, 15, 60, RS].forEach((d) => { out.push(`<line x1="${ux(d)}" y1="${ry - 5}" x2="${ux(d)}" y2="${ry + 5}" stroke="${C.suave}" stroke-width="1.5"/>`); t(ux(d), ry + 22, d === 0 ? 'META 0' : `${d > 0 ? '+' : '−'}${coma(Math.abs(d), Math.abs(d) % 1 ? 1 : 0)} m`, { f: F.mono, s: 13, w: 500, c: d === 0 ? C.oro : C.suave, a: 'middle' }); });
  t(ux(-RS), ry + 42, '◂ empieza la curva 4', { s: 13, w: 600, c: C.suave, a: 'middle' }); t(ux(RS), ry + 42, 'empieza la curva 1 ▸', { s: 13, w: 600, c: C.suave, a: 'middle' });
  t(ux(D0) + 4, vy(-HW - 25) , '◂ entrada: se separa en −166 m (2.ª mitad de la curva 4)', { s: 14, w: 700, c: '#fff', halo: 'rgba(16,40,18,.9)', hw: 5 });
  t(ux(D1) - 4, vy(-HW - 25), 'salida: por el apron de la curva 1, vuelve en +235 m ▸', { s: 14, w: 700, c: '#fff', a: 'end', halo: 'rgba(16,40,18,.9)', hw: 5 });
  t(ux(D1) - 4, vy(-HW) + 20, 'línea continua (no se cruza)', { s: 13, w: 600, c: '#fff', a: 'end', halo: C.asfalto, hw: 4 });
  t(ux(0), vy(-HW - 25.1) - 10, '5 boxes de 6 m, de −15 a +15 m · la meta al medio del box 3', { s: 15, w: 700, c: '#fff', a: 'middle', halo: 'rgba(16,40,18,.9)', hw: 5 });
  t(ux(-100), vy(0) + 5, 'PARRILLA ▸', { f: F.titulo, s: 18, w: 900, c: C.oro, a: 'end' });
}
out.push(`<rect x="${PX0}" y="${BY}" width="1220" height="${BH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
t(PX0 + 24, BY + 42, `CORTE EN LA CURVA · PERALTE ${PERALTE.curva}°`, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
t(PX0 + 1196, BY + 40, 'misma escala a lo ancho y a lo alto · 1 m = 18 px', { s: 15, w: 500, c: C.suave, a: 'end' });
{ const s2 = 18; const ox = PX0 + 40 + (HW + 9) * s2; const oy = BY + BH - 100; const cx = (o) => +(ox + o * s2).toFixed(1); const cy = (h) => +(oy - h * s2).toFixed(1);
  const tb = Math.tan(PERALTE.curva * D2R); const Y0a = APRON.ancho * Math.tan(APRON.inclinacion * D2R);
  const hAt = (o) => (o < -HW - APRON.ancho ? 0 : o < -HW ? (o + HW + APRON.ancho) * Math.tan(APRON.inclinacion * D2R) : Y0a + (Math.min(o, MURO.desde + 0.5) + HW) * tb);
  // el suelo: pasto, apron, pista
  out.push(`<path d="M${cx(-HW - 9)} ${cy(0)}L${cx(-HW - APRON.ancho)} ${cy(0)}L${cx(-HW)} ${cy(Y0a)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}L${cx(MURO.desde)} ${cy(-0.6)}L${cx(-HW - 9)} ${cy(-0.6)}Z" fill="#2a2633"/>`);
  out.push(`<path d="M${cx(-HW - 9)} ${cy(0)}L${cx(-HW - APRON.ancho)} ${cy(0)}L${cx(-HW)} ${cy(Y0a)}" fill="none" stroke="${C.pasto2}" stroke-width="5"/>`);
  out.push(`<path d="M${cx(-HW)} ${cy(Y0a)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}" fill="none" stroke="#5d606b" stroke-width="6"/>`);
  // piano con rampa (exagerado x4 en alto para que se vea)
  const pz = (o, h) => `${cx(o)} ${(cy(hAt(o)) - h * s2 * 4).toFixed(1)}`;
  out.push(`<path d="M${pz(-HW - PIANO.ancho, 0)}L${pz(-HW - PIANO.ancho, PIANO.altoAfuera)}L${pz(-HW, PIANO.altoAdentro)}L${pz(-HW, 0)}Z" fill="#e3141c" stroke="#fff" stroke-width="1"/>`);
  // barrera interior
  { const o1 = -HW - BARRERA.distanciaDelBorde - BARRERA.grueso; const o0 = -HW - BARRERA.distanciaDelBorde; out.push(`<rect x="${cx(o1)}" y="${cy(hAt(o0) + BARRERA.alto)}" width="${(BARRERA.grueso * s2).toFixed(1)}" height="${(BARRERA.alto * s2).toFixed(1)}" fill="#d9161e" stroke="#fff" stroke-width="1.5"/>`); }
  // carriles
  for (let i = 0; i <= 5; i++) { const o = -HW + i * CW; out.push(`<line x1="${cx(o)}" y1="${cy(hAt(o)) - 5}" x2="${cx(o)}" y2="${cy(hAt(o)) + 5}" stroke="#fff" stroke-width="1.5"/>`); }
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
  [[CENTROS[0], EQUIPOS[0][1]], [CENTROS[2], EQUIPOS[2][1]], [CENTROS[4], EQUIPOS[4][1]]].forEach(([o, c]) => out.push(autoFrente(o, c)));
  // una persona parada junto a la barrera, para comparar
  out.push(persona(-HW - 3.6, hAt(-HW - 3.6), GENTE.alto, false, '#f3f0fa'));
  // cotas del corte
  const cc = (o1, o2, h, txt, dy) => { out.push(`<line x1="${cx(o1)}" y1="${cy(h)}" x2="${cx(o2)}" y2="${cy(h)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); t((cx(o1) + cx(o2)) / 2, cy(h) + (dy || -8), txt, { f: F.mono, s: 14, w: 500, c: C.cota, a: 'middle' }); };
  cc(-HW, HW, -2.6, `pista ${coma(PISTA.ancho, 1)} m (5 × ${coma(CW, 2)}) · el borde de afuera sube ${coma(PISTA.ancho * tb, 1)} m`, 16);
  cc(-HW - PIANO.ancho, -HW, -0.7, 'piano 1,0', 18); cc(-HW - APRON.ancho, -HW, -2.3, 'apron 7 m', 18);
  cc(-HW - 7.6, -HW - 7, 3.8, '', 0); t(cx(-HW - 7.3), cy(3.8) - 8, 'barrera 1,0 × 0,6', { f: F.mono, s: 14, w: 500, c: C.cota, a: 'middle' });
  cc(T0, back, hw0 - 1, `tribuna: ${rows} filas (18 en la meta)`, 20);
  t(cx(-HW - 3.6), cy(hAt(-HW - 3.6) + GENTE.alto) - 10, 'persona 1,70 m', { f: F.mono, s: 14, w: 500, c: C.texto, a: 'middle' });
  t(cx(-HW - 8.8), cy(0) + 24, 'pasto', { s: 14, w: 600, c: C.suave });
  t(cx(MURO.desde) + 8, cy(hw0 + REJA.hastaAlto) - 8, 'reja 5,2 m', { f: F.mono, s: 14, w: 500, c: C.texto, a: 'middle' });
  t(cx(MURO.desde) - 10, cy(hw0) - 44, 'muro 1,15 m', { f: F.mono, s: 14, w: 500, c: C.texto, a: 'end' });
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
  t(bx0 + 24, BY + 72, 'El auto rojo aprobado (GLB), vectorizado. Propuesta: 2,13 m', { s: 15, w: 500, c: C.suave });
  t(bx0 + 24, BY + 92, '(hoy el 3D mide 2,76 × 1,80). Conejo = 0,70 largos. Decide el consejo.', { s: 15, w: 500, c: C.suave }); }
// --- abajo a la derecha: letreros y lo que decide el consejo ---
sy = BY;
{ const y = caja(BH, 'LETREROS SOBRE EL MURO') + 22; const bw = 180; const bh = 34;
  LETREROS.colores.forEach((c, i) => { const x = SX + 24 + i * (bw + 13); out.push(`<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${c.fondo}" stroke="#55506b"/>`); t(x + bw / 2, y + 23, ['KRB', 'MERCADO KENNEDY', 'ESPACIO GASTRONÓMICO'][i], { f: F.titulo, s: i === 2 ? 15 : 18, w: 900, c: c.letra, a: 'middle' }); });
  t(SX + 24, y + 62, '6,2 × 1,15 m, de cara a la pista. El del medio dice el local', { s: 15, w: 500, c: C.suave });
  t(SX + 24, y + 84, 'de la sala abierta: «Mercado Kennedy» o «Frida Kahlo».', { s: 15, w: 500, c: C.suave }); }
{ let y = BY + 250; t(SX + 24, y, 'PARA EL CONSEJO', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  const ln = (s0) => { y += 30; t(SX + 24, y, s0, { s: 15, w: 500, c: C.texto }); };
  ln(`• Auto: propuesto ${coma(AUTO_LARGO, 2)} m (conejo 1,50); hoy en 3D 2,76 × 1,80 m.`);
  ln(`  En la pista de ${coma(PISTA.ancho, 1)} m los dos quedan chicos (pista amplia).`);
  ln('• Conejo sentado = 0,70 largos del auto (Cote: «casi lo mismo»).');
  ln(`• Ojos a bordo: plano ${coma(OJOS_ABORDO.alto, 2)} m; gp3d hoy 0,98; pedido 0,80.`);
  ln('• Curvas de 72,9 m: 6,2 g a 240 km/h (IndyCar 4,2 g ≈ 107 m).'); }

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
