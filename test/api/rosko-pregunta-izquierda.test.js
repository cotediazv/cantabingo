// GC de El Rosko (Cote, 1 ene, puntos 2 y 3 del diseño aprobado para La Corona de Frida): la pregunta a la izquierda, bajo el
// marcador, con el lado derecho libre para el animador, y el QR más chico abajo a la izquierda. Mira el GC en un navegador de
// verdad; si no hay navegador (p. ej. en GitHub), la prueba se salta.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
let srv = null; let browser = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });

test('El Rosko en el GC: la pregunta a la izquierda bajo el marcador, el lado derecho libre y el QR chico abajo a la izquierda', async (t) => {
  if (!chromium) { t.skip('sin navegador'); return; }
  try { browser = await chromium.launch(); } catch (e) {
    try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return; }
  }
  srv = await startServer();
  const p = await srv.admin.post('/api/projects', { name: 'Prueba', theme: 'kennedy', count: 50 });
  await srv.admin.post(`/api/projects/${p.id}/session`, { theme: 'kennedy', patterns: ['linea'] });
  const { id } = await srv.admin.post('/api/wheels', { players: ['CAMILA ROJAS ESPINOZA', 'DIEGO MUÑOZ', 'MARTÍN SOTO'] });
  await srv.admin.post(`/api/wheels/${id}/act`, { action: 'start' });
  const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await pg.goto(`${srv.url}/?mudo=1#/escena`); await pg.waitForSelector('#pw .obs-question'); await sleep(1500);
  const box = (sel) => pg.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
  const q = await box('#pw .obs-question'); const corner = await box('#pw .obs-corner'); const code = await box('#join-qr .qr'); const wheel = await box('#pw .obs-wheel');
  assert.ok(q.r < 1920 * 0.3, `la pregunta a la izquierda (termina en ${q.r})`);
  assert.ok(q.t >= corner.b, 'bajo el marcador');
  assert.ok(code.l < 200 && code.b > 900, 'el QR abajo a la izquierda');
  assert.ok(code.b - code.t <= 130, `el QR más chico (${code.b - code.t} px)`);
  assert.ok(q.b <= code.t, 'la pregunta no tapa el QR');
  assert.ok(q.r <= wheel.l + 60, 'ni el rosko');
  // el lado derecho (pasado el rosko) queda libre: nada del juego ahí
  const right = await pg.evaluate(() => [...document.querySelectorAll('#pw *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.left > 1920 * 0.76 && r.top > 200; }).length);
  assert.equal(right, 0);
  await srv.admin.del(`/api/wheels/${id}`);
});
