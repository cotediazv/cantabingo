/* global window, document, performance */
// /gps ronda 8, el público de las tribunas (Cote, 22 dic, mirando el GC: «se ve muy bacán… Quisiera que en el público, en las
// tribunas, hubieran destellos de luces, como que la gente se estuviera moviendo»): flashes de cámara y linternas de celular
// al azar, más seguidos en la largada, los adelantamientos y la llegada; la gente se para, levanta los brazos y hace la ola.
// Sin navegador: los momentos, el azar (más destellos en la largada que en la carrera normal), el 2D en lote (las mismas
// llamadas sean cuantos sean los destellos, sin crear nada por cuadro) y que la tribuna 3D sigue siendo una sola malla
// instanciada, sin luces de three.js nuevas. Con GPS_NAVEGADOR=1, en el tablero a 844x390: las llamadas a la tarjeta de video
// y los triángulos iguales con y sin destellos, y los cuadros por segundo con destellos a menos de 10 % de sin ellos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const cargar = () => { const w = {}; vm.runInNewContext(lee('public/gpsim/gp-publico.js'), { window: w, performance: { now: () => 0 }, Math, Float32Array, Int32Array, Date }); return w; };
// el cuerpo de una función `var nombre = function (...) {...};` del archivo (hasta la llave que la cierra)
const cuerpo = (src, ini) => { const i = src.indexOf(ini); assert.ok(i >= 0, ini); let k = src.indexOf('{', i); let n = 0; for (let j = k; j < src.length; j++) { if (src[j] === '{') n++; else if (src[j] === '}') { n--; if (!n) return src.slice(k, j + 1); } } return ''; };

test('/gps ronda 8: la emoción sube en la largada, los adelantamientos y la llegada, y baja de a poco', () => {
  const G = cargar().GPSPublico;
  assert.equal(G.nivel(0), 0, 'sin momentos, nada');
  const st = { phase: 'race', gen: 1, race: 1, meta: 750, run: { start: 10000 }, gp: { fase: 'carrera', tab: [{ h: 'a', pos: 1 }, { h: 'b', pos: 2 }] }, horses: [{ d: 0 }, { d: 0 }] };
  assert.equal(G.momentos(st, 9000, 1000), null, 'antes de que se apaguen las luces, nada');
  assert.equal(G.momentos(st, 10050, 1100), 'largada', 'al apagarse las luces');
  assert.equal(G.nivel(1100), 1); assert.equal(G.nivel(3500), 1, 'se mantiene');
  assert.ok(G.nivel(6000) < 1 && G.nivel(6000) > 0, 'y baja de a poco'); assert.equal(G.nivel(9000), 0);
  assert.equal(G.momentos(st, 20000, 20000), null, 'la largada, una sola vez');
  st.gp = { fase: 'carrera', tab: [{ h: 'b', pos: 1 }, { h: 'a', pos: 2 }] };
  assert.equal(G.momentos(st, 21000, 21000), 'adelanto', 'b pasa a a');
  assert.ok(Math.abs(G.nivel(21000) - G.MOMENTOS.adelanto.pk) < 1e-9);
  st.gp = { fase: 'carrera', tab: [{ h: 'a', pos: 1 }, { h: 'b', pos: 2 }] };
  assert.equal(G.momentos(st, 21500, 21500), null, 'a lo más un adelantamiento cada 1,2 s');
  st.horses[0].d = 750; assert.equal(G.momentos(st, 40000, 40000), 'meta', 'el 1.º llega a la meta');
  assert.equal(G.nivel(43000), 1);
  assert.deepEqual(JSON.parse(JSON.stringify(G.cuenta)), { largada: 1, adelanto: 1, meta: 1 });
  // abierto a mitad de carrera: no festeja una largada vieja
  const G2 = cargar().GPSPublico; assert.equal(G2.momentos({ ...st, run: { start: 1000 }, horses: [{ d: 10 }] }, 60000, 60000), null);
  assert.equal(typeof cargar().gpsPublicoEmocion, 'function', 'gpsPublicoEmocion(tipo), la función chica');
});

