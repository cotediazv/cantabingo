// Grand Prix: la lista de Cote (20 dic), puntos 7, 9 y 10. Lo que ya está en main se prueba de verdad; lo que falta queda
// como pendiente (skip/todo) con lo que tiene que comprobar, para que quien lo haga quite el «skip» y la prueba lo vigile.
// - Punto 7, «que gane la foto»: gana el orden en que los autos cruzan la meta en pantalla; los toques que llegan tarde no
//   cambian nada (vale también para El Gran Premio clásico).
// - Punto 9, volante apagado, «No se mueve mi auto»: el panel avisa «volante apagado» antes de la largada; el celular no dice
//   «El auto acelera solo».
// - Punto 10, preparación: etapa de preparación y prueba de volante sin tiempo fijo; la carrera parte solo cuando el animador
//   lo decide; largada en dos filas tipo F1, con el orden de una clasificación (quién llena más rápido una batería).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ENV = { env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } };

const setup = async (srv, cfg) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) await srv.join(sid, n, 'LISTA');
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  return { sid, host, st };
};

// ---------- Punto 7: que gane la foto ----------
test('Punto 7 (El Gran Premio clásico): gana el orden en que cruzan la meta, y los toques que llegan tarde no cambian nada', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host } = await setup(srv, { apuestaSeg: 0, metaToques: 10, baseToques: 0, topeSeg: 0 });
    await host('open'); let st = await host('go');
    assert.notEqual(st.cfg.modo, 'gp', 'modo clásico de toques');
    const hs = st.horses.filter((h) => !h.out); assert.ok(hs.length >= 3, 'al menos 3 autos (termina cuando cruza el penúltimo)');
    const [A, B] = hs; const E = hs[hs.length - 1];
    await wait(Math.max(0, st.run.start - st.now) + 1500); // hay toques creíbles juntados para cruzar la meta
    await srv.ok('POST', '/api/carrera/tap', { sid, token: A.token, n: 15 }); // A cruza primero
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'race', 'con 3 o más autos sigue hasta que cruce el penúltimo');
    await srv.ok('POST', '/api/carrera/tap', { sid, token: A.token, n: 200 }); // A ya cruzó: sus toques de después no cuentan
    // después cruzan los demás, en orden, cada uno con muchos más toques que A; el último no llega
    for (const h of hs.slice(1, -1)) { await wait(60); await srv.ok('POST', '/api/carrera/tap', { sid, token: h.token, n: 40 }); }
    st = await srv.admin.get('/api/carrera/host');
    assert.notEqual(st.phase, 'race', 'cruzó el penúltimo: termina');
    const order = st.last.order.map((o) => o.horse);
    assert.equal(order[0], A.horse, 'gana el que cruzó primero, aunque otros hayan tocado más');
    assert.equal(order[1], B.horse, '2.º el que cruzó segundo');
    assert.deepEqual(order.slice(0, -1), hs.slice(0, -1).map((h) => h.horse), 'todo el orden es el de la llegada a la meta');
    assert.equal(order[order.length - 1], E.horse, 'último el que no cruzó');
    // los toques que llegan tarde (después de terminar) no cambian el orden
    for (const h of [E, B, A]) await srv.call('POST', '/api/carrera/tap', { sid, token: h.token, n: 999 });
    await wait(300);
    const st2 = await srv.admin.get('/api/carrera/host');
    assert.deepEqual(st2.last.order.map((o) => o.horse), order, 'el orden de llegada queda igual');
    assert.equal(st2.last.winner, A.horse);
  } finally { await srv.stop(); }
});

test('Punto 7 (Grand Prix): lo que manda el volante después de terminar la carrera no cambia el orden de llegada', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000 });
    await host('open'); let st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 100);
    const hs = st.horses.filter((h) => !h.out);
    for (let i = 0; i < 4; i++) { await srv.ok('POST', '/api/carrera/drive', { sid, token: hs[0].token, th: 1, br: 0, hit: 0 }); await wait(150); }
    st = await host('stop'); assert.equal(st.phase, 'result');
    const order = st.last.order.map((o) => o.horse);
    for (const h of hs) { const r = await srv.ok('POST', '/api/carrera/drive', { sid, token: h.token, th: 1, br: 0, hit: 0 }); assert.equal(r.ok, false, 'después de terminar, el volante ya no mueve el auto'); }
    await wait(300);
    assert.deepEqual((await srv.admin.get('/api/carrera/host')).last.order.map((o) => o.horse), order, 'el orden de llegada queda igual');
  } finally { await srv.stop(); }
});

