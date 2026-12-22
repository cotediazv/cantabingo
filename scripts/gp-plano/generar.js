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
// GP_PISTA_M), con la pista entera del tablero (T = 127,8 unidades = 34,7 m, 4 carriles de 8,675 m; el ancho del auto lo marca el carril). La tele y el GC son
// vistas de este plano. Los pits siguen las medidas reglamentarias del experto (FIA, F1, F3), a escala real.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '../..');
const GLB = require('./auto-medidas.json'); // medido con medir-glb.js sobre docs/entregas/gp-matriz/auto-1-rojo.glb (rama code0/gp-matriz)

const r3 = (n) => Math.round(n * 1000) / 1000;
const r2 = (n) => Math.round(n * 100) / 100;
const coma = (n, d) => (d == null ? String(n) : n.toFixed(d)).replace('.', ',').replace(/^-/, '−'); // con el signo menos «−» (U+2212)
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
const PISTA = { ancho: r3(g.T * K), carriles: 4, anchoCarril: r3((g.T * K) / 4) }; // la pista entera del tablero, en 4 carriles (Cote, 22 dic: «los carriles marcan el ancho de los autos»)
const CL = { semiX: (g.W / 2 - g.mx - inset) * K, semiY: (g.H / 2 - g.my - inset) * K, radio: (g.R - inset) * K }; // la línea central
const HW = PISTA.ancho / 2; const CW = PISTA.anchoCarril;
const LINEAS = [1, 2, 3].map((i) => r3(-HW + i * CW)); const CENTROS = [0, 1, 2, 3].map((i) => r3(-HW + (i + 0.5) * CW));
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
// Cote, 22 dic (por Code 0): «hay que hacer que los autos sean más grandecitos… el ancho de la pista hay que dividirlo en cuatro
// carriles en los cuales esos carriles marcan el ancho de los autos». El auto mide 0,9 carril de ancho; el GLB se escala entero
// (largo, alto y conejo con la misma escala: no se deforma).
const AUTO_EN_CARRIL = 0.9;
const SA = (AUTO_EN_CARRIL * CW) / GLB.caja.ancho_x; // metros por unidad del modelo
const AUTO_LARGO = r3(GLB.caja.largo_z * SA);
const y0m = GLB.min[1]; const alt = (y) => r3((y - y0m) * SA); // altura sobre el asfalto
const AUTO = {
  largo: AUTO_LARGO, ancho: r3(GLB.caja.ancho_x * SA), alto: r3(GLB.caja.alto_y * SA),
  escalaGLB: r3(SA), notaEscala: 'metros por unidad del GLB: ancho = anchoEnCarril × pista.anchoCarril; el largo, el alto y el conejo salen con la misma escala (proporciones del GLB)',
  anchoEnCarril: AUTO_EN_CARRIL, airePorLado: r3((CW - GLB.caja.ancho_x * SA) / 2), alturaCapot: alt(-0.08),
  decidio: 'Cote, 22 dic (por Code 0): el auto lo marca el carril; resuelve el largo del auto y los ojos a bordo (antes en consejo). Code 0, 22 dic: 0,9, con aire para que se vea el carril; tope por la curva (el experto: con 0,95 se sale en la curva)',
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
// Las vistas del auto para dibujar (Cote, 22 dic: «Trabajemos siempre con los archivos bien recortados»): el GLB rojo aprobado
// renderizado con cámara ortográfica y fondo transparente (scripts/gp-plano/recortes); los otros equipos, el mismo modelo pintado de su color.
const RECORTES_DIR = 'docs/gran-premio-plano-recortes';
const RCM = require('../../' + RECORTES_DIR + '/medidas.json');
const EQUIPO_ARCHIVO = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];
AUTO.recortes = {
  carpeta: RECORTES_DIR, glb: RCM.glb, como: 'scripts/gp-plano/recortes/render.js: el GLB rojo (claude/gp-glb d27cf9e) con cámara ortográfica y fondo transparente, y recortar.py (baja la resolución con alfa premultiplicado). Pintura: los VIVO de gp-auto3d.js (gp-glb b6ecfe6; rojo 196,6,14 · celeste 0,104,196 · verde 16,162,30 · amarillo 214,162,0 · morado 86,22,186), con tinte() para cada equipo. Laca: la de barniz() de b6ecfe6 (clearcoat 1, clearcoatRoughness 0,08, cielo() reflejado a 0,45, metalness 0,05) y rugosidad 0,24 (la goma 0,59). Luces: las de scripts/gp-autos/g.html de b6ecfe6 (entorno() de estudio; hemisférica #ffffff/#3a3a4a a 0,4; principal #ffffff a 1,15 desde (−3, 10, 4); relleno #dfe6ff a 0,35 desde (6, 4, −6)), sin curva de tono ni gestión de color. En la vista desde arriba la luz es DISTINTA a la del juego (autor, Code 1): la principal desde (−7, 5, 3) a 1,15 × 1,33 y el entorno sin los dos paneles del techo, para igualar el color del dron sin quemar.', fondo: 'transparente (PNG con alfa); revisados a 3× de zoom: sin halos ni manchas',
  nota: 'un solo GLB (el rojo) para los cinco equipos, como en el juego. Repintado solo para el plano (el GLB no se toca; autor, Code 1): la textura por zonas (carrocería, casco, orejas, guantes y alerón del color del equipo; traje blanco parejo; goma, asiento y volante oscuros); el visor oscuro entero; los focos delanteros y el emblema del capó en un claro parejo y el foco trasero en un gris parejo, pintados por píxel y sin sombra (un solo color plano; el foco delantero no va en la vista de lado, donde se ve de canto); el número del capó (como numeroKRB() del juego; no va en la vista de lado). Distinto de gp-auto3d.js (el juego tiene que igualarlo si se quiere el mismo auto): el juego pone la cara con ojos cian sobre el visor (caraKRB) y aquí el visor va oscuro; el juego dibuja los focos como piezas encendidas y aquí van pintados planos; el juego usa la rugosidad de la textura del GLB (0,8 de base) y aquí una rugosidad pareja de 0,24; la luz de la vista desde arriba (ver «como»).',
  vistas: {
    lado: { ancho: r3(RCM.caja.largo_z * SA), alto: r3(RCM.caja.alto_y * SA), nariz: 'a la derecha', archivos: ['auto-lado-rojo.png'] },
    frente: { ancho: r3(RCM.caja.ancho_x * SA), alto: r3(RCM.caja.alto_y * SA), archivos: ['auto-frente-rojo.png', 'auto-frente-celeste.png'] },
    arriba: { ancho: r3(RCM.caja.largo_z * SA), alto: r3(RCM.caja.ancho_x * SA), nariz: 'a la derecha', archivos: EQUIPO_ARCHIVO.map((c) => `auto-arriba-${c}.png`) },
  },
};
const CONEJO = {
  altoConOrejas: r3(conejoMod * SA), medido: 'sentado, del asiento a la punta de las orejas',
  asiento: alt(ASIENTO_Y), puntaOrejas: alt(GLB.max[1]), casco: alt(CASCO_Y), ojos: alt(VISOR_Y),
  relacionConAuto: r3((conejoMod * SA) / AUTO_LARGO),
  nota: 'En el GLB el conejo va sentado; parado (con piernas) mediría cerca de 0,9 largos del auto.',
};
// La escala humana (Cote, 22 dic: «Hasta un punto que se vea interesante»; vio tres escalas y eligió el punto medio, ×2,5).
// La gente y todo lo construido para la gente se agranda por un solo factor, para que se vea bien junto al auto grande:
// persona, butacas, filas, tribunas, muro exterior, reja, letreros, barrera interior, muro de pits y garajes.
// La pista, los carriles y el auto NO cambian (los marca el carril). Cada medida = base (la de una persona real) × factor.
const ESCALA_HUMANA = {
  factor: 2.5, decidio: 'Cote, 22 dic: punto medio (×2,5)',
  regla: 'cada medida de gente y de lo construido para la gente = base × factor; la pista, los carriles y el auto no cambian',
  base: {
    persona: 1.7, sentada: 1.3, ojos: 1.58, butaca: 0.8, filaProfundidad: 0.85, filaSubida: 0.5, tribunaBase: 1.6, pasilloTribuna: 4,
    muroAlto: 1.15, muroGrueso: 0.9, rejaDistancia: 0.8, rejaAlto: 5.2, rejaPostes: 7,
    letreroDistancia: 0, letreroAncho: 6.2, letreroAlto: 1.15, letreroCentro: 0.575, letreroCada: 7,
    barreraAlto: 1.0, barreraGrueso: 0.6, amortiguadorLargo: 3, amortiguadorAncho: 1.0, garajeAlto: 5.2, portonAlto: 4.6,
  },
  notaBase: 'las bases son las medidas reales para una persona de 1,70 m (en metros); garajeAlto es el techo del garaje y portonAlto el alto libre del portón',
};
const EH = (k) => r3(ESCALA_HUMANA.base[k] * ESCALA_HUMANA.factor);
ESCALA_HUMANA.valores = Object.keys(ESCALA_HUMANA.base).reduce((o, k) => Object.assign(o, { [k]: EH(k) }), {});
const GENTE = { alto: EH('persona'), sentada: EH('sentada'), ojos: EH('ojos'), escala: ESCALA_HUMANA.factor, nota: 'a la escala humana (escalaHumana.factor × una persona de 1,70 m)' };
const OJOS_ABORDO = { alto: CONEJO.ojos, atras: r3(-CASCO_Z * SA) };
// la cámara a bordo (Code 0, 22 dic; Cote: como su Fórmula Ford 1600 de iRacing): más baja que los ojos del conejo y detrás de ellos
const ABORDO = { alto: 5.35, detrasDeOjos: 1.0, fovH: 90, horizonte: 0.45, decidio: 'Code 0, 22 dic: opción 1, cámara bajo los ojos del conejo, como el FF1600 de Cote; el frente de los autos 3D ajusta la altura y la distancia final para que el cuadro se parezca a su referencia' };

// ---------- 3. Convenciones, peralte y alturas ----------
const RS = rectaLarga / 2; // la media recta larga
const fd = (d) => (((d / VUELTA) % 1) + 1) % 1; // metros desde la meta -> fracción de la vuelta
const CONVENCIONES = {
  planta: 'x, y y todos los anchos, distancias y off son horizontales (medidos en planta, vistos desde arriba), en metros',
  off: 'distancia horizontal desde la línea central, de lado: + afuera (hacia las tribunas), − adentro (hacia el pasto); la misma de gp3d.js',
  aLoLargo: 'metros por la línea central desde la meta (0): + en el sentido de carrera, − antes de la meta',
  desdeBorde: 'desdeBorde / hastaBorde: metros horizontales desde la línea blanca interior hacia el pasto (en la recta de la meta)',
  alto: 'alto = vertical, sobre el apoyo de la pieza (el suelo donde se para)',
  apoyo: 'la altura del suelo donde se para la pieza, sobre el nivel 0 (el pasto de adentro)',
  altoAbsoluto: 'apoyo + alto: sobre el nivel 0',
  miraAlto: 'en las cámaras, mira.alto se mide sobre la superficie de la pista en el punto (x, y) al que miran',
};
const APRON = { ancho: 7, desde: r3(-HW), hasta: r3(-HW - 7), inclinacion: 3, apoyo: 0, nota: 'franja de pasto de adentro, junto a la pista; sube con 3° desde el pasto (0) hasta el borde interior' };
const Y0A = r3(APRON.ancho * Math.tan(APRON.inclinacion * D2R)); // la altura del borde interior de la pista
const PERALTE = {
  curvas: 15, ladosAngostos: 15, rectaLarga: 3,
  cambio: { largo: 60, desde: r3(RS), hasta: r3(RS - 60), nota: 'metros desde el centro de cada recta larga: de ±120,9 (15°) a ±60,9 (3°), parejo' },
  nota: '15° fijos en las cuatro curvas y en los lados angostos; en las dos rectas largas baja a 3° en 60 m y queda plano en 3° en el medio (entre las líneas amarillas de los pits, ±60 m)',
};
const peralteEn = (dm) => { // grados, a dm metros de la meta
  const m = ((dm % VUELTA) + VUELTA) % VUELTA; const half = VUELTA / 2;
  let s = null; if (m <= RS) s = m; else if (m >= VUELTA - RS) s = m - VUELTA; else if (Math.abs(m - half) <= RS) s = m - half;
  if (s === null) return PERALTE.curvas;
  const a = Math.abs(s); if (a <= PERALTE.cambio.hasta) return PERALTE.rectaLarga;
  return PERALTE.rectaLarga + ((PERALTE.curvas - PERALTE.rectaLarga) * (a - PERALTE.cambio.hasta)) / PERALTE.cambio.largo;
};
const altoBordeExt = (dm) => r3(Y0A + PISTA.ancho * Math.tan(peralteEn(dm) * D2R));
const ALTO_CURVA = altoBordeExt(RS + 40); const ALTO_RECTA = altoBordeExt(0);
const ALTURAS = {
  nivel0: 'el pasto de adentro', bordeInterior: Y0A,
  bordeExterior: { curvasYLados: ALTO_CURVA, rectaPlana: ALTO_RECTA, nota: 'bordeInterior + ancho × tan(peralte): cambia con el peralte' },
};

// ---------- 4. Lo que rodea la pista (off: desde la línea central; + afuera, − adentro) ----------
const PIANO = {
  lado: 'adentro, en toda la vuelta', desde: r3(-HW), hasta: r3(-HW - 1.0), ancho: 1.0, alto: 0, plano: true, bloque: 3,
  colores: { junto_al_pasto: ['#e3141c', '#f6f4ee'], junto_a_la_pista: ['#f5a3a7', '#ffffff'] },
  degrade: 'en color: el rojo y el blanco se aclaran hacia la pista (sin rampa, a ras del asfalto)',
};
const BARRERA = {
  lado: 'en el borde interior del apron, en toda la vuelta; en la recta de la meta es el muro de pits', distanciaDelBorde: 7.0,
  desde: r3(-HW - 7.0), hasta: r3(-HW - 7.0 - EH('barreraGrueso')), alto: EH('barreraAlto'), grueso: EH('barreraGrueso'), apoyo: 0,
  notaEscala: 'alto y grueso a la escala humana; sigue a 7 m del borde (el apron no cambia): con 1,5 de grueso cabe igual, y la calle de pits se corre 0,9 m hacia el pasto', color: '#9a9a92', material: 'hormigón',
  tramos: [
  ],
  amortiguadores: [],
  notaTramos: 'a lo largo, metros desde la meta (de −media vuelta a +media vuelta); la calle de pits pasa solo por las aberturas',
};
const LINEA_BLANCA = { desde: r3(HW + 0.05), hasta: r3(HW + 0.35), ancho: 0.3 };
const MURO = { desde: r3(HW + 0.35), alto: EH('muroAlto'), grueso: EH('muroGrueso'), apoyo: { curvasYLados: ALTO_CURVA, rectaPlana: ALTO_RECTA, nota: 'sobre el borde exterior de la pista que tiene al frente' }, nota: 'muro SAFER justo afuera de la pista' };
const REJA = { distancia: r3(HW + 0.35 + EH('rejaDistancia')), desdeAlto: EH('muroAlto'), hastaAlto: EH('rejaAlto'), postesCada: EH('rejaPostes'), apoyo: MURO.apoyo, nota: 'de seguridad, sobre el muro exterior (los altos, sobre el apoyo del muro)' };
const COLOR_LOCAL = { kennedy: '#7350c8', frida: '#e0338f', tobalaba: '#e5413a' }; // = VCOLOR de public/carrera-ui.js
const LETREROS = {
  distancia: r3(HW + 0.35 + EH('letreroDistancia')), ancho: EH('letreroAncho'), alto: EH('letreroAlto'), centroAlto: EH('letreroCentro'), cada: EH('letreroCada'), apoyo: MURO.apoyo, deCaraA: 'la pista (nunca en espejo)',
  donde: 'pintados en la cara del muro que da a la pista, en todo el borde exterior (como en un óvalo real): no suben sobre el muro ni tapan la pista; la reja sigue sobre el muro (experto en carreras, 22 dic)',
  textos: ['KRB', '{local}', 'Espacio gastronómico'],
  colores: [{ fondo: '#ffffff', letra: '#0c0b12' }, { fondo: '{colorLocal}', letra: '#ffffff' }, { fondo: '#f4bf5a', letra: '#1a1424' }],
  colorLocal: COLOR_LOCAL, colorSinLocal: '#7350c8', fuenteColores: 'VCOLOR de public/carrera-ui.js',
  locales: { frida: 'Frida Kahlo', kennedy: 'Mercado Kennedy', tobalaba: 'Tobalaba' }, sinLocal: 'KRB Stage',
  nota: '{local} es el local de la sala abierta (st.venue), en su color',
};
const TRIBUNAS = {
  desde: r3(HW + 0.35 + EH('pasilloTribuna')), profundidadFila: EH('filaProfundidad'), subidaFila: EH('filaSubida'), base: EH('tribunaBase'), butacaCada: EH('butaca'), tramo: 0.055, cada: 0.062, primera: 0.004,
  filas: { rectaMeta: 18, rectaOpuesta: 14, resto: 11 }, publico: 'sentado',
  colores: ['#2e52b8', '#bf2933', '#7350c8', '#33383f'],
  notaApoyo: 'cada tramo se apoya a la altura del borde exterior más alto que tiene al frente (apoyo); base y filas, sobre ese apoyo',
};
const filasDe = (fm) => (fm < 0.13 || fm > 0.87 ? TRIBUNAS.filas.rectaMeta : fm > 0.37 && fm < 0.63 ? TRIBUNAS.filas.rectaOpuesta : TRIBUNAS.filas.resto);
const tramos = []; for (let f0 = TRIBUNAS.primera; f0 < 0.99; f0 += TRIBUNAS.cada) {
  const f1 = Math.min(f0 + TRIBUNAS.tramo, 0.999); const fm = (f0 + f1) / 2; let ap = 0;
  for (let f = f0; f <= f1 + 1e-9; f += 0.002) ap = Math.max(ap, altoBordeExt(f * VUELTA));
  tramos.push({ f0: r3(f0), f1: r3(f1), filas: filasDe(fm), apoyo: ap });
}
TRIBUNAS.tramos = tramos;

