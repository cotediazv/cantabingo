/* global window, document */
// /gps, la tele nítida (Cote, 23 dic, mirando el tablero en su tele grande: «Los autitos se ven bien… Está muy bien. Lo que sí,
// la transmisión que se ve en el centro se ve súper pixelada»). La toma de estadio del tablero (gp3d.js con o.estadio) se
// dibuja con antialias, a lo más a 1920 x 1080 y nunca bajo el recuadro x devicePixelRatio; si los cuadros por segundo caen
// de 30 (medidos de a 2 s) baja escalones, y si se recupera, sube de a uno. El celular del piloto no cambia.
// Sin navegador: los escalones y lo adaptativo, corriendo las funciones de gp3d.js con un renderizador de mentira.
// Con GPS_NAVEGADOR=1, a 1920 x 1080 y con lo adaptativo apagado (window.GP_TELE_FIJA; SwiftShader es lento): el lienzo de la
// tele del tablero queda de 1280 px de ancho o más mientras corre la carrera de prueba.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const G3 = lee('public/gpsim/gp3d.js');

// las funciones de la tele (de `var TELE_TOPE` a `if (EST) { telePasos(); ... }`) con un renderizador de mentira
const motor = (w, h, dpr, win) => {
  const i0 = G3.indexOf('var TELE_TOPE'); const i1 = G3.indexOf('if (EST) { telePasos(); teleAplica(); }');
  assert.ok(i0 > 0 && i1 > i0, 'el bloque de la tele en gp3d.js');
  const ctx = { CW: w, CH: h, window: Object.assign({ devicePixelRatio: dpr }, win || {}), perf: { lite: false, auto: false }, Math, cambios: 0 };
  ctx.R = { pr: 1, getPixelRatio() { return this.pr; }, setPixelRatio(p) { this.pr = p; ctx.cambios++; }, setSize() {} };
  ctx.liviano = (b) => { ctx.perf.lite = !!b; };
  vm.runInNewContext(`${G3.slice(i0, i1)}\ntelePasos(); teleAplica(); this.tele = tele; this.telePasos = telePasos; this.teleMide = teleMide; this.teleAplica = teleAplica;`, ctx);
  ctx.t = 100000; // la hora (ms)
  ctx.corre = (cps, ms) => { const fin = ctx.t + ms; while (ctx.t < fin) { ctx.t += 1000 / cps; ctx.teleMide(ctx.t); ctx.teleAplica(); } };
  ctx.cuadro = (cps) => { ctx.t += 1000 / cps; ctx.teleMide(ctx.t); ctx.teleAplica(); };
  ctx.ventana = (cps, n) => { for (let k = 0; k < (n || 1); k++) { if (!ctx.tele.t0) ctx.cuadro(cps); for (let j = 0; j < 1000; j++) { ctx.cuadro(cps); if (!ctx.tele.t0 || (ctx.tele.t0 === ctx.t && ctx.tele.n === 0)) break; } } }; // una medida entera (2 s)
  ctx.ancho = () => Math.round(ctx.CW * ctx.R.pr);
  return ctx;
};

test('/gps tele nítida: los escalones van del tope 1920 x 1080 al recuadro x devicePixelRatio, y después hasta 0,6', () => {
  const m = motor(401, 226, 1); // el recuadro del tablero a 1920 x 1080 (medido)
  const p = m.tele.pasos; assert.equal(m.tele.i, 0, 'arranca en el tope');
  assert.equal(Math.round(401 * p[0]), 1916); assert.ok(Math.round(226 * p[0]) <= 1080, 'nunca sobre 1080 de alto');
  assert.equal(m.ancho(), 1916, 'el lienzo arranca a 1916 x 1080');
  assert.equal(p[m.tele.nat], 1, 'el tamaño real (devicePixelRatio 1)'); assert.equal(p.length - m.tele.nat, 3, 'y dos más abajo');
  assert.ok(Math.abs(p[p.length - 1] - 0.6) < 1e-9, 'el último: 0,6 del real');
  for (let k = 1; k < p.length; k++) assert.ok(p[k] < p[k - 1], 'cada escalón más chico');
  for (let k = 1; k <= m.tele.nat; k++) assert.ok(p[k] / p[k - 1] >= 0.79, 'de a 0,8 o menos');
  // una tele 4K (devicePixelRatio 2) con un recuadro de 1200 x 675: el tope manda (1920), sobre el real (2400)
  const m2 = motor(1200, 675, 2); assert.equal(m2.ancho(), 1920); assert.equal(m2.tele.nat, 0, 'el tope ya es el real');
  // un recuadro de 640 x 360 con devicePixelRatio 2: el real es 1280, el tope 1920
  const m3 = motor(640, 360, 2); assert.equal(m3.ancho(), 1920); assert.equal(Math.round(640 * m3.tele.pasos[m3.tele.nat]), 1280);
});

