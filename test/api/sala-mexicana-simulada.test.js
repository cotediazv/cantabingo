// Sala mexicana (Cote, 31 dic, por Duet): «Cuando crea la sala simulada, no me permite crear la mexicana, po.» · «debería ser
// Frida, Tobalaba, Mercado Kennedy, ya, y con temática mexicana está bien.» · «Desde el momento que lo creo, la sala de juegos
// tiene que cambiar a temática mexicana, tiene que mostrar los juegos» (los mismos del panel del animador: Lotería Enchilada,
// El objeto más extraño, El Rosko de Frida, Festival del Despecho, La Hora de la Verdad y Karaoke) · «ya no tienen que salir
// los monos de KRB Stage. Eso es para las salas normales.» · «Tienen que salir más los objetos… El chile, o sea, el habanero».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { startServer } = require('../helpers');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const JUEGOS_MX = ['Lotería Enchilada', 'El objeto más extraño', 'La Corona de Frida', 'Festival del Despecho', 'La Hora de la Verdad', 'Karaoke'];

test('crear sala simulada: los tres locales y la casilla «Temática mexicana», igual que al crear el juego', () => {
  const app = read('public/app.js');
  const sim = app.slice(app.indexOf('views.simulada = async'), app.indexOf('// Centro de control: qué gráfica se ve'));
  for (const v of ['data-venue="frida"', 'data-venue="tobalaba"', 'data-venue="kennedy"', '>Mercado Kennedy<']) assert.ok(sim.includes(v), v);
  assert.match(sim, /<input type="checkbox" name="tematica" value="mexicana"> Temática mexicana/);
  assert.match(sim, /\.\.\.\(f\.tematica\.checked \? \{ tematica: 'mexicana' \} : \{\}\)/, 'la sala se crea con la temática solo si se marca');
});

for (const venue of ['frida', 'tobalaba', 'kennedy']) {
  test(`sala simulada mexicana en ${venue}: se crea, entran las personas virtuales y todas las pantallas pasan a la temática`, async () => {
    const srv = await startServer();
    try {
      const p = await srv.admin.post('/api/projects', { name: 'Noche de juegos', theme: venue, count: 60, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
      const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: venue, password: '', cardsPerPlayer: 1, isPublic: true, showName: true, patterns: ['linea'], tematica: 'mexicana' });
      const r = await srv.admin.post('/api/sim/start', { sid: s.id, n: 20 });
      assert.equal(r.n, 20);
      assert.equal((await srv.admin.get('/api/tema')).mx, true, 'desde que se crea: todas las pantallas a la temática mexicana');
      const pub = await srv.admin.get('/api/current');
      assert.equal(pub.sessions[0].tematica, 'mexicana');
      // el bingo es la Lotería Enchilada, a cartón lleno, y las personas virtuales juegan
      const h = await srv.admin.get(`/api/sessions/${s.id}/host/state`);
      assert.deepEqual(h.patterns, ['lleno']);
      assert.equal((await srv.admin.get('/api/sim')).n, 20, 'las personas virtuales, en la sala');
      // los juegos de la sala mexicana en Manual (los mismos del panel del animador)
      const gd = await srv.admin.get('/api/gamedraw');
      assert.equal(gd.mexicana, true);
    } finally { await srv.stop(); }
  });
}

test('una sala simulada normal sigue igual (sin la temática)', async () => {
  const srv = await startServer();
  try {
    const p = await srv.admin.post('/api/projects', { name: 'Noche de juegos', theme: 'kennedy', count: 60, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'kennedy', password: '', cardsPerPlayer: 1, isPublic: true, showName: true, patterns: ['linea'] });
    await srv.admin.post('/api/sim/start', { sid: s.id, n: 10 });
    assert.equal((await srv.admin.get('/api/tema')).mx, undefined);
    assert.equal((await srv.admin.get('/api/current')).sessions[0].tematica, undefined);
    assert.deepEqual((await srv.admin.get(`/api/sessions/${s.id}/host/state`)).patterns, ['linea']);
  } finally { await srv.stop(); }
});

test('la pantalla de la sala mexicana (tablero, GC y pv) muestra los seis juegos del panel del animador', () => {
  const app = read('public/app.js');
  const pv = read('public/pv.html');
  const lista = (src, re) => { const m = src.match(re); assert.ok(m, String(re)); return vm.runInNewContext(m[1]); };
  assert.deepEqual(Array.from(lista(app, /window\.SALA_JUEGOS_MX = (\[[^\]]*\])/)), JUEGOS_MX);
  assert.deepEqual(Array.from(lista(pv, /var SALA_JUEGOS_MX = (\[[^\]]*\])/)), JUEGOS_MX);
  // las salas normales, igual que antes
  const base = ['Bingo', 'El Rosko', 'El Festival', 'El objeto más extraño', '¿Quién quiere ser ganador?', 'Las 500 Millas'];
  assert.deepEqual(Array.from(lista(read('public/bingo-gc.js'), /window\.SALA_JUEGOS = (\[[^\]]*\])/)), base);
  assert.deepEqual(Array.from(lista(pv, /var SALA_JUEGOS_BASE = (\[[^\]]*\])/)), base);
});