test('/gps ronda 8: más destellos en la largada que en la carrera normal (la misma fórmula en el shader)', () => {
  const G = cargar().GPSPublico; const N = 3000; const ph = []; for (let i = 0; i < N; i++) ph.push(G.hash(i * 1.618 + 0.5));
  const cuenta = (e) => { let f = 0; let l = 0; for (let k = 0; k < 60; k++) { const t = 5 + k * 0.173; for (let i = 0; i < N; i++) { const d = G.destello(ph[i], t, e); if (d === 1) f++; else if (d === 2) l++; } } return { f: f / 60, l: l / 60 }; };
  const normal = cuenta(0); const largada = cuenta(G.MOMENTOS.largada.pk); const adelanto = cuenta(G.MOMENTOS.adelanto.pk);
  assert.ok(normal.f + normal.l > 5, `en la carrera normal también hay algunos (${JSON.stringify(normal)})`);
  assert.ok(largada.f > normal.f * 5 && largada.l > normal.l * 5, `en la largada, más de 5 veces (${JSON.stringify({ normal, largada })})`);
  assert.ok(adelanto.f + adelanto.l > (normal.f + normal.l) * 3 && adelanto.f + adelanto.l < largada.f + largada.l, 'en un adelantamiento, entre medio');
  // el shader de gp3d.js usa los mismos tramos y probabilidades
  const g3 = lee('public/gpsim/gp3d.js'); const FL = G.FL;
  assert.ok(g3.includes(`uT / ${FL.camT} + aPh * 53.0`) && g3.includes(`step(fract(a1), ${FL.camOn})`) && g3.includes(`${FL.camP0} + ${FL.camP1} * uEmo`), 'el flash de cámara');
  assert.ok(g3.includes(`uT / ${FL.telT} + aPh * 17.0`) && g3.includes(`step(fract(b1), ${FL.telOn})`) && g3.includes(`${FL.telP0} + ${FL.telP1} * uEmo`), 'la linterna');
});

