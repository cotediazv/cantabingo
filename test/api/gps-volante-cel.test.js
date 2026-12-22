/* global window, DeviceMotionEvent, localStorage */
// /gps ronda 6 (consejo, simracing 1): el volante dobla el auto, probado desde el celular del piloto (no por la API).
// En 032c945 la línea `S.lat += vlat * dt` había quedado dentro de un comentario y el auto no se movía de lado.
// Un iPhone emulado: el sensor de gravedad simulado gira el celular; se mira el estado del piloto (window.__gpsS).
//  1) en la recta, el volante a un lado y al otro mueve el auto hacia ese lado;
//  2) a fondo y sin doblar, en la curva el auto se va hacia afuera y toca el muro.
// Si no hay navegador (p. ej. en GitHub), la prueba se salta. Sin GPU (este entorno) el 3D va a ~1 cuadro por segundo y la
// prueba tarda ~3 min y a veces no alcanza: corre solo con GPS_NAVEGADOR=1 (ronda 7: hacerla rápida y estable).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ADMIN } = require('../helpers');

let pw = null;
try { pw = require('playwright'); } catch (e) { pw = null; }
let srv = null; let browser = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });

const abrir = async () => {
  try { return await pw.chromium.launch(); } catch (e) { /* la versión del proyecto no trae su navegador: el de la máquina */ }
  const cands = [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium'];
  try { for (const d of fs.readdirSync('/opt/pw-browsers')) if (/^chromium-\d+$/.test(d)) cands.push(path.join('/opt/pw-browsers', d, 'chrome-linux64', 'chrome'), path.join('/opt/pw-browsers', d, 'chrome-linux', 'chrome')); } catch (e) { /* sin carpeta */ }
  for (const c of cands) { if (!c || !fs.existsSync(c)) continue; try { return await pw.chromium.launch({ executablePath: c, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); } catch (e) { /* el siguiente */ } }
  return null;
};

test('/gps: el volante del celular dobla el auto y, a fondo sin doblar, la curva lo lleva al muro', { timeout: 240000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  srv = await startServer({ env: { CARRERA_MODO: 'gp', GPS_PUBLICO: '5', CARRERA_PRACT_MS: '90000' } });
  const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
  const api = (p, m) => fetch(srv.url + p, { method: m || 'GET', headers: { 'x-admin': tok, 'content-type': 'application/json' }, body: m === 'POST' ? '{}' : undefined }).then((r) => r.json());
  await api('/gps/api/gps/otra', 'POST');
  const cel = await browser.newContext({ ...pw.devices['iPhone 13'], viewport: { width: 844, height: 390 }, screen: { width: 844, height: 390 } });
  await cel.addInitScript((k) => { try { localStorage.setItem('adminToken', k); } catch (e) { /* sigue */ } }, tok);
  // el sensor: el celular acostado a 70° (acelerador a fondo) y el volante (giro, en radianes; + a la derecha)
  await cel.addInitScript(() => {
    window.__vol = { giro: 0, acost: 70 };
    const sens = () => {
      const a = (window.__vol.acost * Math.PI) / 180; const g = 9.8; const r = window.__vol.giro;
      const y = g * Math.sin(r); const c = g * Math.cos(r); // el giro del volante (roll) y, del resto, cuán acostado
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: Math.max(c * Math.cos(a), 2), y, z: c * Math.sin(a) }, interval: 16 }));
    };
    setInterval(sens, 16);
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((x) => { try { sens(); } catch (e) { /* sigue */ } cb(x); });
    // los toques del muro, con la curva en que pasaron
    setInterval(() => { const S = window.__gpsS; if (!S) return; const w = window.__muro || (window.__muro = { n: 0, kk: [] }); if ((S.hit || 0) > w.n) { w.n = S.hit; w.kk.push(S.kk || 0); } }, 16);
  });
  const p = await cel.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${srv.url}/gps`); await sleep(2500);
  const btn = p.locator('[data-gpon]').first();
  for (let i = 0; i < 3; i++) { if (await btn.count() && await btn.isVisible()) { await btn.tap({ timeout: 3000 }).catch(() => btn.click({ timeout: 3000 }).catch(() => {})); await sleep(900); } }
  const S = () => p.evaluate(() => { const s = window.__gpsS; return s ? { v: s.v, lat: s.lat, kk: s.kk || 0, hit: s.hit || 0 } : null; });
  // 1) en la recta, con velocidad: el volante a la derecha lo lleva a la derecha (hacia afuera) y a la izquierda, hacia adentro
  let lado = null;
  for (let k = 0; k < 400 && !lado; k++) {
    const s = await S();
    if (s && s.kk === 0 && s.v > 9 && s.lat < 0.3) { // la maniobra, medida en la misma página (0,5 s a cada lado)
      const m = await p.evaluate(() => new Promise((ok) => {
        const S0 = window.__gpsS; const l0 = S0.lat; window.__vol.giro = 0.25;
        setTimeout(() => { const l1 = S0.lat; const k1 = S0.kk || 0; window.__vol.giro = -0.25; setTimeout(() => { const l2 = S0.lat; const k2 = S0.kk || 0; window.__vol.giro = 0; ok({ l0, l1, l2, kk: k1 + k2, st: S0.steer }); }, 500); }, 500);
      }));
      if (m.kk === 0) lado = { der: m.l1 - m.l0, izq: m.l2 - m.l1 };
    }
    await sleep(150);
  }
  assert.ok(lado, 'el auto anduvo en la recta');
  assert.ok(lado.der > 0.02, `volante a la derecha: el auto se mueve a la derecha (${lado.der.toFixed(3)})`);
  assert.ok(lado.izq < -0.02, `volante a la izquierda: el auto se mueve a la izquierda (${lado.izq.toFixed(3)})`);
  // 2) a fondo y sin doblar: en la curva se va hacia afuera y toca el muro
  let muro = null;
  for (let k = 0; k < 300 && !muro; k++) { muro = await p.evaluate(() => (window.__muro && window.__muro.n ? window.__muro : null)); await sleep(150); }
  assert.ok(muro, 'sin doblar, a fondo, toca el muro');
  assert.ok(muro.kk[0] > 0.5, `y lo toca en la curva (curva ${muro.kk[0]})`);
  assert.deepEqual(errs, []);
});