// ---------- 5. Meta, parrilla, pits y boxes ----------
const META = { f: 0, x: 0, y: r3(CL.semiY), cuadros: 0.65 };
const EQUIPOS = [['Rojo', '#e5413a'], ['Celeste', '#3fb8ea'], ['Verde', '#2fb35a'], ['Amarillo', '#f2c12e'], ['Morado', '#9b5de5']];
const GRID_F = 1.43; const GRID_D = r3(GRID_F * AUTO.largo);
const PARRILLA = {
  regla: 'como la F1, en 2 filas: la pole en el carril 2 y los demás alternando con el carril 3; la nariz de la pole a narizPole m de la meta y cada puesto entrePuestos m detrás del anterior',
  factorLargoAuto: GRID_F, narizPole: GRID_D, entrePuestos: GRID_D, notaDistancias: 'narizPole = entrePuestos = factorLargoAuto × auto.largo (se recalculan si cambia el auto)',
  carriles: [2, 3], notaLado: 'al centro de los carriles 2 (adentro: puestos 1, 3 y 5) y 3 (afuera: puestos 2 y 4)',
  marca: 'corchete en L detrás de cada auto, pintado en blanco',
  tele: `en la tele el auto es un símbolo (antes ×9,7 del auto de 2,13 m; con este auto, ×${coma(r2((9.7 * 2.13) / AUTO_LARGO), 2)}): ahí no se usa la parrilla en metros, solo el orden y el lado`,
  puestos: [0, 1, 2, 3, 4].map((i) => {
    const x = -(GRID_D + AUTO.largo / 2) - GRID_D * i; const lat = i % 2 ? CENTROS[2] : CENTROS[1];
    return { puesto: i + 1, fila: i % 2 ? 'afuera' : 'adentro', carril: i % 2 ? 3 : 2, atrasDeLaMeta: r3(-x), f: r3(1 + x / VUELTA), lateral: lat, x: r3(x), y: r3(CL.semiY + lat) };
  }),
};
// Pits (experto en sim racing, 22 dic: FIA Anexo O, Reglamento Deportivo F1/F3 2026, NASCAR, IndyCar), a escala real.
const franja = (desde, hasta, extra) => Object.assign({ desdeBorde: r3(desde), hastaBorde: r3(hasta), off: [r3(-HW - desde), r3(-HW - hasta)] }, extra || {});
// en proporción al auto (Cote por Code 0, 22 dic): boxes ≥ 1,3 largos; vía rápida y zona de trabajo ≥ 1,3 anchos; garajes ≥ 1,2 largos
const arriba = (x) => Math.ceil(x * 10 - 1e-9) / 10;
const PROP = { boxLargos: 1.3, viaAnchos: 1.3, trabajoAnchos: 1.3, garajeLargos: 1.2 };
const VIA = arriba(PROP.viaAnchos * AUTO.ancho); const TRAB = arriba(PROP.trabajoAnchos * AUTO.ancho); const GAR = arriba(PROP.garajeLargos * AUTO.largo); const BOX = arriba(PROP.boxLargos * AUTO.largo);
const PB1 = r3(7 + BARRERA.grueso); const PB2 = r3(PB1 + VIA); const PB3 = r3(PB2 + TRAB); const PB4 = r3(PB3 + GAR); // desde la línea blanca interior
const VR = r3(-HW - PB1 - VIA / 2); const WP = VIA / 2; // el centro de la vía rápida (off) y la media calle
const FILA = r3(5 * BOX); const LA = Math.max(60, Math.ceil((FILA / 2 + 10) / 5) * 5); // la fila de boxes y las líneas amarillas
// las rampas (experto en carreras, 22 dic): curva suave de 95 m (giro máximo 15°); la calle sale con el ancho del carril 1
// y se abre a la vía rápida en el apron. Perfil: el giro crece parejo en los primeros y últimos SUAVE m y es recto al medio.
const MPF = 110; const RAMPA = 95; const SUAVE = 20; const SEP = MPF + RAMPA; // muro de pits ±110; rampas de ±110 a ±205
const C1 = CENTROS[0]; const PBD = BARRERA.desde; const PBH = BARRERA.hasta; const DESP = C1 - VR; // cuánto se corre la calle
const PEND = DESP / (RAMPA - SUAVE); // la pendiente del tramo recto (giro máximo)
const corrida = (u) => (u <= 0 ? 0 : u >= RAMPA ? DESP : u < SUAVE ? (PEND * u * u) / (2 * SUAVE) : u <= RAMPA - SUAVE ? PEND * (u - SUAVE / 2) : DESP - (PEND * (RAMPA - u) * (RAMPA - u)) / (2 * SUAVE));
const anchoRampa = (u) => CW + (VIA - CW) * (corrida(u) / DESP); // de 8,675 (el carril 1) a 10,2 (la vía rápida)
const rampaEn = (m) => { const a = Math.abs(m); return a <= MPF ? null : SEP - a; }; // u: metros desde que se separa (0) hasta la vía rápida (RAMPA)
// las aberturas (experto en carreras): de ±166 a ±110; la prueba revisa que la calle no pise la barrera fuera de ellas.
// Con la barrera a la escala humana (1,5 de grueso) la calle la toca desde 166,75: la abertura se alarga al metro entero que la contiene (167).
let pisaDesde = 0; for (let u = 0; u <= RAMPA; u += 0.05) { const o = C1 - corrida(u); const w = anchoRampa(u) / 2; if (o - w < BARRERA.desde - 1e-6 && o + w > BARRERA.hasta + 1e-6) { pisaDesde = SEP - u; break; } }
const AB_EXPERTO = 166; const AB = Math.max(AB_EXPERTO, Math.ceil(pisaDesde));
let dPista = 0; for (let u = 0; u <= RAMPA; u += 0.05) { if (C1 - corrida(u) + anchoRampa(u) / 2 > -HW + 1e-9) dPista = u; } dPista = r2(dPista); // hasta dónde pisa la pista
const PITS = {
  recta: 'la recta larga de la meta; nunca en los lados angostos ni en las curvas (Cote y el experto, 22 dic)',
  lugar: 'en el pasto del centro, en fila y paralelos a la recta de la meta',
  fuente: 'experto en sim racing (FIA Anexo O, Reglamento Deportivo F1 y F3 2026), por Code 0, 22 dic; en proporción al auto (Cote por Code 0, 22 dic)',
  proporcion: Object.assign({ nota: 'mínimos en largos o anchos del auto; cada medida, redondeada hacia arriba al decímetro' }, PROP),
  rectaLarga: r3(rectaLarga),
  apron: franja(0, 7, { ancho: 7 }),
  muroPits: franja(7, PB1, { alto: BARRERA.alto, grueso: BARRERA.grueso, apoyo: 0, reja: true, aLoLargo: { desde: -MPF, hasta: MPF }, nota: 'es la barrera interior en la recta de la meta (barreraInterior.tramos), con un amortiguador en cada punta' }),
  viaRapida: franja(PB1, PB2, { ancho: VIA, centroOff: VR }),
  lineaBlanca: { off: r3(-HW - PB2), ancho: 0.15, aLoLargo: { desde: -LA, hasta: LA }, nota: 'entre la vía rápida y la zona de trabajo' },
  zonaTrabajo: franja(PB2, PB3, { ancho: TRAB, recuadros: 5, aLoLargo: { desde: -LA, hasta: LA }, nota: 'asfalto entre las líneas amarillas; frente a cada box, su caja de parada pintada del color del equipo; fuera de las cajas, el asfalto de la zona de trabajo no lleva marcas propias' }),
  garajes: franja(PB3, PB4, { fondo: GAR, alto: Math.max(EH('garajeAlto'), arriba(AUTO.alto + 1.5)), portonAlto: Math.max(EH('portonAlto'), arriba(AUTO.alto + 0.4)), notaAlto: 'alto = el techo del garaje; portonAlto = el alto libre del portón: a la escala humana, y siempre más que el auto con el conejo y sus orejas (auto.alto)', aLoLargo: { desde: -FILA / 2, hasta: FILA / 2 }, edificio: 'un edificio con techo y un portón por box, de cara a la calle de pits' }),
  anchoPitLane: r3(VIA + TRAB), notaAncho: 'vía rápida + zona de trabajo (la FIA pide 12 m como mínimo)',
  fondoTotal: PB4, pastoDisponible: r3(CL.semiY - HW), notaFondo: 'los pits llegan a fondoTotal m de la línea blanca interior; el pasto llega a pastoDisponible m (hasta el centro del óvalo): caben',
  limiteVelocidad: 60, unidadVelocidad: 'km/h', lineasAmarillas: [-LA, LA], notaLimite: 'como en la F3: líneas amarillas a lo ancho de la calle de pits, a 10 m o más de la fila de boxes',
  rampa: { largo: RAMPA, suave: SUAVE, giroMaximo: r2(Math.atan(PEND) / D2R), anchoAlSepararse: CW, anchoEnLaVia: VIA, nota: 'curva suave (experto en carreras, 22 dic): el giro crece parejo en los primeros y últimos «suave» m; al separarse la calle mide lo mismo que el carril 1 y se abre a la vía rápida en el apron' },
  entrada: { separa: -SEP, cruzaLaBarrera: [-AB, -MPF], decidio: 'autor (Code 1), por cálculo', aberturaExperto: AB_EXPERTO, notaAbertura: AB > AB_EXPERTO ? `el experto dio ±${AB_EXPERTO}; con la barrera a la escala humana la calle la toca desde ±${coma(r2(pisaDesde), 2)}, por eso la abertura va de ±${AB} a ±${MPF}` : 'la del experto', sobreLaPista: [-SEP, r2(-SEP + dPista)], nota: 'sale del carril 1 en la curva 4 con curva suave, cruza el apron y la línea de la barrera por la abertura, y sigue detrás del muro de pits' },
  salida: { cruzaLaBarrera: [MPF, AB], decidio: 'autor (Code 1), por cálculo', dentroDelCarril1: SEP, sobreLaPista: [r2(SEP - dPista), SEP], nota: 'cruza por la abertura y el apron y termina de entrar al carril 1 en la curva 1, con curva suave' },
  lineaContinua: { desde: MPF, hasta: SEP, sigue: 'el borde de afuera de la calle de pits (callePits(m) + anchoCallePits(m) / 2)', ancho: 0.3, nota: 'entre la salida de pits y la pista, en diagonal sobre el carril 1: la respeta solo el auto que sale de pits (no la cruza hasta terminar de entrar al carril 1); los autos de la pista pueden pasar sobre ella' },
  filaBoxes: { cantidad: 5, ancho: BOX, desde: -FILA / 2, hasta: FILA / 2, nota: 'pegados; la meta queda al medio del box 3' },
  anchoCalle: VIA, notaAnchoCalle: 'en la vía rápida; en las rampas, el tercer número de trazadoNodos (anchoCallePits(m))',
  // el centro de la calle de pits (el camino del auto): [metros desde la meta, off]; entre dos nodos va en línea recta
  trazadoNodos: (() => { const n = []; for (let u = 0; u <= RAMPA + 1e-9; u += 1) n.push([-SEP + u, r3(C1 - corrida(u)), r3(anchoRampa(u))]); for (let u = RAMPA; u >= -1e-9; u -= 1) n.push([SEP - u, r3(C1 - corrida(u)), r3(anchoRampa(u))]); return n; })(),
  notaTrazado: 'trazadoNodos: el centro de la calle de pits [metros desde la meta, off, ancho], cada 1 m en las rampas, en línea recta entre nodos (empieza y termina al centro del carril 1, con el ancho del carril); trazado: el mismo cada 5 m con x, y',
};
BARRERA.tramos = [
  { tipo: 'barrera', desde: r3(-VUELTA / 2), hasta: -AB },
  { tipo: 'abertura', nombre: 'entrada a pits', desde: -AB, hasta: -MPF },
  { tipo: 'muroPits', desde: -MPF, hasta: MPF },
  { tipo: 'abertura', nombre: 'salida de pits', desde: MPF, hasta: AB },
  { tipo: 'barrera', desde: AB, hasta: r3(VUELTA / 2) },
];
const AML = EH('amortiguadorLargo'); const AMA = EH('amortiguadorAncho');
// el amortiguador es más ancho que la barrera: va pegado a una cara y sobresale solo hacia el otro lado (experto en carreras, 22 dic):
// en el muro de pits (±110) hacia el apron, nunca hacia la vía rápida; donde empieza la barrera (±AB), hacia el pasto, nunca hacia la calle
const amort = (en, desde, hasta, hacia, nota) => ({ en, desde, hasta, ancho: AMA, sobresaleHacia: hacia,
  off: hacia === 'el apron' ? [BARRERA.hasta, r3(BARRERA.hasta + AMA)] : [r3(BARRERA.desde - AMA), BARRERA.desde], nota });
BARRERA.amortiguadores = [
  amort(-AB, -AB - AML, -AB, 'el pasto', 'donde termina la barrera, al empezar la abertura de entrada'),
  amort(-MPF, -MPF, -MPF + AML, 'el apron', 'en la punta del muro de pits, de cara a quien entra'),
  amort(MPF, MPF - AML, MPF, 'el apron', 'en la punta del muro de pits, de cara a quien sale'),
  amort(AB, AB, AB + AML, 'el pasto', 'donde empieza la barrera, al terminar la abertura de salida'),
];
BARRERA.notaAmortiguadores = 'off: de dónde a dónde va a lo ancho (desde la línea central; más negativo = más adentro, hacia el pasto); ancho a la escala humana; pegado a la barrera y sobresale solo hacia sobresaleHacia, nunca hacia la calle de pits';
const offPit = (d) => {
  const n = PITS.trazadoNodos; if (d < n[0][0] - 1e-9 || d > n[n.length - 1][0] + 1e-9) return null;
  for (let i = 1; i < n.length; i++) if (d <= n[i][0] + 1e-9) { const t0 = (d - n[i - 1][0]) / (n[i][0] - n[i - 1][0]); return n[i - 1][1] + (n[i][1] - n[i - 1][1]) * Math.max(0, Math.min(1, t0)); }
  return n[n.length - 1][1];
};
const anchoPit = (d) => { const n = PITS.trazadoNodos; if (d < n[0][0] - 1e-9 || d > n[n.length - 1][0] + 1e-9) return null; for (let i = 1; i < n.length; i++) if (d <= n[i][0] + 1e-9) { const t0 = (d - n[i - 1][0]) / (n[i][0] - n[i - 1][0]); return n[i - 1][2] + (n[i][2] - n[i - 1][2]) * Math.max(0, Math.min(1, t0)); } return n[n.length - 1][2]; };
PITS.trazado = [];
for (let d = PITS.entrada.separa; d <= PITS.salida.dentroDelCarril1 + 1e-9; d += 5) { const p = punto(fd(d), offPit(d)); PITS.trazado.push([r3(d), r3(offPit(d)), r3(p.x), r3(p.y)]); }
const G = PITS.garajes; const ZT = PITS.zonaTrabajo;
const BOXES = EQUIPOS.map(([n, c], i) => {
  const d0 = r3(PITS.filaBoxes.desde + PITS.filaBoxes.ancho * i); const d1 = r3(d0 + PITS.filaBoxes.ancho);
  return {
    box: i + 1, equipo: n, color: c, aLoLargo: { desde: d0, hasta: d1 }, x: r3(d0 + PITS.filaBoxes.ancho / 2) || 0, y: r3(CL.semiY + (G.off[0] + G.off[1]) / 2),
    ancho: PITS.filaBoxes.ancho, fondo: G.fondo, off: G.off,
    cajaParada: { off: ZT.off, ancho: PITS.filaBoxes.ancho, largo: ZT.ancho, color: c }, porton: { off: G.off[0], ancho: r3(PITS.filaBoxes.ancho - 1), alto: G.portonAlto, color: c }, techo: G.alto,
    mira: 'a la recta de la meta (el portón da a la calle de pits)',
  };
});

