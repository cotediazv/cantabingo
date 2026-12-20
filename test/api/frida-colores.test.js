// Revisión para la tarde de juegos de Frida (20 dic):
// 1) ¿Quién quiere ser ganador? en el GC de OBS: el logo de Frida (más alto que los otros) no tapa los comodines.
// 2) El celular del público toma el color del local de la sala (Frida magenta), no el morado de Kennedy por defecto.
// Mira las pantallas en un navegador de verdad; si no hay navegador (p. ej. en GitHub), la prueba se salta.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
let srv = null; let browser = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });
const abrir = async (t) => {
  if (!chromium) { t.skip('sin navegador'); return null; }
  if (!browser) {
    try { browser = await chromium.launch(); } catch (e) {
      try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return null; }
    }
  }
  if (!srv) { srv = await startServer(); await srv.openRoom({ theme: 'frida', count: 20 }); }
  return srv;
};

test('Frida: el logo del local no tapa los comodines de ¿Quién quiere ser ganador? en el GC', async (t) => {
  const s = await abrir(t); if (!s) return;
  const h = (action, b = {}) => s.admin.post('/api/desafio/host', { action, ...b });
  await h('new', { player: 'María José Fernández de la Fuente' }); await h('next');
  const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await pg.goto(`${s.url}/?mudo=1#/escena`); await pg.waitForSelector('#dg .dg-side'); await pg.waitForSelector('#venue-mark img'); await sleep(1500);
  const r = await pg.evaluate(() => {
    const logo = document.getElementById('venue-mark').getBoundingClientRect();
    const side = document.querySelector('#dg .dg-side').getBoundingClientRect();
    const lad = document.querySelector('#dg .d-ladder');
    return { logoBottom: logo.bottom, logoLeft: logo.left, sideTop: side.top, sideRight: side.right, sobra: lad.scrollHeight - lad.clientHeight };
  });
  assert.ok(r.sideTop >= r.logoBottom, `los comodines (${r.sideTop}) empiezan debajo del logo (${r.logoBottom})`);
  assert.ok(r.sobra <= 1, 'la escalera de premios cabe entera');
  await pg.close();
});

test('Frida: el celular del público va en magenta (el color del local)', async (t) => {
  const s = await abrir(t); if (!s) return;
  const sid = (await s.ok('GET', '/api/current')).sessions[0].id;
  const info = await s.ok('GET', `/api/sessions/${sid}`);
  const me = await s.join(sid, 'Ana', 'Prueba', { place: (info.places || [])[0] || '' });
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await pg.addInitScript(({ k, v }) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } }, { k: `tok_${sid}`, v: me.token });
  await pg.goto(`${s.url}/#/jugar/${sid}`);
  await pg.waitForFunction(() => document.body.dataset.local === 'frida', null, { timeout: 8000 });
  const c = await pg.evaluate(() => globalThis.getComputedStyle(document.body).getPropertyValue('--t-c').trim().toLowerCase());
  assert.equal(c, '#e0338f');
  await pg.close();
});
