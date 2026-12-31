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
const NUMS = [55, 2, 48, 62, 67, 75, 1, 25];
// Abre la sala de Frida (con o sin la temática), elige la figura, saca los mismos números y devuelve lo que ven todos
async function jugar(tematica) {
  const project = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const { id: sid } = await srv.admin.post(`/api/projects/${project.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns: ['linea'], ...(tematica ? { tematica } : {}) });
  const p = await srv.join(sid, 'ANA', 'PRUEBA');
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['cruz'] });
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

test('las 75 cartas y el nombre están en un solo archivo, con los cambios de Cote del 31 dic', () => {
  assert.equal(LOTERIA.CARTAS.length, 75);
  assert.equal(new Set(LOTERIA.CARTAS).size, 75, 'sin cartas repetidas');
  assert.equal(LOTERIA.NOMBRE, 'Lotería Enchilada');
  assert.equal(LOTERIA.nombre(1), 'El Tequila');
  assert.equal(LOTERIA.nombre(2), 'El Chile');
  assert.equal(LOTERIA.nombre(4), 'El Mezcalito');
  assert.equal(LOTERIA.nombre(48), 'El Cantarito');
  assert.equal(LOTERIA.nombre(55), 'El Chilaquil');
  assert.equal(LOTERIA.nombre(62), 'El Mariachi Loco');
  assert.equal(LOTERIA.nombre(67), 'El Ajolote');
  assert.equal(LOTERIA.nombre(70), 'El Gusano');
  assert.equal(LOTERIA.nombre(75), 'La Chilindrina');
  assert.ok(['ambos', 'numero', 'carta'].includes(LOTERIA.CARTON));
});

test('la carta: número, nombre y el marco vacío mientras no está el dibujo', () => {
  const vacia = LOTERIA.html(4, 'x', []);
  assert.match(vacia, /lc-vacia/);
  assert.match(vacia, /<span class="lc-num">4<\/span>/);
  assert.match(vacia, /El Mezcalito/);
  assert.doesNotMatch(vacia, /<img/);
  const conDibujo = LOTERIA.html(4, 'x', [4]);
  assert.match(conDibujo, /<img src="img\/loteria\/04\.webp"/);
  assert.doesNotMatch(LOTERIA.html(4, '', [], 'numero'), /Mezcalito/); // solo el número
  assert.doesNotMatch(LOTERIA.html(4, '', [], 'carta'), /lc-num/); // solo la carta
  assert.match(LOTERIA.html(23, '', []), /La Coqueta/);
  assert.match(LOTERIA.html(1, '', [], '').replace(/&amp;/g, '&'), /El Tequila/);
});

test('con la temática: el estado lleva la carta de cada número; mismas reglas del bingo', async () => {
  const { sid, st, info, carton, pub } = await jugar('mexicana');
  assert.equal(st.tematica, 'mexicana');
  assert.deepEqual(st.drawn, NUMS);
  assert.deepEqual(st.cartas, NUMS.map((n) => LOTERIA.nombre(n)));
  assert.equal(st.cartas[0], 'El Chilaquil');
  assert.ok(Array.isArray(st.loteriaImgs));
  assert.equal(st.values, 75);
  assert.deepEqual(st.patterns, ['cruz']);
  assert.equal(info.tematica, 'mexicana');
  // los celulares reciben lo mismo
  assert.equal(pub.tematica, 'mexicana');
  assert.deepEqual(pub.cartas, st.cartas);
  // el «cartón al centro» del GC
  assert.equal(carton.title, 'Lotería Enchilada');
  assert.equal(carton.carta, LOTERIA.nombre(25));
  assert.match(carton.small, /La Frida/);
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
  // Mismas claves que con la temática, salvo las tres de la carta
  const mx = await jugar('mexicana');
  const extra = Object.keys(mx.st).filter((k) => !(k in st)).sort();
  assert.deepEqual(extra, ['cartas', 'loteriaImgs', 'tematica']);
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
