/* global window, document, localStorage, HTMLCanvasElement, location, getComputedStyle, performance */
// /gps «🔁 VOLVER A JUGAR» (Cote, 22 dic: «Que uno pueda volver a jugar el juego»): en el podio, otra carrera al tiro,
// directo a la parrilla y la carrera (/gps/api/gps/revancha), con los mismos pilotos en sus autos y la parrilla de la
// clasificación anterior. 5 revanchas seguidas: cada una llega a la parrilla y a la carrera con los 5 autos, sin sumar
// pilotos, personas virtuales, salas ni relojes. Con GPS_NAVEGADOR=1, además, el celular en el navegador: el botón en la
// pantalla del podio (también a pantalla completa) y la cantidad de lienzos y de WebGL no crece.
process.env.GPS_PAUSA_MS = process.env.GPS_PAUSA_MS || '400';
process.env.GPS_PUBLICO = process.env.GPS_PUBLICO || '6';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { startServer, ADMIN } = require('../helpers');

const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const timers = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;
// Relojes «asentados»: el mínimo de varias muestras en 2 s. Justo al terminar una carrera hay relojes pasajeros
// (animaciones y avisos del podio) que se apagan solos; una fuga de verdad sube también el mínimo.
const timersAsentados = async (ms = 2000) => { let m = timers(); for (let i = 0; i < ms / 100 && m > 0; i++) { await new Promise((r) => setTimeout(r, 100)); m = Math.min(m, timers()); } return m; };

let server = null;
after(() => { if (server) server.close(); });

