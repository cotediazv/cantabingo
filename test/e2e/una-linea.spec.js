// GC en vivo y GC chicos con el formato aprobado de diciembre (Cote, 22 dic, por Code 0: «El formato es igual que los GC
// aprobados de diciembre»): el tipo chico arriba, el artista grande y el intérprete en dorado abajo, cada uno completo (nunca
// «…»), la foto donde estaba y sin la línea diagonal dorada. Con el caso largo «DANNA SÁNCHEZ & KARAROCK BAND». Mide con el
// navegador (sin capturas de referencia). Y en la vertical de Kennedy del sábado 9, Julieta Venegas completa (sin la frente cortada)
const { test, expect } = require('@playwright/test');
const http = require('http');
const { startServer } = require('../helpers');

if (process.env.PW_CHROME) test.use({ channel: undefined, launchOptions: { executablePath: process.env.PW_CHROME } }); // otro Chrome (fuera del Mac)

const LARGO = 'DANNA SÁNCHEZ & KARAROCK BAND';
const GLOSA = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [
  { dia: 'SABADO 9', show: `TRIBUTO A JULIETA VENEGAS "${LARGO}"` }, { dia: 'VIERNES 15', show: 'NOCHE DE DIVAS + DOBLE DE CELIA CRUZ "NURYS FELIZOLA"' }] };
let mock;
// la lámina de «Próximos shows» en pantalla
const LISTA = () => [...document.querySelectorAll('.lv-slide h2, #lvslide h2')].some((h) => /pr[óo]ximos shows/i.test(h.textContent) && h.getBoundingClientRect().height > 0);
test.beforeAll(async () => { mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(GLOSA)); }); await new Promise((r) => mock.listen(0, r)); });
test.afterAll(() => mock.close());

// cada recuadro de texto: el orden de diciembre (tipo, nombre, intérprete), nada se sale a lo ancho, el nombre en una línea, la
// foto con la línea diagonal apagada y la persona desde el 7-8 % de arriba del recuadro
const mide = (page) => page.evaluate(() => [...document.querySelectorAll('.gv-txt, .lvg-txt')].filter((t) => t.offsetParent).map((t) => {
  const b = t.querySelector('b');
  const li = t.closest('.lvg, .gv-main');
  const foto = li && li.querySelector('.gv-foto, .lvg-foto');
  const img = foto && foto.querySelector('.gv-img, .lvg-img');
  return {
    txt: t.textContent.trim(),
    orden: [...t.children].map((c) => c.tagName.toLowerCase()).join('|'),
    sale: Math.max(...[...t.children].map((c) => c.scrollWidth - c.clientWidth), t.scrollWidth - t.clientWidth),
    altoNombre: b.getBoundingClientRect().height / parseFloat(globalThis.getComputedStyle(b).fontSize),
    diagonal: foto ? globalThis.getComputedStyle(foto, '::before').display : 'none',
    fotoArriba: img && img.complete ? (img.getBoundingClientRect().top - foto.getBoundingClientRect().top) / foto.getBoundingClientRect().height : null,
  };
}));

