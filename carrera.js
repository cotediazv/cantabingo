// El Grand Prix en vivo con el motor nuevo de /gps (26 dic, Cote: «Todos los arreglos que hemos hecho tienen que quedar
// puestos en el Grand Prix»): el motor de gps/carrera.js con lo que solo tiene el juego en vivo (las 3 carreras, menos
// pilotos, «Quitar», volver a sortear). Los momentos de luces llegan por el parámetro `momento` (momentos.js).
// «El Gran Premio» (antes «La carrera de caballos») — VERSIÓN DE PRUEBA (pedido de Cote, 12 dic, por Duet: «Arma el juego»).
// Lo que definió Cote:
//   1) 5 pilotos suben al escenario, uno por equipo (N°1 a N°5, cada uno con su color); cada uno corre su auto de
//      Fórmula 1 tocando su celular lo más rápido que pueda, y en la pantalla se ve cómo avanza cada auto.
//   2) Carreras eliminatorias: en cada carrera sale el último (5 → 4 → 3 → final de 2). Sin reloj: gana el primero que
//      llega a la meta (Cote: «Debería ser el primero que llega a la meta el que gana»).
//   3) El público: todos parten con 0 puntos (Cote, 12 dic: «todos deberían partir con cero puntos») y eligen uno de los 5 equipos; se puede cambiar de equipo entre carreras
//      (Cote: «Se puede cambiar de equipo»). Durante la carrera tocan su celular y le dan potencia a su piloto: «la
//      barra», hasta un 25 % entre todos los del equipo (con 10 o con 100 personas el máximo es el mismo: en un equipo
//      chico, cada persona pesa más).
//   4) Los puntos por lugar (Cote: «primer lugar, segundo y tercero en la primera… primer lugar, segundo y tercero en la
//      segunda carrera. Primer lugar y segundo lugar en la tercera carrera. Y solo primer lugar en la última»; la tabla,
//      propuesta por Duet, con el «Sí» de Cote): carrera 1: 300, 200, 100; carrera 2: 400, 250, 100; carrera 3: 600, 300;
//      final: 1.000. Los recibe CADA persona del equipo y también el piloto. Si tu equipo pierde, no pierdes puntos.
//   5) Al final: gana el piloto con más puntos (siempre es el que gana la final): el podio con la copa, como en la
//      Fórmula 1 (1.º al medio, 2.º y 3.º a los lados). Después, con el botón del animador, la persona del público con
//      más puntos. Si empatan (pasa seguido: todos los del mismo equipo suman lo mismo), los empatados corren una
//      carrera de desempate desde su celular: gana el primero que llega a la meta (Cote, 12 dic: «si hay un empate entre
//      varios, se tiene que correr una carrera entre las personas que quedaron finalistas»).
//   9) Lámina «Así se juega» y reglas nuevas (Cote por Duet, 13 dic: «esta información que tenemos en la pantalla es la que
//      tiene que aparecer en el juego, aplica todo»): los pilotos NO suman puntos (solo pasan etapas hasta ganar la
//      final); el público suma en cada carrera (desde el 19 dic; antes solo con el podio final): 1.º 400 (quienes apoyaron al campeón en la final), 2.º 250 (al
//      que perdió la final) y 3.º 100 (al que quedó fuera en la carrera anterior a la final); en la 1.ª carrera largan
//      todos juntos y desde la 2.ª, en el orden en que llegaron (mejor lugar, más adelante: `largadaToques` por puesto);
//      si el público empata, «Gran Premio Final»: una carrera entre todos los empatados desde sus teléfonos.
//   8) Al terminar cada carrera, el eliminado sale a pantalla completa y después desaparece de la pista y de las
//      tarjetas; en la largada se ve claro quién parte antes por haber ganado la carrera anterior (Cote, 12 dic).
//   6) Turbo del público: los toques de cada equipo juntan para un turbo corto de su piloto (todos los equipos, no solo el
//      último; Cote, 12 dic: «el público le va dando potencia extra a los participantes… a todos, no solamente al último»).
//      Lo que hay que juntar crece con el tamaño del equipo (como la barra, que cuenta el promedio): un equipo chico no queda atrás.
//   7) Se mide en vivo cuántos toques por segundo hace cada piloto (promedio de los últimos 5 s).
// Lo que Cote no definió queda en la configuración del panel (`cfg`), con valores por defecto (ver CFG).
// En el código: cada auto sigue llamándose `horse` y la fase de elegir equipo, `bets`.
const crypto = require('crypto');

// Los 5 equipos (Cote, 12 dic: «Cada equipo tiene su color, el rojo, el celeste, el verde, el amarillo y el morado»)
const HORSES = [
  // Cada equipo se llama por su color, sin número (Cote por Duet, 13 dic: «que los corredores no tengan un número sino
  // que tengan un color… el equipo verde, el equipo rojo, el equipo morado, el equipo celeste, el equipo amarillo»)
  { name: 'Equipo Rojo', color: '#e5413a' },
  { name: 'Equipo Celeste', color: '#3fb8ea' },
  { name: 'Equipo Verde', color: '#2fb35a' },
  { name: 'Equipo Amarillo', color: '#f2c12e' },
  { name: 'Equipo Morado', color: '#9b5de5' },
];
const START = 0; // puntos con que parte cada persona (Cote, 12 dic: «todos deberían partir con cero puntos»; antes 1.000)
const RIDERS = 5; // pilotos (Cote)
const FINAL_N = 3; // la final la corren 3 pilotos (Cote por Code 0, 13 dic: «Con cinco y con un eliminado por carrera, cosa que la final la corran tres pilotos»: 5 → 4 → 3)
const CLAS_MS = Number(process.env.CARRERA_CLAS_MS) || 60000; // la clasificación del Grand Prix dura 1 minuto (más corta solo en las pruebas)
const GP_SEMAFORO_MS = Number(process.env.CARRERA_SEMAFORO_MS) || (process.env.CARRERA_COUNT_MS ? 0 : 5000); // (en las pruebas con la cuenta corta, sin el semáforo salvo que se pida) Grand Prix: las 5 luces rojas de la largada, 1 s cada una (las luces de Kennedy van con ellas)
const COUNT_MS = Number(process.env.CARRERA_COUNT_MS) || 4000; // cuenta regresiva 3, 2, 1, ¡YA! (más corta solo en las pruebas)
const SEEN_MS = 20000; // quien leyó el juego desde su celular hace menos de esto cuenta como conectado (además de la conexión en vivo)
// Inscripción de pilotos como en El Festival (Cote, 26 dic: «creo que la forma de inscripción para el Gran Premio sea igual que
// para el Festival de Karaoke»): 60 segundos (Cote, 26 dic: «Debe durar 60 segundos»; el Festival sigue en 90)
const INSC_MS = Math.max(1000, Number(process.env.CARRERA_INSC_MS) || 60000);
const DRAW_STEP_MS = 1300; // la tómbola saca un nombre cada 1,3 s, como en El Festival (vote.js)
const PILOT_MAX = 23; // toques por segundo creíbles como máximo de un piloto y del desempate (Cote por Duet, 19 dic, tras probar con el celular en la mesa y las dos manos «como un redoble de tambores» (mejor segundo 21): «yo creo que hasta 23 humanamente es posible». Antes, el mismo día, 18: «yo logré llegar a 15 taps por segundo… con los tres dedos»; «mantener el pulgar apretado y sobre eso apretar más y eso te da 25, 30, son números que son falsos… el sistema sí tiene que ahí aplicar una reducción de velocidad a algo realista»): lo que pase de 18 por segundo no cuenta (`bucket()`)
const BUCKET_MAX_S = 6; // segundos de toques que se pueden juntar (los que llegan atrasados tras un corte de señal)
const MAX_RATE = 16; // toques por segundo como máximo (Cote, 13 dic: la gente toca 10 a 12 por segundo, «algunos más»)
const WIN_MS = 2000; // ventana para medir la velocidad y la barra
const AVG_MS = 5000; // Cote: los toques por segundo de cada tarjeta son «el promedio de los últimos cinco segundos»
// La tabla de puntos por carrera (la última fila es siempre la final): puntos por lugar para cada persona del equipo
const TABLA = '400,250,100'; // Cote por Duet, 19 dic: «Cada carrera ellos suman»: el público de los equipos del podio suma en cada carrera (1.º 400, 2.º 250, 3.º 100). Antes TABLA_19DIC.
const TABLA_19DIC = '0 / 0 / 400,250,100'; // Cote, 13 dic: el público suma solo con el podio final (1.º 400, 2.º 250 y 3.º 100, los tres en la final de 3)
const TABLA_13DIC = '0 / 0 / 0,0,100 / 400,250'; // la de la final de 2 (3.º en la carrera anterior)
const TABLA_12DIC = '300,200,100 / 400,250,100 / 600,300 / 1000';
const parseTabla = (txt) => {
  const rows = String(txt || '').split('/').map((r) => r.trim().split(/[,;\s]+/).filter(Boolean).map((x) => Math.round(Number(x.replace(/\./g, '')))).filter((x) => Number.isFinite(x) && x >= 0).slice(0, RIDERS)).filter((r) => r.length);
  return rows.length ? rows.slice(0, RIDERS) : null;
};
// Lo no definido por Cote, configurable en el panel
const CFG = {
  apuestaSeg: 0, // reloj en pantalla antes de largar (0 = sin reloj: larga el animador). Desde el 13 dic la Sala reparte los equipos sola: no hay que esperar a que el público elija
  topeSeg: 0, // tope de seguridad de cada carrera en segundos (0 = sin tope: gana el primero que llega a la meta)
  metaToques: 750, // las 5 vueltas (Cote por Duet, 19 dic, tras la carrera de prueba de 27 s: «tendrían que ser 5 vueltas. Porque la velocidad está buena, está rápido»: la misma velocidad por vuelta de 450 en 3 vueltas, 150 por vuelta; a 10 toques por segundo unos 55 s, a 15 unos 40 s). Antes, el mismo día, 450 en 3 vueltas (al elegir entre 400, 500 y 600: «450»; con la base de 2,5 y el público: a 15 toques por segundo unos 24 s, a 10 unos 34 s, a 8 unos 40 s, a 6 unos 51 s). Antes, el mismo día y sin publicar, 400 («400 taps. Y libre») y 600: «aquí la idea es que haya velocidad… que no en 20 segundos terminen las tres vueltas, pero si alguien es rápido, que realmente ande rápido»; con la base de 2,5 y el público: a 10 toques por segundo unos 45 s, a 8 unos 54 s, a 6 unos 67 s). Antes 760 en toques (Cote, 13 dic: «Son tres vueltas que aproximadamente tienen que durar un minuto»): con el tope del piloto (12 toques por segundo) y la potencia del público (+15 % en promedio), 12 × 1,15 × 55 ≈ 760
  topePiloto: 0, // sin tope propio desde el 19 dic (Cote por Duet: «quitar el límite de velocidad»; queda el general de 16, que con un dedo no se alcanza). Antes 12: tope de toques por segundo del piloto (Cote, 13 dic, tras la revisión de Code 0: «12», en el teléfono y en el servidor; con dos pulgares alternados se llegaba a 16 y la carrera duraba 30 s; 0 = sin tope propio, queda el general de 16)
  baseToques: 3, // (Cote por Duet, 19 dic: «Tres»; antes, el mismo día, 2,5) velocidad base de cada auto desde su largada, en toques por segundo (Cote por Duet, 19 dic: «que tengan como una velocidad base… y ellos al momento de hacerle el tap… le puedan dar el 80 % del rendimiento, porque igual es re feo que se vea un auto parado»): a 10 toques por segundo el tap pone el 80 %
  vueltas: 3, // (Cote por Duet, 19 dic, después: «Prefiero que sean tres vueltas»; antes, el mismo día, 5: «5 vueltas»; antes 3) vueltas a la pista en esa distancia (más vueltas = los autos se ven más rápidos)
  cuerpoToques: 10, // un largo de auto = 10 toques (medida del turbo)
  barraPct: 25, // Cote: «la barra» da hasta un 25 % de potencia extra
  barraToques: 10, // toques por segundo POR PERSONA del equipo para llegar al máximo (Cote: con 10 o con 100 personas el máximo es el mismo;
  //                  13 dic: la gente toca 10 a 12 por segundo y, cansada, 8 o 9: el máximo pide tocar de verdad)
  turboToques: 40, // toques mínimos del equipo (sumando a todos) para el turbo
  turboPorPersona: 20, // y, si el equipo es grande, estos toques por cada persona del equipo
  turboCuerpos: 1.5, // lo que avanza el auto con el turbo (largos de auto)
  turboSeg: 3, // en cuánto tiempo lo avanza
  estrellaTps: 10, // la estrella como un generador (Cote por Duet, 19 dic: «si en 10 segundos tocaste 10 veces por segundo, se manda la estrella»; «tiene que ir bajando también… si baja el ritmo, también baja la carga… es como un generador… Tenéis que pedalear rápido… Si no… se mantiene ahí en 70%, 60%. 80%»): la carga sigue el ritmo de cada persona; solo con unos 10 toques por segundo llega al 100 % (en unos 10 s)
  estrellaBono: 200, // el equipo cuyo público manda más estrellas gana 200 puntos por persona, en cada carrera (Cote, 19 dic: «el equipo que mande más estrellas también tiene que ganar 200 puntos. En cada carrera»)
  estrellaToques: 70, // (antes del 19 dic en la noche: la estrella cada 70 toques; ya no se usa) la estrella del público (Cote, 19 dic: «cada 70 toques… la barrita se le va llenando… hasta que la llena con 70 toques. Y le envía una estrella. Al auto… ¡Trin! Y luego sale fuego y anda más rápido… a un 20% de la velocidad por 2 segundos»)
  estrellaPct: 20, // cuánto más rápido anda el auto con la estrella
  estrellaSeg: 2, // por cuánto tiempo (otra estrella mientras dura la alarga, no se suman)
  turbosPorCarrera: 0, // sin golpe de turbo (Cote, 13 dic: «el turbo debería ser algo permanente… saca el golpe de turbo»): queda solo la potencia del público
  desempateToques: 750, // la carrera de desempate del público: toques para dar las 3 vueltas hasta la meta, los mismos que las carreras de los pilotos y con su mismo tope de 12 por segundo (Cote, 14 dic: «Yo necesito que sea igual a las otras carreras»; con 150 cada vuelta duraba 3 a 5 s; Cote, 12 dic: «por lo menos tres vueltas»)
  ventajaSeg: 0, // antes (12 dic) el que ganó la carrera anterior partía 2 s antes; desde el 13 dic, la largada escalonada (largadaToques)
  largadaToques: 6, // Cote, 13 dic: desde la 2.ª carrera largan en el orden en que llegaron; cada puesto mejor parte estos toques más adelante
  tabla: TABLA, // los puntos por lugar de cada carrera
  // Grand Prix (Cote por Duet, 19 dic: «que pudieran manejar como que su teléfono fuera un volante»; «Pero eso es para un juego
  // B de este juego»; «Ese juego de este se llama Grand Prix»): el piloto acelera con la esquina de abajo a la derecha y frena
  // con la de abajo a la izquierda, con el celular acostado; el servidor calcula su velocidad. El público, igual que siempre.
  modo: process.env.CARRERA_MODO === 'tap' ? 'tap' : 'gp', // 'gp' (Grand Prix, con volante y pedales; el juego principal desde el 20 dic, Cote por Code 0) o 'tap' (El Gran Premio, a toques: queda como prueba)
  gpVmax: 16, // velocidad máxima del Grand Prix, en toques por segundo (la misma escala de la pista: 16 ≈ 240 km/h)
  gpAcel: 6, // lo que sube la velocidad por segundo con el acelerador a fondo (de 0 a la máxima en unos 5 s; antes 4)
  gpBatCarga: 8, // Grand Prix: segundos que tarda el público en llenar la batería de su piloto, tocando todos a 10 por segundo
  gpBatSeg: 2, // y por cuántos segundos su piloto anda al 100 %, de inmediato y solo (sin batería, al 70 %; Cote, 20 dic: «yo pedí que fuera inmediato y durara 2 segundos»)
  gpFreno: 12, // lo que baja por segundo al frenar
  gpRoce: 1.5, // lo que baja por segundo sin acelerar ni frenar
  gpDesSeg: 15, // cada cuántos segundos una pregunta de la trivia del público (el panel lo cambia). Cote, 27 dic en la noche, por Duet: «Sí, cada 15 segundos» (viendo la transmisión: «aparece una pregunta de la trivia, después desaparece y no vuelve a aparecer más»): 10 para responder + 5 de juego, también en la última vuelta. Reemplaza su «10 + 20» = 30 de ese mismo día
  cfgV: 31, // la versión de la configuración guardada: si es anterior (o no tiene), sus 25 o 30 s pasan a 15 (fixCfg)
};
// Grand Prix, la largada en dos filas como en la Fórmula 1 (lista de Cote del 20 dic, punto 5): la fila de adentro
// (la de la pole) en lat -0,4 y la de afuera en +0,4
const GP_FILA_LAT = 0.4;
// Las 500 Millas, el fin de cada carrera (Cote, 27 dic: «Tienen que cruzar por lo menos los primeros tres.» «O cuatro.»; se dejó
// en 3): cuántos tienen que cruzar la meta, y el tope de seguridad (segundos desde que cruza el primero) si el panel dice 0
const GP_FIN_N = 3; // con más de 3 autos cruzan todos menos uno (5 → 4, 4 → 3); con 3 o menos, todos (checkEnd)
const GP_KMH = 15; // 1 toque por segundo = 15 km/h en el Grand Prix (16 ≈ 240 km/h, como un Fórmula 3)
// La física del Grand Prix (velocidad, freno, curva, aspirado, trazada): gp-fisica.js, la misma del celular del piloto
const { GP_MURO_CURVA, gpPegado, gpStep, gpCurva, gpRebufo, gpTrazada, GP_REBUFO, GP_LARGO, GP_ANCHO, GP_TURBO, GP_TURBO_MS, GP_TURBO_PERF_MS, GP_MURO_CORTE, GP_MURO_CORTE_MS, GP_CHOQUE, gpContacto, gpChoque, gpChoqueBarrido, gpCarrilLat, GP_LAT_MURO, GP_LAT_MIN, GP_M, gpRollD, gpRollV, gpRollPlan, gpRollLat } = require('./gp-fisica.js');
// Grand Prix sin tap (22 dic, docs/gran-premio-sin-tap.md): las cuentas de la práctica, la vuelta lanzada, la parrilla, los
// desafíos del público y el turbo
const GX = require('./gp-sintap.js');
const LIM = { apuestaSeg: [0, 300], topeSeg: [0, 600], metaToques: [Number(process.env.CARRERA_MIN_META) || 60, 2000] /* más corta solo en las pruebas */, topePiloto: [0, 30], baseToques: [0, 10], barraPct: [0, 100], barraToques: [1, 20], vueltas: [1, 10], cuerpoToques: [1, 50], turboToques: [5, 1000], turboPorPersona: [1, 200], desempateToques: [10, 2000], turboCuerpos: [0, 10], turboSeg: [1, 10], turbosPorCarrera: [0, 5], estrellaToques: [10, 500], estrellaTps: [3, 23], estrellaBono: [0, 1000], estrellaPct: [0, 100], estrellaSeg: [0.5, 10], gpVmax: [6, 30], gpAcel: [1, 20], gpBatCarga: [2, 60], gpBatSeg: [1, 30], gpFreno: [2, 40], gpRoce: [0, 10], gpDesSeg: [10, 30], ventajaSeg: [0, 10], largadaToques: [0, 50] };

