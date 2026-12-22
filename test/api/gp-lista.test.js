// Grand Prix: la lista de Cote (20 dic), puntos 7, 9 y 10. Lo que ya está en main se prueba de verdad; lo que falta queda
// como pendiente (skip/todo) con lo que tiene que comprobar, para que quien lo haga quite el «skip» y la prueba lo vigile.
// - Punto 7, «que gane la foto»: gana el orden en que los autos cruzan la meta en pantalla; los toques que llegan tarde no
//   cambian nada (vale también para El Gran Premio clásico).
// - Punto 9, volante apagado, «No se mueve mi auto»: el panel avisa «volante apagado» antes de la largada; el celular no dice
//   «El auto acelera solo».
// - Punto 10, preparación: etapa de preparación y prueba de volante sin tiempo fijo; la carrera parte solo cuando el animador
//   lo decide; largada en dos filas tipo F1, con el orden de una clasificación (1 minuto de toques de los pilotos).
//
// LO DEL SERVIDOR PARA LA GRILLA Y LA CLASIFICACIÓN (code0/gp-servidor; para el panel, la tele y los celulares):
//  GET /api/carrera/host y GET /api/carrera:
//   - `horses[i].grid` (modo gp, desde «open»): { pos (1 = pole), fila ('adentro' | 'afuera'), adv (toques de ventaja), lat (-0,4 adentro, +0,4 afuera) }.
//     Largada en dos filas tipo F1: la pole por dentro y adelante; cada auto medio puesto (largadaToques/2) detrás del anterior,
//     alternando. 1.ª carrera: por número de auto, o por la clasificación si se corrió; desde la 2.ª, por el orden de llegada.
//     En la carrera, `horses[i].lat` parte en su fila hasta que el celular mande el suyo.
//   - `clas` (en la preparación, si se largó la clasificación): { start, end, live, done, c: {equipo: toques del piloto}, order: [equipos] }.
//  POST /api/carrera/host, acciones nuevas:
//   - `clasif`: en la preparación de la 1.ª carrera (modo gp, después de «open»), larga la clasificación tras la cuenta regresiva:
//     1 minuto (CARRERA_CLAS_MS), solo tocan los pilotos; la grilla por cantidad de toques (Cote por Code 0, 20 dic).
//   - `clasifstop`: la termina ahora (por los toques que llevan). Sola termina al minuto.
//   - «go» no larga mientras corre la clasificación (409).
//  POST /api/carrera/tap durante la clasificación (piloto): { ok, clas: true, horse, c (sus toques) }; el público: { ok: false, clas: true }.
//  Empate en la meta (punto 7): si dos autos cruzan en el mismo tick, gana el que pasó más allá (`cruzan()` en carrera.js, los dos modos).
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
    await host('open'); let st = await host('go', { forzar: 1 });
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
    await host('open'); let st = await host('go', { forzar: 1 });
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

test('Punto 7, la foto: dos autos que cruzan la meta en el mismo tick quedan en el orden en que la cruzaron (el que pasó más allá), no por número de auto', () => {
  const { cruzan } = require('../../carrera.js');
  const car = (horse, d) => ({ r: { horse }, d });
  // el auto 0 (número más bajo) cruzó apenas; el 3 pasó más allá en el mismo tick: va primero
  assert.deepEqual(cruzan([car(0, 100.2), car(3, 101.5), car(1, 99)], 100, {}).map((x) => x.r.horse), [3, 0]);
  // los que ya habían cruzado no cuentan de nuevo
  assert.deepEqual(cruzan([car(0, 100), car(3, 101.5)], 100, { 3: 1 }).map((x) => x.r.horse), [0]);
  // exactamente iguales: el orden de la lista (la que ya va ordenada por distancia)
  assert.deepEqual(cruzan([car(4, 100), car(2, 100)], 100, {}).map((x) => x.r.horse), [4, 2]);
  // checkEnd usa esta misma cuenta en los dos modos
  const src = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');
  assert.match(src, /for \(const x of cruzan\(st, c\.metaToques, run\.reach\)\)/);
});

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
    st = await host('go', { forzar: 1 }); assert.equal(st.phase, 'race', 'parte cuando el animador toca «go»');
  } finally { await srv.stop(); }
});

test.todo('Punto 10: antes de la largada hay una etapa de preparación y prueba de volante, sin tiempo fijo (no termina sola), en la que el servidor recibe el volante de cada piloto (hoy /api/carrera/drive antes de la carrera responde { ok: false } y solo existe la práctica local del celular)');
test('Punto 5 y 10: la largada del Grand Prix es en dos filas tipo F1, con la pole por dentro', async () => {
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000, largadaToques: 6 });
    const st = await host('open');
    const gs = st.horses.filter((h) => !h.out).map((h) => h.grid).sort((a, b) => a.pos - b.pos);
    assert.equal(gs.length, 5);
    assert.deepEqual(gs.map((x) => x.fila), ['adentro', 'afuera', 'adentro', 'afuera', 'adentro'], 'dos filas, alternando; la pole por dentro');
    assert.ok(gs[0].lat < 0 && gs[1].lat > 0, 'adentro = lat negativo, afuera = positivo');
    for (let i = 1; i < gs.length; i++) assert.ok(gs[i - 1].adv > gs[i].adv, 'cada auto un poco más atrás que el anterior');
    assert.equal(Math.round((gs[0].adv - gs[2].adv) * 10) / 10, 14.2, '16 m entre dos del mismo lado');
    assert.ok(gs.every((x) => x.adv < 0), 'toda la grilla queda ANTES de la meta: los autos la cruzan al partir (Code 0, 20 dic)');
    assert.equal(gs[0].adv, -9.6, 'grilla reglamentaria: la nariz de la pole 8 m antes de la meta'); assert.equal(gs[0].adv - gs[1].adv, 7.1, '8 m (1,43 largos) entre un puesto y el siguiente');
    const st2 = await host('go', { forzar: 1 });
    const pole = st2.horses.find((h) => h.grid && h.grid.pos === 1);
    assert.equal(pole.adv, gs[0].adv, 'en la carrera parte con su ventaja de la grilla'); assert.equal(pole.lat, gs[0].lat, 'y en su fila');
    assert.ok(pole.d < 0, 'al largar todavía está detrás de la meta');
  } finally { await srv.stop(); }
});
test('Punto 5: la clasificación es de 1 minuto, solo tocan los pilotos y la grilla va por cantidad de toques', async () => {
  // Cote por Code 0 (20 dic): «Primero, clasificación… los cinco pilotos… apretaban el botón en la pantalla»; «de un minuto
  // con un contador en pantalla… el que haga más tap queda en primer lugar»
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_CLAS_MS: '2500' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const tok = {};
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) tok[n] = (await srv.join(sid, n, 'PILOTO')).token;
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const pub = (await srv.join(sid, 'PUB0', 'X')).token;
    st = await host('open');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'clasif' })).status, 200);
    st = await srv.admin.get('/api/carrera/host'); assert.ok(st.clas && !st.clas.done);
    assert.equal(st.clas.end - st.clas.start, 2500, 'dura lo fijado (1 minuto en el sitio)');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'go' })).status, 409, '«go» espera la clasificación');
    await wait(250);
    const riders = st.riders || []; const tkOf = (h) => h.token;
    const hs = st.horses.filter((h) => !h.out); assert.equal(hs.length, 5);
    // el público no suma
    const rp = await srv.ok('POST', '/api/carrera/tap', { sid, token: pub, n: 30 }); assert.equal(rp.ok, false); assert.equal(rp.clas, true);
    // cada piloto toca una cantidad distinta: el 3.º auto, el que más; el 1.º, el que menos
    const plan = [1, 4, 7, 3, 2]; await wait(300); // creíble: hasta 16 toques por segundo
    for (let k = 1; k <= 3; k++) {
      for (let i = 0; i < 5; i++) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: tkOf(hs[i]), n: plan[i] * k }); assert.equal(r.ok, true, 'el piloto suma'); assert.equal(r.c, plan[i] * k); }
      await wait(500);
    }
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.clas.live, true); assert.equal(st.clas.c[hs[2].horse], 21, 'el conteo de toques de cada piloto, en vivo');
    assert.equal(st.clas.c[hs[0].horse], 3); assert.ok(Object.values(st.clas.c).reduce((a, v) => a + v, 0) === 17 * 3, 'el toque del público no cuenta');
    await wait(Math.max(0, st.clas.end - st.now) + 1200); // termina sola al minuto
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.clas.done, true, 'terminó sola');
    const want = [2, 1, 3, 4, 0].map((i) => hs[i].horse);
    assert.deepEqual(st.clas.order, want, 'la grilla por cantidad de toques');
    const pole = st.horses.find((h) => h.grid && h.grid.pos === 1);
    assert.equal(pole.horse, hs[2].horse); assert.equal(pole.grid.fila, 'adentro');
    assert.equal(st.horses.find((h) => h.horse === hs[0].horse).grid.pos, 5);
    const late = await srv.ok('POST', '/api/carrera/tap', { sid, token: tkOf(hs[0]), n: 999 }); assert.notEqual(late.c, 999, 'después del minuto no suma');
    st = await host('go', { forzar: 1 }); assert.equal(st.phase, 'race');
  } finally { await srv.stop(); }
});

