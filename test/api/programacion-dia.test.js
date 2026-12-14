// Programación en un celular lento (mantención del 14 dic, Code 0): al cambiar una casilla se vuelve a dibujar solo ese día
// y la lista de personas se arma al tocar la casilla. Lo que se ve y cómo se usa no cambia: el resto del mes queda igual y
// el día cambiado queda igual a como sale al recargar la página.
// Mira la página en un navegador de verdad; si no hay navegador (p. ej. en GitHub), la prueba se salta.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep, ADMIN } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const srvs = []; let browser = null;
after(async () => { if (browser) await browser.close(); for (const s of srvs) await s.stop(); });

test('Programación: cambiar una casilla vuelve a dibujar solo ese día y el resto del mes queda igual', async (t) => {
  if (!chromium) { t.skip('sin navegador'); return; }
  try { browser = await chromium.launch(); } catch (e) {
    try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return; }
  }
  const s = await startServer(); srvs.push(s);
  const j = (m, p, b, tk) => fetch(s.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': tk || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  // Jueves 10, viernes 11 y sábado 12 de diciembre en Mercado Kennedy, con su equipo
  for (const [f, dj] of [['2026-12-10', 'Ana'], ['2026-12-11', 'Bruno'], ['2026-12-12', 'Carla']]) {
    const r = await j('POST', '/api/prog/celda', { fecha: f, local: 'MK', celda: { abierto: true, dj, camH: 'Dani', editor: 'Eli' } }, tok);
    assert.equal(r.status, 200);
  }
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((tk) => { localStorage.setItem('progToken', tk); localStorage.setItem('progMes', '2026-12'); localStorage.setItem('progVista', 'mes'); }, tok);
  await pg.goto(`${s.url}/programacion`); await pg.waitForSelector('#d-2026-12-11 select[data-k="dj"]'); await sleep(500);
  // Las listas de personas se completan solas de a poco después de dibujar: se compara con todas ya completas
  const listas = () => pg.waitForFunction(() => !document.querySelector('select[data-lista]'), null, { timeout: 15000 });
  const secciones = async () => { await listas(); return pg.evaluate(() => { const o = {}; document.querySelectorAll('section.dia').forEach((e) => { o[e.id] = e.outerHTML; }); return o; }); };
  const antes = await secciones();
  // Cerrada, la casilla muestra la persona elegida; al tocarla aparece la lista completa
  const lista = await pg.evaluate(() => {
    const sel = document.querySelector('#d-2026-12-11 select[data-k="dj"]');
    const cerrada = [sel.value, sel.options[sel.selectedIndex].text];
    sel.focus();
    return { cerrada, abierta: [...sel.options].map((o) => o.value), elegida: sel.value };
  });
  assert.deepEqual(lista.cerrada, ['Bruno', 'Bruno']);
  assert.equal(lista.elegida, 'Bruno');
  for (const n of ['', 'Ana', 'Bruno', 'Carla', 'Dani', 'Eli', '+']) assert.ok(lista.abierta.includes(n), `falta ${n} en la lista`);
  // Se cambia el DJ del viernes 11
  await pg.selectOption('#d-2026-12-11 select[data-k="dj"]', 'Carla');
  await pg.waitForFunction(() => { const sl = document.querySelector('#d-2026-12-11 select[data-k="dj"]'); return sl && sl.getAttribute('data-v') === 'Carla'; }, null, { timeout: 10000 });
  await sleep(300);
  const despues = await secciones();
  assert.deepEqual(Object.keys(despues), Object.keys(antes));
  for (const id of Object.keys(antes)) if (id !== 'd-2026-12-11') assert.equal(despues[id], antes[id], `${id} cambió`);
  assert.notEqual(despues['d-2026-12-11'], antes['d-2026-12-11']);
  // Guardado en el servidor
  const mes = await (await j('GET', '/api/prog/mes?m=2026-12', null, tok)).json();
  assert.equal(mes.fechas.find((x) => x.fecha === '2026-12-11').locales.MK.dj, 'Carla');
  // Igual a como queda dibujado el mes completo al recargar
  await pg.reload(); await pg.waitForSelector('#d-2026-12-11 select[data-k="dj"]'); await sleep(500);
  const recargado = await secciones();
  assert.deepEqual(recargado, despues);
  // Y la casilla cambiada se puede volver a cambiar (al tocarla aparece la lista: un toque la enfoca)
  await pg.tap('#d-2026-12-11 select[data-k="dj"]').catch(() => pg.focus('#d-2026-12-11 select[data-k="dj"]'));
  await pg.focus('#d-2026-12-11 select[data-k="dj"]');
  await pg.selectOption('#d-2026-12-11 select[data-k="dj"]', 'Ana');
  await pg.waitForFunction(() => { const sl = document.querySelector('#d-2026-12-11 select[data-k="dj"]'); return sl && sl.getAttribute('data-v') === 'Ana'; }, null, { timeout: 10000 });
  assert.deepEqual(errs, []);
});
