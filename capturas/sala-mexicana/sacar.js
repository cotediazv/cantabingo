// Capturas reales de los juegos de la sala mexicana (Cote, 31 dic, por Duet: «Muéstrame un poco cómo se juega, en qué
// consiste» y «cómo se ven los cartones, todo real, cómo se ven las pantallas, cómo se ve la pantalla del GC»).
// Copia local de prueba: servidor propio con datos temporales y público virtual (simulador.js y simulador-mx.js). No toca
// el sitio publicado. De cada juego: la tele (1920x1080), el celular de una persona del público (390x844) y el GC de OBS
// (1920x1080; el GC es transparente: aquí va sobre gris oscuro para que se vea), en los momentos de entrar, jugar y ganar.
// Uso: node capturas/sala-mexicana/sacar.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startServer, sleep } = require('../../test/helpers');

const OUT = __dirname;
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f));
const lista = [];
let srv; let browser; let sid; let tv; let gc; let cel; let tok;
const TV = { width: 1920, height: 1080 };
const CEL = { width: 390, height: 844 };

async function abrir(size, scale, hashUrl, { gris = false } = {}) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: scale });
  await ctx.addInitScript(({ adminToken, gris: g }) => {
    try { if (!sessionStorage.getItem('ya')) { localStorage.clear(); if (adminToken) localStorage.setItem('adminToken', adminToken); sessionStorage.setItem('ya', '1'); } } catch { /* nada */ }
    document.addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = `#kids-ad,#phone-howto{display:none!important}${g ? 'html,body{background:#2b2b30!important}' : ''}`;
      document.head.appendChild(st);
    });
  }, { adminToken: hashUrl.admin ? srv.adminToken() : '', gris });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(`${srv.url}/${hashUrl.h}`);
  await p.waitForTimeout(2500);
  return p;
}
const n2 = (i) => String(i).padStart(2, '0');
let num = 0;
// Saca la foto de la tele, el celular y el GC en el mismo momento
async function momento(juego, clave, que, { tele = true, celular = true, gcOn = true, cerca } = {}) {
  num += 1;
  const base = `${juego.n}-${n2(num)}-${clave}`;
  await sleep(1800);
  const shots = [];
  if (tele) shots.push([tv, `${base}-tele.png`, 'Tele (1920x1080)', true]);
  if (gcOn) shots.push([gc, `${base}-gc.png`, 'GC de OBS (sobre gris)', true]);
  if (celular) shots.push([cel, `${base}-celular.png`, 'Celular del público', false]);
  for (const [p, f, donde, fixed] of shots) {
    await p.screenshot({ path: path.join(OUT, f), fullPage: !fixed });
    lista.push({ archivo: f, juego: juego.t, momento: que, pantalla: donde });
    console.log('✔', f);
  }
  if (cerca) {
    const el = await cel.$(cerca);
    if (el) {
      const f = `${base}-carton-de-cerca.png`;
      await el.screenshot({ path: path.join(OUT, f) });
      lista.push({ archivo: f, juego: juego.t, momento: que, pantalla: 'Cartón del celular, de cerca' });
      console.log('✔', f);
    }
  }
}
const A = () => srv.admin;
const elegir = async (game) => { await A().post('/api/gamedraw/mode', { how: 'manual' }); await A().post('/api/gamedraw/free', { game }); };