test.todo('Punto 7, la foto: dos autos que el servidor ve cruzar en el mismo instante (el mismo tick de 250 ms, `run.reach` igual) quedan en el orden en que cruzaron la meta en la pantalla, no por número de auto; hoy main empata por la hora de `run.reach` y, si es la misma, queda el orden de los pilotos');

// ---------- Punto 9: volante apagado ----------
test('Punto 9: el celular del piloto no dice el texto falso «El auto acelera solo»', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  // solo el texto que se ve (en comillas invertidas o simples), no los comentarios que cuentan la historia
  const visibles = ui.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(visibles, /El auto acelera solo/, 'el celular no dice «El auto acelera solo»');
});

test('Punto 9: el panel avisa «volante apagado» antes de la largada', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000 });
    let st = await host('open'); assert.equal(st.phase, 'bets');
    const hs = st.horses.filter((h) => !h.out);
    assert.ok(hs.every((h) => !h.vol), 'sin aviso del celular, todos con el volante apagado');
    await srv.ok('POST', '/api/carrera/drive', { sid, token: hs[0].token, th: 0.6, sen: 1 }); // sensor encendido
    await srv.ok('POST', '/api/carrera/drive', { sid, token: hs[1].token, th: 0, sen: 0 }); // sensor apagado
    st = await srv.admin.get('/api/carrera/host');
    const v = (h) => st.horses.find((x) => x.horse === h.horse).vol;
    assert.equal(v(hs[0]), 1, 'el que manda su volante aparece encendido');
    assert.equal(v(hs[1]), 0, 'el que manda sensor apagado aparece «volante apagado»');
    assert.equal(v(hs[2]), 0, 'el que no manda nada aparece «volante apagado»');
    assert.equal(st.phase, 'bets', 'el aviso no larga la carrera');
    const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
    assert.match(ui, /⚠ Volante apagado: \$\{off\.map/, 'el panel lo muestra en grande antes de largar');
    assert.match(fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8'), /Volante apagado/, 'también en /cc');
  } finally { await srv.stop(); }
});


// ---------- Punto 10: preparación ----------
test('Punto 10 (lo que ya hay): la carrera parte solo cuando el animador la larga, aunque se acabe el tiempo de elegir equipo', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, st: st0 } = await setup(srv, { apuestaSeg: 1, modo: 'gp', metaToques: 2000 });
    let st = await host('open'); assert.equal(st.phase, 'bets');
    await wait(1600); // pasó el tiempo de elegir equipo (1 s)
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'bets', 'sin largada del animador, no parte sola');
    assert.ok(!st.run, 'todavía no hay carrera');
    const r = await srv.ok('POST', '/api/carrera/drive', { sid, token: st0.horses[0].token, th: 1, br: 0, hit: 0 });
    assert.equal(r.ok, false, 'el auto no corre antes de la largada');
    st = await host('go'); assert.equal(st.phase, 'race', 'parte cuando el animador toca «go»');
  } finally { await srv.stop(); }
});

test.todo('Punto 10: antes de la largada hay una etapa de preparación y prueba de volante, sin tiempo fijo (no termina sola), en la que el servidor recibe el volante de cada piloto (hoy /api/carrera/drive antes de la carrera responde { ok: false } y solo existe la práctica local del celular)');

// ---------- Bloque B (Code 0 por Cote, 20 dic): preparación sin tiempo fijo, «Pista en pantalla» y después «Iniciar carrera» ----------
test('Bloque B: entre carreras la pista sale; el animador la pone con «Pista en pantalla», larga, y al terminar sale de nuevo', async () => {
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 30, modo: 'gp', metaToques: 2000 });
    let st = await host('open');
    assert.equal(st.phase, 'bets'); assert.equal(st.pista, false, 'al abrir la carrera, la pista no está');
    assert.equal(st.betsUntil, 0, 'la preparación no tiene tiempo fijo');
    st = await host('pista'); assert.equal(st.pista, true, '«Pista en pantalla»'); assert.equal(st.phase, 'bets', 'todavía no larga');
    st = await host('go'); assert.equal(st.phase, 'race'); assert.equal(st.pista, true, 'durante la carrera la pista siempre está');
    await wait(Math.max(0, st.run.start - st.now) + 100);
    st = await host('stop'); assert.equal(st.phase, 'result'); assert.equal(st.pista, false, 'al terminar, la pista sale y queda el GC');
    st = await host('open'); assert.equal(st.pista, false, 'la carrera siguiente parte sin pista');
    const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
    assert.match(ui, /data-cr="pista">🛣️ Pista en pantalla/, 'el botón en el panel');
    assert.match(fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8'), /Pista en pantalla/, 'también en /cc');
  } finally { await srv.stop(); }
});

