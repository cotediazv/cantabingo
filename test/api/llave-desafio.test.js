// ¿Quién quiere ser ganador?: la llave del QR no se salta al reemplazo que ya confirmó (prueba B del 27 dic, falla alta 2).
// Si alguien entra con la llave mientras el reemplazo sorteado (confirmado) aún no sube, va a la cola después de él: el
// botón verde del panel y de /cc ofrece primero al reemplazo y después al de la llave, y nunca a alguien que ya jugó;
// «📣 Para anunciar» nombra a la misma persona que el botón verde
// (antes ofrecía al último de la lista y, cuando ese perdía, el servidor respondía «Esa persona ya jugó en esta partida»).
// Mira el panel en un navegador de verdad; si no hay navegador (p. ej. en GitHub), esa parte se salta.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
let srv = null; let browser = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });

const lanzar = async () => {
  if (!chromium) return null;
  try { return await chromium.launch(); } catch (e) {
    try { return await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { return null; }
  }
};

test('¿Quién quiere ser ganador?: quien entra con la llave espera al reemplazo confirmado y el botón verde no se traba', async (t) => {
  srv = await startServer();
  const { sid } = await srv.openRoom();
  const h = (action, extra = {}) => srv.admin.post('/api/desafio/host', { action, ...extra });
  const pierde = async () => { const st = await srv.admin.get('/api/desafio/host'); await h('lock', { choice: (st.answer + 1) % 4 }); await h('reveal'); return h('next'); };
  await srv.admin.post('/api/raffle/open', { game: 'desafio' });
  const k = (await srv.admin.get('/api/llave?juego=desafio')).code;
  const [a, b, c] = [await srv.join(sid, 'ANA', 'PRIMERA'), await srv.join(sid, 'BETO', 'REEMPLAZO'), await srv.join(sid, 'CATA', 'LLAVE')];
  await srv.ok('POST', '/api/llave', { sid, token: a.token, llave: k });
  await h('new', { player: 'ANA PRIMERA' }); await h('next');
  assert.equal((await pierde()).phase, 'swap'); // ANA pierde: se sortea un reemplazo
  // el reemplazo sale y confirma (lo dejamos confirmado con la llave, igual que «✔ Confirmar a mano»)
  const k2 = (await srv.admin.get('/api/llave?juego=desafio')).code;
  await srv.ok('POST', '/api/llave', { sid, token: b.token, llave: k2 });
  // antes de que suba, alguien entra con el QR del animador: va a la cola
  await srv.ok('POST', '/api/llave', { sid, token: c.token, llave: k2 });
  assert.deepEqual((await srv.ok('GET', '/api/raffle')).picked, ['ANA PRIMERA', 'BETO REEMPLAZO', 'CATA LLAVE']);

  browser = await lanzar();
  const boton = async (ruta, sel) => {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await pg.addInitScript((tok) => { try { localStorage.setItem('adminToken', tok); } catch (e) { /* nada */ } }, srv.adminToken());
    await pg.goto(`${srv.url}${ruta}`);
    await pg.waitForFunction((q) => { const e = document.querySelector(q); return e && /Que suba al escenario/.test(e.textContent); }, sel, { timeout: 15000 });
    const txt = (await pg.locator(sel).first().textContent()).trim();
    const aviso = await pg.evaluate(() => [...document.querySelectorAll('.ann')].map((e) => e.textContent).join(' '));
    await pg.close();
    return { txt, aviso };
  };
  const revisa = async (quien) => {
    if (!browser) { t.diagnostic('sin navegador: no se revisa el botón del panel'); return; }
    // el botón verde y «📣 Para anunciar» nombran a la misma persona (experto, 27 dic), en el panel y en /cc
    for (const [ruta, sel] of [['/?mudo=1#/sorteoctl/desafio', '#rf-draw'], ['/cc#/sorteoctl/desafio', 'button.paso']]) {
      const { txt, aviso } = await boton(ruta, sel);
      assert.match(txt, new RegExp(`Que suba al escenario: ${quien}$`), ruta);
      assert.ok(aviso.includes(quien), `${ruta}: «Para anunciar» nombra a ${quien}: ${aviso}`);
      for (const otro of ['ANA PRIMERA', 'BETO REEMPLAZO', 'CATA LLAVE'].filter((n) => n !== quien)) assert.ok(!aviso.includes(otro), `${ruta}: «Para anunciar» no nombra a ${otro}: ${aviso}`);
    }
  };
  await revisa('BETO REEMPLAZO'); // sube el reemplazo que ya confirmó, no el de la llave
  await h('sub', { player: 'BETO REEMPLAZO' }); await h('next');
  assert.equal((await pierde()).phase, 'swap'); // BETO pierde
  await revisa('CATA LLAVE'); // ahora sí el de la llave (nunca alguien que ya jugó)
  const st = await h('sub', { player: 'CATA LLAVE' });
  assert.equal(st.phase, 'subintro'); assert.deepEqual(st.team, ['ANA PRIMERA', 'BETO REEMPLAZO', 'CATA LLAVE']);
  await sleep(10);
});