// Las clasificaciones del desempate (Cote por Duet, 19 dic: «las carreras máximo tienen que tener 8 competidores… Si hay 9…
// 4 y 5… Si hay 16, 2 de 8. Si hay 17… lo más equitativamente dividido en 3»; «tiene que ser equitativo»): de 2 carreras pasan
// los 3 primeros (final de 6), de 3 los 2 primeros (final de 6), de 4 los 2 primeros (final de 8). 5 o más carreras (33 o más
// empatados) no está definido: por ahora pasa el primero de cada una
// La carga de la batería de la estrella (Cote, 19 dic: «es como un generador»): se acerca al ritmo de la persona (a 10 por
// segundo apunta un 15 % más arriba del lleno, así lo alcanza en unos 10 s; a 7 por segundo se queda cerca del 80 %)
const STAR_TAU = Number(process.env.CARRERA_STAR_TAU) || 5000; const STAR_K = 1.15; // (más corta solo en las pruebas)
const starCharge = (ch, rate, ms, tps) => { const target = Math.min(1.5, (rate / tps) * STAR_K); return Math.max(0, ch + (target - ch) * (1 - Math.exp(-ms / STAR_TAU))); };
const TB_MAX = 8;
const tbAdv = (k) => (k === 2 ? 3 : k === 3 || k === 4 ? 2 : Math.max(1, Math.floor(TB_MAX / k)));
const tbSizes = (n) => { const k = Math.ceil(n / TB_MAX); const base = Math.floor(n / k); const extra = n % k; const out = []; for (let i = 0; i < k; i++) out.push(base + (i >= k - extra ? 1 : 0)); return out; };
// Los autos que cruzan la meta en una misma revisión (el mismo tick), en el orden en que la cruzaron: primero el que pasó
// más allá (punto 7, «que gane la foto»); si van exactamente iguales, el que ya iba adelante en la lista (`st`, ordenada).
// La hora del cruce de la meta: «now» es la revisión en que se vio pasado; pasado = toques más allá de la meta; v = toques por
// segundo. Se resta lo que tardó en recorrer lo que pasó (como mucho la revisión de 250 ms) y queda después de los que ya cruzaron.
const crucePreciso = (now, pasado, v, reach) => {
  const dt = v > 0.05 && pasado > 0 ? Math.min(250, (pasado / v) * 1000) : 0;
  let t = Math.round((now - dt) * 1000) / 1000;
  for (const r of Object.values(reach || {})) if (t <= r) t = r + 1;
  return t;
};
const cruzan = (st, meta, reach) => st.map((x, i) => ({ x, i })).filter(({ x }) => x.d >= meta && !reach[x.r.horse]).sort((a, b) => (b.x.d - a.x.d) || (a.i - b.i)).map(({ x }) => x);
module.exports = function carrera({ dir = '', onlineOf = () => [], sidOf = () => '', placeOf = () => '', roscoBusy = () => false, app, db, save, requireAdmin, fail, setStage, festejo = () => {}, findPlayer, playersOf = () => ({}), notify = () => {}, venue = () => 'frida', push = () => {}, momento = (name) => require('./momentos.js').emit(name), unaCarrera = false }) {
  const blank = (cfg) => ({ sid: sidOf(), tb3: true, r13: true, r13b: true, r13c: true, r13d: true, r13e: true, r13f: true, r19: true, r19b: true, r20g: true, r20h: true, rev: 1, gen: Date.now(), phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, team: {}, betsUntil: 0, run: null, results: [], champion: null, best: null, reveal: null, tb: null, cfg: fixCfg(cfg || {}) }); // (fixCfg completa con CFG; la guardada de antes del 27 dic pasa a una pregunta cada 25 s)
  // Juegos guardados con la versión de las apuestas: se quedan con la configuración nueva
  const fixCfg = (c) => { const o = {}; for (const k of Object.keys(CFG)) o[k] = c[k] != null ? c[k] : CFG[k]; if (!parseTabla(o.tabla)) o.tabla = TABLA; if ((Number(c.cfgV) || 0) < CFG.cfgV && (Number(c.gpDesSeg) === 25 || Number(c.gpDesSeg) === 30)) o.gpDesSeg = CFG.gpDesSeg; o.cfgV = CFG.cfgV; return o; }; // (Cote, 27 dic en la noche) la de antes, con una pregunta cada 25 o 30 s, pasa a 15
  const g = () => {
    if (!db.carrera || !db.carrera.team) db.carrera = blank(db.carrera && db.carrera.cfg);
    // Nunca un juego de otra sala (Cote, 13 dic: en Frida, al poner El Gran Premio salió unos 15 s el juego de prueba de la
    // sala simulada): si el juego guardado es de otra sala, queda uno en blanco con la misma configuración
    const cur = sidOf();
    if (cur && db.carrera.sid !== cur) { if (db.carrera.riders.length || db.carrera.results.length || db.carrera.phase !== 'lobby') db.carrera = blank(db.carrera.cfg); else db.carrera.sid = cur; }
    const s = db.carrera;
    // Una vez: el desempate guardado con el largo de antes (60 toques, una vuelta) pasa al nuevo de 3 vueltas (Cote, 12 dic)
    if (!s.tb3) { s.tb3 = true; if (s.cfg && s.cfg.desempateToques === 60) s.cfg.desempateToques = CFG.desempateToques; }
    // Una vez: el desempate guardado con 150 toques (los autos iban demasiado rápido; Cote, 14 dic) pasa al de ahora
    if (!s.tb14) { s.tb14 = true; if (s.cfg && s.cfg.desempateToques === 150) s.cfg.desempateToques = CFG.desempateToques; }
    if (!s.tb14b) { s.tb14b = true; if (s.cfg && (s.cfg.desempateToques === 150 || s.cfg.desempateToques === 480)) s.cfg.desempateToques = CFG.desempateToques; } // igual a las carreras de los pilotos
    // Una vez: las reglas del 13 dic (puntos del público solo por el podio final y largada escalonada en vez de los 2 s)
    // Una vez: carreras de un minuto a la velocidad real (Cote, 13 dic: «ideal que durara un minuto»)
    if (!s.r13c) { s.r13c = true; if (s.cfg && s.cfg.metaToques === 400) s.cfg.metaToques = CFG.metaToques; }
    // Una vez: la final de 3 pilotos (podio 400 · 250 · 100 en la final) y la carrera calibrada a un dedo (Cote por Code 0, 13 dic)
    if (!s.r13d) { s.r13d = true; if (s.cfg) { if (s.cfg.tabla === TABLA_13DIC) s.cfg.tabla = TABLA; if (s.cfg.metaToques === 720 || s.cfg.metaToques === 400) s.cfg.metaToques = 450; } }
    // Una vez: los equipos los reparte la Sala (Cote, 13 dic): ya no hay 30 s para elegir equipo; larga el animador
    // Una vez: el público suma en cada carrera (Cote por Duet, 19 dic: «Cada carrera ellos suman»)
    if (!s.r20g) { s.r20g = true; if (s.cfg && s.cfg.gpAcel === 4) s.cfg.gpAcel = CFG.gpAcel; } // Grand Prix: la largada más viva (20 dic)
    if (!s.r20h) { s.r20h = true; if (s.cfg && s.cfg.gpBatSeg === 5) s.cfg.gpBatSeg = CFG.gpBatSeg; } // Grand Prix: la batería dura 2 s (Cote, 20 dic)
    if (s.cfg && (Number(s.cfg.cfgV) || 0) < CFG.cfgV) s.cfg = fixCfg(s.cfg); // la configuración guardada de antes: una pregunta cada 30 s (fixCfg)
    if (!s.r19p) { s.r19p = true; if (s.cfg && s.cfg.tabla === TABLA_19DIC) s.cfg.tabla = TABLA; }
    if (!s.r13f) { s.r13f = true; if (s.cfg && s.cfg.apuestaSeg === 30) s.cfg.apuestaSeg = 0; }
    // Una vez: sin tope de 12, con velocidad base y carreras más cortas (Cote por Duet, 19 dic)
    // Una vez: de vuelta a 3 vueltas, con el mismo largo de 750 (Cote por Duet, 19 dic: «Prefiero que sean tres vueltas»)
    if (!s.r19v) { s.r19v = true; if (s.cfg && s.cfg.vueltas === 5) s.cfg.vueltas = CFG.vueltas; }
    if (!s.r19b) { s.r19b = true; if (s.cfg) { if (s.cfg.vueltas === 3) s.cfg.vueltas = CFG.vueltas; if (s.cfg.metaToques === 450) s.cfg.metaToques = CFG.metaToques; if (s.cfg.desempateToques === 450) s.cfg.desempateToques = CFG.desempateToques; } } // 5 vueltas de 150 (Cote por Duet, 19 dic)
    if (!s.r19) { s.r19 = true; if (s.cfg) { if (s.cfg.topePiloto === 12) s.cfg.topePiloto = 0; if (s.cfg.metaToques === 760) s.cfg.metaToques = CFG.metaToques; if (s.cfg.desempateToques === 760) s.cfg.desempateToques = CFG.desempateToques; } }
    if (!s.r13e) { s.r13e = true; if (s.cfg && (s.cfg.metaToques === 450 || s.cfg.metaToques === 720)) s.cfg.metaToques = CFG.metaToques; } // con el tope del piloto (12 por segundo) la meta pasa a 760
    // Una vez: sin golpe de turbo y la potencia del público calibrada a 10 toques por segundo (Cote, 13 dic)
    if (!s.r13b) { s.r13b = true; if (s.cfg) { s.cfg.turbosPorCarrera = 0; if (s.cfg.barraToques === 4) s.cfg.barraToques = CFG.barraToques; } }
    if (!s.r13) { s.r13 = true; if (s.cfg) { if (s.cfg.tabla === TABLA_12DIC) s.cfg.tabla = TABLA; if (s.cfg.ventajaSeg === 2) s.cfg.ventajaSeg = 0; if (s.cfg.largadaToques == null) s.cfg.largadaToques = CFG.largadaToques; } }
    return s;
  };
  const changed = () => { const s = g(); s.rev = (s.rev || 0) + 1; save(); notify(); };
  const cfgOf = (s) => ({ ...CFG, ...(s.cfg || {}) });
  const alive = (s) => s.riders.filter((r) => !r.out);
  // /gps (22 dic): una sola carrera, que es la final (nadie se elimina, sin «carrera 2»)
  const isFinalOf = (n) => unaCarrera || n <= FINAL_N; // con 3 autos (o menos) en pista es la final: nadie se elimina
  const racesOf = (n) => (unaCarrera ? 1 : Math.max(1, n - FINAL_N + 1)); // 5 pilotos: 3 carreras (5 → 4 → 3)
  // Con menos pilotos (Cote, 26 dic): el juego parte en la carrera del formato de 5 que corre ese número de autos y de ahí
  // sigue igual. Con 4, desde la segunda carrera («Carrera 2 de 3» y la final); con 3 y con 2, una sola carrera: la final
  const firstOf = (n) => racesOf(RIDERS) - racesOf(n) + 1; // 5: carrera 1 · 4: carrera 2 · 3 o 2: la final (carrera 3)
  const wallet = (s, token, name) => (s.wallets[token] ||= { name, pts: START, won: 0, taps: 0, played: false });
  const isRider = (s, token) => s.riders.some((r) => r.token === token && !r.out);
  const wasRider = (s, token) => s.riders.some((r) => r.token === token); // fue piloto en este juego (aunque lo eliminaran)
  const nf = (n) => Math.round(n).toLocaleString('es-CL');
  // Los puntos por lugar de una carrera: la última fila de la tabla es la final (con menos pilotos, se juegan las últimas)
  const rowOf = (s, race) => { if (s.dsp) return []; /* el desempate del público no da puntos */ const t = parseTabla(cfgOf(s).tabla) || parseTabla(TABLA); const races = s.races || racesOf(s.riders.length); return t[Math.max(0, Math.min(t.length - 1, t.length - races + race - 1))] || []; };

  // ---------- Los equipos, repartidos por la Sala (Cote, 13 dic) ----------
  // Antes el público elegía equipo en el celular y en Frida el GC mostró 8 minutos «0 apoyando». Ahora, en cuanto hay
  // pilotos (lobby con pilotos, `bets` y la carrera), cada persona conectada sin equipo queda en el equipo vivo con
  // MENOS gente (empate: el de menor número), así quedan parejos. Quien entra tarde queda asignado al leer el juego
  // desde su celular (también en plena carrera). La gente de un equipo eliminado se reparte al abrir la carrera siguiente.
  // Conectados: los que tienen la sala abierta en el celular (la conexión en vivo, como «Conectados»; las personas
  // virtuales de la sala simulada también) y quien leyó el juego hace poco.
  const seen = {}; // token → última lectura de /api/carrera (solo en memoria)
  const onlineSet = () => {
    const on = new Set(onlineOf()); const now = Date.now();
    for (const [t, at] of Object.entries(seen)) { if (now - at < SEEN_MS) on.add(t); else delete seen[t]; }
    return on;
  };
  const racing = (s) => (s.phase === 'race' && s.run && !s.run.done ? s.run : null);
  const canAssign = (s) => !s.dsp /* el desempate del público (27 dic): sin equipos */ && s.riders.length > 0 && (s.phase === 'lobby' || s.phase === 'bets' || !!racing(s));
  const countsOf = (s) => {
    const run = racing(s); const c = {};
    for (const r of alive(s)) c[r.horse] = 0;
    for (const [t, h] of Object.entries(run ? run.sup : s.team)) if (c[h] != null && !isRider(s, t)) c[h] += 1;
    return c;
  };
  // Deja a una persona en un equipo (el que ya tiene si sigue corriendo; si no, el más chico). Devuelve el equipo o null.
  const assignOne = (s, token, name, counts) => {
    if (!token || isRider(s, token)) return null;
    const run = racing(s); const has = run ? run.sup[token] : s.team[token];
    if (run && run.act) run.act[token] = 1; // abrió el juego: cuenta en su equipo
    if (has != null && alive(s).some((r) => r.horse === has)) return has;
    const mine = s.team[token]; // volvió a mitad de carrera: a su mismo equipo
    if (run && mine != null && alive(s).some((r) => r.horse === mine)) { run.sup[token] = mine; if (counts[mine] != null) counts[mine] += 1; return mine; }
    let best = null;
    for (const r of alive(s)) if (best == null || counts[r.horse] < counts[best]) best = r.horse; // alive va en orden: empate, el de menor número
    if (best == null) return null;
    counts[best] += 1;
    s.team[token] = best; wallet(s, token, name);
    if (run) run.sup[token] = best;
    return best;
  };
  // A todas las personas conectadas sin equipo. Devuelve true si cambió algo.
  const assignAll = (s) => {
    if (!canAssign(s)) return false;
    const pl = playersOf(); const counts = countsOf(s); let moved = false;
    for (const t of onlineSet()) {
      if (!pl[t] || isRider(s, t)) continue;
      const run = racing(s); const has = run ? run.sup[t] : s.team[t];
      if (has != null && alive(s).some((r) => r.horse === has)) continue;
      if (assignOne(s, t, pl[t].name, counts) != null) moved = true;
    }
    return moved;
  };
  // Quien abre el juego en su celular: cuenta como conectado y, si le falta equipo, queda en el más chico
  const ensure = (s, token) => {
    if (!token) return;
    const pl = playersOf()[token]; if (!pl) return;
    seen[token] = Date.now();
    if (!canAssign(s) || isRider(s, token)) return;
    const run = racing(s); const has = run ? run.sup[token] : s.team[token];
    if (run && run.act && has != null && !run.act[token]) { run.act[token] = 1; s.rev = (s.rev || 0) + 1; } // volvió a abrir el juego: vuelve a contar en su equipo
    if (has != null && alive(s).some((r) => r.horse === has)) return;
    if (assignOne(s, token, pl.name, countsOf(s)) != null) { s.rev = (s.rev || 0) + 1; save(); }
  };
  // Cada 3 s, los que se conectaron y todavía no leen el juego (para que «Lo apoyan N» no quede en 0); sin avisar a todos
  const sweep = setInterval(() => { const s = db.carrera;
    if (s && s.team && canAssign(s) && assignAll(s)) { s.rev = (s.rev || 0) + 1; save(); } }, 3000);
  if (sweep.unref) sweep.unref();

  // ---------- La carrera ----------
  // La salida de cada auto: el que ganó la carrera anterior sale `ventajaSeg` antes que los demás (run.early)
  const startOf = (run, horse) => run.start - (run.early && run.early.horse === horse ? run.early.ms : 0);
  // Roces (Cote: «que los autos se rocen cuando van pegados»): dos autos de carriles vecinos, lado a lado (menos de
  // ROCE_TAPS de diferencia) y corriendo. Se ve en la pista (se tocan y saltan chispas), sale en el relato una vez por
  // pareja y carrera, y vibra el celular de los dos pilotos. No cambia la velocidad de nadie.
  const ROCE_TAPS = 1.5; const ROCE_GAP = 7000;
  const roces = (s, now) => {
    const run = s.run; if (!run || run.done || now < run.start + 3000) return;
    run.roces = (run.roces || []).filter((x) => now - x.at < 1500);
    const by = {}; for (const r of alive(s)) by[r.horse] = { d: distOf(s, r, now), v: velOf(s, r, now) };
    for (const [k, a] of Object.entries(by)) {
      const h = Number(k); const b = by[h + 1];
      if (!b || !a.v || !b.v || Math.abs(a.d - b.d) > ROCE_TAPS) continue;
      const key = `${h}-${h + 1}`; run.roceAt ||= {}; run.roceSaid ||= {};
      if (now - (run.roceAt[key] || 0) < ROCE_GAP) continue;
      run.roceAt[key] = now; run.roces.push({ a: h, b: h + 1, at: now });
      if (!run.roceSaid[key] && now - ((run.say || {}).at || 0) > 3000) { run.roceSaid[key] = true; say(s, `¡Roce entre ${HORSES[h].name} y ${HORSES[h + 1].name}!`, now); }
    }
  };
  // La velocidad base (Cote por Duet, 19 dic): cada auto avanza solo `baseToques` por segundo desde su largada
  const baseOf = (s, run, r, t) => { if (cfgOf(s).modo === 'gp') return 0; const b = cfgOf(s).baseToques || 0; const t0 = startOf(run, r.horse); return b && t > t0 ? (b * (t - t0)) / 1000 : 0; };
  // La inercia cuando se corta la señal del piloto (Cote por Duet, 19 dic: «en esos momentos de silencio… sacar el promedio
  // de los últimos 5 segundos y darle 3 segundos más de esa velocidad promedio… y si llegan de golpe todos los golpes,
  // simplemente se le resta al promedio que ya le había aplicado»). El celular del piloto avisa cada 0,3 s aunque no
  // toque; si pasan GAP_MS sin aviso, el auto sigue hasta GHOST_MS con su promedio de los últimos 5 s (`run.r5`). Cuando
  // vuelve, a lo que trae se le resta lo que ya avanzó así (`dist += max(lo que trae, lo que ya avanzó)`).
  // La estrella: mientras dura, el auto anda un 20 % más rápido (sobre la velocidad que traía al recibirla)
  const starOf = (run, horse, t) => (((run.star || {})[horse]) || []).reduce((a, z) => a + (z.p / 100) * z.v * Math.max(0, Math.min(t, z.to) - z.from) / 1000, 0);
  const starOn = (run, horse, now) => (((run.star || {})[horse]) || []).some((z) => now >= z.from && now < z.to);
  const starBy = (run, horse, now) => { const l = (run.stars || []).filter((x) => x.horse === horse && now - x.at < 2500); return l.length ? l[l.length - 1].name : ''; };
  const GAP_MS = 800; const GHOST_MS = 3000;
  // Telemetría (Cote por Duet, 19 dic: «una carrera de prueba… en la cual ustedes puedan ir viendo la telemetría… y lo van
  // afinando»): cada aviso de cada piloto queda en `carrera-telemetria.jsonl`, junto a los datos y aparte de ellos (no se borra
  // al abrir otra sala). Sin nombres: el auto (número), la carrera y los números. Se lee en /api/carrera/telemetria.
  const TEL_FILE = dir ? require('path').join(dir, 'carrera-telemetria.jsonl') : ''; let telBuf = []; let telTimer = null;
  const tel = (o) => {
    if (!TEL_FILE) return; telBuf.push(JSON.stringify(o));
    if (!telTimer) telTimer = setTimeout(() => {
      const fs = require('fs'); const out = telBuf.join('\n') + '\n'; telBuf = []; telTimer = null;
      try { if (fs.existsSync(TEL_FILE) && fs.statSync(TEL_FILE).size > 20e6) fs.renameSync(TEL_FILE, TEL_FILE + '.1'); } catch (_) { /* sigue */ }
      fs.appendFile(TEL_FILE, out, () => {});
    }, 2000);
  };
  // Lo creíble: cada piloto junta permiso para 18 toques por segundo (hasta 6 s guardados, para los atrasados tras un corte);
  // lo que pase de eso no cuenta y tampoco vuelve a entrar después (`over`), así un truco de 25 o 30 por segundo corre a 18.
  const bucket = (box, token, n, now, t0) => {
    const b = box[token] || (box[token] = { got: 0, over: 0, al: 3, at: t0 });
    b.al = Math.min(PILOT_MAX * BUCKET_MAX_S, b.al + (Math.max(0, now - b.at) * PILOT_MAX) / 1000); b.at = now;
    const want = Math.max(0, n - b.over - b.got); const take = Math.min(want, Math.floor(b.al + 1e-9));
    b.al = Math.max(0, b.al - take); b.over += want - take; b.got += take; return take;
  };
  const ghostOf = (s, run, r, t) => {
    const at = (run.hb || {})[r.token]; const v = (run.r5 || {})[r.token]; if (!at || !v) return 0;
    const ms = Math.min(GHOST_MS, t - at - GAP_MS); return ms > 0 ? (v * ms * (1 + barraOf(s, r.horse, t) / 100)) / 1000 : 0;
  };
  // ---------- Grand Prix sin tap (22 dic, decisiones de Cote por Code 0; diseño único en docs/gran-premio-sin-tap.md) ----------
  // Se quita el tap: la batería de cada equipo la cargan los desafíos del público (ya no los toques) y con ella llena el piloto
  // activa un TURBO con los dos pulgares (+10 % por 3 s). Nunca se enciende solo (antes `batOf` lo encendía al llenarse).
  // `s.gpx`: la fase, la batería de cada equipo (0..100), la baraja de desafíos, el puntaje de cada persona y la clasificación.
  const GP_MED = { carriles: GP_M.carriles, ancho: GP_ANCHO, largo: GP_LARGO, latMuro: GP_LAT_MURO, autoM: [GP_M.auto, GP_M.autoAncho] };
  const gx = (s) => s.gpx || (s.gpx = { fase: '', bat: {}, deck: [], dp: {}, dpAll: {}, act: {}, pausa: false, n: 0, prac: null, clas: null, pole: null, des: null, desR: null, carDone: {} });
  const isGp = (s) => cfgOf(s).modo === 'gp';
  const lapOf = (s) => cfgOf(s).metaToques / Math.max(1, Math.round(cfgOf(s).vueltas || 1)); // el largo de una vuelta (toques)
  const kindOf = (run) => (run && run.kind) || 'race'; // 'prac' (práctica), 'clas' (vuelta lanzada) o 'race'
  const corto = (h) => HORSES[h].name.replace(/^Equipo /, ''); // «Rojo»
  const turOf = (run, horse) => (run && run.tu ? run.tu[horse] : null); // el turbo del piloto: { from, to, k: '' | 'perfecto' | 'perdido' }
  const batOn = (run, horse, t) => { const x = turOf(run, horse); return !!x && x.k !== 'perdido' && t >= x.from && t < x.to; };
  // La batería del equipo (c: 0..1), hasta cuándo va con turbo (on, ms) y cuántos turbos usó en esta carrera (n)
  const batOf = (s, horse, now) => { const run = s.run; const t = turOf(run, horse); return { c: Math.min(100, gx(s).bat[horse] || 0) / 100, on: t && t.k !== 'perdido' && now < t.to ? t.to : 0, n: run && run.tun ? run.tun[horse] || 0 : 0 }; };
  // Cuánto de la velocidad máxima puede usar: 100 % (sin el 70 % de antes); el turbo suma 10 % y el aspirado hasta 6 %
  const gpMult = (run, r, g0, t) => (batOn(run, r.horse, t) ? 1 + GP_TURBO : 1) * (1 + GP_REBUFO * (g0.dk || 0));
  // Un tramo del auto desde su último aviso hasta `t`, con lo último que mandó su celular (hasta 1,5 s; después suelta el
  // acelerador): la velocidad al final y lo que avanzó, con la trazada (adentro en la curva avanza más) y la salida perfecta
  const gpSeg = (s, run, r, g0, t) => {
    const ms = t - g0.at; if (ms <= 0) return { v: g0.v, d: 0 };
    const c = cfgOf(s); const m = gpMult(run, r, g0, g0.at); const th = g0.at < (g0.nt || 0) ? 0 : g0.th;
    const d0 = (run.adv[r.horse] || 0) + (run.dist[r.token] || 0); const kk = gpCurva((d0 / c.metaToques) * Math.max(1, Math.round(c.vueltas || 1)));
    const peg = gpPegado(g0.lat, kk); const m1 = peg ? Math.min(m, GP_MURO_CURVA) : m; const sl1 = peg ? Math.max(1, g0.sl || 0) : g0.sl; // pegado al muro en la curva (GP_MURO_CURVA)
    const live = Math.min(ms, 1500); const a = gpStep(g0.v, th, g0.br, g0.off, live, c, m1, sl1);
    const z = ms > live ? gpStep(a.v, 0, 0, g0.off, Math.min(3000, ms - live), c, m1, 0) : { v: a.v, d: 0 };
    const pb = g0.pb ? (1.5 * Math.max(0, Math.min(t, g0.pb) - Math.max(g0.at, g0.pb - 1000))) / 1000 : 0; // salida perfecta: +1,5 por 1 s
    return { v: z.v, d: (a.d + z.d) * gpTrazada(g0.lat, kk) + pb };
  };
  // Entre un aviso del piloto y el siguiente, el auto sigue (hasta 1 s), para que las pantallas lo muevan parejo
  const gpAhead = (s, run, r, t) => { const g0 = (run.gp || {})[r.token]; return g0 && t > g0.at ? gpSeg(s, run, r, g0, Math.min(t, g0.at + 1000)).d : 0; };
  // Lleva el auto hasta `now` (lo que avanzó queda sumado)
  const gpAdv = (s, run, r, now) => {
    const g0 = (run.gp || {})[r.token]; if (!g0 || now <= g0.at || run.reach[r.horse]) return 0;
    const t0 = g0.at; const d0 = (run.adv[r.horse] || 0) + (run.dist[r.token] || 0);
    const x = gpSeg(s, run, r, g0, now); g0.v = x.v; g0.at = now;
    if (x.d > 0) { run.dist[r.token] = (run.dist[r.token] || 0) + x.d; (run.rw[r.token] ||= []).push([now, x.d]); if (run.rw[r.token].length > 80) run.rw[r.token].splice(0, 40); tmAdv(s, run, r, t0, d0, now, d0 + x.d); }
    return x.d;
  };
  // Autos chocadores (Cote, 22 dic: «Los autos no se chocan, uno pasa por encima. Hay que arreglar esa física»): entre dos autos
  // hay choque de verdad, en todas las etapas y también entre los virtuales. Cada auto es un rectángulo de GP_LARGO (a lo largo,
  // en toques) por GP_ANCHO (de lado, en lat); si dos se montan, se separan por donde menos se montan (gpChoque, gp-fisica.js):
  //  - por detrás: el de atrás queda justo a un largo del de adelante y se cambian velocidad con rebote (el de atrás pierde, el
  //    de adelante recibe el empujón);
  //  - de lado: se separan de carril hasta dejar de tocarse (el que está contra el muro no pasa del muro: se corre el otro) y
  //    pierden un poco de velocidad.
  // Se resuelve con todos los autos llevados a la misma hora (gpAdv), en cada aviso de cualquier auto (unas 10 veces por segundo
  // por auto). Al celular le llega el empujón de lado (lp) y cuántos choques lleva (cho, para sacudir la cámara).
  const gpChoques = (s, run, now) => {
    const gp = run.gp || (run.gp = {});
    for (const r of alive(s)) if (!gp[r.token] && !run.reach[r.horse] && now >= startOf(run, r.horse)) gp[r.token] = { v: 0, at: now, th: 0, br: 0, off: 0, hit: 0, dk: 0, lat: latOf(run, r) }; // (sin aviso de su celular: quieto, pero también choca)
    const lv = alive(s).filter((r) => !run.reach[r.horse] && gp[r.token]); if (lv.length < 2) return;
    const com = (r) => (run.adv[r.horse] || 0) + (run.dist[r.token] || 0);
    run.roceAt ||= {}; run.roceSaid ||= {}; run.cpv ||= {};
    for (let it = 0; it < 6; it++) {
      let otra = false;
      for (let i = 0; i < lv.length; i++) for (let j = i + 1; j < lv.length; j++) {
        const A = lv[i]; const B = lv[j]; const ga = run.gp[A.token]; const gb = run.gp[B.token];
        const L = lapOf(s); const dA = com(A); let dB = com(B); dB = dA + (dB - dA) - Math.round((dB - dA) / L) * L; // (en la misma vuelta: el doblado también choca)
        // ronda 8: el choque continuo (gpChoqueBarrido): desde dónde estaban los dos en el choque anterior (cpv) hasta ahora
        const pA = run.cpv[A.token]; const pB = run.cpv[B.token]; let x;
        if (pA && pB) { const g0 = (pB.d - pA.d) - Math.round((pB.d - pA.d) / L) * L; const g1 = g0 + (com(B) - pB.d) - (dA - pA.d);
          x = gpChoqueBarrido({ d: pA.d, lat: pA.lat }, { d: dA, lat: latOf(run, A), v: ga.v || 0 }, { d: pA.d + g0, lat: pB.lat }, { d: dA + g1, lat: latOf(run, B), v: gb.v || 0 }); }
        else x = gpChoque(dA, latOf(run, A), ga.v || 0, dB, latOf(run, B), gb.v || 0);
        if (!x) continue;
        otra = true;
        if (x.da) run.dist[A.token] = (run.dist[A.token] || 0) + x.da; if (x.db) run.dist[B.token] = (run.dist[B.token] || 0) + x.db;
        const dv0 = Math.abs((ga.v || 0) - (gb.v || 0)); ga.v = x.va; gb.v = x.vb;
        for (const [g0, dl] of [[ga, x.la], [gb, x.lb]]) if (dl) { g0.lat = Math.round(Math.max(GP_LAT_MIN, Math.min(GP_LAT_MURO, (g0.lat != null ? g0.lat : 0) + dl)) * 1000) / 1000; if (!g0.lb) g0.lp = (g0.lp || 0) + dl; }
        const key = `${Math.min(A.horse, B.horse)}-${Math.max(A.horse, B.horse)}`;
        if (now - (run.roceAt[key] || 0) > 700 && x.golpe) { // un choque nuevo (con fuerza): se cuenta, se avisa y sacude
          run.roceAt[key] = now; const pega = x.pega === 'a' ? A : B; const recibe = pega === A ? B : A;
          for (const r of [A, B]) { tmOf(run, r.horse).inc += 1; const g1 = run.gp[r.token]; g1.cho = (g1.cho || 0) + 1; g1.chf = Math.round(Math.max(0.2, Math.min(1, dv0 / 6)) * 100) / 100; } // chf: la fuerza del golpe (0 a 1), para el sonido del celular (gp-sonido.js)
          if (x.tipo === 'atras') tmOf(run, pega.horse).ra = (tmOf(run, pega.horse).ra || 0) + 1; else tmOf(run, pega.horse).rl = (tmOf(run, pega.horse).rl || 0) + 1;
          (run.roces ||= []).push({ a: pega.horse, b: recibe.horse, at: now, k: x.tipo });
          if (!run.roceSaid[key] && now - ((run.say || {}).at || 0) > 3000) { run.roceSaid[key] = true; say(s, `¡Choque entre ${HORSES[pega.horse].name} y ${HORSES[recibe.horse].name}!`, now); }
        }
      }
      if (!otra) break;
    }
    for (const r of lv) run.cpv[r.token] = { d: com(r), lat: latOf(run, r) }; // dónde quedó cada uno: el comienzo del próximo barrido
    if (run.roces && run.roces.length > 40) run.roces.splice(0, 20);
  };
  const ghostOn = (run, r, now) => { const at = (run.hb || {})[r.token]; return !!at && now - at > GAP_MS && now - at < GAP_MS + GHOST_MS && !!(run.r5 || {})[r.token]; };
  // /gps (consejo, 22 dic): pasada la bandera el auto sigue rodando más lento (45 % de la máxima, frenando de a poco hasta el
  // 30 %) y se va hacia afuera de la trazada, sin quedar parado en la recta ni chocar a nadie (ya no cuenta para los choques).
  // Solo para lo que se dibuja: el orden y los tiempos siguen saliendo de la hora en que cruzó (distOf)
  // ronda 5 (simracing, S1): los que ya cruzaron, juntos: cada uno a su carril (gpRollPlan, por orden de llegada), en rampa y
  // sin congelarse en run.fin; si aun así uno quedara a menos de un largo detrás de otro en su mismo carril, va detrás de él
  const rollAll = (s, run, now) => {
    const c = cfgOf(s); const vm = c.gpVmax || 16; const fin = run.fin && now > run.fin ? run.fin : 0;
    // los que cruzaron (desde la meta, a la hora del cruce) y, terminada la carrera, los que no alcanzaron (desde donde iban)
    const nt = fin ? alive(s).filter((r) => run.reach[r.horse] == null) : [];
    const t0 = Object.assign({}, run.reach); for (const r of nt) t0[r.horse] = fin + r.horse * 0.001;
    const hs = Object.keys(t0).map(Number).sort((a, b) => t0[a] - t0[b]); const l0 = (h) => ((run.latR || {})[h] != null ? run.latR[h] : gpCarrilLat(h));
    if (!run.rollP || run.rollP.n !== hs.length) {
      for (const r of nt) { (run.latR ||= {})[r.horse] = latOf(run, r); (run.d0 ||= {})[r.horse] = distOf(s, r, fin); }
      run.rollP = { n: hs.length, plan: gpRollPlan(hs.map((h) => ({ h, t: t0[h], lat: l0(h) })), vm) };
    }
    if (run.rollC && run.rollC.now === now && run.rollC.n === hs.length) return run.rollC.x;
    const x = {}; const done = [];
    for (const h of hs) {
      const ms = now - t0[h]; const d0 = run.reach[h] != null ? c.metaToques : (run.d0 || {})[h] || 0;
      let d = d0 + gpRollD(vm, (run.vR || {})[h], ms); const lat = Math.round(gpRollLat(l0(h), run.rollP.plan[h], ms) * 100) / 100;
      for (const o of done) if (Math.abs(o.lat - lat) < GP_ANCHO && d <= o.d && o.d - d < GP_LARGO) d = o.d - GP_LARGO;
      x[h] = { d, lat }; done.push(x[h]);
    }
    run.rollC = { now, n: hs.length, x }; return x;
  };

  const dispOf = (s, r, now) => { const run = s.run; const c = cfgOf(s); if (!run || c.modo !== 'gp' || (run.reach[r.horse] == null && !(run.fin && now > run.fin))) return distOf(s, r, now); const x = rollAll(s, run, now)[r.horse]; return x ? x.d : distOf(s, r, now); };
  const dispLat = (s, run, r, now) => { const l0 = latOf(run, r); if ((run.reach[r.horse] == null && !(run.fin && now > run.fin)) || cfgOf(s).modo !== 'gp') return l0; const x = rollAll(s, run, now)[r.horse]; return x ? x.lat : l0; };
  // Distancia de cada caballo, en toques: ventaja + toques del jinete + turbos del público (cada turbo avanza de a poco)
  // (con la potencia de la barra ya sumada a cada toque del jinete)
  const distOf = (s, r, now) => {
    const run = s.run; if (!run) return r.adv || 0;
    const c = cfgOf(s);
    if (run.reach[r.horse]) return c.metaToques; // ya cruzó la meta: queda ahí (su lugar lo da la hora en que llegó)
    const t = run.fin ? Math.min(now, run.fin) : now;
    const turbo = (run.turbo[r.horse] || []).reduce((a, at) => a + c.turboCuerpos * c.cuerpoToques * Math.max(0, Math.min(1, (t - at) / (c.turboSeg * 1000))), 0);
    return (run.adv[r.horse] || 0) + (run.dist[r.token] || 0) + turbo + baseOf(s, run, r, t) + (c.modo === 'gp' ? gpAhead(s, run, r, t) : ghostOf(s, run, r, t)) + starOf(run, r.horse, t);
  };
  // Toques por segundo en la ventana de los últimos 2 s (lista de [hora, toques])
  // Toques por segundo de una lista de [hora, toques] en una ventana (al partir, desde la largada)
  const rateOf = (list, now, win = WIN_MS, start = 0) => {
    if (!list) return 0;
    while (list.length && now - list[0][0] > AVG_MS) list.shift();
    const span = Math.max(1000, Math.min(win, start ? now - start : win));
    return list.reduce((a, x) => a + (now - x[0] <= span ? x[1] : 0), 0) / (span / 1000);
  };
  // Los que forman el equipo de un auto (los que le apostaron y los que lo eligieron para alentar)
  const teamOf = (run, horse) => { let n = 0; for (const [t, h] of Object.entries(run.sup)) if (h === horse && (!run.act || run.act[t] || (run.ttaps && run.ttaps[t] != null))) n++; return n; }; // los activos (ver `go`)
  // Toques que junta un equipo para su turbo: crece con las personas del equipo
  const needOf = (c, run, horse) => Math.max(c.turboToques, c.turboPorPersona * teamOf(run, horse));
  // La barra: % de potencia extra según el promedio de toques POR PERSONA del equipo (Cote: «el 25 % se lo entrega al
  // 100 % de quienes conforman el equipo… si hay menos personas, es mucho más relevante el aporte de cada una»)
  // Toques por segundo de todo el equipo (Code 0, 13 dic: el celular del público manda sus toques cada 1,75 s, ya no cada
  // 0,7 s): cada envío trae los toques de los segundos desde su envío anterior, así que se anota el ritmo de esa persona
  // (toques ÷ tiempo entre sus envíos, `run.pr`) y el equipo suma el ritmo vigente de cada una. Contar los toques por la
  // hora en que llegan, en una ventana de 2 s, hacía oscilar la barra (en esa ventana caben uno o dos envíos de cada
  // persona). Quien deja de tocar deja de mandar: su ritmo vale `PR_HOLD` y se apaga en `PR_FADE`.
  const PR_HOLD = 2500; const PR_FADE = 1500;
  const teamRate = (run, horse, now) => {
    if (!run.pr) return rateOf(run.sw[horse], now); // una carrera que corría antes del cambio
    let sum = 0;
    for (const k in run.pr) { const x = run.pr[k]; if (x.h !== horse) continue; const age = now - x.at; sum += x.r * (age <= PR_HOLD ? 1 : Math.max(0, 1 - (age - PR_HOLD) / PR_FADE)); }
    return sum;
  };
  const barraOf = (s, horse, now) => {
    const c = cfgOf(s); const run = s.run; if (!run || !c.barraPct) return 0;
    const n = Math.max(1, teamOf(run, horse));
    return Math.min(c.barraPct, (c.barraPct * teamRate(run, horse, now)) / (c.barraToques * n));
  };
  // Grand Prix: dónde va cada auto de lado (Cote por Duet, 20 dic: «lo que se está viendo desde arriba realmente sea lo que
  // está pasando abajo»): el `lat` que manda el celular del piloto (-1 adentro, +1 contra el muro); sin aviso, su carril de largada
  const gpLat0 = (horse) => gpCarrilLat(horse); // su carril (4 carriles, Cote 22 dic; el mismo `gpLaneLat` del celular)
  const latOf = (run, r) => { const g0 = (run.gp || {})[r.token]; return g0 && g0.lat != null ? g0.lat : run.lat0 && run.lat0[r.horse] != null ? run.lat0[r.horse] : r.gl != null ? r.gl : gpLat0(r.horse); }; // la vuelta lanzada: cada uno en su carril (run.lat0) // sin aviso: su fila de la grilla (dos filas) o su carril de siempre
  // ---------- Grand Prix: grilla en dos filas y clasificación por batería (lista de Cote, 20 dic, punto 5) ----------
  // La grilla en dos filas, como en la Fórmula 1 («vamos a hacerlos largar… en dos líneas, como es en la Fórmula 1»; «con
  // una pole position»): el 1.º (la pole) por dentro y adelante, el 2.º por fuera medio puesto más atrás, el 3.º por dentro
  // un puesto atrás… (cada auto `largadaToques`/2 detrás del anterior, alternando adentro y afuera).
  const gridSet = (s, order) => {
    for (const r of s.riders) { r.lar = 0; r.adv = 0; r.gl = null; }
    // Grand Prix sin tap (22 dic, sim racing): la parrilla de 2 filas como la F1, a la escala de la pista de 34,7 m (GX.parrilla):
    // la pole adentro (lat −0,4) con la nariz en la línea y 8 m entre un puesto y el siguiente
    // (con largadaToques 0, todos en la línea: solo en las pruebas)
    const step = Number(cfgOf(s).largadaToques) || 0;
    for (const p of GX.parrilla(order.map((r) => r.horse))) { const r = s.riders.find((x) => x.horse === p.horse); if (r) { r.lar = p.pos; r.adv = step ? p.adv : 0; r.gl = p.lat; } }
  };
  // (La clasificación de 1 minuto con tap de los pilotos, del 20 dic, se quitó el 22 dic: Cote, «el TAP es algo que deberíamos
  // quitar». Ahora es la vuelta lanzada con fantasmas: ver «Grand Prix sin tap» más abajo.)
  // ---------- Grand Prix sin tap: cronometraje, práctica, vuelta lanzada, desafíos del público y turbo (22 dic) ----------
  // El cronometraje (sim racing): 10 lazos por vuelta; cada cruce interpolado al milisegundo entre dos avisos del celular.
  // `run.tm[equipo]`: lz (hora de cada lazo), lap0 (la última vez que cruzó la meta), last, best, laps, cuts (cortes de la vuelta
  // lanzada), inc (incidentes: muros y cortes), ct (el tiempo de la vuelta lanzada, con los cortes).
  const tmOf = (run, h) => (run.tm || (run.tm = {}))[h] || (run.tm[h] = { lz: {}, li: -1, lap0: null, last: 0, best: 0, laps: 0, cuts: 0, inc: 0, cutAcc: 0, cutOn: false, ct: null });
  const tmAdv = (s, run, r, tA, dA, tB, dB) => {
    if (!isGp(s)) return; const L = lapOf(s); const tm = tmOf(run, r.horse); const clas = kindOf(run) === 'clas';
    for (const [i, t] of GX.lazos(tA, dA, tB, dB, L)) {
      if (tm.lz[i] != null) continue; tm.lz[i] = t; if (i > tm.li) tm.li = i;
      if (i % GX.LAZOS) continue; // la línea de meta
      if (clas) { if (i === 0) tm.lap0 = t; else if (i === GX.LAZOS && tm.ct == null && tm.lz[0] != null) { tm.ct = t - tm.lz[0] + tm.cuts * GX.CORTE_PEN; tm.last = tm.ct; tm.best = tm.ct; s.rev = (s.rev || 0) + 1; } continue; }
      if (tm.lap0 != null) { const lt = t - tm.lap0; tm.last = lt; tm.best = tm.best ? Math.min(tm.best, lt) : lt; tm.laps += 1; }
      tm.lap0 = t;
    }
  };
  // El corte de pista (lat < −1,1 en la curva más de 0,3 s): +1 s en la vuelta lanzada; en todas, un incidente
  const tmCut = (s, run, r, lat, d, now) => {
    const tm = tmOf(run, r.horse); const dt = Math.max(0, Math.min(500, now - (tm.cutT || now))); tm.cutT = now;
    if (lat < GX.CORTE_LAT && gpCurva(d / lapOf(s)) > GX.CORTE_K) {
      tm.cutAcc += dt;
      if (tm.cutAcc >= GX.CORTE_MS && !tm.cutOn) {
        tm.cutOn = true; tm.inc += 1;
        if (kindOf(run) === 'clas' && tm.lz[0] != null && tm.ct == null) { tm.cuts += 1; s.rev = (s.rev || 0) + 1; if (now - ((run.say || {}).at || 0) > 1200) say(s, `+1 s para ${corto(r.horse)}: cortó la curva`, now); }
      }
    } else { tm.cutAcc = 0; tm.cutOn = false; }
  };
  // La tabla única (sim racing, punto 5): lo único que dibujan la tele, el GC, el piloto y el público. Por auto: h, pos, lap
  // (de laps), d, cur (la vuelta que corre, ms), last, best, gap e int (ms contra el líder y el de adelante, en el último lazo
  // común), lv (vueltas de diferencia: «+1 V»), tur (turbos usados, encendido, tipo), inc (incidentes), cuts y st.
  const GAP_DET = 0.5; // (/gps ronda 6) bajo esta velocidad (toques por segundo; a fondo, unos 16) el auto está detenido: en la torre, «—»
  const tabOf = (s, now) => {
    const run = s.run && s.phase === 'race' ? s.run : null; if (!run || !isGp(s)) return null;
    const L = lapOf(s); const V = Math.max(1, Math.round(cfgOf(s).vueltas || 1)); const kind = kindOf(run); const G = gx(s);
    const cars = alive(s).map((r) => ({ r, h: r.horse, d: distOf(s, r, now), tm: tmOf(run, r.horse) }));
    let ord;
    if (kind === 'race') ord = standings(s, now).map((x) => x.r.horse);
    else if (kind === 'clas') ord = GX.clasOrden(cars.map((x) => ({ horse: x.h, t: x.tm.ct, cuts: x.tm.cuts, prac: (G.prac && G.prac.best[x.h]) || 0, d: x.d })));
    else ord = cars.slice().sort((a, b) => ((a.tm.best || Infinity) - (b.tm.best || Infinity)) || (b.d - a.d)).map((x) => x.h);
    const by = {}; for (const x of cars) by[x.h] = x;
    const lead = by[ord[0]]; const bestCt = Math.min(...cars.map((x) => (x.tm.ct != null ? x.tm.ct : Infinity)));
    const bestP = Math.min(...cars.map((x) => x.tm.best || Infinity));
    const gapAt = (a, b) => { if (!a || !b || a === b) return null; const i = a.tm.li; if (i < 0 || b.tm.lz[i] == null || a.tm.lz[i] == null) return null; return a.tm.lz[i] - b.tm.lz[i]; };
    const rows = ord.map((h, i) => {
      const x = by[h]; const tm = x.tm; const tu = turOf(run, h);
      let cur = 0; let gap = null; let int = null;
      if (kind === 'clas') { cur = tm.ct != null ? tm.ct : tm.lz[0] != null ? now - tm.lz[0] + tm.cuts * GX.CORTE_PEN : 0; gap = tm.ct != null && Number.isFinite(bestCt) && i > 0 ? tm.ct - bestCt : null; }
      else { cur = tm.lap0 != null && !run.reach[h] ? now - tm.lap0 : 0; if (kind === 'race') { gap = gapAt(x, lead); int = gapAt(x, by[ord[i - 1]]); } else gap = tm.best && Number.isFinite(bestP) && i > 0 ? tm.best - bestP : null; }
      const lv = kind === 'race' && lead && lead.d - x.d >= L ? Math.floor((lead.d - x.d) / L) : 0;
      return { h, pos: i + 1, lap: kind === 'race' ? Math.max(1, Math.min(V, Math.floor(Math.max(0, x.d) / L) + 1)) : tm.laps + 1, laps: kind === 'race' ? V : 0, d: Math.round(x.d * 10) / 10,
        cur: Math.round(cur), last: tm.last || 0, best: tm.best || 0, gap: gap == null ? null : Math.round(gap), int: int == null ? null : Math.round(int), lv,
        tur: { n: (run.tun || {})[h] || 0, on: batOn(run, h, now) ? 1 : 0, k: tu && now < tu.to + 1500 ? tu.k : '', to: tu ? tu.to : 0 }, inc: tm.inc || 0, ra: tm.ra || 0, rl: tm.rl || 0, cuts: tm.cuts || 0, // ra/rl: los roces que causó (por detrás / de lado)
        st: run.reach[h] ? 'meta' : kind === 'clas' && tm.ct != null ? 'listo' : kind === 'clas' && tm.lz[0] == null ? 'lanza' : 'pista' };
    });
    // En la carrera, la diferencia con el líder es la suma de los intervalos (como la tabla de iRacing): siempre crece del 2.º
    // al último (Code 0, 22 dic: «+1.405, +1.337, +1.310» salía al medir a cada uno en su propio lazo). Un intervalo que no
    // se puede medir o queda negativo (justo después de un adelantamiento) cuenta 0
    // (consejo, 22 dic) Un auto con vueltas de atraso va con «+N V» (sin tiempos); un intervalo que no se pudo medir queda en
    // null («—» en las pantallas): nunca +0.000 ni la diferencia del de adelante
    if (kind === 'race') for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1]; const b = rows[i];
      if (b.lv >= 1) { b.gap = null; b.int = null; continue; }
      const iv = b.int != null && b.int > 0 ? b.int : null; b.int = iv;
      const sum = iv != null && (i === 1 || a.gap != null) ? (i === 1 ? 0 : a.gap) + iv : null;
      const own = b.gap != null && (i === 1 || a.gap == null || b.gap > a.gap) && b.gap > 0 ? b.gap : null; // (ronda 5, A5: sin la del de adelante, la propia ya medida con el líder)
      b.gap = sum != null ? Math.max(sum, own || 0) : own;
    }
    // /gps ronda 6 (Code 0, 22 dic: «el 3.º sale con "—" mientras corre; la raya es solo para el auto detenido o que no
    // partió»): un auto que corre y todavía no tiene intervalo nuevo muestra la última diferencia conocida (run.gapK); det = 1
    // solo para el que está detenido o no partió (ahí va la raya)
    if (kind === 'race') {
      const mem = run.gapK || (run.gapK = {});
      rows.forEach((b, i) => {
        const x = by[b.h]; const det = now < startOf(run, b.h) || (!run.reach[b.h] && velOf(s, x.r, now) < GAP_DET); b.det = det ? 1 : 0;
        if (i === 0 || b.lv >= 1) return;
        if (b.gap != null) { mem[b.h] = b.gap; return; }
        if (det) return;
        // SU propia diferencia (Code 0, ronda 6: «el 2.º y el 3.º salían los dos con +0.357»: antes se copiaba la del de
        // adelante): la última medida si sigue detrás de la del de adelante; si no (lo pasaron o la medida quedó vieja), la del
        // de adelante más lo que tarda en recorrer la distancia que los separa a su velocidad. Siempre crece del 2.º al último
        let lo = 0; for (let j = i - 1; j > 0; j--) if (rows[j].gap != null) { lo = rows[j].gap; break; }
        let hi = Infinity; for (let j = i + 1; j < rows.length; j++) if (rows[j].gap != null) { hi = rows[j].gap; break; }
        const a = rows[i - 1]; const base = i === 1 ? 0 : a.gap; const v = Math.max(1, velOf(s, x.r, now));
        const est = base != null ? base + Math.max(1, ((a.d - b.d) / v) * 1000) : null;
        const own = mem[b.h] != null && mem[b.h] > lo ? mem[b.h] : est; if (own == null) return;
        b.gap = Math.round(own); if (b.gap >= hi) b.gap = Math.max(lo + 1, hi - 1);
      });
    }
    return rows;
  };
  // Una carrera, práctica o vuelta lanzada nueva: cada persona alienta a su equipo; la largada con la cuenta regresiva
  const runNew = (s, now, kind) => {
    assignAll(s);
    const start = now + COUNT_MS;
    const sup = {}; for (const [t, h] of Object.entries(s.team)) if (alive(s).some((r) => r.horse === h) && !isRider(s, t)) sup[t] = h;
    const on = onlineSet(); const act = {}; for (const t of Object.keys(sup)) if (on.has(t)) act[t] = 1;
    const adv = {}; const lat0 = {};
    // Dónde parte cada uno (Cote, 27 dic: «la práctica, de repente están en la grilla de largada y empieza la práctica y parten como
    // en la curva anterior… las prácticas y la clasificación tienen que ser desde la grilla de largada»; y después: «la clasificación
    // deberían partir los cinco autos pegados uno al lado del otro en la línea de meta»): la práctica y la carrera, desde su cajón
    // de la parrilla (gridSet al abrir la carrera; si alguien quedó sin cajón, se arma de nuevo); la clasificación, uno al lado del
    // otro con la nariz en la línea (GX.clasLinea). Antes la clasificación era una vuelta lanzada desde antes de la curva 4.
    if (kind === 'clas') { const al = alive(s); for (const [i, r] of al.entries()) { const o = GX.clasLinea(al.length, i); adv[r.horse] = o.adv; lat0[r.horse] = o.lat; } }
    else {
      if (isGp(s) && alive(s).some((r) => !r.lar)) gridSet(s, alive(s).slice().sort((a, b) => (a.lar || 99) - (b.lar || 99) || a.horse - b.horse));
      for (const r of alive(s)) { if (r.adv) adv[r.horse] = r.adv; if (isGp(s) && r.gl != null) lat0[r.horse] = r.gl; }
    }
    const text = kind === 'prac' ? '¡A probar el volante: sin choques ni puntos!' : kind === 'clas' ? '¡Vuelta lanzada! Los 5 a la vez, sin chocarse' : s.race > (s.r0 || 1) ? '¡Largan en el orden en que llegaron!' : '¡Largan en el orden de la clasificación!';
    return { kind, start, end: kind === 'prac' ? start + GX.PRACT_MS : 0, fin: 0, taps: {}, dist: {}, rw: {}, ttaps: {}, sup, act, sw: {}, pr: {}, tpool: {}, turbo: {}, reach: {}, lastAt: {}, lead: null, adv, lat0, roces: [], roceAt: {}, roceSaid: {}, early: null,
      tu: {}, tun: {}, tul: {}, tev: [], tm: {}, prueba: {}, say: { at: start, text }, done: false };
  };
  // ---------- Los desafíos del público (fiesta, punto 4) ----------
  // El servidor agenda `des` {n, tipo, semilla, at} al menos 3 s antes; cada celular juega con su reloj y manda un POST {n, pts}
  // (hasta at + 8 s). Al cerrar, el valor de cada equipo es el promedio de la mitad mejor de sus activos y suma valor/100 × 25 %
  // de batería (la caravana vale como 3). Cada desafío completado vale 50 puntos (turboAuto, GP_DES_PTS).
  // La trivia de carreras del público (Cote, 26 dic: «trivia con preguntas y respuestas con cuatro alternativas»; «Trivia con
  // cosas de carrera»; aprobada en /gpt y pasada al juego en vivo por Duet, 27 dic: «Aprobado»): cada desafío es una pregunta
  // de gpt/trivia.js (las 45 de /gpt) con 4 alternativas (barajadas) y 10 s para responder (Cote, 27 dic: «démosle 10 segundos a
  // las preguntas, 20 segundos de juego… Así es hay más tiempo»; antes 6 y, en /gpt, 4). El celular recibe la pregunta y las alternativas, nunca cuál es la correcta (`ok` queda en el
  // servidor). Una correcta cuenta como un desafío completado (puntaje 100: 50 puntos y carga de batería); una incorrecta o sin
  // respuesta a tiempo, 0. Sin la caravana ni los otros juegos.
  const TRIV_MS = Number(process.env.CARRERA_TRIVIA_MS) || 10000; // el tiempo para responder (más corto solo en las pruebas)
  const TRIV_GRACIA = 1000; // lo que se espera la respuesta después de los 10 s (lo que tarda en llegar del celular)
  const { PREGUNTAS } = require('./gpt/trivia.js');
  const triviaNueva = (G, rnd = Math.random) => {
    if (!G.tq || !G.tq.length) { const a = PREGUNTAS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } G.tq = a; } // sin repetir hasta que salgan todas
    const q = PREGUNTAS[G.tq.shift()]; const alts = [q.ok].concat(q.malas);
    for (let i = alts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = alts[i]; alts[i] = alts[j]; alts[j] = t; }
    return { q: q.p, alts, ok: alts.indexOf(q.ok) };
  };
  const desPub = (d) => (d ? { n: d.n, tipo: d.tipo, nombre: 'La trivia de las 500 Millas', semilla: d.semilla, at: d.at, dur: d.dur, cierre: d.cierre, vale: d.vale, q: d.q, alts: d.alts } : null);
  const desCierra = (s, now) => {
    const G = gx(s); const d = G.des; if (!d || d.closed) return; d.closed = true;
    const run = s.run; const sup = run ? run.sup : s.team; const prev = G.desPrev || {};
    const val = {}; const raw = {}; const car = {};
    for (const r of alive(s)) {
      const pts = []; let rs = 0;
      let hecho = false; // (Cote, 26 dic: «con 3 desafíos completados»): completado si al menos un celular de su público lo terminó (con puntaje mayor que 0)
      for (const [t, h] of Object.entries(sup)) { if (h !== r.horse) continue; if (d.res[t] > 0) hecho = true; if (d.res[t] != null || prev[t] != null) pts.push(d.res[t] || 0); if (d.raw[t] != null) rs += d.raw[t]; }
      val[r.horse] = GX.mitadMejor(pts); raw[r.horse] = rs;
      const b0 = G.bat[r.horse] || 0; G.bat[r.horse] = cargaVivo(b0, hecho, d.vale); car[r.horse] = Math.round(G.bat[r.horse] - b0);
    }
    for (const [t, p] of Object.entries(d.res)) {
      const all = G.dpAll[t] || (G.dpAll[t] = []); for (let k = 0; k < d.vale; k++) all.push(p);
      // (Cote, 26 dic: «cada desafío vale 50 puntos», «se tiene que sumar a los puntos que le da su escudería»): cada desafío
      // completado (puntaje mayor que 0) suma GP_DES_PTS a su puntaje, que también lleva los puntos de su equipo en cada carrera
      // (Cote, 26 dic) los desafíos de la práctica no dan puntos: los 50 cuentan solo en las carreras (la batería sí carga)
      const w = s.wallets[t]; if (w) { const gan = p > 0 && kindOf(run) !== 'prac' ? GP_DES_PTS * d.vale : 0; w.dp = (w.dp || 0) + gan; w.pts = (w.pts || 0) + gan; w.played = true; w.desN = (w.desN || 0) + (p > 0 ? d.vale : 0); }
    }
    const top = Object.entries(d.res).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, p]) => ({ name: (s.wallets[t] || {}).name || '', pts: p, horse: sup[t] }));
    G.desPrev = d.res;
    G.desR = { n: d.n, tipo: d.tipo, nombre: 'La trivia de las 500 Millas', at: now, val, car, raw: d.tipo === 'caravana' ? raw : null, top, bat: Object.fromEntries(alive(s).map((r) => [r.horse, Math.round(G.bat[r.horse] || 0)])), jugaron: Object.keys(d.res).length };
    s.rev = (s.rev || 0) + 1;
  };
  // Al terminar la práctica o la carrera: el desafío que ya partió se cierra con lo que llegó; el que no partió, no se juega
  const desFin = (s, now) => { const G = gx(s); if (G.des && !G.des.closed) { if (now >= G.des.at) desCierra(s, now); else G.des = null; } };
  const desTick = (s, now) => {
    const run = s.run; if (!isGp(s) || !run || run.done || s.phase !== 'race') return false; const kind = kindOf(run); if (kind === 'clas') return false;
    const G = gx(s); const d = G.des; let moved = false;
    if (d && !d.closed && now > d.cierre) { desCierra(s, now); moved = true; }
    if (G.pausa || (G.des && !G.des.closed)) return moved;
    const c = cfgOf(s); const L = lapOf(s); const V = Math.max(1, Math.round(c.vueltas || 1)); const mine = G.des && G.des.run === run.start ? G.des : null;
    let at = mine ? mine.at + (GX.DES_CICLO_MS || c.gpDesSeg * 1000) : run.start + (kind === 'prac' ? 2500 : 1000);
    at = Math.max(at, now + GX.DES_ANTES);
    const tipo = 'trivia'; const dur = TRIV_MS; // siempre la trivia (sin la caravana)
    if (kind === 'prac') {
      if (at + dur + 1000 > run.end) return moved;
    } else {
      const st = standings(s, now); if (!st.length) return moved;
      const lead = st[0].d; const v = Math.max(6, velOf(s, st[0].r, now)); const proj = (t) => lead + (v * Math.max(0, t - now)) / 1000;
      // también en la última vuelta (Cote, 27 dic: «cada 15 segundos»; antes la última vuelta iba sin juegos y casi nunca cabía la
      // segunda pregunta): solo no se abre una que el primero ya no alcance a responder antes de cruzar la meta
      const meta = V * L;
      if (proj(at + dur + 500) >= meta) return moved;
    }
    G.n += 1;
    const tq = triviaNueva(G);
    G.des = { n: G.n, run: run.start, tipo, semilla: crypto.randomInt(1e9), at, dur, cierre: at + dur + TRIV_GRACIA, vale: 1, q: tq.q, alts: tq.alts, ok: tq.ok, res: {}, raw: {}, closed: false };
    // (fiesta, 26 dic) las últimas preguntas quedan guardadas: el que respondió a tiempo recibe su resultado aunque lo pida
    // después del cierre (mala señal)
    const H = G.trivH || (G.trivH = {}); H[G.n] = G.des; delete H[G.n - 6];
    s.rev = (s.rev || 0) + 1;
    return true;
  };
  // ---------- Fin de la práctica y de la vuelta lanzada ----------
  const pracFin = (s, now) => {
    const G = gx(s); const run = s.run; desFin(s, now);
    for (const r of alive(s)) gpAdv(s, run, r, now);
    G.prac = { done: true, at: now, best: Object.fromEntries(alive(s).map((r) => [r.horse, tmOf(run, r.horse).best || 0])) };
    G.fase = ''; s.phase = 'bets'; s.run = null; s.pista = true; G.des = null;
    for (const h of Object.keys(G.bat || {})) G.bat[h] = Math.min(G.bat[h], GX.PRACT_BAT_MAX); // lo de la práctica pasa a la carrera hasta 50 %
    changed();
  };
  const clasFin = (s, now) => {
    const G = gx(s); const run = s.run;
    for (const r of alive(s)) gpAdv(s, run, r, now);
    const cars = alive(s).map((r) => { const tm = tmOf(run, r.horse); return { horse: r.horse, t: tm.ct, cuts: tm.cuts, prac: (G.prac && G.prac.best[r.horse]) || 0, d: (run.adv[r.horse] || 0) + (run.dist[r.token] || 0) }; });
    const order = GX.clasOrden(cars);
    const best = Math.min(...cars.map((x) => (x.t != null ? x.t : Infinity)));
    G.clas = { done: true, at: now, order, t: Object.fromEntries(cars.map((x) => [x.horse, x.t])), cuts: Object.fromEntries(cars.map((x) => [x.horse, x.cuts || 0])), best: Number.isFinite(best) ? best : 0 };
    G.pole = { horse: order[0], t: G.clas.t[order[0]] || 0, at: now };
    gridSet(s, order.map((h) => s.riders.find((r) => r.horse === h)).filter(Boolean));
    G.fase = 'parrilla'; G.parrAt = now; s.phase = 'bets'; s.run = null; s.pista = true;
    // la pole: «📣 Para anunciar» en el panel, sin confeti (Code 0, 22 dic: el confeti va solo en el festejo del ganador, nunca en la
    // práctica, la clasificación ni la carrera; antes, el festejo chico del consejo del 22 dic)
    changed();
  };
  // La práctica termina a los 60 s; la vuelta lanzada, cuando todos la completaron o pasaron el tope (2 × la más rápida, mínimo 25 s)
  const gpRunEnd = (s, now) => {
    const run = s.run; const kind = kindOf(run); if (now < run.start) return false;
    if (kind === 'prac') { if (now < run.end) return false; pracFin(s, now); return true; }
    if (kind !== 'clas') return false;
    for (const r of alive(s)) gpAdv(s, run, r, now);
    const tms = alive(s).map((r) => tmOf(run, r.horse)); const best = Math.min(...tms.map((x) => (x.ct != null ? x.ct : Infinity)));
    const tope = GX.clasTope(Number.isFinite(best) ? best : 0);
    const done = tms.every((x) => x.ct != null || (x.lz[0] != null && now - x.lz[0] > tope)) || (Number.isFinite(best) && now - run.start > tope + 15000) || now - run.start > GX.CLAS_MAX;
    if (!done) return false;
    clasFin(s, now); return true;
  };
  // ---------- El turbo del piloto: automático (Cote, 26 dic) ----------
  // «El turbo no se puede apretar en un botón porque el piloto no tiene cómo apretar la pantalla. Por ende, cada vez que alguien
  // consigue enviar turbo, se le aplica inmediatamente al piloto»; «al completar un desafío, no necesariamente es turbo
  // inmediato»; «una especie de batería que tienen que ir llenando, que a lo mejor con 3 desafíos completados se completa una
  // batería y se le envía el turbo». Cada desafío que el equipo completa (al menos un celular de su público lo terminó) carga
  // 1/GP_DES_LLENA de la batería, sin importar el puntaje (la caravana vale como 3, como antes); el puntaje de cada persona se
  // sigue sumando para el premio del público. En /gps sigue la carga de gp-sintap.js. En la carrera, cuando la batería de un
  // equipo llega a 100, su piloto recibe el turbo en ese momento y la batería vuelve a 0. Siempre empuja normal (el piloto no
  // elige el momento: sin «perdido» ni «perfecto»). Si el auto está fuera de la pista, se aplica en cuanto vuelve. Sin gesto,
  // sin botón y sin el turbo de prueba de la práctica.
  const GP_DES_LLENA = 3; // desafíos completados que llenan la batería
  const GP_TURBO_VMIN = 0.35; // menos de unos 5 km/h (16 toques/s ≈ 240 km/h) cuenta como detenido para el turbo
  const GP_DES_PTS = 50; // lo que vale cada desafío completado en el puntaje del público (Cote, 26 dic)
  const cargaVivo = (bat, hecho, vale = 1) => { if (!hecho) return bat; const nb = bat + (100 / GP_DES_LLENA) * vale; return nb >= 99.5 ? 100 : Math.round(nb * 10) / 10; };
  const turboAuto = (s, now) => {
    const run = s.run; if (!isGp(s) || !run || run.done || s.phase !== 'race' || kindOf(run) !== 'race' || now < run.start) return false;
    const G = gx(s); const nombres = [];
    for (const r of alive(s)) {
      const h = r.horse; if ((G.bat[h] || 0) < 100 || run.reach[h]) continue;
      const cur = turOf(run, h); if (cur && now < cur.to) continue;
      const g0 = (run.gp || {})[r.token];
      if (g0 && (g0.off || (g0.lat != null && (g0.lat > 1 || g0.lat < -1.05)))) continue; // fuera de la pista: en cuanto vuelva
      if (velOf(s, r, now) < GP_TURBO_VMIN) continue; // (Cote, 26 dic) detenido (0 km/h o casi): el turbo se guarda y sale cuando vuelve a andar
      run.tu[h] = { from: now, to: now + GP_TURBO_MS, k: '' };
      G.bat[h] = 0; run.tun[h] = (run.tun[h] || 0) + 1;
      run.tev.push({ h, at: now, k: 'turbo' }); if (run.tev.length > 30) run.tev.splice(0, 10);
      nombres.push(corto(h));
    }
    if (!nombres.length) return false;
    // si a varios se les llena con el mismo desafío, todos lo reciben juntos (Cote: «Sí, déjalo así») y el aviso los nombra a todos
    say(s, `Batería llena: ¡turbo para ${nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres[0]}!`, now);
    s.rev = (s.rev || 0) + 1; return true;
  };
  // Si adelanta mientras va con turbo: «¡Rojo pasa a Celeste con turbo!» (y la campanita en las pantallas)
  const turboPasa = (s, now, st) => {
    const run = s.run; const ord = st.map((x) => x.r.horse); const prev = run.ordPrev; run.ordPrev = ord; if (!prev) return false;
    for (const h of ord) {
      if (!batOn(run, h, now)) continue; const i1 = ord.indexOf(h); const i0 = prev.indexOf(h); if (i0 < 0 || i1 >= i0) continue;
      const p = ord.slice(i1 + 1).find((x) => prev.indexOf(x) < i0 && prev.indexOf(x) >= 0); if (p == null) continue;
      say(s, `¡${corto(h)} pasa a ${corto(p)} con turbo!`, now); run.tev.push({ h, at: now, k: 'pasa', p }); s.rev = (s.rev || 0) + 1; return true;
    }
    return false;
  };
  // El tablero del Grand Prix para todas las pantallas: la fase, qué viene, la tabla, la batería de cada equipo, el desafío
  const gpPub = (s, now) => {
    const G = gx(s); const run = s.run && s.phase === 'race' ? s.run : null; const c = cfgOf(s); const kind = run ? kindOf(run) : '';
    const fase = run ? (kind === 'prac' ? 'practica' : kind === 'clas' ? 'clas' : 'carrera') : s.phase === 'bets' && G.fase === 'parrilla' ? 'parrilla' : '';
    const next = s.phase === 'bets' ? (s.race <= (s.r0 || 1) && !(G.clas && G.clas.done) ? (G.prac && G.prac.done ? 'clas' : 'practica') : 'carrera') : s.phase === 'race' ? (kind === 'prac' ? 'clas' : kind === 'clas' ? 'parrilla' : '') : '';
    const d = G.des && !G.des.closed && run ? G.des : null;
    return { fase, next, t0: run ? run.start : G.parrAt || 0, fin: run && run.end ? run.end : 0, laps: Math.max(1, Math.round(c.vueltas || 1)), lap: lapOf(s),
      med: GP_MED, // las medidas del plano (4 carriles, el auto del ancho del carril): el celular y la tele dibujan con esto
      tab: run ? tabOf(s, now) : null, bat: Object.fromEntries(alive(s).map((r) => [r.horse, Math.round(G.bat[r.horse] || 0)])),
      des: desPub(d), desR: G.desR && now - G.desR.at < 12000 ? G.desR : null, pausa: !!G.pausa, int: c.gpDesSeg,
      prac: G.prac ? { best: G.prac.best } : null, clas: G.clas ? { order: G.clas.order, t: G.clas.t, cuts: G.clas.cuts, best: G.clas.best, at: G.clas.at } : null, pole: G.pole || null,
      tev: run ? (run.tev || []).filter((e) => now - e.at < 5000) : [] };
  };
  // La velocidad de cada auto en toques por segundo (para que las pantallas lo muevan parejo entre una lectura y otra)
  const velOf = (s, r, now) => {
    const run = s.run; const c = cfgOf(s);
    if (run && !r.out && c.modo === 'gp' && (run.reach[r.horse] != null || (run.fin && now > run.fin))) { const t0 = run.reach[r.horse] != null ? run.reach[r.horse] : run.fin; return Math.round(gpRollV(c.gpVmax || 16, (run.vR || {})[r.horse], now - t0) * 100) / 100; } // /gps ronda 5 (A4): tras la bandera, la velocidad de rodar (nunca 0 mientras rueda)
    if (!run || run.done || r.out || run.reach[r.horse] || now < startOf(run, r.horse)) return 0;
    const turbo = (run.turbo[r.horse] || []).some((at) => now >= at && now - at < c.turboSeg * 1000) ? (c.turboCuerpos * c.cuerpoToques) / c.turboSeg : 0;
    // ventana de 5 s (Code 0, 13 dic): un corte de red de 1 o 2 s no hace frenar ni saltar al auto en las pantallas
    if (c.modo === 'gp') { const g0 = (run.gp || {})[r.token]; return g0 ? gpSeg(s, run, r, g0, now).v : 0; } // la velocidad de ahora (al frenar, la pantalla grande frena al mismo tiempo)
    const tr = ghostOn(run, r, now) ? run.r5[r.token] : rateOf(run.rw[r.token], now, AVG_MS, startOf(run, r.horse)); // sin señal: su promedio (la inercia)
    const v0 = tr * (1 + barraOf(s, r.horse, now) / 100) + turbo + (cfgOf(s).baseToques || 0);
    return starOn(run, r.horse, now) ? v0 * (1 + (cfgOf(s).estrellaPct || 0) / 100) : v0;
  };
  const standings = (s, now) => alive(s).map((r) => ({ r, d: distOf(s, r, now) })).sort((a, b) => (b.d - a.d) || ((s.run.reach[a.r.horse] || 0) - (s.run.reach[b.r.horse] || 0)));
  // El último: solo si hay uno claramente atrás (al partir van todos juntos) y la carrera ya lleva 3 s
  const lastOf = (s, now) => {
    const run = s.run; if (!run || run.done || now < run.start + 3000) return null;
    const st = standings(s, now); if (st.length < 2) return null;
    const a = st[st.length - 1]; const b = st[st.length - 2];
    return b.d - a.d >= 1 ? a.r.horse : null;
  };
  // (el desempate del público, Cote 27 dic: «ya se quita lo de los equipos. Ahí ya son personas participando por su premio»: el relato dice el nombre de la persona)
  const say = (s, text, now) => { if (s.dsp) for (const r of s.riders) text = text.split(HORSES[r.horse].name).join(r.name); s.run.say = { at: now, text }; };
  // El lugar de cada auto en carrera: los que cruzaron, por orden de llegada; los demás, por distancia
  const posMap = (s, now) => { const out = {}; standings(s, now).forEach((x, i) => { out[x.r.horse] = i + 1; }); return out; };
  // El relato: quién toma la punta, quién viene desde atrás, los turbos y los últimos 10 segundos
  const relato = (s, now) => {
    const run = s.run; if (!run || run.done || now < run.start) return;
    const st = standings(s, now); if (!st.length) return;
    if (isGp(s) && turboPasa(s, now, st)) return; // «¡Rojo pasa a Celeste con turbo!»
    const lead = st[0].r.horse; const last = st.length > 1 && st[st.length - 1].d < st[st.length - 2].d - 1 ? st[st.length - 1].r.horse : null;
    if (last != null) run.lastAt[last] = now;
    const sinceSay = now - ((run.say || {}).at || 0);
    const meta = cfgOf(s).metaToques;
    const laps = Math.max(1, Math.round(cfgOf(s).vueltas || 1));
    const isFinal = !!s.dsp || isFinalOf(st.length);
    if (!run.saidFinal && st[0].d >= (laps > 1 ? (meta * (laps - 1)) / laps : meta * 0.8)) { run.saidFinal = true; say(s, laps > 1 ? `¡Última vuelta${isFinal && !unaCarrera && !s.dsp ? ' de la final' : ''}! ${HORSES[lead].name} adelante` : `¡Recta final! ${HORSES[lead].name} adelante`, now); return; }
    // La final emocionante (Cote, 13 dic: «que el final sea emocionante»): si en el último tramo van pegados, «¡Mano a mano!»
    if (isFinal && st[1] && !run.saidMano && st[0].d >= meta * 0.85 && st[0].d - st[1].d < meta * 0.03 && sinceSay > 1500) { run.saidMano = true; say(s, `¡Mano a mano! ${HORSES[st[0].r.horse].name} y ${HORSES[st[1].r.horse].name}, ¡nadie sabe quién gana!`, now); return; }
    // Cada vuelta nueva del que va primero se anuncia (consejo, 20 dic: el titular quedaba en «¡Largan…!» hasta la última vuelta)
    const lapN = Math.max(1, Math.min(laps, Math.floor(st[0].d / (meta / laps)) + 1)); // la grilla del Grand Prix queda antes de la meta
    if (laps > 1 && lapN > 1 && lapN < laps && (run.sayLap || 1) < lapN && sinceSay > 1500) {
      run.sayLap = lapN; say(s, `¡${HORSES[lead].name} adelante!${st[1] ? ` Lo sigue ${HORSES[st[1].r.horse].name}` : ''}`, now); return; // sin «Vuelta N de M»: ya está en el encabezado (sin información duplicada, Cote 20 nov)
    }
    if (lead !== run.lead && now > run.start + 2000 && st[0].d - (st[1] ? st[1].d : 0) >= 0.5 && sinceSay > 2500) {
      const back = run.lastAt[lead] && now - run.lastAt[lead] < 9000;
      run.lead = lead; say(s, back ? `¡${HORSES[lead].name} viene desde atrás y toma la punta!` : `¡${HORSES[lead].name} toma la punta!`, now); return;
    }
    if (lead !== run.lead && now > run.start + 2000) return;
    if (run.lead == null) run.lead = lead;
    const second = st[1] && st[1].r.horse;
    if (second != null && run.lastAt[second] && now - run.lastAt[second] < 6000 && run.saidBack !== second && sinceSay > 3000) { run.saidBack = second; say(s, `¡${HORSES[second].name} viene desde atrás!`, now); }
  };

  // Grand Prix: el bono de baterías guardado al terminar la carrera se suma al marcador de cada persona (con el paso del
  // animador; si lo salta, al abrir la carrera siguiente o mostrar al ganador del público)
  const batApply = (s) => {
    for (const w of Object.values(s.wallets)) {
      const x = w.batPend || 0; if (!x) continue;
      w.batPend = 0; w.won += x; w.pts += x; w.batBono = x; const hh = w.hist && w.hist[w.hist.length - 1]; if (hh) hh[2] += x;
    }
  };
  // Termina la carrera: orden de llegada, puntos para cada persona del equipo y para el piloto, y el eliminado
  const finish = (s, at) => {
    const run = s.run; if (!run || run.done) return;
    const c = cfgOf(s); const end = at || Date.now();
    run.done = true; run.fin = end;
    const st = standings(s, end);
    const row = rowOf(s, s.race); // el público suma los puntos del lugar de su equipo (1.º 400, 2.º 250, 3.º 100), también en el Grand Prix (Cote, 26 dic: «se tiene que sumar a los puntos que le da su escudería»), más 50 por desafío
    const members = {}; for (const h of Object.values(run.sup)) members[h] = (members[h] || 0) + 1;
    const order = st.map((x, i) => ({ horse: x.r.horse, name: x.r.name, d: Math.round(Math.min(x.d, c.metaToques) * 10) / 10, pts: row[i] || 0, team: members[x.r.horse] || 0, t: run.reach[x.r.horse] ? Math.round(run.reach[x.r.horse] - run.start) : 0, best: c.modo === 'gp' ? tmOf(run, x.r.horse).best || 0 : 0, lv: run.reach[x.r.horse] ? 0 : Math.floor((c.metaToques - x.d) / lapOf(s)) })); // best: su mejor vuelta; lv: vueltas de atraso del que no llegó (consejo, 22 dic); t: cuándo cruzó la meta (ms desde la largada), para «+1,2 s» con el ganador
    const win = st[0].r; const final = !!s.dsp || isFinalOf(st.length); // el desempate del público: una sola carrera
    const out = !final && st.length > 1 ? st[st.length - 1].r : null; // en la final no se elimina a nadie: es el podio
    // Los pilotos no suman puntos (Cote, 13 dic: «Ellos no tienen puntaje… simplemente van pasando etapas»)
    // Cada persona del equipo (los que alentaban a ese auto en esta carrera) suma los puntos del lugar de su auto
    const place = Object.fromEntries(order.map((o, i) => [o.horse, i]));
    for (const w of Object.values(s.wallets)) w.won = 0;
    for (const [t, h] of Object.entries(run.sup)) {
      const w = s.wallets[t]; if (!w) continue;
      const pts = row[place[h]] || 0;
      w.played = true; w.won = pts; w.pts += pts;
      (w.hist ||= []).push([s.race, h, pts]);
    }
    // El equipo cuyo público mandó más estrellas: +200 para cada persona del equipo (si empatan, para todos los empatados)
    const sn = run.starN || {}; const smax = Math.max(0, ...Object.values(sn)); const starTeams = smax > 0 && c.estrellaBono > 0 && c.modo !== 'gp' ? Object.keys(sn).filter((h) => sn[h] === smax).map(Number) : [];
    for (const w of Object.values(s.wallets)) w.starBono = 0;
    for (const [t, h] of Object.entries(run.sup)) {
      if (!starTeams.includes(h)) continue; const w = s.wallets[t]; if (!w) continue;
      w.won += c.estrellaBono; w.pts += c.estrellaBono; w.starBono = c.estrellaBono; const hh = w.hist && w.hist[w.hist.length - 1]; if (hh) hh[2] += c.estrellaBono;
    }
    // Grand Prix: sin el ranking de baterías (Code 0, 22 dic, opción 2: se quitan el ranking y sus +200/+100; el público suma
    // con sus desafíos y los puntos de su equipo). El desafío que estaba en juego se cierra con lo que llegó
    const bats = null;
    if (c.modo === 'gp') {
      desFin(s, end); gx(s).fase = '';
      for (const w of Object.values(s.wallets)) { w.batBono = 0; w.batPend = 0; }
    }
    const starP = run.starP || {};
    const starTop = Object.entries(starP).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, n]) => ({ name: (s.wallets[t] || {}).name || '', n, horse: run.sup[t] }));
    win.wins = (win.wins || 0) + 1;
    if (out) {
      out.out = true;
      for (const [t, h] of Object.entries(s.team)) if (h === out.horse) delete s.team[t]; // su equipo quedó fuera: elegirán otro
    }
    // pegados = el 2.º cruzó la meta menos de medio segundo después del 1.º (Cote por Duet, 19 dic: salía siempre, porque
    // desde que la carrera sigue hasta el penúltimo los dos primeros quedan en la meta con la misma distancia)
    const ra = run.reach[st[0].r.horse]; const rb = st[1] && run.reach[st[1].r.horse];
    const close = !!(ra && rb && rb - ra < 500);
    for (const o of order) o.stars = sn[o.horse] || 0;
    s.rstep = c.modo === 'gp' ? 'podio' : null; // Grand Prix: el podio queda fijo hasta el paso del animador (abrir la carrera que sigue o el ganador del público)
    if (c.modo === 'gp') { gpMom(run, 'gp_meta'); gpMom(run, 'gp_podio'); } // las luces: el podio (gp_meta antes, por si la cortó el animador)
    s.results.push({ bats, stars: { teams: starTeams, n: smax, bono: starTeams.length ? c.estrellaBono : 0, top: starTop, total: Object.values(sn).reduce((x, y) => x + y, 0) }, race: s.race, order, winner: win.horse, out: out ? out.horse : null, row, people: Object.keys(run.sup).length, final, nose: final && close, at: end }); // `at`: desde ahí, el eliminado a pantalla completa
    // En la final, el campeón; si llegaron pegados, «¡Por una nariz!» (Cote, 13 dic: «que el final sea emocionante»)
    if (s.dsp) { say(s, `${close ? '¡Por una nariz! ' : ''}¡${win.name} gana el desempate del público!`, end); dspFin(s, win); changed(); return; }
    say(s, final ? `${close ? '¡Por una nariz! ' : ''}¡${HORSES[win.horse].name} es el campeón del Gran Premio!` : `¡${HORSES[win.horse].name} gana la carrera!`, end);
    if (final) {
      s.phase = 'done';
      const ch = win; // el piloto campeón es el que gana la final (Cote)
      s.champion = { horse: ch.horse, name: ch.name, pts: ch.pts || 0 };
      s.best = null; s.tb = null; s.tbp = null; s.reveal = 'podio'; // primero el podio; el ganador del público, con el botón del animador
      // Grand Prix: el podio sale al instante en el GC y la cortina lo tapaba unos segundos (Cote, 20 dic): solo el confeti,
      // que no pasa sobre los GC ni el rectángulo del ganador (data-capa-libre). El clásico sigue con cortina y confeti.
      festejo(c.modo === 'gp' ? undefined : 'final');
    } else {
      s.phase = 'result'; festejo();
      // Grand Prix: la gente del equipo eliminado ve al tiro su equipo nuevo (consejo, 21 dic); conserva sus puntos
      if (c.modo === 'gp' && out) { const pl = playersOf(); const counts = countsOf(s); for (const [t, h] of Object.entries(run.sup)) if (h === out.horse && pl[t] && s.team[t] == null) assignOne(s, t, pl[t].name, counts); }
    }
    changed();
  };
  // El ganador del público (Cote, 12 dic): después del podio, con el botón del animador. La persona con más puntos; si
  // empatan, los empatados corren una carrera de desempate desde su celular (`s.tb`): gana el primero que llega a la meta.
  const revealOf = (s) => (s.phase === 'done' ? s.reveal || 'publico' : null); // los juegos guardados antes: ya revelado
  const crown = (s, token, why, tiedN) => {
    const w = s.wallets[token]; if (!w) return;
    s.best = { token, name: w.name, pts: w.pts, taps: w.taps || 0, tied: tiedN || (s.tb ? s.tb.tied || s.tb.tokens.length : 1), why: why || '' };
    s.reveal = 'publico';
    if (s.tb) s.tb.winner = token;
    festejo('final');
  };
  const tieTxt = (pts, n) => `Empate en ${nf(pts)} ${pts === 1 ? 'punto' : 'puntos'} entre ${n} personas`;
  // ---------- El desempate del público en Las 500 Millas (Cote, 27 dic) ----------
  // «Ojo que si hay empate, hay una carrera final donde participan los que quedaron primero»; «desempatan haciendo una carrera
  // con un monito. Al igual que compiten en el escenario»; «Un sorteo elige a los cinco que corren»; «En el escenario… una
  // práctica, una clasificación y una carrera»: los empatados (conectados) suben al escenario y manejan su auto desde el celular
  // igual que los pilotos. Con más de 5, la tómbola elige 5. Se juega con el mismo motor: mientras dura, `db.carrera` es un juego
  // de Las 500 Millas aparte (`s.dsp`, sin equipos, sin trivia y sin puntos) con los empatados de pilotos, y el juego terminado
  // queda guardado en `s.main`. Al llegar el primero a la meta vuelve el juego terminado con ese ganador del público (crown).
  // Préstamo del celular (Cote: «si alguien su celular no funcione… yo a través de mi celular escaneo el QR y le presto mi
  // teléfono»): cada auto tiene su QR en el panel (`dsp.key` + «h» + auto); el celular que lo escanea maneja ese auto, y el
  // premio sigue siendo de la persona empatada (`r.of`).
  const dspStart = (s, tied, max, now) => {
    // Corren TODOS los empatados, conectados o no (Cote, 27 dic: «si una persona no se pudiera conectar reemplazar con un teléfono y
    // ahí debería desplegarse un QR para poder reemplazar. Ese jugador»): el que no tiene el celular conectado sale en el panel con su
    // QR abierto; con más de 5, la tómbola elige entre todos los empatados
    const live = tied.slice();
    const pool = live.slice(); for (let i = pool.length - 1; i > 0; i--) { const k = crypto.randomInt(i + 1); [pool[i], pool[k]] = [pool[k], pool[i]]; }
    const picks = pool.slice(0, RIDERS); const nameOf = (t) => (s.wallets[t] || {}).name || '';
    const d = blank(s.cfg);
    d.dsp = { tied: tied.length, pts: max, of: live.length, at: now, key: crypto.randomBytes(5).toString('hex') };
    d.riders = picks.map((t, i) => ({ token: t, of: t, name: nameOf(t), horse: i, out: false, adv: 0, wins: 0, pts: 0, ok: true }));
    if (live.length > RIDERS) { d.drawRoll = { at: now, ms: picks.length * DRAW_STEP_MS + 900, pool: live.map(nameOf), picks: picks.map(nameOf), t: 'Sorteo del desempate' }; momento('tombola_gira'); } // la tómbola, como en el sorteo de pilotos
    gx(d).pausa = true; // sin la trivia del público
    s.reveal = 'tb'; d.main = s; db.carrera = d;
    return d;
  };
  const dspFin = (s, win) => {
    const m = s.main; if (!m) return;
    const D = s.dsp; const n = s.riders.length;
    db.carrera = m; m.reveal = 'podio';
    crown(m, win.of || win.token, `${tieTxt(D.pts, D.tied)}: ganó la carrera de desempate${D.of > n ? ` (corrieron ${n}, por sorteo entre las ${D.of} empatadas)` : ''}`, D.tied);
    m.rev = (m.rev || 0) + 1; save();
  };
  // El celular que escanea el QR de un auto del desempate maneja ese auto (devuelve el motivo si no se pudo)
  const dspLlave = (key, horse, token) => {
    const s = g(); token = String(token || '');
    if (!s.dsp || s.dsp.key !== key) return 'Este código QR ya no vale: pídele al animador el nuevo';
    if (!playersOf()[token]) return 'Entra primero a la sala';
    const r = s.riders.find((x) => x.horse === horse); if (!r) return 'Ese auto no corre en el desempate';
    if (r.token === token) return null;
    if (s.riders.some((x) => x.token === token)) return 'Este celular ya maneja otro auto';
    const old = r.token; r.token = token;
    if (s.run) for (const v of Object.values(s.run)) if (v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, old)) { v[token] = v[old]; delete v[old]; } // a mitad de carrera, el auto sigue donde iba
    if (s.vol) delete s.vol[horse];
    s.rev = (s.rev || 0) + 1; save(); changed();
    return null;
  };
  // (si algunos empatados no estaban conectados, corrieron solo los conectados: Cote, 13 dic)
  const tbWhy = (s) => `${tieTxt(s.tb.pts, s.tb.tied || s.tb.tokens.length)}: ganó ${s.tbp ? `la gran final (después de ${s.tbp.groups.length} carreras de clasificación)` : 'el Gran Premio Final'}${!s.tbp && s.tb.tied > s.tb.tokens.length ? ` (corrieron las ${s.tb.tokens.length} conectadas)` : s.tbp && s.tbp.tied > s.tbp.live ? ` (corrieron las ${s.tbp.live} conectadas)` : ''}`;
  // El Gran Premio Final larga solo con el botón del animador (Cote, 14 dic: «Que parta con el botón»; un rato antes partía solo a los 8 s)
  // El animador corta el desempate (si alguien dejó de tocar): gana quien tocó más; si siguen iguales, sorteo
  // Clasificación a la gran final (Cote, 19 dic: «cuando haya muchos empatados, las carreras máximo tienen que tener 8
  // competidores»; «Si hay 9, se hacen dos carreras clasificatorias de 4 y 5… Si hay 16, 2 de 8. Si hay 17… lo más
  // equitativamente dividido en 3»; «Tres mangas… hay que decir clasificación. A la gran final»; la gran final de 6: «2
  // carreras → los 3 primeros de cada una; 3 carreras → los 2 primeros»; con 4 carreras «tiene que ser equitativo… una
  // final de 8», los 2 primeros de cada una). Con 5 o más carreras (33 o más empatados) Cote no lo definió: por ahora pasa
  // el primero de cada una (la final queda de 5 a 8)
  const tbSplit = (tokens) => {
    const mix = tokens.slice(); for (let i = mix.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [mix[i], mix[j]] = [mix[j], mix[i]]; }
    const out = []; let at = 0; for (const n of tbSizes(tokens.length)) { out.push(mix.slice(at, at + n)); at += n; } // 9 → 4 y 5
    return out;
  };
  const tbNew = (s, tokens, extra) => ({ tokens, tied: s.tbp ? s.tbp.tied : tokens.length, pts: s.tbp ? s.tbp.pts : 0, start: 0, wait: true, meta: cfgOf(s).desempateToques, taps: {}, at: {}, fin: [], winner: null, ...extra });
  // termina una carrera de clasificación: pasan los primeros (en el orden de llegada; si el animador la cortó, los que más tocaron)
  const tbOrder = (tb) => tb.tokens.slice().sort((a, b) => { const fin = tb.fin || []; const fa = fin.indexOf(a); const fb = fin.indexOf(b); if (fa >= 0 || fb >= 0) return (fa < 0 ? 1e9 : fa) - (fb < 0 ? 1e9 : fb); return ((tb.taps[b] || 0) - (tb.taps[a] || 0)) || ((tb.at[a] || 0) - (tb.at[b] || 0)); });
  const tbHeatEnd = (s) => {
    const tb = s.tb; const P = s.tbp; const go = tbOrder(tb).slice(0, P.adv);
    P.done.push({ i: tb.heat, tokens: tb.tokens.slice(), adv: go }); P.qual.push(...go);
    if (tb.heat < P.groups.length) s.tb = tbNew(s, P.groups[tb.heat], { heat: tb.heat + 1 });
    else s.tb = tbNew(s, P.qual.slice(), { final: true });
  };
  const tbStop = (s) => {
    if (s.tb && s.tb.heat) { tbHeatEnd(s); return; }
    const tb = s.tb; const mt = Math.max(...tb.tokens.map((t) => tb.taps[t] || 0));
    const pick = tb.tokens.filter((t) => (tb.taps[t] || 0) === mt);
    const t = pick[pick.length > 1 ? crypto.randomInt(pick.length) : 0];
    crown(s, t, pick.length > 1 ? `${tbWhy(s)} (iban iguales: por sorteo)` : tbWhy(s));
  };

  // Mientras corre: el relato y el final a la hora exacta (sin avisar a los celulares con cada cambio de posición)
  let runTimer = null;
  const runLoop = () => {
    clearInterval(runTimer); runTimer = null;
    const s = g(); if (s.phase !== 'race' || !s.run || s.run.done) return;
    runTimer = setInterval(() => {
      const st = g(); const now = Date.now();
      if (st.phase !== 'race' || !st.run || st.run.done) { clearInterval(runTimer); runTimer = null; return; }
      // Grand Prix sin tap: la práctica y la vuelta lanzada terminan solas; los desafíos del público se agendan aquí
      if (isGp(st) && kindOf(st.run) !== 'race') { if (gpRunEnd(st, now)) { clearInterval(runTimer); runTimer = null; return; } if (desTick(st, now)) changed(); return; }
      if (checkEnd(st, now)) { clearInterval(runTimer); runTimer = null; return; }
      if (isGp(st)) { const m1 = desTick(st, now); const m2 = turboAuto(st, now); if (m1 || m2) changed(); } else roces(st, now); // Grand Prix: los roces son de verdad (en /api/carrera/drive)
      relato(st, now);
    }, 250);
    if (runTimer.unref) runTimer.unref();
  };
  setTimeout(() => { runLoop(); }, 1000); // si el servidor se reinició en medio de una carrera (o de la práctica o la vuelta lanzada)
  // ¿Terminó? Cuando cruza la meta el penúltimo (Cote por Duet, 13 dic: «todos los corredores tienen que pasar la meta
  // para poder cerrar la carrera… por lo menos hasta asegurar quién es el penúltimo»; antes terminaba con el primero):
  // así queda claro todo el orden y quién se elimina. En la final (2 autos) basta el primero. O al tope de segundos, si ya cruzó alguien.
  // Los momentos de luces de Kennedy en el Grand Prix (Code 4, rama code4/gp-luces): cada uno una sola vez por carrera, justo
  // en su momento (momentos.js solo actúa si la sala abierta es de Mercado Kennedy; al volver a la sala, el 'juego_siguiente'
  // de siempre devuelve la base). Orden: gp_semaforo (5 s antes) → gp_largada → gp_ultima_vuelta → gp_meta → gp_podio (→ premio_entrega)
  const gpMom = (run, name) => { if (!run || (run.mom || (run.mom = {}))[name]) return; run.mom[name] = 1; momento(name); };
  const gpMomTick = (s, now) => {
    const run = s.run; if (!isGp(s) || !run || kindOf(run) !== 'race' || run.done) return;
    if (now >= run.start) gpMom(run, 'gp_largada');
    const V = Math.max(1, Math.round(cfgOf(s).vueltas || 1));
    if (V > 1 && now >= run.start && !(run.mom || {}).gp_ultima_vuelta) { const st = standings(s, now); if (st.length && st[0].d >= (V - 1) * lapOf(s)) gpMom(run, 'gp_ultima_vuelta'); }
  };
  const checkEnd = (s, now) => {
    const run = s.run; if (s.phase !== 'race' || !run || run.done || now < run.start || kindOf(run) !== 'race') return false;
    const c = cfgOf(s); gpMomTick(s, now); const st0 = isGp(s) ? null : standings(s, now);
    // ronda 5 (abogado, A1 y A2): primero se avanzan todos (como gpRunEnd), así el paso por la meta queda anotado en tm.lz y la
    // última vuelta entra en «last» y «best»; la hora del cruce es ese paso (crucePreciso solo si falta), se ordena por esa hora
    // y solo se separan 1 ms dos horas exactamente iguales (antes un auto rápido que alcanzaba a uno lento en la meta salía 2.º)
    const st = isGp(s) ? (alive(s).forEach((r) => gpAdv(s, run, r, now)), standings(s, now)) : st0;
    const iMeta = Math.round((c.metaToques / lapOf(s)) * GX.LAZOS);
    const xs = cruzan(st, c.metaToques, run.reach).map((x, i) => { const lz = isGp(s) ? tmOf(run, x.r.horse).lz[iMeta] : null; return { x, i, t: lz != null ? Math.round(lz * 1000) / 1000 : crucePreciso(now, x.d - c.metaToques, velOf(s, x.r, now), run.reach) }; }).sort((a, b) => (a.t - b.t) || (a.i - b.i));
    for (const { x, t } of xs) { // la hora en que cruzó la meta da su lugar (igual en el Grand Prix)
      const vx = velOf(s, x.r, now); const first = !Object.keys(run.reach).length; let t1 = t; while (Object.values(run.reach).includes(t1)) t1 = Math.round((t1 + 0.001) * 1000) / 1000; run.reach[x.r.horse] = t1;
      (run.latR ||= {})[x.r.horse] = latOf(run, x.r); (run.vR ||= {})[x.r.horse] = vx; // (ronda 5, S1: dónde y a qué velocidad cruzó)
      if (first && st.length > 2) say(s, `¡${HORSES[x.r.horse].name} cruza la meta primero! Siguen corriendo los demás`, now);
      if (first && c.modo === 'gp') gpMom(run, 'gp_meta'); // las luces: cruza el primero
    }
    // Las 500 Millas (Cote, 27 dic: «La carrera no tiene que terminar cuando cruces solamente el primero. Tienen que cruzar por
    // lo menos los primeros tres.» «O cuatro. Si la carrera termina cuando cruzas la meta por tercera vuelta.»; se dejó en 3,
    // GP_FIN_N). Lo acordado con Cote (27 dic, por Duet): con 5 autos termina cuando cruzan 4, con 4 cuando cruzan 3, y en la final
    // (3 o menos) cruzan todos, sin tope de segundos. El modo a toques sigue con el penúltimo.
    const need = isGp(s) && !s.dsp ? (st.length <= GP_FIN_N ? st.length : Math.max(GP_FIN_N, st.length - 1)) : Math.max(1, st.length - 1); // el desempate del público, sin cambios (Cote, 27 dic: queda fuera hasta que responda)
    // El tope de segundos solo cuenta después de que alguien cruzó la meta: nunca decide al ganador (Cote, 19 dic, en la sala de
    // prueba: «acabo de ganar, pero no crucé la meta», «El ganador tiene que hacer las tres vueltas. Independiente de los toques
    // que haga», «el que llega a la tercera vuelta y pasa la meta gana»; con el tope de 30 s ganó el que iba adelante, a 555 de 750).
    // Desde el 27 dic se cuenta desde que cruza el primero (antes desde la largada: en la final del 27 dic, con el tope de 30 s, la
    // carrera terminó apenas cruzó el primero y el 2.º y el 3.º quedaron a 1,8 m de la meta). En Las 500 Millas, con 0, 30 s de
    // tope del panel (si tiene); en la final no hay tope: cruzan todos.
    const n0 = Object.keys(run.reach).length;
    const tope = isGp(s) && !s.dsp && st.length <= GP_FIN_N ? 0 /* la final: cruzan todos, sin tope (Cote, 27 dic) */ : c.topeSeg; const t1 = s.dsp ? run.start : n0 ? Math.min(...Object.values(run.reach)) : 0; // el desempate, como antes: desde la largada
    if (n0 >= need || (tope && n0 && now >= t1 + tope * 1000)) { finish(s, now); return true; }
    return false;
  };
  // Los pilotos desde los inscritos (Cote, 26 dic). Se usa con «Sortear» y, sola, al cerrarse la inscripción reabierta (Cote:
  // «Es que eso tiene que ser automático»; «Siempre que haya más inscritos de los que se necesitan los cupos, tiene que haber un
  // sorteo»): los nuevos llenan los lugares libres, con la tómbola si sobran, y cada uno confirma con el «¿Quieres jugar?».
  // Nunca con gente de la sala que no se inscribió. Devuelve el motivo si no se pudo.
  const inscLlena = (s, now) => {
    const sess = playersOf(); const on = onlineSet(); const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token));
    // Con inscripción (Cote, 26 dic): «si hay más inscritos que 5, se sortea entre ellos»; al que sale se le pregunta si
    // quiere jugar (como en el sorteo de siempre); solo entran los que siguen conectados (los virtuales cuentan como
    // conectados). Después de «Reabrir inscripción» los pilotos que ya están se mantienen y solo se completan los lugares libres
    if (s.insc.open) s.insc.open = false;
    const free = RIDERS - s.riders.length;
    if (free <= 0) return 'Ya están los 5 pilotos';
    const pool = Object.keys(s.vols).filter((t) => sess[t] && (bots.has(t) || on.has(t)) && !(s.nope && s.nope[t]) && !s.riders.some((r) => r.token === t));
    if (!pool.length) return 'No hay inscritos conectados para completar los pilotos';
    if (!s.riders.length && pool.length < 2) return 'Se inscribieron menos de 2 personas: reabre la inscripción';
    for (let i = pool.length - 1; i > 0; i--) { const k = crypto.randomInt(i + 1); [pool[i], pool[k]] = [pool[k], pool[i]]; }
    const got = pool.slice(0, free).map((t) => ({ token: t, name: sess[t].name }));
    if (pool.length > free) { s.drawRoll = { at: now, ms: got.length * DRAW_STEP_MS + 900, pool: pool.map((t) => sess[t].name), picks: got.map((x) => x.name) }; momento('tombola_gira'); } // la tómbola, como en El Festival
    s.nope ||= {};
    const n0 = s.riders.length;
    s.riders = s.riders.concat(got.map((x, i) => ({ ...x, horse: n0 + i, out: false, adv: 0, wins: 0, pts: 0, ok: true }))); // se inscribió: queda confirmado al salir, sin «¿Quieres jugar?» (Cote por Duet, 27 dic)
    for (const r of s.riders) delete s.team[r.token]; // los pilotos no son parte del público
    assignAll(s);
    return null;
  };
  // Al cerrarse la inscripción reabierta (a mano o por el reloj), los nuevos inscritos entran solos
  const inscCierra = (s, now) => { const re = s.insc && s.insc.open && s.insc.re; if (s.insc) s.insc.open = false; if (re && s.phase === 'lobby' && s.riders.length < RIDERS) inscLlena(s, now); };
  const tick = (s) => { if (s.insc && s.insc.open && Date.now() >= s.insc.until) { inscCierra(s, Date.now()); s.rev = (s.rev || 0) + 1; save(); } checkEnd(s, Date.now()); }; // (consejo, 26 dic: si el reloj cerró y entraron pilotos nuevos, queda guardado)
  // las inscripciones se cierran solas al agotarse el reloj (como en El Festival)
  setInterval(() => { const s = db.carrera; if (s && s.insc && s.insc.open && Date.now() >= s.insc.until) { inscCierra(s, Date.now()); s.rev = (s.rev || 0) + 1; save(); changed(); } }, 500).unref();

  // ---------- Lo que ven las pantallas, el panel y los celulares ----------
  const teamSize = (s, horse) => Object.values(s.team).filter((h) => h === horse).length;
  const horseOf = (s, r, now, host) => {
    const c = cfgOf(s);
    const run = s.run && s.phase === 'race' ? s.run : null;
    return {
      horse: r.horse, hname: s.dsp ? r.name : HORSES[r.horse].name /* desempate: personas, no equipos (Cote, 27 dic) */, color: HORSES[r.horse].color, name: r.name, place: placeOf(r.name), out: !!r.out, ok: r.ok !== false, wins: r.wins || 0, pts: r.pts || 0,
      adv: run ? run.adv[r.horse] || 0 : r.adv || 0, // ventaja de la largada (toques)
      lar: r.lar || 0, // puesto en la largada (desde la 2.ª carrera; 0 = todos juntos)
      nb: teamSize(s, r.horse), // cuántos eligieron ese equipo
      d: Math.round(dispOf(s, r, now) * 10) / 10,
      bot: ((db.sim && db.sim.bots) || []).some((x) => x.token === r.token) ? 1 : 0, // piloto virtual de la sala simulada (no tiene volante)
      paso: cfgOf(s).modo === 'gp' && s.vol && s.vol[r.horse] && Date.now() - s.vol[r.horse].at < 4000 ? s.vol[r.horse].paso || '' : '', // en qué paso del volante va (el panel lo dice: consejo, 21 dic)
      vol: cfgOf(s).modo === 'gp' && s.vol && s.vol[r.horse] && Date.now() - s.vol[r.horse].at < 4000 && s.vol[r.horse].on ? 1 : 0, // Grand Prix: el volante del piloto está encendido
      fin: run && run.reach[r.horse] ? Math.round((run.reach[r.horse] - run.start) * 1000) / 1000 : 0, // ya cruzó la meta: cuándo (ms desde la largada); su lugar lo da esa hora
      turbo: run ? (run.turbo[r.horse] || []).some((at) => now >= at && now - at < c.turboSeg * 1000) || starOn(run, r.horse, now) : false, // el escape encendido: turbo o estrella
      stars: run ? (run.starN || {})[r.horse] || 0 : 0, starOn: run ? starOn(run, r.horse, now) : false, starBy: run ? starBy(run, r.horse, now) : '',
      tps: run && !r.out ? Math.round(rateOf((run.rr || {})[r.token] || run.rw[r.token], now, AVG_MS, startOf(run, r.horse)) * 10) / 10 : 0, // toques por segundo del piloto: promedio de los últimos 5 s, los que tocó de verdad (sin el tope de 16; Code 0, 13 dic)
      bat: run && c.modo === 'gp' ? Math.round(batOf(s, r.horse, now).c * 100) : undefined, batOn: run && c.modo === 'gp' ? batOn(run, r.horse, now) : undefined, batN: run && c.modo === 'gp' ? batOf(s, r.horse, now).n : undefined, // Grand Prix: la batería del público (%), si anda al 100 % y cuántas lleva
      lat: run && c.modo === 'gp' ? dispLat(s, run, r, now) : undefined, // Grand Prix: dónde va de lado (el mismo `lat` del celular del piloto: -1 adentro, +1 contra el muro), para que la pantalla grande lo ponga en su carril de verdad
      kmh: run && c.modo === 'gp' && !r.out ? Math.round(velOf(s, r, now) * GP_KMH) : 0, // Grand Prix: la velocidad del auto en km/h
      v: run ? Math.round(velOf(s, r, now) * 100) / 100 : 0, // velocidad (toques por segundo, con la barra y el turbo)
      barra: run && !r.out ? Math.round(barraOf(s, r.horse, now)) : 0, // % de potencia extra que le da su barra
      sup: run ? teamOf(run, r.horse) : teamSize(s, r.horse), // cuántos forman su equipo
      turbos: run ? (run.turbo[r.horse] || []).length : 0,
      tp: run ? run.tpool[r.horse] || 0 : 0,
      need: run ? needOf(c, run, r.horse) : c.turboToques, // toques que tiene que juntar su equipo para el turbo
      token: host ? r.token : undefined,
      grid: c.modo === 'gp' && !r.out && r.lar ? { pos: r.lar, fila: r.gl > 0 ? 'afuera' : 'adentro', adv: r.adv || 0, lat: r.gl } : null, // Grand Prix: su lugar en la grilla de dos filas (pos 1 = pole, por dentro)
    };
  };
  // El podio (Cote, 12 dic: «una escalerita con el primer lugar al medio, segundo lugar y tercer lugar»): el orden de
  // llegada de la final de 3 (Cote por Code 0, 13 dic: «El podio tiene que estar en el orden que van a estar los
  // corredores… el ganador tiene que ir al medio»). Una final de 2 guardada de antes: el 3.º es el que quedó fuera antes.
  const podiumOf = (s) => {
    const fin = s.results[s.results.length - 1]; if (!fin || !fin.final) return null;
    const prev = s.results[s.results.length - 2];
    const hs = [0, 1, 2].map((i) => (fin.order[i] ? fin.order[i].horse : i === 2 && prev && prev.out != null ? prev.out : null));
    return hs.map((h, i) => { const r = h != null && s.riders.find((x) => x.horse === h); return r ? { pos: i + 1, horse: h, hname: HORSES[h].name, color: HORSES[h].color, name: r.name, place: placeOf(r.name), pts: r.pts || 0 } : null; }).filter(Boolean);
  };
  // La carrera de desempate: cada empatado es un auto pequeño en la pista (Cote, 12 dic: «En pantalla se ven todos los
  // autos en pequeño… en el desempate»): `all` con el número de cada auto y sus toques; `top`, los que van adelante con su nombre
  const tbPub = (s, now) => {
    const tb = s.tb;
    const list = tb.tokens.map((t, i) => ({ t, n: i + 1, name: (s.wallets[t] || {}).name || '', taps: tb.taps[t] || 0, at: tb.at[t] || 0 })).sort((a, b) => (b.taps - a.taps) || (a.at - b.at));
    const P = s.tbp;
    const stage = tb.heat ? `Clasificación a la gran final · carrera ${tb.heat} de ${P.groups.length}` : tb.final ? 'Gran final' : 'Gran Premio Final';
    return { stage, heat: tb.heat || 0, heats: P ? P.groups.length : 0, adv: P ? P.adv : 0, final: !!tb.final, fin: (tb.fin || []).length, qual: P ? P.qual.map((t) => (s.wallets[t] || {}).name || '') : [],
      start: tb.start, wait: !!tb.wait, meta: tb.meta, n: tb.tokens.length, tied: tb.tied || tb.tokens.length, pts: tb.pts, live: !tb.winner && !tb.wait && now >= tb.start, winner: tb.winner ? (s.wallets[tb.winner] || {}).name || '' : null,
      all: tb.tokens.map((t, i) => ({ n: i + 1, f: String((s.wallets[t] || {}).name || '').trim().split(/\s+/)[0], nm: String((s.wallets[t] || {}).name || '').trim(), taps: Math.min(tb.taps[t] || 0, tb.meta), v: tb.winner ? 0 : Math.round(rateOf(tb.rw && tb.rw[t], now, WIN_MS, tb.start) * 100) / 100 })), // v: toques por segundo, para que la pantalla lo mueva parejo entre lecturas
      top: list.slice(0, 10).map((x) => ({ n: x.n, name: x.name, taps: Math.min(x.taps, tb.meta), place: placeOf(x.name), win: x.t === tb.winner })) };
  };
  // Grand Prix: el puntaje de cada persona es 50 por desafío completado más los puntos de su equipo (Cote, 26 dic); si empatan, la suma de
  // todos sus desafíos (sin carrera de desempate a toques: Cote, 22 dic, se quita el tap)
  const dpSum = (s, t) => ((gx(s).dpAll || {})[t] || []).reduce((a, x) => a + x, 0);
  const ranking = (s) => Object.entries(s.wallets).filter(([t, w]) => w.played && !wasRider(s, t)) /* quien subió al escenario no entra al ganador del público ni al desempate (Cote por Duet, 19 dic) */.sort((a, b) => (b[1].pts - a[1].pts) || (isGp(s) ? dpSum(s, b[0]) - dpSum(s, a[0]) : ((b[1].taps || 0) - (a[1].taps || 0))));
  const common = (s, now, host) => {
    const c = cfgOf(s);
    const run = s.run && s.phase === 'race' ? s.run : null;
    const horses = s.riders.map((r) => horseOf(s, r, now, host));
    // Autos chocadores (Cote, 22 dic: «uno pasa por encima»): entre dos avisos de los celulares el servidor adelanta cada auto
    // a su velocidad; el que viene más rápido no se ve encima del de adelante: queda pegado detrás (el choque de verdad lo
    // resuelve gpChoques con el próximo aviso)
    if (run && c.modo === 'gp' && !run.done) {
      const L = lapOf(s); const hz = []; const vivos = horses.filter((h) => !h.out && !run.reach[h.horse] && h.lat != null).sort((x, y) => y.d - x.d);
      for (const h of vivos) {
        for (let k = 0; k < 6; k++) { const q = hz.find((o) => { const gg = o.d - h.d - Math.round((o.d - h.d) / L) * L; return gg >= 0 && gg < GP_LARGO && Math.abs(o.lat - h.lat) < GP_ANCHO; }); if (!q) break; const gg = q.d - h.d - Math.round((q.d - h.d) / L) * L; h.d = Math.round((h.d - (GP_LARGO - gg) - 0.001) * 1000) / 1000; }
        hz.push(h);
      }
    }
    // Grand Prix: el lugar de cada auto lo da el servidor (consejo, 21 dic: una sola verdad para la tele, el GC, el público y la cabina)
    if (run && c.modo === 'gp') { const tb = tabOf(s, now) || []; for (const h of horses) { const x = tb.find((y) => y.h === h.horse); if (x) h.pos = x.pos; } } // en la práctica y la vuelta lanzada, el orden de sus tiempos
    const lead = horses.filter((h) => !h.out).reduce((m, h) => Math.max(m, h.d), 0);
    const players = ranking(s);
    const last = s.results[s.results.length - 1] || null;
    const next = s.phase === 'result' ? s.race + 1 : s.race || 1;
    const out = {
      test: true, rev: s.rev, gen: s.gen, venue: venue(), phase: s.phase, race: s.race, races: s.dsp ? 1 : s.races || (s.riders.length ? racesOf(RIDERS) : 1), first: s.dsp ? 1 : s.phase === 'lobby' ? firstOf(s.riders.length) : s.r0 || 1, now, // `first`: la carrera con que partió (con menos pilotos, no es la 1)
      start: START, cfg: host ? c : { topeSeg: c.topeSeg, topePiloto: c.topePiloto, turboToques: c.turboToques, turboPorPersona: c.turboPorPersona, turboCuerpos: c.turboCuerpos, cuerpoToques: c.cuerpoToques, turbosPorCarrera: c.turbosPorCarrera, estrellaTps: c.estrellaTps, estrellaBono: c.estrellaBono, ventajaSeg: c.ventajaSeg, barraPct: c.barraPct, barraToques: c.barraToques, vueltas: c.vueltas, modo: c.modo, gpVmax: c.gpVmax, gpAcel: c.gpAcel, gpFreno: c.gpFreno, gpRoce: c.gpRoce, gpBatCarga: c.gpBatCarga, gpBatSeg: c.gpBatSeg },
      row: s.riders.length && c.modo !== 'gp' ? rowOf(s, next) : [], // los puntos por lugar de la carrera que viene (o la que corre); el Grand Prix sin tap no da puntos por lugar
      // Grand Prix (decisión 8 de Cote, 20 dic): entre carreras la pista sale y queda el GC; el animador la pone con
      // «Pista en pantalla» y después larga. Durante la carrera, siempre está. En El Gran Premio clásico, siempre está
      pista: c.modo !== 'gp' || s.phase === 'race' || (s.phase === 'bets' && !!s.pista),
      horses, betsUntil: s.phase === 'bets' && c.modo !== 'gp' ? s.betsUntil : 0, betsOpen: s.phase === 'bets' && (!s.betsUntil || now < s.betsUntil),
      inTeams: Object.keys(s.team).length, people: players.length,
      run: run ? { start: run.start, fin: run.fin || 0, tope: (() => { if (s.dsp) return c.topeSeg ? run.start + c.topeSeg * 1000 : 0; const tp = c.modo === 'gp' && alive(s).length <= GP_FIN_N ? 0 : c.topeSeg; const r0 = Object.values(run.reach || {}); return tp && r0.length ? Math.min(...r0) + tp * 1000 : 0; })(), /* desde que cruza el primero (27 dic) */ lead: Math.round(Math.min(lead, c.metaToques) * 10) / 10, last: lastOf(s, now), say: run.say || null, people: Object.keys(run.sup).length, early: run.early ? { horse: run.early.horse, at: startOf(run, run.early.horse), seg: run.early.ms / 1000 } : null, roces: (run.roces || []).filter((x) => now - x.at < 1500), kind: run.kind || 'race', end: run.end || 0, sup: host ? run.sup : undefined /* el panel: quién alienta a quién */ } : null,
      meta: c.metaToques,
      last: last ? { ...last, order: last.order.map((o) => ({ ...o, hname: HORSES[o.horse].name, color: HORSES[o.horse].color, place: placeOf(o.name) })) } : null,
      champion: s.champion ? { ...s.champion, hname: HORSES[s.champion.horse].name, color: HORSES[s.champion.horse].color, place: placeOf(s.champion.name) } : null,
      fx: s.phase === 'done' || s.phase === 'result' ? s.fx || 0 : 0, // la última vez que el animador tiró el champán (fuegos, serpentinas y chaya), en todos los modos
      rstep: (s.phase === 'result' || s.phase === 'done') && c.modo === 'gp' ? s.rstep || null : null, // Grand Prix: 'podio' (fijo), hasta el paso del animador
      reveal: revealOf(s), // al final: 'podio' → ('tb': carrera de desempate del público) → 'publico'
      podium: s.phase === 'done' ? podiumOf(s) : null,
      tb: s.tb ? tbPub(s, now) : null,
      dsp: s.dsp ? { tied: s.dsp.tied, pts: s.dsp.pts, of: s.dsp.of, n: s.riders.length, names: s.riders.map((r) => r.name), on: (() => { const o = onlineSet(); const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token)); return Object.fromEntries(s.riders.map((r) => [r.horse, o.has(r.token) || bots.has(r.token) ? 1 : 0])); })(), key: host ? s.dsp.key : undefined } : null, // el desempate del público de Las 500 Millas (27 dic)
      best: s.best && revealOf(s) === 'publico' ? { name: s.best.name, pts: s.best.pts, taps: s.best.taps, tied: s.best.tied, why: s.best.why, place: placeOf(s.best.name) } : null,
      pilots: s.riders.map((r) => ({ horse: r.horse, hname: s.dsp ? r.name : HORSES[r.horse].name, color: HORSES[r.horse].color, name: r.name, pts: r.pts || 0, out: !!r.out })).sort((a, b) => b.pts - a.pts),
      top: (host || s.phase !== 'done' || revealOf(s) === 'publico' ? players : []).slice(0, 10).map(([, x]) => ({ name: x.name, pts: x.pts, place: placeOf(x.name) })),
      all: host ? players.map(([t, x]) => ({ token: t, name: x.name, pts: x.pts, taps: x.taps || 0, team: s.team[t] != null ? s.team[t] : null })) : undefined,
      teams: host ? (run ? run.sup : s.team) : undefined, // el equipo de cada persona (en la carrera: con el que corre)
      vols: host ? Object.values(s.vols) : Object.keys(s.vols).length,
      // inscripción (26 dic): abierta con su reloj, cuántos se anotaron y la tómbola del sorteo entre los anotados
      insc: s.insc ? { open: !!s.insc.open, re: !!s.insc.re, until: s.insc.open ? s.insc.until : 0, used: true, n: Object.keys(s.vols).filter((t) => !(s.nope && s.nope[t])).length, libres: Object.keys(s.vols).filter((t) => !(s.nope && s.nope[t]) && !s.riders.some((r) => r.token === t)).length } : null,
      drawRoll: s.drawRoll && now - s.drawRoll.at < s.drawRoll.ms + 4000 ? s.drawRoll : null,
      volList: host ? Object.keys(s.vols).filter((t) => !s.riders.some((r) => r.token === t)).map((t) => ({ token: t, name: s.vols[t] })) : undefined,
      gcFps: host ? gcFps() : undefined, // cuadros por segundo de cada GC de OBS con El Gran Premio (los últimos 30 s)
      clas: null, // (la clasificación de toques del 20 dic: se quitó el 22 dic)
      gp: c.modo === 'gp' ? gpPub(s, now) : null, // Grand Prix sin tap: la fase, la tabla única (gp.tab), la batería de cada equipo y el desafío del público
      me: null, // lo de cada celular va aparte (meOf), siempre al final
    };
    return { out, players };
  };

  // Lo de cada celular: sus puntos, su equipo, si es piloto, su puesto (`players`: el ranking ya armado)
  const meOf = (s, token, players) => {
    const run = s.run && s.phase === 'race' ? s.run : null;
    const w = s.wallets[token];
    const rider = s.riders.find((r) => r.token === token);
    const pos = w && w.played && players.some(([t]) => t === token) ? players.filter(([, x]) => x.pts > w.pts).length + 1 : 0; // con los mismos puntos, el mismo puesto (consejo, 21 dic)
    // Mi equipo: el elegido (fuera de la carrera) o el que alienta en esta carrera
    const myTeam = run && run.sup[token] != null ? run.sup[token] : s.team[token] != null ? s.team[token] : null;
    return {
      pts: w ? w.pts : START, won: w ? w.won : 0, played: !!(w && w.played), starBono: w ? w.starBono || 0 : 0, batBono: w ? w.batBono || 0 : 0, // batBono: lo de las baterías (Grand Prix), aparte de los puntos por el lugar
      stars: s.run && s.run.starP ? s.run.starP[token] || 0 : 0, charge: s.run && s.run.sc && !s.run.done ? Math.round((s.run.sc[token] || 0) * 100) / 100 : 0, // sus estrellas en esta carrera y la carga de su batería
      team: myTeam, // el equipo que eligió (null: todavía no elige o su equipo quedó fuera)
      lost: !!(w && w.hist && w.hist.length && myTeam == null && s.riders.some((r) => r.out && w.hist[w.hist.length - 1][1] === r.horse)), // su equipo quedó fuera
      rider: rider ? { horse: rider.horse, out: !!rider.out, ok: rider.ok !== false, taps: run ? run.taps[rider.token] || 0 : 0, sent: run && run.bk && run.bk[rider.token] ? run.bk[rider.token].got + run.bk[rider.token].over : run ? run.taps[rider.token] || 0 : 0, pts: rider.pts || 0, gp: run && run.gp && run.gp[rider.token] ? { v: run.gp[rider.token].v, hit: run.gp[rider.token].hit || 0 } : null } : null,
      tsent: run && run.ttaps ? run.ttaps[token] || 0 : 0, // lo que ya mandó este celular en esta carrera: si recarga la página, sigue contando desde ahí (Cote, 19 dic: «se le cerró la pestaña»)
      sup: myTeam,
      vol: !!s.vols[token], pos: s.phase === 'done' && revealOf(s) !== 'publico' ? 0 : pos, of: players.length, // el puesto, después del ganador del público
      best: !!(s.best && s.best.token === token && revealOf(s) === 'publico'),
      tb: s.tb && s.tb.tokens.includes(token) ? { taps: s.tb.taps[token] || 0, sent: s.tb.bk && s.tb.bk[token] ? s.tb.bk[token].got + s.tb.bk[token].over : s.tb.taps[token] || 0, n: s.tb.tokens.indexOf(token) + 1 } : null, // está en la carrera de desempate
      tbq: s.tbp && revealOf(s) === 'tb' && !(s.tb && s.tb.tokens.includes(token)) ? (s.tbp.qual.includes(token) ? 'clasificado' : s.tbp.groups.some((g, i) => i >= ((s.tb && s.tb.heat) || 99) && g.includes(token)) ? 'espera' : s.tbp.groups.some((g) => g.includes(token)) ? 'fuera' : '') : '', // en la clasificación: ya pasó, espera su carrera o quedó fuera
      nuevo: !!(w && w.hist && w.hist.length && myTeam != null && w.hist[w.hist.length - 1][1] !== myTeam && s.riders.some((r) => r.out && w.hist[w.hist.length - 1][1] === r.horse)), // su equipo anterior quedó fuera y la Sala le dio otro (consejo, 21 dic)
      lastTeam: w && w.hist && w.hist.length && w.hist[w.hist.length - 1][0] === s.race ? w.hist[w.hist.length - 1][1] : null, // con qué equipo corrió la última carrera
      dp: w ? w.dp || 0 : 0, desN: w ? w.desN || 0 : 0, // Grand Prix: lo que lleva por desafíos (50 cada uno) y cuántos completó
      // lo que ya mandó en la pregunta de ahora: su puntaje recién al terminar los 10 s (consejo, 27 dic: antes se veía al responder)
      des: s.gpx && s.gpx.des && s.gpx.des.res && s.gpx.des.res[token] != null ? (Date.now() >= s.gpx.des.at + s.gpx.des.dur ? { n: s.gpx.des.n, pts: s.gpx.des.res[token] } : { n: s.gpx.des.n }) : null,
    };
  };
  // Todo junto, armado en el momento (el panel, las respuestas a las acciones y la prueba que compara con el estado común).
  // `srv`: la hora del servidor al responder (para el reloj de las pantallas); `now` es la hora de las posiciones.
  const pub = (token, host) => {
    const s = g(); tick(s);
    const now = Date.now(); const b = common(s, now, host); const o = b.out;
    delete o.me; o.srv = now; o.me = token ? meOf(s, token, b.players) : null;
    return o;
  };
  // Estado común (Code 0, 13 dic, sala de 150 personas: armar todo /api/carrera para cada celular en cada lectura era el
  // 40 % del trabajo del servidor): lo que es igual para todos se arma (y se pasa a texto) una vez cada `SHARE_MS` o
  // cuando cambia el juego (`rev`, la fase, un juego nuevo); a cada celular solo se le agrega lo suyo (`me`). Da los
  // mismos datos que antes, con las posiciones de hasta 250 ms atrás (`now` dice de cuándo son).
  const SHARE_MS = 250;
  let shared = null;
  const pubText = (token) => {
    const s = g(); tick(s);
    const now = Date.now();
    const say = s.run && s.run.say ? s.run.say.at : 0; // un relato nuevo (turbo, roce, meta) sale al tiro
    if (!shared || shared.s !== s || shared.rev !== s.rev || shared.phase !== s.phase || shared.say !== say || now - shared.at >= SHARE_MS || now < shared.at) {
      const b = common(s, now, false); const txt = JSON.stringify(b.out); // termina en «"me":null}»
      shared = { s, rev: s.rev, phase: s.phase, say, at: now, head: txt.slice(0, txt.length - '"me":null}'.length), players: b.players };
    }
    return `${shared.head}"srv":${now},"me":${token ? JSON.stringify(meOf(s, token, shared.players)) : 'null'}}`;
  };
  // Directo, sin la huella (ETag) que Express le calcula a cada respuesta: con `no-store` nadie la usa y era casi la mitad del costo
  app.get('/api/carrera', (req, res) => { const token = String(req.query.token || ''); ensure(g(), token); const txt = pubText(token); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(txt) }); res.end(txt); });
  // La telemetría de las carreras (sin nombres): las últimas líneas, o desde una hora (`?desde=` en ms)
  app.get('/api/carrera/telemetria', (req, res) => {
    const fs = require('fs'); let txt = ''; try { txt = TEL_FILE ? fs.readFileSync(TEL_FILE, 'utf8') : ''; } catch (_) { txt = ''; }
    const desde = Number(req.query.desde) || 0; const max = Math.min(20000, Number(req.query.n) || 5000);
    const rows = txt.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (_) { return null; } }).filter((x) => x && x.t >= desde);
    res.json({ rows: rows.slice(-max) });
  });
  app.get('/api/carrera/host', requireAdmin, (_req, res) => res.json(pub('', true)));

  // Pantallas que escuchan (Code 0, 13 dic: en Frida el GC de OBS iba a tirones y con 150 personas las respuestas
  // atrasadas lo desfasaban): mientras corre una carrera (o el desempate del público), 4 veces por segundo se empuja por
  // /api/live un evento con nombre propio («carrera»; las páginas que solo escuchan «cambio» no lo ven) con lo que se
  // mueve: por auto [equipo, distancia, velocidad, toques por segundo, potencia del público]; en el desempate, por persona
  // [toques, velocidad]; más la hora del servidor (`now`), `rev` y la hora del último relato (`sa`). Sin nombres. Las
  // pantallas siguen leyendo el estado completo, más lento, y lo vuelven a leer si cambia `rev`, la carrera o el relato.
  const PUSH_MS = 250;
  const r1 = (n) => Math.round(n * 10) / 10; const r2 = (n) => Math.round(n * 100) / 100;
  const pushOf = (s, now) => {
    if (s.phase === 'race' && s.run && !s.run.done) {
      const run = s.run;
      const gtab = isGp(s) ? tabOf(s, now) : null; const G = isGp(s) ? gx(s) : null;
      return { k: 'r', rev: s.rev, gen: s.gen, race: s.race, now, sa: run.say ? run.say.at : 0, last: lastOf(s, now), o: gtab ? gtab.map((x) => x.h) : undefined, // Grand Prix: el orden del servidor (el lugar de cada auto)
        gp: G ? { fase: kindOf(run) === 'prac' ? 'practica' : kindOf(run) === 'clas' ? 'clas' : 'carrera', tab: gtab, bat: Object.fromEntries(alive(s).map((r) => [r.horse, Math.round(G.bat[r.horse] || 0)])), des: desPub(G.des && !G.des.closed ? G.des : null), tev: (run.tev || []).filter((e) => now - e.at < 5000) } : undefined, // Grand Prix sin tap: la tabla única, ~4 por segundo
        h: alive(s).map((r) => [r.horse, r1(dispOf(s, r, now)), r2(velOf(s, r, now)), r1(rateOf((run.rr || {})[r.token] || run.rw[r.token], now, AVG_MS, startOf(run, r.horse))), Math.round(barraOf(s, r.horse, now)), (run.starN || {})[r.horse] || 0, starOn(run, r.horse, now) ? 1 : 0, starBy(run, r.horse, now)].concat(cfgOf(s).modo === 'gp' ? [dispLat(s, run, r, now), Math.round(batOf(s, r.horse, now).c * 100), batOn(run, r.horse, now) ? 1 : 0, Math.round((((run.gp || {})[r.token] || {}).dk || 0) * 100) / 100] : [])) }; // Grand Prix: de lado, batería, al 100 % y aspirado
    }
    const tb = s.tb;
    if (revealOf(s) === 'tb' && tb && !tb.wait && !tb.winner) {
      return { k: 't', rev: s.rev, gen: s.gen, now, t: tb.tokens.map((t) => [Math.min(tb.taps[t] || 0, tb.meta), r2(rateOf(tb.rw && tb.rw[t], now, WIN_MS, tb.start))]) };
    }
    return null;
  };
  const pushT = setInterval(() => {
    const c = db.carrera; if (!c || !c.team || (c.phase !== 'race' && c.phase !== 'done')) return; // sin juego en marcha, nada que revisar
    const s = g(); const now = Date.now(); const p = pushOf(s, now); if (p && p.gp && s.run) p.ro = (s.run.roces || []).filter((x) => now - x.at < 1500); // (Las 500 Millas: los choques de los últimos 1,5 s, para la repetición del tablero; Cote, 27 dic)
    if (p) push(p);
  }, PUSH_MS);
  if (pushT.unref) pushT.unref();

  // Cuadros por segundo del GC de OBS (Code 0, 13 dic: en Frida dibujaba unos 2 por segundo y no sabíamos por qué): el GC
  // con El Gran Premio cuenta cuántos cuadros dibuja de verdad y avisa cada 10 s. Solo el último de cada pantalla, en
  // memoria y sin datos personales; el panel lo muestra.
  const fpsBy = {};
  app.post('/api/carrera/fps', (req, res) => {
    const b = req.body || {}; const fps = Number(b.fps);
    const key = String(b.p || 'escena').replace(/[^a-z0-9/_-]/gi, '').slice(0, 40) || 'escena';
    if (!Number.isFinite(fps) || fps < 0 || fps > 1000) return fail(res, 400, 'Dato inválido');
    if (!fpsBy[key] && Object.keys(fpsBy).length >= 12) { const old = Object.keys(fpsBy).sort((a, x) => fpsBy[a].at - fpsBy[x].at)[0]; delete fpsBy[old]; }
    fpsBy[key] = { p: key, fps: Math.round(fps * 10) / 10, run: !!b.run, at: Date.now() };
    return res.json({ ok: true });
  });
  const gcFps = () => Object.values(fpsBy).filter((x) => Date.now() - x.at < 30000).sort((a, b) => a.p.localeCompare(b.p));

  // Quiero ser piloto (desde el celular, antes de sortear a los pilotos)
  app.post('/api/carrera/vol', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    seen[token] = Date.now(); // se acaba de inscribir desde su celular: está conectado
    if (s.phase !== 'lobby' || (s.riders.length && !(s.insc && s.insc.open))) return fail(res, 409, 'Los pilotos ya están elegidos');
    // con la inscripción (26 dic), como en El Festival: solo mientras está abierta; quien dijo «No, gracias» no vuelve a anotarse
    if (b.on !== false && s.insc && !s.insc.open) return fail(res, 409, 'Las inscripciones están cerradas');
    if (b.on !== false && s.nope && s.nope[token]) return fail(res, 409, 'Dijiste «No, gracias»: esta vez no corres');
    if (b.on === false) delete s.vols[token]; else s.vols[token] = pl.name;
    s.rev = (s.rev || 0) + 1; save(); // el panel lo ve en su lectura; no se avisa a todos los celulares
    return res.json({ ok: true, vol: !!s.vols[token] });
  });

  // El piloto sorteado confirma desde su celular (Cote por Duet, 13 dic: «Sí, quiero», como en El Rosko). Si dice que no,
  // sale de los pilotos, no vuelve a salir en este juego y se sortea otro en su lugar.
  app.post('/api/carrera/ok', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    const r = s.riders.find((x) => x.token === token && !x.out);
    if (!r) return fail(res, 409, 'No eres piloto');
    if (s.phase !== 'lobby') return res.json({ ok: true });
    if (b.yes === false) {
      (s.nope ||= {})[token] = 1; delete s.vols[token];
      const other = drawRiders(s, s.riders, !!s.insc)[0]; // con inscripción, otro inscrito; si no queda ninguno, el lugar queda libre
      if (other) { r.token = other.token; r.name = other.name; r.ok = false; delete s.team[other.token]; } else if (s.insc) { s.riders = s.riders.filter((x) => x !== r); const last = s.riders.find((x) => x.horse === s.riders.length); if (last) last.horse = r.horse; s.riders.sort((x, y) => x.horse - y.horse); assignAll(s); } // como «Quitar»: los demás se quedan en su auto; solo el último pasa al hueco else { r.ok = false; }
    } else { r.ok = true; }
    assignAll(s); // quien dejó de ser piloto queda en un equipo
    s.rev = (s.rev || 0) + 1; save(); changed();
    return res.json({ ok: true });
  });

  // Ya no se elige equipo (Cote, 13 dic): la Sala reparte a las personas conectadas, parejo. Queda la dirección por los
  // celulares con la página vieja abierta: responde que el equipo ya está asignado.
  app.post('/api/carrera/team', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    tick(s); ensure(s, token);
    return fail(res, 409, 'La Sala te asigna tu equipo: no hace falta elegirlo');
  });

  // Toques: el piloto corre su auto; su equipo le da potencia (la barra) y junta su turbo.
  // El celular manda la cuenta total de toques de esta carrera (`n`), cada cuarto de segundo, no un aviso por toque.
  // Grand Prix: el celular-volante del piloto avisa unas 10 veces por segundo si acelera (th) o frena (br), cuántas veces chocó
  // contra el muro desde la largada (hit, cada choque le quita casi la mitad de la velocidad) y si va fuera de la pista (off).
  // El servidor suma lo que avanzó desde el aviso anterior con lo que venía haciendo (hasta 1,5 s; si se corta la señal,
  // después suelta el acelerador) y le contesta su velocidad, para que el celular la iguale.
  app.post('/api/carrera/drive', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || ''); const now = Date.now();
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    tick(s);
    const run = s.run; const c = cfgOf(s);
    // Volante apagado (Cote por Duet, 20 dic: «No se mueve mi auto», «No toma ningún control de mi teléfono»): antes de la
    // largada el celular del piloto avisa cada segundo si su sensor anda (sen) o si acelera (th); el panel lo muestra
    if (c.modo === 'gp' && s.phase !== 'race') { const r0 = alive(s).find((r) => r.token === token); if (r0) { (s.vol || (s.vol = {}))[r0.horse] = { at: now, on: (b.sen || Number(b.th) > 0) && (!b.paso || b.paso === 'listo') ? 1 : 0, paso: ['activa', 'dale', 'nopermiso', 'rota', 'volver', 'listo'].includes(b.paso) ? b.paso : '' }; } }
    // La llegada del piloto (consejo, 21 dic: «sigue en carrera tras la meta»): si ya cruzó, el celular recibe `fin` con su
    // lugar (pl), si ganó y si era la final, también cuando su cruce terminó la carrera
    const finOf = (r) => { const res0 = s.results[s.results.length - 1]; const done0 = !!(run && run.done && res0 && res0.race === s.race); const pl = done0 ? res0.order.findIndex((o) => o.horse === r.horse) + 1 : posMap(s, now)[r.horse] || 0; const n0 = done0 ? res0.order.length : alive(s).length; return { ok: false, v: 0, fin: true, pl, of: n0, win: pl === 1, final: !!s.dsp || isFinalOf(n0), out: done0 && res0.out === r.horse, done: done0, meta: !!(run && run.reach && run.reach[r.horse] != null) }; }; // meta: si cruzó la meta (/gps ronda 5, V2: el que no la cruzó ve «No terminó»)
    if (c.modo === 'gp' && run && run.done && s.results.length) { const r0 = s.riders.find((r) => r.token === token); if (r0 && s.results[s.results.length - 1].race === s.race) return res.json(finOf(r0)); }
    if (s.phase !== 'race' || !run || run.done || c.modo !== 'gp') return res.json({ ok: false, phase: s.phase });
    const rider = alive(s).find((r) => r.token === token); if (!rider) return res.json({ ok: false });
    const t0 = startOf(run, rider.horse);
    const pedal = (x) => (x === true ? 1 : Math.max(0, Math.min(1, Number(x) || 0))); // de 0 a 1 (antes solo 0 o 1)
    const lane0 = (h) => gpCarrilLat(h); // el carril de largada (el `gpLaneLat` del celular)
    const gp = run.gp || (run.gp = {}); const g0 = gp[token] || (gp[token] = { v: 0, at: t0, th: 0, br: 0, off: 0, hit: 0, dk: 0, lat: run.lat0 && run.lat0[rider.horse] != null ? run.lat0[rider.horse] : rider.gl != null ? rider.gl : undefined }); // parte en su fila de la grilla
    const setLat = () => { if (b.lat != null && Number.isFinite(Number(b.lat))) g0.lat = Math.round(Math.max(GP_LAT_MIN, Math.min(GP_LAT_MURO, Number(b.lat))) * 100) / 100; }; // dónde va de lado (el auto entero en el asfalto: /gps, Cote 23 dic)
    // La largada (Cote, 22 dic: «No es necesario penalizar ni decir que uno tuvo una partida en falso. Simplemente, cuando
    // empieza, se destraba el acelerador nomás»): durante el semáforo el acelerador está trabado (apretarlo no hace nada, sin
    // castigo ni aviso) y al apagarse las luces se destraba. Acelerar dentro de los 300 ms después es la salida perfecta (+1,5 por 1 s)
    if (now < t0) { setLat(); return res.json({ ok: false, wait: t0 - now }); }
    if (run.reach[rider.horse]) return res.json(finOf(rider));
    if (!g0.go) { g0.go = 1; if (pedal(b.th) > 0.5 && now - t0 <= 300) g0.pb = t0 + 1000; }
    const kind = kindOf(run); const ghost = kind !== 'race'; // la práctica y la vuelta lanzada: sin aspirado (los choques, en todas las etapas: autos chocadores, Cote 22 dic)
    const com = (r) => (run.adv[r.horse] || 0) + (run.dist[r.token] || 0);
    for (const r of alive(s)) gpAdv(s, run, r, now); // todos los autos llevados hasta ahora (para el aspirado, el bloqueo y el roce)
    // El muro sin rebote (sim racing, 22 dic): el celular dice cuántas veces tocó el muro (hit) y cuánto perdió la última (hl,
    // del 12 al 35 % según el ángulo por la velocidad); el acelerador se corta 0,3 s solo si perdió más del 25 %
    const hit = Math.max(0, Math.floor(Number(b.hit) || 0));
    if (hit > g0.hit) { const hl = Math.max(0.12, Math.min(0.35, Number(b.hl) || 0.2)); g0.v *= Math.pow(1 - hl, Math.min(3, hit - g0.hit)); g0.hit = hit; if (hl > GP_MURO_CORTE) g0.nt = Math.max(g0.nt || 0, now + GP_MURO_CORTE_MS); tmOf(run, rider.horse).inc += 1; }
    g0.lb = b.lb ? 1 : 0; // (los pilotos virtuales leen su lat del servidor: el empujón de lado no se les suma dos veces)
    g0.th = pedal(b.th); g0.br = pedal(b.br); g0.off = b.off ? 1 : 0; g0.sl = Math.max(0, Math.min(1, Number(b.sl) || 0)); setLat();
    if (g0.lp) { g0.lat = Math.round(Math.max(GP_LAT_MIN, Math.min(GP_LAT_MURO, (g0.lat || 0) + g0.lp)) * 100) / 100; } // el empujón de lado que le dio otro auto (se lo cuenta al celular abajo)
    const lp = g0.lp || 0; g0.lp = 0;
    const lat = g0.lat != null ? g0.lat : lane0(rider.horse);
    const others = alive(s).filter((r) => r !== rider && !run.reach[r.horse]).map((r) => { const o = gp[r.token] || {}; return { r, o, d: distOf(s, r, now), v: o.v || 0, lat: o.lat != null ? o.lat : latOf(run, r) }; });
    const d = distOf(s, rider, now);
    // la salida de cada curva (para el «turbo perfecto») y el corte de pista
    { const kk = gpCurva(d / lapOf(s)); if ((g0.kPrev || 0) >= 0.3 && kk < 0.3) g0.cOut = now; g0.kPrev = kk; }
    tmCut(s, run, rider, lat, d, now);
    // El aspirado («aspirar más lejos», Cote, 20 dic): detrás de otro, de 2 a 18 toques y a menos de 0,6 de lado; al salir
    // hacia el lado para pasarlo, el empuje se mantiene 0,8 s; entra y sale suave (0,6 s). En la práctica y la vuelta lanzada, no.
    let want = 0; let side = 0;
    if (!ghost) for (const o of others) { const gap = o.d - d; want = Math.max(want, gpRebufo(gap, Math.abs(o.lat - lat))); side = Math.max(side, gpRebufo(gap, 0)); }
    if (want > 0) { g0.dkAt = now; g0.dkw = want; } else if (side > 0 && now - (g0.dkAt || 0) < 800) want = g0.dkw || 0;
    const dtk = Math.min(3, Math.max(0, (now - (g0.dkT || now)) / 1000)); g0.dkT = now; g0.dk = (g0.dk || 0) + (want - (g0.dk || 0)) * (1 - Math.exp(-dtk / 0.6));
    // Autos chocadores (Cote, 22 dic): el choque entre todos los autos (gpChoques); lo que corrió de lado a este auto le llega
    // a su celular ahora (lp), junto con lo que le corrieron los otros desde su aviso anterior
    gpChoques(s, run, now); const lp2 = g0.lp || 0; g0.lp = 0; const pushLat = lp + lp2;
    tel({ t: now, race: s.race, car: rider.horse, gp: 1, th: g0.th, br: g0.br, off: g0.off, hit: g0.hit, lat: g0.lat, dk: Math.round(g0.dk * 100) / 100, v: Math.round(g0.v * 10) / 10, d: Math.round(d * 10) / 10 });
    checkEnd(s, now);
    if (run.reach[rider.horse]) return res.json(finOf(rider)); // cruzó la meta en este tramo
    const bat = batOf(s, rider.horse, now); const tu = turOf(run, rider.horse); const tm = tmOf(run, rider.horse);
    const tab = tabOf(s, now) || []; const ord = tab.map((x) => x.h); // el orden del servidor: el lugar y los adelantamientos de la cabina son los mismos de la tele
    return res.json({ ok: true, kind, pos: ord.indexOf(rider.horse) + 1, of: ord.length, ord, v: Math.round(g0.v * 1000) / 1000, m: Math.round(gpMult(run, rider, g0, now) * 1000) / 1000, dk: Math.round(g0.dk * 100) / 100, d: Math.round(d * 10) / 10,
      bat: Math.round(bat.c * 100), batOn: bat.on > now ? Math.round((bat.on - now) / 100) / 10 : 0, nt: g0.nt > now ? 1 : 0, pb: g0.pb ? 1 : 0, lp: Math.round(pushLat * 100) / 100,
      tu: tu && now < tu.to + 1500 ? { k: tu.k, to: tu.to, ms: tu.to - tu.from } : null,
      tm: { cur: kind === 'clas' ? (tm.ct != null ? tm.ct : tm.lz[0] != null ? now - tm.lz[0] + tm.cuts * GX.CORTE_PEN : 0) : tm.lap0 != null ? now - tm.lap0 : 0, last: tm.last || 0, best: tm.best || 0, laps: tm.laps, cuts: tm.cuts, ct: tm.ct, lz: tm.li },
      cho: g0.cho || 0, chf: g0.chf || 0, // los choques de este auto (el celular sacude la cámara cuando sube)
      o: others.map((o) => [o.r.horse, Math.round(distOf(s, o.r, now) * 10) / 10, Math.round((o.o.v || 0) * 100) / 100, Math.round(latOf(run, o.r) * 100) / 100]) }); // los otros autos: equipo, distancia, velocidad y de lado
  });
  // (el turbo del piloto ya no se pide: es automático al llenarse la batería, turboAuto; Cote, 26 dic)
  // La pregunta de la trivia del público: un solo envío por persona {n, alt (0 a 3; -1 = se acabó el tiempo)}
  app.post('/api/carrera/des', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || ''); const now = Date.now();
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    const G = gx(s); const d = G.des;
    // (fiesta, 26 dic) si ya respondió a tiempo esa pregunta, su resultado y la correcta cada vez que los pida después de los
    // 10 s, también después del cierre o con otra pregunta en juego (mala señal)
    const hd = (G.trivH || {})[Number(b.n)];
    if (isGp(s) && hd && hd.res[token] != null && (hd.closed || now >= hd.at + hd.dur)) return res.json({ ok: true, ya: 1, pts: hd.res[token], bien: hd.ok });
    if (!isGp(s) || !d || d.closed || Number(b.n) !== d.n) return res.json({ ok: false, motivo: 'no' });
    if (now < d.at) return res.json({ ok: false, motivo: 'antes' });
    if (now > d.cierre) return res.json({ ok: false, motivo: 'tarde' });
    if (isRider(s, token)) return res.json({ ok: false, motivo: 'piloto' });
    // (fiesta, 26 dic) el resultado y la correcta, recién al terminar los 10 s (antes, el primero que responde se lo podía decir
    // a la mesa); hasta entonces solo «recibida». El celular vuelve a preguntar al terminar el tiempo
    const yaSe = now >= d.at + d.dur;
    if (d.res[token] != null) return res.json(yaSe ? { ok: true, ya: 1, pts: d.res[token], bien: d.ok } : { ok: true, ya: 1, espera: d.at + d.dur });
    const run = s.run; let h = run ? run.sup[token] : s.team[token];
    if (h == null) { seen[token] = now; h = assignOne(s, token, pl.name, countsOf(s)); }
    if (h == null) return res.json({ ok: false, motivo: 'equipo' });
    // la respuesta es la alternativa elegida (alt 0 a 3; -1 = se acabó el tiempo): correcta 100, si no 0
    const alt = Math.round(Number(b.alt)); if (!Number.isFinite(alt) || alt < -1 || alt > 3) return fail(res, 400, 'Dato inválido');
    const p = alt === d.ok ? 100 : 0;
    wallet(s, token, pl.name); if (run && run.act) run.act[token] = 1;
    d.res[token] = p;
    return res.json(yaSe ? { ok: true, pts: p, h, bien: d.ok } : { ok: true, h, espera: d.at + d.dur });
  });
  app.post('/api/carrera/tap', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || ''); const now = Date.now();
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    tick(s);
    // La carrera de desempate del público: solo los empatados; el primero que llega a la meta gana
    if (s.phase === 'done' && revealOf(s) === 'tb' && s.tb) {
      const tb = s.tb; if (!tb.tokens.includes(token)) return res.json({ ok: false, tb: false });
      if (tb.wait) return res.json({ ok: false, wait: 1000 });
      if (now < tb.start) return res.json({ ok: false, wait: tb.start - now });
      const n = Math.max(0, Math.floor(Number(b.n) || 0));
      const tp = cfgOf(s).topePiloto; const cap = tp > 0 ? Math.ceil(((now - tb.start) / 1000) * tp) + 3 : Infinity; // con tope propio (si se vuelve a poner), ese
      const prev = tb.taps[token] || 0; const take = bucket(tb.bk || (tb.bk = {}), token, n, now, tb.start); // lo creíble, como los pilotos
      tb.taps[token] = Math.min(prev + take, cap);
      if (tb.taps[token] !== prev) { tb.at[token] = now; const rw = tb.rw || (tb.rw = {}); (rw[token] || (rw[token] = [])).push([now, tb.taps[token] - prev]); } // para la velocidad de cada auto (que se mueva fluido)
      if (tb.heat) { if (tb.taps[token] >= tb.meta && !tb.fin.includes(token)) { tb.fin.push(token); if (tb.fin.length >= Math.min(s.tbp.adv, tb.tokens.length)) tbHeatEnd(s); changed(); } }
      else if (!tb.winner && tb.taps[token] >= tb.meta) { crown(s, token, tbWhy(s)); changed(); }
      return res.json({ ok: true, tb: true, taps: tb.taps[token], meta: tb.meta, winner: !!tb.winner });
    }
    // Grand Prix sin tap (Cote, 22 dic: «el TAP es algo que deberíamos quitar»): en el Grand Prix nadie toca repetido; los
    // celulares de antes que todavía manden toques reciben que no cuentan
    if (isGp(s)) return res.json({ ok: false, sintap: true, phase: s.phase });
    const run = s.run;
    if (s.phase !== 'race' || !run || run.done) return res.json({ ok: false, phase: s.phase });
    const rider = alive(s).find((r) => r.token === token);
    const own = rider ? rider.horse : run.sup[token]; // el que ganó la carrera anterior (y su barra) parte antes
    const t0 = own != null ? startOf(run, own) : run.start;
    if (now < t0) return res.json({ ok: false, wait: t0 - now });
    const cap = Math.ceil(((now - t0) / 1000) * MAX_RATE) + 3;
    const n = Math.max(0, Math.floor(Number(b.n) || 0));
    if (rider) {
      const tp = cfgOf(s).topePiloto; // con tope propio (si se vuelve a poner; Code 0, 13 dic), ese
      const capP = tp > 0 ? Math.ceil(((now - t0) / 1000) * tp) + 3 : Infinity;
      const prev = run.taps[token] || 0; const take = bucket(run.bk || (run.bk = {}), token, n, now, t0); // sin tope, salvo lo que no es creíble (más de 18 por segundo)
      run.taps[token] = Math.min(prev + take, capP);
      const delta = run.taps[token] - prev;
      const hb = run.hb || (run.hb = {}); const r5 = run.r5 || (run.r5 = {});
      const last = hb[token] || t0; const gap = now - last > GAP_MS; // venía sin señal
      const ghost = ghostOf(s, run, rider, now); // lo que ya avanzó con la inercia
      // los toques atrasados se reparten en el tiempo que estuvo sin señal (la tarjeta no salta a 26 ni el auto acelera de golpe)
      const spread = (list, k) => { if (!gap || k < 2) { list.push([now, k]); return; } const parts = Math.min(8, Math.ceil((now - last) / 500)); for (let i = 1; i <= parts; i++) list.push([last + ((now - last) * i) / parts, k / parts]); };
      // los toques que cuentan, para su tarjeta (desde el 19 dic, lo que no es creíble tampoco sale en la tarjeta)
      const rr = run.rr || (run.rr = {});
      if (delta > 0) spread(rr[token] ||= [], delta);
      let add = delta * (1 + barraOf(s, rider.horse, now) / 100); // la barra empuja cada toque
      // Inercia (Cote por Duet, 19 dic: «si te entran de sopetón… lo descuentas de los 3 segundos… si tiene un superávit, avanza
      // más rápido. Y si no, se le descuenta y anda un poquito más lento hasta que recupere»): lo que avanzó sin señal queda; si los
      // toques atrasados son más, avanza la diferencia; si son menos, la deuda se paga con la mitad de cada toque siguiente.
      const debt = run.debt || (run.debt = {});
      if (ghost > 0) { if (add >= ghost) add -= ghost; else { debt[token] = (debt[token] || 0) + ghost - add; add = 0; } run.dist[token] = (run.dist[token] || 0) + ghost; }
      else if (debt[token] > 0 && add > 0) { const pay = Math.min(debt[token], (add * 2) / 3); debt[token] -= pay; add -= pay; } // cada toque vale un tercio hasta pagar (Cote por Duet, 19 dic: «Un tercio hasta pagar la deuda»)
      if (add > 0) run.dist[token] = (run.dist[token] || 0) + add;
      const bk = run.bk[token];
      const dr = b.dr && typeof b.dr === 'object' ? Object.fromEntries(Object.entries(b.dr).filter(([k, v]) => /^[a-z]{1,6}$/.test(k) && Number.isFinite(Number(v))).slice(0, 8).map(([k, v]) => [k, Math.max(0, Math.floor(Number(v)))])) : null; // toques que el celular no contó, y por qué (consejo, 20 dic: la carrera 2 de Cote)
      tel({ t: now, race: s.race, car: rider.horse, ms: now - last, n, take, dr, over: bk ? bk.over : 0, ghost: Math.round(ghost * 10) / 10, debt: Math.round((debt[token] || 0) * 10) / 10, d: Math.round(distOf(s, rider, now) * 10) / 10, tps: Math.round(rateOf(run.rw[token], now, AVG_MS, t0) * 10) / 10 });
      if (delta) spread(run.rw[token] ||= [], delta);
      hb[token] = now; r5[token] = rateOf(run.rw[token], now, AVG_MS, t0);
      if (add || ghost) checkEnd(s, now);
      return res.json({ ok: true, taps: run.taps[token] });
    }
    // La barra: el equipo de cada persona en esta carrera (quien todavía no tenía, queda en el más chico: Cote, 13 dic)
    const c = cfgOf(s);
    let horse = run.sup[token];
    if (horse == null) {
      seen[token] = now;
      horse = assignOne(s, token, pl.name, countsOf(s));
      if (horse == null) return res.json({ ok: false });
      run.ttaps[token] = Math.min(n, cap); (run.traw || (run.traw = {}))[token] = n; s.rev = (s.rev || 0) + 1; return res.json({ ok: true, horse }); // cuenta desde aquí
    }
    // La cuenta de toques de esa persona volvió a partir de cero (se reinició el celular o la sala simulada): lo que manda
    // ahora se suma a lo que ya llevaba, en vez de no contar nada hasta pasar la cuenta anterior (20 dic: «No alcanza a
    // cargar el público», la potencia quedaba en +0 %)
    const raw = run.traw || (run.traw = {}); const off = run.toff || (run.toff = {});
    if (raw[token] != null && n + 2 < raw[token]) off[token] = run.ttaps[token] || 0;
    raw[token] = n;
    const prev = run.ttaps[token] || 0; run.ttaps[token] = Math.max(prev, Math.min((off[token] || 0) + n, cap));
    const delta = run.ttaps[token] - prev;
    if (delta) { (run.sw[horse] ||= []).push([now, delta]); const w = s.wallets[token]; if (w) w.taps = (w.taps || 0) + delta; }
    { const pr = run.pr || (run.pr = {}); const o = pr[token]; const from = o ? o.at : Math.max(t0, now - 1750); // el ritmo de esta persona desde su envío anterior
      pr[token] = { h: horse, r: delta / Math.max(0.25, Math.min(3, (now - from) / 1000)), at: now }; }
    const out = { ok: true, horse, barra: Math.round(barraOf(s, horse, now)) };
    // La estrella: la batería de cada persona se carga como un generador (sube con su ritmo, baja si afloja; con menos de
    // unos 10 toques por segundo se queda a medio camino); al llegar al 100 % le manda una estrella al auto de su equipo
    if (c.modo === 'gp') { const bt = batOf(s, horse, now); out.sp = Math.round(bt.c * 100) / 100; out.bat = bt.n; out.batOn = bt.on > now ? 1 : 0; } // Grand Prix: la barrita del celular es la batería de su equipo (sin estrellas)
    else if (c.estrellaTps > 0) {
      const sc = run.sc || (run.sc = {}); const sa = run.sa || (run.sa = {});
      const gap = Math.min(30000, Math.max(250, now - (sa[token] || Math.max(t0, now - 1750)))); sa[token] = now;
      sc[token] = starCharge(sc[token] || 0, delta / (gap / 1000), gap, c.estrellaTps);
      if (sc[token] >= 1) {
        sc[token] = 0;
        const r = alive(s).find((x) => x.horse === horse);
        if (r && !run.reach[horse]) {
          const zs = (run.star || (run.star = {}))[horse] || (run.star[horse] = []); const z = zs[zs.length - 1];
          if (z && now < z.to) z.to = now + c.estrellaSeg * 1000; // mientras dura, otra estrella la alarga
          else { const v = velOf(s, r, now); zs.push({ from: now, to: now + c.estrellaSeg * 1000, v, p: c.estrellaPct }); }
          (run.stars || (run.stars = [])).push({ horse, name: pl.name, at: now }); if (run.stars.length > 400) run.stars.splice(0, 100);
          const sn = run.starN || (run.starN = {}); sn[horse] = (sn[horse] || 0) + 1;
          const sp = run.starP || (run.starP = {}); sp[token] = (sp[token] || 0) + 1; // cuántas mandó cada persona
          out.star = true; s.rev = (s.rev || 0) + 1;
        }
      }
      out.sp = Math.round(sc[token] * 100) / 100; out.stars = (run.starP || {})[token] || 0;
    }
    // Turbo: los mismos toques juntan para el turbo de su piloto (todos los equipos)
    out.last = lastOf(s, now);
    const need = needOf(c, run, horse);
    if ((run.turbo[horse] || []).length >= c.turbosPorCarrera) return res.json(out);
    run.tpool[horse] = (run.tpool[horse] || 0) + delta;
    if (run.tpool[horse] >= need) {
      run.tpool[horse] = 0;
      (run.turbo[horse] ||= []).push(now);
      say(s, `¡Turbo para ${HORSES[horse].name}!`, now);
    }
    return res.json({ ...out, tp: run.tpool[horse] || 0, need });
  });

  // ---------- El panel del animador ----------
  const drawRiders = (s, keep, soloAnot) => { // soloAnot: solo entre los que se anotaron (inscripción, 26 dic)
    const sess = playersOf();
    const taken = new Set(keep.map((r) => r.token).concat(Object.keys(s.nope || {}))); // quien dijo «No, gracias» no vuelve a salir
    const pool = (list) => { const a = list.filter((t) => !taken.has(t)); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // Las personas de verdad antes que las virtuales de la sala simulada (Cote, 19 dic: pidió ser piloto en la prueba y salieron 5 virtuales)
    const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token));
    const real = (list) => list.filter((t) => !bots.has(t)); const virt = (list) => list.filter((t) => bots.has(t));
    const vl = Object.keys(s.vols).filter((t) => sess[t]); const rl = Object.keys(sess).filter((t) => !s.vols[t]);
    return [...pool(real(vl)), ...pool(virt(vl)), ...(soloAnot ? [] : [...pool(real(rl)), ...pool(virt(rl))])].map((t) => ({ token: t, name: sess[t].name }));
  };
  app.post('/api/carrera/host', requireAdmin, (req, res) => {
    const b = req.body || {}; const action = String(b.action || ''); let s = g(); const now = Date.now();
    if (roscoBusy()) return fail(res, 409, 'El Rosko está en juego: este juego se juega cuando termine la partida');
    tick(s);
    if (action === 'new') { db.carrera = blank(s.cfg); s = db.carrera; clearInterval(runTimer); runTimer = null; } else if (action === 'cfg') {
      if (s.phase === 'race') return fail(res, 409, 'Espera que termine la carrera');
      const nc = { ...cfgOf(s) };
      for (const [k, [lo, hi]] of Object.entries(LIM)) if (b.cfg && b.cfg[k] != null && b.cfg[k] !== '') { const v = Number(String(b.cfg[k]).replace(',', '.')); if (Number.isFinite(v)) nc[k] = Math.max(lo, Math.min(hi, v)); }
      if (b.cfg && (b.cfg.modo === 'tap' || b.cfg.modo === 'gp')) nc.modo = b.cfg.modo; // El Gran Premio o Grand Prix
      if (b.cfg && b.cfg.tabla != null && String(b.cfg.tabla).trim()) {
        const t = parseTabla(b.cfg.tabla); if (!t) return fail(res, 400, 'La tabla de puntos: números separados por comas y cada carrera separada por «/»');
        nc.tabla = t.map((r) => r.join(',')).join(' / ');
      }
      s.cfg = fixCfg(nc);
    } else if (action === 'inscribir') { // abrir o cerrar la inscripción de pilotos (como en El Festival, Cote 26 dic); con pilotos ya
      // arriba es «Reabrir inscripción» (Cote: «mantienes a los que ya están, para agregar a los que falten»)
      if (s.phase !== 'lobby') return fail(res, 409, 'Los pilotos ya corrieron');
      if (b.on !== false && b.on !== 0 && b.on !== '0' && s.riders.length >= RIDERS) return fail(res, 409, 'Ya están los 5 pilotos');
      if (b.on === false || b.on === 0 || b.on === '0') { if (s.insc && s.insc.open) inscCierra(s, now); } else {
        s.insc = { open: true, at: now, until: now + INSC_MS, re: s.riders.length > 0 }; s.drawRoll = null; // `re`: «Reabrir inscripción» con pilotos arriba
        for (const t of Object.keys(s.vols)) if (s.nope && s.nope[t]) delete s.vols[t];
      }
    } else if (action === 'riders') { // los pilotos: sin inscripción, el sorteo de 5 entre todos (como antes); con inscripción, entre los inscritos
      if (s.phase !== 'lobby') return fail(res, 409, 'Los pilotos ya corrieron: empieza un juego nuevo');
      // Ya no se sortea entre todos los de la sala cuando se inscriben menos de 2 (Cote, 1 ene: «Saca ese sorteo»): con
      // inscripción, siempre entre los inscritos; si no alcanzan, el panel reabre la inscripción
      if (b.todos) return fail(res, 409, 'Ya no se sortea entre todos los de la sala: reabre la inscripción');
      if (!s.insc) { // sin inscripción (el modo a toques y las pruebas; Las 500 Millas del panel siempre abre la inscripción): el sorteo de siempre
        const got = drawRiders(s, []).slice(0, RIDERS);
        if (got.length < 2) return fail(res, 409, 'Se necesitan al menos 2 personas en la sala para correr');
        s.nope = {};
        s.riders = got.map((p, i) => ({ ...p, horse: i, out: false, adv: 0, wins: 0, pts: 0, ok: false })); // cada piloto confirma en su celular (Cote, 13 dic)
      } else {
        const err = inscLlena(s, now); if (err) return fail(res, 409, err);
      }
      for (const r of s.riders) delete s.team[r.token]; // los pilotos no son parte del público
      assignAll(s); // y el público queda repartido en los equipos, parejo (Cote, 13 dic)
    } else if (action === 'swap') { // cambiar a un piloto (no subió o no quiere) por otro sorteado
      if (s.phase !== 'lobby') return fail(res, 409, 'Ya no se pueden cambiar los pilotos');
      const i = Number(b.horse); const r = s.riders.find((x) => x.horse === i);
      if (!r) return fail(res, 400, 'Ese auto no tiene piloto');
      const other = drawRiders(s, s.riders, !!s.insc)[0]; // con inscripción, solo entre los inscritos
      if (!other) return fail(res, 409, s.insc ? 'No hay más inscritos para sortear: reabre la inscripción' : 'No hay más personas en la sala para sortear');
      delete s.vols[r.token]; r.token = other.token; r.name = other.name; r.ok = false; delete s.team[other.token];
      assignAll(s); // el que dejó de ser piloto queda en un equipo
    } else if (action === 'quitar') { // quitar a un piloto sin sortear a nadie (consejo, 26 dic: el que se fue puede dejar el celular abierto)
      if (s.phase !== 'lobby') return fail(res, 409, 'Ya no se pueden cambiar los pilotos');
      const r = s.riders.find((x) => x.horse === Number(b.horse)); if (!r) return fail(res, 400, 'Ese auto no tiene piloto');
      if (s.riders.length <= 2) return fail(res, 409, 'El juego necesita al menos 2 pilotos');
      delete s.vols[r.token]; s.riders = s.riders.filter((x) => x !== r);
      // los demás conservan su equipo y su confirmación; si queda un hueco de color, el último auto pasa a ese lugar (como al sortear
      // con menos): los autos siempre van seguidos desde el Rojo y la carrera parte según cuántos quedan (`firstOf`)
      const last = s.riders.find((x) => x.horse === s.riders.length); if (last) last.horse = r.horse;
      s.riders.sort((x, y) => x.horse - y.horse);
      assignAll(s); // el que salió queda en un equipo del público
    } else if (action === 'pick') { // hacer piloto a una persona puntual de «Quieren ser pilotos» (Cote, 19 dic): toma el lugar de un piloto virtual o de uno que no ha confirmado
      if (s.phase !== 'lobby') return fail(res, 409, 'Ya no se pueden cambiar los pilotos');
      const sess = playersOf(); const tok = String(b.token || ''); if (!sess[tok]) return fail(res, 400, 'Esa persona no está en la sala');
      if (s.riders.some((x) => x.token === tok)) return fail(res, 409, 'Ya es piloto');
      const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token));
      const r = b.horse != null ? s.riders.find((x) => x.horse === Number(b.horse)) : (s.riders.slice().reverse().find((x) => bots.has(x.token) && !x.ok) || s.riders.slice().reverse().find((x) => bots.has(x.token)) || s.riders.slice().reverse().find((x) => !x.ok));
      if (!r) return fail(res, 409, 'Todos los pilotos ya confirmaron: usa «Cambiar» en el que quieras sacar');
      delete s.vols[r.token]; r.token = tok; r.name = sess[tok].name; r.ok = false; delete s.team[tok]; if (s.nope) delete s.nope[tok];
      assignAll(s);
    } else if (action === 'confirm') { // confirmar a mano a un piloto que ya está en el escenario y no contestó
      if (s.phase !== 'lobby') return fail(res, 409, 'Los pilotos ya corrieron');
      const r = s.riders.find((x) => x.horse === Number(b.horse)); if (!r) return fail(res, 400, 'Ese auto no tiene piloto');
      r.ok = true;
    } else if (action === 'open') { // abrir el tiempo para elegir o cambiar de equipo antes de la carrera siguiente
      if (s.phase !== 'lobby' && s.phase !== 'result') return fail(res, 409, s.phase === 'done' ? 'El juego ya terminó: empieza uno nuevo' : 'Ya se está eligiendo equipo');
      if (s.riders.length === 1) return fail(res, 409, 'Falta al menos otro piloto: reabre la inscripción'); // mínimo 2, como en «Quitar»
      if (s.riders.length < 2) return fail(res, 409, 'Primero sortea a los pilotos');
      if (s.phase === 'lobby' && s.riders.some((r) => r.ok === false)) return fail(res, 409, 'Falta que confirmen todos los pilotos');
      if (s.phase === 'lobby') { s.races = s.dsp ? 1 : racesOf(RIDERS); s.r0 = s.dsp ? 1 : firstOf(s.riders.length); s.race = s.r0 - 1; } // (el desempate del público: una sola carrera) // con menos de 5 pilotos se salta las primeras carreras (Cote, 26 dic)
      batApply(s); // el bono de baterías, si el animador no pasó por el ranking
      s.race += 1; s.phase = 'bets'; s.run = null;
      // La largada (Cote, 13 dic): en la 1.ª carrera, todos juntos; desde la 2.ª, en el orden en que llegaron a la anterior
      const prevR = s.results[s.results.length - 1]; const step = Number(cfgOf(s).largadaToques) || 0;
      const grid = prevR ? prevR.order.map((o) => s.riders.find((r) => r.horse === o.horse)).filter((r) => r && !r.out) : [];
      for (const r of s.riders) { r.adv = 0; r.lar = 0; r.gl = null; }
      s.clas = null;
      if (cfgOf(s).modo === 'gp') { gridSet(s, grid.length ? grid : alive(s)); const G = gx(s); G.fase = grid.length ? 'parrilla' : ''; G.parrAt = grid.length ? now : 0; G.des = null; } // Grand Prix: siempre en dos filas tipo F1 (1.ª carrera: por número de auto hasta la vuelta lanzada; desde la 2.ª, la parrilla por el orden de llegada)
      else grid.forEach((r, i) => { r.lar = i + 1; r.adv = step * (grid.length - 1 - i); });
      for (const w of Object.values(s.wallets)) w.won = 0;
      const c = cfgOf(s); s.betsUntil = c.apuestaSeg && c.modo !== 'gp' ? now + c.apuestaSeg * 1000 : 0; s.pista = false; // Grand Prix: la preparación no tiene tiempo fijo
      assignAll(s); // la gente del equipo eliminado (y quien llegó entre carreras) queda en los que siguen, parejo
    } else if (action === 'pista') { // Grand Prix: la pista en pantalla, antes de largar (decisión 8 de Cote, 20 dic)
      if (s.phase !== 'bets') return fail(res, 409, 'Primero abre la carrera');
      s.pista = true;
    } else if (action === 'go') { // largar: se cierran los equipos, cuenta regresiva y a correr hasta la meta
      if (s.phase !== 'bets') return fail(res, 409, 'Primero abre la elección de equipos');
      // El orden del Grand Prix (Cote, 26 dic: «Primero, tener tiempo para que todos configuren su equipo. Luego, una sesión de
      // práctica. Luego, una clasificación. Y luego comienzan las carreras. Entre las carreras no hay más clasificaciones»): la
      // primera carrera que se corre (con menos pilotos, la 2 o la final) larga solo con la clasificación hecha; las siguientes,
      // en el orden de llegada de la anterior (`sinClas`: solo las pruebas de otras partes del juego; el panel y /cc no lo mandan)
      if (cfgOf(s).modo === 'gp' && !unaCarrera && !b.sinClas && !s.results.length && !(gx(s).clas && gx(s).clas.done)) return fail(res, 409, 'Primero la práctica y la clasificación (una vuelta lanzada)');
      // Grand Prix: no larga con un volante apagado (Code 0 por Cote, 20 dic: en el iPhone el permiso duraba medio segundo); los virtuales no cuentan
      if (cfgOf(s).modo === 'gp' && !b.forzar) {
        const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token));
        const onD = s.dsp ? onlineSet() : null; const off = alive(s).filter((r) => !bots.has(r.token) && !(onD && !onD.has(r.token)) /* desempate: el auto sin celular conectado no frena la largada (queda quieto) */ && !(s.vol && s.vol[r.horse] && now - s.vol[r.horse].at < 4000 && s.vol[r.horse].on));
        if (off.length) return fail(res, 409, `Volante apagado: ${off.map((r) => HORSES[r.horse].name).join(', ')}. Que toque «Toca aquí» en su celular hasta quedar a pantalla completa`);
      }
      const c = cfgOf(s); const prev = s.results[s.results.length - 1];
      const ew = prev && c.ventajaSeg > 0 && c.modo !== 'gp' && alive(s).some((r) => r.horse === prev.winner) ? prev.winner : null; // ganó la anterior: parte antes (en el Grand Prix sin tap, no: la parrilla es el premio)
      const ems = ew != null ? Math.round(c.ventajaSeg * 1000) : 0;
      const start = now + (c.modo === 'gp' ? Math.max(COUNT_MS, GP_SEMAFORO_MS) : COUNT_MS) + ems; // Grand Prix: el semáforo de 5 luces rojas, 1 s cada una (Code 4, 22 dic: gp_semaforo 5 s antes de la largada) // dos cuentas regresivas (Cote, 12 dic): 3-2-1 para el de la preferencia y, cuando sale, otra para los demás
      s.betsUntil = 0;
      assignAll(s);
      const sup = {}; for (const [t, h] of Object.entries(s.team)) if (alive(s).some((r) => r.horse === h) && !isRider(s, t)) sup[t] = h; // cada persona alienta a su equipo (y cobra sus puntos)
      // Para dividir la barra y el turbo de cada equipo cuentan solo los conectados al largar y los que tocan: quien ya se fue de la
      // sala no le resta fuerza a su equipo (Cote por Duet, 20 dic: «No pueden haber equipos con favoritismo acá»)
      const on = onlineSet(); const act = {}; for (const t of Object.keys(sup)) if (on.has(t)) act[t] = 1;
      const adv = {}; for (const r of alive(s)) if (r.adv) adv[r.horse] = r.adv; // la largada escalonada
      s.run = { start, fin: 0, taps: {}, dist: {}, rw: {}, ttaps: {}, sup, act, sw: {}, pr: {}, tpool: {}, turbo: {}, reach: {}, lastAt: {}, lead: null, adv, roces: [], roceAt: {}, roceSaid: {}, early: ew != null ? { horse: ew, ms: ems } : null,
        say: ew != null ? { at: start - ems, text: `¡${HORSES[ew].name} ganó la anterior y parte ${String(c.ventajaSeg).replace('.', ',')} ${c.ventajaSeg === 1 ? 'segundo' : 'segundos'} antes!` } : { at: start, text: Object.keys(adv).length ? (s.race > (s.r0 || 1) ? '¡Largan en el orden en que llegaron!' : '¡Largan en el orden de la clasificación!') : '¡Y largaron!' }, done: false };
      if (c.modo === 'gp') { // Grand Prix sin tap: la batería que traía cada equipo (la de la práctica o la carrera anterior) pasa hasta 50 %
        const G = gx(s); for (const r of alive(s)) G.bat[r.horse] = Math.min(GX.PRACT_BAT_MAX, G.bat[r.horse] || 0); G.fase = 'carrera'; G.des = null;
        Object.assign(s.run, { kind: 'race', tu: {}, tun: {}, tul: {}, tev: [], tm: {}, prueba: {} });
      }
      if (c.modo === 'gp') gpMom(s.run, 'gp_semaforo'); // las luces: el semáforo, 5 s antes de la largada (5 escalones rojos de 1 s; Code 4, commit 85d84df)
      s.phase = 'race'; s.rstep = null; s.fx = 0;
      runLoop();
    } else if (action === 'practica' || action === 'clasif') { // Grand Prix sin tap: la práctica de 60 s y la vuelta lanzada con fantasmas, antes de la 1.ª carrera
      if (cfgOf(s).modo !== 'gp') return fail(res, 409, 'La práctica y la clasificación son de Las 500 Millas');
      if (s.phase !== 'bets') return fail(res, 409, 'Primero abre la carrera');
      if (s.results.length) return fail(res, 409, 'La práctica y la clasificación son antes de la 1.ª carrera; desde la 2.ª largan en el orden de llegada');
      if (!b.forzar) {
        const bots = new Set(((db.sim && db.sim.bots) || []).map((x) => x.token));
        const onD = s.dsp ? onlineSet() : null; const off = alive(s).filter((r) => !bots.has(r.token) && !(onD && !onD.has(r.token)) /* desempate: el auto sin celular conectado no frena la largada (queda quieto) */ && !(s.vol && s.vol[r.horse] && now - s.vol[r.horse].at < 4000 && s.vol[r.horse].on));
        if (off.length) return fail(res, 409, `Volante apagado: ${off.map((r) => HORSES[r.horse].name).join(', ')}. Que toque «Toca aquí» en su celular hasta quedar a pantalla completa`);
      }
      const kind = action === 'practica' ? 'prac' : 'clas'; const G = gx(s);
      if (kind === 'prac') G.bat = {}; // la batería del público parte en 0 con la práctica
      s.run = runNew(s, now, kind); s.phase = 'race'; s.rstep = null; s.fx = 0; s.pista = true; G.fase = kind === 'prac' ? 'practica' : 'clas'; G.des = null;
      runLoop();
    } else if (action === 'practicastop' || action === 'clasifstop') { // terminar ahora la práctica o la vuelta lanzada (los que no completaron, por distancia)
      if (s.phase !== 'race' || !s.run || kindOf(s.run) !== (action === 'practicastop' ? 'prac' : 'clas')) return fail(res, 409, action === 'practicastop' ? 'No hay una práctica corriendo' : 'No hay una clasificación corriendo');
      clearInterval(runTimer); runTimer = null;
      if (action === 'practicastop') pracFin(s, now); else clasFin(s, now);
      return res.json(pub('', true));
    } else if (action === 'despausa') { // pausar (o seguir) los desafíos del público
      if (cfgOf(s).modo !== 'gp') return fail(res, 409, 'La trivia es de Las 500 Millas');
      if (s.dsp) return fail(res, 409, 'En el desempate del público no hay trivia');
      const G = gx(s); G.pausa = b.on != null ? !!b.on : !G.pausa;
    } else if (action === 'baterias') { // el ranking de baterías se quitó (Code 0, 22 dic): ya no hay ese paso
      return fail(res, 409, 'Ya no hay ranking de baterías: el público suma con la trivia de las 500 Millas y los puntos de su equipo');
    } else if (action === 'fuegos') { // Grand Prix: «🎆 Fuegos artificiales» en el podio final (Cote, 20 dic): fuegos, confeti y serpentinas en la pantalla grande y el GC
      // también en el modo clásico y en el podio de cada carrera (Cote por Duet, 20 dic: «a las personas ganadoras les regalo un champán… cuando les paso
      // el champán, tiene que aparecer fuegos artificiales y serpentinas y chaya»): todo junto, en la tele y en la capa gráfica
      if (s.phase !== 'done' && s.phase !== 'result') return fail(res, 409, 'El champán es para el podio');
      if (cfgOf(s).modo === 'gp' && s.results.length) { const res0 = s.results[s.results.length - 1]; if (!res0.premioMom) { res0.premioMom = 1; momento('premio_entrega'); } } // las luces: la entrega del premio (el champán), el mismo momento de los otros juegos (Code 4, 22 dic), una vez por carrera
      s.fx = now; festejo(); // y el confeti de la capa gráfica; las pantallas se enteran con el aviso (changed → notify → aviso())
    } else if (action === 'publico') { // después del podio: el ganador del público (o la carrera de desempate si empatan)
      if (s.phase !== 'done') return fail(res, 409, 'Primero termina la final');
      batApply(s); // el bono de baterías de la final, si no se mostró el ranking
      const rv = revealOf(s);
      if (rv === 'publico') return fail(res, 409, 'El ganador del público ya está en pantalla');
      if (rv === 'tb') return fail(res, 409, 'La carrera de desempate está corriendo');
      const list = ranking(s);
      if (!list.length) { s.best = null; s.reveal = 'publico'; } else {
        const max = list[0][1].pts; const tied = list.filter(([, w]) => w.pts === max).map(([t]) => t);
        if (tied.length === 1) crown(s, tied[0], '');
        else if (isGp(s)) s = dspStart(s, tied, max, now); // Las 500 Millas: los empatados corren en el escenario (Cote, 27 dic)
        else {
          // Corren solo los empatados conectados (Cote, 13 dic: en Frida, de 12 empatados solo 3 estaban conectados). Si queda
          // uno, gana directo; si no hay ninguno, sorteo entre los empatados.
          const on = onlineSet(); const live = tied.filter((t) => on.has(t));
          if (live.length === 1) crown(s, live[0], `${tieTxt(max, tied.length)}: era la única conectada`, tied.length);
          else if (!live.length) crown(s, tied[crypto.randomInt(tied.length)], `${tieTxt(max, tied.length)}: nadie estaba conectado, ganó por sorteo`, tied.length);
          // Primero la explicación en pantalla (Cote, 13 dic: «al momento de desempatar… para poder explicar») y larga
          // con «Largar el Gran Premio Final» del animador (Cote, 14 dic: «Que parta con el botón»)
          else if (live.length > TB_MAX) { // muchos empatados: carreras de clasificación a la gran final, de máximo 8
            const groups = tbSplit(live);
            s.tbp = { groups, adv: tbAdv(groups.length), qual: [], done: [], tied: tied.length, pts: max, live: live.length };
            s.tb = tbNew(s, groups[0], { heat: 1 }); s.reveal = 'tb';
          } else { s.tbp = null; s.tb = { tokens: live, tied: tied.length, pts: max, start: 0, wait: true, meta: cfgOf(s).desempateToques, taps: {}, at: {}, fin: [], winner: null }; s.reveal = 'tb'; }
        }
      }
    } else if (action === 'tbgo') { // largar la carrera de desempate, cuando el animador terminó de explicarla
      if (revealOf(s) !== 'tb' || !s.tb) return fail(res, 409, 'No hay un desempate');
      if (!s.tb.wait) return fail(res, 409, 'El desempate ya largó');
      s.tb.wait = false; s.tb.start = now + COUNT_MS;
    } else if (action === 'tbstop') { // terminar la carrera de desempate ahora: gana quien tocó más (si siguen iguales, sorteo)
      if (revealOf(s) !== 'tb' || !s.tb) return fail(res, 409, 'No hay una carrera de desempate corriendo');
      if (s.tb.wait || now < s.tb.start) return fail(res, 409, 'Espera que larguen');
      tbStop(s);
    } else if (action === 'stop') { // terminar la carrera ahora, con el orden de este momento (si alguien dejó de tocar)
      if (s.phase !== 'race' || !s.run || s.run.done) return fail(res, 409, 'No hay una carrera corriendo');
      if (now < s.run.start) return fail(res, 409, 'Espera que larguen');
      if (kindOf(s.run) === 'prac') { clearInterval(runTimer); runTimer = null; pracFin(s, now); return res.json(pub('', true)); }
      if (kindOf(s.run) === 'clas') { clearInterval(runTimer); runTimer = null; clasFin(s, now); return res.json(pub('', true)); }
      finish(s, now);
    } else return fail(res, 400, 'Acción desconocida');
    if (db.stage !== 'carrera') setStage('carrera'); // cualquier paso del juego lo pone en pantalla
    changed();
    return res.json(pub('', true));
  });

  // Elegido en el menú de juegos (Manual, sorteo o votación; Cote, 13 dic: «agregar a los juegos disponibles el Gran
  // Premio»): si el juego anterior ya terminó, queda uno nuevo en blanco con la misma configuración; uno en curso no se borra
  const fresh = () => { const s = g(); if (s.phase === 'done') { db.carrera = blank(s.cfg); clearInterval(runTimer); runTimer = null; } };
  const clear = () => { const c = db.carrera && db.carrera.cfg; db.carrera = blank(c); clearInterval(runTimer); runTimer = null; }; // al abrir o cerrar la sala
  // El QR del animador (Cote, 26 dic: «si tenemos 4 confirmados y necesito 5, yo poder con el QR agregar a alguien
  // manualmente»): quien entra por ese QR queda de piloto directo, sin sorteo y ya confirmado, en el primer lugar libre.
  // carreraLlave(token) → { ok: true, horse } o { error }. La conecta la entrada del QR (rama claude/inscripciones)
  const carreraLlave = (token) => {
    const s = g(); token = String(token || '');
    const pl = playersOf()[token]; if (!pl) return { error: 'Entra primero a la sala' };
    if (s.phase !== 'lobby') return { error: 'Los pilotos ya corrieron' };
    if (s.dsp) return { error: 'Es el desempate del público: usa el QR de cada auto' };
    const ya = s.riders.find((r) => r.token === token); if (ya) { ya.ok = true; s.rev = (s.rev || 0) + 1; save(); changed(); return { ok: true, horse: ya.horse }; }
    if (s.riders.length >= RIDERS) return { error: 'Ya están los 5 pilotos' };
    const horse = s.riders.length;
    s.riders.push({ token, name: pl.name, horse, out: false, adv: 0, wins: 0, pts: 0, ok: true });
    delete s.team[token]; if (s.nope) delete s.nope[token];
    assignAll(s); s.rev = (s.rev || 0) + 1; save(); changed();
    return { ok: true, horse };
  };
  if (app && app.locals) app.locals.carreraLlave = carreraLlave;
  return { HORSES, CFG, fresh, clear, carreraLlave, dspLlave, _pub: pub, _pubText: pubText, lastNow: () => { const s = g(); return s.phase === 'race' ? lastOf(s, Date.now()) : null; } };
};
module.exports.tbPlan = (n) => { const sizes = tbSizes(n); return { sizes, adv: tbAdv(sizes.length) }; }; // para las pruebas
module.exports.cruzan = cruzan; module.exports.gpStep = gpStep; module.exports.starCharge = starCharge; // para las pruebas
module.exports.crucePreciso = crucePreciso; // (para las pruebas)
