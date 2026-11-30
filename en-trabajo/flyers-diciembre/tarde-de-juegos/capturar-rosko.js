// Capturas reales de la Sala con los datos fijos de las pruebas, pasados al local Frida (Code 2, para el flyer de la Tarde de juegos)
const path = require('path');
const R = '/home/user/cantabingo';
const { startServer } = require(R + '/test/helpers');
const { chromium } = require('playwright');
const fx = JSON.parse(JSON.stringify(require(R + '/test/e2e/fixture.json')));
for (const s of Object.values(fx.sessions)) { s.theme = 'frida'; s.name = 'Los Juegos de Frida Kahlo'; }
for (const p of Object.values(fx.projects)) { p.theme = 'frida'; p.name = 'Los Juegos de Frida Kahlo'; }
const { sid, phone } = fx.fixture; const OUT = process.argv[2];
// El Rosko en juego (no terminado), con el abecedario completo y una mezcla de aciertos, errores y pasapalabras
const L = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('');
for (const w of Object.values(fx.wheels)) {
  const q0 = w.questions[0][0];
  w.letters = L; w.wonAt = null; w.turnPlayed = false; w.onScreen = false; w.rankShow = false;
  w.questions = w.players.map(() => L.map((ch) => Object.assign({}, q0, { letter: ch })));
  const pat = ['hit','hit','miss','hit','pass','hit','hit','hit','miss','hit','hit','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending'];
  w.players[0] = Object.assign(w.players[0], { status: pat.slice(), current: 11, remainingMs: 74000 });
  w.questions[0][11] = { q: 'Con la M: Planeta conocido como el planeta rojo', a: 'Marte', cat: 'c', level: 'f' };
  w.crowd = w.crowd || {}; w.crowd.opts = w.crowd.opts || {}; w.crowd.opts['0:11'] = ['Mercurio', 'Marte', 'Saturno'];
  w.turn = 0; w.runningSince = null; w.onScreen = false;
  w.players[1] = Object.assign(w.players[1], { status: ['hit','hit','hit','miss','hit','hit','pass','hit'].concat(Array(17).fill('pending')), current: 8, remainingMs: 96000 });
}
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
  for (const st of ['rueda']) {
    await srv.admin.post('/api/stage', { show: st });
    const r = await srv.admin.post('/api/wheels/' + Object.keys(fx.wheels)[0] + '/act', { action: 'start' }); console.log('start', r.status || '', JSON.stringify(r.body || r).slice(0, 120));
    await cap('tablero-' + st, '#/tablero', TV, false, 1);
    await cap('cel-' + st, '#/jugar', CEL, true, 3);
  }
  await b.close(); await srv.stop();
})().catch((e) => { console.error(e); process.exit(1); });
