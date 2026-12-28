// El motor nuevo del Grand Prix (26 dic: el de /gps, gps/gp-sintap.js, también en vivo)
// Grand Prix sin tap (22 dic): las cuentas puras del diseño único (docs/gran-premio-sin-tap.md), aparte de carrera.js para
// probarlas solas (test/api/carrera-gpsintap.test.js). Decisiones de Cote por Code 0: se quita el tap; práctica → vuelta
// rápida simultánea → parrilla → carreras; desafíos del público; el público ayuda con turbos.

// ---------- Tiempos ----------
const PRACT_MS = Number(process.env.CARRERA_PRACT_MS) || 60000; // la práctica: 60 s (más corta solo en las pruebas)
const PRUEBA_MS = Math.round(PRACT_MS / 2); // el turbo de prueba del piloto, desde la mitad de la práctica (30 s)
const CLAS_TOPE_MIN = Number(process.env.CARRERA_CLAS_TOPE_MS) || 25000; // tope de la vuelta lanzada: 2 × la más rápida, mínimo 25 s
const CLAS_MAX = Number(process.env.CARRERA_CLAS_MAX_MS) || 90000; // por si nadie completa la vuelta (el animador también la puede cortar)
const PARRILLA_MS = 15000;
const CORTE_MS = 300; const CORTE_PEN = 1000; const CORTE_LAT = -1.1; const CORTE_K = 0.3; // corte de pista: lat < -1,1 en curva > 0,3 s = +1 s
const LAZOS = 10; // lazos de cronometraje por vuelta

// ---------- Desafíos del público ----------
const DES_TIPOS = ['semaforo', 'rueda', 'curva', 'marcha', 'conos', 'bandera'];
const DES_NOMBRE = { semaforo: 'Semáforo de largada', rueda: 'Cambio de rueda en boxes', curva: 'Sigue la curva', marcha: 'Cambio de marcha', conos: 'Los conos', bandera: 'Atrapa la bandera a cuadros', caravana: 'La caravana del conejo' };
const DES_AVISO = 1500; const DES_JUEGO = 4000; const DES_VENTANA = Number(process.env.CARRERA_DES_VENTANA_MS) || 8000; // el POST se acepta hasta at + 8 s (más corto solo en las pruebas)
const DES_ANTES = Number(process.env.CARRERA_DES_ANTES_MS) || 3000; // el aviso sale al menos 3 s antes (más corto solo en las pruebas)
const DES_CICLO_MS = Number(process.env.CARRERA_DES_CICLO_MS) || 0; // solo en las pruebas: el ciclo entre desafíos en ms (en el sitio, gpDesSeg del panel)
const DES_PCT = 25; // cada desafío suma valor/100 × 25 % de batería
const CAR_PRACT = Number(process.env.CARRERA_CARAVANA_MS) || 20000; const CAR_CARRERA = Math.round(CAR_PRACT * 0.75); // 20 s en la práctica, 15 s en la vuelta 2
const CAR_VALE = 3; // la caravana vale como 3 desafíos
const PRACT_BAT_MAX = 50; // lo cargado en la práctica pasa a la carrera hasta 50 %
const MEJORES = 8; // el puntaje personal: la suma de sus 8 mejores

