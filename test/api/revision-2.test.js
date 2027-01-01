/* global document, innerHeight */
// Revisión 2 de la sala mexicana (2 ene): una segunda revisión jugó todo (la sala mexicana, El Rosko y Las 500 Millas) en el tablero,
// el GC de OBS, el celular del animador y el del público, y encontró nombres cortados, ganadores sobre la gente de la cámara,
// textos incoherentes, fondos negros y momentos sin sonido. Lo que se arregló queda probado aquí. La parte con navegador se salta
// si no hay uno (p. ej. en GitHub).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { startServer, sleep, ROOT } = require('../helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const lanzar = async () => {
  if (!chromium) return null;
  try { return await chromium.launch(); } catch (e) {
    try { return await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { return null; }
  }
};

let srv = null;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

let abierta = null; // cada prueba con su sala (una sola abierta a la vez)
const salaMx = async (gente = [['MARÍA JOSÉ', 'GONZÁLEZ VALENZUELA'], ['JUAN PABLO', 'VALENZUELA SOTOMAYOR'], ['Ana', 'Pérez'], ['Beto', 'Soto'], ['Cata', 'Riquelme'], ['Pedro', 'Rojas'], ['Sofía', 'Muñoz'], ['Diego', 'Lagos']]) => {
  if (abierta) await srv.admin.post(`/api/sessions/${abierta}/host/close`).catch(() => {});
  const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'], tematica: 'mexicana' });
  abierta = s.id;
  const people = [];
  for (const [a, b] of gente) people.push(await srv.join(s.id, a, b));
  return { sid: s.id, pid: p.id, people };
};

