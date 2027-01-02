// Bingo con temática mexicana (Cote, 31 dic: «un bingo normal, pero que… sus números sean como una carta»): se elige al crear
// la sala (tematica: 'mexicana'); el bingo es el de siempre (75 números, figuras, ganador) y cada número cantado lleva su carta
// de lotería (public/loteria-cartas.js). Sin la temática, el bingo queda exactamente igual.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const LOTERIA = require('../../public/loteria-cartas.js');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

const host = (sid) => srv.admin.get(`/api/sessions/${sid}/host/state`);
const NUMS = [38, 2, 43, 44, 49, 50, 1, 25]; // todos dentro de la lista de cartas
// Abre la sala de Frida (con o sin la temática), elige la figura, saca los mismos números y devuelve lo que ven todos
async function jugar(tematica) {
  const project = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns: ['linea'], ...(tematica ? { tematica } : {}) });
  const p = await srv.join(sid, 'ANA', 'PRUEBA');
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: [tematica === 'mexicana' ? 'marco' : 'cruz'] }); // la lotería: siempre cartón lleno
  await srv.admin.post('/api/stage', { show: 'bingo' });
  for (const value of NUMS) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value });
  const st = await host(sid);
  const info = await srv.admin.get(`/api/sessions/${sid}/host`);
  const carton = await srv.ok('GET', '/api/carton');
  let pub = null;
  for (let i = 0; i < 40 && !(pub && pub.drawn && pub.drawn.length === NUMS.length); i++) pub = await live.next();
  await live.close();
  return { sid, st, info, carton, pub };
}
const close = (sid) => srv.admin.post(`/api/sessions/${sid}/host/close`);

// Las pruebas leen el total de la lista (N = CARTAS.length): cambiar la lista no obliga a cambiar el código
const N = LOTERIA.CARTAS.length;
test('una sola lista de cartas (la de Cote del 31 dic: 54) con el nombre en un solo archivo; una lámina por carta', () => {
  assert.equal(N, 54);
  assert.equal(new Set(LOTERIA.CARTAS).size, N, 'sin cartas repetidas');
  assert.equal(LOTERIA.NOMBRE, 'Lotería Enchilada');
  for (let n = 1; n <= N; n++) assert.equal(LOTERIA.nombre(n), LOTERIA.CARTAS[n - 1]);
  assert.equal(LOTERIA.nombre(N + 1), '');
  assert.equal(LOTERIA.nombre(1), 'El Tequila');
  assert.equal(LOTERIA.nombre(9), 'La Michelada');
  assert.equal(LOTERIA.nombre(2), 'El Pozole');
  assert.equal(LOTERIA.nombre(46), 'La Mariposa Monarca');
  assert.equal(LOTERIA.nombre(47), 'El Trompo del Pastor');
  assert.equal(LOTERIA.nombre(7), 'El Guacamole');
  assert.equal(LOTERIA.nombre(29), 'Los Cuates');
  assert.equal(LOTERIA.nombre(33), 'El Escuincle');
  assert.equal(LOTERIA.nombre(36), 'La Pirámide Maya');
  assert.equal(LOTERIA.nombre(40), 'El Molcajete');
  assert.equal(LOTERIA.nombre(45), 'El Popocatépetl');
  assert.equal(LOTERIA.nombre(48), 'El Elote');
  assert.equal(LOTERIA.nombre(54), 'El Jarabe Tapatío');
  // las láminas: public/img/loteria/NN.webp, exactamente una por carta (01 a N), sin ninguna de más
  const dir = path.join(__dirname, '..', '..', 'public', 'img', 'loteria');
  const fotos = fs.readdirSync(dir).filter((f) => /^\d\d\.webp$/.test(f)).sort();
  assert.deepEqual(fotos, Array.from({ length: N }, (_, i) => `${String(i + 1).padStart(2, '0')}.webp`));
  assert.equal(LOTERIA.img(9), 'img/loteria/09.webp');
  assert.ok(['ambos', 'numero', 'carta'].includes(LOTERIA.CARTON));
});