test('/gps tele nítida: a 30 cuadros no baja; si cae, baja escalones; en el tamaño real, primero el modo liviano', () => {
  const m = motor(401, 226, 1);
  m.corre(30, 20000); assert.equal(m.tele.i, 0, `a 30 cuadros se queda en el tope (${m.tele.cps})`);
  m.corre(28, 10000); assert.equal(m.tele.i, 0, 'a 28 tampoco (margen para los saltos del navegador)');
  m.ventana(22); assert.equal(m.tele.i, 1, 'a 22: un escalón (se mide de a 2 s)');
  m.ventana(14); assert.equal(m.tele.i, 3, 'a 14 (menos de la mitad): dos escalones de una');
  for (let k = 0; k < 10 && m.tele.i < m.tele.nat; k++) m.ventana(5);
  assert.equal(m.tele.i, m.tele.nat, 'muy lenta: hasta el tamaño real, sin pasarlo'); assert.equal(m.perf.lite, false);
  m.ventana(5); assert.equal(m.tele.i, m.tele.nat); assert.equal(m.perf.lite, true, 'y en el tamaño real, aún lenta: primero el modo liviano');
  const iL = m.tele.i; m.ventana(5); assert.ok(m.tele.i > iL, 'recién después, bajo el tamaño real');
  m.corre(5, 30000); assert.equal(m.tele.i, m.tele.pasos.length - 1, 'hasta 0,6 y no más');
});

test('/gps tele nítida: si se recupera, sube de a un escalón; si al subir vuelve a caer, espera el doble', () => {
  const m = motor(401, 226, 1); m.tele.i = 4; m.teleAplica(); m.corre(30, 1500); // (el primer segundo no cuenta)
  m.ventana(30, 2); assert.equal(m.tele.i, 4, 'con 2 medidas buenas todavía no');
  m.ventana(30); assert.equal(m.tele.i, 3, 'a la 3.ª medida buena (6 s), sube uno');
  m.ventana(30, 3); assert.equal(m.tele.i, 2, 'y sigue subiendo si va bien');
  m.ventana(20); assert.equal(m.tele.i, 3, 'al subir cayó: vuelve a bajar');
  assert.equal(m.tele.sube, 6, 'y ahora espera el doble (12 s) antes de probar');
  m.ventana(30, 5); assert.equal(m.tele.i, 3); m.ventana(30); assert.equal(m.tele.i, 2, 'a la 6.ª medida buena, sube');
  // una pausa del navegador (pestaña escondida) no cuenta como lenta
  const p = motor(401, 226, 1); p.corre(30, 3000); p.t += 5000; p.corre(30, 3000); assert.equal(p.tele.i, 0);
});

test('/gps tele nítida: window.GP_TELE_FIJA apaga lo adaptativo (pruebas)', () => {
  const m = motor(401, 226, 1, { GP_TELE_FIJA: true }); m.corre(3, 30000);
  assert.equal(m.tele.i, 0); assert.equal(m.ancho(), 1916); assert.equal(m.perf.lite, false);
});

