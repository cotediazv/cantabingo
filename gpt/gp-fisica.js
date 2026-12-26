// COPIA PARA /gpt (la trivia de carreras en el celular del público, Cote 26 dic; copia de /gpp): el motor nuevo del vivo de la rama claude/gp-vivo-todo; el juego de los locales no la usa
// El motor nuevo del Grand Prix (26 dic: el de /gps, gps/gp-fisica.js, también en vivo)
// La física del Grand Prix (20 dic), la misma en el servidor (carrera.js) y en el celular del piloto (carrera-ui.js copia
// estas cuentas en `gpStepL` y `gpCurve`; test/api/carrera-gpfisica.test.js revisa que den lo mismo).
// Pedidos de Cote (por Duet, 20 dic): «que de verdad se compita y no gane quien no mueve el teléfono»; «que haya emoción
// de sobrepasar al siguiente… y sensación realista, como manejar un auto»; «yo lo haría que los autos anduvieran al 70% de
// la velocidad y cuando le llega una batería, anda más rápido»; «aspirar más lejos».
// Las medidas, en toques (150 toques = una vuelta del óvalo) y toques por segundo (16 ≈ 240 km/h).

// Un tramo: la velocidad con el acelerador (th) y el freno (br) de 0 a 1 durante `ms`, en pasos de 50 ms.
//  - m: cuánto de la velocidad máxima puede usar (1; el turbo suma 10 % y el aspirado hasta 6 %);
//  - off: fuera de la pista no pasa de la mitad; sl: el auto patina (pierde el agarre en la curva): frena 2,5 más.
//  - freno = 4 + 4·(v/vmax)² y roce al soltar = 0,3 + 1,5·(v/vmax)² (más fuerte a más velocidad, como un auto de verdad).
//  - si va más rápido que su tope (se acabó la batería), baja de a poco (3 por segundo), sin golpe.
const gpStep = (v, th, br, off, ms, c, m, sl) => {
  let d = 0; let left = Math.max(0, ms); const vm = c.gpVmax; const k = m == null ? 1 : m;
  while (left > 0) {
    const dt = Math.min(50, left) / 1000; left -= 50;
    const top = vm * k * (off ? 0.5 : 1);
    const t = Math.max(0, Math.min(1, +th || 0)); const f = Math.max(0, Math.min(1, +br || 0));
    const q = (v / vm) * (v / vm);
    let a = t ? c.gpAcel * t * (1 - v / (top * 1.08)) : 0;
    a -= (0.3 + 1.5 * q) * (c.gpRoce / 1.5) * (1 - t);
    if (f) a -= (4 + 4 * q) * (c.gpFreno / 12) * f;
    if (sl) a -= 2.5 * Math.min(1, +sl || 0);
    let v1 = Math.max(0, v + a * dt);
    if (v1 > top) v1 = Math.max(top, v - (off ? c.gpFreno : 3) * dt);
    d += ((v + v1) / 2) * dt; v = v1;
  }
  return { v, d };
};