test('la carta: la lámina tal cual; sin la lámina, el marco con número y nombre', () => {
  const vacia = LOTERIA.html(4, 'x', []);
  assert.match(vacia, /lc-vacia/);
  assert.match(vacia, /<span class="lc-num">4<\/span>/);
  assert.match(vacia, new RegExp(LOTERIA.nombre(4)));
  assert.doesNotMatch(vacia, /<img/);
  const conDibujo = LOTERIA.html(4, 'x', [4]);
  assert.match(conDibujo, /class="lc lc-lamina x"/);
  assert.match(conDibujo, new RegExp(`<img src="img/loteria/04\\.webp" alt="${LOTERIA.nombre(4)}">`));
  assert.doesNotMatch(conDibujo, /lc-num|lc-name/); // la lámina ya trae su número y su nombre: nada encima
  assert.doesNotMatch(LOTERIA.html(4, '', [], 'numero'), new RegExp(LOTERIA.nombre(4))); // solo el número
  assert.doesNotMatch(LOTERIA.html(4, '', [], 'carta'), /lc-num/); // solo la carta
  assert.match(LOTERIA.html(23, '', []), new RegExp(LOTERIA.nombre(23)));
  assert.match(LOTERIA.html(1, '', [], '').replace(/&amp;/g, '&'), /El Tequila/);
});

test('con la temática: el estado lleva la carta de cada número; mismas reglas del bingo', async () => {
  const { sid, st, info, carton, pub } = await jugar('mexicana');
  assert.equal(st.tematica, 'mexicana');
  assert.deepEqual(st.drawn, NUMS);
  assert.deepEqual(st.cartas, NUMS.map((n) => LOTERIA.nombre(n)));
  assert.ok(Array.isArray(st.loteriaImgs));
  assert.equal(st.values, N);
  assert.deepEqual(st.patterns, ['lleno']); // «siempre es a cartón lleno» (Cote, 31 dic), aunque se pida otra figura
  assert.equal(info.tematica, 'mexicana');
  // los celulares reciben lo mismo
  assert.equal(pub.tematica, 'mexicana');
  assert.deepEqual(pub.cartas, st.cartas);
  // el «cartón al centro» del GC
  assert.equal(carton.title, 'Lotería Enchilada');
  assert.equal(carton.carta, LOTERIA.nombre(25));
  assert.equal(carton.small, `Último número · ${LOTERIA.nombre(25)}`);
  assert.equal(carton.big, LOTERIA.etiqueta(25)); // «A25»: la columna y el número
  // la ronda siguiente sigue con la temática
  await srv.admin.post(`/api/sessions/${sid}/host/restart`, { patterns: ['linea'] });
  assert.equal((await host(sid)).tematica, 'mexicana');
  await close(sid);
});

test('sin la temática el bingo queda idéntico: el mismo estado de siempre', async () => {
  const { sid, st, info, carton, pub } = await jugar('');
  assert.equal(st.tematica, undefined);
  assert.equal(st.cartas, undefined);
  assert.equal(st.loteriaImgs, undefined);
  assert.equal(info.tematica, undefined);
  assert.equal(pub.tematica, undefined);
  assert.equal(pub.cartas, undefined);
  assert.equal(carton.title, 'El Bingo de Frida');
  assert.equal(carton.carta, undefined);
  assert.equal(carton.small, 'Último número');
  await close(sid);
  // Mismas claves que con la temática, salvo las de la carta, la figura y el ganador
  const mx = await jugar('mexicana');
  const extra = Object.keys(mx.st).filter((k) => !(k in st)).sort();
  assert.deepEqual(extra, ['cartas', 'loteriaImgs', 'mxCompletos', 'mxFigura', 'mxFiguras', 'mxGanador', 'mxWinAt', 'mxWinPending', 'tematica']); // + la figura y el ganador de la Lotería (orden de Cote, 2 ene)
  assert.deepEqual(Object.keys(st).filter((k) => !(k in mx.st)), []);
  await close(mx.sid);
  // Un valor que no es la temática no la pone
  const raro = await jugar('otra');
  assert.equal(raro.st.tematica, undefined);
  await close(raro.sid);
});

test('las pantallas cargan las cartas: plataforma, pantalla liviana y /cc', () => {
  const pub = path.join(__dirname, '..', '..', 'public');
  for (const f of ['index.html', 'pv.html', 'cc.html']) assert.match(fs.readFileSync(path.join(pub, f), 'utf8'), /<script src="loteria-cartas\.js"><\/script>/, f);
  const index = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  assert.ok(index.indexOf('loteria-cartas.js') < index.indexOf('src="app.js"'), 'antes de app.js');
});

// ---------- Segunda vuelta (Cote, 31 dic): cartón 4x4 G A N A, una sola lista de cartas, figuras de 4x4 ----------
const { startServer: arrancar } = require('../helpers');