test('Bloque B: en El Gran Premio clásico la pista siempre está y el tiempo de elegir equipo sigue igual', async () => {
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 30, metaToques: 10 });
    const st = await host('open'); assert.equal(st.pista, true); assert.ok(st.betsUntil > 0);
  } finally { await srv.stop(); }
});

// ---------- Bloque C (decisiones 1 a 4 de Cote, 20 dic): pista de noche, 3 carriles, autitos chocadores, 3 lado a lado ----------
test('Bloque C: la pista del Grand Prix es de noche, con 3 carriles (2 líneas a la misma distancia) y autitos chocadores que caben 3 lado a lado', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /noche: \{ nombre: 'Circuito nocturno'[^\n]*noche: true \}/, 'la pista de noche');
  assert.match(ui, /if \(st\.cfg && st\.cfg\.modo === 'gp'\) return 'noche';/, 'el Grand Prix corre siempre de noche');
  assert.match(ui, /for \(let i = 1; i < 3; i\+\+\) \{ const inset = \(T \* i\) \/ 3;/, '2 líneas, a un tercio y dos tercios del ancho');
  assert.match(ui, /const carShapeGP = /, 'el autito chocador');
  assert.match(ui, /g\.gp \? \(\(g\.T \/ 3\) \* 0\.8/, 'del ancho de un tercio de la pista: caben 3 lado a lado');
  assert.match(ui, /const roundRect = /, 'la forma de la pista no cambia (el mismo rectángulo con bordes curvados)');
});

// ---------- Bloque E (Code 0 por Cote, 20 dic): grilla en dos filas tipo F1 y clasificación por batería ----------
test('Bloque E: la largada es en dos filas tipo F1 (dos autos por fila, uno a cada lado) y la clasificación por batería da la pole', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000, vueltas: 3 });
    let st = await host('open');
    const live = st.horses.filter((h) => !h.out); assert.ok(live.length >= 4);
    const byLar = live.slice().sort((a, b) => a.lar - b.lar);
    assert.deepEqual(byLar.map((h) => h.lar), live.map((_, i) => i + 1), 'cada auto con su lugar en la grilla');
    byLar.forEach((h, i) => assert.equal(h.gl, i % 2 ? 0.94 : -0.94, 'uno a cada lado de la pista, alternados'));
    assert.ok(byLar[0].adv > byLar[1].adv && byLar[1].adv > byLar[2].adv, 'la pole adelante, y cada fila detrás de la anterior');
    assert.ok(Math.abs((byLar[0].adv - byLar[2].adv) - (byLar[1].adv - byLar[3].adv)) <= 0.11, 'las filas, a la misma distancia');
    // la clasificación: el último de la grilla acelera a fondo primero y gana la pole
    st = await host('clasif');
    const last = byLar[byLar.length - 1];
    const riders = (await srv.admin.get('/api/carrera/host')).horses;
    const tk = {}; for (const h of riders) tk[h.horse] = h.token;
    for (let i = 0; i < 9; i++) { await srv.ok('POST', '/api/carrera/drive', { sid, token: tk[last.horse], th: 1, sen: 1 }); await wait(450); }
    st = await srv.admin.get('/api/carrera/host');
    const q = st.horses.find((h) => h.horse === last.horse);
    assert.ok(q.q && q.q.at > 0, 'llenó su batería');
    assert.equal(q.lar, 1, 'el primero en llenar la batería larga en la pole');
    assert.equal(q.gl, -0.94, 'la pole, adentro');
    st = await host('pista'); st = await host('go');
    assert.equal(st.run && st.phase, 'race');
    const pole = st.horses.find((h) => h.horse === last.horse); const other = st.horses.find((h) => h.lar === 2);
    assert.ok(pole.adv > other.adv, 'en la carrera, la pole parte adelante');
  } finally { await srv.stop(); }
});