test('/gps ronda 8: el 2D en lote, sin crear nada por cuadro', () => {
  const G = cargar().GPSPublico; const list = [];
  for (let i = 0; i < 1200; i++) { const a = (i / 1200) * Math.PI * 2; list.push(800 + Math.cos(a) * 700, 450 + Math.sin(a) * 400, Math.cos(a), Math.sin(a)); }
  const g = { W: 1600, H: 900 }; G.prep2D(g, list, 12); assert.equal(g.fans.n, 1200);
  let fills = 0; let strokes = 0; const ctx = { beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, save() {}, restore() {}, fill() { fills++; }, stroke() { strokes++; } };
  const mide = (t) => { fills = 0; strokes = 0; const u = G.draw2D(ctx, g, t); return { f: u.flashes, l: u.linternas, b: u.brazos, fills, strokes }; };
  let normal = { f: 0, l: 0, b: 0 }; let maxCalls = 0;
  for (let k = 0; k < 40; k++) { const r = mide(100000 + k * 97); normal.f += r.f; normal.l += r.l; normal.b += r.b; maxCalls = Math.max(maxCalls, r.fills + r.strokes); }
  G.emocion('largada', 200000); let lar = { f: 0, l: 0, b: 0 };
  for (let k = 0; k < 20; k++) { const r = mide(200000 + k * 97); lar.f += r.f; lar.l += r.l; lar.b += r.b; maxCalls = Math.max(maxCalls, r.fills + r.strokes); }
  assert.ok((lar.f + lar.l) / 20 > ((normal.f + normal.l) / 40) * 4, `más destellos en la largada (${JSON.stringify({ normal, lar })})`);
  assert.ok(lar.b / 20 > normal.b / 40, 'y más gente con los brazos arriba');
  assert.ok(maxCalls <= 4, `a lo más 4 trazos por cuadro, sean cuantos sean los destellos (${maxCalls})`);
  const src = lee('public/gpsim/gp-publico.js'); const d2 = cuerpo(src, 'var draw2D = function') + cuerpo(src, 'var dot = function') + cuerpo(src, 'var destello = function') + cuerpo(src, 'var nivel = function');
  assert.doesNotMatch(d2, /new \w|= \[|\.push\(|\.slice\(|\.map\(|\.concat\(|function \(/, 'el cuadro del 2D no crea arreglos, objetos ni funciones');
  // carrera-ui.js: las personas se guardan al dibujar las tribunas (una vez) y el cuadro solo las dibuja
  const ui = lee('public/gpsim/carrera-ui.js');
  assert.match(ui, /const fanL = g\.gp && window\.GPSPublico \? \[\] : null;/);
  assert.match(ui, /if \(fanL\) fanL\.push\(x, y, ox, oy\);/); assert.match(ui, /if \(fanL\) window\.GPSPublico\.prep2D\(g, fanL, rowH\);/);
  assert.match(ui, /fctx\.clearRect\(0, 0, g\.W, g\.H\);\n {6}if \(g\.fans && window\.GPSPublico\) \{ window\.GPSPublico\.momentos\(st, snow\(\)\); window\.GPSPublico\.draw2D\(fctx, g\); \}/);
  assert.match(lee('gp-prueba.js'), /<script src="gpsim\/gp-publico\.js"><\/script>\\n {2}<script src="gpsim\/carrera-ui\.js"><\/script>/, 'la página /gps lo carga antes de carrera-ui.js');
  // (26 dic, Cote: «Todos los arreglos… en el Grand Prix»: el público con destellos también en vivo; antes, «el juego en vivo no se toca»)
  assert.match(lee('public/index.html'), /<script src="gp-publico\.js"><\/script>\n {2}<script src="carrera-ui\.js"><\/script>/, 'el juego en vivo lo carga antes de carrera-ui.js');
  assert.match(lee('public/carrera-ui.js'), /if \(fanL\) window\.GPSPublico\.prep2D\(g, fanL, rowH\);/, 'y el tablero en vivo lo dibuja');
});

test('/gps ronda 8: la tribuna 3D sigue siendo una sola malla instanciada, sin luces nuevas ni objetos por cuadro', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.equal((g3.match(/new T\.InstancedMesh\(/g) || []).length, 1, 'la gente: una sola InstancedMesh (los destellos y los brazos van en ella)');
  assert.equal((g3.match(/new T\.(Point|Spot|RectArea)Light\(/g) || []).length, 0, 'ninguna luz de three.js por destello');
  assert.equal((g3.match(/new T\.(Directional|Hemisphere)Light\(/g) || []).length, 4, 'las luces de siempre');
  assert.match(g3, /uEmo: \{ value: 0 \}, uOn: \{ value: 1 \}/);
  const pub = cuerpo(g3, 'function publico(S, now)');
  assert.doesNotMatch(pub.replace(/S\.gtab\.slice\(\)\.sort\(function \(a, b\) \{ return a\.pos - b\.pos; \}\)/, ''), /new \w|= \[|\.push\(|function \(/, 'el cuadro no crea objetos (la tabla se ordena solo cuando llega una nueva)');
  assert.match(pub, /if \(S\.gtab !== pubAnt\.tab\)/);
  assert.match(g3, /crowd\.count = minOn \? nP8 : S\.pocaGente \? nP3 : nP; setLuces\(S\.luces\); publico\(S, now\);/, 'en el celular del piloto'); // (27 dic: un octavo en la vista mínima)
  assert.match(g3, /crowdM\.uniforms\.uT\.value = \(now % 100000\) \/ 1000; setLuces\(luces \|\| 0\); publico\(null, now\);/, 'en la tele del tablero');
  // el destello y los brazos: piezas de la misma persona (parte 5 y 6), plegadas o en su lugar en el shader
  assert.match(g3, /\[0\.13, 0\.13, 0\.05, 0\.16, 1\.42, 0\.16, 5\]/); assert.equal((g3.match(/, 6\], /g) || []).length + (g3.match(/, 6\]\]/g) || []).length, 2, 'dos brazos');
  assert.match(g3, /p = mix\(p, uFC \+ \(p - uFC\) \* sz/, 'sin destello, el cuadradito se pliega en un punto');
  assert.doesNotMatch(lee('public/gpsim/gp-publico.js') + g3, /\?\?|\?\.|\|\|=|&&=/);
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

test('/gps ronda 8 en el navegador (844x390): las mismas llamadas y triángulos con destellos, y los cuadros por segundo a menos de 10 %', { timeout: 300000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  const browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  const { startServer, ADMIN } = require('../helpers');
  const srv = await startServer({ env: { GPS_PUBLICO: '5', GPS_PAUSA_MS: '400' }, port: process.env.GPS_PUERTO ? Number(process.env.GPS_PUERTO) : undefined });
  try {
    const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript((k) => {
      localStorage.setItem('adminToken', k); window.__eng = []; window.__cuadros = [];
      let g3; Object.defineProperty(window, 'GP3D', { configurable: true, get() { return g3; }, set(v) { const c0 = v.create; v.create = function (o) { const e = c0.call(this, o); const e0 = e.estadio; e.estadio = function () { window.__cuadros.push(performance.now()); return e0.apply(this, arguments); }; e.bajar = function () {}; window.__eng.push(e); return e; }; g3 = v; } });
    }, tok);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${srv.url}/gps#/gps-tablero`, { timeout: 120000 }); await p.waitForTimeout(2500);
    const d = await (await fetch(`${srv.url}/gps/api/gps/demo`, { method: 'POST', headers: { 'x-admin': tok } })).json(); assert.equal(d.etapa, 'carrera');
    const st = await (await fetch(`${srv.url}/gps/api/carrera/host`, { headers: { 'x-admin': tok } })).json();
    await p.waitForFunction(() => window.__eng.length > 0, null, { timeout: 60000 });
    // la largada: sube la emoción y hay más destellos que después
    while (Date.now() < st.run.start + 300) await p.waitForTimeout(100);
    await p.waitForFunction(() => window.GPSPublico.cuenta.largada > 0, null, { timeout: 10000 });
    const enLargada = await p.evaluate(() => window.__eng[0].info().emo);
    assert.ok(enLargada > 0.9, `la emoción en la largada (${enLargada})`);
    // la cámara fija hacia la tribuna principal, así con y sin destellos se dibuja lo mismo
    await p.evaluate(() => { const e = window.__eng[0]; const M = e.medidas; e.camara({ pos: e.punto(-70, 4, 9), mira: e.punto(-30, M.ST0 + 20, 16), fov: 50 }); e.liviano(false); });
    const ventana = (on, ms) => p.evaluate(async ([on1, ms1]) => {
      window.GPS_PUBLICO_OFF = !on1; const sube = () => { if (on1) window.GPSPublico.emocion('meta'); }; sube(); const iv = setInterval(sube, 1000); // con destellos: la emoción al máximo todo el rato (el peor caso)
      await new Promise((r) => setTimeout(r, 600)); const e = window.__eng[0]; e.liviano(false); const i0 = window.__cuadros.length; const t0 = performance.now();
      await new Promise((r) => setTimeout(r, ms1)); const n = window.__cuadros.length - i0; const inf = e.info(); clearInterval(iv);
      return { fps: (n * 1000) / (performance.now() - t0), calls: inf.calls, tris: inf.tris, emo: inf.emo, people: inf.people };
    }, [on, ms]);
    const con = []; const sin = [];
    for (let k = 0; k < 3; k++) { sin.push(await ventana(false, 5000)); con.push(await ventana(true, 5000)); }
    const media = (a) => a.reduce((s, x) => s + x.fps, 0) / a.length;
    const fCon = media(con); const fSin = media(sin);
    t.diagnostic(`sin destellos: ${JSON.stringify(sin)}`); t.diagnostic(`con destellos: ${JSON.stringify(con)}`);
    t.diagnostic(`cuadros por segundo: sin ${fSin.toFixed(2)}, con ${fCon.toFixed(2)} (${(((fSin - fCon) / fSin) * 100).toFixed(1)} % menos)`);
    assert.ok(con.every((x) => x.emo > 0.9), 'con destellos, la emoción arriba');
    // (un auto que pasa frente a la cámara suma sus llamadas en ese cuadro: se compara el mínimo de cada lado)
    const min = (a, k) => Math.min.apply(null, a.map((x) => x[k]));
    assert.equal(min(con, 'calls'), min(sin, 'calls'), `las mismas llamadas a la tarjeta de video con y sin destellos: ${con.concat(sin).map((x) => x.calls)}`);
    assert.equal(min(con, 'tris'), min(sin, 'tris'), `los mismos triángulos con y sin destellos: ${con.concat(sin).map((x) => x.tris)}`);
    assert.ok(fCon >= fSin * 0.9, `los cuadros por segundo con destellos a menos de 10 % de sin ellos (sin ${fSin.toFixed(2)}, con ${fCon.toFixed(2)})`);
    const u = await p.evaluate(() => JSON.parse(JSON.stringify(window.GPSPublico.ultimo)));
    assert.ok(u.llamadas <= 4, `el 2D en lote: ${JSON.stringify(u)}`);
    assert.deepEqual(errs, []);
    await ctx.close();
  } finally { await browser.close(); await srv.stop(); }
});