// ---------- 6. Las cámaras (alto sobre su apoyo), para el auto de 11 m con el conejo ----------
// Cada cámara se calcula para ver los autos enteros (con orejas) y la pista: se proyectan las cajas de un auto en el carril 1 y
// otro en el carril 4 (y los bordes de la pista) y el lente es el ángulo que hace falta, más 2° de margen. 3D: x, y del plano y
// z = alto sobre el nivel 0 (el pasto de adentro).
const ESQ1 = { x: CL.semiX - CL.radio, y: CL.semiY - CL.radio }; const AN1 = 30 * D2R;
const fovH = (v) => r2((2 * Math.atan(Math.tan((v * D2R) / 2) * (16 / 9))) / D2R);
const conApoyo = (c, ap) => Object.assign(c, { apoyo: ap, altoAbsoluto: r3(ap + c.alto) });
const zPista = (o, deg) => Y0A + (o + HW) * Math.tan(deg * D2R); // la superficie de la pista a «off» o
const enRecta = (lado, x, o, z) => [x, lado === 'meta' ? CL.semiY + o : -(CL.semiY + o), z]; // un punto de la recta de la meta o de la opuesta
const cajaAuto = (lado, x, o, deg) => { const z0 = zPista(o, deg); const pts = []; [-1, 1].forEach((a) => [-1, 1].forEach((b) => [0, AUTO.alto].forEach((h) => pts.push(enRecta(lado, x + (a * AUTO.largo) / 2, o + (b * AUTO.ancho) / 2, z0 + h))))); return pts; };
const objetivos = (lado, x, deg) => cajaAuto(lado, x, CENTROS[0], deg).concat(cajaAuto(lado, x, CENTROS[3], deg),
  [-1, 1].reduce((acc, a) => acc.concat([enRecta(lado, x + (a * AUTO.largo) / 2, -HW, zPista(-HW, deg)), enRecta(lado, x + (a * AUTO.largo) / 2, HW, zPista(HW, deg))]), []));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const nrm = (a) => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };
const centro = (pts) => [0, 1, 2].map((k) => pts.reduce((sm, q) => sm + q[k], 0) / pts.length);
// el lente vertical (grados) que hace falta para ver todos los puntos desde «cam» mirando a «aim» (16:9)
const lenteNecesario = (cam, aim, pts) => { const f = nrm(sub(aim, cam)); const r = nrm(cross(f, [0, 0, 1])); const u = cross(r, f); let mh = 0; let mv = 0;
  pts.forEach((q) => { const d = sub(q, cam); const z = dot(d, f); mh = Math.max(mh, Math.abs(Math.atan2(dot(d, r), z))); mv = Math.max(mv, Math.abs(Math.atan2(dot(d, u), z))); });
  return Math.max(2 * mv, 2 * Math.atan(Math.tan(mh) * (9 / 16))) / D2R; };
const LENTE_MARGEN = 2;
// las tribunas en corte: de «desde» a «desde + filas × profundidad», el alto de arriba de cada fila (más una persona sentada)
const tribunaCorte = (filas, apoyo) => ({ desde: TRIBUNAS.desde, hasta: r3(TRIBUNAS.desde + filas * TRIBUNAS.profundidadFila), arriba: r3(apoyo + TRIBUNAS.base + filas * TRIBUNAS.subidaFila + GENTE.sentada) });
// ¿se ve el punto q desde la cámara? La línea de vista no puede pasar por el muro exterior (con los letreros pintados en su cara:
// no suben) ni por las filas de la tribuna con su público sentado. La reja es de malla: se ve a través.
const tapa = (o, z, trib, apoyo) => {
  if (o >= MURO.desde && o <= MURO.desde + MURO.grueso && z <= apoyo + MURO.alto) return true;
  if (o >= trib.desde && o <= trib.hasta) { const fila = Math.min(trib.hasta, o) - trib.desde; if (z <= apoyo + TRIBUNAS.base + (Math.floor(fila / TRIBUNAS.profundidadFila) + 1) * TRIBUNAS.subidaFila + GENTE.sentada) return true; }
  return false; };
const seVe = (cam, offCam, q, oq, trib, apoyo) => { for (let k = 1; k < 400; k++) { const t0 = k / 400; if (tapa(offCam + (oq - offCam) * t0, cam[2] + (q[2] - cam[2]) * t0, trib, apoyo)) return false; } return true; };
const despeja = (cam, offCam, pts, offDe, trib, apoyo) => pts.every((q) => seVe(cam, offCam, q, offDe(q), trib, apoyo));
// lo que tiene que verse (experto en carreras, 22 dic): Meta, la nariz de los autos de los 4 carriles sobre la línea de meta; Costado,
// los autos de los 4 carriles enteros. Por la línea del medio de cada auto, del asfalto a la punta de las orejas (el lado de afuera
// del carril 4, a 0,8 m del muro, lo tapa el muro como en un óvalo real)
const VE_ALTOS = [0, 0.25, 0.5, 0.75, 1];
const visibles = (lado, xs, deg) => { const pts = []; CENTROS.forEach((c) => xs.forEach((x) => VE_ALTOS.forEach((h) => pts.push(enRecta(lado, x, c, zPista(c, deg) + h * AUTO.alto))))); return pts; };
// una cámara fija detrás de la tribuna de una recta: el alto más bajo que queda 2 m o más sobre los autos y ve lo pedido por encima del muro y del público
const detrasDeTribuna = (lado, filas, xs) => { const trib = tribunaCorte(filas, ALTO_RECTA); const off = r3(trib.hasta + 2); const pts = objetivos(lado, 0, PERALTE.rectaLarga);
  const ves = visibles(lado, xs, PERALTE.rectaLarga);
  const offDe = (q) => (lado === 'meta' ? q[1] - CL.semiY : -q[1] - CL.semiY); const techoAutos = zPista(HW, PERALTE.rectaLarga) + AUTO.alto;
  let alto = Math.ceil(techoAutos + 2 - ALTO_RECTA); while (!despeja(enRecta(lado, 0, off, ALTO_RECTA + alto), off, ves, offDe, trib, ALTO_RECTA)) alto += 1;
  const cam = enRecta(lado, 0, off, ALTO_RECTA + alto); const aim = centro(pts); return { off, alto, cam, aim, trib, lente: Math.ceil(lenteNecesario(cam, aim, pts.concat(ves)) + LENTE_MARGEN) }; };
const COSTADO = detrasDeTribuna('opuesta', TRIBUNAS.filas.rectaOpuesta, [-AUTO.largo / 2, -AUTO.largo / 4, 0, AUTO.largo / 4, AUTO.largo / 2]); const METAC = detrasDeTribuna('meta', TRIBUNAS.filas.rectaMeta, [0]);
// frente: en un poste entre el muro y la tribuna de la curva 1, sobre el borde exterior de la curva; mira a la meta
const FR = (() => { const offPoste = r3((MURO.desde + MURO.grueso + TRIBUNAS.desde) / 2); const RC = CL.radio + offPoste; const x = ESQ1.x + RC * Math.cos(AN1); const y = ESQ1.y + RC * Math.sin(AN1);
  const techo = zPista(HW, PERALTE.curvas) + AUTO.alto; const alto = Math.ceil(techo + 2 - ALTO_CURVA); const cam = [x, y, ALTO_CURVA + alto];
  // gira siguiendo a los autos por la recta de la meta: el lente alcanza desde la meta hasta 100 m (antes de la curva 1)
  const tramoVe = [5, 60, 100]; const lentes = tramoVe.map((xv) => { const pts = objetivos('meta', xv, PERALTE.rectaLarga); return lenteNecesario(cam, centro(pts), pts); });
  const aim = centro(objetivos('meta', 5, PERALTE.rectaLarga)); return { off: offPoste, x, y, alto, cam, aim, tramoVe, lente: Math.ceil(Math.max(...lentes) + LENTE_MARGEN) }; })();
// dron: sobre el centro del óvalo; mirando hacia abajo, el lente de 46° muestra el borde exterior entero (+5 %)
const DRON_LENTE = 46; const DRON_ALTO = Math.ceil((1.05 * Math.max((CL.semiX + HW) / Math.tan((fovH(DRON_LENTE) / 2) * D2R), (CL.semiY + HW) / Math.tan((DRON_LENTE / 2) * D2R))) / 5) * 5;
// por detrás: va con el auto, más alta que el auto; inclinada hacia el centro del auto; el lente ve el auto entero y la pista
const ATR = (() => { const atras = r2((6.2 * AUTO_LARGO) / 2.13); const alto = r2((1.9 * AUTO_LARGO) / 2.13); const cam = [-atras, 0, alto];
  const pts = []; [-1, 1].forEach((a) => [-1, 1].forEach((b) => [0, AUTO.alto].forEach((h) => pts.push([(a * AUTO.largo) / 2, (b * AUTO.ancho) / 2, h]))));
  [-1, 1].forEach((b) => pts.push([0, b * HW, 0])); // la pista a lo ancho, a la altura del auto (el auto al centro)
  const aim = centro(pts); const incl = -r2(Math.atan2(alto - aim[2], atras + aim[0]) / D2R); return { atras, alto, incl, lente: Math.max(50, Math.ceil(lenteNecesario(cam, aim, pts) + LENTE_MARGEN)) }; })();
const miraDe = (aim, deg) => ({ x: r3(aim[0]), y: r3(aim[1]), alto: r3(aim[2] - zPista(0, deg)) });
const CAMARAS = [
  conApoyo({ id: 'dron', nombre: 'Dron', tipo: 'fija', x: 0, y: 0, alto: DRON_ALTO, mira: { x: 0, y: 0, alto: 0 }, fov: DRON_LENTE, nota: 'sobre el centro del pasto, fijo mirando hacia abajo (no gira): muestra el óvalo entero con los 5 autos (experto en carreras y abogado, 22 dic)', encuadre: 'el borde exterior de la pista entero, con 5 % de margen' }, 0),
  conApoyo({ id: 'frente', nombre: 'Frente', tipo: 'fija que gira', decidio: 'autor (Code 1), por cálculo', x: r3(FR.x), y: r3(FR.y), off: FR.off, alto: FR.alto, mira: miraDe(FR.aim, PERALTE.rectaLarga), fov: FR.lente, sigue: 'a los autos que vienen por la recta de la meta, de frente', nota: 'en un poste entre el muro y la tribuna, en la curva 1 (apoyo: el borde exterior de la curva)', encuadre: 'un auto en el carril 1 y otro en el carril 4 enteros, con orejas, y la pista a lo ancho, de la meta a 100 m (gira siguiéndolos)', veDesde: FR.tramoVe[0], veHasta: FR.tramoVe[FR.tramoVe.length - 1] }, ALTO_CURVA),
  conApoyo({ id: 'costado', nombre: 'Costado', tipo: 'fija que gira', decidio: 'autor (Code 1), por cálculo', x: 0, y: r3(COSTADO.cam[1]), off: COSTADO.off, alto: COSTADO.alto, mira: miraDe(COSTADO.aim, PERALTE.rectaLarga), fov: COSTADO.lente, sigue: 'al auto que pasa, de lado', nota: 'detrás de la tribuna de la recta opuesta, al medio; mira por encima del público', encuadre: 'un auto en el carril 1 y otro en el carril 4 enteros, con orejas, y la pista a lo ancho', ve: 'los autos de los 4 carriles enteros por encima del muro y del público (por su línea del medio, del asfalto a las orejas)' }, ALTO_RECTA),
  { id: 'atras', nombre: 'Por detrás', tipo: 'va con el auto', decidio: 'autor (Code 1), por cálculo', atras: ATR.atras, alto: ATR.alto, altoDesde: 'la pista bajo el auto', inclinacion: ATR.incl, fov: ATR.lente, nota: 'detrás del auto y más alta que él (sobre las orejas del conejo); escalada con el auto (antes 6,2 m atrás y 1,9 m de alto con el auto de 2,13 m)', encuadre: 'el auto entero, con orejas, y la pista a lo ancho' },
  { id: 'abordo', nombre: 'A bordo', tipo: 'va con el auto', atras: r3(OJOS_ABORDO.atras + ABORDO.detrasDeOjos), alto: ABORDO.alto, altoDesde: 'la pista bajo el auto', detrasDeOjos: ABORDO.detrasDeOjos, bajoOjos: r3(OJOS_ABORDO.alto - ABORDO.alto), decidio: ABORDO.decidio, inclinacion: -1, fovH: ABORDO.fovH, fov: r2((2 * Math.atan(Math.tan((ABORDO.fovH / 2) * D2R) * 9 / 16)) / D2R), horizonte: ABORDO.horizonte, nota: `bajo los ojos del conejo y ${coma(ABORDO.detrasDeOjos, 1)} m detrás de ellos, mirando adelante, como el Fórmula Ford 1600 de Cote en iRacing (valores iniciales; los ajusta el frente de los autos 3D)`, ojo: 'a 5,35 m y 1,0 m detrás de los ojos, la cámara queda dentro del cuerpo del conejo: solo funciona porque gp3d.js esconde el piloto del propio auto en la vista a bordo; si eso cambia, hay que mover la cámara' },
  conApoyo({ id: 'meta', nombre: 'Meta', tipo: 'fija', decidio: 'autor (Code 1), por cálculo', x: 0, y: r3(METAC.cam[1]), off: METAC.off, alto: METAC.alto, mira: miraDe(METAC.aim, PERALTE.rectaLarga), fov: METAC.lente, sigue: 'la línea de meta (foto final)', nota: 'detrás de la tribuna principal, sobre la meta; mira por encima del público', encuadre: 'un auto en el carril 1 y otro en el carril 4 enteros sobre la meta, con orejas, y la pista a lo ancho', ve: 'la nariz de los autos de los 4 carriles sobre la línea de meta, del asfalto a las orejas, por encima del muro y del público' }, ALTO_RECTA),
].map((c) => Object.assign(c, { fovH: c.fovH || fovH(c.fov) }));
const CAMARAS_REGLA = { nota: 'cada cámara fija va 2 m o más sobre el techo de los autos (borde exterior de la pista + auto.alto) y fuera del muro y de las tribunas; el lente es el que hace falta para ver el encuadre más 2°', margenLente: LENTE_MARGEN,
  despeja: 'Meta y Costado: el alto más bajo con el que la línea de vista a cada punto de «ve» pasa por encima del muro exterior (los letreros van pintados en su cara) y de la tribuna con su público; la reja es de malla', veAltos: VE_ALTOS, tribunas: { rectaOpuesta: COSTADO.trib, rectaMeta: METAC.trib } };

// ---------- 7. La línea central como puntos, y los datos ----------
const NPTS = 360;
const puntos = []; for (let i = 0; i < NPTS; i++) { const p = punto(i / NPTS); puntos.push([r3(p.x), r3(p.y)]); }
puntos.push(puntos[0].slice());
const gGC = (() => { const W = 1920; const H = 1080; const mx = W * 0.012; const my = H * 0.022; const T = H * 0.138; const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2); const k = (g.T * K) / T; const sx = (W / 2 - mx - T / 2) * k; const sy = (H / 2 - my - T / 2) * k; const r = (R - T / 2) * k; return { semiX: r3(sx), semiY: r3(sy), radio: r3(r), vuelta: r2(4 * (sx - r) + 4 * (sy - r) + 2 * Math.PI * r) }; })();

