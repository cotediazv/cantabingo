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
  for (const f of ['wheel-ui.js', 'desafio-ui.js', 'animador-ui.js']) assert.match(fs.readFileSync(path.join(ROOT, 'public', f), 'utf8'), /window\.fitRankNames\(/, f);
});

test('Ranking de la Trivia del Rosko en el panel del celular: ningún nombre cortado', async (t) => {
  if (!chromium) { t.skip('sin navegador'); return; }
  try { browser = await chromium.launch(); } catch (e) {
    try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return; }
  }
  srv = await startServer();
  const { sid } = await srv.openRoom({ theme: 'kennedy' });
  const ppl = [];
  for (const [n, a] of [['FRANCISCO JAVIER', 'MONTENEGRO ALCALDE'], ['MAXIMILIANO', 'VILLAVICENCIO'], ['ANA', 'PÉREZ']]) ppl.push(await srv.join(sid, n, a));
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 120 });
  const act = (action) => srv.admin.post(`/api/wheels/${id}/act`, { action });
  const full = await srv.admin.get(`/api/wheels/${id}`);
  await act('start');
  const w = await srv.admin.get(`/api/wheels/${id}`);
  for (const p of ppl) await srv.ok('POST', `/api/wheels/${id}/crowd`, { sid, token: p.token, key: w.crowd.key, choice: full.questions[0][0].a });
  await act('hit'); await act('rank');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((tk) => { localStorage.setItem('adminToken', tk); }, srv.adminToken());
  const pg = await ctx.newPage();
  await pg.goto(`${srv.url}/animador#/ruedactl/${id}`);
  await pg.waitForSelector('.rank-ann-list b'); await sleep(800);
  const rows = await pg.evaluate(() => [...document.querySelectorAll('.rank-ann-list b, #an-rank li b')].map((e) => ({ t: e.textContent, wrap: globalThis.getComputedStyle(e).overflowWrap, over: e.scrollWidth > e.clientWidth + 1 })));
  assert.ok(rows.some((r) => r.t === 'FRANCISCO JAVIER MONTENEGRO ALCALDE'));
  for (const r of rows) { assert.equal(r.wrap, 'normal', r.t); assert.equal(r.over, false, r.t); }
  await ctx.close();
});
