// Lotería Enchilada, sala mexicana (orden aprobada por Cote el 2 ene, con el video y las láminas): tablero y GC. Todo va solo con
// «Temática mexicana» (html.mx); la sala normal no cambia.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('la hoja y el código nuevos se cargan después de tema-mexicana.css, con la letra Anton', () => {
  const html = read('public/index.html');
  const i = html.indexOf('href="tema-mexicana.css"');
  assert.ok(i > 0);
  assert.ok(html.indexOf('href="tema-mx-pantallas.css"') > i, 'después de tema-mexicana.css');
  assert.match(html, /family=Anton/);
  assert.match(html, /<script src="mx-pantallas\.js"><\/script>/);
});

test('cada regla de tema-mx-pantallas.css va solo con la sala mexicana (html.mx), sin «inset:»', () => {
  const css = read('public/tema-mx-pantallas.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\binset\s*:/.test(css));
  const reglas = css.split('}').map((r) => r.split('{')[0].trim()).filter((s) => s && !/^@keyframes|^\d|^(from|to)$/.test(s) && !/%$/.test(s) && !/^\d+%/.test(s));
  for (const sel of reglas) {
    if (/^[\d%,\s]+$/.test(sel)) continue;
    for (const uno of sel.split(',')) { const u = uno.trim(); if (!u || /^\d+%$/.test(u)) continue; assert.match(u, /^html\.mx/, `regla sin html.mx: ${u}`); }
  }
  // letra Anton, amarillo #ffc21a y fucsia #e6007e
  assert.match(css, /--mx-titulo: Anton/);
  assert.match(css, /#ffc21a/);
  assert.match(css, /#e6007e/);
});

test('GC de la Lotería: «Escanea el código QR…» antes de la primera carta y «Completa el cartón» con carta; la carta no tapa el texto', () => {
  const gc = read('public/bingo-gc.js');
  const mx = gc.slice(gc.indexOf('const htmlMx'), gc.indexOf('const html = mx'));
  assert.match(mx, /st\.drawn\.length \? 'Completa el cartón' : 'Escanea el código QR con tu celular y participa'/);
  assert.match(mx, /con-carta/);
  const css = read('public/tema-mx-pantallas.css');
  // con carta, la franja termina antes de la carta grande (right de la carta + su ancho + un espacio)
  assert.match(css, /\.mxg-band\.con-carta \{ right: 44\.2vh; \}/);
  assert.match(css, /#gc\.gc-lot\.mxg \.lot \{ right: 5\.3vh; bottom: 4\.6vh; \}/);
  // la animación original de la carta (espiral y estrella) sigue igual
  const tm = read('public/tema-mexicana.css');
  assert.match(tm, /#gc\.gc-lot \.lot-in \{ animation: lotN 1\.15s linear both; \}/);
  assert.match(tm, /rotateY\(-1080deg\)/);
  // la sala normal: el GC del bingo de siempre
  assert.match(gc, /const html = mx \? htmlMx\(\) : `\n        <header class="gc-top">/);
});

test('GC del ganador: «Lotería Enchilada», el nombre y «¡Ganador! · Cartón #N · figura», con fuegos artificiales', () => {
  const gc = read('public/bingo-gc.js');
  assert.match(gc, /<canvas class="mx-fuegos"><\/canvas><div class="gc-winlow mxw/);
  assert.match(gc, /`¡Ganador! · Cartón #\$\{st\.startNumber \+ w\[0\]\.cardNo - 1\} · \$\{esc\(pat\.name\)\}`/);
  assert.match(gc, /window\.LOTERIA\.NOMBRE/);
  const js = read('public/mx-pantallas.js');
  assert.match(js, /performance\.now\(\)/, 'velocidad normal: el tiempo en segundos reales');
});

test('tablero: la última carta grande y las cuatro anteriores abajo junto a «Van N de 54»; el ganador «¡Lotería Enchilada!»', () => {
  const b = read('public/board-full.js');
  assert.match(b, /<div class="fb-van">Van <b>\$\{st\.drawn\.length\}<\/b> de \$\{st\.values\}<\/div>/);
  assert.match(b, /st\.drawn\.slice\(-5, -1\)\.reverse\(\)/);
  assert.match(b, /'¡Lotería Enchilada!'/);
  assert.match(b, /\$\{mxl \? ' mxl' : ''\}/, 'solo con la temática');
  // sala normal: las 5 bolitas anteriores de siempre
  assert.match(b, /const previous = mx \? '' : st\.drawn\.slice\(-6, -1\)/);
});

test('sala de juegos: cinco juegos sin karaoke (GC en dos líneas) y «participantes conectados» en el tablero', () => {
  const src = read('public/mx-pantallas.js');
  const w = { SALA_JUEGOS_MX: ['Lotería Enchilada', 'El objeto más extraño', 'La Corona de Frida', 'Festival del Despecho', 'La Hora de la Verdad', 'Karaoke'] };
  const ctx = { window: w, document: { querySelectorAll: () => [] }, setInterval: () => 0, esc: (x) => x, agendaState: null, performance: { now: () => 0 } };
  vm.runInNewContext(src, ctx);
  const h = w.mxJuegosGC();
  assert.ok(!/karaoke/i.test(h));
  const [l1, l2] = h.split('</div>');
  assert.deepEqual([...l1.matchAll(/>([^<]+)<\/span>/g)].map((m) => m[1]), ['Lotería Enchilada', 'La Corona de Frida', 'La Hora de la Verdad']);
  assert.deepEqual([...l2.matchAll(/>([^<]+)<\/span>/g)].map((m) => m[1]), ['El objeto más extraño', 'Festival del Despecho']);
  // «A continuación»: la programación del local; sin nada anunciado, karaoke 22:00
  assert.match(w.mxReloj(), /A continuación<\/small> <em>Karaoke<\/em> <i>22:00<\/i>/);
  assert.match(src, /participantes conectados/);
  assert.match(src, /Escanea el código QR<br><em class="mxs-big">pon tu nombre,<\/em><br>apellido y <em>participa<\/em>/);
  // solo en la sala mexicana
  assert.match(read('public/board-full.js'), /if \(window\.SALA_MX && window\.mxSalaTablero\) return window\.mxSalaTablero\(\);/);
  assert.match(read('public/bingo-gc.js'), /const siHTML = \(theme\) => \(window\.SALA_MX \? siMx\(theme\) :/);
  assert.match(read('public/bingo-gc.js'), /Te invitamos a jugar en la Sala de juegos/, 'la sala normal sigue igual');
});
