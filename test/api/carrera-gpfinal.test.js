// Grand Prix, el final de cada carrera (Cote, 20 dic): los GC de los pilotos en el orden de los asientos, con su escalón
// (1.º = 5 … 5.º = 1, y se recalcula con 4 y con 3), el eliminado sale y los demás no cambian de orden; y el botón
// «🎆 Fuegos artificiales» en el podio final.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const seats = new Function(`${ui.slice(ui.indexOf('// GP ASIENTOS'), ui.indexOf('// FIN GP ASIENTOS'))}; return gpSeats;`)();
const ord = (...hs) => hs.map((horse) => ({ horse }));

test('Los GC de los pilotos quedan en el orden de los asientos y la altura va por el lugar (5, 4 y 3)', () => {
  let s = seats(ord(3, 0, 4, 1, 2)); // llegaron Amarillo, Rojo, Morado, Celeste, Verde
  assert.deepEqual(s.map((x) => x.horse), [0, 1, 2, 3, 4], 'nunca se reordenan');
  assert.deepEqual(s.map((x) => x.h), [4, 2, 1, 5, 3], '1.º = 5 … 5.º = 1');
  s = seats(ord(3, 0, 1, 2)); // sale el de la derecha (Morado)
  assert.deepEqual(s.map((x) => x.horse), [0, 1, 2, 3]); assert.deepEqual(s.map((x) => x.h), [3, 2, 1, 4], 'con 4: 4, 3, 2, 1');
  s = seats(ord(1, 3, 0)); // sale el del medio (Verde)
  assert.deepEqual(s.map((x) => x.horse), [0, 1, 3], 'el orden relativo se mantiene'); assert.deepEqual(s.map((x) => x.h), [1, 3, 2], 'con 3: 3, 2, 1');
});

test('Fuegos artificiales: solo en el podio final del Grand Prix, y las pantallas se enteran', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const race = async () => { await host('open'); const r = await host('go', { forzar: 1, sinClas: 1 }); await wait(Math.max(0, r.run.start - r.now) + 100); return host('stop'); };
    st = await race(); assert.equal(st.phase, 'result'); assert.equal(st.rstep, 'podio');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'fuegos' })).status, 200, 'el champán también en el podio de cada carrera (Cote por Duet, 20 dic)');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'baterias' })).status, 409, 'sin el ranking de baterías (Code 0, 22 dic)');
    st = await race(); assert.equal(st.horses.filter((h) => !h.out).length, 3, 'quedan 3 para la final');
    st = await race(); assert.equal(st.phase, 'done'); assert.equal(st.rstep, 'podio'); assert.equal(st.last.order.length, 3, 'la final la corren 3');
    await wait(50); const capa = await srv.ok('GET', '/api/capa?local=kennedy');
    assert.equal(capa.kind, 'confeti', 'en el podio final del Grand Prix, sin la cortina que tapaba el podio');
    await wait(3700); assert.equal((await srv.ok('GET', '/api/capa?local=kennedy')).kind, 'confeti', 'tampoco después');
    const ev = srv.sse('/api/live'); await ev.next((m) => m === 'hola');
    const got = ev.next((m) => m === 'cambio');
    st = await host('fuegos'); assert.ok(st.fx > 0, 'la marca de los fuegos para las pantallas');
    await got; // aviso(): las pantallas se enteran al instante
    const fx1 = st.fx; await wait(5); st = await host('fuegos'); assert.ok(st.fx >= fx1, 'se pueden tirar otra vez');
    assert.equal((await srv.ok('GET', '/api/carrera')).fx, st.fx, 'el tablero y el GC lo ven');
    await ev.close();
  } finally { await srv.stop(); }
});

test('El confeti de la capa gráfica no pasa sobre los GC del final ni el rectángulo del ganador', () => {
  const capa = fs.readFileSync(path.join(__dirname, '../../public/capa-ui.js'), 'utf8');
  assert.match(capa, /querySelectorAll\('\[data-capa-libre\]'\)/, 'la capa lee las zonas libres');
  assert.match(capa, /libres\(g, now\)/, 'y las borra en cada cuadro de los efectos');
  assert.match(ui, /class="gpf-c[^`]*data-capa-libre>/, 'cada GC del final (lugar, equipo, puntos y escalón)');
  assert.match(ui, /class="gpf-hl" data-capa-libre/, 'el rectángulo del ganador');
});