// Baraja de los 6 sin repetir hasta que salgan todos
// Solo para las pruebas: CARRERA_DES_ORDEN=rueda,bandera fija el orden de los desafíos (en el show va barajado)
const DES_ORDEN = String(process.env.CARRERA_DES_ORDEN || '').split(',').filter((t) => DES_TIPOS.indexOf(t) >= 0);
const baraja = (deck, rnd = Math.random) => {
  if (!deck.length && DES_ORDEN.length) deck.push(...DES_ORDEN);
  if (!deck.length) { const a = DES_TIPOS.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } deck.push(...a); }
  return deck.shift();
};
// El valor del equipo en un desafío: el promedio de la mitad mejor de sus jugadores activos (los que mandaron algo en los
// últimos 2 desafíos); un activo que no mandó en este cuenta 0. Sin activos: 0.
const mitadMejor = (pts) => {
  const a = pts.map((x) => Math.max(0, Math.min(100, Number(x) || 0))).sort((x, y) => y - x); if (!a.length) return 0;
  const k = Math.ceil(a.length / 2); let s = 0; for (let i = 0; i < k; i++) s += a[i];
  return Math.round((s / k) * 10) / 10;
};
const cargaDe = (valor, vale = 1) => (Math.max(0, Math.min(100, valor)) / 100) * DES_PCT * vale; // % de batería
const sumaMejores = (list) => list.slice().sort((a, b) => b - a).slice(0, MEJORES).reduce((s, x) => s + x, 0);
// El puntaje que manda un celular: 0 a 100, entero; la reacción de menos de 100 ms en el semáforo vale 0 (adivinó)
const ptsOk = (tipo, pts, ms) => {
  let p = Math.round(Number(pts)); if (!Number.isFinite(p)) return null;
  p = Math.max(0, Math.min(100, p));
  if (tipo === 'semaforo' && ms != null && Number.isFinite(Number(ms)) && Number(ms) < 100) p = 0;
  return p;
};

