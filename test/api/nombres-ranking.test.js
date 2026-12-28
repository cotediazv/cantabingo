// Nombres completos en los rankings de la Trivia del Rosko y de ¿Quién quiere ser ganador? en el panel y en el aviso del
// animador (revisión de Code 2, 28 dic): antes se cortaban a mitad de palabra («MONTENEGR / O ALCALDE», por
// `overflow-wrap: anywhere`). Ahora pasan de línea solo entre palabras y, si una palabra no cabe, se achica la letra
// (window.fitRankNames en app.js). Mira el panel en un navegador de verdad; sin navegador, solo revisa el código.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ROOT } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
let browser = null; let srv = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });

test('Rankings del panel: la regla de no cortar palabras y el achique de la letra están en su lugar', () => {
  const css = fs.readFileSync(path.join(ROOT, 'public/styles.css'), 'utf8');
  const last = css.lastIndexOf('.rank-ann .rank-ann-list b, #an-rank li b {');
  assert.ok(last > 0 && /overflow-wrap: normal/.test(css.slice(last, last + 120)));
  assert.ok(last > css.lastIndexOf('.rank-ann .rank-ann-list b { flex: 1; overflow-wrap: anywhere; }'));
  assert.ok(last > css.lastIndexOf('#an-rank li b { font-weight: 800; overflow-wrap: anywhere; }'));
  assert.match(fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8'), /window\.fitRankNames = /);
  assert.match(fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8'), /window\.fitRankList = \(bs, min = 14\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'public/cc.html'), 'utf8'), /function fitRankList\(bs\)/);
  for (const f of ['wheel-ui.js', 'desafio-ui.js', 'animador-ui.js']) assert.match(fs.readFileSync(path.join(ROOT, 'public', f), 'utf8'), /window\.fitRankNames\(/, f);
});

// Ajuste del consejo (28 dic): una sola letra para toda la lista (los 3 primeros guardan su proporción), mínimo ~14 px, el
// último recurso solo en la fila que no cabe, medido con el panel ya abierto cuando el ranking entra en vivo, y lo mismo en /cc.
test('Ranking de la Trivia del Rosko con el panel abierto antes: ningún nombre desborda y un solo tamaño (panel, /animador y /cc)', async (t) => {
  if (!chromium) { t.skip('sin navegador'); return; }
  try { browser = await chromium.launch(); } catch (e) {
    try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return; }
  }
  srv = await startServer();
  const { sid } = await srv.openRoom({ theme: 'kennedy' });
  const ppl = [];
  for (const [n, a] of [['FRANCISCO JAVIER', 'MONTENEGRO ALCALDE'], ['MAXIMILIANO', 'VILLAVICENCIOSEPULVEDAGON'], ['ANA', 'PÉREZ'], ['JOSEFINA', 'UNDURRAGA LARRAÍN']]) ppl.push(await srv.join(sid, n, a));
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 120 });
  const act = (action) => srv.admin.post(`/api/wheels/${id}/act`, { action });
  const full = await srv.admin.get(`/api/wheels/${id}`);
  // los paneles, abiertos ANTES de desplegar el ranking
  const pags = {};
  for (const [k, u] of [['panel', `/?mudo=1#/ruedactl/${id}`], ['animador', `/animador#/ruedactl/${id}`], ['cc', '/cc#/rosco']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((tk) => { localStorage.setItem('adminToken', tk); }, srv.adminToken());
    const pg = await ctx.newPage(); await pg.goto(srv.url + u); pags[k] = pg;
  }
  await sleep(2000);
  await act('start');
  const w = await srv.admin.get(`/api/wheels/${id}`);
  for (const p of ppl) { await srv.ok('POST', `/api/wheels/${id}/crowd`, { sid, token: p.token, key: w.crowd.key, choice: full.questions[0][0].a }); await sleep(150); } // en orden: el más rápido primero
  await act('hit'); await act('rank');
  for (const [k, pg] of Object.entries(pags)) {
    await pg.waitForSelector(k === 'cc' ? '.ann .rk p > b' : '.rank-ann-list li > b', { timeout: 8000 }); await sleep(1500);
    const listas = await pg.evaluate(() => [...document.querySelectorAll('.rank-ann-list, #an-rank ol, .ann .rk')].map((ol) => [...ol.querySelectorAll('li > b, p > b')].map((b) => ({
      t: b.textContent, top: /\btop\b/.test(b.parentElement.className), fs: parseFloat(globalThis.getComputedStyle(b).fontSize), over: b.scrollWidth > b.clientWidth + 1, corta: b.style.overflowWrap === 'anywhere' || b.style.wordBreak === 'break-all' }))).filter((l) => l.length));
    assert.ok(listas.length, `${k}: hay ranking`);
    if (k === 'animador') assert.equal(listas.length, 2, 'el panel y la ventana de los 5 primeros');
    for (const [li, l] of listas.entries()) {
      assert.equal(l[0].t, 'FRANCISCO JAVIER MONTENEGRO ALCALDE', `${k}: el orden`);
      assert.match(l[1].t, /VILLAVICENCIOSEPULVEDAGON/);
      for (const r of l) assert.equal(r.over, false, `${k}: ${r.t} no desborda`);
      assert.equal(l[0].corta, false, `${k}: «MONTENEGRO» entero, sin cortar la palabra (consejo, 28 dic: la fila sigue achicándose hasta 14 px antes de cortar)`);
      const uno = (rs) => { const mx = Math.max(...rs.map((r) => r.fs)); return rs.filter((r) => r.fs !== mx).every((r) => r.over === false && (r.fs >= 13.9)); }; // las filas que no caben al tamaño común siguen achicándose solas
      const tops = l.filter((r) => r.top); const rest = l.filter((r) => !r.top);
      assert.ok(uno(tops), `${k}: los 3 primeros, un solo tamaño salvo la fila que no cabe (${tops.map((r) => r.fs)})`);
      assert.ok(!rest.length || uno(rest), `${k}: el resto, un solo tamaño salvo la fila que no cabe`);
      if (rest.length) { const prop = k === 'cc' ? 26 / 22 : k === 'animador' && li === 1 ? 1 /* en la ventana de los 5 primeros todas las filas tienen la misma letra */ : 1.5 / 1.25; assert.ok(Math.abs(Math.max(...tops.map((r) => r.fs)) / Math.max(...rest.map((r) => r.fs)) - prop) < 0.03, `${k}: proporción ${tops[0].fs}/${rest[0].fs}`); }
      for (const r of l) assert.ok(r.fs >= 13.9, `${k}: mínimo ~14 px (${r.fs})`);
    }
  }
});