test('1 y 10. Las 500 Millas: la tómbola de pilotos con los nombres enteros y sin revelarlos antes; orden de llegada, empate del público anunciado y sin «1.º del público» con 0 puntos', () => {
  const cu = read('public/carrera-ui.js');
  assert.match(cu, /const crRolling = \(st\) => !!\(st && st\.drawRoll && st\.drawRoll\.picks && st\.drawRoll\.picks\.length && snow\(\) < st\.drawRoll\.at \+ st\.drawRoll\.ms\);/);
  assert.match(cu, /<p class="cr-rc-name">\$\{crRolling\(st\) \? '<span class="cr-sortea">Sorteando…<\/span>'/, 'las tarjetas no dicen quién salió mientras gira la tómbola');
  assert.equal((cu.match(/const key = `(\$\{podGc \? 'pod:' : ''\})?\$\{crRolling\(st\) \? 'roll:' : ''\}/g) || []).length, 2, 'tablero y GC rehacen las tarjetas al terminar');
  assert.match(cu, /if \(!full && window\.fitOneLine\) window\.fitOneLine\(li, 10\);/, 'en el GC los nombres de la tómbola se achican');
  assert.match(cu, /const ordenLarga = \(st\) => \(st && st\.race > \(st\.first \|\| 1\) \? 'en el orden de llegada' : 'en el orden de la clasificación'\);/);
  assert.doesNotMatch(cu, /'¡Parrilla! Largan en el orden de la clasificación'|'<b>🚦<\/b> Parrilla · largan en el orden de la clasificación'/, 'ya no fijo en «clasificación»');
  assert.match(cu, /const sayOf = \(st\) => \(st\.dsp && st\.phase === 'lobby' \? dspSay\(st\) :/, 'el empate del público se anuncia en la pantalla');
  assert.match(cu, /window\.annHtml\('🤝 ¡Empate en el primer lugar del público!'/, 'y en «📣 Para anunciar» del panel');
  assert.match(cu, /me\.pos && me\.of > 1 && me\.pts > 0 \? ` · eres \$\{me\.pos\}\.º del público/);
});

test('2, 3 y 5. Ganadores en la franja del GC (Lotería, El objeto, el Despecho y La Corona), nunca la tarjeta grande sobre la gente', () => {
  assert.match(read('public/bingo-gc.js'), /const low = mx \|\| st\.winConfirmed \|\| sinceWin >= FULL_MS;/);
  const vu = read('public/vote-ui.js');
  assert.match(vu, /const big = celebrating && !document\.documentElement\.classList\.contains\('mx'\);/);
  assert.match(vu, /\$\('#vg-win'\)\.innerHTML = big \? winHTML\(st\) : '';/);
  assert.match(read('public/wheel-ui.js'), /const low = kind === 'obs' && !full && \(!!st\.frida \|\| sinceWin >= 6000\);/);
});

test('4. Inscritos del GC en columnas: cada columna con su ancho y el nombre largo se achica', () => {
  const tj = read('public/tema-juegos.css');
  assert.match(tj, /html\.t2 #vg \.vg-list:has\(> div:nth-child\(6\)\) \{ grid-template-columns: repeat\(2, minmax\(0, max-content\)\); \}/);
  assert.match(tj, /html\.t2 #vg \.vg-list:has\(> div:nth-child\(6\)\) p b \{ flex: 0 1 auto; min-width: 0; overflow: hidden;/);
  assert.match(read('public/vote-ui.js'), /#vg \.vg-list > div:nth-child\(n\+2\) p > b'\)\.forEach\(\(el\) => window\.fitOneLine\(el\)\)/);
});

test('6, 7, 8, 9 y 19. Coherencia: «Canta y Gana» en el QR grande del tablero, QR en la inscripción de La Hora de la Verdad, dibujos propios en la votación, instrucciones y botón de la Lotería', () => {
  assert.match(read('public/bingo-gc.js'), /const salaLot = window\.salaLot = \(st\) =>/);
  assert.match(read('public/board-full.js'), /<b class="gc-big-title">\$\{esc\(window\.salaLot \? window\.salaLot\(st\) : st\.name\)\}<\/b>/);
  assert.match(read('public/verdad-ui.js'), /const qrGC = s\.cands && !s\.win \? '' : `<div class="vg-qr">\$\{qr\(joinUrl\(\)\)\}<b>Escanea el código QR con tu celular<\/b><\/div>`;/);
  const GI = {}; vm.runInNewContext(read('public/gameintro.js'), GI);
  const mx = GI.GAME_INTRO.slides('Frida', true);
  assert.equal(mx.find((x) => x.key === 'bingo').art, 'loteria');
  const lot = GI.GAME_INTRO.art('loteria');
  for (const l of ['>T<', '>A<', '>C<', '>O<', 'img/loteria/21.webp', '¡Lotería!']) assert.ok(lot.includes(l), `la Lotería con su cartón T A C O y una lámina (${l})`);
  assert.ok(!/>42</.test(lot) && !/>N</.test(lot), 'sin la bolita «N 42» del bingo');
  const crn = GI.GAME_INTRO.art('roskofrida');
  assert.ok(crn.includes('img/corona-frida.webp'), 'La Corona con su corona de flores');
  assert.deepEqual([...crn.matchAll(/>([A-Z])<\/text>/g)].map((m) => m[1]), ['F', 'R', 'I', 'D', 'A']);
  assert.match(GI.GAME_INTRO.art('rosco'), />M<\/text>/, 'El Rosko normal sigue igual');
  for (const f of ['public/gamevote-ui.js', 'public/pv.html']) assert.match(read(f), /art\(sl\.art \|\| sl\.key\)/, f);
  const app = read('public/app.js');
  assert.match(app, /if \(\$\('#bingo-howto'\)\) \$\('#bingo-howto'\)\.outerHTML = window\.readAloud\(temaMx\(st\) \? window\.LOTERIA\.NOMBRE : 'Bingo', BINGO_HOWTO\);/);
  assert.doesNotMatch(app, /\$\{window\.readAloud\('Bingo', BINGO_HOWTO\)\}/, 'ya no parte diciendo «Instrucciones · Bingo»');
  assert.match(app, /temaMx\(st\) \? '🃏 Sacar carta' : 'Generar un número'/);
  assert.match(read('public/cc.html'), /btn\(mxSt\(st\) \? '🃏 Sacar carta' : 'Generar un número'/);
  assert.match(app, /if \(won > 0 && won > shownWon && !st\.winConfirmed\) \[60, 600, 1400\]\.forEach\(\(ms\) => setTimeout\(verGanador, ms\)\);/); // (revisión 3: queda bajo lo fijo de arriba, ver revision-3.test.js)
});

test('11. El objeto y el Despecho: el número de cada uno es el orden en que salió en el sorteo y no cambia', async () => {
  const { sid, people } = await salaMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
  await srv.admin.post('/api/vote/host', { action: 'max', max: 3 });
  await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
  for (const g of people.slice(0, 6)) await srv.ok('POST', '/api/vote/join', { sid, token: g.token, thing: 'Un zapato' });
  await srv.admin.post('/api/vote/host', { action: 'signup', on: false });
  let v = await srv.admin.post('/api/vote/host', { action: 'draw' });
  const picks = v.drawRoll.picks;
  assert.deepEqual(v.players.map((p) => p.name), picks, 'los participantes quedan en el orden de la tómbola');
  assert.deepEqual(v.players.map((p) => p.no), [1, 2, 3], 'y su número es ese orden');
  await sleep(v.drawRoll.ms + 100);
  await srv.admin.post('/api/vote/host', { action: 'remove', id: v.players[0].id });
  v = await srv.admin.get('/api/vote/host');
  assert.deepEqual(v.players.map((p) => p.no), [2, 3], 'si sale uno, los demás no cambian de número');
  await srv.admin.post('/api/vote/host', { action: 'reset' });
});

test('12. Festival del Despecho con 1 inscrito: termina con ese participante de ganador', async () => {
  const { sid, people } = await salaMx();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'despecho' });
  await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
  await srv.ok('POST', '/api/vote/join', { sid, token: people[0].token, song: 'Te quiero tanto', artist: 'Ana Gabriel' });
  await srv.admin.post('/api/vote/host', { action: 'signup', on: false });
  let v = await srv.admin.get('/api/vote/host');
  const id = v.players[0].id;
  await srv.admin.post('/api/vote/host', { action: 'open', id });
  for (const g of people.slice(4)) await srv.ok('POST', '/api/vote/cast', { sid, token: g.token, value: 8, id });
  await srv.admin.post('/api/vote/host', { action: 'close' });
  v = await srv.admin.post('/api/vote/host', { action: 'results' });
  assert.equal(v.phase, 'winner', 'no queda trabado pidiendo 2 participantes');
  assert.equal(v.winner.name, 'MARÍA JOSÉ GONZÁLEZ VALENZUELA');
  assert.equal(v.winner.score, 8);
  assert.match(read('public/vote-ui.js'), /st\.players\.length === 1 && st\.players\[0\]\.done\) step = '<p class="muted">Participó solo 1: gana el concurso\.<\/p><button class="primary big paso" data-act="results">🏆 Dar a conocer al ganador<\/button>'/);
  assert.match(read('public/cc.html'), /st\.players\.length === 1 && st\.players\[0\]\.done\) o \+= '<p class="muted">Participó solo 1: gana el concurso\.<\/p>' \+ btn\('🏆 Dar a conocer al ganador'/);
  assert.equal((await srv.admin.call('POST', '/api/vote/host', { action: 'reset' })).status, 200);
  assert.equal((await srv.admin.call('POST', '/api/vote/host', { action: 'results' })).status, 400, 'sin nadie inscrito, sigue sin poder');
});

test('13, 14, 15, 16, 17 y 18. Diseño: el aviso de KRB Kids nunca tapa, nada bajo el QR de la esquina, fondos mexicanos, «¡LOTERÍA!» al centro, el reloj de las notas y la Lotería entera en el celular', () => {
  const app = read('public/app.js');
  assert.match(app, /if \(!b \|\| b\.fuerte > 0\) \{ clearTimeout\(retry\); retry = setTimeout\(show, 30000\); return; \}/, 'si tapara algo, no sale');
  assert.match(app, /if \(content\(el\)\.some\(\(c\) => \(c\.k > 1 \|\| !dentro\(r\.left, r\.top, r\.width, r\.height, c\)\) &&/, 'y si la pantalla cambia y queda algo debajo, se va (revisión 3: también el borde de un recuadro)');
  const mx = read('public/tema-mexicana.css');
  assert.match(mx, /html\.mx\.t2 body\.full #pw \.win-card \{ max-width: calc\(100vw - 56vh\);/);
  assert.match(mx, /html\.mx\.t2 body\.full \.pw-rankwrap \{ box-sizing: border-box; padding: 6\.6vh 28vh 8\.4vh 3vh; \}/);
  for (const sel of ['html.mx.t2 #vf .bwin {', 'html.mx.t2 #vg .vk-card {', 'html.mx.t2 #capa .cp-cur i, html.mx.t2 #capa .cp-cur i:nth-child(n) {', 'html.mx.t2 #kf .kf-now {', 'html.mx.t2 body.full .pw-rankwrap {', 'html.mx.t2 #gv .gv-art {']) assert.ok(mx.includes(sel), `fondo mexicano: ${sel}`);
  assert.match(mx, /html\.mx\.t2 #fb \.bwin-title \{ display: block; max-width: 100%; white-space: nowrap; font-size: min\(30vh, 13\.6vw\); text-align: center; \}/);
  assert.match(read('public/vote-ui.js'), /<small>Notas en pantalla<\/small><b class="v-notas"/);
  assert.doesNotMatch(read('public/vote-ui.js'), /<small>Notas<\/small><b>8 s<\/b>/);
  assert.match(read('vote.js'), /sampleUntil: sampleOn\(s\) \? s\.sample\.at \+ SAMPLE_MS : 0,/);
  assert.match(mx, /body\.mx-uno\[data-view="jugar"\] \.card-gana \.grid5 \{ max-width: calc\(\(100vh - 470px\) \* \.7317 \+ 15px\); \}/);
});

test('20. Sonidos nuevos (hechos con sfx, en el tablero y el GC una vez cada uno, nada con ?mudo=1)', () => {
  const app = read('public/app.js');
  for (const s of ['abre', 'cierra', 'entrada', 'resultados']) assert.match(app, new RegExp(`\\n    ${s}: \\(\\) => \\{`), `sonido «${s}» en sfx`);
  assert.match(app, /if \(now\.ok && !was\.ok\) \{ sfx\.played\.push\('tada'\); sfx\.play\('tada'\); return; \}/, 'confirmar ganador de la Lotería');
  const vu = read('public/vote-ui.js');
  assert.match(vu, /const x = now\.insc && !was\.insc \? 'abre' : now\.sube && now\.sube !== was\.sube \? 'entrada' : now\.res && !was\.res \? 'resultados' : '';/, 'abrir inscripciones, Iniciar participante y «Ya vienen los resultados»');
  const rf = read('public/raffle-ui.js');
  assert.match(rf, /if \(on && \(was === false \|\| \(was === null && st\.signupAt && st\.now - st\.signupAt < 4000\)\)\) play\('abre'\);/, 'La Corona y El Rosko: abrir inscripciones (también si la pantalla recién pasó al sorteo)');
  assert.match(rf, /if \(!on && end\) \{ const early = end - Date\.now\(\) > 700; end = 0; clearTimeout\(t\); if \(early\) play\('cierra'\); \}/, 'cerrarlas antes');
  assert.match(rf, /if \(left <= 0\) \{ end = 0; play\('alarm'\); return; \}/, 'y su reloj, con las bocinas al agotarse');
  assert.match(read('public/verdad-ui.js'), /if \(now\.insc && was && !was\.insc\) play\('abre'\);/);
  assert.match(read('public/carrera-ui.js'), /const x = on \? 'abre' : 'cierra'; sfx\.played\.push\(x\); sfx\.play\(x\);/);
  const gv = read('public/gamevote-ui.js');
  assert.match(gv, /if \(left <= 0\) \{ vEnd = 0; sfx\.played\.push\('chime'\); sfx\.play\('chime'\); return; \}/, 'los 30 s de la votación');
  assert.match(gv, /sfx\.aqui\(kind === 'full'\)/);
  assert.match(read('public/wheel-ui.js'), /else if \(now\.rk && !was\.rk\) \{ sfx\.played\.push\('resultados'\); sfx\.play\('resultados'\); \}/, 'el ranking de la Trivia');
});

test('con navegador: la Lotería en el GC con el ganador abajo, «Canta y Gana» en el tablero, inscritos en columnas sin pisarse y el celular de 360x740 sin bajar', async (t) => {
  const br = await lanzar();
  if (!br) { t.skip('sin navegador'); return; }
  try {
    const { sid, people } = await salaMx([['MARÍA FERNANDA JOSÉ', 'GONZÁLEZ VALENZUELA RÍOS'], ['JUAN PABLO ANDRÉS', 'VALENZUELA SOTOMAYOR'], ['Ana', 'Pérez'], ['CATALINA ISIDORA', 'FERNÁNDEZ RIQUELME'], ['Beto', 'Soto'], ['Pedro', 'Rojas']]);
    const mk = async (hash, vp = { width: 1280, height: 720 }, tok) => {
      const c = await br.newContext({ viewport: vp }); const pg = await c.newPage();
      if (tok) { await pg.goto(`${srv.url}/krb-stage.svg`); await pg.evaluate(([k, v]) => localStorage.setItem(k, v), [`tok_${sid}`, tok]); }
      await pg.goto(`${srv.url}/?mudo=1#/${hash}`); return pg;
    };
    // QR grande: «Canta y Gana» también en el tablero
    await srv.admin.post('/api/stage', { show: 'bingo' });
    await srv.admin.post(`/api/sessions/${sid}/host/bigqr`, { on: true });
    const tab = await mk('tablero'); const gc = await mk('escena');
    await sleep(2500);
    assert.equal(await tab.evaluate(() => (document.querySelector('#fb .gc-big-title') || {}).textContent), 'Canta y Gana');
    assert.equal(await gc.evaluate(() => (document.querySelector('#gc .gc-big-title') || {}).textContent), 'Canta y Gana');
    // Lotería: el ganador en el cartel de abajo del GC, entero
    await srv.admin.post(`/api/sessions/${sid}/host/bigqr`, { on: false });
    await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['lleno'] });
    const live = srv.sse(`/api/sessions/${sid}/events?token=${people[0].token}`); await live.next();
    const cel = await mk(`jugar/${sid}`, { width: 360, height: 740 }, people[0].token);
    for (const v of people[0].cards[0].cells) { const r = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: v }); if (r.status === 409) { await srv.admin.post(`/api/sessions/${sid}/host/publico`); await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v }); } }
    await sleep(2500);
    const g = await gc.evaluate(() => { const b = document.querySelector('#gc .gc-winlow > b'); const w = document.querySelector('#gc .gc-winlow'); return { big: !!document.querySelector('#gc .bwin'), top: w ? w.getBoundingClientRect().top : 0, h: innerHeight, entero: b ? b.scrollWidth <= b.clientWidth + 1 : false }; });
    assert.equal(g.big, false, 'sin la tarjeta grande al centro');
    assert.ok(g.top > g.h * 0.6, `el cartel del ganador abajo (top ${g.top} de ${g.h})`);
    assert.ok(g.entero, 'el nombre entero');
    const alto = await cel.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
    assert.ok(alto[0] <= alto[1] + 1, `la Lotería cabe en el celular de 360x740 (alto ${alto[0]})`);
    live.close();
    // Inscritos en dos columnas: el nombre largo no pisa la columna de al lado
    await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
    await srv.admin.post('/api/vote/host', { action: 'max', max: 3 });
    await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
    for (const p of people) await srv.ok('POST', '/api/vote/join', { sid, token: p.token, thing: 'Un zapato' });
    await sleep(3000);
    const cols = await gc.evaluate(() => [...document.querySelectorAll('#vg .vg-list > div')].map((d) => { const b = d.querySelector('b'); return { dr: d.getBoundingClientRect().right, br: b.getBoundingClientRect().right, entero: b.scrollWidth <= b.clientWidth + 1 }; }));
    assert.equal(cols.length, 6);
    for (const c of cols) { assert.ok(c.br <= c.dr + 1, 'cada nombre dentro de su columna'); assert.ok(c.entero, 'y entero'); }
    await srv.admin.post('/api/vote/host', { action: 'reset' });
  } finally { await br.close(); }
});