// ---------- Cronometraje ----------
// La hora en que se cruzó `thr` entre dos lecturas (tA, dA) → (tB, dB), interpolada al milisegundo
const cruce = (tA, dA, tB, dB, thr) => (dB === dA ? tB : Math.round(tA + ((thr - dA) / (dB - dA)) * (tB - tA)));
// Los lazos cruzados en un tramo: devuelve [[i, t]] para cada i con i·(lap/10) en (dA, dB], i ≥ 0
const lazos = (tA, dA, tB, dB, lap) => {
  const L = lap / LAZOS; const out = []; if (!(dB > dA)) return out;
  for (let i = Math.max(0, Math.floor(dA / L) + 1); i * L <= dB; i++) out.push([i, cruce(tA, dA, tB, dB, i * L)]);
  return out;
};
// El orden de la clasificación: los que completaron la vuelta por tiempo (con los cortes), empate: menos cortes, luego la
// mejor vuelta de la práctica; después los que no llegaron, por distancia
const clasOrden = (cars) => cars.slice().sort((a, b) => {
  const ta = a.t != null; const tb = b.t != null;
  if (ta !== tb) return ta ? -1 : 1;
  if (ta) return (a.t - b.t) || ((a.cuts || 0) - (b.cuts || 0)) || ((a.prac || Infinity) - (b.prac || Infinity)) || (a.horse - b.horse);
  return (b.d - a.d) || (a.horse - b.horse);
}).map((x) => x.horse);
const clasTope = (best) => Math.max(CLAS_TOPE_MIN, best ? 2 * best : 0);
// La parrilla de 2 filas, como la Fórmula 1, en los carriles (Cote, 22 dic: 4 carriles; «se adelanta por carriles»): la pole
// en el carril 2 (el de adentro de los dos del medio); el 2.º en el carril 3, y así alternado.
// /gps (Cote por Code 0, 22 dic: «la grilla de largada nunca está sobre la meta; tiene que estar. Y tiene que haber más
// espacio entre los autos… Guíense con Mario Kart»; y después: «¿Por qué pegada a la meta? Nunca es pegada a la meta»): la
// parrilla en la recta de la meta, antes de la línea, con el cajón de la pole 1,25 largos detrás de ella (PARR_HUECO), como
// en un circuito, y cada puesto 1,75 largos detrás del anterior (los del mismo lado, a 3,5 largos). Los mismos números en el
// plano (gp-plano.json, parrilla) y en el tablero 2D: es la misma parrilla
const { GP_LARGO, gpCarrilLat, GP_META_F } = require('./gp-fisica.js');
const PARR_CARRILES = [1, 2]; // los carriles de las 2 filas (0 = el de adentro)
const PARR_HUECO = 1.25; const PARR_ENTRE = 1.75; // en largos de auto
const PARR_POLE = -Math.round(GP_LARGO * (0.5 + PARR_HUECO) * 100) / 100; const PARR_PASO = Math.round(GP_LARGO * PARR_ENTRE * 100) / 100;
const parrilla = (order) => order.map((h, i) => ({ horse: h, pos: i + 1, adv: Math.round((PARR_POLE - PARR_PASO * i) * 100) / 100, lat: gpCarrilLat(PARR_CARRILES[i % 2]) }));
// /gps ronda 7 (Code 0, 22 dic: «En un circuito real toda la parrilla está en la recta»): la línea va GP_META_M (66 m) más
// adelante del centro de la recta (gp-fisica.js) y los 5 cajones, de la pole (1,25 largos detrás) al P5, quedan en la recta,
// sin curva y en el peralte plano de 3° (antes el P5 quedaba en la salida de la curva 4, con peralte)
// La vuelta lanzada: largan parados en el lado angosto, antes de la curva 4, un cuarto de vuelta antes del centro de la recta
// (el mismo lugar de antes de correr la línea: un cuarto de vuelta más lo que se corrió la meta), cada uno en su carril
// cada uno en su carril (4 carriles; el 5.º comparte, son fantasmas) y uno detrás de otro, clasSep toques (en la vuelta de
// 250 toques, 12,5: casi 4 largos de auto, unos 0,8 s a fondo) para que se vean los 5 y no larguen encimados (Code 0, 22 dic).
// El tiempo corre desde que cada uno cruza la meta, así que la separación no cambia la vuelta lanzada.
const clasSep = (lap) => Math.round(Math.min(GP_LARGO * 5, lap / 20) * 100) / 100;
const clasSalida = (lap, horse, i) => ({ adv: -Math.round((lap / 4 + lap * GP_META_F + (i || 0) * clasSep(lap)) * 100) / 100, lat: gpCarrilLat(horse) });
// La clasificación en vivo (Cote, 27 dic: «las prácticas y la clasificación tienen que ser desde la grilla de largada»; después
// precisó: «la clasificación deberían partir los cinco autos pegados uno al lado del otro en la línea de meta»): los n autos
// parados uno al lado del otro con la nariz en la línea (el centro medio largo detrás), centrados en el ancho de la pista y a
// 0,4 de lado entre uno y otro (CLAS_LAT_PASO: los 5 de muro a muro, ±0,8 con el muro a 0,86; con menos, el auto dibujado en la
// tele, más ancho que el del choque, quedaba corrido hacia atrás). El tiempo corre desde que cada uno cruza la línea.
// (clasSalida, la vuelta lanzada de antes, queda para /gps.)
const CLAS_LAT_PASO = 0.4;
const clasLinea = (n, i) => ({ adv: -Math.round((GP_LARGO / 2) * 100) / 100, lat: Math.round(((i || 0) - (Math.max(1, n) - 1) / 2) * CLAS_LAT_PASO * 1000) / 1000 });
// El gesto del turbo: los dos pulgares a la vez (menos de 0,2 s de diferencia) y apretados 0,15 s
const gestoOk = (dt, hold) => Number.isFinite(Number(dt)) && Number.isFinite(Number(hold)) && Math.abs(Number(dt)) <= 200 && Number(hold) >= 150;

module.exports = {
  PRACT_MS, PRUEBA_MS, CLAS_TOPE_MIN, CLAS_MAX, PARRILLA_MS, CORTE_MS, CORTE_PEN, CORTE_LAT, CORTE_K, LAZOS,
  DES_TIPOS, DES_NOMBRE, DES_AVISO, DES_JUEGO, DES_VENTANA, DES_ANTES, DES_CICLO_MS, DES_PCT, CAR_PRACT, CAR_CARRERA, CAR_VALE, PRACT_BAT_MAX, MEJORES,
  baraja, mitadMejor, cargaDe, sumaMejores, ptsOk, cruce, lazos, clasOrden, clasTope, parrilla, clasSalida, clasSep, clasLinea, CLAS_LAT_PASO, gestoOk, PARR_CARRILES, PARR_POLE, PARR_PASO, PARR_HUECO, PARR_ENTRE,
};
