// Grand Prix: lo que pidió el consejo KRB el 21 dic (antes de pasarle el lote a Cote).
// - La entrada a la sala durante el Grand Prix no habla de «cartón»: dice el juego y la carrera.
// - Largada falsa solo con el acelerador de verdad (más de 0,6), no con el celular a medio camino.
// - Con los mismos puntos, el mismo puesto; con una sola persona no se dice «puesto 1 de 1».
// - Textos: «baterías» (no «estrellas»), la 1.ª carrera larga por la clasificación, sin «Larga N.º» antes de clasificar.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const srvTxt = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');

test('la entrada a la sala durante el Grand Prix dice «Grand Prix», no «cartón»', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_MODO: 'gp' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    let info = await srv.ok('GET', `/api/sessions/${sid}`);
    assert.equal(info.gp, null, 'en el bingo no hay Grand Prix');
    await srv.admin.post('/api/carrera/host', { action: 'new' });
    info = await srv.ok('GET', `/api/sessions/${sid}`);
    assert.ok(info.gp, 'durante el Grand Prix la entrada lo sabe');
    assert.match(app, /Se está jugando el Grand Prix/);
  } finally { await srv.stop(); }
});

test('largada falsa solo con el acelerador a fondo (> 0,6)', () => {
  assert.match(srvTxt, /pedal\(b\.th\) > 0\.6 && t0 - now < 1200/);
  assert.doesNotMatch(srvTxt, /pedal\(b\.th\) > 0\.3/);
});

test('mismos puntos, mismo puesto; sin «puesto 1 de 1»', () => {
  assert.match(srvTxt, /players\.filter\(\(\[, x\]\) => x\.pts > w\.pts\)\.length \+ 1/);
  assert.match(ui, /me\.pos && me\.of > 1 \? ` · puesto/);
});

test('textos del consejo: baterías, largada por la clasificación, «Larga» solo con la grilla lista', () => {
  assert.match(srvTxt, /¡Largan en el orden de la clasificación!/);
  assert.match(ui, /const gridYa = \(st\) =>/);
  assert.doesNotMatch(ui, /Ranking de baterías|Ningún equipo llenó una batería/, 'sin el ranking de baterías (Code 0, 22 dic)');
  assert.match(ui, /¡Tienes nuevo equipo!/);
  assert.match(ui, /Tu equipo larga <b>/);
  assert.match(ui, /Ahora, la clasificación: una vuelta lanzada/); // sin tap (22 dic): antes «CLASIFICACIÓN · Espera que empiece» (la de toques)
  assert.match(ui, /screen\.height\) <= 736 \? \['abajo'/, 'iPhone con botón de inicio: desliza desde abajo');
});

test('los puntos de las baterías no se cuentan como puntos por el lugar; el celular cambia al tiro en cada paso', () => {
  const server = fs.readFileSync(path.join(__dirname, '../../server.js'), 'utf8');
  assert.match(srvTxt, /batBono: w \? w\.batBono \|\| 0 : 0/);
  assert.match(ui, /me\.won - \(me\.starBono \|\| 0\) - \(me\.batBono \|\| 0\) > 0 \? `<div class="pep-res ok">🎉 ¡Tu equipo salió/);
  assert.match(server, /carreraRev: .*\.rstep \|\| ''\) \+ .*\.reveal \|\| ''\) \+ .*\.clas \|\| \{\}\)\.done \? 'c' : ''\)/);
});