test('sala mexicana: en vez de los conejos de KRB, los monitos que quedaron fuera de las 54 cartas (en espejo, sin tapar nada)', () => {
  const src = read('public/conejos.js');
  const objetos = vm.runInNewContext(src.match(/var OBJETOS = (\[[^\]]*\])/)[1]);
  // Cote, 31 dic: «Todos esos monitos que dejamos afuera, déjalos como monitos para rellenar» (sin La Chilindrina)
  assert.deepEqual(Array.from(objetos).sort(), ['beso', 'cactus', 'cempasuchil', 'chile', 'diablito', 'gallo', 'guitarra', 'paleta', 'rosa', 'tabasco', 'tajin', 'trompetista']);
  const LOTERIA = require('../../public/loteria-cartas.js');
  const nombres = LOTERIA.CARTAS.map((c) => (typeof c === 'string' ? c : c.nombre || c.name || '')).join(' | ');
  for (const fuera of ['El Chile', 'El Cactus', 'El Gallo', 'El Diablito', 'La Paleta', 'La Rosa', 'El Trompetista', 'El Beso', 'La Guitarra']) assert.ok(!nombres.includes(fuera), `${fuera} no es una de las 54`);
  assert.ok(!/chilindrina/i.test(src));
  for (const o of objetos) {
    const f = path.join(ROOT, 'public/img/loteria/relleno', `${o}.webp`);
    assert.ok(fs.existsSync(f), `${o}.webp`);
    assert.ok(fs.statSync(f).size < 60000, `${o}.webp liviano`);
  }
  assert.match(src, /function esMx\(\) \{ return \/\(\^\| \)mx\( \|\$\)\/\.test\(document\.documentElement\.className\); \}/, 'solo con la clase «mx» (sala mexicana)');
  assert.match(src, /if \(modoMx\) \{ d\.className \+= ' kcj-mx';/);
  assert.match(src, /var color = modoMx \? obj : COLORES\[turno % COLORES\.length\]/, 'los dos, el mismo personaje en espejo');
  // los conejos de siempre, iguales para las salas normales
  assert.match(src, /var COLORES = \['rojo', 'celeste', 'verde', 'amarillo', 'morado'\];/);
  assert.match(src, /var n = base \+ 'saludo-' \+ color \+ \(espejo \? '-espejo' : ''\);/);
  assert.match(read('public/styles.css'), /\.kcj\.kcj-mx\.kcj-espejo img \{ transform: scaleX\(-1\); \}/);
  assert.match(read('public/pv.html'), /\.kcj-mx\.kcj-espejo img \{ -webkit-transform: scaleX\(-1\); transform: scaleX\(-1\); \}/);
});

test('sala mexicana: el Festival es siempre el «Festival del Despecho» (Cote, 31 dic: «ES FESTIVAL DEL DESPECHO»), nunca «Festival de Frida»', async () => {
  const srv = await startServer();
  try {
    const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'], tematica: 'mexicana' });
    const ana = await srv.join(s.id, 'Ana', 'Pérez');
    const sinFrida = async (donde) => {
      for (const u of ['/api/vote', '/api/carton', `/api/sessions/${s.id}/state`, '/api/gamedraw', '/api/stage']) {
        const txt = JSON.stringify(await srv.admin.get(u));
        assert.doesNotMatch(txt, /Festival de (Frida|Mercado|Tobalaba)/, `${donde}: ${u}`);
      }
      assert.doesNotMatch(JSON.stringify(await srv.admin.get('/api/vote/host')), /Festival de (Frida|Mercado|Tobalaba)/, `${donde}: /api/vote/host`);
    };
    await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    await srv.admin.post('/api/gamedraw/free', { game: 'despecho' });
    await srv.admin.post('/api/vote/host', { action: 'signup', on: true });
    await srv.ok('POST', '/api/vote/join', { sid: s.id, token: ana.token, song: 'Rata de dos patas', artist: 'Paquita la del Barrio' });
    assert.equal((await srv.admin.get('/api/vote')).title, 'Festival del Despecho');
    assert.equal((await srv.admin.get('/api/carton')).title, 'Festival del Despecho');
    await sinFrida('jugando');
    // aunque el concurso de karaoke se arme por otro camino (el panel de siempre, un enlace viejo), en la sala mexicana es el Despecho
    await srv.admin.post('/api/vote/host', { action: 'reset' });
    await srv.admin.post('/api/vote/host', { action: 'mode', mode: 'karaoke' });
    const v = await srv.admin.get('/api/vote');
    assert.equal(v.title, 'Festival del Despecho');
    assert.equal(v.variante, 'despecho');
    await sinFrida('nuevo concurso');
    // y La Corona de Frida se llama así también en el cartón del GC
    await srv.admin.post('/api/gamedraw/free', { game: 'roskofrida' });
    await srv.admin.post('/api/wheels', { frida: true, players: ['ana', 'beto'], seconds: 60 });
    assert.equal((await srv.admin.get('/api/carton')).title, 'La Corona de Frida');
  } finally { await srv.stop(); }
});

test('sala normal: El Festival de siempre, con el nombre del local (sin cambios)', async () => {
  const srv = await startServer();
  try {
    const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
    await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'] });
    await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    await srv.admin.post('/api/gamedraw/free', { game: 'festival' });
    const v = await srv.admin.get('/api/vote');
    assert.equal(v.title, 'El Festival de Frida');
    assert.equal(v.variante, undefined);
  } finally { await srv.stop(); }
});