// La línea de meta (/gps ronda 7, Code 0, 22 dic: «En un circuito real toda la parrilla está en la recta»): GP_META_M metros
// más adelante del centro de la recta de la meta (de la media recta de GP_RECTA_MEDIA_M), para que los 5 cajones de la
// parrilla (1,25 + 1,75 largos por puesto) queden en la recta, sin curva ni la rampa del peralte. La fracción 0 de la vuelta
// (la del servidor, la de la torre y la del celular) es la línea; el plano (gp-plano.json, meta.aLoLargo), el 2D y el 3D
// (carrera-ui.js `pointAt`: GP_META_M, GP_RECTA_MEDIA_M) la ponen en el mismo lugar
const GP_META_M = 66; const GP_RECTA_MEDIA_M = 120.914; const GP_META_H = GP_META_M / GP_RECTA_MEDIA_M; // (en medias rectas)
// La curva de la pista a la fracción f de la vuelta: 0 en la recta, 1 en la curva (con la entrada de a poco). Es el carril
// del medio del óvalo de la pantalla grande (1600x900; carrera-ui.js `geoFor`, `laneRect`, `pointAt`), desde la línea.
let GP_META_F = 0; // la línea, en fracción de la vuelta desde el centro de la recta
const GP_K = (() => {
  const W = 1600; const H = 900; const mx = W * 0.014; const my = H * 0.028; const T = H * 0.142;
  const R = Math.min(T * 2.6, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2);
  const inset = T - (T / 5) * 2.5; const x0 = mx + inset; const y0 = my + inset; const x1 = W - mx - inset; const y1 = H - my - inset; const r = Math.max(2, R - inset);
  const hs = x1 - x0 - 2 * r; const vs = y1 - y0 - 2 * r; const arc = (Math.PI / 2) * r;
  const seg = [hs / 2, arc, vs, arc, hs, arc, vs, arc, hs / 2]; const total = seg.reduce((a, b) => a + b, 0);
  const n = 2000; const raw = [];
  const m0 = GP_META_H * (hs / 2); GP_META_F = m0 / total;
  for (let i = 0; i < n; i++) { let d = (((i + 0.5) / n) * total + m0) % total; let j = 0; while (j < seg.length - 1 && d > seg[j]) { d -= seg[j]; j++; } raw.push(j % 2 ? 1 : 0); }
  return raw.map((_, i) => { let s0 = 0; for (let k = -12; k <= 12; k++) s0 += raw[(i + k + n) % n]; return s0 / 25; });
})();
const gpCurva = (f) => GP_K[Math.floor((((f % 1) + 1) % 1) * GP_K.length) % GP_K.length];

// El aspirado (rebufo): detrás de otro auto, entre 2 y 18 toques (8 a 75 m) y a menos de 0,6 de lado: fuerza 1 entre 2 y 6
// toques, que baja en línea recta hasta 0 a los 18. Con fuerza 1, la velocidad máxima sube un 6 %.
// (4 carriles, Cote 22 dic: el aspirado empieza detrás del auto de adelante, a un largo; de lado, dentro del mismo carril)
const gpRebufo = (gap, dlat) => { const L0 = 0.9 * (typeof GP_LARGO === 'number' ? GP_LARGO : 0.66); /* pegado atrás (el bloqueo lo deja a 0,95 largos) también aspira */ const W0 = typeof GP_ANCHO === 'number' ? GP_ANCHO : 0.6; return gap < L0 || gap > L0 + 16 || dlat >= W0 ? 0 : gap <= L0 + 4 ? 1 : (L0 + 16 - gap) / 12; };
// La trazada: en la curva, por adentro se avanza hasta 6 % más y por afuera hasta 6 % menos (lat -1 adentro, +1 afuera)
const gpTrazada = (lat, kk) => 1 - 0.06 * Math.max(-1.1, Math.min(1.1, lat || 0)) * kk;

