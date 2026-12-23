/* global window, document, getComputedStyle */
// /gps, las fotos de Cote (23 dic, mirando el tablero en su tele de 1920×1080) y el pedido de la etapa:
// 1) Tabla de posiciones: los nombres salían cortados («EQUIPO AMAR», «EQUIPO ROJ») por la columna de tiempos y en la parrilla
//    «EQUIPO AMARIL» tapado por POLE. Regla de la casa: nombres SIEMPRE completos; si no caben, se achica la letra.
// 2) El cartel rosado no cabía («DESAFÍO 1: ATRAPA LA BANDERA A CUADROS · ¡A JUGA…»; «…CLASIFICACIÓN» tocando el borde).
// 3) El auto morado montado sobre el borde interior antes de la meta: ningún auto sobre el borde ni sobre el pasto.
// 4) Chaya y serpentinas cayendo sobre la pista en la parrilla y con la carrera andando: solo en el podio o la llegada.
// 5) «Cuando sea una clasificación, arriba tiene que decir CLASIFICACIÓN»: RECONOCIMIENTO, CLASIFICACIÓN, PARRILLA,
//    CARRERA · VUELTA X/3 y PODIO en el tablero, la tele y el GC.
// Sin navegador: la lógica (con elementos de mentira), la geometría 2D y el servidor. Con GPS_NAVEGADOR=1: lo medido en la
// pantalla a 1920×1080.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const UI = lee('public/gpsim/carrera-ui.js');
// `const nombre = (...) => {...};` (o de una línea) del archivo, tal cual
const trozo = (ini) => {
  const i = UI.indexOf(ini); assert.ok(i >= 0, ini);
  const fl = UI.indexOf('=>', i); const nl = UI.indexOf('\n', i); const k = UI.indexOf('{', fl);
  if (k < 0 || k > nl && UI.slice(fl + 2, nl).trim() !== '{') { return UI.slice(i, nl); } // de una línea
  let n = 0; for (let j = k; j < UI.length; j++) { if (UI[j] === '{') n++; else if (UI[j] === '}') { n--; if (!n) return `${UI.slice(i, j + 1)};`; } }
  return '';
};
const linea = (ini) => { const i = UI.indexOf(ini); assert.ok(i >= 0, ini); return UI.slice(i, UI.indexOf('\n', i)); };