test('Punto 5: «Terminar clasificación» la corta antes y ordena por los toques que llevan', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const tok = {};
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) tok[n] = (await srv.join(sid, n, 'PILOTO')).token;
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    st = await host('open'); st = await host('clasif');
    assert.equal(st.clas.end - st.clas.start, 60000, '1 minuto');
    await wait(250);
    const riders = st.riders || []; const hs = st.horses.filter((h) => !h.out); const tkOf = (h) => h.token;
    await srv.ok('POST', '/api/carrera/tap', { sid, token: tkOf(hs[4]), n: 5 });
    await srv.ok('POST', '/api/carrera/tap', { sid, token: tkOf(hs[1]), n: 3 });
    st = await host('clasifstop');
    assert.equal(st.clas.done, true); assert.equal(st.clas.order[0], hs[4].horse); assert.equal(st.clas.order[1], hs[1].horse);
  } finally { await srv.stop(); }
});

test('Punto 5 (estructura): el Grand Prix tiene la misma estructura que El Gran Premio (mismas carreras y final de máximo 8)', async () => {
  const { tbPlan } = require('../../carrera.js');
  for (const n of [9, 16, 17, 30]) for (const k of tbPlan(n).sizes) assert.ok(k <= 8, 'carreras de clasificación de máximo 8');
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000 });
    const st = await host('open'); assert.equal(st.races, 3, '5 pilotos: 3 carreras, igual que El Gran Premio (5 → 4 → 3)');
  } finally { await srv.stop(); }
});

// ---------- Bloque B (Code 0 por Cote, 20 dic): preparación sin tiempo fijo, «Pista en pantalla» y después «Iniciar carrera» ----------
test('Bloque B: entre carreras la pista sale; el animador la pone con «Pista en pantalla», larga, y al terminar sale de nuevo', async () => {
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 30, modo: 'gp', metaToques: 2000 });
    let st = await host('open');
    assert.equal(st.phase, 'bets'); assert.equal(st.pista, false, 'al abrir la carrera, la pista no está');
    assert.equal(st.betsUntil, 0, 'la preparación no tiene tiempo fijo');
    st = await host('pista'); assert.equal(st.pista, true, '«Pista en pantalla»'); assert.equal(st.phase, 'bets', 'todavía no larga');
    st = await host('go', { forzar: 1 }); assert.equal(st.phase, 'race'); assert.equal(st.pista, true, 'durante la carrera la pista siempre está');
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
  assert.match(ui, /g\.gp \? \(\(g\.T \/ 3\) \* 0\.92/, 'grandes, del ancho de un tercio de la pista: caben 3 lado a lado');
  assert.match(ui, /ctx\.setLineDash\(\[\]\); ctx\.lineWidth = Math\.max\(1, g\.lw \* 0\.025\)/, 'las 2 líneas finas y sin cortes (v8)');
  assert.doesNotMatch(ui.slice(ui.indexOf('const carShapeGP'), ui.indexOf('const carSprites')), /strokeStyle = '#fff'/, 'el autito sin contorno blanco');
  assert.match(ui, /const roundRect = /, 'la forma de la pista no cambia (el mismo rectángulo con bordes curvados)');
});

// ---------- Física: nadie atraviesa al de adelante (Code 0, 20 dic) ----------
test('Física: aunque pase más de un largo de auto entre dos avisos, el de atrás no atraviesa al de adelante en su carril', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000, largadaToques: 0 });
    await host('open'); let st = await host('go', { forzar: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 100);
    const hs = st.horses.filter((h) => !h.out); const A = hs[0].token; const B = hs[1].token;
    const drive = (t, o) => srv.ok('POST', '/api/carrera/drive', { sid, token: t, br: 0, hit: 0, ...o });
    let ra; let rb;
    for (let i = 0; i < 12; i++) { rb = await drive(B, { th: 1, lat: 0 }); ra = await drive(A, { th: 0, lat: 0 }); await wait(100); }
    assert.ok(rb.d > ra.d + 1, `B adelante (B ${rb.d}, A ${ra.d})`);
    // B casi parado; A a fondo y avisando cada 1,2 s (tramos largos): no lo atraviesa
    for (let i = 0; i < 8; i++) { rb = await drive(B, { th: 0.05, lat: 0 }); ra = await drive(A, { th: 1, lat: 0 }); await wait(1200); }
    rb = await drive(B, { th: 0.05, lat: 0 });
    assert.ok(ra.d < rb.d, `A queda detrás de B (A ${ra.d}, B ${rb.d})`);
  } finally { await srv.stop(); }
});

// ---------- Punto 13 (Cote, 20 dic): la estrella y el final de cada carrera ----------
test('Punto 13: cada batería (la estrella del Grand Prix) da +30 % de potencia por 2 s; el equipo con más, +200 y el 2.º, +100', async () => {
  const fis = fs.readFileSync(path.join(__dirname, '../../gp-fisica.js'), 'utf8');
  assert.match(fis, /const GP_BASE = 0\.7;/, 'sin batería, el auto anda al 70 %; con la batería llena, al 100 % (+30 %)');
  const srv = await startServer(ENV);
  try {
    const { host } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000 });
    let st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.cfg.gpBatSeg, 2, 'la batería llena dura 2 s');
    await host('open'); st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 100);
    st = await host('stop');
    assert.ok(Array.isArray(st.last.bats), 'al final de la carrera, el ranking de baterías');
    for (const b of st.last.bats) assert.ok([0, 100, 200].includes(b.pts), 'solo +200 (el que más) y +100 (el 2.º)');
  } finally { await srv.stop(); }
});