// Grand Prix sin tap (22 dic, diseño único de Cote y el consejo, docs/gran-premio-sin-tap.md, punto 1): el auto anda al 100 %
// de lo que maneje el piloto; se acabó el «70 % sin batería / 100 % con batería». GP_BASE queda en 1 solo por compatibilidad.
const GP_BASE = 1;
const GP_REBUFO = 0.06; // el aspirado: hasta 6 % más de velocidad máxima (queda)
// La escala (sim racing): un toque ≈ 4 m; el auto mide 2 m = 0,5 toques (antes 1,5 = 6 m) y 0,35 de lado (lat)
// La escala de la pista (Cote, 22 dic: «ya no vale la pista de 13 m»): ocupa el ancho completo del tablero, 34,7 m en 5
// carriles de 6,9 m (0,2715 m por unidad del tablero) y la vuelta mide unos 1.042 m. El auto mide 2,76 m: chico en una pista
// amplia. En la física, el lado (lat) va de −1 a 1 sobre el ancho de la pista y la distancia en toques (250 por vuelta con la
// meta de 750 en 3 vueltas).
// DECISIÓN DE COTE (22 dic, por Code 0): la pista de 34,7 m pasa a 4 CARRILES de 8,675 m y el ancho del auto lo marca el
// carril: el auto se agranda en proporción hasta calzar con el carril, con un margen chico (0,9 × carril = 7,81 m de ancho);
// el largo y el conejo se escalan igual (la proporción del modelo, 2,13 × 1,22: largo ≈ 13,6 m). Esto reemplaza el auto de
// 2,76 × 1,22 m. El auto, en UNA sola constante: los números finales vienen en el plano v5 (public/gp-plano.json).
const GP_AUTO = { margen: 0.9, proporcion: 2.13 / 1.22 }; // ancho = margen × carril; largo = ancho × proporcion
// Las medidas por defecto; si existe public/gp-plano.json (el plano maestro, rama gp-plano), manda lo que diga el plano:
// pista.ancho, pista.carriles, pista.anchoCarril, pista.vuelta, ovalo.metrosPorPixel y auto.largo/auto.ancho (gpMDe). Un
// auto.ancho del plano que no calce con el carril (menos de la mitad, como el 1,22 m del plano v4) no se usa.
const gpAutoDe = (carril) => { const ancho = Math.round(GP_AUTO.margen * carril * 100) / 100; return { ancho, largo: Math.round(ancho * GP_AUTO.proporcion * 100) / 100 }; };
const GP_M_BASE = (() => { const b = { pista: 34.7, carriles: 4, unidad: 0.2715, vuelta: 1042, toquesVuelta: 250 }; b.carril = b.pista / b.carriles; const a = gpAutoDe(b.carril); b.auto = a.largo; b.autoAncho = a.ancho; return b; })();
const gpMDe = (plano, base) => {
  const b = Object.assign({}, base || GP_M_BASE); const p = plano || {}; const n = (v, d) => (Number(v) > 0 ? Number(v) : d);
  const pi = p.pista || {}; const au = p.auto || {}; const ov = p.ovalo || {};
  Object.assign(b, { pista: n(pi.ancho, b.pista), carriles: Math.round(n(pi.carriles, b.carriles)), vuelta: n(pi.vuelta, b.vuelta), unidad: n(ov.metrosPorPixel, b.unidad) });
  b.carril = n(pi.anchoCarril, b.pista / b.carriles);
  const a = gpAutoDe(b.carril); const pa = n(au.ancho, 0) >= b.carril / 2 ? n(au.ancho, 0) : 0;
  b.autoAncho = pa || a.ancho; b.auto = pa ? n(au.largo, pa * GP_AUTO.proporcion) : a.largo;
  return b;
};
const gpPlano = () => { try { const f = require('path').join(__dirname, '..', 'public', 'gpsim', 'gp-plano.json'); return require('fs').existsSync(f) ? JSON.parse(require('fs').readFileSync(f, 'utf8')) : null; } catch (e) { return null; } };
const GP_M = gpMDe(gpPlano(), GP_M_BASE);
const GP_M_TOQUE = GP_M.vuelta / GP_M.toquesVuelta; // ≈ 4,17 m por toque
const GP_M_LAT = GP_M.pista / 2; // 17,35 m por unidad de lat
const GP_LARGO = Math.round((GP_M.auto / GP_M_TOQUE) * 1000) / 1000; // el largo del auto en toques (≈ 0,662)
const GP_ANCHO = Math.round((GP_M.autoAncho / GP_M_LAT) * 1000) / 1000; // el ancho del auto en lat (≈ 0,45): dos autos se tocan de lado a menos de esto
// Los 4 carriles en lat: el centro del carril i (0 = el de adentro): −0,75, −0,25, 0,25, 0,75
const gpCarrilLat = (i) => Math.round((-1 + (2 * (((i % GP_M.carriles) + GP_M.carriles) % GP_M.carriles) + 1) / GP_M.carriles) * 1000) / 1000;
// Hasta dónde llega el centro del auto antes de tocar el muro de afuera (la mitad del auto adentro de la pista): ≈ 0,775
const GP_LAT_MURO = Math.round((1 - GP_ANCHO / 2) * 1000) / 1000;
// /gps (Cote, 23 dic: «el auto morado va montado sobre el borde interior»; «ningún auto puede ir sobre el borde ni sobre el
// pasto»): por dentro, lo mismo que por fuera: el auto entero en el asfalto (antes llegaba a −1,3, sobre el pasto del centro)
const GP_LAT_MIN = -GP_LAT_MURO;
// Pegado al muro de afuera en la curva (/gps ronda 6, consejo: «sin doblar, a fondo, no puede ganarle a nadie»): no pasa
// del 52 % de la velocidad máxima (la velocidad de curva del bot más lento: 62 % × 0,84) y el roce frena 2,5 por segundo más
const GP_MURO_CURVA = 0.52;
const gpPegado = (lat, kk) => kk > 0.5 && (lat || 0) >= GP_LAT_MURO - 0.03;
// El turbo del piloto (punto 3): +10 % de velocidad máxima por 3 s (3,5 s el «turbo perfecto»)
const GP_TURBO = 0.1; const GP_TURBO_MS = 3000; const GP_TURBO_PERF_MS = 3500;
// El muro sin rebote (punto 1): el auto queda pegado y desliza; pierde del 12 al 35 % según el ángulo por la velocidad.
// vlat: lo que se movía de lado al tocarlo (lat por segundo, + hacia el muro); v: su velocidad; vm: la máxima.
// Corta el acelerador 0,3 s solo si perdió más del 25 %.
const gpMuro = (vlat, v, vm) => {
  const ang = Math.max(0, Math.min(1, Math.abs(+vlat || 0) / 1.2)); const vel = Math.max(0, Math.min(1, (+v || 0) / (vm || 16)));
  const p = 0.12 + 0.23 * Math.min(1, ang * vel * 1.6);
  return Math.round(p * 1000) / 1000;
};
const GP_MURO_CORTE = 0.25; const GP_MURO_CORTE_MS = 300; const GP_MURO_LAT = GP_LAT_MURO;
// Entre autos (punto 1): por detrás pierde 15 % el que pega y 4 % el que recibe; de lado se separan 0,12 de lat y pierden 3 %.
// Nunca giran ni salen de la pista. tipo: 'atras' | 'lado' | '' según la distancia a lo largo (gap = el otro menos yo) y de lado.
const GP_CHOQUE = { pega: 0.15, recibe: 0.04, lado: 0.03, sep: Math.round((2 / GP_M_LAT) * 1000) / 1000 }; // de lado se separan 2 m
const gpContacto = (gap, dlat) => {
  const a = Math.abs(+dlat || 0); if (a >= GP_ANCHO) return '';
  if (Math.abs(gap) >= GP_LARGO) return '';
  if (a < GP_ANCHO / 2) return gap > 0 ? 'atras' : ''; // casi en la misma línea: el de atrás le pega por detrás (el de adelante no hace nada)
  return 'lado'; // corridos de lado y a la par: se tocan de lado
};

