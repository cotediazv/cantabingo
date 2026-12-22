// «por <intérprete>» siempre en una sola línea (consejo, 21 dic: nombres completos, nunca «…» ni dos líneas), con el caso
// largo «DANA SÁNCHEZ JUNTO A KARAROCK BAND»: GC en vivo, GC chicos de la vertical (#/light-v y pv.html) y la cabecera de
// light-v. Mide con el navegador (sin capturas de referencia): la línea tiene el alto de una sola línea y no se sale de su ancho.
const { test, expect } = require('@playwright/test');
const http = require('http');
const { startServer } = require('../helpers');

if (process.env.PW_CHROME) test.use({ channel: undefined, launchOptions: { executablePath: process.env.PW_CHROME } }); // otro Chrome (fuera del Mac)

const LARGO = 'DANA SÁNCHEZ JUNTO A KARAROCK BAND';
const GLOSA = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [
  { dia: 'SABADO 9', show: `TRIBUTO A JULIETA VENEGAS "${LARGO}"` }, { dia: 'VIERNES 15', show: `DOBLE DE CELIA CRUZ "${LARGO}"` }] };
let mock;
test.beforeAll(async () => { mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(GLOSA)); }); await new Promise((r) => mock.listen(0, r)); });
test.afterAll(() => mock.close());

// cada línea: alto de una línea (menos de 1,6 veces su letra) y nada se sale a lo ancho
const unaLinea = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
  const fs = Math.max(...[...e.querySelectorAll('*')].concat([e]).map((x) => parseFloat(globalThis.getComputedStyle(x).fontSize) || 0));
  return { txt: e.textContent.trim(), alto: e.getBoundingClientRect().height / fs, sale: e.scrollWidth - e.clientWidth };
}), sel);
const revisa = (filas) => {
  expect(filas.length).toBeGreaterThan(0);
  for (const f of filas) { expect(f.alto, f.txt).toBeLessThan(1.6); expect(f.sale, f.txt).toBeLessThanOrEqual(1); }
  expect(filas.some((f) => f.txt.toUpperCase().includes(LARGO.toUpperCase()))).toBe(true);
};

for (const [nombre, fecha, url, sel, vp] of [
  ['GC en vivo', '2027-01-09T20:40:00-03:00', '/#/light-gc/kennedy', '.gv-fila', { width: 1920, height: 1080 }],
  ['light-v vertical (semana y cabecera)', '2027-01-09T20:40:00-03:00', '/#/light-v/kennedy', '.lvg-fila, .lv-show', { width: 1080, height: 1920 }],
  ['pv.html (semana y cabecera)', '2027-01-15T19:40:00-03:00', '/pv.html?p=frida', '.lvg-fila, #lvshow', { width: 1920, height: 1080 }],
]) {
  test(`una sola línea con «${LARGO}»: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: fecha } });
    try {
      const local = url.includes('frida') ? 'frida' : 'kennedy';
      await srv.ok('GET', `/api/light/cartelera?local=${local}`);
      if (sel === '.gv-fila') { await new Promise((r) => setTimeout(r, 4000)); await srv.admin.post('/api/light/stage', { local, show: 'show' }); }
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      if (sel === '.gv-fila') await page.waitForSelector('.gv-fila', { timeout: 20000 });
      else await page.waitForFunction(() => /esta semana/i.test(document.body.innerText), null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      revisa(await unaLinea(page, sel));
    } finally { await srv.stop(); }
  });
}