for (const [nombre, fecha, url, vp] of [
  ['GC en vivo Kennedy (Julieta Venegas)', '2027-01-09T20:40:00-03:00', '/#/light-gc/kennedy', { width: 1920, height: 1080 }],
  ['GC en vivo Frida (Celia Cruz)', '2027-01-15T20:40:00-03:00', '/#/light-gc/frida', { width: 1920, height: 1080 }],
  ['light-v vertical Kennedy', '2027-01-09T20:40:00-03:00', '/#/light-v/kennedy', { width: 1080, height: 1920 }],
  ['pv.html vertical Kennedy', '2027-01-09T20:40:00-03:00', '/pv.html?p=kennedy', { width: 1080, height: 1920 }],
  ['pv.html horizontal Frida', '2027-01-15T19:40:00-03:00', '/pv.html?p=frida', { width: 1920, height: 1080 }],
]) {
  test(`formato de diciembre: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: fecha } });
    try {
      const local = url.includes('frida') ? 'frida' : 'kennedy';
      await srv.ok('GET', `/api/light/cartelera?local=${local}`);
      const gc = url.includes('light-gc');
      if (gc) { await new Promise((r) => setTimeout(r, 4000)); await srv.admin.post('/api/light/stage', { local, show: 'show' }); }
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      if (gc) await page.waitForSelector('.gv-name', { timeout: 20000 });
      else await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(2500);
      const m = await mide(page);
      expect(m.length).toBeGreaterThan(0);
      expect(await page.locator('.gv-fila, .lvg-fila, .gv-porl, .gv-sep, .lvg-sep').count(), 'nada del formato que no se aprobó').toBe(0);
      const html = await page.content();
      expect(html, 'nunca «Noche de Divas»').not.toMatch(/noche de divas/i);
      expect(await page.evaluate(() => document.body.innerText), 'la fiesta no se anuncia (ni «Karaoke y fiesta»)').not.toMatch(/fiesta/i); // lo que se ve; aquí ningún show se llama «fiesta»
      for (const e of m) {
        expect(e.orden, e.txt).toMatch(/^(small\|)?b(\|(span|i))?$/); // tipo, nombre, intérprete (diciembre)
        expect(e.sale, `${e.txt}: completo, sin salirse`).toBeLessThanOrEqual(1);
        if (gc) expect(e.altoNombre, `${e.txt}: el nombre en una línea`).toBeLessThan(1.6); // en los GC chicos, como en diciembre (puede ir en dos líneas, entero)
        expect(e.diagonal, 'sin la línea diagonal dorada').toBe('none');
        expect(e.txt, 'el «&» se ve como «&»').not.toMatch(/&amp;|&#/);
        if (e.fotoArriba !== null) expect(e.fotoArriba, `${e.txt}: la foto donde estaba en diciembre (no más arriba)`).toBeGreaterThan(0.05);
      }
      if (gc) expect(m[0].txt.toUpperCase()).toMatch(local === 'frida' ? /^DOBLE DE\s*CELIA CRUZ\s*NURYS FELIZOLA$/ : /^TRIBUTO A\s*JULIETA VENEGAS\s*POR DANNA SÁNCHEZ & KARAROCK BAND$/); // el doble sin «por»; el tributo con «por» (Cote, 22 dic)
    } finally { await srv.stop(); }
  });
}

test('pv horizontal: cabecera sobre una línea base; el QR termina con la última fila y va centrado en alto', async ({ page }) => {
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: '2027-01-15T19:40:00-03:00' } });
  try {
    await srv.ok('GET', '/api/light/cartelera?local=frida');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(srv.url + '/pv.html?p=frida');
    await page.waitForFunction(LISTA, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      // línea base de cada pieza: el borde de abajo de un punto invisible puesto al final de su texto (con line-height 0)
      const base = (e) => { const s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; e.appendChild(s); const y = r(s).bottom; s.remove(); return y; };
      const top = document.querySelector('.lv-top');
      const sh = document.getElementById('lvshow');
      const bases = [top.querySelector('small'), top.querySelector('b'), sh && !/hide/.test(sh.className) ? sh : null].filter(Boolean).map(base);
      const lis = [...document.querySelectorAll('.lvg-list > li')];
      const foot = document.getElementById('lvfoot'); const qr = foot.querySelector('.qrw'); const tx = foot.querySelector('.lv-qrtext');
      const f = r(foot); const arriba = r(qr).top - f.top; const abajo = f.bottom - r(tx).bottom;
      return { bases, finFilas: r(lis[lis.length - 1]).bottom, finQr: f.bottom, arriba, abajo };
    });
    expect(m.bases.length).toBe(3);
    expect(Math.max(...m.bases) - Math.min(...m.bases)).toBeLessThanOrEqual(2);
    expect(Math.abs(m.finQr - m.finFilas)).toBeLessThanOrEqual(2);
    expect(Math.abs(m.arriba - m.abajo)).toBeLessThanOrEqual(4);
  } finally { await srv.stop(); }
});

