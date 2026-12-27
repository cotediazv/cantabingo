// Las 500 Millas (27 dic, Cote: «Por favor, cambien todo lo que tenga que ver con lo antiguo… tienen que actualizar todas
// las áreas del juego»): lo que se ve en el modo gp ya no habla de los desafíos ni de tocar el celular; El Gran Premio (tap)
// queda como estaba. Y en el panel (Cote, 27 dic): sin instrucciones después del sorteo, la lista de los pilotos primero y el
// QR de ingreso directo también en el panel del moderador de los juegos con inscripción. Sin el botón «🧪 El Gran Premio
// prueba» en el menú (Cote: «No, no tiene que aparecer el Gran Premio»).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('Las 500 Millas: el panel, el celular y el servidor hablan de la trivia, no de los desafíos', () => {
  for (const f of ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js']) {
    const ui = lee(f);
    assert.doesNotMatch(ui, /Desafíos del público: /, `${f}: el panel`);
    assert.doesNotMatch(ui, /Pausar los desafíos|Seguir con los desafíos/, `${f}: pausar`);
    assert.match(ui, /'⏸ Pausar la trivia'/); assert.match(ui, /`una pregunta cada \$\{st\.gp\.int\} s`/);
    assert.doesNotMatch(ui, /no hay desafíos\.|salen <b>desafíos<\/b>|con los desafíos en tu celular/, `${f}: el celular del público`);
    assert.match(ui, /st\.cfg\.modo === 'gp' \? 'El público suma 50 por cada respuesta correcta de la trivia y los puntos de su equipo en cada carrera: 1\.º 400 · 2\.º 250 · 3\.º 100' : 'Esta carrera no da puntos/);
    assert.match(ui, /\(st\.cfg\.modo === 'gp' \? \[PUBLICO\[0\], GP_PUB\[0\], PUBLICO\[2\], PUBLICO\[3\]\] : PUBLICO\)\.map/, `${f}: el celular antes del sorteo, sin «haz tap»`);
    assert.match(ui, /'Cuando tu piloto corra, <b>haz tap en tu teléfono<\/b>/, `${f}: El Gran Premio (tap) sigue igual`);
    assert.match(ui, /CFG_LABELS\.filter\(\(\[k\]\) => !\(st\.cfg\.modo === 'gp' && \(k === 'barraPct' \|\| k === 'barraToques'\)\)\)/, `${f}: sin «Potencia del público» en gp`);
  }
  for (const f of ['carrera.js', 'gpp/carrera.js', 'gpt/carrera.js']) {
    const s = lee(f);
    assert.doesNotMatch(s, /sus desafíos y los puntos de su equipo'|la suma de todos sus desafíos'|iban iguales en todos sus desafíos/, f);
    // el juego en vivo desempata con la carrera en el escenario (Cote, 27 dic: carrera-desempate.test.js); las copias siguen igual
    if (f === 'carrera.js') assert.match(s, /else if \(isGp\(s\)\) s = dspStart\(s, tied, max, now\);/); else assert.match(s, /'ganó con más puntos en la trivia de las 500 Millas'/);
  }
  const cc = lee('public/cc.html');
  assert.match(cc, /'⏸ Pausar la trivia'/); assert.doesNotMatch(cc, /Pausar los desafíos/);
  assert.doesNotMatch(cc, /btn\('🧪 El Gran Premio \(prueba\)'/, '/cc: sin el botón de El Gran Premio de prueba');
  assert.match(cc, /'Las 500 Millas se maneja' : 'El Gran Premio se maneja'/);
});

test('Menú de juegos: sin «🧪 El Gran Premio prueba»; la ruta sigue', () => {
  const app = lee('public/app.js');
  assert.doesNotMatch(app, /data-gpgame href="#\/carreractl\/prueba"/);
  assert.match(lee('public/carrera-ui.js'), /const want = \/\^#\\\/carreractl\\\/prueba\/\.test\(location\.hash\) \? 'tap' : 'gp'/);
});

test('Panel de Las 500 Millas: ya sorteados, sin instrucciones y la lista de los pilotos primero; el QR de ingreso directo en el panel', () => {
  const ui = lee('public/carrera-ui.js');
  assert.match(ui, /const gpPil = st\.cfg\.modo === 'gp' && st\.horses\.length > 0;/);
  assert.match(ui, /if \(gpPil\) \{ body = `<div class="cr-pil1">\$\{pilHTML\}<\/div>\$\{step\}`; step = ''; \}/);
  assert.match(ui, /body = `\$\{gpPil \? body : st\.horses\.length \? '' : howtoPanel\(st\.horses\.length\)\}/, 'también El Gran Premio: sin instrucciones ya sorteados');
  const app = lee('public/app.js');
  assert.match(app, /const on = !!box && \(document\.body\.classList\.contains\('anim'\) \|\| \(!!store\.get\('adminToken'\) && !\/\^#\\\/carreractl\\\/prueba\\b\/\.test\(location\.hash\)\)\);/);
});

// (Cote, 27 dic: «Las instrucciones al momento de cargar el juego le tienen que aparecer al animador. Después desaparecen.»;
// «Esto para todos los juegos.»): al cargar y durante la inscripción; desaparecen con el sorteo o al empezar el juego
test('Instrucciones en todos los paneles: al cargar el juego, y desaparecen al avanzar; la lista de los sorteados arriba', () => {
  const rf = lee('public/raffle-ui.js');
  assert.match(rf, /\$\('#rf-howto'\)\.innerHTML = !picked\.length && !rolling \? window\.readAloud\(/, 'El Rosko y ¿Quién quiere ser ganador?: hasta el sorteo');
  assert.match(rf, /<div id="rf-pickbox"><h2>Concursantes elegidos<\/h2>/); assert.match(rf, /if \(top && pn\.firstElementChild !== pb\) pn\.insertBefore\(pb, pn\.firstElementChild\);/);
  assert.match(lee('public/vote-ui.js'), /ht\.hidden = st\.phase !== 'voting' \|\| \(!st\.signup && st\.players\.length > 0\);/, 'El Festival y El objeto: hasta cerrar la inscripción');
  const css = lee('public/styles.css');
  assert.match(css, /#host-bingo\.bingo-started > \.howto \{ display: none; \}/, 'Bingo: hasta el primer número');
  assert.match(css, /#rosco-ctl\.rosco-started > \.howto, #rosco-ctl\.rosco-done > \.howto \{ display: none; \}/, 'El Rosko: hasta empezar');
  const cc = lee('public/cc.html');
  assert.match(cc, /if \(!picked\.length && !rolling\) o\.howto = howto\(/);
  assert.match(cc, /var howV = !st\.signup && st\.players\.length > 0;/); assert.match(cc, /if \(st\.phase === 'voting' && !howV && st\.mode === mode\) o \+= howto\(/);
  assert.match(cc, /'<h1>Sorteo de concursantes<\/h1>' \+ \(picked\.length \? '<div class="panel">' \+ eleg \+ '<\/div>' : ''\) \+ ip\.howto/, '/cc: los elegidos arriba');
});