// Autos chocadores (Cote, 22 dic: «Los autos no se chocan, uno pasa por encima. Hay que arreglar esa física»): el choque entre
// dos autos A y B, cada uno un rectángulo de GP_LARGO (toques, a lo largo) por GP_ANCHO (lat, de lado). d: lo que avanzó
// (toques, B ya en la misma vuelta que A), lat: de lado, v: velocidad. Si no se montan, null. Si se montan, se separan por
// donde menos se montan:
//  - por detrás: el de atrás queda a un largo del de adelante; si venía más rápido se cambian velocidad con rebote
//    (GP_REBOTE): el de atrás pierde y el de adelante recibe el empujón (como dos autos chocadores);
//  - de lado: cada uno se corre la mitad hacia su lado hasta dejar de tocarse (si uno está contra el muro de afuera, se
//    corre el otro) y los dos pierden GP_CHOQUE.lado.
// Devuelve { da, db: toques que se corre cada uno (−: hacia atrás), la, lb: lat que se corre cada uno, va, vb: velocidades
// nuevas, tipo: 'atras' | 'lado', pega: 'a' | 'b' (el que pegó), golpe: si fue con fuerza (para contarlo y avisarlo) }.
const GP_REBOTE = 0.35;
const gpChoque = (dA, latA, vA, dB, latB, vB) => {
  const gap = dB - dA; const dl = latB - latA; const px = GP_LARGO - Math.abs(gap); const py = GP_ANCHO - Math.abs(dl);
  if (!(px > 1e-6) || !(py > 1e-6)) return null;
  const o = { da: 0, db: 0, la: 0, lb: 0, va: vA, vb: vB, tipo: '', pega: '', golpe: false };
  if (px / GP_LARGO <= py / GP_ANCHO) { // se montan menos a lo largo: el choque es por detrás
    const aAtras = gap > 0 || (gap === 0 && vA >= vB); const sep = px + GP_LARGO * 0.002;
    if (aAtras) o.da = -sep; else o.db = -sep;
    const vr = aAtras ? vA : vB; const vf = aAtras ? vB : vA;
    if (vr > vf) { const k = ((vr - vf) * (1 + GP_REBOTE)) / 2; if (aAtras) { o.va = vr - k; o.vb = vf + k; } else { o.vb = vr - k; o.va = vf + k; } o.golpe = vr - vf > 0.3; }
    o.tipo = 'atras'; o.pega = aAtras ? 'a' : 'b';
  } else { // de lado: se separan de carril
    const dir = dl > 0 || (dl === 0 && dA <= dB) ? -1 : 1; const m = (py + 0.004) / 2; // A hacia dir, B hacia el otro lado
    const cl = (lat, mv) => Math.max(GP_LAT_MIN, Math.min(GP_LAT_MURO, lat + mv)) - lat; // sin pasar el muro de afuera ni el borde de adentro
    let ra = cl(latA, dir * m); let rb = cl(latB, -dir * (m + (m - Math.abs(ra)))); ra = cl(latA, dir * (m + (m - Math.abs(rb))));
    o.la = ra; o.lb = rb; o.va = vA * (1 - GP_CHOQUE.lado); o.vb = vB * (1 - GP_CHOQUE.lado);
    o.tipo = 'lado'; o.pega = dA <= dB ? 'a' : 'b'; o.golpe = true;
  }
  return o;
};