test('/gps tele nítida: el código (antialias, el estadio, bajar, el recuadro) y el celular sin cambios', () => {
  assert.match(G3, /new T\.WebGLRenderer\(\{ canvas: cv, antialias: true,/, 'con antialias');
  assert.match(G3, /var TELE_TOPE = \[1920, 1080\]; var TELE_VENT = 2000; var TELE_CPS_BAJA = 27; var TELE_CPS_SUBE = 28\.5; var TELE_ESC = 0\.8;/);
  assert.match(G3, /if \(EST\) \{ telePasos\(\); teleAplica\(\); \}/, 'solo la tele del tablero (o.estadio)');
  assert.match(G3, /teleMide\(now\); teleAplica\(\); var prT = R\.getPixelRatio\(\);/, 'cada cuadro del estadio');
  assert.match(G3, /cu\.uPx\.value = \(CH \* prT\) \/ \(2 \* Math\.tan/, 'el confeti con la escala real de píxeles');
  assert.doesNotMatch(G3, /prBase|Math\.max\(prBase, 2\)/, 'sin la escala aparte de la toma a bordo (todas las tomas, los mismos escalones)');
  assert.match(G3, /resize: function \(w, h\) \{ if \(w === CW && h === CH\) return; CW = w; CH = h; cv\.width = w; cv\.height = h; if \(EST\) \{ telePasos\(\); R\.setPixelRatio\(tele\.pasos\[tele\.i\]\); \} R\.setSize\(w, h, false\); setECam\(\); \}/);
  assert.match(G3, /bajar: function \(\) \{ perf\.auto = true; perf\.bajo = true; liviano\(true\); if \(EST && !window\.GP_TELE_FIJA && tele\.i < tele\.nat\) \{ tele\.i = tele\.nat; teleAplica\(\); \} \}/, 'bajar: al tamaño real, no a 0,6 de una');
  assert.match(G3, /if \(!perf\.auto && !EST && now - perf\.t0 > 3000/, 'en la tele, el liviano lo decide la escalera');
  // el celular del piloto: lo de siempre (1,5, setQ y la sombra que baja antes)
  assert.match(G3, /var Q = o\.q \|\| \(EST \? 1 : 1\.5\); R\.setPixelRatio\(Q\);/);
  assert.match(G3, /setQ: function \(q\) \{ if \(q === this\.q\) return; if \(q < this\.q && sombraBaja\(\)\) return; this\.q = q; R\.setPixelRatio\(q\); R\.setSize\(GW, GH \+ MH, false\); \}/);
  assert.match(G3, /cfM\.uniforms\.uPx\.value = \(GH \* this\.q\) \/ \(2 \* Math\.tan/, 'el confeti del celular, igual');
  const ui = lee('public/gpsim/carrera-ui.js');
  assert.match(ui, /if \(est\.eng && tvEl\) tvEl\.dataset\.k = '';/, 'al cambiar la pantalla, la tele vuelve a medir su recuadro');
  assert.doesNotMatch(ui, /if \(est\.eng\) est\.eng\.resize\(Math\.round\(r\.width\), Math\.round\(r\.height\)\);/, 'y no queda con el tamaño de todo el tablero');
  // el juego en vivo no se toca
  assert.ok(!/TELE_TOPE|GP_TELE_FIJA/.test(lee('public/carrera-ui.js')) && !/TELE_TOPE|GP_TELE_FIJA/.test(lee('carrera.js')));
  assert.doesNotMatch(G3, /\?\?|\?\.|\|\|=|&&=/);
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

test('/gps tele nítida en el navegador (1920 x 1080): el lienzo de la tele del tablero, de 1280 px o más en la carrera', { timeout: 300000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  const browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  const { startServer, ADMIN } = require('../helpers');
  const srv = await startServer({ env: { GPS_PUBLICO: '5', GPS_PAUSA_MS: '400' }, port: process.env.GPS_PUERTO ? Number(process.env.GPS_PUERTO) : undefined });
  try {
    const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((k) => { localStorage.setItem('adminToken', k); window.GP_TELE_FIJA = true; }, tok); // (SwiftShader es lento: sin lo adaptativo)
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${srv.url}/gps#/gps-tablero`, { timeout: 120000 }); await p.waitForTimeout(2500);
    const d = await (await fetch(`${srv.url}/gps/api/gps/demo`, { method: 'POST', headers: { 'x-admin': tok } })).json(); assert.equal(d.etapa, 'carrera');
    const st = await (await fetch(`${srv.url}/gps/api/carrera/host`, { headers: { 'x-admin': tok } })).json();
    await p.waitForFunction(() => !!document.querySelector('.cr-tv canvas.cr-3d'), null, { timeout: 60000 });
    while (Date.now() < st.run.start + 4000) await p.waitForTimeout(250); // ya corriendo
    const mide = () => p.evaluate(() => {
      const c = document.querySelector('.cr-tv canvas.cr-3d'); const r = c.getBoundingClientRect(); const e = c.parentNode.parentNode._crEst;
      return { w: c.width, h: c.height, css: [Math.round(r.width), Math.round(r.height)], fase: (window.__gpsSt && window.__gpsSt.phase) || '', tele: e && e.eng ? e.eng.tele() : null };
    });
    const ms = []; for (let k = 0; k < 4; k++) { ms.push(await mide()); await p.waitForTimeout(1500); }
    t.diagnostic(JSON.stringify(ms));
    for (const m of ms) {
      assert.ok(m.tele && m.tele.fija, 'la tele del tablero, con lo adaptativo apagado');
      assert.ok(m.w >= 1280, `el lienzo de la tele: ${m.w} x ${m.h} (recuadro ${m.css.join(' x ')})`);
      assert.ok(m.w <= 1920 && m.h <= 1080, 'con tope de 1920 x 1080');
      assert.ok(m.tele.antialias, 'con antialias');
    }
    const host = await (await fetch(`${srv.url}/gps/api/carrera/host`, { headers: { 'x-admin': tok } })).json();
    assert.equal(host.phase, 'race', 'medido mientras corre la carrera de prueba');
    assert.deepEqual(errs, []);
    await ctx.close();
  } finally { await browser.close(); await srv.stop(); }
});
