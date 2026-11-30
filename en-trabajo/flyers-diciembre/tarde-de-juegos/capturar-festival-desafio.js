// Capturas reales de la Sala con los datos fijos de las pruebas, pasados al local Frida (Code 2, para el flyer de la Tarde de juegos)
const path = require('path');
const R = '/home/user/cantabingo';
const { startServer } = require(R + '/test/helpers');
const { chromium } = require('playwright');
const fx = JSON.parse(JSON.stringify(require(R + '/test/e2e/fixture.json')));
for (const s of Object.values(fx.sessions)) { s.theme = 'frida'; s.name = 'Los Juegos de Frida Kahlo'; }
for (const p of Object.values(fx.projects)) { p.theme = 'frida'; p.name = 'Los Juegos de Frida Kahlo'; }
const { sid, phone } = fx.fixture; const OUT = process.argv[2];
const MODO = process.env.MODO || '';
if (MODO === 'festival') {
  const v = fx.vote; v.mode = 'karaoke'; v.title = ''; v.max = 3;
  const canc = [['Bésame mucho', 'Consuelo Velázquez'], ['Cielito lindo', 'Quirino Mendoza'], ['La bamba', 'Tradicional']];
  v.players.forEach((p, i) => { p.thing = canc[i][0] + ' · ' + canc[i][1]; p.done = i < 2; });
  const on = v.players[2]; on.votes = {}; on.voters = {};
  Object.assign(v, { phase: 'voting', open: on.id, onstage: on.id, openUntil: 0, sample: null, rank: [], revealed: 0, final: null, winner: null, signup: false, last: v.players[1].id });
}
if (MODO === 'desafio') {
  const d = fx.desafio;
  Object.assign(d, { phase: 'question', team: [d.player], lostAt: 0, out: '', stageBy: [d.player, null, null], prizes: ['Premio 1', 'Premio 2', 'Premio 3'], step: 6, chosen: null, hidden: [], outcome: null,
    used: { fifty: true, audience: false, phone: false, swap: false }, phoneWait: false, qid: 1, shownAt: Date.now(), open: true, crowd: { ans: {}, solved: {}, winner: null }, rankShow: false, gen: 1,
    q: { text: '¿Cuál es el planeta más grande del sistema solar?', options: ['Urano', 'Saturno', 'Neptuno', 'Júpiter'], correct: 3, level: 'm' } });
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
  for (const st of (process.env.STAGES || 'bingo').split(',')) {
    await srv.admin.post('/api/stage', { show: st });
    await cap(MODO + '-tablero-' + st, '#/tablero', TV, false, 1);
    await cap(MODO + '-cel-' + st, '#/jugar', CEL, true, 3);
  }
  await b.close(); await srv.stop();
})().catch((e) => { console.error(e); process.exit(1); });