(async () => {
  srv = await startServer({ port: 3312, env: { GLOSA_TEST_URL: 'http://127.0.0.1:9/glosa', KARAOKE_FORMS: '0' } });
  browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  try {
    // ---------- La sala: Frida, «Temática mexicana», con público virtual ----------
    const project = await A().post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 200, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    ({ id: sid } = await A().post(`/api/projects/${project.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns: ['linea'], tematica: 'mexicana' }));
    await A().post('/api/stage', { show: 'bingo' });
    tv = await abrir(TV, 1, { h: '#/tablero' });
    gc = await abrir(TV, 1, { h: '#/escena' }, { gris: true });
    cel = await abrir(CEL, 2, { h: `#/jugar/${sid}` });

    // ===== 1. Lotería Enchilada (el bingo con cartas de lotería) =====
    const J1 = { n: '1-loteria', t: 'Lotería Enchilada' };
    await momento(J1, 'entrar-al-celular', 'Entrar: la persona escanea el QR y escribe su nombre', { tele: true, gcOn: true });
    // la persona entra desde el celular, como en la sala
    await cel.fill('input[name=name], #j-name, input[placeholder*="ombre"]', 'VALENTINA').catch(() => {});
    const inputs = await cel.$$('input[type=text], input:not([type])');
    if (inputs.length >= 2) { await inputs[0].fill('VALENTINA'); await inputs[1].fill('ROJAS CAMPOS'); }
    const sel = await cel.$('select');
    if (sel) { const ops = await sel.$$eval('option', (o) => o.map((x) => x.value).filter(Boolean)); if (ops.length) await sel.selectOption(ops[0]); }
    await cel.click('button[type=submit], form button').catch(() => {});
    await cel.waitForTimeout(2500);
    tok = await cel.evaluate((s) => localStorage.getItem(`tok_${s}`), sid);
    if (!tok) throw new Error('El celular no pudo entrar a la sala');
    await A().post('/api/sim/start', { sid, n: 60 });
    await sleep(3000);
    await A().post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
    await sleep(9000); // pasa el aviso de la figura
    await momento(J1, 'carton-listo', 'Entrar: ya tiene su cartón y espera la primera carta', { cerca: '.card, .carton, .bingo-card' });
    // Las primeras cartas (ninguna de su primera fila)
    const yo = await srv.ok('POST', `/api/sessions/${sid}/join`, { token: tok });
    const cells = yo.cards[0].cells;
    const fila = cells.slice(0, 5).filter((x) => x);
    const primeras = []; for (let k = 1; primeras.length < 8 && k < 400; k++) { const v = ((k * 37) % 75) + 1; if (!cells.includes(v) && !primeras.includes(v)) primeras.push(v); }
    for (const v of primeras.slice(0, 5)) { await A().post(`/api/sessions/${sid}/host/draw`, { value: v }); await sleep(700); }
    await momento(J1, 'cantando-cartas', 'Jugar: se canta cada carta; sale grande en la tele y en el celular', { cerca: '.card, .carton, .bingo-card' });
    for (const v of primeras.slice(5)) { await A().post(`/api/sessions/${sid}/host/draw`, { value: v }); await sleep(700); }
    await A().post(`/api/sessions/${sid}/host/publico`);
    for (const v of fila.slice(0, 4)) { await A().post(`/api/sessions/${sid}/host/draw`, { value: v }); await sleep(700); }
    await srv.ok('POST', `/api/sessions/${sid}/sync`, { token: tok });
    await momento(J1, 'le-falta-una', 'Jugar: a la persona le falta una carta para la línea', { cerca: '.card, .carton, .bingo-card' });
    await A().post(`/api/sessions/${sid}/host/draw`, { value: fila[4] });
    await srv.ok('POST', `/api/sessions/${sid}/sync`, { token: tok });
    await sleep(1500);
    await momento(J1, 'bingo', 'Ganar: completó la línea y sale en pantalla para que el animador lo confirme', { cerca: '.card, .carton, .bingo-card' });
    if ((await A().call('POST', `/api/sessions/${sid}/host/confirmwin`)).status === 400) { // más de un cartón completó la línea a la vez
      await momento(J1, 'empate', 'Ganar: más de un cartón cantó a la vez; se desempata por sorteo');
      await A().post(`/api/sessions/${sid}/host/final`, { keep: 1 });
      await sleep(8000);
      await momento(J1, 'desempate', 'Ganar: el sorteo del desempate');
      const r = await A().call('POST', `/api/sessions/${sid}/host/confirmwin`);
      console.log('confirmar tras desempate:', r.status);
    }
    await momento(J1, 'ganador-confirmado', 'Ganar: el animador confirma al ganador (festejo en el GC)');

    // ===== 2. El Rosko de Frida =====
    const J2 = { n: '2-rosko-frida', t: 'El Rosko de Frida' };
    await elegir('roskofrida');
    const sim = await A().get('/api/sim/protagonista').catch(() => null);
    const nombres = ['CAMILA ORTIZ', 'JAVIER SOTO', 'VALENTINA ROJAS CAMPOS'];
    void sim;
    const { id: wid } = await A().post('/api/wheels', { frida: true, players: nombres, seconds: 120 });
    await A().post('/api/stage', { show: 'rueda' });
    await momento(J2, 'rosko-cargado', 'Entrar: los 3 concursantes sorteados y las letras F-R-I-D-A');
    const act = (action, b = {}) => A().post(`/api/wheels/${wid}/act`, { action, ...b });
    const W = () => A().get(`/api/wheels/${wid}`);
    await act('start');
    await sleep(4000);
    await momento(J2, 'pregunta', 'Jugar: el animador lee la definición; en las mesas se contesta la Trivia en el celular');
    await act('hit'); await act('start'); await act('hit'); await act('start');
    await momento(J2, 'avanza', 'Jugar: cada correcta se pinta verde en la rueda');
    await act('miss'); // pasa el turno
    // los demás juegan (el segundo 2 correctas, el tercero 4)
    for (const hits of [2, 4]) {
      for (let k = 0; k < 5; k++) { if ((await W()).rankDue) await act('rank'); await act('start'); await sleep(300); if (k < hits) await act('hit'); else { await act('miss'); break; } }
    }
    for (let i = 0; i < 12; i++) { const w = await W(); if (w.finished || w.extra) break; if (w.rankDue) await act('rank'); await act('start'); await sleep(300); await act('miss'); }
    let w = await W();
    if (w.extra) { await momento(J2, 'pregunta-extra', 'Jugar: empate, pregunta extra'); while ((w = await W()).extra && !w.finished) await act('xhit'); }
    await sleep(1500);
    await momento(J2, 'ganador', 'Ganar: gana quien tiene más correctas');
    if ((await W()).rankDue) { await act('rank'); await sleep(9000); await momento(J2, 'ranking-trivia', 'Ganar: ranking y ganador de la Trivia de las mesas'); }

    // ===== 3. Festival del Despecho =====
    const J3 = { n: '3-despecho', t: 'Festival del Despecho' };
    await elegir('despecho');
    const vh = (action, b = {}) => A().post('/api/vote/host', { action, ...b });
    await vh('max', { max: 3 });
    await vh('signup', { on: true });
    await sleep(2500);
    await momento(J3, 'inscripcion', 'Entrar: inscripción; cada uno elige su canción de la lista en el celular');
    // la persona del celular elige su canción en la lista
    const pick = await cel.$('#pv-pick');
    if (pick) { await pick.selectOption({ index: 1 }); await cel.waitForTimeout(500); await momento(J3, 'elige-cancion', 'Entrar: elige su canción de despecho de la lista', { tele: false, gcOn: false }); await cel.click('#pv-pick ~ button, form button[type=submit], form button').catch(() => {}); }
    await sleep(25000); // el público virtual se inscribe
    let v = await A().get('/api/vote/host');
    console.log('inscritos:', v.players.length);
    await vh('signup', { on: false });
    if (v.players.length > 3) { await vh('draw'); await sleep(1500); await momento(J3, 'sorteo', 'Entrar: tómbola con los que cantan'); await sleep(9000); }
    v = await A().get('/api/vote/host');
    for (let i = 0; i < v.players.length; i++) {
      const p = (await A().get('/api/vote/host')).players.find((x) => !x.done);
      if (!p) break;
      await vh('present', { id: p.id });
      if (i === 0) await momento(J3, 'sube-a-cantar', 'Jugar: sube a cantar; su nombre y su canción en pantalla');
      await vh('open', { id: p.id });
      await srv.ok('POST', '/api/vote/cast', { sid, token: tok, value: 8 }).catch(() => {});
      await sleep(i === 0 ? 9000 : 6000);
      if (i === 0) await momento(J3, 'votando', 'Jugar: mientras canta, el público pone nota del 1 al 10');
      await vh('close');
      if (i === 0) { await sleep(1000); await momento(J3, 'notas', 'Jugar: al terminar salen 5 notas del público'); }
      await sleep(8500);
    }
    await vh('results');
    await momento(J3, 'resultados', 'Ganar: resultados, del último lugar hacia arriba');
    v = await A().get('/api/vote/host');
    for (let i = 0; i < 30 && (await A().get('/api/vote/host')).next; i++) { await vh('reveal'); await sleep(800); }
    await vh('final');
    await momento(J3, 'final', 'Ganar: los dos finalistas, con redoble');
    await sleep(3000);
    await vh('winner');
    await momento(J3, 'ganador', 'Ganar: el ganador del Festival del Despecho (festejo en el GC)');

    // ===== 4. La Hora de la Verdad =====
    const J4 = { n: '4-hora-de-la-verdad', t: 'La Hora de la Verdad' };
    await elegir('verdad');
    const hh = (action, b = {}) => A().post('/api/verdad/host', { action, ...b });
    await hh('signup', { on: true });
    await sleep(2500);
    await momento(J4, 'inscripcion', 'Entrar: inscripción desde el celular');
    await srv.ok('POST', '/api/verdad/join', { sid, token: tok }).catch(() => {});
    await sleep(20000);
    await hh('signup', { on: false });
    let st = await hh('draw').catch(() => null);
    if (st && st.drawRoll) { await sleep(1200); await momento(J4, 'sorteo', 'Entrar: tómbola entre los inscritos'); await sleep(st.drawRoll.ms); }
    st = await hh('present');
    await momento(J4, 'sube', 'Jugar: sube la persona sorteada');
    st = await hh('ask');
    await momento(J4, 'pregunta', 'Jugar: la pregunta, grande en todas las pantallas');
    await hh('ask');
    st = await hh('open');
    const enEscena = st.cur && st.cur.name;
    if (enEscena !== 'VALENTINA ROJAS CAMPOS') await srv.ok('POST', '/api/verdad/vote', { sid, token: tok, value: 'si' }).catch(() => {});
    await sleep(12000);
    await momento(J4, 'votacion', 'Jugar: el público vota «Le creo» o «No le creo» en el celular');
    st = await hh('close');
    await sleep(1500);
    await momento(J4, 'resultado', `Ganar: resultado de la votación (${st.cur && st.cur.result === 'si' ? '«Le creo»: gana el premio' : 'según votó la sala'})`);
  } finally {
    await browser.close(); await srv.stop();
  }
  const md = ['# Capturas de la sala mexicana (Code 3)', '',
    'Copia local de prueba (main 48b42f1), sala de Frida con «Temática mexicana» y 60 personas virtuales. No se tocó el sitio publicado.',
    'Tele a 1920x1080, celular a 390x844 y GC de OBS a 1920x1080 (el GC es transparente: va sobre gris para que se vea).',
    'Se vuelven a sacar con `node capturas/sala-mexicana/sacar.js`.', '',
    '| Archivo | Juego | Momento | Pantalla |', '|---|---|---|---|',
    ...lista.map((x) => `| [${x.archivo}](${x.archivo}) | ${x.juego} | ${x.momento} | ${x.pantalla} |`)];
  fs.writeFileSync(path.join(OUT, 'LEEME.md'), md.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, 'lista.json'), JSON.stringify(lista, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
