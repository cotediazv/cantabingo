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
test('Punto 9: el celular del piloto no dice el texto falso «El auto acelera solo»', { skip: 'pendiente: hoy public/carrera-ui.js todavía lo dice en la pantalla del piloto del Grand Prix («Acuesta el celular y tómalo como volante. El auto acelera solo; para frenar…»), y sin sensor el auto no acelera' }, () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  // solo el texto que se ve (en comillas invertidas o simples), no los comentarios que cuentan la historia
  const visibles = ui.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(visibles, /El auto acelera solo/, 'el celular no dice «El auto acelera solo»');
});

test('Punto 9: el panel avisa «volante apagado» antes de la largada', { skip: 'pendiente: hoy main no lo tiene. /api/carrera/drive antes de la largada (fase «bets») responde { ok: false } sin guardar nada, y el estado del panel (GET /api/carrera/host, horses[]) no dice si el volante del piloto está encendido. Debe comprobar: en modo gp, antes de «go», un piloto que manda th=0 (sensor apagado) o que no manda nada aparece en el panel como «volante apagado»; uno que manda th>0 no' }, () => {});

test.todo('Punto 9: public/carrera-ui.js muestra en el panel del animador el aviso «volante apagado» por cada piloto sin sensor, antes de la largada');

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
test.todo('Punto 10: la largada es en dos filas tipo F1 (dos autos por fila, uno al lado del otro); hoy main larga en una fila: todos juntos en la 1.ª carrera y desde la 2.ª escalonados por `largadaToques` según el orden de llegada');
test.todo('Punto 10: el orden de la parrilla lo da una clasificación: quién llena más rápido una batería (el 1.º en llenarla larga en la pole); hoy main no tiene esa clasificación');
