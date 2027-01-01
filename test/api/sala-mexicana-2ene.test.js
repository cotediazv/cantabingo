// Sala mexicana y juegos: pedidos de Cote del 2 ene (revisión en vivo sobre la cámara). Las pruebas con el servidor (avisos
// entre turnos, tercer lugar) están en corona-frida.test.js; aquí, lo que se ve en las pantallas y los paneles.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, ROOT } = require('../helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('inicio del GC («Te invitamos a jugar…»): con la sala mexicana, sus seis juegos, sus motivos y el título entero', async () => {
  // el servidor dice qué sala está abierta (de ahí sale la lista)
  const project = await srv.admin.post('/api/projects', { name: 'Prueba', theme: 'frida', count: 30 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { theme: 'frida', tematica: 'mexicana' });
  assert.equal((await srv.ok('GET', '/api/current')).sessions[0].tematica, 'mexicana');
  assert.equal((await srv.ok('GET', '/api/tema')).mx, true);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  const app = read('public/app.js'); const gc = read('public/bingo-gc.js'); const css = read('public/tema-mexicana.css');
  assert.match(app, /window\.SALA_JUEGOS_MX = \['Lotería Enchilada', 'El objeto más extraño', 'La Corona de Frida', 'Festival del Despecho', 'La Hora de la Verdad', 'Karaoke'\]/);
  // marcaMx avisa a las pantallas ya dibujadas; la invitación vuelve a poner los juegos y a ajustar el título
  assert.match(app, /window\.dispatchEvent\(new CustomEvent\('mx', \{ detail: \{ on \} \}\)\)/);
  assert.match(gc, /window\.addEventListener\('mx', games\)/);
  assert.match(gc, /if \(s && window\.marcaMx\) window\.marcaMx\(s\.tematica === 'mexicana'\)/); // la sala abierta manda
  assert.match(gc, /window\.onAviso\(async \(\) => \{/); // otra sala abierta con el GC ya en la invitación
  assert.match(gc, /document\.fonts\.addEventListener\('loadingdone', onFonts\)/); // la letra mexicana llega después: se vuelve a ajustar
  // los motivos: papel picado y noche morada en la franja, letra de lotería en el título y etiquetas de colores
  assert.match(css, /html\.mx #si \.si-band \{ padding-top: 7\.2vh; background: var\(--mx-papel\)/);
  assert.match(css, /html\.mx #si \.si-title \{ font-family: var\(--mx-titulo\)/);
});

test('al terminar un juego el GC pasa a la sala de juegos (Lotería, El Rosko, La Corona), sin quedar en blanco', () => {
  const gc = read('public/bingo-gc.js'); const wu = read('public/wheel-ui.js');
  assert.match(gc, /window\.gcSalaFin = \(el\) =>/);
  assert.match(gc, /winShown = 'gone'; window\.gcSalaFin\(\$\('#gc'\)\)/);
  assert.match(wu, /if \(!full && window\.gcSalaFin\) window\.gcSalaFin\(\$\('#pw'\)\)/);
});

test('sin la cortina de KRB Stage antes del ganador (todos los juegos): festejo(\'final\') es el confeti al tiro', () => {
  const sv = read('server.js');
  assert.match(sv, /capaFire\(v, 'confeti'\); \/\/ \(kind 'final': antes la cortina/);
  assert.doesNotMatch(sv, /if \(kind === 'final'\) \{ capaFire\(v, 'cortina'\)/);
});

test('Lotería Enchilada: QR fucsia, sonido de la carta que cae (remolino y moneda) y «(tirar chaya)»', () => {
  const css = read('public/tema-mexicana.css'); const gc = read('public/bingo-gc.js'); const app = read('public/app.js'); const cc = read('public/cc.html');
  assert.match(css, /html\.t2 #gc\.gc-lot \.gc-qr \{ background: #e4007c; \}/);
  // el remolino mientras cae girando y la moneda al aterrizar, con el destello (600 ms); solo donde suenan los juegos (sfx.aqui)
  assert.match(gc, /if \(typeof sfx !== 'undefined' && sfx\.aqui\(\)\) \{ sfx\.played\.push\('giro'\); sfx\.play\('giro'\); \}/);
  assert.match(gc, /sfx\.played\.push\('moneda'\); sfx\.play\('moneda'\); \} \}, 600\)/);
  assert.match(app, /giro: \(\) => swirl\(0\.62\)/);
  assert.match(app, /moneda: \(\) => \{ note\(988, 0, 0\.09, 'square', 0\.15\); note\(1319, 0\.085, 0\.55, 'square', 0\.15\); \}/);
  // «(tirar chaya)» bajo «Confirmar ganador» de la Lotería (panel y /cc) y bajo el toque que revela al gran ganador (El Rosko y La Corona)
  assert.match(app, /temaMx\(st\) \? '✔ Confirmar ganador<small class="chaya">\(tirar chaya\)<\/small>'/);
  assert.match(cc, /'✔ Confirmar ganador' \+ \(st\.tematica === 'mexicana' \? '<small class="chaya">\(tirar chaya\)<\/small>' : ''\)/);
  assert.match(read('public/wheel-ui.js'), /<small class="chaya">\(tirar chaya\)<\/small>/);
  assert.match(cc, /'🏆 Revelar al gran ganador' \+ \(chaya \? '<small class="chaya">\(tirar chaya\)<\/small>' : ''\)/);
});

test('El objeto más extraño y el Festival: la gran final con nombres largos entera; «Festival del Despecho» grande en el GC', () => {
  const vu = read('public/vote-ui.js'); const css = read('public/tema-mexicana.css');
  assert.match(vu, /<i class="vd-n">\$\{esc\(p\.name\)\}<\/i>/);
  assert.match(vu, /const fitDuel = \(\) =>/);
  assert.match(vu, /<div class="vg-tag\$\{st\.variante === 'despecho' \? ' vg-tag-desp' : ''\}">/);
  assert.match(css, /html\.mx\.t2 #vg \.vg-tag\.vg-tag-desp small \{ font: 400 4\.3vh\/1\.02 var\(--mx-titulo\)/);
});

test('El objeto más extraño en el tablero de la sala mexicana, ya sorteados: collage animado de objetos locos (láminas y monitos nuestros)', () => {
  const vu = read('public/vote-ui.js'); const css = read('public/tema-mexicana.css');
  assert.match(vu, /const collage = !celebrating && !isK\(st\) && st\.phase === 'voting' && !!s\.list && !st\.open && !st\.onstage && document\.documentElement\.classList\.contains\('mx'\)/);
  for (const f of ['35', '11', '28', '40', '43', '47', '25', '34']) assert.match(vu, new RegExp(`img/loteria/${f}\\.webp`));
  for (const m of (vu.match(/img\/loteria\/[\w/]+\.webp/g) || [])) assert.ok(fs.existsSync(path.join(ROOT, 'public', m)), `${m} existe en el repositorio`);
  assert.match(css, /@keyframes ocFlota/); assert.match(css, /html\.mx #vf \.oc-i \{/);
});