const DATOS = {
  nombre: 'Grand Prix KRB: plano maestro', version: '2026-12-22 v5', unidades: 'metros y grados',
  fuente: 'scripts/gp-plano/generar.js (no editar a mano: cambiar el script y volver a generar)',
  ejes: 'x a la derecha (la recta de la meta), y hacia abajo del plano (hacia la tribuna principal; es la z de three.js), alto hacia arriba; el origen es el centro del óvalo',
  sentido: 'los autos doblan a la izquierda (contra el reloj visto desde arriba); la fracción 0 de la vuelta es la meta, abajo al medio, y crece hacia la derecha',
  convenciones: CONVENCIONES,
  ovalo: {
    fuente: "public/carrera-ui.js: pointAt(laneRect(geoFor(1600, 900, 'full'), 2), f), el óvalo del tablero, a 0,2715 m por unidad (vuelta de 1.042 m, la del experto)",
    tele: {
      nota: 'la tele, el GC y la vista 3D son vistas de este plano: el tablero de 1600 x 900 es el plano a metrosPorPixel; su pista (T unidades) es la pista entera de 34,7 m',
      antes: { ancho: 13, vuelta: r2(lapPx * (13 / g.T)), nota: 'la versión 1 del plano (13 m de ancho, 390 m de vuelta); Cote: «Está demasiado flaca»' },
      hoy: {
        vuelta: { valor: 1042, donde: 'public/carrera-ui.js:2727 (GP_PISTA_M, el trackM de la vista 3D)', cambia: 'no: ya calza' },
        medioAncho: { valor: 8.5, donde: 'public/gp3d.js:25 (HW)', cambia: 'pasa a pista.medioAncho (17,35)' },
        ojos: { valor: 1.42, donde: 'public/gp3d.js:28 (EYE_A)', cambia: `pasa a escena.ojosAbordo (${coma(ABORDO.alto, 2)} m, la cámara a bordo)` },
        carriles: { valor: 5, donde: "public/carrera-ui.js (geoFor: lw = T / 5)", cambia: 'pasa a 4 (pista.carriles)' },
        callePits: { donde: 'public/gp3d.js:197-201', nota: 'hoy una pared de 1 m y una franja de asfalto de 11 m junto al apron, de la fracción 0,905 a la 0,095; pasa a pits y barreraInterior.tramos' },
      },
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
  pista: Object.assign({}, PISTA, { medioAncho: HW, vuelta: r3(VUELTA), lineasCarriles: LINEAS, centrosCarriles: CENTROS, nota: 'la pista entera del tablero (Cote: «tiene que tener el ancho completo»), en 4 carriles que marcan el ancho del auto (Cote, 22 dic); carril 1 por dentro a carril 4 por fuera; anchos horizontales' }),
  peralte: PERALTE, alturas: ALTURAS, pianos: PIANO, barreraInterior: BARRERA, apron: APRON, lineaBlanca: LINEA_BLANCA, muroExterior: MURO, reja: REJA, letreros: LETREROS, tribunas: TRIBUNAS,
  meta: META, parrilla: PARRILLA, pits: PITS, boxes: BOXES,
  auto: AUTO,
  consejo: {},
  decididos: {
    nota: 'lo que estuvo en el consejo y ya se decidió; el plano no tiene nada abierto (consejo vacío)',
    conejoSobreAuto: { medido: r3((conejoMod * SA) / AUTO_LARGO), pedido: 'casi lo mismo que el largo del auto (Cote)', decidio: 'Code 0, 22 dic: el conejo queda en la proporción del modelo aprobado (0,705 del largo), porque Cote aprobó ese modelo y esa matriz y pidió escalar "sin deformar el modelo aprobado"' },
    autoLargoYOjos: AUTO.decidio,
  },
  velocidad: { f3Largo: 4.97, factorMundo: r2(AUTO.largo / 4.97), regla: 'velocidad del mundo = velocidad mostrada × factorMundo (el auto mide factorMundo veces un F3 de 4,97 m; experto en carreras, 22 dic)' },
  escalaHumana: ESCALA_HUMANA, conejo: CONEJO, gente: GENTE, equipos: EQUIPOS.map(([n, c]) => ({ nombre: n, color: c })),
  camaras: CAMARAS, camarasRegla: CAMARAS_REGLA,
  // las claves que lee gp3d.js (ESCENA, rama gp-visual): una sola fuente para cada una; el auto, en la clave auto
  escena: {
    medioAncho: HW, vuelta: r3(VUELTA), carril: CW, genteSentada: GENTE.sentada, peralteCurva: PERALTE.curvas, peralteRectaLarga: PERALTE.rectaLarga, peralteNota: 'peralteCurva y peralteRectaLarga son los extremos; el peralte en cada punto (con el cambio de 60 m) es GP_PLANO.peralte(f), y gp3d.js debe usar ese',
    pianoAncho: PIANO.ancho, barreraOff: BARRERA.distanciaDelBorde, barreraAlto: BARRERA.alto, barreraGrueso: BARRERA.grueso,
    letreroAncho: LETREROS.ancho, letreroAlto: LETREROS.alto, letreroCada: LETREROS.cada, letreroAltura: LETREROS.centroAlto, pitsVia: VR, apronAncho: APRON.ancho,
    ojosAbordo: ABORDO.alto, ojosNota: 'la cámara a bordo sobre la pista: bajo los ojos del conejo y 1,0 m detrás (Code 0, 22 dic; como el FF1600 de Cote); lente de 90° horizontal, horizonte al 45 %', abordoDetrasDeOjos: ABORDO.detrasDeOjos, abordoLenteH: ABORDO.fovH, abordoHorizonte: ABORDO.horizonte, dronAltura: DRON_ALTO, dronLente: DRON_LENTE, dronArriba: 0.12, dronMira: 'abajo, fijo (no gira)',
  },
};

// ---------- 8. El plano en SVG ----------
let S = 3.55; const OX = 960; // px por metro y el centro del óvalo en el dibujo (S y OY se fijan con el alto del panel: que quepan las tribunas)
let OY = 712;
const X = (x) => +(OX + x * S).toFixed(1); const Y = (y) => +(OY + y * S).toFixed(1); const L = (m) => +(m * S).toFixed(2);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rr = (off) => { // el contorno a «off» de la línea central (también es un rectángulo redondeado)
  const a = CL.semiX + off; const b = CL.semiY + off; const r = CL.radio + off;
  return `M${X(-a + r)} ${Y(-b)}H${X(a - r)}A${L(r)} ${L(r)} 0 0 1 ${X(a)} ${Y(-b + r)}V${Y(b - r)}A${L(r)} ${L(r)} 0 0 1 ${X(a - r)} ${Y(b)}H${X(-a + r)}A${L(r)} ${L(r)} 0 0 1 ${X(-a)} ${Y(b - r)}V${Y(-b + r)}A${L(r)} ${L(r)} 0 0 1 ${X(-a + r)} ${Y(-b)}Z`;
};
const tramo = (f0, f1, off, paso) => { const pts = []; const st = paso || 0.0015; for (let f = f0; f < f1 + 1e-9; f += st) { const p = punto(Math.min(f, f1), off); pts.push(`${X(p.x)} ${Y(p.y)}`); } return pts; };
const tramoD = (d0, d1, off, paso) => { const pts = []; const st = paso || 1; for (let d = d0; d < d1 + 1e-9; d += st) { const dd = Math.min(d, d1); const p = punto(fd(dd), typeof off === 'function' ? off(dd) : off); pts.push(`${X(p.x)} ${Y(p.y)}`); } return pts; };
const C = { fondo: '#0c0b12', panel: '#15131f', borde: '#2b2740', oro: '#f4bf5a', texto: '#f3f0fa', suave: '#b4aec8', morado: '#7350c8', moradoClaro: '#a58bf0', asfalto: '#3a3c45', pasto1: '#2f7d35', pasto2: '#35893b', apron: '#3f9c45', cota: '#f4bf5a', hormigon: '#9a9a92', muroPits: '#d4d6da', gp: '#5cb862' };
const F = { titulo: "'Big Shoulders Display','Arial Narrow',Arial,sans-serif", texto: "Manrope,'Helvetica Neue',Arial,sans-serif", mono: "'JetBrains Mono','DejaVu Sans Mono',monospace" };
const MIN_LETRA = 16; // a 1843 px de ancho (un portátil) queda en unos 11,5 px
const hacerT = (out) => (x, y, s, o) => { o = o || {}; const fs0 = Math.max(MIN_LETRA, o.s || 18); out.push(`<text x="${x}" y="${y}" font-family="${o.f || F.texto}" font-size="${fs0}" font-weight="${o.w || 600}" fill="${o.c || C.texto}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}${o.halo ? ` stroke="${o.halo}" stroke-width="${o.hw || 5}" paint-order="stroke" stroke-linejoin="round"` : ''}>${esc(s)}</text>`); };
const out = []; const t = hacerT(out);
const FUENTES = '<style>@import url(\'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;900&amp;family=Manrope:wght@500;700;800&amp;family=JetBrains+Mono:wght@500&amp;display=swap\');</style>';
const W0 = 2560;
out.push('@@SVG@@'); // se completa al final, con el alto
out.push('<title>Grand Prix KRB: plano maestro (vista desde arriba, a escala, en metros)</title>');
out.push(FUENTES);
out.push('<defs>');
out.push('@@PASTO@@');
out.push('@@CUADROS@@');
out.push('<marker id="flecha" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + C.cota + '"/></marker>');
out.push('<marker id="punta" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + C.cota + '"/></marker>');
out.push('<marker id="flechaB" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker>');
out.push('<filter id="sombraAuto" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>');
// el asfalto (Cote, 22 dic: «la pista yo creo que tiene que ser como de asfalto»): grano fino gris con manchas grandes suaves;
// las líneas blancas con algo de desgaste (sin perder la claridad: el grano es tenue y el texto va encima)
out.push('<filter id="asfaltoF" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">'
  + '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="g"/>'
  + '<feColorMatrix in="g" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.34 0.33 0 0  0 0 0 0 0.2" result="g2"/>'
  + '<feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="3" result="m"/>'
  + '<feColorMatrix in="m" type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0 0.09  1.1 0 0 0 -0.48" result="m2"/>'
  + '<feMerge result="t"><feMergeNode in="SourceGraphic"/><feMergeNode in="m2"/><feMergeNode in="g2"/></feMerge>'
  + '<feComposite in="t" in2="SourceGraphic" operator="in"/></filter>');
out.push(`<filter id="desgaste" filterUnits="userSpaceOnUse" x="0" y="0" width="${W0}" height="5000"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="11" result="n"/>'
  + '<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.6 2.05" result="mk"/><feComposite in="SourceGraphic" in2="mk" operator="in"/></filter>`);
out.push('<filter id="goma" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter>');
out.push('@@DEFS@@');
out.push('</defs>');
out.push('@@FONDO@@');
const defsExtra = [];
// las vistas del auto: el PNG recortado (fondo transparente) va una sola vez como símbolo, y cada auto es un <use> a su tamaño en metros
const simbolos = new Set();
const simbolo = (f) => { const id = 'auto-' + f.replace(/^auto-|\.png$/g, ''); if (!simbolos.has(id)) { simbolos.add(id); const b = fs.readFileSync(path.join(RAIZ, RECORTES_DIR, f));
  const w = b.readUInt32BE(16); const h = b.readUInt32BE(20); defsExtra.push(`<symbol id="${id}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><image href="data:image/png;base64,${b.toString('base64')}" width="${w}" height="${h}"/></symbol>`); } return id; };
// vista: lado | frente | arriba. (x, y): el centro (arriba) o el medio de la base (lado y frente); esc: px por metro; ang: grados
const autoVista = (vista, f, x, y, esc, ang, extra) => { const v = AUTO.recortes.vistas[vista]; const w = v.ancho * esc; const h = v.alto * esc; const dy = vista === 'arriba' ? -h / 2 : -h;
  // desde arriba: una sombra de contacto suave bajo el auto (autor, Code 1: para que el auto se asiente en la pista), del tamaño del parachoques, apenas corrida
  const sombra = vista === 'arriba' ? `<rect class="sombra-auto" x="${(-w * 0.49).toFixed(2)}" y="${(-h * 0.47).toFixed(2)}" width="${(w * 0.98).toFixed(2)}" height="${(h * 0.94).toFixed(2)}" rx="${(h * 0.45).toFixed(2)}" transform="translate(${(+x).toFixed(1)} ${(+y).toFixed(1)})${ang ? ` rotate(${ang})` : ''} translate(${(w * 0.015).toFixed(2)} ${(h * 0.04).toFixed(2)})" fill="#000" fill-opacity=".55" filter="url(#sombraAuto)"/>` : '';
  return `${sombra}<use href="#${simbolo(f)}" x="${(-w / 2).toFixed(2)}" y="${dy.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" transform="translate(${(+x).toFixed(1)} ${(+y).toFixed(1)})${ang ? ` rotate(${ang})` : ''}"${extra || ''}/>`; };
// la gente: silueta limpia en vector (alto 100 = la persona), parada de frente o sentada de lado mirando a la pista
const PERSONA_PARADA = 'M-4-82L4-82L5.5-79L15-76.5Q19.5-75 20-70L21.5-47Q21.5-42.5 18.5-42.5L17.5-42.5Q15-42.5 15-46L13.5-65L12.5-65L12.5-46L13-2.5Q13 0 10.5 0L3.5 0Q1.5 0 1.5-2.5L1-40L-1-40L-1.5-2.5Q-1.5 0-3.5 0L-10.5 0Q-13 0-13-2.5L-12.5-46L-12.5-65L-13.5-65L-15-46Q-15-42.5-17.5-42.5L-18.5-42.5Q-21.5-42.5-21.5-47L-20-70Q-19.5-75-15-76.5L-5.5-79Z';
const PERSONA_SENTADA = 'M0-79Q12-79 12-67L12-35Q12-27 4-27L-15-27L-15-2.5Q-15 0-17.5 0L-25.5 0Q-28 0-28-2.5L-28-31Q-28-37-22-37L-5-37L-6.5-67Q-6.5-79 0-79Z';
const persona = (x, y, alto, col, sentada) => { const k = alto / 100; return `<g transform="translate(${(+x).toFixed(1)} ${(+y).toFixed(1)}) scale(${k.toFixed(4)})" fill="${col}"><circle cx="${sentada ? 1 : 0}" cy="${sentada ? -89.5 : -91.5}" r="${sentada ? 10.5 : 8.5}"/><path d="${sentada ? PERSONA_SENTADA : PERSONA_PARADA}"/></g>`; };

// --- título ---
out.push(`<rect x="0" y="0" width="${W0}" height="8" fill="${C.oro}"/>`);
t(40, 92, 'GRAND PRIX KRB · PLANO MAESTRO', { f: F.titulo, s: 64, w: 900, c: C.oro, ls: 1 });
t(40, 128, 'Vista desde arriba, a escala, en metros. La única fuente de medidas: la tele, el GC, la vista 3D y el video son vistas de este plano.', { s: 21, w: 500, c: C.suave });
t(W0 - 40, 92, 'KRB STAGE', { f: F.titulo, s: 40, w: 900, a: 'end' });
t(W0 - 40, 128, '22 dic 2026 · versión 5', { f: F.mono, s: 18, w: 500, c: C.suave, a: 'end' });

// --- barra lateral (primero, para saber el alto del panel del plano) ---
const SX = 1920; let sy = 150;
const caja = (titulo) => { const i = out.length; out.push(''); t(SX + 24, sy + 42, titulo, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 }); const y0 = sy; return { y: sy + 42, cerrar: (yFin) => { const h = yFin - y0 + 22; out[i] = `<rect x="${SX}" y="${y0}" width="610" height="${h}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`; sy = y0 + h + 18; } }; };
{ const c = caja('MEDIDAS CLAVE'); let y = c.y + 16; const fila = (k, v) => { y += 32; t(SX + 24, y, k, { s: 18, w: 600, c: C.suave }); t(SX + 586, y, v, { f: F.mono, s: 18, w: 500, a: 'end' }); };
  const pi = PITS;
  fila('Vuelta (línea central)', `${coma(VUELTA, 1)} m`); fila('Ancho de la pista', `${coma(PISTA.ancho, 1)} m = ${PISTA.carriles} × ${coma(CW, 3)} m`); fila('Recta de la meta / lados', `${coma(rectaLarga, 1)} / ${coma(rectaCorta, 1)} m`);
  fila('Radio de las curvas (centro)', `${coma(CL.radio, 1)} m`); fila('Radio adentro / afuera', `${coma(CL.radio - HW, 1)} / ${coma(CL.radio + HW, 1)} m`);
  fila('Peralte curvas y lados / recta', `${PERALTE.curvas}° / ${PERALTE.rectaLarga}°`); fila('Paso de 15° a 3° en la recta', `${PERALTE.cambio.largo} m`);
  fila('Borde exterior (planta)', `${coma(DATOS.ovalo.largoTotal, 1)} × ${coma(DATOS.ovalo.anchoTotal, 1)} m`);
  fila('Pianos / barrera interior', `${coma(PIANO.ancho, 1)} m / ${coma(BARRERA.alto, 1)} × ${coma(BARRERA.grueso, 1)} m`);
  fila('Auto (ancho × largo)', `${coma(AUTO.ancho, 2)} × ${coma(AUTO.largo, 2)} m`); fila('Conejo con orejas / ojos', `${coma(CONEJO.altoConOrejas, 2)} / ${coma(CONEJO.ojos, 2)} m`);
  fila('Pits: vía + trabajo + garajes', `${coma(pi.viaRapida.ancho, 1)} + ${coma(pi.zonaTrabajo.ancho, 1)} + ${coma(pi.garajes.fondo, 1)} m`);
  fila('Garajes: techo / portón', `${coma(pi.garajes.alto, 1)} / ${coma(pi.garajes.portonAlto, 1)} m`);
  fila('Boxes', `${pi.filaBoxes.cantidad} × ${coma(pi.filaBoxes.ancho, 1)} m, de −${coma(-pi.filaBoxes.desde, 1)} a +${coma(pi.filaBoxes.hasta, 1)}`);
  fila(`Gente (escala humana ×${coma(ESCALA_HUMANA.factor, 1)})`, `${coma(GENTE.alto, 2)} m (sentada ${coma(GENTE.sentada, 2)})`); fila('1 unidad del tablero (1600 × 900)', `${coma(K, 4)} m`);
  c.cerrar(y); }
{ const c = caja('LEYENDA'); let y = c.y + 4; const sw = (dib, txt, sub) => { y += 40; out.push(dib(SX + 24, y - 20)); t(SX + 92, y - 2, txt, { s: 18, w: 700 }); if (sub) { t(SX + 92, y + 19, sub, { s: 16, w: 500, c: C.suave }); y += 16; } };
  const r = (c0, extra) => (x, yy) => `<rect x="${x}" y="${yy}" width="52" height="24" rx="3" fill="${c0}"${extra || ''}/>`;
  sw(r(C.asfalto), `Asfalto: ${PISTA.carriles} carriles de ${coma(CW, 3)} m`, 'líneas blancas cortadas entre carriles');
  sw((x, yy) => `<rect x="${x}" y="${yy}" width="52" height="12" fill="#f6f4ee"/><rect x="${x}" y="${yy}" width="13" height="12" fill="#e3141c"/><rect x="${x + 26}" y="${yy}" width="13" height="12" fill="#e3141c"/><rect x="${x}" y="${yy + 12}" width="52" height="12" fill="#fff"/><rect x="${x}" y="${yy + 12}" width="13" height="12" fill="#f5a3a7"/><rect x="${x + 26}" y="${yy + 12}" width="13" height="12" fill="#f5a3a7"/>`, `Pianos: ${coma(PIANO.ancho, 1)} m, planos`, 'rojo y blanco que se aclaran hacia la pista');
  sw((x, yy) => `<rect x="${x}" y="${yy + 8}" width="52" height="8" fill="${C.hormigon}"/>`, 'Barrera interior (hormigón)', `en el borde del apron · ${coma(BARRERA.alto, 1)} × ${coma(BARRERA.grueso, 1)} m`);
  sw((x, yy) => `<rect x="${x}" y="${yy + 6}" width="52" height="12" fill="${C.muroPits}" stroke="#55596a" stroke-width="1.5"/><rect x="${x}" y="${yy + 6}" width="8" height="12" fill="#ffd400"/>`, 'Muro de pits y amortiguadores', 'la barrera en la recta de la meta');
  sw((x, yy) => `<rect x="${x}" y="${yy + 6}" width="52" height="12" fill="#c8ccd2"/><rect x="${x + 4}" y="${yy + 8}" width="14" height="8" fill="#fff" stroke="#0c0b12"/><rect x="${x + 19}" y="${yy + 8}" width="14" height="8" fill="${C.morado}"/><rect x="${x + 34}" y="${yy + 8}" width="14" height="8" fill="${C.oro}"/>`, `Muro exterior (${coma(MURO.alto, 2)} m) con letreros`, 'KRB · el local · Espacio gastronómico');
  sw((x, yy) => `<line x1="${x}" y1="${yy + 12}" x2="${x + 52}" y2="${yy + 12}" stroke="#8a8f99" stroke-width="2" stroke-dasharray="3 3"/>`, 'Reja de seguridad');
  sw((x, yy) => `<rect x="${x}" y="${yy}" width="52" height="24" fill="#22202c"/><line x1="${x + 3}" y1="${yy + 7}" x2="${x + 49}" y2="${yy + 7}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/><line x1="${x + 3}" y1="${yy + 16}" x2="${x + 49}" y2="${yy + 16}" stroke="#2e52b8" stroke-width="4" stroke-dasharray="4 3"/>`, 'Tribunas con público sentado', `una butaca cada ${coma(TRIBUNAS.butacaCada, 1)} m · fila de ${coma(TRIBUNAS.profundidadFila, 3)} m`);
  sw((x, yy) => `<rect x="${x}" y="${yy}" width="52" height="24" fill="url(#cuadros)"/>`, 'Meta y parrilla de 5 autos', `${coma(GRID_F, 2)} largos de auto entre puestos`);
  sw((x, yy) => `<rect x="${x}" y="${yy}" width="52" height="24" fill="#4b4f5c"/><rect x="${x + 6}" y="${yy + 18}" width="40" height="6" fill="${EQUIPOS[0][1]}"/>`, 'Pits: garajes con techo y portón', 'y la caja de parada de cada equipo');
  sw((x, yy) => `<rect x="${x}" y="${yy + 4}" width="52" height="16" fill="${C.asfalto}"/><line x1="${x}" y1="${yy + 21}" x2="${x + 52}" y2="${yy + 21}" stroke="#fff" stroke-width="2"/>`, 'Calle de pits y línea continua', 'la línea continua no se cruza');
  sw((x, yy) => `<circle cx="${x + 26}" cy="${yy + 12}" r="13" fill="${C.oro}"/><path d="M${x + 26} ${yy + 12}l26 -12v24z" fill="none" stroke="${C.oro}" stroke-width="1.5"/>`, 'Cámara y lo que ve (su lente)');
  c.cerrar(y + 8); }
const PX0 = 30; const PY0 = 150; const PW = 1860; const PH = sy - 18 - PY0; // las dos columnas terminan a la misma altura
{ const prof = TRIBUNAS.profundidadFila; const arribaM = CL.semiY + TRIBUNAS.desde + TRIBUNAS.filas.rectaOpuesta * prof + 16; const abajoM = CL.semiY + TRIBUNAS.desde + TRIBUNAS.filas.rectaMeta * prof + 14;
  const ladoM = CL.semiX + TRIBUNAS.desde + TRIBUNAS.filas.resto * prof + 14;
  S = Math.floor(Math.min((PH - 150) / (arribaM + abajoM), (PW - 90) / (2 * ladoM)) * 100) / 100; OY = Math.round(PY0 + 78 + arribaM * S); }

// --- el plano ---
out.push(`<rect x="${PX0}" y="${PY0}" width="${PW}" height="${PH}" rx="14" fill="#101019" stroke="${C.borde}"/>`);
out.push(`<g id="plano" data-ox="${OX}" data-oy="${OY}" data-escala="${S}">`);
// tribunas
const T0 = TRIBUNAS.desde;
tramos.forEach((tr, k) => {
  const back = T0 + tr.filas * TRIBUNAS.profundidadFila; const col = TRIBUNAS.colores[k % TRIBUNAS.colores.length];
  const a = tramo(tr.f0, tr.f1, T0); const b = tramo(tr.f0, tr.f1, back).reverse();
  out.push(`<path d="M${a.join('L')}L${b.join('L')}Z" fill="#22202c" stroke="#3a3650" stroke-width="1"/>`);
  for (let r = 0; r < tr.filas; r++) { const o = T0 + (r + 0.5) * TRIBUNAS.profundidadFila; out.push(`<path d="M${tramo(tr.f0 + 0.0012, tr.f1 - 0.0012, o).join('L')}" fill="none" stroke="${col}" stroke-width="${L(0.42)}" stroke-dasharray="${L(0.5)} ${L(0.3)}"/>`); }
});
// asfalto, apron y pasto
out.push(`<path d="${rr(MURO.desde)}" fill="${C.asfalto}" filter="url(#asfaltoF)"/>`);
out.push(`<path d="${rr(-HW)}" fill="${C.apron}"/>`);
out.push(`<path d="${rr(APRON.hasta)}" fill="url(#pasto)"/>`);
// «GRAND PRIX» en pasto cortado (otro tono, opaco), centrado en el pasto libre; el dron queda en el espacio entre las palabras
const yLibre0 = -(CL.semiY - HW - APRON.ancho - BARRERA.grueso); const yLibre1 = CL.semiY + G.off[1];
const yGP = (yLibre0 + yLibre1) / 2 + 14;
t(X(0) - 38, Y(yGP), 'GRAND', { f: F.titulo, s: 120, w: 900, c: C.gp, a: 'end', ls: 12 });
t(X(0) + 38, Y(yGP), 'PRIX', { f: F.titulo, s: 120, w: 900, c: C.gp, ls: 12 });
// pits: zona de trabajo, línea blanca, cajas de parada y garajes (todo del JSON)
const yOff = (o) => CL.semiY + o; // en la recta de la meta
const rectPits = (d0, d1, o0, o1, fill, extra) => out.push(`<rect x="${X(d0)}" y="${Y(yOff(Math.min(o0, o1)))}" width="${L(d1 - d0)}" height="${L(Math.abs(o1 - o0))}" fill="${fill}"${extra || ''}/>`);
rectPits(ZT.aLoLargo.desde, ZT.aLoLargo.hasta, ZT.off[0], ZT.off[1], '#4a4c55');
BOXES.forEach((bx) => {
  rectPits(bx.aLoLargo.desde, bx.aLoLargo.hasta, bx.cajaParada.off[0], bx.cajaParada.off[1], bx.color, ' fill-opacity=".55"');
  rectPits(bx.aLoLargo.desde, bx.aLoLargo.hasta, bx.off[0], bx.off[1], '#4b4f5c', ' stroke="#0c0b12" stroke-width="1"');
  rectPits(bx.aLoLargo.desde + 0.5, bx.aLoLargo.hasta - 0.5, bx.off[0], bx.off[0] - 1.2, bx.color);
});
out.push(`<line x1="${X(PITS.lineaBlanca.aLoLargo.desde)}" y1="${Y(yOff(PITS.lineaBlanca.off))}" x2="${X(PITS.lineaBlanca.aLoLargo.hasta)}" y2="${Y(yOff(PITS.lineaBlanca.off))}" stroke="#fff" stroke-width="1.5"/>`);
// la calle de pits (del trazado del JSON)
{ const a0 = PITS.entrada.separa; const a1 = PITS.salida.dentroDelCarril1; // la calle (con su ancho), solo fuera de la pista
  const ida = tramoD(a0, a1, (d) => Math.min(-HW, offPit(d) + anchoPit(d) / 2), 1); const vuelta = tramoD(a0, a1, (d) => Math.min(-HW, offPit(d) - anchoPit(d) / 2), 1).reverse();
  out.push(`<path d="M${ida.join('L')}L${vuelta.join('L')}Z" fill="${C.asfalto}" filter="url(#asfaltoF)"/>`); }
PITS.lineasAmarillas.forEach((x) => out.push(`<line x1="${X(x)}" y1="${Y(yOff(PITS.viaRapida.off[0]))}" x2="${X(x)}" y2="${Y(yOff(ZT.off[1]))}" stroke="#ffd400" stroke-width="2.5"/>`));
// pianos: dos franjas, la de junto a la pista más clara (el degradé en color)
const pc = PIANO.colores;
[[PIANO.desde - PIANO.ancho * 0.75, pc.junto_al_pasto], [PIANO.desde - PIANO.ancho * 0.25, pc.junto_a_la_pista]].forEach(([o, cs]) => {
  out.push(`<path d="${rr(o)}" fill="none" stroke="${cs[1]}" stroke-width="${L(PIANO.ancho / 2)}"/>`);
  out.push(`<path d="${rr(o)}" fill="none" stroke="${cs[0]}" stroke-width="${L(PIANO.ancho / 2)}" stroke-dasharray="${L(PIANO.bloque)} ${L(PIANO.bloque)}"/>`);
});
// la barrera interior por tramos (del JSON): hormigón; en la recta, el muro de pits; aberturas limpias
const oB = (BARRERA.desde + BARRERA.hasta) / 2;
BARRERA.tramos.forEach((tr) => {
  if (tr.tipo === 'abertura') return;
  const w = tr.tipo === 'muroPits' ? Math.max(4, L(BARRERA.grueso)) : Math.max(3, L(BARRERA.grueso));
  out.push(`<path data-tramo="${tr.tipo}" d="M${tramoD(tr.desde, tr.hasta, oB, 2).join('L')}" fill="none" stroke="${tr.tipo === 'muroPits' ? C.muroPits : C.hormigon}" stroke-width="${w}" stroke-linecap="butt"/>`);
});
out.push(`<g id="amortiguadores" data-ancho="${BARRERA.amortiguadores[0].ancho}">`); BARRERA.amortiguadores.forEach((a) => out.push(`<path data-hacia="${a.sobresaleHacia}" d="M${tramoD(a.desde, a.hasta, (a.off[0] + a.off[1]) / 2, 1).join('L')}" fill="none" stroke="#ffd400" stroke-width="${L(a.ancho)}"/>`)); out.push('</g>');
// la línea continua de la salida
out.push(`<path d="M${tramoD(PITS.lineaContinua.desde, PITS.lineaContinua.hasta, (d) => offPit(d) + anchoPit(d) / 2).join('L')}" fill="none" stroke="#fff" stroke-width="2"/>`);
// carriles y bordes
// la goma en la trazada: una marca oscura tenue por el medio de cada carril (por donde pasan las ruedas)
CENTROS.forEach((o) => out.push(`<path d="${rr(o)}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="${L(CW * 0.45)}" filter="url(#goma)"/>`));
LINEAS.forEach((o) => out.push(`<path d="${rr(o)}" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="${L(3)} ${L(6)}" filter="url(#desgaste)"/>`));
out.push(`<path d="${rr(-HW + 0.1)}" fill="none" stroke="#fff" stroke-width="1.6"/>`);
out.push(`<path d="${rr(LINEA_BLANCA.desde + 0.15)}" fill="none" stroke="#fff" stroke-width="${Math.max(1.2, L(0.3))}"/>`);
// muro exterior, letreros (con Mercado Kennedy de ejemplo) y reja
const colLet = (i, local) => (LETREROS.colores[i].fondo === '{colorLocal}' ? COLOR_LOCAL[local] || LETREROS.colorSinLocal : LETREROS.colores[i].fondo);
out.push(`<path d="${rr(MURO.desde + MURO.grueso / 2)}" fill="none" stroke="#c8ccd2" stroke-width="${L(MURO.grueso)}"/>`);
LETREROS.colores.forEach((c, i) => out.push(`<path d="${rr(LETREROS.distancia + 0.35)}" fill="none" stroke="${colLet(i, 'kennedy')}" stroke-width="${L(0.7)}" stroke-dasharray="${L(LETREROS.ancho)} ${L(3 * LETREROS.cada - LETREROS.ancho)}" stroke-dashoffset="${-L(i * LETREROS.cada)}"/>`));
out.push(`<path d="${rr(REJA.distancia)}" fill="none" stroke="#8a8f99" stroke-width="1" stroke-dasharray="2 4" opacity=".7"/>`);
// meta
out.push(`<rect x="${X(-0.65)}" y="${Y(CL.semiY - HW)}" width="${L(1.3)}" height="${L(PISTA.ancho)}" fill="url(#cuadros)"/>`);
// parrilla: el auto (silueta del GLB desde arriba) y su corchete en L detrás
const autoArriba = (x, y, col, ang, esc0) => autoVista('arriba', `auto-arriba-${EQUIPO_ARCHIVO[EQUIPOS.findIndex((e) => e[1] === col)]}.png`, x, y, esc0 || S, ang || 0);
const corchete = (xr, yc, e) => `<path d="M${(xr + 0.9 * e).toFixed(1)} ${(yc - 1.0 * e).toFixed(1)}H${xr.toFixed(1)}V${(yc + 1.0 * e).toFixed(1)}H${(xr + 0.9 * e).toFixed(1)}" fill="none" stroke="#fff" stroke-width="2"/>`;
const autosParrilla = []; // se dibujan después de los conos de las cámaras (diseñador: el cono no pasa por encima de los autos)
PARRILLA.puestos.forEach((p, i) => {
  autosParrilla.push(corchete(X(p.x - AUTO.largo / 2 - 0.4), Y(p.y), S));
  autosParrilla.push(autoArriba(X(p.x), Y(p.y), EQUIPOS[i][1]));
});
// el sentido de la carrera
out.push(`<path d="M${X(-18)} ${Y(-CL.semiY)}H${X(-50)}" stroke="#fff" stroke-width="3" marker-end="url(#flechaB)" opacity=".9"/>`);
out.push(`<path d="M${X(CL.semiX)} ${Y(8)}V${Y(-8)}" stroke="#fff" stroke-width="3" marker-end="url(#flechaB)" opacity=".9"/>`);

// --- cámaras ---
const camN = {}; CAMARAS.forEach((c, i) => { camN[c.id] = i + 1; });
const cam = (id) => CAMARAS[camN[id] - 1];
const cuña = (x, y, tx, ty, fovh, largo, col) => {
  const an = Math.atan2(ty - y, tx - x); const h = (fovh * D2R) / 2; const p1 = [x + largo * Math.cos(an - h), y + largo * Math.sin(an - h)]; const p2 = [x + largo * Math.cos(an + h), y + largo * Math.sin(an + h)];
  return `<path d="M${X(x)} ${Y(y)}L${X(p1[0])} ${Y(p1[1])}A${L(largo)} ${L(largo)} 0 0 1 ${X(p2[0])} ${Y(p2[1])}Z" fill="${col}" fill-opacity=".04" stroke="${col}" stroke-opacity=".85" stroke-width="1.5" stroke-dasharray="6 4"/>`;
};
const marca = (x, y, n) => { out.push(`<circle cx="${x}" cy="${y}" r="16" fill="${C.oro}" stroke="#0c0b12" stroke-width="3"/>`); t(x, y + 7, String(n), { f: F.titulo, s: 22, w: 900, c: '#0c0b12', a: 'middle' }); };
const guia = (x1, y1, x2, y2) => out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.oro}" stroke-width="1.5"/>`);
const rotCam = (x, y, txt, a) => t(x, y, txt, { f: F.titulo, s: 22, w: 900, c: C.oro, a: a || 'start', ls: 1, halo: '#101019', hw: 6 });
const subCam = (x, y, txt, a) => t(x, y, txt, { s: 16, w: 700, c: C.texto, a: a || 'start', halo: '#101019', hw: 5 });
// 1 · el dron: sobre el centro (entre las dos palabras)
marca(X(0), Y(0), camN.dron); subCam(X(0), Y(0) + 42, `Dron · ${cam('dron').alto} m`, 'middle');
// 2, 3 y 6: fijas (la cuña solo con contorno)
defsExtra.push(`<clipPath id="sobrePista"><path clip-rule="evenodd" d="M0 0H${W0}V5000H0Z${rr(-HW)}"/></clipPath>`); // fuera del borde interior de la pista: sin calle de pits, muro ni amortiguadores
['frente', 'costado', 'meta'].forEach((id) => { const c = cam(id); const alc = id === 'frente' ? Math.hypot(c.veHasta - c.x, CL.semiY - c.y) : Math.hypot(c.mira.x - c.x, c.mira.y - c.y) * 1.1; const k = cuña(c.x, c.y, c.mira.x, c.mira.y, c.fovH, r2(alc), C.oro); out.push(id === 'frente' ? `<g clip-path="url(#sobrePista)" data-cono="frente">${k}</g>` : k); }); // el cono, hasta su alcance útil (frente: hasta 100 m de la meta)
out.push(...autosParrilla); // los autos y sus sombras, sobre los conos
{ const c = cam('frente'); marca(X(c.x), Y(c.y), camN.frente); const lx = X(c.x) + 78; const ly = Y(c.y) + 118; guia(X(c.x) + 10, Y(c.y) + 13, lx - 4, ly - 18); rotCam(lx, ly, `Frente · ${coma(c.alto)} m`); } // en el espacio libre, fuera de las tribunas
// 4 y 5: con el auto; un auto de ejemplo en la recta opuesta (va a la izquierda); rótulos en el pasto, con línea guía
{ const ax = 60; const ay = -CL.semiY - CENTROS[1]; out.push(autoArriba(X(ax), Y(ay), EQUIPOS[1][1], 180));
  const ca = cam('atras'); out.push(cuña(ax + ca.atras, ay, ax - 20, ay, ca.fovH, r2(ca.atras + AUTO.largo), '#ffffff'));
  out.push(`<line x1="${X(ax)}" y1="${Y(ay)}" x2="${X(ax + ca.atras)}" y2="${Y(ay)}" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3"/>`);
  const yl = yLibre0 + 9; const x4 = ax + 34; const x5 = ax - 40;
  guia(X(ax + ca.atras), Y(ay) + 3, X(x4), Y(yl) - 16); marca(X(x4), Y(yl), camN.atras);
  rotCam(X(x4) + 24, Y(yl) - 2, 'Por detrás'); subCam(X(x4) + 24, Y(yl) + 20, `${coma(ca.atras, 1)} m atrás`); subCam(X(x4) + 24, Y(yl) + 40, `${coma(ca.alto, 1)} m de alto`);
  guia(X(ax), Y(ay) + 3, X(x5), Y(yl) - 16); marca(X(x5), Y(yl), camN.abordo);
  rotCam(X(x5) - 24, Y(yl) - 2, 'A bordo', 'end'); subCam(X(x5) - 24, Y(yl) + 20, `${coma(ABORDO.alto, 2)} m, bajo los ojos`, 'end'); subCam(X(x5) - 24, Y(yl) + 40, `${coma(ABORDO.detrasDeOjos, 1)} m detrás de ellos`, 'end'); }

// --- nombres de la pista (una sola letra: la de títulos) ---
const nom = (x, y, s, o) => t(X(x), Y(y), s, Object.assign({ f: F.titulo, w: 900, a: 'middle', halo: '#101019', hw: 6, ls: 2 }, o || {}));
const backMeta = CL.semiY + T0 + TRIBUNAS.filas.rectaMeta * TRIBUNAS.profundidadFila;
const backOp = CL.semiY + T0 + TRIBUNAS.filas.rectaOpuesta * TRIBUNAS.profundidadFila;
nom(-90, backMeta + 9, 'TRIBUNA PRINCIPAL · 18 FILAS', { s: 26 });
{ const c = cam('meta'); marca(X(c.x), Y(c.y), camN.meta); const lx = X(30); const ly = Y(backMeta + 9) - 8; guia(X(c.x) + 12, Y(c.y) + 12, lx - 6, ly); rotCam(lx, ly + 8, `Meta · ${coma(c.alto)} m`); }
nom(-12, -backOp - 4.5, 'TRIBUNA DE LA RECTA OPUESTA · 14 FILAS', { s: 22, a: 'end' });
{ const c = cam('costado'); marca(X(c.x), Y(c.y), camN.costado); rotCam(X(c.x) + 24, Y(c.y) + 8, `Costado · ${coma(c.alto)} m`); } // junto a su marca
nom(14, CL.semiY + HW - 2.6, 'META', { s: 22, c: '#fff', a: 'start' });
nom(PARRILLA.puestos[4].x - AUTO.largo - 6, CL.semiY + CENTROS[1] + 1.8, 'PARRILLA', { s: 20, c: C.oro, a: 'end' });
const curvaN = (k, xs, ys) => nom(xs * (CL.semiX - CL.radio + 36), ys * (CL.semiY - CL.radio + 22), `CURVA ${k}`, { s: 20, c: '#fff', halo: 'rgba(16,40,18,.9)' });
curvaN(1, 1, 1); curvaN(3, -1, -1); curvaN(4, -1, 1);
// la curva 2, bajo la línea del radio (a 45°) y con aire
nom(CL.semiX - CL.radio + 31, -(CL.semiY - CL.radio) - 4, 'CURVA 2', { s: 20, c: '#fff', halo: 'rgba(16,40,18,.9)' });
nom(-100, CL.semiY - HW - 40, 'ENTRADA A PITS', { s: 18, c: '#fff', halo: 'rgba(16,40,18,.9)' });
nom(100, CL.semiY - HW - 40, 'SALIDA DE PITS', { s: 18, c: '#fff', halo: 'rgba(16,40,18,.9)' });
nom(0, CL.semiY + G.off[1] - 3, 'PITS → VER DETALLE', { s: 18, c: '#fff', halo: 'rgba(16,40,18,.9)' });
t(X(0), Y(0) + 66, 'pasto · aquí van los participantes en la tele', { s: 16, w: 600, c: 'rgba(255,255,255,.75)', a: 'middle' });

// --- cotas (afuera del óvalo) ---
const cota = (x1, y1, x2, y2, txt, o) => {
  o = o || {}; out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.cota}" stroke-width="2" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`);
  const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
  t(mx + (o.dx || 0), my + (o.dy == null ? -10 : o.dy), txt, { f: F.mono, s: o.s || 18, w: 500, c: C.cota, a: 'middle', rot: o.rot || 0, halo: '#101019', hw: 6 });
};
const ext = (x1, y1, x2, y2) => out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.cota}" stroke-width="1" stroke-dasharray="4 4" opacity=".8"/>`);
const bE = DATOS.ovalo.bordeExterior;
{ const yb = backMeta + 14; ext(X(-bE.semiX), Y(CL.semiY), X(-bE.semiX), Y(yb + 1.5)); ext(X(bE.semiX), Y(CL.semiY), X(bE.semiX), Y(yb + 1.5));
  cota(X(-bE.semiX), Y(yb), X(bE.semiX), Y(yb), `${coma(DATOS.ovalo.largoTotal, 1)} m · largo por el borde exterior de la pista`, { dy: 26 }); }
{ const xIzq = -CL.semiX - T0 - TRIBUNAS.filas.resto * TRIBUNAS.profundidadFila - 6;
  ext(X(-CL.semiX), Y(-bE.semiY), X(xIzq - 1.5), Y(-bE.semiY)); ext(X(-CL.semiX), Y(bE.semiY), X(xIzq - 1.5), Y(bE.semiY));
  cota(X(xIzq), Y(-bE.semiY), X(xIzq), Y(bE.semiY), `${coma(DATOS.ovalo.anchoTotal, 1)} m · ancho por el borde exterior`, { rot: -90, dx: -12, dy: 0 }); }
{ const yR = -backOp - 14; ext(X(-CL.semiX + CL.radio), Y(-CL.semiY), X(-CL.semiX + CL.radio), Y(yR - 1.5)); ext(X(CL.semiX - CL.radio), Y(-CL.semiY), X(CL.semiX - CL.radio), Y(yR - 1.5));
  cota(X(-CL.semiX + CL.radio), Y(yR), X(CL.semiX - CL.radio), Y(yR), `recta de la meta y opuesta: ${coma(rectaLarga, 1)} m (línea central)`, { dy: -10 }); }
{ const xx = CL.semiX + T0 + TRIBUNAS.filas.resto * TRIBUNAS.profundidadFila + 8;
  ext(X(CL.semiX), Y(-CL.semiY + CL.radio), X(xx + 1.5), Y(-CL.semiY + CL.radio)); ext(X(CL.semiX), Y(CL.semiY - CL.radio), X(xx + 1.5), Y(CL.semiY - CL.radio));
  cota(X(xx), Y(-CL.semiY + CL.radio), X(xx), Y(CL.semiY - CL.radio), `lado ${coma(rectaCorta, 1)} m`, { rot: 90, dx: 12, dy: 0 }); }
{ const cx = CL.semiX - CL.radio; const cy = -CL.semiY + CL.radio; const an = -Math.PI / 4; const px = cx + CL.radio * Math.cos(an); const py = cy + CL.radio * Math.sin(an);
  out.push(`<circle cx="${X(cx)}" cy="${Y(cy)}" r="4" fill="${C.cota}"/>`);
  out.push(`<line x1="${X(cx)}" y1="${Y(cy)}" x2="${X(px)}" y2="${Y(py)}" stroke="${C.cota}" stroke-width="2" marker-end="url(#flecha)"/>`);
  // el radio, en tres líneas dentro del pasto (sin pisar la barrera, el piano ni la pista; lejos de la flecha del sentido)
  t(X(cx) + 12, Y(cy) + 30, `R ${coma(CL.radio, 1)} m`, { f: F.mono, s: 18, w: 500, c: C.cota, halo: 'rgba(16,40,18,.95)', hw: 6 });
  t(X(cx) + 12, Y(cy) + 52, `adentro ${coma(CL.radio - HW, 1)}`, { f: F.mono, s: 16, w: 500, c: C.cota, halo: 'rgba(16,40,18,.95)', hw: 6 });
  t(X(cx) + 12, Y(cy) + 72, `afuera ${coma(CL.radio + HW, 1)}`, { f: F.mono, s: 16, w: 500, c: C.cota, halo: 'rgba(16,40,18,.95)', hw: 6 }); }
{ const x1 = -CL.semiX - HW; const x2 = -CL.semiX + HW;
  cota(X(x1), Y(0), X(x2), Y(0), `${coma(PISTA.ancho, 1)} m`, { dy: -12 });
  t(X(x1) + 4, Y(0) + 28, `${PISTA.carriles} × ${coma(CW, 3)} m`, { f: F.mono, s: 16, w: 500, c: C.cota, halo: '#2a2c33', hw: 5 }); }
