/* global document, innerHeight, innerWidth, getComputedStyle, requestAnimationFrame, window */
// Revisión 3 de la sala mexicana (3 ene): una tercera revisión jugó todo con celulares simulados (sobre 6325b94f) y encontró
// puntos B a J. Regla de Cote para el GC (1 ene): «ya no más sobre las cabezas… si tengo una cámara mostrando personas, no le
// podéis poner un nombre encima»: nombres y ganadores abajo, en la franja. Lo arreglado queda probado aquí; la parte con
// navegador se salta si no hay uno (p. ej. en GitHub).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ROOT } = require('../helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const lanzar = async () => {
  if (!chromium) return null;
  try { return await chromium.launch(); } catch (e) {
    for (const p of [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].filter(Boolean)) {
      try { return await chromium.launch({ executablePath: p }); } catch (e2) { /* el siguiente */ }
    }
    return null;
  }
};

let srv = null;
before(async () => { srv = await startServer({ env: { ROSKO_AVISO_MS: '300', CORONA_FULL_MS: '300', CORONA_TERCERO_MS: '300', CORONA_RESULT_MS: '100' } }); });
after(async () => { await srv.stop(); });

let abierta = null;
const salaMx = async () => {
  if (abierta) await srv.admin.post(`/api/sessions/${abierta}/host/close`).catch(() => {});
  const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'], tematica: 'mexicana' });
  abierta = s.id;
  return s.id;
};
const act = (id, action, b = {}) => srv.admin.call('POST', `/api/wheels/${id}/act`, { action, ...b });

test('B. La Corona, empate con «Pregunta extra»: el GC mantiene la corona y el QR, con los nombres abajo', () => {
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /const crown = !st\.rank && \(full \|\| onGC \|\| !!res \|\| !!st\.extra\);/);
  assert.match(wu, /const qrBox = crown \|\| full \? `<div class="crn-qr">/, 'el QR va con la corona');
  assert.match(wu, /if \(st\.extra\) qbox = `<div class="crn-q">/, 'la pregunta extra, en el cuadro de la pregunta');
});

test('C. Lotería, panel: con un ganador nuevo, «¡HAY UN GANADOR!» y el nombre quedan a la vista, bajo «⋯ Opciones»', () => {
  const app = read('public/app.js');
  assert.match(app, /if \(won > 0 && won > shownWon && !st\.winConfirmed\) \[60, 600, 1400\]\.forEach\(\(ms\) => setTimeout\(verGanador, ms\)\);/);
  assert.doesNotMatch(app, /rp\.scrollIntoView\(\{ block: 'start', behavior: 'smooth' \}\)/, 'ya no sube de más');
  assert.match(app, /if \(\(pos === 'fixed' \|\| pos === 'sticky'\) && r\.bottom \+ 10 > top\) top = r\.bottom \+ 10;/, 'bajo lo fijo de arriba («⋯ Opciones» o el botón verde de la plataforma ancha)');
});