test('el reparto T A C O sale de la lista: tramos seguidos, una carta más en las primeras columnas si no da parejo', () => {
  assert.deepEqual(LOTERIA.activas(), Array.from({ length: N }, (_, i) => i + 1)); // la tómbola: 1 al total de la lista
  assert.equal(LOTERIA.COLUMNAS, 'TACO');
  const cols = LOTERIA.reparto();
  const base = Math.floor(N / 4);
  assert.deepEqual(cols.map((c) => c.length), [0, 1, 2, 3].map((c) => base + (c < N % 4 ? 1 : 0)));
  assert.deepEqual(cols.flat(), LOTERIA.activas());
  for (let c = 0; c < 4; c++) for (const n of cols[c]) assert.equal(LOTERIA.etiqueta(n), 'TACO'[c] + n);
  assert.equal(LOTERIA.columna(N + 1), -1);
  // con 54 cartas: T 1-14, A 15-28, C 29-41, O 42-54 (lo que dicen las láminas)
  const l54 = Array.from({ length: 54 }, (_, i) => i + 1);
  assert.deepEqual(LOTERIA.reparto(l54).map((c) => [c[0], c[c.length - 1]]), [[1, 14], [15, 28], [29, 41], [42, 54]]);
  assert.equal(LOTERIA.etiqueta(9, l54), 'T9');
  // sin la lámina, el marco lleva en la esquina lo que se le pase («T9») y el nombre abajo
  const c = LOTERIA.html(9, 'x', [], '', 'T9');
  assert.match(c, /<span class="lc-num">T9<\/span>/);
  assert.match(c, new RegExp(LOTERIA.nombre(9)));
});

test('figuras de 4x4: mismos nombres del bingo, cada una cabe en 16 casillas y se completa bien', () => {
  const fs4 = LOTERIA.figuras();
  assert.deepEqual(fs4.map((f) => f.id), ['linea', 'horizontal', 'vertical', 'diagonal', 'dos-lineas', 'esquinas', 'sello', 'cuadro', 'marco', 'x', 'lleno']);
  for (const f of fs4) for (const v of f.variants) assert.ok(v > 0 && v < (1 << 16), f.id);
  assert.equal(LOTERIA.figura('linea').variants.length, 10); // 4 filas, 4 columnas y 2 diagonales
  assert.ok(!LOTERIA.figura('cruz')); // la cruz del 5x5 no existe en 4x4
  assert.ok(LOTERIA.completa('linea', 0b1111)); // la primera fila
  assert.ok(LOTERIA.completa('vertical', 1 | 16 | 256 | 4096)); // la primera columna
  assert.ok(!LOTERIA.completa('linea', 0b0111));
  assert.ok(LOTERIA.completa('esquinas', 1 | 8 | 4096 | 32768));
  assert.ok(LOTERIA.completa('lleno', 0xffff));
  assert.equal((LOTERIA.figGrid('marco').match(/<i/g) || []).length, 16);
});

test('sala mexicana: cartón de 16 cartas T A C O por columnas, tómbola solo con las cartas en uso y ganador solo con el cartón lleno', async () => {
  const project = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns: ['horizontal'], tematica: 'mexicana' });
  const p = await srv.join(sid, 'ANA', 'PRUEBA');
  const cells = p.cards[0].cells;
  assert.equal(cells.length, 16);
  assert.equal(new Set(cells).size, 16);
  const cols = LOTERIA.reparto();
  for (let i = 0; i < 16; i++) assert.ok(cols[i % 4].includes(cells[i]), `casilla ${i} en su columna ${LOTERIA.COLUMNAS[i % 4]}`);
  const st0 = await host(sid);
  assert.equal(st0.headers, 'TACO');
  assert.equal(st0.values, N);
  // siempre cartón lleno: se pida la figura que se pida
  assert.deepEqual(st0.patterns, ['lleno']);
  for (const f of ['cruz', 'horizontal', 'marco']) { await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: [f] }); assert.deepEqual((await host(sid)).patterns, ['lleno'], f); }
  // fuera de la lista no sale
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: N + 1 })).status, 400); // la tómbola de la sala mexicana: 1 al total de la lista
  // con el celular abierto: una fila, el marco y 15 de las 16 no ganan; las 16 sí
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post('/api/stage', { show: 'bingo' });
  const draw = async (value) => { const r = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value }); if (r.status === 409) { await srv.admin.post(`/api/sessions/${sid}/host/publico`); await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value }); } };
  for (const v of cells.slice(0, 15)) await draw(v);
  assert.equal((await host(sid)).results.length, 0, '15 de 16 no ganan');
  await draw(cells[15]);
  const st = await host(sid);
  assert.equal(st.results.length, 1);
  assert.equal(st.results[0].pattern, 'lleno');
  const carton = await srv.ok('GET', '/api/carton');
  assert.equal(carton.big, LOTERIA.etiqueta(cells[15]));
  await live.close();
  // la tómbola automática solo saca cartas de la lista, y se acaba con la lista
  await srv.admin.post(`/api/sessions/${sid}/host/restart`, { patterns: ['lleno'] });
  for (let i = 0; i < N + 10; i++) { const r = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, {}); if (r.status === 409) { await srv.admin.post(`/api/sessions/${sid}/host/publico`); continue; } if (r.status !== 200) break; }
  const fin = await host(sid);
  assert.equal(fin.drawn.length, N);
  assert.deepEqual([...fin.drawn].sort((a, b) => a - b), LOTERIA.activas());
  await close(sid);
});