// --- regla de escala (arriba a la izquierda) ---
{ const x0 = PX0 + 40; const y0 = PY0 + 74; const seg = 20; out.push(`<rect x="${x0 - 14}" y="${y0 - 46}" width="${L(100) + 120}" height="84" rx="8" fill="#101019" opacity=".92"/>`);
  for (let i = 0; i < 5; i++) out.push(`<rect x="${x0 + L(seg * i)}" y="${y0}" width="${L(seg)}" height="10" fill="${i % 2 ? '#fff' : C.oro}"/>`);
  for (let i = 0; i <= 5; i++) t(x0 + L(seg * i), y0 + 30, String(seg * i), { f: F.mono, s: 16, w: 500, c: C.suave, a: 'middle' });
  t(x0 + L(100) + 14, y0 + 10, 'm', { f: F.mono, s: 16, w: 500, c: C.suave });
  t(x0, y0 - 16, `Escala: 1 m = ${coma(S, 2)} px · 100 m = ${coma(100 * S, 0)} px`, { s: 16, w: 700, c: C.texto }); }
out.push('</g>');

// --- detalle: la recta de la meta y los pits (desarrollado a lo largo de la línea central) ---
const D0 = -215; const D1 = 215; const DS = 5.1; const OTOP = -Math.ceil(HW + PITS.fondoTotal + 6); // el detalle: de −160 a +160 m; arriba, hasta detrás de los garajes
const DY0 = PY0 + PH + 20; const DW = 2500; const DH = Math.round(100 + (MURO.desde + MURO.grueso - OTOP) * DS + 110);
{ const UX0 = PX0 + 230 + -D0 * DS;
  out.push(`<rect x="${PX0}" y="${DY0}" width="${DW}" height="${DH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(PX0 + 24, DY0 + 42, 'DETALLE: RECTA DE LA META Y PITS', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  t(PX0 + DW - 24, DY0 + 40, `medidas reglamentarias (FIA, F1, F3) · 1 m = ${coma(DS, 1)} px · a lo largo: metros desde la meta por la línea central`, { s: 16, w: 500, c: C.suave, a: 'end' });
  const ux = (d) => +(UX0 + d * DS).toFixed(1); const vy = (o) => +(DY0 + 100 + (o - OTOP) * DS).toFixed(1);
  out.push(`<clipPath id="corteDetalle"><rect x="${PX0 + 1}" y="${DY0 + 1}" width="${DW - 2}" height="${DH - 2}" rx="13"/></clipPath>`);
  out.push(`<g id="detalle" clip-path="url(#corteDetalle)" data-d0="${D0}" data-d1="${D1}" data-ux0="${UX0}" data-vy0="${DY0 + 100 - OTOP * DS}" data-escala="${DS}">`);
  const band = (d0, d1, o0, o1, fill, extra) => out.push(`<rect x="${ux(d0)}" y="${vy(Math.min(o0, o1))}" width="${(ux(d1) - ux(d0)).toFixed(1)}" height="${(Math.abs(o1 - o0) * DS).toFixed(1)}" fill="${fill}"${extra || ''}/>`);
  band(D0, D1, OTOP, APRON.hasta, C.pasto1); band(D0, D1, APRON.hasta, -HW, C.apron);
  band(D0, D1, -HW, MURO.desde, C.asfalto, ' filter="url(#asfaltoF)"'); band(D0, D1, MURO.desde, MURO.desde + MURO.grueso, '#c8ccd2');
  CENTROS.forEach((o) => band(D0, D1, o - CW * 0.2, o + CW * 0.2, '#000', ' fill-opacity=".11" filter="url(#goma)"'));
  LINEAS.forEach((o) => out.push(`<line x1="${ux(D0)}" y1="${vy(o)}" x2="${ux(D1)}" y2="${vy(o)}" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="${3 * DS} ${6 * DS}" filter="url(#desgaste)"/>`));
  out.push(`<line x1="${ux(D0)}" y1="${vy(-HW + 0.1)}" x2="${ux(D1)}" y2="${vy(-HW + 0.1)}" stroke="#fff" stroke-width="1.6" filter="url(#desgaste)"/>`);
  // pianos en dos franjas (más claros hacia la pista)
  [[PIANO.desde - PIANO.ancho * 0.75, pc.junto_al_pasto], [PIANO.desde - PIANO.ancho * 0.25, pc.junto_a_la_pista]].forEach(([o, cs]) => {
    out.push(`<line x1="${ux(D0)}" y1="${vy(o)}" x2="${ux(D1)}" y2="${vy(o)}" stroke="${cs[1]}" stroke-width="${DS / 2}"/><line x1="${ux(D0)}" y1="${vy(o)}" x2="${ux(D1)}" y2="${vy(o)}" stroke="${cs[0]}" stroke-width="${DS / 2}" stroke-dasharray="${PIANO.bloque * DS} ${PIANO.bloque * DS}"/>`); });
  // zona de trabajo, línea blanca, cajas de parada y garajes (edificio con techo y portones)
  band(ZT.aLoLargo.desde, ZT.aLoLargo.hasta, ZT.off[0], ZT.off[1], '#4a4c55');
  out.push(`<line data-medida="lineaBlanca" x1="${ux(PITS.lineaBlanca.aLoLargo.desde)}" y1="${vy(PITS.lineaBlanca.off)}" x2="${ux(PITS.lineaBlanca.aLoLargo.hasta)}" y2="${vy(PITS.lineaBlanca.off)}" stroke="#fff" stroke-width="2"/>`);
  { const d0 = G.aLoLargo.desde; const d1 = G.aLoLargo.hasta; out.push(`<rect x="${ux(d0) - 4}" y="${vy(G.off[1]) - 4}" width="${(d1 - d0) * DS + 8}" height="${G.fondo * DS + 4}" fill="#2b2d36" rx="2"/>`); }
  BOXES.forEach((bx) => {
    band(bx.aLoLargo.desde, bx.aLoLargo.hasta, bx.cajaParada.off[0], bx.cajaParada.off[1], bx.color, ` fill-opacity=".5" stroke="${bx.color}" stroke-width="2" data-caja="${bx.box}"`);
    band(bx.aLoLargo.desde, bx.aLoLargo.hasta, bx.off[0], bx.off[1], '#5b5f6c', ` stroke="#2b2d36" stroke-width="1.5" data-box="${bx.box}"`);
    out.push(`<line x1="${ux(bx.aLoLargo.desde) + 3}" y1="${vy((bx.off[0] + bx.off[1]) / 2 - 0.6)}" x2="${ux(bx.aLoLargo.hasta) - 3}" y2="${vy((bx.off[0] + bx.off[1]) / 2 - 0.6)}" stroke="#454955" stroke-width="2"/>`);
    band(bx.aLoLargo.desde + 0.5, bx.aLoLargo.hasta - 0.5, bx.off[0], bx.off[0] - 1.1, bx.color);
    t(ux(bx.x), vy(bx.off[1]) + 22, String(bx.box), { f: F.titulo, s: 22, w: 900, c: '#fff', a: 'middle' });
  });
  // la calle de pits (del trazado), la barrera por tramos, los amortiguadores y la línea continua
  const lane = []; const lane2 = []; for (let d = Math.max(D0, PITS.entrada.separa); d <= Math.min(D1, PITS.salida.dentroDelCarril1) + 1e-9; d += 1) { const o = offPit(d); const wd = anchoPit(d) / 2; lane.push(`${ux(d)} ${vy(o - wd)}`); lane2.unshift(`${ux(d)} ${vy(Math.min(-HW, o + wd))}`); }
  out.push(`<path d="M${lane.join('L')}L${lane2.join('L')}Z" fill="${C.asfalto}" filter="url(#asfaltoF)"/>`);
  BARRERA.tramos.forEach((tr) => { if (tr.tipo === 'abertura') return; const a = Math.max(D0, tr.desde); const b = Math.min(D1, tr.hasta); if (b <= a) return;
    const ex = Math.max(0, (7 / DS - BARRERA.grueso) / 2); band(a, b, BARRERA.desde + ex, BARRERA.hasta - ex, tr.tipo === 'muroPits' ? C.muroPits : C.hormigon, ` data-tramo="${tr.tipo}" data-desde="${tr.desde}" data-hasta="${tr.hasta}"${tr.tipo === 'muroPits' ? ' stroke="#55596a" stroke-width="1.2"' : ''}`); });
  BARRERA.amortiguadores.forEach((a) => { band(a.desde, a.hasta, a.off[0], a.off[1], '#ffd400', ` stroke="#0c0b12" stroke-width="1" data-amortiguador="${a.en}" data-hacia="${a.sobresaleHacia}"`); });
  { const lc = []; for (let d = PITS.lineaContinua.desde; d <= PITS.lineaContinua.hasta + 1e-9; d += 1) lc.push(`${ux(d)} ${vy(offPit(d) + anchoPit(d) / 2)}`); out.push(`<path data-medida="lineaContinua" d="M${lc.join('L')}" fill="none" stroke="#fff" stroke-width="4"/>`); }
  PITS.lineasAmarillas.forEach((x) => { out.push(`<line data-linea="${x}" x1="${ux(x)}" y1="${vy(PITS.viaRapida.off[0])}" x2="${ux(x)}" y2="${vy(ZT.off[1])}" stroke="#ffd400" stroke-width="4"/>`);
    t(ux(x) + (x < 0 ? -8 : 8), vy(ZT.off[0]) - 8, x < 0 ? `${PITS.limiteVelocidad} km/h ▸` : `◂ fin ${PITS.limiteVelocidad} km/h`, { f: F.titulo, s: 20, w: 900, c: '#ffd400', a: x < 0 ? 'end' : 'start', halo: '#20222a', hw: 4 }); });
  // la meta y la parrilla
  out.push(`<rect x="${ux(-0.65)}" y="${vy(-HW)}" width="${(1.3 * DS).toFixed(1)}" height="${(PISTA.ancho * DS).toFixed(1)}" fill="#fff"/>`);
  for (let k = 0; k < Math.floor(PISTA.ancho / 0.65); k++) out.push(`<rect x="${(ux(-0.65) + (k % 2) * 0.65 * DS).toFixed(1)}" y="${(vy(-HW) + k * 0.65 * DS).toFixed(1)}" width="${(0.65 * DS).toFixed(1)}" height="${(0.65 * DS).toFixed(1)}" fill="#111"/>`);
  out.push(`<line x1="${ux(0)}" y1="${vy(-HW)}" x2="${ux(0)}" y2="${vy(G.off[1]) + 44}" stroke="${C.oro}" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  PARRILLA.puestos.forEach((p, i) => { out.push(corchete(ux(p.x - AUTO.largo / 2 - 0.4), vy(p.lateral), DS)); out.push(autoArriba(ux(p.x), vy(p.lateral), EQUIPOS[i][1], 0, DS)); });
  t(ux(PARRILLA.puestos[4].x - AUTO.largo / 2) - 14, vy(CENTROS[1]) + 7, 'PARRILLA ▸', { f: F.titulo, s: 20, w: 900, c: C.oro, a: 'end' });
  // cotas a lo ancho (a la izquierda), con líneas guía para las franjas angostas
  const cx0 = ux(D0) - 14; const lab = []; const vc = (o0, o1, txt, ly) => {
    out.push(`<line x1="${cx0}" y1="${vy(o0)}" x2="${cx0}" y2="${vy(o1)}" stroke="${C.cota}" stroke-width="1.6"/><line x1="${cx0 - 5}" y1="${vy(o1)}" x2="${cx0 + 5}" y2="${vy(o1)}" stroke="${C.cota}" stroke-width="1.6"/><line x1="${cx0 - 5}" y1="${vy(o0)}" x2="${cx0 + 5}" y2="${vy(o0)}" stroke="${C.cota}" stroke-width="1.6"/>`);
    const ym = (vy(o0) + vy(o1)) / 2; const yt = ly == null ? ym : ly; if (ly != null) out.push(`<path d="M${cx0 - 6} ${ym}L${cx0 - 26} ${yt}" stroke="${C.cota}" stroke-width="1" fill="none"/>`);
    lab.push(t(cx0 - (ly == null ? 10 : 30), yt + 6, txt, { f: F.mono, s: 16, w: 500, c: C.cota, a: 'end' })); };
  const pz = PITS; const fr0 = (f) => [-HW - f.desdeBorde, -HW - f.hastaBorde];
  vc(-HW, HW, `pista ${coma(PISTA.ancho, 1)}`); vc(...fr0(pz.garajes), `garajes ${coma(pz.garajes.fondo, 1)}`); vc(...fr0(pz.zonaTrabajo), `trabajo ${coma(pz.zonaTrabajo.ancho, 1)}`);
  const yv = (vy(fr0(pz.viaRapida)[0]) + vy(fr0(pz.viaRapida)[1])) / 2; const ya = (vy(fr0(pz.apron)[0]) + vy(fr0(pz.apron)[1])) / 2;
  vc(...fr0(pz.viaRapida), `vía rápida ${coma(pz.viaRapida.ancho, 1)}`, yv - 12); vc(...fr0(pz.muroPits), `muro ${coma(pz.muroPits.grueso, 1)}`, yv + 10); vc(...fr0(pz.apron), `apron ${coma(pz.apron.ancho, 1)}`, ya + 8);
  // a lo largo (abajo): cada medida del JSON
  const ry = vy(MURO.desde + MURO.grueso) + 22; out.push(`<line x1="${ux(D0)}" y1="${ry}" x2="${ux(D1)}" y2="${ry}" stroke="${C.suave}" stroke-width="1"/>`);
  const marcas = [PITS.entrada.separa, PITS.entrada.cruzaLaBarrera[0], PITS.muroPits.aLoLargo.desde, PITS.lineasAmarillas[0], PITS.filaBoxes.desde, 0, PITS.filaBoxes.hasta, PITS.lineasAmarillas[1], PITS.muroPits.aLoLargo.hasta, PITS.salida.cruzaLaBarrera[1], PITS.salida.dentroDelCarril1].filter((d, i, a) => a.indexOf(d) === i);
  marcas.forEach((d) => { out.push(`<line x1="${ux(d)}" y1="${ry - 5}" x2="${ux(d)}" y2="${ry + 5}" stroke="${C.suave}" stroke-width="1.5"/>`); t(ux(d), ry + 24, d === 0 ? 'META' : `${d > 0 ? '+' : '−'}${coma(Math.abs(d))}`, { f: F.mono, s: 16, w: 500, c: d === 0 ? C.oro : C.suave, a: 'middle' }); });
  [-RS, RS].forEach((d) => { out.push(`<line data-curva="${d}" x1="${ux(d)}" y1="${ry - 5}" x2="${ux(d)}" y2="${ry + 5}" stroke="${C.suave}" stroke-width="1.5"/>`); });
  t(ux(-RS) - 8, ry + 52, `◂ curva 4 (−${coma(RS, 1)})`, { s: 16, w: 600, c: C.suave, a: 'end' }); t(ux(RS) + 8, ry + 52, `curva 1 (+${coma(RS, 1)}) ▸`, { s: 16, w: 600, c: C.suave });
  // notas
  const nt = (x, y, s0, a) => t(x, y, s0, { s: 16, w: 700, c: '#fff', a: a || 'start', halo: 'rgba(16,40,18,.95)', hw: 5 });
  nt(ux(PITS.entrada.separa) + 4, vy(OTOP + 4.4), `entrada: se separa en ${coma(PITS.entrada.separa)} m y cruza por la abertura (${PITS.entrada.cruzaLaBarrera.map((v) => coma(v)).join(' a ')} m)`);
  nt(ux(D1) - 18, vy(OTOP + 4.4), `salida: abertura (+${PITS.salida.cruzaLaBarrera.join(' a +')} m), apron de la curva 1, carril 1 en +${PITS.salida.dentroDelCarril1} m`, 'end');
  nt(ux(PITS.lineaContinua.desde) - 12, vy(-HW) + 24, 'línea continua: no se cruza ▸', 'end');
  nt(ux(0), vy(G.off[1]) - 10, `${PITS.filaBoxes.cantidad} boxes de ${coma(PITS.filaBoxes.ancho)} m (${coma(PITS.proporcion.boxLargos)} largos del auto) · techo de ${coma(G.alto, 1)} m, portón de ${coma(G.portonAlto, 1)} m · la meta al medio del box 3`, 'middle');
  nt(ux(PITS.muroPits.aLoLargo.desde) + 6, vy(BARRERA.hasta) - 6, 'muro de pits ▸');
  out.push('</g>'); }

// --- abajo, fila 1: el corte en la curva y el muro ampliado ---
const BY = DY0 + DH + 20; const BH = 700; const CW2 = 1500; // el corte (ancho) y, a su lado, el muro ampliado
out.push(`<rect x="${PX0}" y="${BY}" width="${CW2}" height="${BH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
t(PX0 + 24, BY + 42, `CORTE EN LA CURVA · PERALTE ${PERALTE.curvas}°`, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
{ const rows = TRIBUNAS.filas.resto; const back = T0 + rows * TRIBUNAS.profundidadFila; const oIzq = -HW - 13; const oDer = back + 3;
  const arribaTrib = ALTO_CURVA + TRIBUNAS.base + rows * TRIBUNAS.subidaFila + GENTE.sentada;
  const s2 = Math.floor(Math.min((CW2 - 150) / (oDer - oIzq), (BH - 190) / arribaTrib) * 10) / 10; // misma escala a lo ancho y a lo alto, la que cabe
  t(PX0 + CW2 - 24, BY + 40, `misma escala a lo ancho y a lo alto · 1 m = ${coma(s2, 1)} px`, { s: 16, w: 500, c: C.suave, a: 'end' });
  const ox = PX0 + 40 - oIzq * s2; const oy = BY + BH - 92; const cx = (o) => +(ox + o * s2).toFixed(1); const cy = (h) => +(oy - h * s2).toFixed(1);
  const tb = Math.tan(PERALTE.curvas * D2R); const ta = Math.tan(APRON.inclinacion * D2R);
  const hAt = (o) => (o < APRON.hasta ? 0 : o < -HW ? (o - APRON.hasta) * ta : Y0A + (Math.min(o, MURO.desde) + HW) * tb);
  out.push(`<path d="M${cx(oIzq)} ${cy(0)}L${cx(APRON.hasta)} ${cy(0)}L${cx(-HW)} ${cy(Y0A)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}L${cx(MURO.desde)} ${cy(-0.6)}L${cx(oIzq)} ${cy(-0.6)}Z" fill="#2a2633"/>`);
  out.push(`<path d="M${cx(oIzq)} ${cy(0)}L${cx(APRON.hasta)} ${cy(0)}L${cx(-HW)} ${cy(Y0A)}" fill="none" stroke="${C.pasto2}" stroke-width="5"/>`);
  out.push(`<path d="M${cx(-HW)} ${cy(Y0A)}L${cx(MURO.desde)} ${cy(hAt(MURO.desde))}" fill="none" stroke="#5d606b" stroke-width="6"/>`);
  // piano plano, en degradé de color (rojo junto al pasto, más claro junto a la pista)
  defsExtra.push(`<linearGradient id="pianoCorte" gradientUnits="userSpaceOnUse" x1="${cx(PIANO.hasta)}" y1="0" x2="${cx(PIANO.desde)}" y2="0"><stop offset="0" stop-color="${pc.junto_al_pasto[0]}"/><stop offset="1" stop-color="${pc.junto_a_la_pista[0]}"/></linearGradient>`);
  out.push(`<path d="M${cx(PIANO.hasta)} ${cy(hAt(PIANO.hasta))}L${cx(PIANO.desde)} ${cy(hAt(PIANO.desde))}" stroke="url(#pianoCorte)" stroke-width="7"/>`);
  out.push(`<rect x="${cx(BARRERA.hasta)}" y="${cy(BARRERA.apoyo + BARRERA.alto)}" width="${(BARRERA.grueso * s2).toFixed(1)}" height="${(BARRERA.alto * s2).toFixed(1)}" fill="${C.hormigon}" stroke="#c9c9c2" stroke-width="1"/>`);
  for (let i = 0; i <= PISTA.carriles; i++) { const o = -HW + i * CW; out.push(`<line x1="${cx(o)}" y1="${cy(hAt(o)) - 5}" x2="${cx(o)}" y2="${cy(hAt(o)) + 5}" stroke="#fff" stroke-width="1.5"/>`); }
  const hw0 = hAt(MURO.desde);
  const base = hw0 + TRIBUNAS.base; let d = `M${cx(MURO.desde + MURO.grueso)} ${cy(hw0)}L${cx(T0)} ${cy(hw0)}L${cx(T0)} ${cy(base)}`;
  for (let r = 0; r < rows; r++) d += `L${cx(T0 + r * TRIBUNAS.profundidadFila)} ${cy(base + (r + 1) * TRIBUNAS.subidaFila)}L${cx(T0 + (r + 1) * TRIBUNAS.profundidadFila)} ${cy(base + (r + 1) * TRIBUNAS.subidaFila)}`;
  d += `L${cx(back)} ${cy(hw0)}Z`; out.push(`<path d="${d}" fill="#4a4658" stroke="#8f89a8" stroke-width="1"/>`);
  // el público, sentado en cada fila y mirando a la pista
  for (let r = 0; r < rows; r++) out.push(persona(cx(T0 + (r + 0.62) * TRIBUNAS.profundidadFila), cy(base + (r + 1) * TRIBUNAS.subidaFila), GENTE.sentada * s2, r % 2 ? '#cfc8e6' : '#e9e4f7', true));
  // el muro, el letrero y la reja (sobre el apoyo del muro)
  out.push(`<rect x="${cx(MURO.desde)}" y="${cy(hw0 + MURO.alto)}" width="${(MURO.grueso * s2).toFixed(1)}" height="${(MURO.alto * s2).toFixed(1)}" fill="#c8ccd2"/>`);
  out.push(`<rect x="${cx(LETREROS.distancia)}" y="${cy(hw0 + LETREROS.centroAlto + LETREROS.alto / 2)}" width="5" height="${(LETREROS.alto * s2).toFixed(1)}" fill="${C.morado}"/>`); // pintado en la cara del muro
  out.push(`<line x1="${cx(REJA.distancia)}" y1="${cy(hw0 + REJA.desdeAlto)}" x2="${cx(REJA.distancia)}" y2="${cy(hw0 + REJA.hastaAlto)}" stroke="#8a8f99" stroke-width="2" stroke-dasharray="4 3"/>`);
  // los autos de frente (recorte del GLB), inclinados con el peralte: el rojo en el carril 1, junto a la persona, y el celeste en el 2
  [[CENTROS[0], 'auto-frente-rojo.png'], [CENTROS[1], 'auto-frente-celeste.png']].forEach(([o, f]) => out.push(autoVista('frente', f, cx(o), cy(hAt(o)), s2, -PERALTE.curvas)));
  // la persona, parada en el apron junto al auto del carril 1
  const oP = -HW - 3.2; out.push(persona(cx(oP), cy(hAt(oP)), GENTE.alto * s2, '#f3f0fa'));
  const cc = (o1, o2, h, txt, dy) => { out.push(`<line x1="${cx(o1)}" y1="${cy(h)}" x2="${cx(o2)}" y2="${cy(h)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); if (txt) t((cx(o1) + cx(o2)) / 2, cy(h) + (dy || -8), txt, { f: F.mono, s: 16, w: 500, c: C.cota, a: 'middle' }); };
  const lbl = (x, y, s0, c0, a) => t(x, y, s0, { f: F.mono, s: 16, w: 500, c: c0 || C.texto, a: a || 'middle' });
  const guia = (x1, y1, x2, y2, c0) => out.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c0 || C.texto}" stroke-width="1"/>`);
  cc(-HW, HW, -3.4, `pista ${coma(PISTA.ancho, 1)} m (${PISTA.carriles} × ${coma(CW, 3)}), en planta`, 20);
  cc(APRON.hasta, -HW, -3.4, `apron ${coma(APRON.ancho, 0)} m`, 20);
  // la persona y la barrera: rótulos a la izquierda, con su guía
  { const hP = 16.5; const hB = 9.6; const yP = cy(hAt(oP) + GENTE.alto);
    guia(cx(oP), yP - 4, cx(oP), cy(hP) + 8); lbl(cx(oP) - 6, cy(hP), `persona ${coma(GENTE.alto, 2)} m (×${coma(ESCALA_HUMANA.factor, 1)})`, C.texto, 'start');
    // la barrera: rótulo en dos líneas a la izquierda de la guía de la persona (sin cruzarse)
    guia(cx((BARRERA.desde + BARRERA.hasta) / 2), cy(BARRERA.alto) - 3, cx((BARRERA.desde + BARRERA.hasta) / 2), cy(hB - 1.4) + 8, C.cota);
    lbl(cx(oP) - 12, cy(hB + 0.2), 'barrera', C.cota, 'end'); lbl(cx(oP) - 12, cy(hB - 1.4), `${coma(BARRERA.alto, 1)} × ${coma(BARRERA.grueso, 1)} m`, C.cota, 'end'); }
  t(cx(oIzq) + 4, cy(0) + 24, 'pasto (nivel 0)', { s: 16, w: 600, c: C.suave });
  // las alturas del borde de afuera, del muro, el letrero y la reja
  out.push(`<line x1="${cx(HW)}" y1="${cy(0)}" x2="${cx(HW)}" y2="${cy(ALTO_CURVA)}" stroke="${C.cota}" stroke-width="1.4" stroke-dasharray="4 3"/>`);
  lbl(cx(HW) + 10, cy(ALTO_CURVA / 2) - 4, `borde exterior: ${coma(ALTO_CURVA, 1)} m`, C.cota, 'start'); lbl(cx(HW) + 10, cy(ALTO_CURVA / 2) + 18, 'sobre el pasto (apoyo del muro)', C.cota, 'start');
  const xr = cx(MURO.desde) - 70;
  guia(cx(REJA.distancia) - 2, cy(hw0 + REJA.hastaAlto) + 2, xr + 4, cy(hw0 + REJA.hastaAlto + 2) + 6, '#c9cdd6'); lbl(xr, cy(hw0 + REJA.hastaAlto + 2), `reja ${coma(REJA.hastaAlto, 1)} m`, '#c9cdd6', 'end');
  guia(cx(LETREROS.distancia) + 2, cy(hw0 + LETREROS.centroAlto), xr + 4, cy(hw0 + MURO.alto + 5.2) + 6, C.moradoClaro); lbl(xr, cy(hw0 + MURO.alto + 5.2), `letrero ${coma(LETREROS.alto, 2)} m, pintado en el muro`, C.moradoClaro, 'end');
  guia(cx(MURO.desde), cy(hw0 + MURO.alto / 2), xr + 4, cy(hw0 + MURO.alto + 2.6) + 6); lbl(xr, cy(hw0 + MURO.alto + 2.6), `muro ${coma(MURO.alto, 2)} × ${coma(MURO.grueso, 2)} m`, C.texto, 'end');
  cc(T0, back, hw0 - 1.4, `tribuna: ${rows} filas de ${coma(TRIBUNAS.profundidadFila, 3)} m (${TRIBUNAS.filas.rectaMeta} en la meta)`, 22);
  t(cx(back) - 4, cy(arribaTrib) - 14, `público sentado ${coma(GENTE.sentada, 2)} m`, { s: 16, w: 600, c: C.suave, a: 'end' }); }
