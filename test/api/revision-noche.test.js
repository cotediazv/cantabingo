/* global document, window, innerHeight */
// Revisión de la noche (Cote, 2 ene: «debes hacer una revision, etapa por etapa tanto en el tablero, como en el gc, celular del
// animador y celular del publico… Todo debe tener coherencia… ponle sonidos a lo que creas que falte» y «Corrije errores de
// diseño, porte de palabras»). Recorrido con las cuatro pantallas de la sala mexicana, El Rosko y Las 500 Millas; lo que se
// arregló y los sonidos que faltaban quedan probados aquí. La parte con navegador se salta si no hay uno (p. ej. en GitHub).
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
    try { return await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { return null; }
  }
};

let srv = null;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('la tómbola de los inscritos en el GC va abajo, en la franja, con los nombres en fila (nunca sobre las cabezas)', () => {
  const vu = read('public/vote-ui.js');
  assert.match(vu, /if \(!full && o\.abajo !== false\) window\.vrAbajo\(el\);/, 'drawRollShow la baja en el GC (no en el tablero)');
  assert.match(vu, /window\.vrAbajo = \(el\) => \{/);
  assert.match(vu, /document\.querySelectorAll\('#rf-stage \.rf-card, #vg \.vg-bar'\)/, 'mide la tarjeta de abajo del sorteo o la franja del concurso');
  assert.match(vu, /ask: '🍹 ¿Quién se gana un tequilazo\?', abajo: false \}/, 'el tequilazo sigue con su propia franja');
  assert.match(vu, /el\.classList\.contains\('vr-abajo'\) \|\| el\.classList\.contains\('vr-trago'\)\) window\.fitOneLine\(li, 10\)/, 'nombres enteros: se achican, no se cortan');
  assert.match(read('public/carrera-ui.js'), /if \(!full && window\.vrAbajo\) window\.vrAbajo\(el\);/, 'Las 500 Millas, igual');
  const css = read('public/styles.css');
  assert.match(css, /body\.obs #vroll\.vr-abajo ol \{ display: grid; grid-auto-flow: column;/);
  assert.match(css, /#vtrago\.vtg-gc \.vtg-card \{ grid-template-columns: auto minmax\(0, 1fr\) auto; \}/);
});

test('sonidos nuevos: La Corona (fallo, paso y celebración en el GC), la Lotería, la votación cerrada y La Hora de la Verdad', () => {
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /const gc = !document\.body\.classList\.contains\('full'\) && !s\.frida;/, 'en el GC de La Corona el fallo y el paso suenan (no tiene el aviso de El Rosko)');
  assert.match(wu, /const av = s\.aviso && s\.aviso\.kind === 'corona' \? s\.aviso\.at : 0;/);
  assert.match(wu, /sfx\.played\.push\('tada'\); sfx\.play\('tada'\);/, 'completó La Corona: ta-dá con los papelitos');
  const app = read('public/app.js');
  assert.match(app, /window\.lotSonido = \(\(\) => \{/);
  assert.match(app, /if \(!st \|\| st\.tematica !== 'mexicana'/, 'solo la Lotería (el bingo normal queda igual)');
  assert.match(app, /if \(now\.win && !was\.win\) \{ sfx\.played\.push\('win'\); sfx\.play\('win'\); return; \}/, '«¡Lotería!»: fanfarria en el tablero y el GC');
  assert.match(app, /if \(full && now\.n > was\.n && !now\.win\) \{ sfx\.played\.push\('moneda'\); sfx\.play\('moneda'\); \}/, 'la carta nueva en el tablero (el GC ya tiene la suya)');
  assert.match(read('public/vote-ui.js'), /clockLeft\(\) > 700\) \{ ticking = 0; clearTimeout\(tickTimer\); if \(\$\(sel\)\) \{ sfx\.played\.push\('chime'\); sfx\.play\('chime'\); \} \}/);
  const vd = read('public/verdad-ui.js');
  assert.equal((vd.match(/const snd = vdSonidos\(\);/g) || []).length, 2, 'tablero y GC');
  assert.equal((vd.match(/heard = win; snd\.paint\(st\);/g) || []).length, 2);
  assert.match(vd, /if \(now\.q && now\.q !== was\.q\) play\('chime'\);/, 'la campanita al entrar cada pregunta');
  assert.match(vd, /else if \(now\.open && now\.open !== was\.open\) play\('hit'\);/, 'votación abierta');
});

test('diseño: la figura no tapa la carta que cae, el ganador grande sin logos encima, letras legibles, gran final entera', () => {
  const app = read('public/app.js');
  assert.match(app, /window\.figYa = \(st\) => \{/);
  assert.match(app, /if \(again && \(window\.__bingoN \|\| 0\) > \(st\.drawn \|\| \[\]\)\.length\) return;/);
  assert.match(app, /window\.figSplash\(st\); window\.figYa\(st\); window\.lotSonido\(st\);/);
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /document\.body\.classList\.toggle\('rk-wingrande', kind === 'obs' && !full && !low\);/);
  assert.match(read('public/styles.css'), /body\.rk-wingrande #venue-mark \{ display: none !important; \}/);
  assert.match(read('public/tema-rosco.css'), /#pw \.pw-aviso small \{ font-size: \.78em; \}/);
  const tj = read('public/tema-juegos.css');
  assert.match(tj, /html\.t2 #vg \.vg-main\.featured\.vd-gcq > span \{ font-size: 3vh; line-height: 1\.2; \}/);
  assert.match(tj, /html\.t2 #vf \.vf-main > b\.vg-duel \.vd-n \{ display: inline-block; font-style: normal; white-space: nowrap; \}/);
  const vu = read('public/vote-ui.js');
  assert.match(vu, /window\.fitDuelEl = \(d, limH\) => \{/);
  assert.match(vu, /window\.fitDuelEl\(box\.querySelector\('\.vf-main > b\.vg-duel'\)\);/, 'el tablero también achica la gran final');
  assert.match(vu, /· \$\{st\.players\.length\} \$\{st\.players\.length === 1 \? 'inscrito' : 'inscritos'\}<\/b><\/p><button data-act="signup">Cerrar<\/button>/, 'el animador ve cuántos van inscritos');
});

test('La Corona: el panel dice de qué es la pregunta (antes «undefined · Fácil»); El Festival suena al terminar la canción; títulos y listas', () => {
  const wu = read('public/wheel-ui.js');
  assert.match(wu, /const FRIDA_TAGS = \{ f: 'Vida y obra de Frida Kahlo', mx: 'Cultura de México' \};/);
  assert.match(wu, /\$\{q\.cat && qTag\(q\) \? `<div class="small muted" style="margin-bottom:6px">\$\{qTag\(q\)\}<\/div>` : ''\}/);
  assert.match(wu, /const qTag = \(q\) => \(first\.frida \? FRIDA_TAGS\[q\.cat\] \|\| '' :/, 'La Corona: la categoría de su banco, sin «undefined»');
  const FRIDA = require('../../questions-frida.js');
  assert.deepEqual([...new Set(FRIDA.BANK.map((b) => b.cat))].sort(), ['f', 'mx'], 'las dos categorías del banco tienen su nombre');
  const vu = read('public/vote-ui.js');
  assert.match(vu, /const ahora = st\.open && !st\.clockUntil \? String\(st\.open\.id\) : '';/);
  assert.match(vu, /if \(!first && cantando && !ahora\) \{ sfx\.played\.push\('chime'\); sfx\.play\('chime'\); \}/);
  assert.match(read('public/styles.css'), /body\.anim #app \.panel > h1:first-child \{ padding-right: 112px; \}/, '«⋯ Opciones» no tapa el título');
  assert.match(read('public/tema-juegos.css'), /html\.t2 #vg \.vg-list:has\(> div:nth-child\(6\)\) \{ display: grid; grid-template-columns: repeat\(2, auto\);/);
});

test('al terminar, el GC pasa a la sala de juegos también en El objeto, el Festival y La Hora de la Verdad; Las 500 Millas: el ganador del público sobre la pista; La Corona: alternativas a la vista en el celular del animador', () => {
  const vu = read('public/vote-ui.js');
  assert.match(vu, /const finAt = st\.phase === 'winner' && st\.winAt \? Math\.max\(st\.winAt \+ 15000, st\.trago \? st\.trago\.at \+ st\.trago\.ms \+ 20000 : 0\) : 0;/);
  assert.match(vu, /window\.gcSalaFin\(\$\('#vg'\)\); \};/);
  const vd = read('public/verdad-ui.js');
  assert.match(vd, /else finT = setTimeout\(\(\) => \{ if \(\$\('#vg'\) && window\.gcSalaFin\) window\.gcSalaFin\(\$\('#vg'\)\); \}, Math\.max\(0, res\.at \+ 15000 - st\.now\) \+ 300\);/);
  const css = read('public/styles.css');
  assert.match(css, /#crg \.crg-low \.gps8 \{ position: relative; left: auto; bottom: auto;/);
  assert.match(css, /body\.anim #rosco-ctl\.con-alts \.w-answer \{ display: none; \}/);
  assert.match(read('public/wheel-ui.js'), /\$\('#rosco-ctl'\)\.classList\.toggle\('con-alts', !!alts\);/);
});

test('con navegador: la tómbola del concurso en el GC queda abajo y la del tablero al centro', async (t) => {
  const br = await lanzar();
  if (!br) { t.skip('sin navegador'); return; }
  try {
    const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'], tematica: 'mexicana' });
    const gente = [];
    for (const [a, b] of [['Ana', 'Pérez'], ['María José', 'González Riquelme'], ['Juan Pablo', 'Figueroa Reyes'], ['Beto', 'Soto']]) gente.push(await srv.join(s.id, a, b));
    await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
    await srv.admin.post('/api/vote/host', { action: 'max', max: 3 });
    await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
    for (const g of gente) await srv.ok('POST', '/api/vote/join', { sid: s.id, token: g.token, thing: 'Un zapato de payaso' });
    await srv.admin.post('/api/vote/host', { action: 'signup', on: false });
    const mk = async (hash) => { const c = await br.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await c.newPage(); await pg.goto(`${srv.url}/?mudo=1#/${hash}`); return pg; };
    const gc = await mk('escena'); const tab = await mk('tablero');
    await sleep(2500);
    await srv.admin.post('/api/vote/host', { action: 'draw' });
    const caja = (pg) => pg.waitForSelector('#vroll .vr-card', { timeout: 5000 }).then(() => pg.evaluate(() => { const r = document.querySelector('#vroll .vr-card').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight, abajo: document.getElementById('vroll').classList.contains('vr-abajo') }; }));
    const [g, tb] = await Promise.all([caja(gc), caja(tab)]);
    assert.equal(g.abajo, true, 'GC: tómbola abajo');
    assert.ok(g.top > g.h * 0.6, `GC: la tarjeta empieza en el tercio de abajo (top ${g.top} de ${g.h})`);
    assert.ok(g.bottom <= g.h, 'GC: entera en la pantalla');
    assert.equal(tb.abajo, false, 'tablero: al centro, como siempre');
    await sleep(1500);
    const enteros = await gc.evaluate(() => [...document.querySelectorAll('#vroll li.ok')].every((li) => li.scrollWidth <= li.clientWidth + 1));
    assert.ok(enteros, 'los nombres que ya salieron, enteros');
  } finally { await br.close(); }
});
