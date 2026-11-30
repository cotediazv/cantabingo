// Capturas reales de la Sala con los datos fijos de las pruebas, pasados al local Frida (Code 2, para el flyer de la Tarde de juegos)
const path = require('path');
const R = '/home/user/cantabingo';
const { startServer } = require(R + '/test/helpers');
const { chromium } = require('playwright');
const fx = JSON.parse(JSON.stringify(require(R + '/test/e2e/fixture.json')));
for (const s of Object.values(fx.sessions)) { s.theme = 'frida'; s.name = 'Los Juegos de Frida Kahlo'; }
for (const p of Object.values(fx.projects)) { p.theme = 'frida'; p.name = 'Los Juegos de Frida Kahlo'; }
const { sid, phone } = fx.fixture; const OUT = process.argv[2];
(async () => {
  const srv = await startServer({ port: 3311, data: fx, env: { GLOSA_TEST_URL: 'http://127.0.0.1:9/glosa', AGENDA_NOW: '2026-12-06T14:30:00-03:00' } });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  async function cap(name, hash, size, tel, scale) {
    const ctx = await b.newContext({ viewport: size, deviceScaleFactor: scale || 2 });
    const p = await ctx.newPage();
    await p.addInitScript(({ tok, k }) => { try { localStorage.clear(); if (tok) localStorage.setItem(k, tok); } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#kids-ad,#phone-howto,#figsplash,.sound-btn,#sound-btn,button.snd{display:none!important} iframe,video{visibility:hidden!important}'; document.head.appendChild(st); }); }, { tok: tel ? phone.token : '', k: `tok_${sid}` });
    await p.goto(`${srv.url}/${hash}`); await p.waitForTimeout(3500);
    await p.screenshot({ path: path.join(OUT, name + '.png') }); await ctx.close(); console.log('ok', name);
  }
  const TV = { width: 1920, height: 1080 }, CEL = { width: 390, height: 844 };
  for (const st of ['bingo', 'rueda', 'voto', 'desafio', 'votojuego', 'juego']) {
    await srv.admin.post('/api/stage', { show: st });
    await cap('tablero-' + st, '#/tablero', TV, false, 1);
    await cap('cel-' + st, '#/jugar', CEL, true, 3);
  }
  await b.close(); await srv.stop();
})().catch((e) => { console.error(e); process.exit(1); });
