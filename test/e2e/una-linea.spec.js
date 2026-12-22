// «por <intérprete>» siempre en una sola línea (consejo, 21 dic: nombres completos, nunca «…» ni dos líneas), con el caso
// largo «DANNA SÁNCHEZ & KARAROCK BAND» (Cote por Code 2, 22 dic: con «&», antes «junto a»): GC en vivo, GC chicos de la vertical (#/light-v y pv.html) y la cabecera de
// light-v. Mide con el navegador (sin capturas de referencia): la línea tiene el alto de una sola línea y no se sale de su ancho.
const { test, expect } = require('@playwright/test');
const http = require('http');
const { startServer } = require('../helpers');

if (process.env.PW_CHROME) test.use({ channel: undefined, launchOptions: { executablePath: process.env.PW_CHROME } }); // otro Chrome (fuera del Mac)

const LARGO = 'DANNA SÁNCHEZ & KARAROCK BAND';
const GLOSA = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [
  { dia: 'SABADO 9', show: `TRIBUTO A JULIETA VENEGAS "${LARGO}"` }, { dia: 'VIERNES 15', show: `DOBLE DE CELIA CRUZ "${LARGO}"` }] };
let mock;
// la lámina de «Próximos shows» en pantalla (antes «Esta semana»; Cote por Code 0, 22 dic)
const LISTA = () => [...document.querySelectorAll('.lv-slide h2, #lvslide h2')].some((h) => /pr[óo]ximos shows/i.test(h.textContent) && h.getBoundingClientRect().height > 0);
test.beforeAll(async () => { mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(GLOSA)); }); await new Promise((r) => mock.listen(0, r)); });
test.afterAll(() => mock.close());

// cada línea: alto de una línea (menos de 1,6 veces su letra) y nada se sale a lo ancho
const unaLinea = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
  const fs = Math.max(...[...e.querySelectorAll('*')].concat([e]).map((x) => parseFloat(globalThis.getComputedStyle(x).fontSize) || 0));
  return { txt: e.textContent.trim(), alto: e.getBoundingClientRect().height / fs, sale: e.scrollWidth - e.clientWidth, dos: e.classList.contains('dos') };
}), sel);
const revisa = (filas) => {
  expect(filas.length).toBeGreaterThan(0);
  // «dos»: un intérprete que no cabe a la letra mínima baja entero a una segunda línea (consejero de sistemas, ronda 5)
  for (const f of filas) { expect(f.alto, f.txt).toBeLessThan(f.dos ? 3.2 : 1.6); expect(f.sale, f.txt).toBeLessThanOrEqual(1); }
  expect(filas.some((f) => f.txt.toUpperCase().includes(LARGO.toUpperCase()))).toBe(true);
  for (const f of filas) expect(f.txt, 'el «&» se ve como «&», no como «&amp;»').not.toMatch(/&amp;|&#/);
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
      else await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      revisa(await unaLinea(page, sel));
    } finally { await srv.stop(); }
  });
}

