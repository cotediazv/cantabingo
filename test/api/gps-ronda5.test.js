// /gps ronda 5 (Code 0 y el consejo, 22 dic): las fallas que Code 0 encontró probando fc76540 en local y los puntos del
// diseñador. Solo en las copias de /gps (gp-prueba.js, gps/, public/gpsim/): el juego en vivo no se toca.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const g3 = lee('public/gpsim/gp3d.js');
const au = lee('public/gpsim/gp-auto3d.js');
const css = lee('public/gpsim/gps.css');
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };

test('/gps ronda 5 (Code 0, 1): a bordo en la transmisión, la pantallita del volante muestra el lugar y la vuelta de ese piloto', () => {
  // la llamada había quedado dentro de un comentario («// (el lugar de la torre, si viene) tablero(…)»): la pantallita salía negra
  const i = g3.indexOf("if (n === 'abordo' && lead) {"); const j = g3.indexOf("rc = cam; camS.n = 'abordo';", i); assert.ok(i > 0 && j > i);
  const ab = g3.slice(i, j);
  assert.match(ab, /\n {10}tablero\(\{ d: leadQ\.f, pos: posL \}, \[\], op\.vueltas \|\| 3, op\.vueltas \|\| 3\);/, 'la llamada, como instrucción propia');
  assert.doesNotMatch(ab, /\/\/[^\n]*tablero\(/, 'no dentro de un comentario');
  // y la pantallita escribe «P n» y «V v/N» con lo que recibe
  const tb = g3.match(/function tablero\(S, others, M, V\) \{[\s\S]*?\n {4}\}/)[0];
  assert.match(tb, /var big = 'P' \+ pos; var small = 'V ' \+ lap \+ '\/' \+ V;/);
  assert.match(tb, /if \(typeof S\.pos === 'number'\) pos = S\.pos;/);
});

test('/gps ronda 5 (Code 0, 2): el buzo del conejo es tela mate en todas las cámaras; la cabina con los brazos de la 7k', () => {
  assert.match(au, /var GP_TELA = 'float gpT = 0\.0; float gpB = 0\.0; \{ vec3 cT = diffuseColor\.rgb; float mT = min\(min\(cT\.r, cT\.g\), cT\.b\); if \(vGpP\.y > 0\.2 && mT > 0\.3 && max\(max\(cT\.r, cT\.g\), cT\.b\) - mT < 0\.34\) gpT = 1\.0; if \(gpT > 0\.5 && mT > 0\.7\) gpB = 1\.0; \}';/); // (ronda 6: gpB, lo blanco de verdad)
  assert.match(au, /'#include <map_fragment>\\n' \+ GP_TELA \+ '\\nfloat gpS = 0\.0;/, 'se marca antes de pintar la franja');
  assert.match(au, /\.replace\('#include <specularmap_fragment>', '#include <specularmap_fragment>\\nspecularStrength \*= 1\.0 - gpT;'\)/, 'sin brillo ni cielo reflejado (el Mix del cielo usa specularStrength)');
  // la cabina a bordo (celular y transmisión): un solo material de manga, mate, con la franja ancha y la muñeca angosta
  assert.equal((g3.match(/var wM = /g) || []).length, 1);
  assert.match(g3, /var wM = TL \? AUTO\.tela\(T, '#ffffff'\) : new T\.MeshLambertMaterial\(\{ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: MANO\.mangaLuz \}\);/); // (ronda 6: la tela única)
  assert.match(g3, /franja: \[6\.75, 2\.5\],/);
  // la transmisión usa la misma cabina (me.hands) que el celular
  assert.match(g3, /if \(me\.hands && !\(POV && POV\.glb\)\) \{ me\.hands\.vol\.rotation\.z = -\(leadQ\.yaw \|\| 0\) \* 4; brazos\(me\); \}/); // (ronda 6, v5: con la vista a bordo v5 no hay brazos hechos a mano)
});

test('/gps ronda 5 (Code 0, 3): en el podio, el confeti y las serpentinas van debajo de todos los textos (tablero y GC)', () => {
  const r = css.slice(css.indexOf('/* ronda 5 (Code 0, 22 dic: «en el podio las serpentinas'));
  assert.match(r, /#cr > \.gp-fx, #crg > \.gp-fx \{ z-index: 2; \}/);
  for (const s of ['#crg .crg-top', '#crg .crg-low']) assert.match(r, new RegExp(`${s.replace(/\./g, '\\.')} \\{ z-index: 5; \\}`));
  assert.match(r, /#crg > \.cr-qr, #crg \.cr-qr\.gps-qrt \{ z-index: 5; \}/);
  assert.match(css, /body\.gps-podon #cr \.cr-hd, body\.gps-podon #cr \.cr-mid \{ position: relative; z-index: 7; \}/);
  assert.match(css, /body\.gps-podon #cr \.cr-ft \{ z-index: 7; \}/);
  // el lienzo de los fuegos se crea con la clase gp-fx (la que baja de capa)
  assert.match(ui, /cv\.className = 'gp-fx';/);
  assert.ok(linea('gpFx'));
});

// ---- ronda 5, segunda parte: simracing, videojuegos, fiesta y diseñador ----
const srv = lee('gps/carrera.js');
const F = require('../../gps/gp-fisica.js');
const rollAllDe = () => { // la función del servidor, con lo que necesita
  const src = srv.match(/\n {2}const rollAll = \(s, run, now\) => \{[\s\S]*?\n {2}\};\n/)[0];
  return new Function('cfgOf', 'gpRollPlan', 'gpRollD', 'gpRollLat', 'gpCarrilLat', 'GP_ANCHO', 'GP_LARGO', 'alive', 'latOf', 'distOf', `${src}; return rollAll;`)(() => ({ gpVmax: 16, metaToques: 750 }), F.gpRollPlan, F.gpRollD, F.gpRollLat, F.gpCarrilLat, F.GP_ANCHO, F.GP_LARGO, () => [{ horse: 2 }, { horse: 4 }], () => 0, () => 0);
};

test('/gps ronda 5 (simracing, S1): tras la bandera, rampa de 1,5 s, cada uno a su carril y nunca dos a menos de un largo', () => {
  // la velocidad: la del cruce 0,8 s (mientras se abre a su carril) y después baja en rampa, sin saltos, al 45 % y de a poco al 30 %
  const v = (ms) => (F.gpRollD(16, 16, ms + 10) - F.gpRollD(16, 16, ms)) * 100;
  assert.ok(Math.abs(v(0) - 16) < 0.1, 'al cruzar, su velocidad');
  let salto = 0; for (let t = 0; t < 10000; t += 10) salto = Math.max(salto, Math.abs(v(t + 10) - v(t)));
  assert.ok(salto < 0.2, `sin bajar de golpe (${salto.toFixed(3)} por 10 ms)`);
  assert.ok(v(800 + 1500) < 16 * 0.47 && v(800 + 1500) > 16 * 0.38, `a los 2,3 s, cerca del 45 % (${v(2300).toFixed(2)})`);
  assert.ok(v(30000) > 16 * 0.29, 'sigue rodando');
  // dos autos que cruzan a 0,05 s (de lado, como corrían), de un lado y del otro; también un quinto pegado
  const rollAll = rollAllDe();
  for (const lats of [[0, 0.5], [0.3, -0.2], [-0.75, -0.25], [0.75, 0.25]]) {
    const run = { reach: { 2: 100000, 4: 100050 }, latR: { 2: lats[0], 4: lats[1] }, vR: { 2: 16, 4: 15.8 }, fin: 101000 };
    let prev = null;
    for (let now = 100050; now <= 160000; now += 25) {
      const x = rollAll({}, run, now); const a = x[2]; const b = x[4];
      if (Math.abs(a.lat - b.lat) < F.GP_ANCHO) assert.ok(Math.abs(a.d - b.d) >= F.GP_LARGO - 1e-9, `se tocan en ${now} (${JSON.stringify(x)})`);
      if (prev) assert.ok(a.d > prev[2].d && b.d > prev[4].d, 'siguen rodando (sin congelarse en run.fin)');
      prev = x;
    }
    const plan = run.rollP.plan; assert.notEqual(plan[2], plan[4], `cada uno a su carril (${lats})`);
    assert.ok([0, 1, 2, 3].map(F.gpCarrilLat).includes(plan[2]) && [0, 1, 2, 3].map(F.gpCarrilLat).includes(plan[4]));
  }
  // por orden de llegada: el primero se queda con el carril más cercano a donde cruzó
  assert.deepEqual(F.gpRollPlan([{ h: 1, t: 50, lat: 0.8 }, { h: 0, t: 0, lat: 0.3 }], 16), { 0: 0.25, 1: 0.75 });
  assert.deepEqual(F.gpRollPlan([{ h: 1, t: 50, lat: 0.3 }, { h: 0, t: 0, lat: 0.3 }], 16), { 0: 0.25, 1: 0.75 }, 'el segundo, al libre más cercano (afuera si empata)');
  assert.match(srv, /\(run\.latR \|\|= \{\}\)\[x\.r\.horse\] = latOf\(run, x\.r\); \(run\.vR \|\|= \{\}\)\[x\.r\.horse\] = vx;/);
  const dsp = srv.match(/\n {2}const dispOf = [^\n]+/)[0]; assert.doesNotMatch(dsp, /Math\.min\(now, run\.fin\)/, 'lo que se dibuja no se congela en run.fin');
  assert.match(dsp, /run\.fin && now > run\.fin/, 'los que no alcanzaron también siguen rodando');
});

test('/gps ronda 5 (fiesta, F1): en el modo liviano no hay espejo ni su marco', () => {
  assert.match(ui, /if \(espejo && !\(window\.__gps && gp3dPerf\.lite\)\) \{/);
});

test('/gps ronda 5 (fiesta, F2 y F3): los efectos con margen 24/28 y apagándose antes que la vista liviana', () => {
  const src = [linea('GPS_VEL'), ui.match(/\n {2}const gpsFxPaso = \(e, fps, now, lite\) => \{[\s\S]*?\n {2}\};/)[0]].join('\n');
  const paso = new Function(`${src}; return gpsFxPaso;`)();
  // F2: alternando 26 y 22 cps (cada segundo) no parpadea: se apaga al bajar de 24 y no vuelve
  let e = { on: true, desde: 0, ok: 0, bloq: false }; let t = 1; let cambios = 0; let ant = paso(e, 30, t);
  for (let k = 0; k < 6; k++) { t += 6000; paso(e, 30, t); } // pasó la prueba de 5 s
  for (let k = 0; k < 40; k++) { t += 1000; const on = paso(e, k % 2 ? 22 : 26, t); if (on !== ant) cambios += 1; ant = on; }
  assert.ok(cambios <= 1, `a lo más se apaga una vez (${cambios})`); assert.equal(ant, false);
  // y vuelve solo con 28 o más sostenidos 3 s
  for (let k = 0; k < 2; k++) { t += 1000; assert.equal(paso(e, 29, t), false); }
  t += 2000; assert.equal(paso(e, 29, t), true, 'tras 3 s sobre 28, vuelven');
  // F3: un celular que da 25 cps con efectos (y 30 sin ellos): los efectos se apagan y quedan apagados; la vista sigue en 3D
  const S = {}; const gpCpsMide = new Function('GP_CPS_MIN', 'GP_CPS_VENTANA', `return ${ui.match(/const gpCpsMide = (\(e, gap\) => \{[\s\S]*?\n {2}\});/)[1]};`)(24, 3000);
  const cps = { w: 0, k: 0, n: 0, paso: '3d' }; e = { on: true, desde: 0, ok: 0, bloq: false }; let fps = 30; t = 0; let liv = false;
  for (let k = 0; k < 900; k++) { // 30 s
    const gap = liv ? 1000 / 30 : 1000 / 25; t += gap; fps = fps * 0.9 + 100 / gap;
    const era = !liv; liv = !paso(e, fps, t, cps.paso === 'liviana'); if (era && liv) { cps.w = 0; cps.k = 0; }
    if (liv) gpCpsMide(cps, gap);
  }
  assert.equal(cps.paso, '3d', 'sigue en 3D con espejo'); assert.equal(liv, true, 'sin efectos'); void S;
  // en el código: los cps cuentan para la vista liviana solo con los efectos ya apagados, y la ventana parte de cero al apagarlos
  assert.match(ui, /if \(era && gpsFx\.liv\) \{ gp3dCps\.w = 0; gp3dCps\.k = 0; \}/);
  assert.match(ui, /if \(cel && !\(window\.__gps && !gpsFx\.liv\)\) \{ const paso = gpCpsMide\(gp3dCps, gap\);/);
});

test('/gps ronda 5 (videojuegos V2, diseñador 5): el que no cruzó ve «No terminó»; la pantallita al final, el resultado real', () => {
  assert.match(srv, /done: done0, meta: !!\(run && run\.reach && run\.reach\[r\.horse\] != null\) \}; \};/, 'el servidor dice si cruzó la meta');
  assert.match(ui, /meta: r\.meta !== false \};/);
  // gpsDet: sin cruzar la meta, nunca la diferencia en vivo
  const det = ui.match(/\n {2}const gpsDet = \(pl\) => \{[\s\S]*?\n {2}\};/)[0];
  const mk = (fin) => new Function('pst', 'gpGapCel', 'gpMs', 'gpFinOf', `const gpsNoMeta = () => { const f = gpFinOf(); return !!(f && f.meta === false); };${det}; return gpsDet;`)(
    { me: { rider: { horse: 3 } }, gp: { tab: [{ h: 0, pos: 1 }, { h: 3, pos: 4, gap: 2700, best: 15000 }] }, horses: [{ horse: 0, hname: 'Equipo Rojo' }] }, () => '', (ms) => String(ms), () => fin);
  assert.equal(mk({ pl: 4, meta: false })(4)[0], 'No terminó');
  assert.equal(mk({ pl: 4, meta: true })(4)[0], 'a +2.700 s de Equipo Rojo');
  // la pantallita: después de la meta, su lugar y «META» o «NO TERMINÓ»; «LARGA» solo en la parrilla
  assert.match(ui, /else S\.pant = S\.fin \? \[`P\$\{place\}`, S\.fin\.meta === false \? 'NO TERMINÓ' : 'META'\]/);
  const pf = ui.match(/\n {2}const gpsPantFin = \(h0\) => \{[\s\S]*?\n {2}\};/)[0];
  const pant = (pst, fin) => new Function('pst', 'gpGapCel', 'gpFinOf', `${pf}; return gpsPantFin;`)(pst, (l, i) => (l.order[i].nt ? 'No terminó' : '+1.000'), () => fin)({ horse: 2 });
  const last = { order: [{ horse: 0 }, { horse: 1 }, { horse: 2, nt: true }] };
  assert.deepEqual(pant({ phase: 'result', last }, null), ['P3', 'NO TERMINÓ']);
  assert.deepEqual(pant({ phase: 'done', last: { order: [{ horse: 2 }] } }, null), ['P1', 'META']);
  assert.deepEqual(pant({ phase: 'race' }, { pl: 2, meta: true }), ['P2', 'META']);
  assert.equal(pant({ phase: 'bets' }, null), null);
});

test('/gps ronda 5 (videojuegos, V3): en la pantalla normal, cada piloto ve su resultado; el ganador, «¡Ganaste!»', () => {
  const src = ui.match(/\n {2}const gpsMiRes = \(st, me\) => \{[\s\S]*?\n {2}\};/)[0];
  const f = new Function('gpGapCel', 'gpMs', 'esc', `${src}; return gpsMiRes;`)((l, i) => l.order[i].g, (ms) => `0:${(ms / 1000).toFixed(3)}`, (x) => x);
  const st = { last: { order: [{ horse: 1, best: 15100 }, { horse: 0, g: '+1.053 s', best: 15400 }, { horse: 2, g: 'No terminó', best: 0 }] } };
  assert.match(f(st, { rider: { horse: 1 } }), /¡Ganaste!<small>Tu mejor vuelta: 0:15\.100/);
  assert.doesNotMatch(f(st, { rider: { horse: 1 } }), /lugar del podio/);
  assert.match(f(st, { rider: { horse: 0 } }), /Llegaste 2\.º · \+1\.053 s<small>Tu mejor vuelta: 0:15\.400/);
  assert.match(f(st, { rider: { horse: 2 } }), /Quedaste 3\.º · No terminó/);
  assert.equal(f(st, { rider: null }), '');
  assert.match(ui, /\$\{window\.__gps \? gpsMiRes\(st, me\) : mine \?/, 'en el podio');
});

test('/gps ronda 5 (diseñador 6, simracing S5 a S7): turbo y bordes en degradado suave, más detalle a bordo, cabeceo y motor', () => {
  assert.match(ui, /if \(window\.__gps\) gpsBordeSuave\(x, W, H, col, a, bw \* 4\); else \{/, 'el turbo sin el marco duro');
  assert.match(ui, /const g = x\.createLinearGradient\(x0, y0, x1, y1\); g\.addColorStop\(0, `\$\{col\}\$\{a\.toFixed\(2\)\}\)`\); g\.addColorStop\(1, `\$\{col\}0\)`\);/);
  const fx = ui.match(/\n {2}const gpsVelFx = \(x, W, H, S, now\) => \{[\s\S]*?\n {2}\};/)[0];
  assert.doesNotMatch(fx, /fillRect\(|moveTo\(|arc\(/, 'sin rayas ni punto al centro: solo el degradado de los bordes');
  // a bordo (no en el estadio): rayas del carril cada la mitad y pianos de 1 m por color
  assert.match(g3, /var VEL_DET = \{ asfalto: 0\.5, piano: 1 \};/);
  assert.match(g3, /var DET = EST \? 1 : VEL_DET\.asfalto;/);
  assert.match(g3, /EST \? 6 : 2 \* VEL_DET\.piano\), kerbM\);/);
  // cabeceo de 0,3° a fondo, la frecuencia sube con la velocidad y el piano golpea más; el horizonte medio no cambia (todo es seno)
  assert.match(g3, /vibCab: 0\.3, piano: 0\.55,/);
  assert.match(g3, /var fv = Math\.min\(8 \+ 6 \* u, 0\.45 \* fps\);/);
  // el motor: desde 110 Hz y más fuerte
  assert.match(ui, /motor: \[110, 190\], motorVol: 0\.11 \}/);
});

test('/gps ronda 5 (diseñador 12, simracing S3, aviso de fin): km/h fijo, «Práctica» una vez y «Meta» al tiro', () => {
  const src = ui.match(/\n {2}const gpsBarra = \(x, W, txt, d3\) => \{[\s\S]*?\n {2}\};/)[0];
  const gpsBarra = new Function(`${src}; return gpsBarra;`)();
  const out = []; const ctx = { font: '', textAlign: '', fillText(t, x0) { out.push([t, x0, this.textAlign]); }, measureText(t) { const f = parseFloat(this.font.split(' ')[1]); return { width: t.length * f * 0.56 }; } };
  for (const lap of ['', 'Práctica · mejor 0:14.103', 'Vuelta lanzada · ⏱ 0:14.103']) {
    const pos = new Set(); for (const kmh of [0, 7, 88, 188, 205]) { out.length = 0; const r = gpsBarra(ctx, 779, { pos: 'P3/5', lap, kmh, fase: lap ? 'clas' : 'carrera' }, true); pos.add(Math.round(r.n0 * 100)); const u = out.find((o) => o[0] === ' km/h'); assert.equal(u[1], r.n0); }
    assert.equal(pos.size, 1, `«${lap}»: «km/h» siempre en el mismo lugar`);
  }
  out.length = 0; gpsBarra(ctx, 779, { pos: '', lap: '', kmh: 88, fase: 'carrera' }, true); const c1 = out.filter((o) => /^[0-9]$/.test(o[0])).map((o) => o[1]);
  out.length = 0; gpsBarra(ctx, 779, { pos: '', lap: '', kmh: 188, fase: 'carrera' }, true); const c2 = out.filter((o) => /^[0-9]$/.test(o[0])).map((o) => o[1]);
  assert.deepEqual(c1, c2.slice(0, 2), 'cifras de ancho fijo: las unidades y decenas no se mueven');
  // S3: en la práctica la pantallita no repite «PRÁCTICA» (ya está arriba)
  assert.match(ui, /else if \(fase === 'practica'\) S\.pant = me1 && me1\.best \? \[`P\$\{me1\.pos\}`, me1\.gap \? `\+\$\{\(me1\.gap \/ 1000\)\.toFixed\(3\)\}` : 'MEJOR'\] : \['—', 'EN PISTA'\];/);
  // al cruzar la meta: «Meta» con su propia distancia, sin esperar al servidor ni repetir «ÚLTIMA VUELTA»
  assert.match(ui, /const cruzo = !!\(window\.__gps && fase === 'carrera' && myd >= M\);/);
  assert.match(ui, /const lapT = !run1\(\) \? '' : S\.fin \|\| cruzo \? '🏁 Meta' :/);
});

// ---- abogado (A1 a A4): una carrera de verdad del motor de /gps, con el reloj de la prueba (sin servidor ni esperas) ----
const carreraSim = (fn) => {
  const realNow = Date.now; let T = 1.8e12; Date.now = () => T;
  try {
    const routes = {}; const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; }, use: () => {} };
    const db = { sessions: {}, stage: 'carrera', sim: null, carrera: null }; const players = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' } };
    require('../../gps/carrera.js')({ unaCarrera: true, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.json({ err: m, c }), setStage: () => {}, festejo: () => {}, momento: () => {}, sidOf: () => 'S', placeOf: () => '', onlineOf: () => Object.keys(players), findPlayer: (s, t) => players[t] || null, playersOf: () => players, venue: () => 'kennedy', push: () => {}, notify: () => {} });
    const call = (k, body) => { let out; routes[k]({ body, query: {}, get: () => '' }, { json: (x) => { out = x; return x; }, status() { return this; }, writeHead() {}, end(t) { out = JSON.parse(t); } }); return out; };
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    host('new'); host('cfg', { cfg: { modo: 'gp' } }); host('riders'); const s = db.carrera; for (const r of s.riders) host('confirm', { horse: r.horse }); host('open'); host('go', { forzar: true });
    const H = (t) => s.riders.find((r) => r.token === t).horse;
    const drive = (tok, th, lat) => call('POST /api/carrera/drive', { sid: 'S', token: tok, sen: 1, th, br: 0, lat, paso: 'listo' });
    const pub = () => call('GET /api/carrera', {});
    try { return fn({ s, H, drive, pub, paso: (ms) => { T += ms; }, ahora: () => T }); } finally { host('new'); }
  } finally { Date.now = realNow; }
};

test('/gps ronda 5 (abogado, A1 a A3): la hora del cruce es su paso por la meta; gana el que cruzó primero; la 3.ª vuelta cuenta', () => {
  carreraSim(({ s, H, drive, pub, paso }) => {
    // B (lento, 0,3 de acelerador) va adelante en la última vuelta; A (a fondo) lo alcanza justo en la meta
    let thB = 1; let puesto = false;
    for (let k = 0; k < 2000 && s.phase === 'race'; k++) {
      paso(100); drive('a', 1, -0.25); drive('b', thB, 0.25); drive('c', 0.6, 0.75);
      if (!puesto) { const st = pub(); const ha = st.horses.find((h) => h.horse === H('a')); const hb = st.horses.find((h) => h.horse === H('b')); if (ha.d >= 690) { puesto = true; s.run.dist.b += ha.d + 5 - hb.d; thB = 0.3; } }
    }
    const run = s.run; const ta = run.reach[H('a')]; const tb = run.reach[H('b')]; const lzA = run.tm[H('a')].lz[30]; const lzB = run.tm[H('b')].lz[30];
    assert.equal(ta, Math.round(lzA * 1000) / 1000, 'la hora del cruce de A es su paso por la meta'); assert.equal(tb, Math.round(lzB * 1000) / 1000);
    assert.ok(tb - ta > 60 && tb - ta < 200, `A cruzó ${(tb - ta).toFixed(0)} ms antes`);
    const ord = s.results[0].order; assert.equal(ord[0].horse, H('a'), 'gana el que cruzó primero'); assert.equal(ord[1].horse, H('b'));
    assert.equal(ord[1].t - ord[0].t, Math.round(tb - run.start) - Math.round(ta - run.start), 'la diferencia real, no +0.001');
    for (const t of ['a', 'b']) { const tm = run.tm[H(t)]; assert.equal(tm.laps, 3, 'las 3 vueltas anotadas'); assert.equal(tm.last, tm.lz[30] - tm.lz[20], '«last» es la 3.ª vuelta'); assert.ok(tm.best <= tm.last); }
  });
});

test('/gps ronda 5 (abogado A4, simracing S1): tras la bandera el auto sigue rodando parejo, con velocidad y hacia su carril', () => {
  carreraSim(({ s, H, drive, pub, paso }) => {
    let k = 0; while (k++ < 2000 && s.run.reach[H('a')] == null) { paso(100); drive('a', 1, -0.25); drive('b', 0.6, 0.25); drive('c', 0.5, 0.75); }
    assert.ok(s.run.reach[H('a')] != null && s.phase === 'race', 'A cruzó y los demás siguen');
    const v = []; const d = []; const lat = [];
    for (let i = 0; i < 10; i++) { paso(100); drive('b', 0.6, 0.25); drive('c', 0.5, 0.75); paso(100); drive('b', 0.6, 0.25); drive('c', 0.5, 0.75); paso(100); drive('b', 0.6, 0.25); drive('c', 0.5, 0.75); const h = pub().horses.find((x) => x.horse === H('a')); v.push(h.v); d.push(h.d); lat.push(h.lat); }
    assert.ok(v.every((x) => x > 4), `nunca 0 km/h mientras rueda (${v.slice(0, 5)})`);
    assert.ok(d.every((x, i) => i === 0 || x > d[i - 1]) && d[0] > 750, `pasa la meta y avanza (${d.slice(0, 6)})`);
    for (let i = 1; i < d.length; i++) assert.ok(Math.abs((d[i] - d[i - 1]) / 0.3 - (v[i] + v[i - 1]) / 2) < 1.2, 'parejo: lo que avanza es su velocidad');
    assert.ok(v[0] > 14 && v[9] < v[5] && v[9] > 16 * 0.38, `baja en rampa (${v[0]} → ${v[5]} → ${v[9]})`);
    assert.ok([0, 1, 2, 3].map(F.gpCarrilLat).includes(lat[9]), `al final, en un carril (${lat[9]})`);
  });
});

test('/gps ronda 5 (abogado A4 y A5): el tablero no corta en la meta al que llegó; la diferencia propia con el líder', () => {
  assert.match(ui, /est = Math\.min\(s\.sd >= M \? \(window\.__gps \? Infinity : M\)/);
  assert.match(ui, /s\.p = window\.__gps \? np0 : Math\.min\(M, np0\);/);
  assert.match(ui, /const Mx = window\.__gps \? Infinity : M;/);
  assert.match(srv, /const own = b\.gap != null && \(i === 1 \|\| a\.gap == null \|\| b\.gap > a\.gap\) && b\.gap > 0 \? b\.gap : null;/);
});

test('/gps ronda 5 (diseñador 1-3, 7-11; videojuegos V4): parrilla, cuenta, tarjetas y aviso del GC, podio del tablero', () => {
  // 1: la parrilla con la transmisión y la torre (no la lista vieja); la pole dentro de la torre
  assert.match(ui, /const e3 = estOk\(\) && \(st\.phase === 'race' \|\| gpsParr\(st\)\);/);
  assert.match(ui, /if \(window\.__gps && document\.querySelector\('#cr\.gp3dtv'\)\) return '';/, 'sin la tarjeta de la pole encima de la transmisión');
  // 2 y V4: cada auto sobre su casilla, la pole sin tocar la meta; las casillas debajo de los autos
  assert.match(ui, /const grid0 = gpsEnGrid\(h, racing\); if \(grid0\) \{ f = gpsGridF\(h, M, V\);/);
  // 7: la toma de la parrilla y la cuenta, con los 5 autos abajo y el semáforo arriba sin velo
  assert.match(ui, /parr: !!window\.__gps && !racing && \(st\.phase === 'race' \|\| gpsParr\(st\)\)/);
  assert.match(g3, /else if \(op\.parr && !\(camFija && camFija\.pos\) && used\) \{ parrilla\(used\); n = 'parrilla'; \}/);
  assert.match(g3, /ecam\.setViewOffset\(CW, CH, 0, -CH \* P0\.bajo, CW, CH\);/, 'los autos en el tercio de abajo');
  assert.match(css, /#cr\.gps-comp \.cr-count\.luces \{ align-items: flex-start;/); assert.match(css, /#cr\.gps-comp \.cr-count\.luces\.on \{ background: none; \}/);
  // 8, 9, 11: la diferencia grande, el aviso en una línea, milésimas en la práctica
  assert.match(css, /#crg \.cr-rc\.gp \.cr-rc-top \.cr-lapc \{ font-size: 2\.2vh;/);
  assert.match(css, /#crg \.cr-in > \.crg-top \.crg-say \{ white-space: nowrap; overflow: hidden; \}/);
  assert.match(ui, /data-fit\$\{window\.__gps \? '' : ' data-lines="2"'\}/);
  assert.match(ui, /const m1 = window\.__gps \? gpMs : gpMs1;/);
  // 10: la tarjeta de la parrilla con el diseño de la carrera
  const gp = ui.match(/\n {2}const gpsParrGap = \(st, h\) => \{[^\n]+/)[0];
  const f = new Function(`${gp}; return gpsParrGap;`)();
  const st = { gp: { clas: { order: [3, 1, 0], t: { 3: 15719, 1: 16420, 0: 0 } } } };
  assert.equal(f(st, { horse: 3 }), 'Pole'); assert.equal(f(st, { horse: 1 }), '+0.701'); assert.equal(f(st, { horse: 0 }), '—');
  assert.match(ui, /const pp = !!\(window\.__gps && lastModo === 'gp' && lar\); const runL = run \|\| pp;/);
  // 3: el podio del tablero con 4.º y 5.º de lado a lado y el QR donde está en las otras etapas
  assert.match(css, /body\.gps-podon #cr \.gpr\.gps-pod ol \{ width: 75vw;/);
  assert.match(css, /body\.gps-podon #cr \.cr-ft \.cr-qr\.gps-qrt \{ position: fixed; left: 73\.4vw; top: 43\.6vh; width: 19\.5vh;/);
});

test('/gps ronda 5 (A4, diseñador 10): el que cruzó no se vuelve a dibujar en la meta; la pole chica del GC sin tocar las tarjetas', () => {
  assert.match(ui, /f = f >= V && !window\.__gps \? 0 : f - Math\.floor\(f\);/);
  assert.match(css, /#crg \.cr-in > \.gp-pole \{ top: 41\.5%; animation-name: gpPoleGc5; \}/);
});
