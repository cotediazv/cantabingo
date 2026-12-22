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

// Consejo, ronda 4 (diseñador, 22 dic): con «Dana Sánchez junto a Kararock Band» la etiqueta del tipo no baja de ~16 px en la
// vertical (60 % del original) y es del mismo tamaño en todas las filas; cada nombre grande en una línea; en el GC en vivo la
// línea dorada entre el tipo y el «por» mide al menos 4vh. Y la semana nunca dice «Música» como nombre del día (abogado)
const mide = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const ks = [...document.querySelectorAll('.lvg-fila small, .gv-fila small')].filter((k) => k.textContent.trim());
  return {
    etiq: ks.map((k) => Math.round(r(k).height * 10) / 10), // alto de una línea (line-height 1) = letra que se ve
    nombres: [...document.querySelectorAll('.lvg-txt b')].map((b) => ({ txt: b.textContent, alto: r(b).height / parseFloat(globalThis.getComputedStyle(b).fontSize), sale: b.scrollWidth - b.clientWidth })),
    sep: [...document.querySelectorAll('.gv-sep, .lvg-sep')].map((s) => r(s).width),
    vh: globalThis.innerHeight / 100,
  };
});
for (const [nombre, fecha, url, vp, min] of [
  ['GC en vivo', '2027-01-09T20:40:00-03:00', '/#/light-gc/kennedy', { width: 1920, height: 1080 }, 1.6 * 10.8],
  ['light-v vertical', '2027-01-09T20:40:00-03:00', '/#/light-v/kennedy', { width: 1080, height: 1920 }, 16],
  ['pv.html vertical', '2027-01-15T19:40:00-03:00', '/pv.html?p=frida', { width: 1080, height: 1920 }, 16],
]) {
  test(`etiqueta ≥ mínimo y pareja, nombre en una línea, línea dorada: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: fecha } });
    try {
      const local = url.includes('frida') ? 'frida' : 'kennedy';
      await srv.ok('GET', `/api/light/cartelera?local=${local}`);
      const gc = url.includes('light-gc');
      if (gc) { await new Promise((r) => setTimeout(r, 4000)); await srv.admin.post('/api/light/stage', { local, show: 'show' }); }
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      if (gc) await page.waitForSelector('.gv-fila', { timeout: 20000 });
      else await page.waitForFunction(() => /esta semana/i.test(document.body.innerText), null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      const m = await mide(page);
      expect(m.etiq.length).toBeGreaterThan(0);
      for (const e of m.etiq) expect(e).toBeGreaterThanOrEqual(min - 0.3);
      expect(Math.max(...m.etiq) - Math.min(...m.etiq)).toBeLessThanOrEqual(0.5); // un solo tamaño en toda la lista
      expect(m.sep.length).toBeGreaterThan(0);
      if (gc) for (const s of m.sep) expect(s).toBeGreaterThanOrEqual(4 * m.vh - 0.5);
      else {
        for (const s of m.sep) expect(s).toBeGreaterThanOrEqual(30); // la línea se ve siempre
        expect(m.nombres.length).toBeGreaterThan(0);
        for (const n of m.nombres) { expect(n.alto, n.txt).toBeLessThan(1.4); expect(n.sale, n.txt).toBeLessThanOrEqual(1); }
        expect(m.nombres.map((n) => n.txt.toLowerCase())).not.toContain('música'); // sin show: la actividad principal
      }
    } finally { await srv.stop(); }
  });
}