// el muro ampliado, a escala
{ const MX0 = PX0 + CW2 + 20; const MW = DW - CW2 - 20; out.push(`<rect x="${MX0}" y="${BY}" width="${MW}" height="${BH}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(MX0 + 24, BY + 42, 'EL MURO EXTERIOR, AMPLIADO', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  const s4 = Math.floor(Math.min((MW - 230) / (3 * LETREROS.cada + 1), 300 / REJA.hastaAlto) * 10) / 10; t(MX0 + MW - 24, BY + 40, `a escala · 1 m = ${coma(s4, 1)} px · desde la pista`, { s: 16, w: 500, c: C.suave, a: 'end' });
  const x0 = MX0 + 40; const gy = BY + 380; const mx = (m) => +(x0 + m * s4).toFixed(1); const my = (h) => +(gy - h * s4).toFixed(1); const largo = 3 * LETREROS.cada + 1;
  out.push(`<rect x="${mx(0)}" y="${gy}" width="${largo * s4}" height="10" fill="#5d606b"/>`);
  out.push(`<rect x="${mx(0)}" y="${my(MURO.alto)}" width="${largo * s4}" height="${MURO.alto * s4}" fill="#c8ccd2"/>`);
  for (let p = 0; p <= largo; p += REJA.postesCada) out.push(`<rect x="${mx(p) - 3}" y="${my(REJA.hastaAlto)}" width="6" height="${(REJA.hastaAlto - MURO.alto) * s4}" fill="#8a8f99"/>`);
  for (let h = MURO.alto + 0.5 * ESCALA_HUMANA.factor; h < REJA.hastaAlto - 0.01; h += 0.5 * ESCALA_HUMANA.factor) out.push(`<line x1="${mx(0)}" y1="${my(h)}" x2="${mx(largo)}" y2="${my(h)}" stroke="#8a8f99" stroke-width="1" stroke-dasharray="3 5" opacity=".6"/>`);
  out.push(`<line x1="${mx(0)}" y1="${my(REJA.hastaAlto)}" x2="${mx(largo)}" y2="${my(REJA.hastaAlto)}" stroke="#8a8f99" stroke-width="3"/>`);
  LETREROS.textos.forEach((tx, i) => { const a = 0.4 + i * LETREROS.cada; const c = LETREROS.colores[i]; const fondo = colLet(i, 'kennedy');
    out.push(`<rect x="${mx(a)}" y="${my(LETREROS.centroAlto + LETREROS.alto / 2)}" width="${LETREROS.ancho * s4}" height="${LETREROS.alto * s4}" fill="${fondo}" stroke="#0c0b12" stroke-width="2"/>`);
    const txt = (tx === '{local}' ? LETREROS.locales.kennedy : tx).toUpperCase(); const fz = Math.min(36, Math.floor((LETREROS.ancho * s4 - 24) / (txt.length * 0.5))); t(mx(a + LETREROS.ancho / 2), my(LETREROS.centroAlto) + fz * 0.36, txt, { f: F.titulo, s: fz, w: 900, c: c.letra, a: 'middle' }); });
  // cotas
  const ch = (x, h0, h1, txt) => { out.push(`<line x1="${x}" y1="${my(h0)}" x2="${x}" y2="${my(h1)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); t(x + 10, (my(h0) + my(h1)) / 2 + 6, txt, { f: F.mono, s: 16, w: 500, c: C.cota }); };
  ch(mx(largo) + 24, 0, MURO.alto, `muro ${coma(MURO.alto, 2)} m`); { const xl = mx(0) - 24; out.push(`<line x1="${xl}" y1="${my(0)}" x2="${xl}" y2="${my(REJA.hastaAlto)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`); t(xl - 6, my(REJA.hastaAlto) - 14, `reja ${coma(REJA.hastaAlto, 1)} m (total)`, { f: F.mono, s: 16, w: 500, c: C.cota }); } // la reja, de 0 a su alto total (va encima del muro)
  out.push(`<line x1="${mx(0.4)}" y1="${gy + 30}" x2="${mx(0.4 + LETREROS.ancho)}" y2="${gy + 30}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`);
  t(mx(0.4 + LETREROS.ancho / 2), gy + 54, `letrero ${coma(LETREROS.ancho, 1)} × ${coma(LETREROS.alto, 2)} m`, { f: F.mono, s: 16, w: 500, c: C.cota, a: 'middle' });
  out.push(`<line x1="${mx(0.4)}" y1="${gy + 70}" x2="${mx(0.4 + LETREROS.cada)}" y2="${gy + 70}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#flecha)" marker-end="url(#flecha)"/>`);
  t(mx(0.4 + LETREROS.cada / 2), gy + 94, `uno cada ${coma(LETREROS.cada, 1)} m`, { f: F.mono, s: 16, w: 500, c: C.cota, a: 'middle' });
  // el letrero del local, según el local
  { const x = mx(0.4 + LETREROS.cada) + 60; const y = gy + 40; t(x, y - 2, 'El del medio dice el local de la sala abierta, en su color:', { s: 16, w: 600, c: C.suave });
    Object.keys(COLOR_LOCAL).forEach((k, i) => { const xx = x + i * 200; out.push(`<rect x="${xx}" y="${y + 14}" width="188" height="40" fill="${COLOR_LOCAL[k]}" stroke="#0c0b12"/>`); t(xx + 94, y + 42, LETREROS.locales[k].toUpperCase(), { f: F.titulo, s: 20, w: 900, c: '#fff', a: 'middle' }); }); } }

// --- abajo, fila 2: cámaras y escala ---
const B2 = BY + BH + 20; const B2H = 470;
{ out.push(`<rect x="${PX0}" y="${B2}" width="${PW}" height="${B2H}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(PX0 + 24, B2 + 42, 'CÁMARAS', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  t(PX0 + PW - 24, B2 + 40, 'alto sobre el suelo donde se apoya (en la curva, el borde exterior está a ' + coma(ALTO_CURVA, 1) + ' m del pasto)', { s: 16, w: 500, c: C.suave, a: 'end' });
  const mira = { dron: 'sobre el centro, fijo mirando abajo: el óvalo entero con los 5 autos', frente: 'poste en la curva 1; ve los autos enteros de la meta a 100 m', costado: 'detrás de la tribuna opuesta; ve los autos enteros, por encima del público', atras: 'con el auto, más alta que él; ve el auto entero y la pista', abordo: 'bajo los ojos del conejo y 1,0 m detrás, como el FF1600 de Cote; mira adelante', meta: 'detrás de la tribuna principal; la meta a lo ancho, con los autos enteros' };
  CAMARAS.forEach((c, i) => { const col = i < 3 ? 0 : 1; const x = PX0 + 24 + col * 920; const y = B2 + 100 + (i % 3) * 118;
    out.push(`<circle cx="${x + 18}" cy="${y}" r="17" fill="${C.oro}"/>`); t(x + 18, y + 8, String(i + 1), { f: F.titulo, s: 22, w: 900, c: '#0c0b12', a: 'middle' });
    t(x + 50, y + 8, c.nombre.toUpperCase(), { f: F.titulo, s: 26, w: 900, ls: 1 });
    const alto = c.alto == null ? 'alto: por definir' : c.x != null ? `${coma(c.alto)} m de alto${c.apoyo ? ` (apoyo a ${coma(c.apoyo, 1)} m)` : ''}` : `${coma(c.atras, 1)} m detrás · ${coma(c.alto, 1)} m sobre la pista`;
    t(x + 50, y + 38, c.id === 'abordo' ? `${coma(c.alto, 2)} m sobre la pista · lente ${c.fovH}° horizontal · horizonte ${Math.round(c.horizonte * 100)} %` : `${alto} · lente ${c.fov}°`, { f: F.mono, s: 16, w: 500 }); t(x + 50, y + 64, mira[c.id], { s: 16, w: 500, c: C.suave }); }); }
{ const bx0 = SX; const bw = 610; out.push(`<rect x="${bx0}" y="${B2}" width="${bw}" height="${B2H}" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
  t(bx0 + 24, B2 + 42, 'ESCALA: AUTO Y PERSONA', { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 });
  // el auto aprobado de lado (recorte del GLB, fondo transparente) y una persona a la escala humana, parada junto a él
  const s3 = Math.floor(Math.min((bw - 250) / AUTO.largo, 290 / AUTO.alto) * 10) / 10; const gy = B2 + 405; const ax = bx0 + 44 + (AUTO.recortes.vistas.lado.ancho / 2) * s3;
  out.push(`<line x1="${bx0 + 24}" y1="${gy}" x2="${bx0 + bw - 24}" y2="${gy}" stroke="#5d606b" stroke-width="3"/>`);
  out.push(autoVista('lado', 'auto-lado-rojo.png', ax, gy, s3));
  const px = ax + (AUTO.recortes.vistas.lado.ancho / 2) * s3 + 2.6 * s3; out.push(persona(px, gy, GENTE.alto * s3, '#f3f0fa'));
  // las alturas, con su cota
  const ch3 = (x, h, txt, a) => { out.push(`<line data-cota-alto="${h}" x1="${x}" y1="${gy}" x2="${x}" y2="${(gy - h * s3).toFixed(2)}" stroke="${C.cota}" stroke-width="1.6" marker-start="url(#punta)" marker-end="url(#punta)"/>`); // la punta de la flecha justo en el suelo y en la punta de la oreja o la cabeza
    t(x + (a === 'end' ? -8 : 8), gy - (h * s3) / 2 + 6, txt, { f: F.mono, s: 16, w: 500, c: C.cota, a: a || 'start' }); };
  ch3(px + 0.32 * GENTE.alto * s3 + 6, GENTE.alto, `${coma(GENTE.alto, 2)} m`); ch3(bx0 + 30, AUTO.alto, `${coma(AUTO.alto, 2)} m`, "start");
  t(ax, gy + 34, `auto ${coma(AUTO.largo, 2)} × ${coma(AUTO.ancho, 2)} m · conejo ${coma(CONEJO.altoConOrejas, 2)} m`, { s: 16, w: 600, c: C.suave, a: 'middle' });
  t(px, gy + 34, `persona ×${coma(ESCALA_HUMANA.factor, 1)}`, { s: 16, w: 600, c: C.suave, a: 'middle' });
  t(bx0 + 24, B2 + 78, `El auto aprobado (GLB) a ${coma(AUTO.anchoEnCarril, 1)} carril de ancho, junto a una persona a la escala`, { s: 16, w: 500, c: C.suave });
  t(bx0 + 24, B2 + 100, `humana (×${coma(ESCALA_HUMANA.factor, 1)}: ${coma(GENTE.alto, 2)} m; Cote, 22 dic: el punto medio). 1 m = ${coma(s3, 1)} px.`, { s: 16, w: 500, c: C.suave }); }
const H0 = B2 + B2H + 30;
out[out.indexOf('@@SVG@@')] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}">`;
out[out.indexOf('@@PASTO@@')] = `<pattern id="pasto" patternUnits="userSpaceOnUse" x="${X(0)}" y="0" width="${L(16)}" height="10"><rect width="${L(8)}" height="10" fill="${C.pasto1}"/><rect x="${L(8)}" width="${L(8)}" height="10" fill="${C.pasto2}"/></pattern>`;
out[out.indexOf('@@CUADROS@@')] = `<pattern id="cuadros" patternUnits="userSpaceOnUse" x="${X(-0.65)}" y="${Y(CL.semiY - HW)}" width="${L(1.3)}" height="${L(1.3)}"><rect width="${L(1.3)}" height="${L(1.3)}" fill="#fff"/><rect width="${L(0.65)}" height="${L(0.65)}" fill="#111"/><rect x="${L(0.65)}" y="${L(0.65)}" width="${L(0.65)}" height="${L(0.65)}" fill="#111"/></pattern>`;
out[out.indexOf('@@DEFS@@')] = defsExtra.join('\n');
out[out.indexOf('@@FONDO@@')] = `<rect width="${W0}" height="${H0}" fill="${C.fondo}"/>`;
out.push('</svg>');
const SVG = out.join('\n') + '\n';

// ---------- 9. Lo que decide el consejo (aparte del plano) ----------
const oc = []; const tc = hacerT(oc); const WC = 1600; const HC = 480;
oc.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WC} ${HC}" width="${WC}" height="${HC}">`);
oc.push('<title>Grand Prix KRB: lo que decide el consejo</title>'); oc.push(FUENTES);
oc.push(`<rect width="${WC}" height="${HC}" fill="${C.fondo}"/><rect width="${WC}" height="8" fill="${C.oro}"/>`);
tc(40, 84, 'GRAND PRIX KRB · PARA EL CONSEJO', { f: F.titulo, s: 54, w: 900, c: C.oro, ls: 1 });
tc(40, 120, 'Nada abierto: el plano maestro no deja nada por decidir (public/gp-plano.json: consejo vacío). Lo último decidido:', { s: 20, w: 500, c: C.suave });
{ const y0 = 160; const items = [
    ['DECIDIDO · CONEJO Y AUTO', [`el conejo sentado mide ${coma(DATOS.decididos.conejoSobreAuto.medido, 3)} largos del auto (${coma(CONEJO.altoConOrejas, 2)} m con orejas): la proporción del modelo aprobado`, 'Code 0, 22 dic: Cote aprobó ese modelo y esa matriz', 'y pidió escalar «sin deformar el modelo aprobado»']],
  ];
  items.forEach(([tit, lns], i) => { const x0 = 40 + i * 770; oc.push(`<rect x="${x0}" y="${y0}" width="${WC - 80}" height="270" rx="14" fill="${C.panel}" stroke="${C.borde}"/>`);
    tc(x0 + 24, y0 + 48, tit, { f: F.titulo, s: 30, w: 900, c: C.oro, ls: 1 }); lns.forEach((s0, j) => tc(x0 + 24, y0 + 100 + j * 38, s0, { s: 18, w: 600 })); }); }