test('Punto 13: al terminar, primero los lugares (1.º al 4.º y el 5.º eliminado al final), después los puntajes del 1.º, 2.º y 3.º', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpStep = \(l, pos, horse\) => \(l\.out === horse \? l\.order\.length - 1 : pos - 1\);/, 'los lugares en orden y el eliminado al final');
  assert.match(ui, /const gpPtsD = \(l, pos\) => l\.order\.length \+/, 'los puntajes, después de todos los lugares');
  assert.match(ui, /pos <= 3 \?/, 'solo los puntajes del podio');
});

// ---------- Puntos 9 y 10 (Code 0 por Cote, 20 dic: «te da medio segundo para poder aceptar el permiso») ----------
test('Puntos 9 y 10: no larga mientras un piloto de verdad tenga el volante apagado; con el volante encendido, larga', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, st: st0 } = await setup(srv, { apuestaSeg: 0, modo: 'gp', metaToques: 2000 });
    await host('open');
    const r = await srv.admin.call('POST', '/api/carrera/host', { action: 'go' });
    assert.equal(r.status, 409, 'con volantes apagados, «go» no larga');
    assert.match(JSON.stringify(r.body || r.data || r), /Volante apagado/, 'y dice cuál');
    for (const h of st0.horses) await srv.ok('POST', '/api/carrera/drive', { sid, token: h.token, th: 0, sen: 1 }); // cada celular: «volante encendido»
    const st = await host('go'); assert.equal(st.phase, 'race', 'con todos los volantes encendidos, larga');
  } finally { await srv.stop(); }
});

test('Puntos 9 y 10: en el iPhone, primero «Activar volante» (solo el permiso) y después la pantalla completa; el botón está en espera, preparación y carrera', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpGo = \(\) => \{ if \(gpNeedOn\(\)\) \{ gpPermAt = Date\.now\(\); gpWheelOn\(true\); gpVidPrep\(\); return false; \}/, 'el primer toque pide solo el permiso (el video parte escondido, sin pantalla completa: 21 dic)');
  assert.match(ui, /¡Eres piloto![^\n]*gpGuia\(\)/, 'en la espera');
  assert.match(ui, /st\.cfg\.modo === 'gp' \? gpPreLarga\(st, rider\)/, 'en la preparación'); assert.match(ui, /<p class="gp-escu">Tu escudería es el \$\{gpTeam\(h\)\}<\/p>\$\{gpGuia\(\)\}/);
  assert.match(ui, /<div class="gp-enter">\$\{gpGuia\(\)\}<\/div>/, 'en la carrera');
});

// ---------- El tablero del Grand Prix como la ilustración v8 y la grilla pintada (Code 0, 20 dic) ----------
test('Tablero v8: «GRAND PRIX», la vuelta con segmentos, filas ordenadas con batería, una franja y el QR; la grilla pintada con POLE', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpTabOn = \(st\) => lastModo === 'gp' && \(st\.phase === 'bets' \|\| st\.phase === 'race'\)/);
  assert.match(ui, /<b class="gpt-t">Grand Prix<\/b>/); assert.match(ui, /class="gpt-ls" data-gtls/);
  assert.match(ui, /Toca tu celular y llena la batería <em>= Turbo<\/em>/);
  assert.match(ui, /<p>Escanea el código QR con tu celular<\/p>/);
  assert.match(ui, /const lbl = h\.grid\.pos === 1 \? 'POLE' : String\(h\.grid\.pos\);/, 'la grilla pintada, con POLE');
  assert.match(ui, /box\.classList\.toggle\('gps-in', gpS && !gpNoPista\(st\) && st\.phase === 'bets'\);/, 'en el GC, las tarjetas dentro del cuadro');
});

// Prueba de Cote en el sitio (20 dic) y su corrección (Cote por Code 0, 20 dic): en la sala simulada, en la clasificación
// tocan los pilotos virtuales, cada uno a su ritmo
test('Sala simulada: en la clasificación los pilotos virtuales tocan, cada uno a su ritmo', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_MODO: 'gp' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'frida', count: 60 });
    await srv.admin.post('/api/sim/start', { sid, n: 30 });
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    await srv.admin.post(`/api/sessions/${sid}/stage`, { s: 'carrera' }).catch(() => {});
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    await host('open'); st = await host('clasif');
    await wait(Math.max(0, st.clas.start - st.now) + 4500);
    st = await srv.admin.get('/api/carrera/host');
    const vals = Object.values(st.clas.c);
    assert.ok(vals.filter((v) => v > 0).length >= 3, `tocan: ${JSON.stringify(st.clas.c)}`);
    assert.ok(new Set(vals).size > 1, 'cada uno a su ritmo');
    await srv.admin.post('/api/sim/stop').catch(() => {});
  } finally { await srv.stop(); }
});

// El flujo completo de Cote (por Code 0, 20 dic): en la clasificación el piloto ve solo «CLASIFICACIÓN» y su botón; al
// terminar, «Largas N.º»; nombres completos al llamarlos y en las tablas, solo el nombre en los autos y en el GC en carrera
test('Flujo de Cote: pantalla del piloto en la clasificación, «Largas N.º» y solo el nombre en los autos y el GC', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const m = ui.match(/const soloNombre = (\(n\) => \{.*?\});\n/); assert.ok(m, 'soloNombre');
  const soloNombre = eval(m[1]); // eslint-disable-line no-eval
  assert.equal(soloNombre('JOSÉ MIGUEL DÍAZ'), 'JOSÉ'); assert.equal(soloNombre('ANA PÉREZ'), 'ANA'); assert.equal(soloNombre('BETO'), 'BETO');
  assert.match(ui, /const text = soloNombre\(h\.name\)/, 'las etiquetas de los autos en la pista');
  assert.match(ui, /<b data-fit>\$\{esc\(h\.name\)\}<\/b>/, 'las tarjetas del GC: nombre y apellido (Cote, 20 dic)');
  assert.match(ui, /🏁 Largas \$\{lp\}\.º<\/div>/, '«Largas N.º» al terminar la clasificación (sin «Así quedaste»)'); assert.doesNotMatch(ui, /Así quedaste en la clasificación/);
  assert.match(ui, /CLASIFICACIÓN<b data-cd>/); assert.match(ui, /st\.clas && !st\.clas\.done && rider \? body :/, 'en la clasificación, nada más que el botón');
  assert.match(ui, /<li class="\$\{l\.out === o\.horse \? 'gp-fuera' : ''\}"/, 'el 5.º, eliminado: la fila tachada y de otro color (Cote, 21 dic: sin escribir «eliminado»)'); assert.doesNotMatch(ui, /' · eliminado'/);
  // los nombres completos siguen en el panel (la lista de pilotos) y en las tablas de posiciones
  assert.match(ui, /<b>\$\{esc\(h\.hname\)\}<\/b><span>\$\{esc\(h\.name\)\}/);
});