// ---------- 1) los nombres de la torre ----------
test('/gps fotos de Cote 1: la torre de la tele mide los nombres en em, todos iguales, y los vuelve a medir', () => {
  const tv = trozo('const tvTower = () => {');
  assert.match(tv, /if \(window\.__gps\) gpsFitNombres\(ol, key\);/, 'se mide en cada cuadro (la función decide si cambió algo)');
  assert.doesNotMatch(tv, /fontSize = `\$\{\(parseFloat/, 'ya no en px (no seguía a la torre al cambiar de tamaño)');
  assert.match(tv, /if \(ol\.dataset\.k !== key\) \{ ol\.dataset\.k = key; ol\.innerHTML/, 'el HTML solo cuando cambian las filas');
  // la lógica, con filas de mentira: el ancho del nombre es proporcional a la letra (em) y el de la columna es fijo
  const ctx = { window: {}, document: { fonts: null }, gpsLetras: 0 };
  vm.runInNewContext(`${linea('const GPS_NOMBRE_EM =')}\nlet gpsLetras = 0;\n${trozo('const gpsFitNombres = (ol, key) => {')}\nthis.f = gpsFitNombres;`, ctx);
  const fila = (txt, cw, minPx) => { const b = { style: {}, txt, clientWidth: cw }; Object.defineProperty(b, 'scrollWidth', { get() { const em = b.style.fontSize ? parseFloat(b.style.fontSize) : 3.6; const px = Math.max(minPx || 0, em * 2.3); return Math.ceil(txt.length * px * 0.5); } }); return b; };
  const torre = (bs, w) => ({ clientWidth: w, dataset: {}, querySelectorAll: () => bs });
  const bs = [fila('EQUIPO ROJO', 60), fila('EQUIPO AMARILLO', 50), fila('EQUIPO CELESTE', 60)]; // el amarillo con POLE y su tiempo al lado
  assert.ok(bs[1].scrollWidth > 50, 'sin achicar no cabe');
  const T = torre(bs, 170); ctx.f(T, 'k1');
  assert.ok(bs.every((b) => b.scrollWidth <= b.clientWidth), `todos caben: ${bs.map((b) => `${b.scrollWidth}/${b.clientWidth}`)}`);
  assert.equal(new Set(bs.map((b) => b.style.fontSize)).size, 1, 'los 5 del mismo tamaño');
  assert.match(bs[0].style.fontSize, /^\d+(\.\d+)?em$/, 'en em');
  // la misma clave no vuelve a medir; otro ancho de la torre (o la letra que llega: fonts loadingdone), sí
  bs[1].clientWidth = 30; ctx.f(T, 'k1'); assert.ok(bs[1].scrollWidth > 30, 'con la misma clave no mide');
  T.clientWidth = 150; ctx.f(T, 'k1'); assert.ok(bs[1].scrollWidth <= 30, 'con otro ancho, sí');
  // la tele con letra mínima (no deja achicar bajo 9 px): se angosta en vez de cortarse
  const cs = [fila('EQUIPO AMARILLO', 40, 9), fila('EQUIPO ROJO', 60, 9)]; ctx.f(torre(cs, 100), 'k2');
  assert.match(cs[0].style.transform, /^scaleX\(0\.\d+\)$/, 'scaleX'); assert.equal(cs[0].style.overflow, 'visible', 'sin recortar lo que se angosta');
});

// ---------- 2) el cartel ----------
test('/gps fotos de Cote 2: el cartel no se corta: crece a 2 líneas y la letra se sigue achicando, con margen fijo', () => {
  const f = trozo('const gpsFit = (el) => {');
  assert.match(f, /el\.classList\.add\('gps-dos'\)/); assert.doesNotMatch(f, /f > H \* 0\.22 &&/, 'ya no se queda en el 22 % cortado');
  assert.match(f, /while \(f > 6 && sobra\(\)\)/, 'en 2 líneas se sigue achicando hasta que cabe');
  assert.match(f, /el\.scrollHeight > el\.clientHeight \+ 1/, 'también el alto');
  const css = lee('public/gpsim/gps.css');
  assert.match(css, /#cr\.gp3dtv\.gps-comp \.gpt-st \{ padding: 0 calc\(var\(--gps-sth\) \* \.5\); \}/, 'margen interior fijo (no en em: no se achica con la letra)');
  assert.match(css, /\.gpt-st\.gps-dos \{ white-space: normal; height: auto; max-height: var\(--gps-hh\);/, 'en 2 líneas, hasta el alto del título');
  // la lógica con un cartel de mentira: ancho fijo; el texto mide largo × letra
  const ctx = { window: { innerWidth: 1920, innerHeight: 1080 }, getComputedStyle: (el) => ({ maxHeight: el.dos ? '100px' : 'none' }) };
  vm.runInNewContext(`${trozo('const gpsFit = (el) => {')}\nthis.f = gpsFit;`, ctx);
  const cartel = (len) => { const el = { innerHTML: 'x'.repeat(len), parentNode: { clientWidth: 1000 }, clientWidth: 370, style: {}, classList: { add(c) { if (c === 'gps-dos') el.dos = true; }, remove() { el.dos = false; } } };
    const fs0 = () => parseFloat(el.style.fontSize) || 20; const pad = 28;
    Object.defineProperty(el, 'clientHeight', { get: () => (el.dos ? Math.min(100, Math.ceil((len * fs0() * 0.5) / (370 - 2 * pad)) * fs0() * 1.12 + 16) : 56) });
    Object.defineProperty(el, 'scrollWidth', { get: () => (el.dos ? 370 : Math.ceil(len * fs0() * 0.5) + 2 * pad) });
    Object.defineProperty(el, 'scrollHeight', { get: () => (el.dos ? Math.ceil((len * fs0() * 0.5) / (370 - 2 * pad)) * fs0() * 1.12 + 16 : 56) });
    return el; };
  const corto = cartel(30); ctx.f(corto); assert.ok(!corto.dos && corto.scrollWidth <= 370, 'el corto, en una línea');
  for (const n of [70, 90, 140]) { const el = cartel(n); ctx.f(el); assert.ok(el.dos, `${n}: en 2 líneas`); assert.ok(el.scrollHeight <= el.clientHeight + 1 && el.scrollHeight <= 100.5, `${n}: cabe (${el.scrollHeight})`); }
});

// ---------- 3) los autos dentro del asfalto ----------
// La hoja de dibujos (PNG de paleta, 8 bits): la silueta de cada uno de los 32 dibujos, para revisar GPS_SIL
const pngAlfa = (file) => {
  const b = fs.readFileSync(file); let i = 8; let W = 0; let Hh = 0; let trns = null; const idat = [];
  while (i < b.length) { const n = b.readUInt32BE(i); const t = b.toString('latin1', i + 4, i + 8); const d = b.subarray(i + 8, i + 8 + n);
    if (t === 'IHDR') { W = d.readUInt32BE(0); Hh = d.readUInt32BE(4); assert.equal(d[8], 8); assert.equal(d[9], 3); } else if (t === 'tRNS') trns = d; else if (t === 'IDAT') idat.push(d); i += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)); const out = Buffer.alloc(W * Hh); let prev = Buffer.alloc(W); let p = 0;
  for (let y = 0; y < Hh; y++) { const ft = raw[p]; const line = Buffer.from(raw.subarray(p + 1, p + 1 + W)); p += W + 1;
    for (let x = 0; x < W; x++) { const a = x ? line[x - 1] : 0; const up = prev[x]; const c = x ? prev[x - 1] : 0; let v = line[x];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1; else if (ft === 4) { const pp = a + up - c; const pa = Math.abs(pp - a); const pb = Math.abs(pp - up); const pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      line[x] = v & 255; out[y * W + x] = trns && line[x] < trns.length ? trns[line[x]] : 255; }
    prev = line; }
  return { W, H: Hh, a: out };
};
test('/gps fotos de Cote 3: GPS_SIL es la silueta de las hojas de los 5 autos', () => {
  const sil = vm.runInNewContext(`${linea('const GPS_SIL =')}\nGPS_SIL`, {});
  const bb = Array.from({ length: 32 }, () => [999, 999, -1, -1]);
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) {
    const im = pngAlfa(path.join(ROOT, 'public/gpsim/img', `gp-auto-${c}-hoja.png`));
    for (let i = 0; i < 32; i++) { const ox = (i % 8) * 320; const oy = Math.floor(i / 8) * 320; const r = bb[i];
      for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) if (im.a[(oy + y) * im.W + ox + x] > 40) { if (x < r[0]) r[0] = x; if (y < r[1]) r[1] = y; if (x + 1 > r[2]) r[2] = x + 1; if (y + 1 > r[3]) r[3] = y + 1; } }
  }
  bb.forEach((r, i) => r.forEach((v, k) => assert.ok(Math.abs((v - 160) / 192 - sil[i][k]) < 0.004, `dibujo ${i}, lado ${k}: ${((v - 160) / 192).toFixed(3)} vs ${sil[i][k]}`)));
});

test('/gps fotos de Cote 3: todo el auto dentro del asfalto con todos los lat que publica el servidor, en recta y en curva', () => {
  const F = require('../../gps/gp-fisica.js'); const SX = require('../../gps/gp-sintap.js');
  const ctx = {};
  vm.runInNewContext([linea('const GP_ANCHO_K ='), 'const GP_META_M = 66; const GP_RECTA_MEDIA_M = 120.914;', trozo('const geoFor = (W, H, mode) => {'), trozo('const laneRect = (g, i) => {'),
    trozo('const pointAt = (q, f) => {'), linea('const GPS_SIL ='), linea('const gpsSil = (h) =>'), linea('const gpsAuto2D = (g) =>'), trozo('const gpsLatOff = (g, lat, th, LM, th0) => {'),
    'this.G = { geoFor, laneRect, pointAt, gpsSil, gpsAuto2D, gpsLatOff };'].join('\n'), ctx);
  const G = ctx.G; const LM = F.GP_LAT_MURO;
  // los lat posibles: los 4 carriles, el muro, el borde de adentro, la parrilla, la salida de la vuelta lanzada y el rodaje tras la meta
  const lats = new Set([-1.3, -1.05, -1, F.GP_LAT_MIN, LM, 1.2]); for (let i = 0; i < 4; i++) lats.add(F.gpCarrilLat(i));
  for (const x of SX.parrilla([0, 1, 2, 3, 4])) lats.add(x.lat); for (let h = 0; h < 5; h++) lats.add(SX.clasSalida(250, h, h).lat);
  const plan = F.gpRollPlan([0, 1, 2, 3, 4].map((h) => ({ h, t: h * 300, lat: [-0.86, 0.86, -0.3, 0.5, 0][h] })), 16);
  for (const h of Object.keys(plan)) for (const l0 of [-0.86, 0.86, 0]) for (let ms = 0; ms <= 900; ms += 100) lats.add(Math.round(F.gpRollLat(l0, plan[h], ms) * 100) / 100);
  for (let l = -0.86; l <= 0.861; l += 0.05) lats.add(Math.round(l * 100) / 100);
  // el servidor nunca manda menos que el borde de adentro ni más que el muro (antes −1,3: sobre el pasto)
  assert.equal(F.GP_LAT_MIN, -LM);
  const srv = lee('gps/carrera.js') + lee('gps/gp-fisica.js'); assert.doesNotMatch(srv, /-1\.3\b/, 'ningún −1,3 en el servidor'); assert.doesNotMatch(srv, /Math\.min\(1\.2,/, 'ni 1,2 por fuera');
  let choques = 0;
  for (const [la, lb] of [[-0.8, -0.7], [-0.86, -0.7], [-0.7, -0.86], [0.8, 0.7], [0.86, 0.7], [0.7, 0.86], [-0.84, -0.83]]) {
    const o = F.gpChoque(10, la, 10, 10.05, lb, 9);
    if (o && o.tipo === 'lado') { choques++; assert.ok(la + o.la >= F.GP_LAT_MIN - 1e-9 && la + o.la <= LM + 1e-9, `choque: ${la} + ${o.la}`); assert.ok(lb + o.lb >= F.GP_LAT_MIN - 1e-9 && lb + o.lb <= LM + 1e-9, `choque: ${lb} + ${o.lb}`); }
  }
  assert.ok(choques >= 4, `los choques de lado contra el borde (${choques})`);
  assert.match(UI, /if \(S\.lat < 0\.01 - LM\) S\.lat = 0\.01 - LM;/, 'el celular tampoco pasa el borde de adentro');
  // la geometría 2D del tablero: el rectángulo de la silueta (el dibujo que se pinta, de los dos vecinos) dentro del anillo de
  // asfalto, sin tocar las líneas de los bordes (adentro lw·0,1, afuera hasta lw·0,18 de ancho)
  const sdRR = (x, y, x0, y0, x1, y1, r) => { const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2; const qx = Math.abs(x - cx) - ((x1 - x0) / 2 - r); const qy = Math.abs(y - cy) - ((y1 - y0) / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  const SIL = vm.runInNewContext(`${linea('const GPS_SIL =')}\nGPS_SIL`, {});
  const PTS = SIL.map((S) => { const q = []; for (let k = 0; k <= 4; k++) { const u = S[0] + ((S[2] - S[0]) * k) / 4; const v = S[1] + ((S[3] - S[1]) * k) / 4; q.push([u, S[1]], [u, S[3]], [S[0], v], [S[2], v]); } return q; });
  let peor = Infinity; let n = 0;
  for (const [W, H] of [[1920, 1080], [1280, 720], [844, 390], [3840, 2160]]) {
    const g = G.geoFor(W, H, 'full'); const L = G.gpsAuto2D(g).L; const c = G.laneRect(g, 2);
    const bi = Math.max(2, g.lw * 0.1) / 2; const bo = Math.max(2, g.lw * 0.18) / 2;
    for (let s = 0; s < 360; s++) {
      const f = s / 360; const p = G.pointAt(c, f);
      for (const lat of lats) for (const yaw of [0, 0.25, -0.25, 0.5, -0.5]) {
        const th = p.h + yaw; const o = G.gpsLatOff(g, lat, th, LM, p.h); const x = p.x - Math.sin(p.h) * o; const y = p.y + Math.cos(p.h) * o;
        // el dibujo que se pinta: el de su rumbo (redondeado), que es uno de los dos vecinos
        let i = Math.round((th / (Math.PI * 2)) * 32) % 32; if (i < 0) i += 32; const pts = PTS[i];
        for (const [u, v] of pts) {
          const px = x + u * L; const py = y + v * L;
          const fuera = -sdRR(px, py, g.mx, g.my, g.W - g.mx, g.H - g.my, g.R) - bo; // > 0: dentro del borde de afuera
          const dentro = sdRR(px, py, g.mx + g.T, g.my + g.T, g.W - g.mx - g.T, g.H - g.my - g.T, Math.max(2, g.R - g.T)) - bi; // > 0: fuera del pasto del centro
          peor = Math.min(peor, fuera, dentro); n++;
          if (fuera < 0 || dentro < 0) assert.fail(`${W}x${H} f=${f.toFixed(3)} lat=${lat} yaw=${yaw}: el auto pisa el borde (${fuera.toFixed(1)} / ${dentro.toFixed(1)} px)`);
        }
      }
    }
  }
  assert.ok(n > 1e6 && peor >= 0, `${n} puntos revisados, el más justo a ${peor.toFixed(2)} px del borde`);
  // el orden de los carriles no cambia (de adentro hacia afuera) y el auto de la tele en 3D sigue al lat del servidor
  const g = G.geoFor(1920, 1080, 'full'); const offs = [0, 1, 2, 3].map((i) => G.gpsLatOff(g, F.gpCarrilLat(i), 0, LM, 0)); assert.deepEqual(offs.slice().sort((a, b) => a - b), offs);
  assert.match(UI, /const p = window\.__gps \? gpsPtLat\(s\.gl, f, s\.yaw \|\| 0\) : gpsPt\(lane, f\);/, 'gpPlace dibuja con gpsLatOff');
  assert.match(UI, /const q = window\.__gps \? gpsPtLat\(h\.grid\.lat \|\| 0, f, 0\) : gpsPt\(lane, f\);/, 'y el cuadro de la parrilla, donde va su auto');
});

// ---------- 4) la chaya y las serpentinas ----------
test('/gps fotos de Cote 4: fuegos, chaya y serpentinas solo en la llegada y el podio, nunca en la parrilla ni en carrera', () => {
  const ok = vm.runInNewContext(`${linea('const gpFxOk =')}\ngpFxOk`, {});
  const parrilla = { phase: 'bets', fx: 0, gp: { fase: 'parrilla', clas: { order: [0, 1] } } };
  const cuenta = { phase: 'race', fx: 0, run: { start: Date.now() + 3000 }, gp: { fase: 'carrera' } };
  const carrera = { phase: 'race', fx: 0, run: { start: Date.now() - 9000 }, gp: { fase: 'carrera' }, rstep: null, reveal: 'podio', last: { order: [{ color: '#f00' }] } }; // (con el podio de la carrera anterior guardado)
  for (const [n, st] of [['parrilla', parrilla], ['cuenta', cuenta], ['carrera', carrera], ['práctica', { phase: 'race', gp: { fase: 'practica' } }], ['clasificación', { phase: 'race', gp: { fase: 'clas' } }]]) assert.equal(ok(st), false, n);
  assert.equal(ok({ phase: 'result' }), true, 'la llegada'); assert.equal(ok({ phase: 'done' }), true, 'el podio');
  // el tablero y el GC: solo con gpFxOk tiran los fuegos y, sin él, los borran al tiro (antes el tablero seguía 7 s más)
  const n = (re) => (UI.match(re) || []).length;
  assert.equal(n(/if \(gpFxOk\(st\)\) fx\.run\(7000, gpTeamCols\(st\), [34]\);/g), 2, 'el champán del animador, solo en el podio');
  assert.equal(n(/if \(!gpFxOk\(st\)\) fx\.clear\(\);/g), 2, 'tablero y GC');
  assert.match(UI, /if \(!gpFxOk\(st\)\) fx\.clear\(\); \/\/ \/gps \(Cote, 23 dic\): en la parrilla y en carrera, nada\n {6}else if \(st\.rstep === 'podio'/, 'el GC, la chaya del ganador solo después');
  // el confeti del estadio (2D y 3D) ya iba solo en el festejo
  assert.match(UI, /\(st\.phase === 'result' \|\| st\.phase === 'done'\)\) gpConfeti\(fctx, g, now\);/);
  assert.match(UI, /fiesta: \(st\.phase === 'result' \|\| st\.phase === 'done'\) && !!st\.last/);
  assert.match(lee('public/gpsim/gp3d.js'), /confeti\.visible = !!op\.fiesta;/);
  assert.match(lee('gp-prueba.js'), /else if \(e === 'final' && ya > PAUSA \/ 2 && fuegos !== /, 'el panel automático tira los fuegos solo en la etapa final');
});

// ---------- 5) la etapa arriba ----------
test('/gps etapa: RECONOCIMIENTO, CLASIFICACIÓN, PARRILLA, CARRERA · VUELTA X/3 y PODIO; nunca «La carrera» en la clasificación', () => {
  let ahora = 50000;
  const ctx = { window: { __gps: true }, snow: () => ahora };
  vm.runInNewContext([trozo('const gpTvFase = (st) => {'), linea('const gpLeadLap = (st) =>'), trozo('const gpsEtapa = (st) => {'), 'this.e = gpsEtapa;'].join('\n'), ctx);
  const e = ctx.e;
  assert.equal(e({ phase: 'bets', gp: { next: 'practica' } }), 'RECONOCIMIENTO', 'la configuración, antes del reconocimiento');
  assert.equal(e({ phase: 'race', run: { start: 1 }, gp: { fase: 'practica' } }), 'RECONOCIMIENTO');
  assert.equal(e({ phase: 'bets', gp: { next: 'clas', prac: { done: 1 } } }), 'CLASIFICACIÓN', 'la espera antes de la vuelta lanzada');
  assert.equal(e({ phase: 'race', run: { start: 1 }, gp: { fase: 'clas' } }), 'CLASIFICACIÓN');
  assert.equal(e({ phase: 'bets', gp: { fase: 'parrilla', clas: { order: [1, 0] }, next: 'carrera' } }), 'PARRILLA');
  assert.equal(e({ phase: 'race', run: { start: 60000 }, gp: { fase: 'carrera', laps: 3, tab: [] } }), 'PARRILLA', 'la cuenta antes de largar');
  assert.equal(e({ phase: 'race', run: { start: 1000 }, gp: { fase: 'carrera', laps: 3, tab: [{ pos: 1, lap: 2 }, { pos: 2, lap: 1 }] } }), 'CARRERA · VUELTA 2/3');
  assert.equal(e({ phase: 'race', run: { start: 1000 }, gp: { fase: 'carrera', laps: 3, tab: [{ pos: 1, lap: 4, st: 'meta' }] } }), 'CARRERA · VUELTA 3/3');
  assert.equal(e({ phase: 'result', gp: {} }), 'PODIO'); assert.equal(e({ phase: 'done', gp: {} }), 'PODIO');
  ahora = 0;
  // donde se usa: el título de la torre de la tele, la franja de la vuelta del tablero, la línea de arriba del GC y su puesta al día
  assert.match(trozo('const gpTvHead = (st) => {'), /^const gpTvHead = \(st\) => \{\n {4}if \(window\.__gps\) return gpsEtapa\(st\);/);
  assert.match(trozo('const gpTabLap = (st) => {'), /if \(window\.__gps && st\.gp\) \{ const car = gpTvFase\(st\) === 'carrera'; return \{ t: gpsEtapa\(st\)/);
  assert.match(UI, /<div class="crg-tag"><b>\$\{nm\(\)\}\$\{gpTit\(\)\}<\/b><small>\$\{window\.__gps && st\.gp \? `<span data-lap>\$\{esc\(gpsEtapa\(st\)\)\}<\/span>`/, 'el GC');
  assert.equal((UI.match(/if \(lp && lp\.textContent !== gpsLapTxt\(st\)\) lp\.textContent = gpsLapTxt\(st\);/g) || []).length, 2, 'la puesta al día del tablero y del GC');
});

// ---------- en el navegador (lento sin GPU): solo con GPS_NAVEGADOR=1 ----------
let pw = null;
try { pw = require('playwright'); } catch (e) { pw = null; }
const abrir = async () => {
  const cands = [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium'];
  try { for (const d of fs.readdirSync('/opt/pw-browsers')) if (/^chromium-\d+$/.test(d)) cands.push(path.join('/opt/pw-browsers', d, 'chrome-linux64', 'chrome'), path.join('/opt/pw-browsers', d, 'chrome-linux', 'chrome')); } catch (e) { /* sin carpeta */ }
  for (const c of cands) { if (!c || !fs.existsSync(c)) continue; try { return await pw.chromium.launch({ executablePath: c, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); } catch (e) { /* el siguiente */ } }
  try { return await pw.chromium.launch(); } catch (e) { return null; }
};
// cada nombre de la torre entero: sin cortar y sin tocar la columna siguiente
const NOMBRES = () => [...document.querySelectorAll('.cr-tvt li')].map((li) => { const b = li.querySelector('b'); const r = b.getBoundingClientRect(); const n = b.nextElementSibling; const sx = b.style.transform ? parseFloat(b.style.transform.replace('scaleX(', '')) : 1;
  return { t: b.textContent, sw: b.scrollWidth, cw: b.clientWidth, fin: r.left + Math.min(b.scrollWidth, b.clientWidth / sx) * sx, sig: n ? n.getBoundingClientRect().left : Infinity, fs: getComputedStyle(b).fontSize, sx }; });
const revisaNombres = (rows, donde) => {
  assert.equal(rows.length, 5, `${donde}: los 5 equipos`);
  for (const x of rows) { assert.ok(x.sx < 1 ? x.sw * x.sx <= x.cw + 0.5 : x.sw <= x.cw, `${donde}: «${x.t}» entero (${x.sw}/${x.cw})`); assert.ok(x.fin <= x.sig + 0.5, `${donde}: «${x.t}» no toca la columna siguiente (${x.fin} / ${x.sig})`); }
};

test('/gps fotos de Cote en el navegador (1920×1080): nombres enteros, cartel entero, etapa arriba y sin chaya fuera del podio', { timeout: 600000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  const browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  const { startServer, ADMIN } = require('../helpers');
  const srv = await startServer({ env: { GPS_PUBLICO: '5', GPS_PAUSA_MS: '2500', GPS_DEMO_META: '40' }, port: process.env.GPS_PUERTO ? Number(process.env.GPS_PUERTO) : undefined });
  try {
    const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
    const H = { 'x-admin': tok, 'content-type': 'application/json' };
    const api = async (p, m) => (await fetch(`${srv.url}/gps/api/gps${p}`, { method: m || 'GET', headers: H })).json();
    const nueva = async () => { const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }); const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); return p; };
    const tab = await nueva(); const gc = await nueva();
    await tab.goto(`${srv.url}/gps#/gps-tablero`, { timeout: 120000 }); await gc.goto(`${srv.url}/gps#/gps-gc`, { timeout: 120000 });
    const arriba = async () => ({ torre: await tab.evaluate(() => { const e = document.querySelector('[data-tvlap]'); return e && e.getBoundingClientRect().width ? e.textContent : null; }), franja: await tab.evaluate(() => (document.querySelector('.gpt-lap small') || {}).textContent || ''), gc: await gc.evaluate(() => (document.querySelector('#crg .crg-tag') || {}).textContent || '') });
    const espera = async (fn, ms, que) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) assert.fail(`no llegó: ${que}`); await tab.waitForTimeout(250); } };
    // la etapa en cada pantalla, de punta a punta (la práctica y la clasificación las apura «Siguiente»)
    await api('/start', 'POST');
    await api('/siguiente', 'POST'); await espera(async () => (await api('')).etapa === 'practica', 20000, 'práctica');
    await espera(async () => { const a = await arriba(); return a.torre === 'RECONOCIMIENTO' && a.franja === 'RECONOCIMIENTO' && /RECONOCIMIENTO/.test(a.gc) && a; }, 30000, 'RECONOCIMIENTO en la tele, el tablero y el GC');
    await api('/siguiente', 'POST'); await espera(async () => (await api('')).etapa === 'clas', 30000, 'clasificación');
    const enClas = await espera(async () => { const a = await arriba(); return a.torre === 'CLASIFICACIÓN' && a.franja === 'CLASIFICACIÓN' && /CLASIFICACIÓN/.test(a.gc) && a; }, 30000, 'CLASIFICACIÓN en las 3');
    assert.doesNotMatch(enClas.gc, /La carrera/i, 'nunca «La carrera» en la clasificación');
    // la parrilla con los tiempos de la clasificación (la pole con su tiempo y POLE al lado: el caso de la foto)
    await espera(async () => { const a = await arriba(); return a.torre === 'PARRILLA' && /PARRILLA/.test(a.gc) && a; }, 120000, 'PARRILLA');
    await espera(() => tab.evaluate(() => !!document.querySelector('.cr-tvt li q')), 10000, 'el tiempo de la pole en la torre');
    revisaNombres(await tab.evaluate(NOMBRES), 'parrilla');
    // con la letra que llega tarde y con la torre de otro tamaño: se vuelve a medir
    await tab.evaluate(() => { const tv = document.querySelector('.cr-tv'); tv.style.fontSize = `${(parseFloat(tv.style.fontSize) * 0.8).toFixed(2)}px`; });
    await tab.waitForTimeout(400); revisaNombres(await tab.evaluate(NOMBRES), 'parrilla, torre más chica');
    // el cartel con los textos más largos: entero, con margen interior y letra que se lee
    const LARGOS = ['<b>🎮</b> Desafío 1: <em>Atrapa la bandera a cuadros</em> · ¡a jugar en tu celular!', '<b>🎮</b> ¡En tu celular! Desafío 2: <em>Cambio de rueda en boxes</em>', '<b>🔋</b> Atrapa la bandera a cuadros: ganó <span class="gp-tc">Equipo Amarillo</span> · +25 % de batería', '<b>🚦</b> Parrilla · largan en el orden de la clasificación'];
    for (const txt of LARGOS) {
      const m = await tab.evaluate((t1) => { const el = document.querySelector('[data-gtst]'); el.innerHTML = t1; window.GPS_FIT.cartel(el); const r = el.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(el); const q = rg.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, fs: parseFloat(cs.fontSize), pad: parseFloat(cs.paddingLeft), l: q.left - r.left, rr: r.right - q.right, top: q.top - r.top, bot: r.bottom - q.bottom }; }, txt);
      assert.ok(m.sw <= m.cw + 1 && m.sh <= m.ch + 1, `«${txt}» cabe: ${JSON.stringify(m)}`);
      assert.ok(m.l >= m.pad - 2 && m.rr >= m.pad - 2 && m.pad >= 12, `con margen interior a los lados: ${JSON.stringify(m)}`);
      assert.ok(m.top >= -1 && m.bot >= -1, `y arriba y abajo: ${JSON.stringify(m)}`);
      assert.ok(m.fs >= 14, `con letra que se lee (${m.fs} px)`);
    }
    // la carrera: los nombres enteros, la etapa con la vuelta y nada de chaya
    await espera(async () => /^CARRERA · VUELTA [123]\/3$/.test((await arriba()).torre || '') && (await arriba()), 90000, 'CARRERA · VUELTA X/3');
    const a = await arriba(); assert.match(a.franja, /^CARRERA · VUELTA [123]\/3$/); assert.match(a.gc, /CARRERA · VUELTA [123]\/3/);
    for (let k = 0; k < 4; k++) { revisaNombres(await tab.evaluate(NOMBRES), `carrera ${k}`); await tab.waitForTimeout(700); }
    // el podio: PODIO y los fuegos; enseguida otra carrera de prueba: en la parrilla y en carrera, ni un papel
    await espera(async () => (await api('')).etapa === 'final', 180000, 'la llegada');
    await espera(async () => /PODIO/.test((await arriba()).gc) && (await arriba()), 20000, 'PODIO en el GC');
    const papeles = (p) => p.evaluate(() => [...document.querySelectorAll('canvas.gp-fx')].reduce((s, cv) => { if (!cv.width || !cv.height) return s; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++; return s + n; }, 0));
    await espera(async () => (await papeles(tab)) > 0, 20000, 'los fuegos del podio en el tablero');
    const d = await api('/demo', 'POST'); assert.equal(d.etapa, 'carrera');
    await tab.waitForTimeout(600); assert.equal((await arriba()).torre, 'PARRILLA');
    assert.equal(await papeles(tab), 0, 'en la parrilla, sin chaya ni serpentinas en el tablero'); assert.equal(await papeles(gc), 0, 'ni en el GC');
    await espera(async () => /^CARRERA/.test((await arriba()).torre || ''), 20000, 'la carrera');
    assert.equal(await papeles(tab), 0, 'con la carrera andando, nada en el tablero'); assert.equal(await papeles(gc), 0, 'ni en el GC');
    assert.deepEqual(tab.errs.concat(gc.errs), []);
  } finally { await browser.close(); await srv.stop(); }
});