oc.push('</svg>');
const SVG_CONSEJO = oc.join('\n') + '\n';

// ---------- 10. Escribir ----------
fs.writeFileSync(path.join(RAIZ, 'public/gp-plano.json'), JSON.stringify(DATOS, null, 1) + '\n');
fs.writeFileSync(path.join(RAIZ, 'docs/gran-premio-plano.svg'), SVG);
fs.writeFileSync(path.join(RAIZ, 'docs/gran-premio-plano-consejo.svg'), SVG_CONSEJO);
const lector = path.join(RAIZ, 'public/gp-plano.js'); const src = fs.readFileSync(lector, 'utf8');
const A = '// --- los datos (los escribe scripts/gp-plano/generar.js: no editar a mano) ---'; const B = '// --- fin de los datos ---';
const i0 = src.indexOf(A); const i1 = src.indexOf(B); if (i0 < 0 || i1 < 0) throw new Error('faltan las marcas de los datos en public/gp-plano.js');
fs.writeFileSync(lector, src.slice(0, i0 + A.length) + '\n  var DATOS = ' + JSON.stringify(DATOS) + ';\n  ' + src.slice(i1));
console.log(JSON.stringify({ vuelta: r3(VUELTA), ancho: PISTA.ancho, rectaLarga: r3(rectaLarga), rectaCorta: r3(rectaCorta), radio: r3(CL.radio), H0, alturas: ALTURAS, parrilla: GRID_D }));