test('la sala normal sigue con el cartón de 5x5 B I N G O y sus figuras', async () => {
  const project = await srv.admin.post('/api/projects', { name: 'Noche de juegos', theme: 'kennedy', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { name: 'Noche de juegos', theme: 'kennedy', patterns: ['cruz'] });
  const p = await srv.join(sid, 'LUIS', 'PRUEBA');
  assert.equal(p.cards[0].cells.length, 25);
  const st = await host(sid);
  assert.equal(st.headers, 'BINGO');
  assert.deepEqual(st.patterns, ['cruz']);
  await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: 9 });
  assert.equal((await srv.ok('GET', '/api/carton')).big, 'B 9'); // la letra del BINGO de siempre
  const tema = await srv.ok('GET', '/api/tema');
  assert.equal(tema.mx, undefined);
  await close(sid);
});

test('con otra lista (40 cartas, solo de prueba): reparto, cartón, tómbola, tablero y estado salen de esa única lista', async () => {
  // una lista cualquiera de 40 (solo para probar que todo sale de una sola lista): sin los múltiplos de 4, las primeras 40
  const lista = LOTERIA.activas().filter((n) => n % 4 !== 0).slice(0, 40);
  assert.equal(lista.length, 40);
  const cols = LOTERIA.reparto(lista);
  assert.deepEqual(cols.map((c) => c.length), [10, 10, 10, 10]);
  assert.deepEqual(cols.flat(), lista);
  assert.equal(LOTERIA.etiqueta(lista[0], lista), 'T' + lista[0]);
  assert.equal(LOTERIA.etiqueta(lista[39], lista), 'O' + lista[39]);
  const sOtra = await arrancar({ env: { NODE_OPTIONS: `--require ${require.resolve('../loteria-otra-lista.js')}`, LOTERIA_PRUEBA: lista.join(',') } });
  try {
    const project = await sOtra.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    const { id: sid } = await sOtra.admin.post(`/api/projects/${project.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns: ['linea'], tematica: 'mexicana' });
    const p = await sOtra.join(sid, 'ANA', 'PRUEBA');
    const cells = p.cards[0].cells;
    assert.equal(cells.length, 16);
    for (let i = 0; i < 16; i++) assert.ok(cols[i % 4].includes(cells[i]), `casilla ${i}`);
    const st = await sOtra.admin.get(`/api/sessions/${sid}/host/state`);
    assert.equal(st.values, 40); // «Van N de 40» en el tablero y el GC
    assert.equal((await sOtra.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: 4 })).status, 400); // fuera de la lista (múltiplo de 4)
    for (let i = 0; i < 60; i++) { const r = await sOtra.admin.call('POST', `/api/sessions/${sid}/host/draw`, {}); if (r.status === 409) { await sOtra.admin.post(`/api/sessions/${sid}/host/publico`); continue; } if (r.status !== 200) break; }
    const fin = await sOtra.admin.get(`/api/sessions/${sid}/host/state`);
    assert.equal(fin.drawn.length, 40);
    assert.deepEqual([...fin.drawn].sort((a, b) => a - b), lista);
    const carton = await sOtra.ok('GET', '/api/carton');
    assert.equal(carton.big, LOTERIA.etiqueta(fin.drawn[39], lista));
    assert.ok(carton.lines.some((l) => /de 40/.test(l)));
  } finally { await sOtra.stop(); }
});

test('cartón de álbum: casilla vacía con letra y número, nombre y un motivo suave detrás; la lámina al girar (Cote, 31 dic)', () => {
  const c = LOTERIA.album(9, [9]);
  assert.match(c, /<span class="lc-alb lc-m3" data-n="9"><b>T9<\/b><span class="lc-name"><span>La Michelada<\/span><\/span><\/span>/);
  assert.match(c, /<span class="lc-lam"><img src="img\/loteria\/09\.webp" alt="La Michelada"><\/span>/);
  const dir = path.join(__dirname, '..', '..', 'public', 'img', 'loteria', 'motivos');
  for (const m of ['flor', 'sol', 'calavera', 'nopal', 'guitarra', 'maracas']) assert.ok(fs.statSync(path.join(dir, `${m}.png`)).size < 20000, m);
  const css = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'styles.css'), 'utf8');
  for (let k = 0; k < 6; k++) assert.match(css, new RegExp(`\\.lc-alb\\.lc-m${k}::before \\{ -webkit-mask-image: url\\(img/loteria/motivos/`));
  // el celular de la sala mexicana: «Te faltan N cartas» y «¡Cartón lleno!» (los textos del bingo normal no cambian)
  const app = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'app.js'), 'utf8');
  assert.match(app, /if \(temaMx\(st\)\) return left === 0 \? \(st\.patterns\[0\] === 'lleno' \? '¡Cartón lleno!' : '¡Figura completa!'\) : left === 1 \? 'Te falta 1 carta' : `Te faltan \$\{left\} cartas`;/); // con las mitades (orden de Cote, 2 ene)
  assert.match(app, /return left === 0 \? '¡Figura completa!' : left === 1 \? 'Te falta 1 número' : `Te faltan \$\{left\} números`;/);
});

test('las cartas anteriores salen con su lámina aprobada en chico, no como cuadrito con el número (Cote, 31 dic)', () => {
  const root = path.join(__dirname, '..', '..', 'public');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const pv = fs.readFileSync(path.join(root, 'pv.html'), 'utf8');
  // tablero (fbprev), GC (gcprev), pv y el celular: la misma lámina de la carta que sale, completa y sin nada encima
  assert.doesNotMatch(app, /fbprev\|gcprev\/\.test\(cls\) \? 'numero'/);
  assert.doesNotMatch(pv, /LOTERIA\.html\(drawn\[k\], [^)]*'numero'\)/);
  assert.match(pv, /LOTERIA\.html\(drawn\[k\], 'lc-pvprev', st\.loteriaImgs, ''\)/);
  assert.match(app, /window\.LOTERIA\.html\(v, 'lc-hist', st\.loteriaImgs, ''\)/);
  for (const cls of ['fbprev', 'gcprev', 'lc-pvprev', 'lc-hist']) {
    const c = LOTERIA.html(9, cls, [9], '');
    assert.match(c, new RegExp(`class="lc lc-lamina ${cls}"`));
    assert.match(c, /<img src="img\/loteria\/09\.webp" alt="La Michelada">/);
    assert.doesNotMatch(c, /lc-num|lc-name|lc-solonum/);
  }
  // el cuadrito con el número solo queda para una carta que no tuviera lámina
  assert.match(LOTERIA.html(9, 'fbprev', [], 'numero'), /lc-solonum/);
});

test('tablero: la casilla de cada carta que ya salió se llena con su lámina (Cote, 31 dic: «cuando sale O51, el gusano, tiene que llenarse con el gusano»)', () => {
  const root = path.join(__dirname, '..', '..', 'public');
  const board = fs.readFileSync(path.join(root, 'board-full.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'tema-mexicana.css'), 'utf8');
  assert.match(board, /hit\.has\(v\) && window\.LOTERIA\.tiene\(v, st\.loteriaImgs\) \? `<span class="hit lam \$\{v === current \? 'last' : ''\}" data-n="\$\{v\}"><img src="\$\{window\.LOTERIA\.img\(v\)\}"/);
  assert.match(css, /#fb \.fb-mx4 \.fb-row > span\.lam img \{ position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: contain;/, 'completa, sin recortar');
  // el bingo normal: las casillas con el número, como siempre
  assert.match(board, /for \(let v = lo; v <= hi; v\+\+\) cells \+= `<span class="\$\{hit\.has\(v\) \? 'hit' : ''\} \$\{v === current \? 'last' : ''\}">\$\{v\}<\/span>`;/);
  // GC (y el cartel del QR grande del tablero) con la estética mexicana desde que se abre la sala
  assert.match(css, /html\.mx #gc \.gc-big-wrap > \.gc-big, html\.mx\.t2 #fb \.gc-big-wrap > \.gc-big \{ background: var\(--mx-papel\)/);
  assert.match(css, /html\.mx #fb \.fb-idle-auto \{ display: none; \}/, 'sin el autito de Las 500 Millas en la sala mexicana');
});

// GC de la Lotería Enchilada como el boceto aprobado (Cote, 1 ene: «Que quede igual como el que está en la pantalla.»)
test('GC de la Lotería: la carta grande sobre el panel de participantes, las dos anteriores chiquititas, destello y animaciones del boceto (Cote, 1 ene)', () => {
  const root = path.join(__dirname, '..', '..', 'public');
  const gc = fs.readFileSync(path.join(root, 'bingo-gc.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'tema-mexicana.css'), 'utf8');
  // solo en la sala mexicana: la clase gc-lot sale de la temática; el bingo normal sigue con su bolita y sus números
  assert.match(gc, /\$\('#gc'\)\.className = `th-\$\{st\.theme\}\$\{mx \? ' gc-lot' : ''\}`/);
  assert.match(gc, /<div class="gc-prev" hidden>\$\{st\.drawn\.slice\(-5, -1\)\.map\(\(v\) => ballHTML\(st, v, 'gcprev'\)\)\.join\(''\)\}<\/div>/);
  assert.match(gc, /setKeepQr\(\$\('#gc'\), html\)/, 'el GC normal se dibuja como siempre');
  // la grande, la anterior que se achica, las dos chiquititas, el destello y 34 papelitos
  for (const c of ['lot-o', 'lot-p', 'lot-h', 'lot-f', 'lot-a', 'lot-s']) assert.match(gc, new RegExp(`class="[^"]*${c}`), c);
  assert.match(gc, /for \(let k = 0; k < 34; k\+\+\)/);
  assert.match(gc, /const quiero = \[d\[n - 3\] \|\| 0, d\[n - 2\] \|\| 0, d\[n - 1\] \|\| 0\]/, 'la última y las dos anteriores');
  // sin salto a negro: la lámina nueva se carga antes de animar y las cartas no se vuelven a crear con cada aviso
  assert.match(gc, /const pre = new Image\(\); pre\.onload = ya; pre\.onerror = ya; pre\.src = L\.img\(quiero\[2\]\);/);
  assert.match(gc, /lotKeep\(\$\('#gc'\), html, lot\.el\)/);
  assert.match(gc, /if \(c !== keep\) el\.removeChild\(c\)/);
  // el orden y los tiempos del boceto: la anterior se achica, las chiquititas corren, la nueva cae; a los 600 ms destello y
  // papel picado; a los 640 ms quedan las chiquititas nuevas
  assert.match(gc, /lotRe\(lot\.h, 'lot-ou'\)[\s\S]*lotRe\(lot\.p, 'lot-mv'\); lotRe\(lot\.o, 'lot-by'\)[\s\S]*lotRe\(lot\.a, 'lot-in'\)[\s\S]*lotRe\(lot\.f, 'lot-on'\); lot\.papel\.forEach\(\(x\) => lotRe\(x, 'lot-ss'\)\);[^\n]*\}, 600\)\)[\s\S]*\}, 640\)\)/); // (2 ene: con la moneda al aterrizar)
  // las mismas curvas y tiempos del boceto
  assert.match(css, /#gc\.gc-lot \.lot-in \{ animation: lotN 1\.15s linear both; \}/);
  assert.match(css, /0% \{ transform: perspective\(160vh\) translateY\(-99\.56vh\) rotateY\(-1080deg\) rotate\(-14deg\); \}/, 'cae girando');
  assert.match(css, /55% \{ transform: perspective\(160vh\) translateY\(0\) rotateY\(0\) rotate\(0\) scale\(1\.06, \.9\); \}/, 'rebota');
  assert.match(css, /#gc\.gc-lot \.lot-ou \{ animation: lotU \.6s ease-in-out both; \}/);
  assert.match(css, /translate\(-25\.69vh, -2\.04vh\) rotate\(-360deg\) scale\(\.256\)/, 'se achica justo al lugar de la chiquitita');
  assert.match(css, /#gc\.gc-lot \.lot-mv \{ animation: lotM \.6s ease-in-out both; \}/);
  assert.match(css, /#gc\.gc-lot \.lot-by \{ animation: lotY \.5s ease-in both; \}/);
  assert.match(css, /#gc\.gc-lot \.lot-on \{ animation: lotF \.7s ease-out; \}/);
  assert.match(css, /#gc\.gc-lot \.lot-ss \{ animation: lotS 1\.5s cubic-bezier\(\.1, \.7, \.4, 1\); \}/);
  // medidas del boceto (1920x1080): la grande alineada abajo con la franja (6vh) y al borde derecho (5vh), entera (450:615)
  assert.match(css, /#gc\.gc-lot \.lot \{ position: absolute; right: 5vh; bottom: 6vh; z-index: 3; width: 37\.51vh; height: 51\.29vh;/);
  assert.ok(Math.abs(37.51 / 51.29 - 450 / 615) < 0.002, 'la carta grande tiene la forma de la lámina: se ve entera');
  assert.match(css, /#gc\.gc-lot \.lot-c \{ position: absolute; top: 17\.03vh; z-index: 2; width: 9\.6vh; height: 13\.16vh;/);
  // el QR verde, más chico, arriba del papel picado; «Escanea el código QR con tu celular» sigue en la franja
  assert.match(css, /html\.t2 #gc\.gc-lot \.gc-qr \{ left: 5vh; bottom: 27\.96vh; width: 18\.52vh; padding: \.75vh; background: #5ccc80; isolation: isolate; \}/);
  assert.match(css, /html\.t2 #gc\.gc-lot \.gc-qr \.qr \{ mix-blend-mode: multiply; \}/);
  // el bloque de la izquierda termina donde termina «Cartón lleno»
  assert.match(css, /html\.t2 #gc\.gc-lot \.gc-figure b\.long \{ width: min-content; max-width: none; \}/);
  // los participantes siguen a la vista (pestaña arriba del QR)
  assert.match(css, /html\.t2 #gc\.gc-lot \.gc-people, html\.t2 #gc\.gc-lot:has\(> \.gc-bottom:empty\) \.gc-people \{ position: absolute;/);
  // todo lo nuevo del GC va con gc-lot: el GC del bingo normal no cambia
  const nuevo = css.slice(css.indexOf('GC de OBS de la Lotería Enchilada'));
  for (const regla of nuevo.split('\n').filter((l) => /\{/.test(l) && /#gc/.test(l))) assert.match(regla, /#gc\.gc-lot/, regla);
  // el nombre del ganador entero, con la letra mexicana más ancha
  assert.match(gc, /<b\$\{mx \? '' : ` style="--n:/);
  assert.match(gc, /const fitWin = \(\) =>/);
});

test('GC de la Lotería en Frida: «Canta y Gana», no «Tarde de juegos» (el nombre automático de la sala de Frida; Cote, 1 ene)', async () => {
  const gc = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'bingo-gc.js'), 'utf8');
  assert.match(gc, /st\.tematica === 'mexicana' && st\.theme === 'frida' && \/\^\(\?:\(\?:Tarde\|Noche\) de juegos\|Los Juegos de\|El Bingo de\)\\b\/i\.test\(String\(st\.name \|\| ''\)\.trim\(\)\) \? 'Canta y Gana' : st\.name/);
  assert.match(gc, /<b class="gc-big-title">\$\{esc\(mx \? salaLot\(st\) : st\.name\)\}<\/b>/);
  // de dónde sale: el servidor le pone a la sala de Frida el nombre automático «Tarde de juegos» (aunque se escriba otro
  // nombre «de siempre»); un nombre escrito a mano se respeta y el GC lo muestra tal cual
  for (const [escrito, queda] of [['Tarde de juegos', 'Tarde de juegos'], ['Los Juegos de Frida', 'Tarde de juegos'], ['Canta y Gana', 'Canta y Gana']]) {
    const project = await srv.admin.post('/api/projects', { name: escrito, theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { name: escrito, theme: 'frida', patterns: ['lleno'], tematica: 'mexicana' });
    const st = await host(sid);
    assert.equal(st.name, queda, escrito);
    assert.equal(st.tematica, 'mexicana');
    await close(sid);
  }
});