test('D. KRB Kids nunca tapa: cuentan los textos puestos con CSS («Van ») y el borde de los recuadros', () => {
  const app = read('public/app.js');
  assert.match(app, /const letras = !media && \[':before', ':after'\]\.some\(/, 'el «Van » de la Lotería cuenta como texto');
  assert.match(app, /if \(ok\(el\)\) add\(r, media \|\| letras \? 30 : 1\);/);
  assert.match(app, /const dentro = \(x, y, w, h, c\) => c\.k <= 1 && x >= c\.l \+ 12 && x \+ w <= c\.r - 12 && y >= c\.t \+ 12 && y \+ h <= c\.b - 12;/, 'sobre un recuadro, solo entero adentro');
  assert.match(app, /if \(!b \|\| b\.fuerte > 0\) \{ clearTimeout\(retry\); retry = setTimeout\(show, 30000\); return; \}/, 'si tapara algo, esa vez no sale (queda como estaba)');
  assert.match(read('public/tema-bingo.css'), /html\.t2 #fb \.fb-pill:nth-of-type\(3\)::before \{ content: "Van "; \}/, 'el «Van » sigue puesto con CSS');
});

test('E y F. GC: QR GRANDE y CARTELERA del GC Light abajo, en la franja; el QR grande de la Sala de juegos bajo los logos y sin «· SALA DE»', () => {
  const tl = read('public/tema-light.css');
  assert.match(tl, /html\.t2 #lg \.lg-qr \{ left: 5vh; right: 5vh; top: auto; bottom: 3\.5vh;[^}]*background: none; \}/);
  assert.match(tl, /html\.t2 #lg \.lg-week \{ --k: \.8; left: 5vh; right: 5vh; top: auto; bottom: 3\.5vh;/);
  assert.match(read('public/bingo-gc.js'), /<b class="gc-big-title"><small class="gc-big-kick">KRB Stage<\/small> Sala de juegos<\/b>/);
  assert.doesNotMatch(read('public/bingo-gc.js'), /class="gc-big-title">KRB Stage · Sala de juegos/);
  assert.match(read('public/tema-mexicana.css'), /html\.mx\.t2 body\.obs #gc \.gc-big-wrap \{ top: 16vh; bottom: 2\.4vh; \}/);
});

test('G. La Corona, tablero: al volver la Sala de juegos queda un solo QR', () => {
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /const salaMark = \(\) => document\.body\.classList\.toggle\('pw-sala', !!document\.querySelector\('#pw \.fb-idle'\)\);/);
  assert.match(wu, /const onWheel = \(s\) => \{ pintar\(s\); salaMark\(\); \};/);
  assert.match(read('public/styles.css'), /body\.full\.pw-sala #join-qr \{ display: none !important; \}/);
});

test('H. Papelitos con el ganador en el tablero: Lotería, El objeto, el Despecho y La Hora de la Verdad (sala mexicana)', () => {
  const mx = read('public/tema-mexicana.css');
  assert.match(mx, /html\.mx\.t2 #fb \.bwin \.confetti, html\.mx\.t2 #vf \.bwin \.confetti \{ display: block;/);
  assert.match(read('public/verdad-ui.js'), /<div class="bwin th-\$\{st\.venue\}"><div class="confetti">\$\{papel\(\)\}<\/div><div class="bwin-card">/);
  assert.match(read('public/vote-ui.js'), /<div class="bwin th-\$\{st\.venue\}"><div class="confetti">\$\{confetti\(\)\}<\/div>/, 'El objeto y el Despecho ya traían sus papelitos (escondidos)');
  assert.match(read('public/app.js'), /<div class="bwin th-\$\{st\.theme\} \$\{winners\.length > 3 \? 'many' : ''\}"><div class="confetti">/, 'la Lotería también');
});

test('I. Los monitos y conejos se van antes de que algo nuevo (como el ganador que entra creciendo) quede encima', () => {
  const cj = read('public/conejos.js');
  assert.match(cj, /function cambio\(\) \{ var t = Date\.now\(\); if \(t >= quietoHasta \+ 1500\) quietoHasta = t \+ 900; antesDeDibujar\(\); pronto\(120\); \}/);
  assert.match(cj, /if \(tapados\(wh\[0\], wh\[1\], ocupado\(wh\[0\], wh\[1\]\)\)\) quitarTodos\(true\);/, 'se van al tiro, sin desvanecerse');
  assert.match(cj, /return el\.checkVisibility\(\{ opacityProperty: true, visibilityProperty: true \}\) \|\| \(el\.checkVisibility\(\{ visibilityProperty: true \}\) && entrando\(el\)\);/, 'lo que entra transparente ya cuenta');
  assert.match(cj, /document\.addEventListener\('animationstart', empieza, true\);/);
});

test('J. Las 500 Millas: en la primera carrera que se corre (con cualquier número de pilotos) no dice «en el orden en que llegaron»', () => {
  const cu = read('public/carrera-ui.js');
  assert.match(cu, /: st\.race > \(st\.first \|\| 1\) \? '¡Largan en el orden en que llegaron!' :/);
  assert.match(cu, /st\.race > \(st\.first \|\| 1\) && st\.last && st\.last\.out != null \? gpTxt\(/);
  assert.doesNotMatch(cu, /st\.race > 1 \?/);
  assert.match(read('carrera.js'), /s\.race > \(s\.r0 \|\| 1\) \? '¡Largan en el orden en que llegaron!'/, 'el servidor ya lo hacía así');
});

test('J (API). Con 2 pilotos la primera carrera es la final: first = race', async () => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const toks = []; for (const n of ['ANA', 'BETO']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
  await host('inscribir', { on: true });
  for (const t of toks) await srv.ok('POST', '/api/carrera/vol', { sid, token: t });
  await host('inscribir', { on: false });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  st = await host('open');
  assert.equal(st.race, st.first, 'la primera que se corre');
  assert.ok(st.race > 1, 'y no es la 1 (por eso el texto miraba mal)');
  await host('new');
  await srv.admin.post(`/api/sessions/${sid}/host/close`).catch(() => {});
});

test('con navegador: B (la pregunta extra con la corona y el QR, nombres abajo), G (un solo QR), F (QR grande bajo los logos), E (QR GRANDE del GC Light abajo) e I (monitos)', async (t) => {
  const br = await lanzar();
  if (!br) { t.skip('sin navegador'); return; }
  try {
    const mk = async (hash, vp = { width: 1920, height: 1080 }) => { const c = await br.newContext({ viewport: vp }); const pg = await c.newPage(); await pg.goto(`${srv.url}/?mudo=1#/${hash}`); return pg; };
    await salaMx();
    // B: empate en correctas y en tiempo → pregunta extra
    const { id } = await srv.admin.post('/api/wheels', { frida: true, players: ['MARÍA FERNANDA JOSÉ GONZÁLEZ', 'JUAN PABLO ANDRÉS VALENZUELA'] });
    await srv.admin.post('/api/stage', { show: 'rueda' });
    for (let i = 0; i < 30; i++) {
      const w = await srv.admin.get(`/api/wheels/${id}`);
      if (w.finished || w.extra) break;
      if (w.aviso) { await sleep(150); continue; }
      if (w.rankDue) { await act(id, 'rank'); await act(id, 'rank'); continue; }
      if ((await act(id, 'start')).status >= 300) { await sleep(150); continue; }
      const c = w.players[w.turn];
      await act(id, c.status.includes('hit') ? 'miss' : 'hit');
      await sleep(150);
    }
    const w0 = await srv.admin.get(`/api/wheels/${id}`);
    assert.ok(w0.extra, 'hay pregunta extra');
    const gc = await mk('escena'); const tab = await mk('tablero');
    await sleep(3000);
    const b = await gc.evaluate(() => { const c = document.querySelector('#corona'); const ps = document.querySelector('#corona .crn-ps'); return { hay: !!c, off: c ? c.classList.contains('crn-off') : true, ring: !!document.querySelector('#corona .crn-ring'), qr: !!document.querySelector('#corona .crn-qr .qr, #corona .crn-qr img, #corona .crn-qr svg'), extra: !!document.querySelector('#corona .crn-q'), psTop: ps ? ps.getBoundingClientRect().top : 0, h: innerHeight }; });
    assert.ok(b.hay && !b.off && b.ring, 'la corona en el GC');
    assert.ok(b.qr, 'con el QR');
    assert.ok(b.extra, 'y la pregunta extra');
    assert.ok(b.psTop > b.h * 0.85, `los nombres abajo (top ${b.psTop} de ${b.h})`);
    // G: se resuelve el empate, gana, y después del público vuelve la Sala de juegos: un solo QR en el tablero
    for (let k = 0; k < 4; k++) { const w = await srv.admin.get(`/api/wheels/${id}`); if (!w.extra || w.winner) break; await act(id, k === 0 ? 'xhit' : 'xmiss'); }
    assert.ok((await srv.admin.get(`/api/wheels/${id}`)).winner, 'hay ganador');
    let r = await act(id, 'crowdwin'); for (let k = 0; k < 4 && r.status === 200 && !(r.body && (r.body.crowdWinner)); k++) r = await act(id, 'crowdwin');
    await sleep(8500);
    const qrs = await tab.evaluate(() => [...document.querySelectorAll('.qr')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden').length);
    const sala = await tab.evaluate(() => !!document.querySelector('#pw .fb-idle'));
    assert.ok(sala, 'vuelve la Sala de juegos al tablero');
    assert.equal(qrs, 1, 'con la Sala de juegos de vuelta, un solo QR en el tablero');
    await srv.admin.del(`/api/wheels/${id}`).catch(() => {});
    // F: QR grande de la Sala de juegos en el GC
    await srv.admin.post('/api/stage', { show: 'qr' });
    await gc.goto(`${srv.url}/?mudo=1#/escena`); await sleep(3500);
    const f = await gc.evaluate(() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const t = document.querySelector('#gc .gc-big-title'); return { vm: r('#venue-mark'), card: r('#gc .gc-big'), kick: !!document.querySelector('#gc .gc-big-kick'), txt: t ? t.innerText : '' }; });
    assert.ok(f.kick, '«KRB Stage» chico arriba');
    assert.ok(!/·/.test(f.txt), `sin el punto suelto (${f.txt})`);
    if (f.vm && f.card) assert.ok(f.vm.bottom <= f.card.top + 1, `los logos no se montan sobre el cartel (logos hasta ${f.vm.bottom}, cartel desde ${f.card.top})`);
    // E: QR GRANDE del GC Light de Frida (sin sala de juegos abierta): abajo, sin tapar a la gente ni quedar bajo los logos
    await srv.admin.post(`/api/sessions/${abierta}/host/close`).catch(() => {}); abierta = null;
    const lg = await mk('light-gc/frida');
    await sleep(2500);
    for (let k = 0; k < 3; k++) { await srv.admin.post('/api/light/stage', { local: 'frida', show: 'qr' }); await sleep(2500); if (await lg.evaluate(() => !!document.querySelector('#lg .lg-qr'))) break; }
    const e = await lg.evaluate(() => { const q = document.querySelector('#lg .lg-qr'); const v = document.querySelector('#venue-mark'); const r = q && q.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom, vmb: v ? v.getBoundingClientRect().bottom : 0, h: innerHeight } : null; });
    assert.ok(e, 'el QR GRANDE en el GC Light');
    assert.ok(e.top > e.h * 0.45, `abajo, en la franja (desde ${e.top} de ${e.h})`);
    assert.ok(e.bottom <= e.h, 'dentro de la pantalla');
    assert.ok(e.top > e.vmb, 'sin montarse con los logos');
    // I: un monito puesto y, encima, algo que entra transparente y chico (como la tarjeta del ganador): se va antes de dibujarse
    const c = await br.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await c.newPage();
    await pg.setContent(`<html><head><style>.kcj{position:fixed}@keyframes entra{from{transform:scale(.4);opacity:0}}.gana{position:fixed;left:40px;right:40px;top:60px;bottom:60px;background:#305;animation:entra .7s both}</style></head><body><p style="position:fixed;left:600px;top:20px;margin:0">Sala</p><script src="${srv.url}/conejos.js"></script></body></html>`);
    await pg.evaluate(() => window.krbConejos.on({ anim: false }));
    await sleep(2600);
    const antes = await pg.evaluate(() => document.querySelectorAll('.kcj').length);
    assert.ok(antes > 0, 'hay monitos puestos');
    const quedan = await pg.evaluate(() => new Promise((res) => { const d = document.createElement('div'); d.className = 'gana'; document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => res(document.querySelectorAll('.kcj').length))); }));
    assert.equal(quedan, 0, 'al primer cuadro ya no queda ninguno debajo');
  } finally { await br.close(); }
});
