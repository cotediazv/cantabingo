/* global window, localStorage, DeviceMotionEvent */
// /gps ronda 6, vista a bordo v5 (consejo, 22 dic: fiesta midió que con 3 Mbps y 300 ms el celular quedaba en 2D para siempre).
// Un celular emulado con la red limitada a 3 Mbps y 300 ms de latencia (como cons-sc/cel.js de fiesta):
//  1) baja solo su GLB propio y los rivales (menos de 4,5 MB de GLB) y aparece la v5 (GP_POV y la vista 3D);
//  2) con los GLB detenidos más de 45 s, pasa a la 2D ANTES de que llegue el primer GLB (gp-pov.js avisó false, sin vista 3D
//     ni GP_POV); cuando llegan, pasa a la v5 igual (ronda 7: los rivales, recién con el propio);
//  3) con los GLB caídos, nunca hay GP_POV ni vista 3D (la 2D de siempre, sin la cabina hecha a mano).
// Sin GPU es lenta: corre solo con GPS_NAVEGADOR=1, como la del volante.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, ADMIN } = require('../helpers');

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

const celular = async (tok, modo) => {
  const c = await browser.newContext({ ...pw.devices['Pixel 5'], viewport: { width: 851, height: 393 } });
  await c.addInitScript((k) => { try { localStorage.setItem('adminToken', k); } catch (e) { /* sigue */ } }, tok);
  // (ronda 7) el sensor de gravedad simulado, para pasar «Activa el volante» y llegar a la vista de manejo (la 2D o la v5)
  await c.addInitScript(() => { setInterval(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 3.3, y: 0, z: 9.2 }, interval: 16 })), 16); });
  const p = await c.newPage(); const glb = {}; const llega = { t: 0, orden: [] }; // llega.t: la hora del primer GLB recibido
  p.on('response', async (r) => { if (/\.glb/.test(r.url())) { if (!llega.t) llega.t = Date.now(); llega.orden.push(r.url().split('/').pop()); try { glb[r.url()] = (await r.body()).length; } catch (e) { /* sigue */ } } });
  const s = await c.newCDPSession(p); await s.send('Network.enable');
  await s.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: (3000 * 1024) / 8, uploadThroughput: (500 * 1024) / 8 });
  if (modo === 'caidos') await p.route(/\/img\/gp\/pov\/.*\.glb/, (r) => r.abort());
  if (modo === 'tarde') await p.route(/\/img\/gp\/pov\/.*\.glb/, (r) => setTimeout(() => r.continue().catch(() => {}), 50000));
  const t0 = Date.now(); await p.goto(`${srv.url}/gps`, { timeout: 120000 });
  await p.waitForTimeout(2500);
  for (let i = 0; i < 8; i++) { const b = p.locator('[data-gpon]').first(); if (!(await b.count()) || !(await b.isVisible().catch(() => false))) break; await b.tap({ timeout: 3000 }).catch(() => b.click({ timeout: 3000 }).catch(() => {})); await p.waitForTimeout(1500); }
  return { c, p, glb, t0, llega };
};
const espera = async (p, fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn)) return (Date.now() - t) / 1000; await p.waitForTimeout(1000); } return null; };

test('/gps v5 con la red a 3 Mbps: aparece la v5; si los GLB llegan tarde, también; caídos, la 2D', { timeout: 420000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  srv = await startServer({ env: { GPS_PUBLICO: '5', GPS_PAUSA_MS: '600000' } });
  const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
  await fetch(`${srv.url}/gps/api/gps/otra`, { method: 'POST', headers: { 'x-admin': tok, 'content-type': 'application/json' }, body: '{}' });
  const v5 = () => !!(window.GP_POV && window.GP_POV.glb && window.GP3D);
  // 1) 3 Mbps
  const a = await celular(tok, '');
  const s1 = await espera(a.p, v5, 120000);
  assert.ok(s1 != null, 'con 3 Mbps aparece la v5');
  const mb = Object.values(a.glb).reduce((x, y) => x + y, 0) / 1e6;
  assert.ok(Object.keys(a.glb).every((u) => /\/img\/gp\/pov\//.test(u)), `solo los GLB livianos: ${Object.keys(a.glb)}`);
  assert.equal(Object.keys(a.glb).length, 5, 'su propio y los 4 rivales'); assert.ok(mb < 4.5, `${mb.toFixed(2)} MB de GLB`);
  assert.match(a.llega.orden[0], /-propio\.glb$/, `primero llega el propio (ronda 7): ${a.llega.orden}`);
  await a.c.close();
  // 2) los GLB detenidos 50 s: primero la 2D, después la v5
  const b = await celular(tok, 'tarde');
  // la 2D: gp-pov.js avisó false (carrera-ui.js pasa a gpScene) y no hay vista 3D ni GP_POV
  const en2d = () => !!(window.GPPov && window.GPPov.estado && window.GPPov.estado() === false && !window.GP3D && !window.GP_POV);
  let t2d = 0;
  while (!b.llega.t && Date.now() - b.t0 < 90000) { if (await b.p.evaluate(en2d)) { t2d = Date.now(); break; } await b.p.waitForTimeout(1000); }
  assert.ok(t2d, 'pasó a la vista 2D (aviso false, sin la v5 ni la vista 3D)');
  assert.ok(!b.llega.t || b.llega.t > t2d, `la 2D, ANTES de que llegara el primer GLB (2D a los ${((t2d - b.t0) / 1000).toFixed(1)} s)`);
  assert.ok((await espera(b.p, v5, 150000)) != null, 'cuando llegan, la v5 (no se queda en 2D para siempre)');
  assert.ok(b.llega.t > t2d, 'los GLB llegaron después de la 2D');
  await b.c.close();
  // 3) caídos: nunca la v5 ni la vista 3D
  const c = await celular(tok, 'caidos');
  await c.p.waitForTimeout(15000);
  assert.deepEqual(await c.p.evaluate(() => [!!window.GP_POV, !!window.GP3D]), [false, false], 'GLB caídos: la 2D');
  await c.c.close();
});
