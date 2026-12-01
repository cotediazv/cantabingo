// Capturas reales de la Sala para los flyers de «Noche de juegos» (Code 2, 1 dic). Datos fijos de las pruebas pasados al local.
// Uso: LOCAL=kennedy|tobalaba MODO=base|rosko|festival|desafio node capturar.js <carpeta>
const path = require('path');
const R = '/home/user/cantabingo';
const { startServer } = require(R + '/test/helpers');
const { chromium } = require('playwright');
const fx = JSON.parse(JSON.stringify(require(R + '/test/e2e/fixture.json')));
const LOCAL = process.env.LOCAL || 'kennedy', MODO = process.env.MODO || 'base';
const COL = { kennedy: '#47b8e6', tobalaba: '#e5413a', frida: '#e0338f' }[LOCAL];
for (const s of Object.values(fx.sessions)) { s.theme = LOCAL; s.name = 'Noche de juegos'; }
for (const p of Object.values(fx.projects)) { p.theme = LOCAL; p.name = 'Noche de juegos'; }
const { sid, phone } = fx.fixture; const OUT = process.argv[2];
if (MODO === 'rosko') {
  const L = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('');
  for (const w of Object.values(fx.wheels)) {
    const q0 = w.questions[0][0];
    w.letters = L; w.wonAt = null; w.turnPlayed = false; w.onScreen = false; w.rankShow = false;
    w.questions = w.players.map(() => L.map((ch) => Object.assign({}, q0, { letter: ch })));
    const pat = ['hit','hit','miss','hit','pass','hit','hit','hit','miss','hit','hit','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending','pending'];
    w.players[0] = Object.assign(w.players[0], { status: pat.slice(), current: 11, remainingMs: 74000 });
    w.questions[0][11] = { q: 'Con la M: Planeta conocido como el planeta rojo', a: 'Marte', cat: 'c', level: 'f' };
    w.crowd = w.crowd || {}; w.crowd.opts = w.crowd.opts || {}; w.crowd.opts['0:11'] = ['Mercurio', 'Marte', 'Saturno'];
    w.turn = 0; w.runningSince = null;
    w.players[1] = Object.assign(w.players[1], { status: ['hit','hit','hit','miss','hit','hit','pass','hit'].concat(Array(17).fill('pending')), current: 8, remainingMs: 96000 });
  }
}
if (MODO === 'festival') {
  const v = fx.vote; v.mode = 'karaoke'; v.title = ''; v.max = 3;
  const canc = [['Bésame mucho', 'Consuelo Velázquez'], ['Cielito lindo', 'Quirino Mendoza'], ['La bamba', 'Tradicional']];
  v.players.forEach((p, i) => { p.thing = canc[i][0] + ' · ' + canc[i][1]; p.done = i < 2; });
  const on = v.players[2]; on.votes = {}; on.voters = {};
  Object.assign(v, { phase: 'voting', open: on.id, onstage: on.id, openUntil: 0, sample: null, rank: [], revealed: 0, final: null, winner: null, signup: false, last: v.players[1].id });
}
if (MODO === 'signup') {
  const v = fx.vote; v.mode = 'karaoke'; v.title = ''; v.max = 3;
  v.players = v.players.slice(0, 1); v.players[0].thing = 'Bésame mucho · Consuelo Velázquez';
  Object.assign(v, { phase: 'voting', signup: true, signupUntil: Date.now() + 3600000, open: null, onstage: null, sample: null, rank: [], revealed: 0, final: null, winner: null });
}
if (MODO === 'objvoto') {
  const v = fx.vote; v.mode = 'objeto'; v.title = '';
  const ob = ['Un zapato de payaso', 'Una tetera con forma de gato', 'Un teléfono de disco'];
  v.players.forEach((p, i) => { p.thing = ob[i % 3]; p.done = i < 2; });
  const on = v.players[2] || v.players[0]; on.votes = {}; on.voters = {};
  Object.assign(v, { phase: 'voting', open: on.id, onstage: on.id, openUntil: Date.now() + 3600000, sample: null, rank: [], revealed: 0, final: null, winner: null, signup: false });
}
if (MODO === 'desafio') {
  const d = fx.desafio;
  Object.assign(d, { phase: 'question', team: [d.player], lostAt: 0, out: '', stageBy: [d.player, null, null], prizes: ['Premio 1', 'Premio 2', 'Premio 3'], step: 6, chosen: null, hidden: [], outcome: null,
    used: { fifty: true, audience: false, phone: false, swap: false }, phoneWait: false, qid: 1, shownAt: Date.now(), open: true, crowd: { ans: {}, solved: {}, winner: null }, rankShow: false, gen: 1,
    q: { text: '¿Cuál es el planeta más grande del sistema solar?', options: ['Urano', 'Saturno', 'Neptuno', 'Júpiter'], correct: 3, level: 'm' } });
}
(async () => {
  const srv = await startServer({ port: 3311, data: fx, env: { GLOSA_TEST_URL: 'http://127.0.0.1:9/glosa', AGENDA_NOW: '2026-12-03T20:30:00-03:00' } });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  async function cap(name, hash, size, tel, scale) {
    const ctx = await b.newContext({ viewport: size, deviceScaleFactor: scale });
    const p = await ctx.newPage();
    await p.addInitScript(({ tok, k, col }) => { try { localStorage.clear(); if (tok) localStorage.setItem(k, tok); } catch (e) {}
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#kids-ad,#phone-howto,#figsplash,.sound-btn,#sound-btn,button.snd{display:none!important} img.qr{background:' + col + '!important;object-position:-9999px 0!important} iframe,video{visibility:hidden!important}'; document.head.appendChild(st); }); }, { tok: tel ? phone.token : '', k: `tok_${sid}`, col: COL });
    await p.goto(`${srv.url}/${hash}`); await p.waitForTimeout(3500);
    await p.screenshot({ path: path.join(OUT, name + '.png') }); await ctx.close(); console.log('ok', name);
  }
  const TV = { width: 1920, height: 1080 }, CEL = { width: 390, height: 844 };
  const run = { base: [['bingo', 'tablero-bingo', 'cel-bingo'], ['voto', 'objeto-tablero', 'objeto-cel']], rosko: [['rueda', 'rosko-tablero', 'rosko-cel']], festival: [['voto', 'festival-tablero-voto', 'festival-cel-voto']], desafio: [['desafio', 'desafio-tablero-desafio', 'desafio-cel-desafio']], signup: [['voto', 'festival-tablero-signup', 'festival-cel-signup']], objvoto: [['voto', 'objeto-tablero-voto', 'objeto-cel-voto']] }[MODO];
  for (const [st, t, c] of run) {
    await srv.admin.post('/api/stage', { show: st });
    if (MODO === 'rosko') await srv.admin.post('/api/wheels/' + Object.keys(fx.wheels)[0] + '/act', { action: 'start' });
    await cap(t, '#/tablero', TV, false, 2);
    await cap(c, '#/jugar', CEL, true, 3);
  }
  await b.close(); await srv.stop();
})().catch((e) => { console.error(e); process.exit(1); });