// /gps ronda 8 (Cote, 22 dic: «A veces uno choca con el otro auto y funciona, pero otras veces pasa como por encima. La idea es
// que el auto siempre sea un estorbo, que uno tenga que pasar por el lado»). La causa: gpChoque mira solo dónde quedaron los
// dos autos al final del paso y elige el lado por donde menos se montan. (1) Si el de atrás llega con el carril corrido (se
// montan menos de lado que de largo, desde un 15 % del ancho), el choque por detrás se resolvía como un roce de lado; el
// celular volvía a mandar su lado en el aviso siguiente y el auto avanzaba otro poco, otra vez «de lado»… hasta quedar
// adelante, pasando por encima. (2) Con un paso largo (aviso tardío, 150-250 ms) el de atrás podía quedar con su centro
// adelante del otro y gpChoque lo daba por el de adelante. Ahora el choque es CONTINUO (barrido): con dónde estaban los dos en
// el choque anterior (a0, b0) y dónde están ahora (a1, b1), se busca el primer instante en que se tocan, y el lado del choque
// es el que se cerró al último: si ya iban a la par (se tocaban de largo) es de lado y cada uno vuelve a SU lado de antes;
// si no, es por detrás y el que venía atrás queda detrás, a un largo, aunque en el paso lo haya atravesado.
// a0, a1, b0, b1: { d (toques; b ya en la misma vuelta que a), lat, v }. Devuelve lo mismo que gpChoque, o null.
const gpTramo = (x0, x1, H) => { // los instantes t de 0 a 1 en que |x0 + t (x1 − x0)| < H
  const dx = x1 - x0; if (Math.abs(dx) < 1e-12) return Math.abs(x0) < H ? [0, 1] : null;
  const ta = (-H - x0) / dx; const tb = (H - x0) / dx; const lo = Math.max(0, Math.min(ta, tb)); const hi = Math.min(1, Math.max(ta, tb));
  return lo < hi ? [lo, hi] : null;
};
const gpChoqueBarrido = (a0, a1, b0, b1) => {
  if (!a0 || !b0) return gpChoque(a1.d, a1.lat, a1.v, b1.d, b1.lat, b1.v);
  const g0 = b0.d - a0.d; const g1 = b1.d - a1.d; const l0 = b0.lat - a0.lat; const l1 = b1.lat - a1.lat;
  const ix = gpTramo(g0, g1, GP_LARGO - 1e-6); const iy = gpTramo(l0, l1, GP_ANCHO - 1e-6); if (!ix || !iy) return null;
  if (!(Math.max(ix[0], iy[0]) < Math.min(ix[1], iy[1]))) return null; // nunca se tocaron en el paso
  if (ix[0] === 0 && iy[0] === 0) return gpChoque(a1.d, a1.lat, a1.v, b1.d, b1.lat, b1.v); // ya estaban montados (no debería pasar)
  const o = { da: 0, db: 0, la: 0, lb: 0, va: a1.v, vb: b1.v, tipo: '', pega: '', golpe: false };
  if (ix[0] > iy[0]) { // se tocaron al último de largo: por detrás. Atrás queda el que venía atrás
    const aAtras = g0 > 0; const sep = GP_LARGO * 1.002 - (aAtras ? g1 : -g1); // lo que hay que correr al de atrás
    if (aAtras) o.da = -sep; else o.db = -sep;
    const vr = aAtras ? a1.v : b1.v; const vf = aAtras ? b1.v : a1.v;
    if (vr > vf) { const k = ((vr - vf) * (1 + GP_REBOTE)) / 2; if (aAtras) { o.va = vr - k; o.vb = vf + k; } else { o.vb = vr - k; o.va = vf + k; } o.golpe = vr - vf > 0.3; }
    o.tipo = 'atras'; o.pega = aAtras ? 'a' : 'b';
  } else { // ya iban a la par: de lado; cada uno a su lado de antes (nadie atraviesa al otro de lado)
    const dir = l0 > 0 ? -1 : 1; const falta = GP_ANCHO + 0.004 + dir * l1; const m = Math.max(0, falta) / 2; // A hacia dir, B al otro
    const cl = (lat, mv) => Math.max(GP_LAT_MIN, Math.min(GP_LAT_MURO, lat + mv)) - lat;
    let ra = cl(a1.lat, dir * m); const rb = cl(b1.lat, -dir * (m + (m - Math.abs(ra)))); ra = cl(a1.lat, dir * (m + (m - Math.abs(rb))));
    o.la = ra; o.lb = rb; o.va = a1.v * (1 - GP_CHOQUE.lado); o.vb = b1.v * (1 - GP_CHOQUE.lado);
    o.tipo = 'lado'; o.pega = Math.abs(a1.lat - a0.lat) >= Math.abs(b1.lat - b0.lat) ? 'a' : 'b'; o.golpe = true;
  }
  return o;
};