test('/gps: «VOLVER A JUGAR» 5 veces seguidas por la API: parrilla y carrera con los 5 autos, sin acumular nada', { timeout: 180000 }, async () => {
  const app = express(); app.use(express.json());
  server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const port = server.address().port;
  const fail = (res, code, msg) => res.status(code).json({ error: msg });
  const gps = require('../../gp-prueba.js')({ app, isAdmin: () => true, fail, port });
  const url = `http://127.0.0.1:${port}`;
  const call = async (m, p, body) => { const r = await fetch(url + p, { method: m, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : m === 'POST' ? '{}' : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const ok = async (m, p, body) => { const r = await call(m, p, body); assert.ok(r.status < 300, `${m} ${p}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  const host = (action, x) => call('POST', '/gps/api/carrera/host', { action, ...(x || {}) });
  const estado = () => ok('GET', '/gps/api/gps');
  const hasta = async (fn, ms, que) => { const t = Date.now(); while (Date.now() - t < ms) { const e = await estado(); if (fn(e)) return e; await wait(100); } throw new Error(`no llegó a: ${que}`); };

  // la 1.ª carrera, por todas sus etapas (apuradas con «Siguiente»)
  let e = await ok('POST', '/gps/api/gps/start');
  assert.equal(e.etapa, 'config');
  for (const et of ['config', 'practica', 'trasPractica', 'clas']) { e = await estado(); assert.equal(e.etapa, et); await ok('POST', '/gps/api/gps/siguiente'); }
  e = await estado(); assert.equal(e.etapa, 'parrilla');
  const st0 = await ok('GET', '/gps/api/carrera/host');
  const autos = Object.fromEntries(st0.horses.map((h) => [h.horse, h.name])); assert.equal(Object.keys(autos).length, 5);
  const clas0 = st0.gp.clas.order.join(',');
  const s0 = db0(gps); const yo = e.token;

  // una carrera: espera la parrilla, la largada (sola, como el panel automático) y la termina
  const corre = async (n) => {
    e = await hasta((x) => x.etapa === 'carrera', 15000, `la carrera ${n}`);
    const st = await ok('GET', '/gps/api/carrera/host');
    assert.equal(st.phase, 'race'); assert.equal(st.horses.length, 5, `carrera ${n}: los 5 autos`); assert.equal(st.run && typeof st.run.start, 'number');
    while (Date.now() < st.run.start + 300) await wait(100);
    const r = await host('stop'); assert.equal(r.status, 200, JSON.stringify(r.body));
    e = await hasta((x) => x.etapa === 'final', 5000, `el podio ${n}`);
  };
  await host('go', { forzar: true }); await corre(0);
  const t0 = await timersAsentados(); const vistos = [];
  for (let n = 1; n <= 5; n++) {
    e = await ok('POST', '/gps/api/gps/revancha');
    assert.equal(e.etapa, 'parrilla', `revancha ${n}: directo a la parrilla (sin configuración, reconocimiento ni clasificación)`);
    assert.equal(e.token, yo, 'el mismo piloto'); assert.equal(e.sid, s0.sid, 'la misma sala');
    const st = await ok('GET', '/gps/api/carrera/host');
    assert.equal(st.phase, 'bets'); assert.equal(st.last, null, 'sin el resultado anterior'); assert.equal(st.horses.length, 5, 'los 5 autos');
    assert.deepEqual(Object.fromEntries(st.horses.map((h) => [h.horse, h.name])), autos, 'cada piloto en su mismo auto');
    assert.equal(st.gp.clas.order.join(','), clas0, 'la parrilla de la clasificación anterior');
    const cel = await ok('GET', `/gps/api/carrera?token=${yo}`);
    assert.ok(cel.me && cel.me.rider && !cel.me.rider.out, 'el celular sigue siendo piloto');
    // nada se acumula: una sala, los mismos jugadores y virtuales, 5 pilotos
    const s = db0(gps);
    assert.deepEqual(s, { ...s0, riders: 5 }, `revancha ${n}: ${JSON.stringify(s)}`);
    await corre(n);
    vistos.push(await timersAsentados());
  }
  // una fuga se acumula de carrera en carrera: al final, ya asentados (hasta 8 s), no hay más relojes que al principio
  const tf = await timersAsentados(8000);
  assert.ok(tf <= t0 + 2, `los relojes no crecen: ${t0} → ${vistos.join(', ')} → al final ${tf}`);
  // «Desde el principio» sigue siendo «Otra carrera»: la configuración
  e = await ok('POST', '/gps/api/gps/otra'); assert.equal(e.etapa, 'config');
  // y sin clasificación (en la configuración) la revancha arma una parrilla por sorteo con los 5
  e = await ok('POST', '/gps/api/gps/revancha'); assert.equal(e.etapa, 'parrilla');
  const st = await ok('GET', '/gps/api/carrera/host'); assert.equal(st.horses.length, 5); assert.equal(st.gp.clas.order.length, 5);
  assert.equal(new Set(st.gp.clas.order).size, 5, 'la parrilla por sorteo, con los 5');
});
function db0(gps) {
  const d = gps.db; const sid = Object.keys(d.sessions)[0];
  return { salas: Object.keys(d.sessions).length, sid, jugadores: Object.keys(d.sessions[sid].players).length, bots: d.sim.bots.length, riders: ((d.carrera || {}).riders || []).length };
}

test('/gps: el celular tiene «🔁 VOLVER A JUGAR» en la pantalla del podio y «Desde el principio» debajo', () => {
  const ui = lee('public/gpsim/gps-ui.js'); const css = lee('public/gpsim/gps.css');
  assert.match(ui, /<button type="button" class="gps-otra-si" data-gpsrev>🔁 VOLVER A JUGAR<\/button><button type="button" class="gps-desde" data-gpsotra>Desde el principio<\/button>/);
  assert.match(ui, /finEl\.hidden = e\.etapa !== 'final' \|\| armando;/, 'solo en el podio');
  assert.match(ui, /api\('POST', '\/gps\/api\/gps\/revancha'\)/);
  assert.match(ui, /window\.GPSonido\.reset\(\)/, 'el sonido vuelve a cero');
  assert.match(ui, /const salir = \(\) => \{ if \(!tapa\(\)\) return;/, 'a pantalla completa con la página, no sale: el botón se ve');
  assert.match(css, /\.gps-fin \{ position: fixed;[^}]*z-index: 2147483000;/);
  assert.match(css, /\.gps-fin button\.gps-otra-si \{[^}]*background: #16a34a;/, 'el verde del botón «paso»');
  // acostado: la página deja abajo el alto del botón (--gps-fin-h, de gps-ui.js) y el botón va en una fila con «Desde el principio»
  assert.match(ui, /de\.classList\.toggle\('gps-fin-on', !finEl\.hidden\); if \(!finEl\.hidden\) de\.style\.setProperty\('--gps-fin-h'/);
  assert.match(css, /@media \(orientation: landscape\) and \(max-height: 500px\) \{\n  html\.gps-on\.gps-fin-on #app \{ padding-bottom: calc\(var\(--gps-fin-h, 72px\) \+ 8px\); \}/);
  assert.doesNotMatch(css + ui, /\?\?|\?\.|\|\|=|&&=|inset:/);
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

test('/gps en el navegador: «VOLVER A JUGAR» se ve y se toca (también a pantalla completa) y los lienzos y WebGL no crecen', { timeout: 420000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  const browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  const srv = await startServer({ env: { GPS_PUBLICO: '5', GPS_PAUSA_MS: '400', ...(process.env.GPS_PUERTO ? {} : {}) }, port: process.env.GPS_PUERTO ? Number(process.env.GPS_PUERTO) : undefined });
  const fotos = process.env.GPS_CAPTURAS || '';
  try {
    const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
    const api = async (m, p, body) => (await fetch(srv.url + p, { method: m, headers: { 'x-admin': tok, 'content-type': 'application/json' }, body: m === 'POST' ? JSON.stringify(body || {}) : undefined })).json();
    const ctx = await browser.newContext({ ...pw.devices['Pixel 5'], viewport: { width: 851, height: 393 } });
    await ctx.addInitScript((k) => {
      try { localStorage.setItem('adminToken', k); } catch (e) { /* sigue */ }
      window.__gl = 0; const g0 = HTMLCanvasElement.prototype.getContext; // cuenta los WebGL creados
      HTMLCanvasElement.prototype.getContext = function (tipo, o) { const had = this.__glc; const c = g0.call(this, tipo, o); if (c && /webgl/.test(tipo) && !had) { this.__glc = 1; window.__gl += 1; } return c; };
    }, tok);
    const p = await ctx.newPage();
    await api('POST', '/gps/api/gps/otra');
    await p.goto(`${srv.url}/gps`, { timeout: 120000 });
    const etapa = async () => (await api('GET', '/gps/api/gps')).etapa;
    const hasta = async (fn, ms, que) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return; await p.waitForTimeout(300); } throw new Error(`no llegó a: ${que}`); };
    const alPodio = async () => {
      await hasta(async () => (await etapa()) === 'carrera', 30000, 'la carrera');
      const st = await api('GET', '/gps/api/carrera/host'); assert.equal(st.horses.length, 5);
      while (Date.now() < st.run.start + 2500) await p.waitForTimeout(250);
      await api('POST', '/gps/api/carrera/host', { action: 'stop' });
      await hasta(async () => (await etapa()) === 'final', 10000, 'el podio');
      try { await hasta(() => p.evaluate(() => { const f = document.getElementById('gpsfin'); return !!f && !f.hidden; }), 30000, 'el botón'); } catch (err) { if (fotos) await p.screenshot({ path: path.join(fotos, 'error.png') }).catch(() => {}); t.diagnostic(await p.evaluate(() => `${location.href} ${document.body.innerHTML.slice(0, 600)}`)); throw err; }
    };
    // la 1.ª: todas las etapas apuradas
    for (let i = 0; i < 4; i++) { await api('POST', '/gps/api/gps/siguiente'); await p.waitForTimeout(400); }
    await hasta(async () => (await etapa()) === 'parrilla', 10000, 'la parrilla');
    await api('POST', '/gps/api/carrera/host', { action: 'go', forzar: true });
    await alPodio(); await p.waitForTimeout(1500);
    const sello = (txt) => p.evaluate((x) => { let d = document.getElementById('sello'); if (!d) { d = document.createElement('div'); d.id = 'sello'; d.style.cssText = 'position:fixed;top:2px;right:4px;z-index:2147483647;font:11px monospace;color:#fff;background:rgba(0,0,0,.7);padding:2px 5px;pointer-events:none'; document.body.appendChild(d); } d.textContent = x; }, txt);
    const foto = async (n) => { if (!fotos) return; fs.mkdirSync(fotos, { recursive: true }); await sello(`/gps ronda 7 · VOLVER A JUGAR · ${n} · ${new Date().toISOString()}`); await p.screenshot({ path: path.join(fotos, `${n}.png`) }); await p.evaluate(() => { const d = document.getElementById('sello'); if (d) d.remove(); }); };
    // se ve y está encima de todo (el toque le llega a él)
    const tocable = () => p.evaluate(() => { const b = document.querySelector('[data-gpsrev]'); if (!b) return 'sin botón'; const r = b.getBoundingClientRect(); if (r.width < 200 || r.height < 50) return `chico ${r.width}x${r.height}`; const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el === b || b.contains(el) ? 'ok' : `tapado por ${el && (el.id || el.className)}`; });
    assert.equal(await tocable(), 'ok');
    const verde = await p.evaluate(() => getComputedStyle(document.querySelector('[data-gpsrev]')).backgroundColor); assert.equal(verde, 'rgb(22, 163, 74)', 'el verde del botón «paso»');
    assert.ok(await p.evaluate(() => { const d = document.querySelector('[data-gpsotra].gps-desde'); return !!d && d.getBoundingClientRect().height > 0; }), '«Desde el principio» debajo');
    await foto('1-podio-volver-a-jugar');
    // con el celular acostado (Code 0, 22 dic): el botón no tapa ninguna línea de texto de la tarjeta del podio (ni «Tu mejor
    // vuelta»), sigue grande, verde y tocable, y la tarjeta se ve entera; con el texto real y con el más largo
    const cruces = () => p.evaluate(() => {
      const fin = document.getElementById('gpsfin').getBoundingClientRect(); const b = document.querySelector('[data-gpsrev]').getBoundingClientRect();
      const lineas = []; const tw = document.createTreeWalker(document.getElementById('pcarrera'), 4 /* NodeFilter.SHOW_TEXT */); let n;
      while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0 && q.height > 0) lineas.push({ t: n.textContent.trim().slice(0, 40), top: q.top + window.scrollY, bottom: q.bottom + window.scrollY, left: q.left, right: q.right }); }
      // la página bajada hasta el final (si hace falta): ninguna línea queda bajo el botón ni bajo su franja
      window.scrollTo(0, document.scrollingElement.scrollHeight); const sy = window.scrollY;
      const malas = lineas.map((q) => ({ ...q, top: q.top - sy, bottom: q.bottom - sy })).filter((q) => q.bottom > fin.top && q.top < fin.bottom && q.right > fin.left && q.left < fin.right);
      const card = document.getElementById('pcarrera').getBoundingClientRect(); window.scrollTo(0, 0);
      return { malas: malas.map((q) => q.t), lineas: lineas.length, mejor: lineas.some((q) => /Tu mejor vuelta/.test(q.t)), btn: { w: b.width, h: b.height }, cardFin: card.bottom, finTop: fin.top };
    });
    const largo = (gana) => `<div class="pep-res gps-mires">Llegaste 2.º · a +3 vueltas de ${gana}<small>Tu mejor vuelta: 1:02.345</small></div>`;
    for (const [w, h] of [[844, 390], [932, 430], [667, 375]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(1000);
      const a = await cruces(); t.diagnostic(`${w}x${h} real: ${JSON.stringify(a)}`);
      assert.deepEqual(a.malas, [], `${w}x${h}: el botón no tapa texto de la tarjeta`); assert.ok(a.lineas >= 3);
      assert.ok(a.cardFin <= a.finTop + 0.5, `${w}x${h}: la tarjeta termina sobre el botón (${a.cardFin} > ${a.finTop})`);
      assert.ok(a.btn.w >= 300 && a.btn.h >= 52, `${w}x${h}: el botón sigue grande (${a.btn.w}x${a.btn.h})`);
      assert.equal(await tocable(), 'ok', `${w}x${h}: el botón se toca`);
      if (w === 844) await foto('1b-podio-acostado-844x390');
      // el caso más largo: «Llegaste 2.º · a +3 vueltas de …» y «Tu mejor vuelta» (la tarjeta no se vuelve a dibujar en el podio)
      await p.evaluate((f) => { const w = document.querySelector('#pcarrera .pvote-win'); const gana = ((w && w.firstChild && w.firstChild.textContent) || '').replace(/^\W+/, '').trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()); const x = f.replace('%G%', gana || 'Matías Rojas'); const m = document.querySelector('#pcarrera .gps-mires'); if (m) m.outerHTML = x; else w.insertAdjacentHTML('afterend', x); }, largo('%G%'));
      await p.waitForTimeout(300); const b2 = await cruces(); t.diagnostic(`${w}x${h} largo: ${JSON.stringify(b2)}`);
      assert.ok(b2.mejor, '«Tu mejor vuelta» está'); assert.deepEqual(b2.malas, [], `${w}x${h}: tampoco con «Tu mejor vuelta»`);
      assert.ok(b2.cardFin <= b2.finTop + 0.5, `${w}x${h}: la tarjeta entera sobre el botón (${b2.cardFin} > ${b2.finTop})`);
    }
    await p.setViewportSize({ width: 851, height: 393 }); await p.waitForTimeout(800);
    const cuenta = () => p.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, gl: window.__gl, heap: (performance.memory && performance.memory.usedJSHeapSize) || 0 }));
    const c0 = await cuenta(); const vistas = [];
    for (let n = 1; n <= 4; n++) {
      if (n === 2) { // a pantalla completa (la página entera): el botón se ve y se toca, y no sale solo de la pantalla completa
        await p.evaluate(() => document.documentElement.requestFullscreen().catch(() => {}));
        await p.waitForTimeout(500);
        if (await p.evaluate(() => !!document.fullscreenElement)) {
          assert.equal(await tocable(), 'ok', 'a pantalla completa, el botón se toca');
          await p.waitForTimeout(9000);
          assert.ok(await p.evaluate(() => !!document.fullscreenElement), 'sigue a pantalla completa con el botón encima');
          await foto('2-podio-pantalla-completa');
        } else t.diagnostic('el navegador sin pantalla completa: no se revisó');
      }
      await p.locator('[data-gpsrev]').click();
      await hasta(async () => ['parrilla', 'carrera'].includes(await etapa()), 8000, 'la parrilla');
      assert.equal(await p.evaluate(() => document.getElementById('gpsfin').hidden), true, 'el botón se va al volver a jugar');
      if (n === 1) { await p.waitForTimeout(600); await foto('3-parrilla-tras-volver'); }
      await alPodio(); await p.waitForTimeout(1500);
      vistas.push(await cuenta());
    }
    t.diagnostic(`lienzos y WebGL: ${JSON.stringify(c0)} → ${JSON.stringify(vistas)}`);
    for (const v of vistas) { assert.ok(v.canvas <= c0.canvas, `los lienzos no crecen: ${c0.canvas} → ${v.canvas}`); assert.ok(v.gl <= Math.max(c0.gl, 1), `WebGL no crece: ${c0.gl} → ${v.gl}`); }
    await p.setViewportSize({ width: 393, height: 851 }); await p.waitForTimeout(800); assert.equal(await tocable(), 'ok', 'de pie, también'); await foto('4-podio-de-pie');
    // «Desde el principio»: la configuración
    await p.locator('[data-gpsotra].gps-desde').click();
    await hasta(async () => (await etapa()) === 'config', 8000, 'la configuración');
    await ctx.close();
  } finally { await browser.close(); await srv.stop(); }
});