// Cote en vivo (20 dic): «No se puede hacer eso. Son autitos chocadores» (el verde encima del amarillo cerca de la meta). En la
// tele y el GC, un auto del Grand Prix nunca se dibuja encima de otro: si se tocan de largo y de lado, queda justo detrás.
test('Grand Prix en la tele: los autos nunca se dibujan uno encima del otro', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const q = hg\.find\(\(o\) => Math\.abs\(o\.p - p\) < Lc && Math\.abs\(o\.gl - gl\) < Wl\); if \(!q\) break; p = q\.p - Lc \* 1\.001;/);
  assert.match(ui, /if \(s\.gpo > want\) s\.gpo = want;/, 'ni mientras vuelve a su lugar');
  assert.match(ui, /let dp = s\.p \+ \(s\.gpo \|\| 0\);/, 'se dibuja donde quedó'); assert.match(ui, /let f = \(dp \/ M\) \* V;/);
});

// Falla en vivo (Cote, 20 dic): en la carrera 2 el volante quedó apagado y el auto no avanzó. Entre carreras el volante no se
// apaga: si el sensor calla, se vuelve a escuchar solo; en la carrera, con el permiso perdido, basta tocar la pantalla.
test('Grand Prix: el volante no se apaga entre carreras', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpRevive = \(\) => \{/);
  assert.match(ui, /window\.removeEventListener\('devicemotion', gpMotion\); window\.addEventListener\('devicemotion', gpMotion\);/);
  assert.match(ui, /gpBeat = setInterval\(\(\) => \{ gpRevive\(\);/, 'en la preparación y el resultado, cada segundo');
  assert.match(ui, /const send = \(pre\) => \{ gpRevive\(\);/, 'en la carrera');
  assert.match(ui, /host\.addEventListener\('click', \(e\) => \{ if \(e\.target\.closest\('\[data-gpon\]'\)\) return; if \(gpNeedOn\(\)\) \{ gpPermAt = Date\.now\(\); gpWheelOn\(true\); \} else gpRevive\(\); \}\);/, 'tocar la pantalla lo enciende (con un toque completo: el iPhone no pide el permiso al apoyar el dedo)');
  assert.match(ui, /webkitendfullscreen', \(\) => \{ gpRevAt = 0; setTimeout\(gpRevive, 1600\); \}/, 'al salir de la pantalla completa (el video sigue andando)');
});

// Cote (20 dic): «cuando diga lista la grilla, así largan en dos filas, tienes que mostrarme una animación de cómo llegan…
// solamente a sus lugares en la grilla de largada». Al terminar la clasificación, la pista se ve unos segundos y los autos
// entran manejando desde atrás hasta su casilla, en el orden de la clasificación (la pole primero).
test('Grand Prix: al terminar la clasificación, los autos llegan manejando a su lugar en la grilla', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const srv = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');
  assert.match(srv, /fin: s\.clas\.fin \|\| 0, live: clasLive\(s, now\)/, 'el servidor dice cuándo terminó');
  assert.match(ui, /const gpNoPista = \(st\) => st\.pista === false && !\(st\.clas && st\.clas\.done && st\.clas\.fin && snow\(\) - st\.clas\.fin < 7000\);/);
  assert.match(ui, /s\.ent = \{ t0: now \+ i \* 500, from: goal\[hk\] - D, dur: 2600 \}/, 'uno tras otro, en el orden de la clasificación');
  assert.match(ui, /else if \(gpClasSeen === ck\)/, 'solo si se vio la clasificación corriendo');
});

// ---------- Lista del 21 dic, prioridad 1: las fallas del volante y del video, y la pantalla del piloto «menos es más» ----------
test('Fallas 28, 29, 36 y 21 y regla 37: la pantalla completa de verdad, el video sigue andando, la pantalla no se apaga y el dibujo no se congela', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpFsReal = \(\) => !!\(document\.fullscreenElement \|\| document\.webkitFullscreenElement \|\| \(gpVid\.v && gpVid\.v\.webkitDisplayingFullscreen\)\);/, 'se mira si de verdad está a pantalla completa');
  assert.match(ui, /const fs = gpFsReal\(\); const vfs = gpVid\.on && fs; host\.classList\.toggle\('gp-fs', fs\);/, 'si el iPhone no dejó entrar, se ve el botón (antes: ni vista ni botón)');
  assert.match(ui, /const dog = setInterval\(\(\) => \{ if \(Date\.now\(\) - S\.lastT > 250\) frame\(\); \}, 250\);/, 'el vigilante: el dibujo de la carrera no se congela al entrar al video');
  assert.match(ui, /navigator\.wakeLock\.request\('screen'\)/, 'la pantalla no se apaga entre carreras');
  assert.match(ui, /gpCenter\(\); gpWakeOn\(\);/);
  assert.doesNotMatch(ui, /pl\.then\(enter\)\.catch\(\(\) => gpVideoOff\(\)\)/, 'si falla, el video no se apaga');
  assert.match(ui, /if \(v\.readyState >= 1 && !v\.paused\) enter\(\);/, 'con el video andando, vuelve a pantalla completa en el mismo toque');
  assert.match(ui, /if \(fs && gpNeedOn\(\)\) \{ if \(!gpVid\.deadAt\) gpVid\.deadAt = Date\.now\(\); else if \(Date\.now\(\) - gpVid\.deadAt > 4000\)/, 'si el volante muere a pantalla completa, sale para que aparezca el botón');
  assert.match(ui, /tt = `Largas \$\{lp\}\.º`; sub = 'Esperando la largada';/, 'entre carreras, dentro del video: en qué puesto larga');
});
test('Puntos 24, 25, 30, 34 y 35: un solo botón «Toca aquí» paso a paso; antes de la clasificación, la pantalla del toque ya armada', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const src = ui.slice(ui.indexOf('let gpPermAt = 0;'), ui.indexOf('const gpGuia = '));
  const ctx = { gpNeedOn: () => false, gpFsReal: () => false, gpVid: {}, Date, navigator: { userAgent: 'iPhone', maxTouchPoints: 5 } };
  const f = new Function(...Object.keys(ctx), `${src}; return { gpPaso, gpPasoIn, gpMarca, setPerm: (t) => { gpPermAt = t; } };`)(...Object.values(ctx));
  assert.equal(f.gpPaso(), 'rota'); assert.match(f.gpPasoIn('rota'), /esquina de arriba a la derecha\. Toca el candado/);
  ctx.gpVid.was = 1; assert.equal(f.gpPaso(), 'volver', 'si se salió: el mismo botón para volver');
  const and = new Function(...Object.keys(ctx), `${src}; return { gpMarca, gpPasoIn };`)(...Object.values({ ...ctx, navigator: { userAgent: 'Linux; Android 14; SM-S911B' } }));
  assert.equal(and.gpMarca(), 'samsung'); assert.match(and.gpPasoIn('rota'), /Vertical/);
  const ip = new Function(...Object.keys(ctx), `${src}; return { gpPaso, setPerm: (t) => { gpPermAt = t; } };`)(...Object.values({ ...ctx, gpNeedOn: () => true }));
  assert.equal(ip.gpPaso(), 'activa'); ip.setPerm(Date.now()); assert.equal(ip.gpPaso(), 'dale', 'después del toque: «Dale permiso»');
  assert.doesNotMatch(ui, /GP_CORTO|GP_PASOS|data-gpvol|Volante encendido · 🔒/, 'sin textos de más');
  assert.match(ui, /Ahora tu pantalla se vuelve un botón<\/b><span>Tócala lo más rápido posible durante 60 segundos/, 'lo que viene, con letras grandes');
  assert.match(ui, /: st\.cfg\.modo === 'gp' && st\.phase === 'bets' && st\.race === 1 && !\(st\.clas && st\.clas\.done\) && !st\.pista \? gpPreClas\(rider\)/);
});
test('Prioridad 2 (21 dic): pilotos conejo con visor hacia adelante, vista a bordo más nítida, el de adelante sin tiritar, batería azul y pedales al centro', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const a3 = fs.readFileSync(path.join(__dirname, '../../public/gp-auto3d.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(a3, /vis\.rotation\.y = Math\.PI; hc\.add\(vis\);/, 'el visor mira hacia adelante (punto 50)');
  assert.match(a3, /ear\.name = 'oreja'; hc\.add\(ear\);/, 'las orejas del conejo, en el casco (puntos 51, 52 y 55)');
  assert.match(g3, /var Q = o\.q \|\| \(EST \? 1 : 1\.5\); R\.setPixelRatio\(Q\);/, 'la vista 3D a 1,5 veces (punto 45)');
  assert.match(ui, /gp3dEng\.setQ\(gp3dQ \|\| \(gp3dPerf\.lite \? 1 : 1\.5\)\)/, 'un celular lento vuelve a la de antes (en el video, a la escala del video)');
  assert.match(ui, /d = p \+ \(o\.v \|\| 0\) \* ddt; d \+= \(o\.d - d\) \* 0\.12;/, 'el de adelante no tirita (punto 17)');
  assert.match(ui, /x\.fillStyle = on \? '#ffd84d' : '#36b7ff';/, 'la batería azul (punto 26)');
  assert.match(ui, /const bl = W \/ 2 - bw - 4; const br = W \/ 2 \+ 4;/, 'los pedales al centro (punto 26)');
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) assert.ok(fs.statSync(path.join(__dirname, `../../public/img/gp-auto-${c}-hoja.png`)).size > 20000, `el auto ${c} de la tele, dibujado del modelo 3D con su conejo`);
});
test('Puntos 16, 22, 38 y 39 (21 dic): el auto de cada equipo en la tabla y el podio, el nombre del equipo en su color y el eliminado tachado', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(ui, /\$\{gpAutoImg\(o, 'gp-rcar', 'lado'\)\}<b>\$\{i \+ 1\}\.º lugar · \$\{gpTeamC\(o\)\}/, 'la tabla: el auto y el equipo en su color');
  assert.match(ui, /<div class="gpr-st p\$\{i \+ 1\}" style="--c:\$\{o\.color\}">\$\{gpAutoImg\(o, 'gp-pcar', 'frente'\)\}/, 'el podio: el auto de cada equipo');
  assert.match(css, /#cr \.gpr li \.gp-rcar \{ position: absolute; right: calc\(100% \+ 1\.4vh\);/, 'a la izquierda'); // mirando hacia el borde: el dibujo «lado» ya mira a la izquierda (21 dic, punto 31)
  assert.match(css, /#cr \.gpr li\.gp-fuera b, #cr \.gpr li\.gp-fuera span \{ text-decoration: line-through;/, 'tachado');
  assert.match(css, /#crg \.gpf-c\.fuera \.gpf-gc span::after \{ content: none; \}/, 'sin «queda fuera» escrito');
});

// Storyboard (21 dic): un comentario a mitad de línea dejó sin crear el pincel del video del piloto (gpVid.x = null):
// el video no se dibujaba y la página tiraba «Cannot read properties of null (reading 'setTransform')».
test('Ningún comentario a mitad de línea se come código en carrera-ui.js (21 dic)', () => {
  const fs = require('fs');
  const path = require('path');
  const lines = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8').split('\n');
  const malas = [];
  lines.forEach((l, i) => { const k = l.indexOf(' // '); if (k < 0) return; const c = l.slice(k + 4); if (/(\bconst|\blet) \w+ = |\w\.\w+ = [^;]*;|getContext\(|setTransform\(/.test(c)) malas.push(`${i + 1}: ${c.slice(0, 80)}`); });
  assert.deepEqual(malas, [], 'código escondido dentro de un comentario');
  assert.match(lines.join('\n'), /gpVid\.sc\.height = 360 \* VQ; gpVid\.x = gpVid\.sc\.getContext\('2d'\);/, 'el pincel del video se crea');
});

// Storyboard (21 dic): al abrir la carrera siguiente, el video del piloto seguía en «Llegaste 4.º» en vez de «Largas N.º».
test('Entre carreras, dentro del video: «Largas N.º» al abrir la siguiente (21 dic)', () => {
  const ui = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /if \(rdr && pst\.last && pst\.phase !== 'race' && pst\.phase !== 'bets'\) \{ const i = pst\.last\.order/, 'el resultado anterior no tapa «Largas N.º»');
});

// A bordo (consejo, 21 dic; regla 37 de Cote: todo dentro del video a pantalla completa): nitidez 1600 x 900 que baja a
// 1280 x 720 si un cuadro tarda más de 28 ms (640 x 360 solo en el modo liviano), ritmo parejo de 30 cuadros con respaldo,
// el aspirado solo andando sobre 60 km/h, un solo espejo, una sola indicación de diferencias, la salida en falso y «Espera
// el ¡YA!», las 5 luces del pórtico, la cabina 3D precargada y el resultado grande dentro del video.
test('A bordo, dentro del video del piloto (consejo, 21 dic)', () => {
  const fs = require('fs'); const path = require('path');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(ui, /let VQ = 2\.5;/, '1600 x 900');
  assert.match(ui, /if \(VQ > 2 && gpVid\.nc >= 10 && gpVid\.cost > 28\) gpVidQ\(2\); if \(gp3dPerf\.lite && VQ !== 1\) gpVidQ\(1\);/, 'baja a 1280 x 720 y, liviano, a 640 x 360');
  assert.match(ui, /tmo = setTimeout\(run, Math\.max\(0, next - t\)\); raf = requestAnimationFrame\(rf\);/, 'requestAnimationFrame con respaldo de setTimeout');
  assert.doesNotMatch(ui, /setTimeout\((frame|gpVidLoop), 1000 \/ 30 - 2\)/, 'sin el setTimeout de antes');
  assert.match(ui, /if \(S\.dk > 0\.1 && adv && S\.v \* \(S\.k \|\| 1\) \* GP_KMH > 60\)/, 'aspirado solo andando sobre 60 km/h');
  assert.doesNotMatch(ui, /gp3dEng\.left, W \* 0\.02/, 'sin los espejos de los costados');
  assert.match(ui, /const mw = W \* 0\.25; const mh = mw \/ 5;/, 'el espejo del medio al 25 %');
  assert.doesNotMatch(ui, /const gp = S\.gaps;/, 'una sola indicación de diferencias');
  assert.doesNotMatch(ui, /x\.fillText\('45°'/, 'sin la barra de inclinación');
  assert.match(ui, /'SALIDA EN FALSO · 1 s'/); assert.match(ui, /'Espera el ¡YA!'/); assert.doesNotMatch(ui, /'acuéstalo'/);
  assert.match(ui, /S\.luces = ms3 > 0 \? Math\.max\(0, 5 - Math\.floor\(\(ms3 - 1\) \/ 1000\)\) : 0;/, 'las luces, una por segundo');
  assert.match(g3, /setLuces\(S\.luces\)/); assert.match(g3, /var vivo = !S\.sinLados/);
  assert.match(ui, /if \(on1 && !\(st\.clas && !st\.clas\.done\)\) gp3dLoad\(\);/, 'la vista 3D se precarga');
  assert.match(ui, /'¡CAMPEÓN!' : '¡GANASTE!'/); assert.match(ui, /'Ya puedes salir de la pantalla completa'/); assert.match(ui, /'¡Gracias por correr!'/);
  assert.match(ui, /gpWheelOn\(true\); gpVidPrep\(\); return false;/, 'el video parte en el primer toque');
  assert.match(ui, /if \(gpTilt\.cal\) sub = 'Quédate quieto';/);
});

// Cote, 21 dic (con la imagen de referencia): pasto verde vivo, pianos rojo y blanco, muro rojo y blanco con reja, letreros
// LED, tribunas con focos rojos y sus haces, barrera de neumáticos; y los autos con el color puro de su equipo.
test('A bordo: la pista de show y los colores puros de los autos (Cote, 21 dic)', () => {
  const g3 = require('fs').readFileSync(require('path').join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(g3, /x\.fillStyle = '#3fae3a';/, 'pasto verde vivo');
  assert.match(g3, /\[\['#e3141c', '#f5a3a7', 0\], \['#f6f4ee', '#ffffff', 32\]\]/, 'pianos rojo y blanco, que se aclaran hacia la pista (plano v5)');
  assert.match(g3, /x\.fillStyle = '#d9161e'; x\.fillRect\(0, 0, 32, 64\);/, 'muro rojo y blanco');
  assert.match(g3, /var wu = wg\.attributes\.uv; for/, 'el código del muro ya no queda dentro de un comentario');
  assert.match(g3, /add\(mergeAll\(focoL\), new T\.MeshBasicMaterial\(\{ color: '#ff2418' \}\)\);/, 'focos rojos');
  assert.match(g3, /nm\.emissive = mt\.color\.clone\(\); nm\.emissiveIntensity = 0\.42;/, 'la pintura con su color puro');
});

// Punto 31 de Cote (21 dic, «parecen fantasmas de Pac-Man»): los autos de la tele y el GC salen del modelo 3D aprobado,
// en 32 rumbos con la cámara inclinada (como Micro Machines), 60 px de largo a 720; sin las rayas de viento; de frente en el
// podio (tele y GC), en tres cuartos en la tabla, el piloto y el título
test('Punto 31 (21 dic): los autos del modelo 3D en 32 rumbos, de frente en el podio y héroe en el piloto', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) {
    const png = fs.readFileSync(path.join(__dirname, `../../public/img/gp-auto-${c}-hoja.png`));
    assert.equal(png.readUInt32BE(16), 2560, `la hoja ${c}: 8 cuadros de 320 de ancho (HD)`); assert.equal(png.readUInt32BE(20), 1280, `la hoja ${c}: 4 filas`);
    for (const v of ['frente', 'lado', 'heroe']) assert.ok(fs.statSync(path.join(__dirname, `../../public/img/gp-auto-${c}-${v}.png`)).size > 4000, `${c} ${v}`);
  }
  assert.match(ui, /let i = Math\.round\(\(h \/ \(Math\.PI \* 2\)\) \* 32\) % 32; if \(i < 0\) i \+= 32;/, 'el cuadro según el rumbo');
  assert.match(ui, /if \(sp\.gp\) \{ ctx\.rotate\(-h\); carShapeGP\(ctx, sp\.color, h, sp\.L\); gpTurboLuz\(ctx, h, sp\.L, /, 'el auto no se gira (y encima, la luz del turbo)');
  assert.match(ui, /const GP_FR = 320; const GP_FRL = 192; const GP_LW = 2\.5;/, '60 px de largo con wpx ≈ 24 (tele de 720), en HD');
  assert.doesNotMatch(ui, /o\.wind > 0\.15/, 'sin las rayas de viento');
  assert.match(ui, /gpAutoImg\(o, `gp-gcar p\$\{x\.pos\}`, 'frente'\)/, 'el GC: el auto de frente bajo la ventana del ganador');
  assert.match(ui, /gp-auto-\$\{n\}-heroe\.png" alt="">` : ''; \}; \/\/ el auto héroe/, 'el piloto: el auto héroe');
  assert.match(ui, /<b>\$\{nm\(\)\}\$\{gpTit\(\)\}<\/b>/, 'junto al título');
  assert.match(css, /#cr \.gpr-st\.p1 \.gp-pcar, #cr \.gpr\.fin \.gpr-st\.p1 \.gp-pcar \{ height: 25vh; \}/, 'el 1.º, 180 px a 720');
  assert.match(css, /#crg \.gpf-c \.gp-gcar\.p1 \{ height: 25vh; \}/, 'en el GC también');
  assert.match(css, /#crg \.gpf-c\.win \{ z-index: 4; \}/, 'el resto queda oscurecido');
});

// Cote (21 dic): «un rojo más potente… aquí hay unos rojos súper apagados» y la pista como la referencia: pasto, pianos,
// neumáticos, muro rojo y blanco con reja, tribunas con focos rojos y blancos, meta a cuadros
test('Autos al máximo de saturación y el borde de la pista del Grand Prix (21 dic)', () => {
  const a3 = fs.readFileSync(path.join(__dirname, '../../public/gp-auto3d.js'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(a3, /c\.setHSL\(hsl\.h, 1, Math\.max\(0\.45, Math\.min\(0\.52, hsl\.l\)\)\)/, 'el color del equipo, saturación 100 %');
  assert.match(a3, /var color = puro\(T, colorHex \|\| COLORES\.rojo\);/, 'también con el color del GC');
  assert.match(a3, /metalness: 0\.1, roughness: 0\.24, clearcoat: 1, clearcoatRoughness: 0\.05, envMapIntensity: 0\.38/, 'brillante, sin el reflejo que lava el color');
  assert.match(ui, /if \(g\.gp && g\.mode !== 'phone' && g\.mode !== 'mini'\) drawGpBorde\(ctx, g\);/, 'el borde de la pista, solo en el Grand Prix');
  assert.match(ui, /band\(0, lw \* 0\.5, 0, lw \* 1\.95, '#1d9e3a'\);/, 'el pasto verde vivo');
  assert.match(ui, /'#e3121c', \[lw \* 0\.9, lw \* 0\.9\]\);/, 'el muro rojo y blanco');
  assert.match(ui, /const mcols = g\.gp \? 3 : 2;/, 'la meta a cuadros más ancha');
});

// Cote (21 dic) aprobó el conejo oficial del Grand Prix (imagen de referencia): robotito rojo, cara de pantalla negra con ojos
// y sonrisa cian, audífonos gris oscuro, traje blanco con hombros y guantes rojos y la placa «KRB» en el pecho. Siempre rojo:
// el color del equipo queda en el auto.
test('El conejo oficial del Grand Prix: rojo, pantalla negra, ojos y sonrisa cian, placa KRB (21 dic)', () => {
  const a3 = fs.readFileSync(path.join(__dirname, '../../public/gp-auto3d.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(a3, /var CONEJO_ROJO = '#f2121b'; var CONEJO_BLANCO = '#f4f5f8'; var CONEJO_OJO = '#3ff0ff';/, 'rojo fijo y ojos cian');
  assert.match(a3, /var pil = conejo\(T, op && op\.conejo\); var PK = 1\.2;/, 'el mismo conejo en todos los autos');
  assert.doesNotMatch(a3, /cascoM|orejaM/, 'sin casco ni orejas del color del equipo');
  assert.match(a3, /emissive: new T\.Color\(CONEJO_OJO\), emissiveIntensity: 2\.2/, 'ojos y sonrisa encendidos');
  assert.match(a3, /x\.fillText\('KRB', 128, 70\);/, 'la placa KRB en el pecho');
  assert.match(a3, /p\.name = 'piloto';/, 'el conejo en su grupo: el del propio auto no se ve desde la cabina');
  assert.match(g3, /var piloto = enPiloto\(o\) \|\|/, 'la vista a bordo esconde el piloto del propio auto');
  assert.match(g3, /map: mt\.map \|\| null \}\);/, 'la vista a bordo conserva la placa KRB');
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) for (const v of ['hoja', 'lado', 'frente', 'heroe']) assert.ok(fs.statSync(path.join(__dirname, `../../public/img/gp-auto-${c}-${v}.png`)).size > 5000, `${c} ${v}`);
});

test('Storyboard 21 dic: el cierre de la tele sin hueco al medio y «¡YA! TOCA» centrado en el celular', () => {
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  // la columna de los pilotos (cr-pil) ya no se dibuja: el cierre va en dos columnas, la lista del público en la 2.ª
  assert.ok(!/class="cr-top cr-pil|cr-pil"/.test(ui), 'carrera-ui.js no dibuja la columna de los pilotos');
  const tail = css.slice(css.lastIndexOf('storyboard 21 dic'));
  assert.match(tail, /orientation: landscape\) \{ \.cr-final \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.1fr\); \} \.cr-final \.cr-top:not\(\.cr-pil\) \{ grid-column: 2; \}/);
  assert.match(tail, /#pcarrera \.pcr-cd3\.on \{ text-align: center; \}/);
});

// Cote (21 dic): «Respetando las proporciones, las vistas, tiene que ser todo perfecto»; «ese reflejo abajo no tiene ningún
// sentido», «quítale esa cueva»; y por Code 0: «debajo, detrás del alerón, debería tener una especie de turbo circular el cual
// le dirá la potencia de la gente cuando hace tap».
test('Grand Prix como las imágenes aprobadas: sin reflejo debajo, focos afilados, turbo del público y a bordo (21 dic)', () => {
  const a3 = fs.readFileSync(path.join(__dirname, '../../public/gp-auto3d.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(ui, /if \(o\.glow > 0\.05 && !sp\.gp\)/, 'sin el brillo dorado debajo del auto del Grand Prix');
  assert.match(css, /\.gp-pole \.gp-pole-car, #crg \.gpf-c \.gp-gcar, \.gp-tcar, \.gp-yo-car, \.gp-yo-car\[src\] \{ filter: none; \}/, 'sin sombra bajo las imágenes de los autos');
  assert.ok(!/ctx\.ellipse\(0, 0, w \* 0\.62, h \* 0\.16/.test(ui), 'gpCarBack sin sombra');
  assert.match(a3, /function almendra\(T, L, W, h\)/, 'los focos afilados');
  assert.match(a3, /tu\.name = 'turbo';/, 'la turbina atrás, bajo el alerón');
  assert.match(a3, /function turbo\(g, nivel, ms\)/); assert.match(a3, /turbo: turbo,/);
  assert.match(g3, /AUTO\.turbo\(c\.cur, turboNivel\(h\), now\)/, 'a bordo, cada rival con la batería de su equipo');
  assert.match(ui, /const gpTurboLuz = \(x, h, L, lvl\) =>/, 'en la tele, la luz del turbo según la batería');
  assert.match(g3, /var EYE_A = 1\.42;/, 'los ojos del conejo a 1,2');
  assert.match(g3, /o\.layers\.set\(piloto \|\| o\.name === 'volante' \? 3 : 1\)/, 'un solo volante en la cabina');
  assert.match(ui, /const gpTagCost = \(r\) =>/, 'la etiqueta donde tape menos, nunca el conejo');
});

test('la tele como el estadio 3D del plano v5: escala del auto, escala humana, cámaras del plano, sin nombres sobre los autos (22 dic)', () => {
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(g3, /vuelta: 1042, medioAncho: 17\.35, medioAnchoAbordo: 17\.35, carril: 8\.675, autoLargo: 13\.632, autoAlto: 11\.036, ojosAbordo: 6\.741,/, 'las medidas en un solo objeto: 4 carriles de 8,675 m y el auto del plano v5');
  assert.match(g3, /var pl = o\.plano \|\| window\.GP_PLANO;/, 'el plano maestro manda');
  assert.doesNotMatch(g3, /NO_PLANO/, 'todo sale del plano, también el auto');
  assert.match(g3, /escalaHumana: 2\.5,/, 'la escala humana de Cote (×2,5), si el plano no la trae');
  assert.match(g3, /m\.escalaHumana = num\(dd\.escalaHumana/, 'la escala humana del plano');
  assert.match(g3, /var ST0 = WALL \+ 4 \* EH; var DEP = 0\.85 \* EH; var RISE = 0\.5 \* EH;/, 'las tribunas a la escala humana');
  assert.match(g3, /var one = new T\.Vector3\(EH, EH, EH\);/, 'la gente a la escala humana');
  assert.match(g3, /var HW = EST \? EM\.medioAncho : EM\.medioAnchoAbordo;/);
  assert.match(g3, /ES = EM\.autoLargo \/ Math\.max\(/, 'el auto medido con el primer auto');
  assert.match(g3, /\[0\.48, 0\.5, 0\.06, 0, 0\.68, -0\.33, 3\]/, 'la butaca con respaldo, en el modelito de cada persona sentada');
  assert.match(g3, /\['Espacio gastronómico',/, 'los letreros');
  assert.match(g3, /EM\.peralteF \? Math\.tan\(EM\.peralteF\(i \/ N\) \* D2R\)/, 'el peralte del plano');
  assert.match(g3, /var seq = racing \? \['frente', 'atras', 'costado', 'abordo', 'dron', 'atras', 'meta'\] : \['dron', 'frente', 'meta'\];/, 'el director con las cámaras del plano');
  assert.match(g3, /if \(n === 'dron'\) ecam\.up\.set\(0, 0, -1\);/, 'el dron fijo mirando abajo');
  assert.match(g3, /var gp = pre && q\.pos \? EM\.parrilla\[q\.pos - 1\] : null;/, 'la parrilla del plano antes de largar');
  assert.match(g3, /AUTO\.crear\(T0, c, \{ conejo: \{ casco: c \} \}\)/, 'cada conejo del color de su auto');
  assert.match(g3, /var crearAuto = o\.auto \|\| window\.GP_AUTO3D \|\|/, 'el enchufe del auto del frente C');
  assert.match(g3, /confeti\.visible = !!op\.fiesta;/, 'el confeti solo en el festejo');
  assert.match(g3, /if \(perf\.fps < 26 && !window\.GP_COMPLETO\) liviano\(true\);/, 'el modo liviano solo, bajo 30 cuadros');
  assert.match(ui, /fiesta: \(st\.phase === 'result' \|\| st\.phase === 'done'\) && !!st\.last/);
  assert.doesNotMatch(ui, /for \(const q of r\.pts\)/, 'sin el nombre sobre los autos en 3D (Cote, 22 dic)');
  assert.match(ui, /gpPlanoAdd\(g4\)/, 'el plano maestro antes del estadio');
  assert.match(ui, /const gpLocal = \(\) => \(\{ kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' \}\)/, 'el local de la sala en los letreros');
  assert.match(g3, /estadio: function \(list, hs, now, P, pk, luces, op\)/);
  assert.match(ui, /trackM: GP_PISTA_M, estadio: true, local: gpLocal\(\), w: /, 'la tele arma el estadio, en la escala de la vista a bordo');
  assert.match(ui, /mode !== 'full' && mode !== 'gc'/, 'también el GC de OBS');
  assert.match(ui, /lat: \(d\.lane - 2\) \/ 2\.5, pos: d\.h\.grid \? d\.h\.grid\.pos : null, lead: d\.h\.horse === leadH/, 'los autos en los mismos lugares de la tele');
  assert.match(css, /#cr\.gp3d\.gpt-on \.cr-in \{ left: 0 !important;/, 'el tablero en una franja abajo');
  assert.match(css, /#crg\.gpm > \.cr-bg, #crg\.gpm > \.cr-fx \{/, 'el GC con la pista en chico abajo');
});

test('pits del plano v5: rampas suaves, muro de -110 a +110, 5 garajes de 17,8 m con portón abierto, «60» bien leído (22 dic)', () => {
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(g3, /pianoAncho: 1\.0, pianoAlto: 0\.09, apronAncho: 7\.0, barreraOff: 7\.0, barreraAlto: 1\.0, barreraGrueso: 0\.6, pitsVia: 30\.95,/, 'pianos de 1,0 m y barrera de 1,0 x 0,6 m de base (×2,5: 2,5 x 1,5)');
  assert.match(g3, /if \(ehO && ehO\.base\) \{/, 'del plano v5 final, las medidas de base (gp3d.js las multiplica por escalaHumana una sola vez)');
  assert.match(g3, /var bA = EM\.barreraDesde != null \? EM\.barreraDesde : -HW - EM\.barreraOff;/, 'la barrera desde la cara del apron hacia el pasto');
  assert.match(g3, /viaRapida: 10\.2, zonaTrabajo: 10\.2, garajeFondo: 16\.4, garajeAncho: 17\.8,/, 'vía rápida, zona de trabajo y garajes en proporción al auto');
  assert.match(g3, /boxesDesde: -44\.5, pitLimite: 60, pitEntrada: -205, pitSalida: 205, muroDesde: -110, muroHasta: 110,/, 'boxes, 60 km/h, rampas y muro de pits');
  assert.match(g3, /if \(pt\.trazadoNodos && pt\.trazadoNodos\.length > 1\) m\.nodos = pt\.trazadoNodos;/, 'el trazado de la calle de pits (centro y ancho)');
  assert.match(g3, /if \(EM\.tramos\) \{/, 'la barrera se abre en las aberturas del plano');
  assert.match(g3, /var dH = Math\.max\(EM\.portonAlto \* EH, EM\.autoAlto \+ 0\.3\); var gH = Math\.max\(EM\.garajeAlto \* EH, dH \+ 1\);/, 'portón de 11,5 m y techo de 13 m: el auto entra al garaje con las orejas (11,04 m)');
  assert.match(g3, /if \(c\.apoyo != null\) alto = c\.alto \+ at\(k, HW, 0\)\.y;/, 'las cámaras del plano v5 final, sobre su apoyo');
  assert.match(g3, /\/\/ el portón enrollado arriba/); assert.match(g3, /\/\/ el fondo, oscuro/);
  assert.match(g3, /add\(plano\(q, cPit, 6\.4, 3\.2, 0\.05, -Math\.PI \/ 2, -Math\.PI \/ 2\), t60M\);/, '«60» leído en el sentido de carrera');
  assert.match(g3, /var EQUIPOS = \[\['Rojo', '#e5413a'\], \['Celeste', '#3fb8ea'\], \['Verde', '#2fb35a'\], \['Amarillo', '#f2c12e'\], \['Morado', '#9b5de5'\]\];/, 'los 5 garajes');
  assert.match(g3, /fillText\('GRAND PRIX'/, '«GRAND PRIX» en el pasto');
  assert.match(g3, /function manosColor\(h, col\)/, 'mangas y guantes del color del equipo');
  assert.match(g3, /if \(car\.hands\) manosColor\(car\.hands, col\);/);
});

test('la pista de asfalto y la luz de los autos (Cote, 22 dic)', () => {
  const g3 = fs.readFileSync(path.join(__dirname, '../../public/gp3d.js'), 'utf8');
  assert.match(g3, /var RAYA_L = 8\.2; var RAYA_E = 24\.7;/, 'rayas de 8,2 m cada 32,9 m (experto en carreras)');
  assert.match(g3, /new T\.MeshStandardMaterial\(\{ color: 0xffffff, map: asphT, roughnessMap: rugT, roughness: 1, metalness: 0 \}\)/, 'asfalto con mapa de rugosidad (brillo leve bajo los focos)');
  assert.match(g3, /la goma: dos huellas por carril/, 'la goma en la trazada');
  assert.match(g3, /el desgaste: el asfalto asoma por la pintura/, 'rayas gastadas');
  assert.match(g3, /mulM\(detT\)\);/); assert.match(g3, /, 47\), \(WALL - 0\.3 \+ HW\) \/ 47\), mulM\(manT\)\);/, 'dos escalas: grano cada 2 m y manchas cada 47 m');
  assert.match(g3, /new T\.HemisphereLight\(0xffffff, 0x3a3a4a, 0\.4\)/, 'hemisférica aprobada');
  assert.match(g3, /new T\.DirectionalLight\(0xffffff, 1\.15\); sun\.position\.set\(-3, 10, 4\)/, 'principal aprobada');
  assert.match(g3, /new T\.DirectionalLight\(0xdfe6ff, 0\.35\); fill\.position\.set\(6, 4, -6\)/, 'relleno aprobado');
  assert.doesNotMatch(g3, /hemi\.intensity = night/, 'la luz no cambia de noche: queda fija');
});