// /gps ronda 5 (simracing, S1): después de la bandera (solo lo que se dibuja; el orden y los tiempos salen de la hora del cruce).
// Cada auto sigue 0,8 s a la velocidad con que cruzó mientras se abre a su carril, y después baja en rampa (1,5 s) al 45 % de la
// máxima y de a poco al 30 %; sigue rodando hasta el podio. Cada uno, en el orden de llegada, toma el carril libre más cercano
// (libre: sin otro que haya llegado tan cerca que, ya lento, quede a menos de dos largos) y nunca quedan dos autos a menos de un
// largo en el mismo carril.
const GP_ROLL = { hold: 800, ramp: 1500, v0: 0.45, v1: 0.3, tau: 6000 };
const gpRollD = (vmax, vc, ms) => { // toques recorridos ms después de cruzar, con vmax la máxima y vc la velocidad al cruzar (toques/s)
  const t = Math.max(0, ms || 0); const H = GP_ROLL.hold; const v0 = vmax * GP_ROLL.v0; const v1 = vmax * GP_ROLL.v1; const c = vc > 0 ? vc : vmax;
  if (t <= H) return (c * t) / 1000;
  const u = t - H; const R = GP_ROLL.ramp;
  return (c * H + v1 * u + (v0 - v1) * GP_ROLL.tau * (1 - Math.exp(-u / GP_ROLL.tau)) + (c - v0) * (u < R ? u - (u * u) / (2 * R) : R / 2)) / 1000;
};
const gpRollV = (vmax, vc, ms) => { // la velocidad (toques/s) ms después de cruzar: la derivada de gpRollD
  const t = Math.max(0, ms || 0); const H = GP_ROLL.hold; const v0 = vmax * GP_ROLL.v0; const v1 = vmax * GP_ROLL.v1; const c = vc > 0 ? vc : vmax;
  if (t <= H) return c; const u = t - H; return v1 + (v0 - v1) * Math.exp(-u / GP_ROLL.tau) + (c - v0) * Math.max(0, 1 - u / GP_ROLL.ramp);
};
const gpRollPlan = (cars, vmax) => { // cars: [{ h, t: hora del cruce (ms), lat: su lat al cruzar }] → { h: carril de destino (lat) }
  const n = GP_M.carriles; const L = []; for (let i = 0; i < n; i++) L.push(gpCarrilLat(i)); const occ = {}; const plan = {};
  for (const c of cars.slice().sort((a, b) => a.t - b.t)) {
    const libre = (x) => occ[x] == null || ((vmax * GP_ROLL.v1) * (c.t - occ[x])) / 1000 >= 2 * GP_LARGO;
    let pool = L.filter(libre); if (!pool.length) pool = [L.slice().sort((a, b) => occ[a] - occ[b])[0]];
    const T = pool.slice().sort((a, b) => Math.abs(a - c.lat) - Math.abs(b - c.lat) || b - a)[0]; occ[T] = c.t; plan[c.h] = T;
  }
  return plan;
};
const gpRollLat = (lat0, T, ms) => { const k = Math.max(0, Math.min(1, (ms || 0) / GP_ROLL.hold)); return lat0 + (T - lat0) * k * k * (3 - 2 * k); };

module.exports = { gpChoque, gpChoqueBarrido, gpTramo, GP_REBOTE, GP_META_M, GP_RECTA_MEDIA_M, GP_META_H, GP_META_F, GP_MURO_CURVA, gpPegado, GP_ROLL, gpRollD, gpRollV, gpRollPlan, gpRollLat, GP_M, GP_AUTO, GP_M_BASE, gpMDe, gpAutoDe, gpCarrilLat, GP_LAT_MURO, GP_LAT_MIN, GP_M_TOQUE, GP_M_LAT, gpStep, gpCurva, gpRebufo, gpTrazada, gpMuro, gpContacto, GP_BASE, GP_REBUFO, GP_LARGO, GP_ANCHO, GP_TURBO, GP_TURBO_MS, GP_TURBO_PERF_MS, GP_MURO_CORTE, GP_MURO_CORTE_MS, GP_MURO_LAT, GP_CHOQUE };