// Consejo, ronda 4 (diseñador, 22 dic): con «Danna Sánchez junto a Kararock Band» (hoy «Danna Sánchez & Kararock Band») la etiqueta del tipo no baja de ~16 px en la
// vertical (60 % del original) y es del mismo tamaño en todas las filas; cada nombre grande en una línea. Y la semana nunca dice
// «Música» como nombre del día (abogado). Cote, 22 dic: el tipo arriba y «por …» bajo el nombre (antes, en la misma línea con
// una línea dorada entre los dos), a la misma distancia del nombre y desde su primera letra
const mide = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  // la fila de HOY queda fuera: su etiqueta se achica sola lo justo para ir en una línea (diseñador, consejo ronda 7; la mide la prueba de abajo)
  const ks = [...document.querySelectorAll('.lvg-fila small, .gv-fila small')].filter((k) => k.textContent.trim() && !k.closest('.lvg.on'));
  return {
    etiq: ks.map((k) => Math.round(r(k).height * 10) / 10), // alto de una línea (line-height 1) = letra que se ve
    nombres: [...document.querySelectorAll('.lvg-txt b')].map((b) => ({ txt: b.textContent, alto: r(b).height / parseFloat(globalThis.getComputedStyle(b).fontSize), sale: b.scrollWidth - b.clientWidth })),
    // Cote, 22 dic: «por …» bajo el nombre; el tipo arriba a la misma distancia y los dos desde la primera letra del nombre
    eje: [...document.querySelectorAll('.gv-txt, .lvg-txt')].filter((t) => t.offsetParent).map((t) => {
      const cv = document.createElement('canvas').getContext('2d');
      const med = (el, s) => { const cs = globalThis.getComputedStyle(el); cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return cv.measureText(cs.textTransform === 'uppercase' ? s.toUpperCase() : s); };
      const base = (el) => { const s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.appendChild(s); const y = r(s).bottom; s.remove(); return y; };
      const tinta = (el) => { let n = el; while (n && n.nodeType !== 3) n = n.firstChild; const k = n.data.search(/\S/); const g = document.createRange(); g.setStart(n, k); g.setEnd(n, n.data.length); const q = g.getBoundingClientRect(); return { izq: q.left - med(n.parentNode, n.data.charAt(k)).actualBoundingBoxLeft, der: q.right }; };
      const b = t.querySelector('b'); const ls = [...t.children].filter((c) => /fila/.test(c.className));
      const arr = ls.find((c) => !c.classList.contains('gv-porl')); const abj = ls.find((c) => c.classList.contains('gv-porl'));
      const yb = base(b); const x0 = tinta(b).izq;
      const linea = (l) => { const s = l.firstElementChild; const ti = tinta(s); return { dx: ti.izq - x0, cabe: x0 + (ti.der - ti.izq) <= r(l).right - 1, dos: l.classList.contains('dos') }; };
      return {
        txt: t.textContent.trim(), orden: ls.map((l) => (l.classList.contains('gv-porl') ? 'por' : 'tipo')).join('|') + (ls.length && b.compareDocumentPosition(ls[0]) & 2 ? '' : '!'),
        arr: arr ? linea(arr) : null, abj: abj ? linea(abj) : null,
        arriba: arr ? yb - med(b, 'H').actualBoundingBoxAscent - base(arr.firstElementChild) : null,
        abajo: abj ? base(abj.firstElementChild) - med(abj.firstElementChild, 'H').actualBoundingBoxAscent - yb : null,
      };
    }),
    dos: document.querySelectorAll('.lvg-fila.dos').length, // intérprete muy largo: el «por» en una segunda línea, sin línea dorada
    vh: globalThis.innerHeight / 100,
    // espacio libre entre la cabecera y la lista y entre la lista y el pie (puntitos o QR), en vh
    libre: (() => {
      const lis = [...document.querySelectorAll('.lvg')].filter((x) => x.offsetParent);
      const h2 = document.querySelector('.lv-slide h2, #lvslide h2');
      const top = document.querySelector('.lv-top');
      if (!lis.length || !h2 || !top) return null;
      const fin = r(lis[lis.length - 1]).bottom;
      const pie = [...document.querySelectorAll('.lv-qr, .lv-dots, #lvdots, .lv-foot, #lvfoot')].filter((x) => x.offsetParent && r(x).height > 0 && r(x).top >= fin - 1).map((x) => r(x).top);
      return { arriba: (r(h2).top - r(top).bottom) / (globalThis.innerHeight / 100), abajo: ((pie.length ? Math.min(...pie) : globalThis.innerHeight) - fin) / (globalThis.innerHeight / 100) };
    })(),
  };
});
// Consejo, ronda 5 (22 dic): la etiqueta ≥ 16 px (1,5 % del lado corto a 1080) en las 4 variantes (#/light-v y pv.html, de pie
// y horizontal; Kennedy sin QR y Frida con QR) y, de pie, a lo más 6vh libres entre la cabecera, la lista y el pie
for (const [nombre, fecha, url, vp, min] of [
  ['GC en vivo', '2027-01-09T20:40:00-03:00', '/#/light-gc/kennedy', { width: 1920, height: 1080 }, 1.6 * 10.8],
  ['light-v vertical, Kennedy sin QR', '2027-01-09T20:40:00-03:00', '/#/light-v/kennedy', { width: 1080, height: 1920 }, 16],
  ['light-v horizontal', '2027-01-09T20:40:00-03:00', '/#/light-v/kennedy', { width: 1920, height: 1080 }, 16],
  ['pv.html vertical, Frida con QR', '2027-01-15T19:40:00-03:00', '/pv.html?p=frida', { width: 1080, height: 1920 }, 16],
  ['pv.html horizontal', '2027-01-15T19:40:00-03:00', '/pv.html?p=frida', { width: 1920, height: 1080 }, 16],
]) {
  test(`etiqueta ≥ mínimo y pareja, nombre en una línea, tipo arriba y «por» abajo a la misma distancia: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: fecha } });
    try {
      const local = url.includes('frida') ? 'frida' : 'kennedy';
      await srv.ok('GET', `/api/light/cartelera?local=${local}`);
      const gc = url.includes('light-gc');
      if (gc) { await new Promise((r) => setTimeout(r, 4000)); await srv.admin.post('/api/light/stage', { local, show: 'show' }); }
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      if (gc) await page.waitForSelector('.gv-fila', { timeout: 20000 });
      else await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      const m = await mide(page);
      expect(m.etiq.length).toBeGreaterThan(0);
      for (const e of m.etiq) expect(e).toBeGreaterThanOrEqual(min - 0.3);
      expect(Math.max(...m.etiq) - Math.min(...m.etiq)).toBeLessThanOrEqual(0.5); // un solo tamaño en toda la lista
      // el tipo arriba del nombre y el «por» debajo; a la misma distancia (±1 px) y desde la primera letra del nombre (±1 px)
      // cuando la línea cabe desde ahí (una más ancha que el nombre parte lo más a la derecha que alcanza, sin salirse)
      expect(m.eje.length).toBeGreaterThan(0);
      for (const e of m.eje) {
        if (e.arr && e.abj) expect(e.orden, e.txt).toBe('tipo|por');
        if (e.arr && e.abj && !e.abj.dos) expect(Math.abs(e.arriba - e.abajo), `${e.txt}: arriba ${e.arriba} / abajo ${e.abajo}`).toBeLessThanOrEqual(1);
        for (const l of [e.arr, e.abj]) if (l && l.cabe && !l.dos) expect(Math.abs(l.dx), `${e.txt}: la línea parte en la primera letra del nombre`).toBeLessThanOrEqual(1);
      }
      expect(m.eje.some((e) => e.arr && e.abj)).toBe(true);
      if (!gc) {
        expect(m.nombres.length).toBeGreaterThan(0);
        for (const n of m.nombres) { expect(n.alto, n.txt).toBeLessThan(1.4); expect(n.sale, n.txt).toBeLessThanOrEqual(1); }
        expect(m.nombres.map((n) => n.txt.toLowerCase())).not.toContain('música'); // sin show: la actividad principal
        if (vp.height > vp.width) { expect(m.libre).not.toBeNull(); expect(m.libre.arriba).toBeLessThanOrEqual(6); expect(m.libre.abajo).toBeLessThanOrEqual(6); }
      }
    } finally { await srv.stop(); }
  });
}

// Consejo, ronda 6 (diseñador, 22 dic): en los GC chicos con foto, ningún texto queda bajo la foto ni bajo el recuadro del día,
// y la tercera línea («con Gonzalo de Santa María», Frida domingo) va completa, dentro de la columna y del mismo tamaño que la
// etiqueta de arriba (lv y pv, de pie). En pv horizontal, «Esta noche en», el local y el show van sobre la misma línea base, y
// el recuadro del QR termina a la altura de la última fila con el QR centrado en alto
const tapados = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const out = { malos: [], terceras: [] };
  for (const li of document.querySelectorAll('.lvg')) {
    if (!li.offsetParent) continue;
    const dia = li.querySelector('.lvg-dia'); const foto = li.querySelector('.lvg-foto');
    const izq = dia ? r(dia).right : r(li).left; const der = foto ? r(foto).left : r(li).right;
    for (const t of li.querySelectorAll('.lvg-txt small, .lvg-txt b, .lvg-txt i, .lvg-por')) {
      if (!t.textContent.trim()) continue;
      // el ancho real del texto (un rango sobre su contenido), no el de la caja
      const rg = document.createRange(); rg.selectNodeContents(t); const q = rg.getBoundingClientRect();
      if (q.left < izq - 1 || q.right > der + 1) out.malos.push(`${t.textContent.trim()} [${Math.round(q.left)}-${Math.round(q.right)} fuera de ${Math.round(izq)}-${Math.round(der)}]`);
    }
    const i = li.querySelector('.lvg-txt i');
    const k = li.querySelector('.lvg-fila small, .lvg-txt small');
    if (i && i.textContent.trim() && k) out.terceras.push({ txt: i.textContent.trim(), px: parseFloat(globalThis.getComputedStyle(i).fontSize), etiq: parseFloat(globalThis.getComputedStyle(k).fontSize), alto: r(i).height / parseFloat(globalThis.getComputedStyle(i).fontSize) });
  }
  return out;
});
for (const [nombre, url, vp] of [
  ['light-v vertical, Frida', '/#/light-v/frida', { width: 1080, height: 1920 }],
  ['pv.html vertical, Frida', '/pv.html?p=frida', { width: 1080, height: 1920 }],
]) {
  test(`la foto y el día no tapan el texto; tercera línea completa y del tamaño de la etiqueta: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: '2027-01-15T19:40:00-03:00' } });
    try {
      await srv.ok('GET', '/api/light/cartelera?local=frida');
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      const m = await tapados(page);
      expect(m.malos, m.malos.join(' · ')).toEqual([]);
      expect(m.terceras, 'sin <i> suelto: «con Gonzalo de Santa María» va bajo el nombre, en la línea del «por» (Cote, 22 dic)').toEqual([]);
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

// Consejo, ronda 8 (diseñador) y Cote (22 dic): las filas de «Tarde de juegos» van como las demás («JUEGOS INTERACTIVOS» arriba,
// el nombre y «CON GONZALO DE SANTA MARÍA» abajo, en el lugar del «por»); la etiqueta de HOY nunca se parte; en las
// verticales todos los nombres de la lista van con un solo tamaño; en las horizontales el QR termina con la última fila
const filasDe = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const rg = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const lis = [...document.querySelectorAll('.lvg-list > .lvg')].filter((li) => li.offsetParent);
  const filas = lis.map((li) => {
    const t = li.querySelector('.lvg-txt'); const b = t.querySelector('b'); const f = t.querySelector('.lvg-fila');
    const p = t.querySelector('.gv-porl');
    return {
      txt: t.textContent.trim(), hoy: li.classList.contains('on'), tercera: !!t.querySelector('i'), b: parseFloat(globalThis.getComputedStyle(b).fontSize),
      dos: !!(f && f.classList.contains('dos')), filaAlto: f ? r(f).height / Math.max(...[...f.querySelectorAll('small')].map((x) => parseFloat(globalThis.getComputedStyle(x).fontSize))) : 0,
      etiqueta: f ? f.textContent.trim() : '', por: p ? p.textContent.trim() : '', etq: f ? Math.max(...[...f.querySelectorAll('small')].map((x) => parseFloat(globalThis.getComputedStyle(x).fontSize))) : 0,
    };
  });
  const q = [...document.querySelectorAll('.lv-qr, #lvfoot')].find((e) => e.offsetParent && r(e).height > 0);
  return { filas, finQr: q ? r(q).bottom : 0, finFilas: lis.length ? r(lis[lis.length - 1]).bottom : 0, acostada: globalThis.innerWidth > globalThis.innerHeight };
});
for (const [nombre, url, vp] of [
  ['light-v vertical', '/#/light-v/frida', { width: 1080, height: 1920 }],
  ['light-v horizontal', '/#/light-v/frida', { width: 1920, height: 1080 }],
  ['pv.html vertical', '/pv.html?p=frida', { width: 1080, height: 1920 }],
  ['pv.html horizontal', '/pv.html?p=frida', { width: 1920, height: 1080 }],
]) {
  test(`«Tarde de juegos»: tipo arriba y «con Gonzalo» abajo; hoy en una línea; un solo tamaño de nombre; QR: ${nombre}, Frida`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: '2027-01-15T19:40:00-03:00' } });
    try {
      await srv.ok('GET', '/api/light/cartelera?local=frida');
      await page.setViewportSize(vp);
      await page.goto(srv.url + url);
      await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      const m = await filasDe(page);
      expect(m.filas.filter((f) => f.tercera).map((f) => f.txt), 'sin <i> suelto: el «con …» va en la línea del «por»').toEqual([]);
      const juegos = m.filas.filter((f) => /gonzalo/i.test(f.por));
      expect(juegos.length, '«con Gonzalo de Santa María» bajo el nombre, como el «por» (Cote, 22 dic)').toBeGreaterThan(0);
      for (const f of juegos) expect(f.etiqueta).toMatch(/juegos interactivos/i);
      const hoy = m.filas.find((f) => f.hoy);
      expect(hoy, 'hay fila de hoy').toBeTruthy();
      expect(hoy.dos, 'la etiqueta de hoy no se parte').toBe(false);
      expect(hoy.filaAlto, 'la etiqueta de hoy en una línea').toBeLessThan(1.6);
      const otras = m.filas.filter((f) => !f.hoy && f.etq && !f.dos).map((f) => f.etq);
      if (hoy.etq && otras.length) expect(hoy.etq, `la etiqueta de hoy no mucho más chica (≥ 90 %): ${hoy.etq} / ${Math.max(...otras)}`).toBeGreaterThanOrEqual(0.9 * Math.max(...otras) - 0.05);
      const bs = m.filas.filter((f) => !f.dos).map((f) => f.b);
      expect(Math.max(...bs) - Math.min(...bs), `un solo tamaño de nombre: ${bs.join(', ')}`).toBeLessThanOrEqual(1);
      if (m.acostada) expect(Math.abs(m.finQr - m.finFilas), 'el recuadro del QR termina con la última fila').toBeLessThanOrEqual(2);
    } finally { await srv.stop(); }
  });
}
// En las verticales de Kennedy (4 filas altas) los nombres también van con un solo tamaño: ninguno crece por ser corto
for (const [nombre, url] of [['light-v', '/#/light-v/kennedy'], ['pv.html', '/pv.html?p=kennedy']]) {
  test(`un solo tamaño de nombre en la vertical de Kennedy: ${nombre}`, async ({ page }) => {
    const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, KRB_FECHA: '2027-01-09T20:40:00-03:00' } });
    try {
      await srv.ok('GET', '/api/light/cartelera?local=kennedy');
      await page.setViewportSize({ width: 1080, height: 1920 });
      await page.goto(srv.url + url);
      await page.waitForFunction(LISTA, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      const m = await filasDe(page);
      const bs = m.filas.filter((f) => !f.dos).map((f) => f.b);
      expect(bs.length).toBeGreaterThan(1);
      expect(Math.max(...bs) - Math.min(...bs), `un solo tamaño de nombre: ${bs.join(', ')}`).toBeLessThanOrEqual(1);
    } finally { await srv.stop(); }
  });
}
