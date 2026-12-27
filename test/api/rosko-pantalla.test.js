// El Rosko (Cote, 11 dic, P3: «Sí, claro»): si el rosko sale solo del GC a los 6 s sin iniciar la pregunta,
// «Iniciar pregunta» sigue disponible (ready) y se puede volver a poner en pantalla.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let srv;
before(async () => {
  srv = await startServer({ env: { ROSKO_SHOW_MS: '300' } });
  const { sid } = await srv.openRoom();
  await srv.join(sid, 'ANA', 'PRUEBA');
});
after(async () => { await srv.stop(); });

const act = (id, action, b = {}) => srv.admin.post(`/api/wheels/${id}/act`, { action, ...b });
const state = (id) => act(id, 'pause'); // «pause» no cambia nada sin reloj corriendo y devuelve el estado completo

test('rosko: tras salir solo del GC, «Iniciar pregunta» sigue disponible', async () => {
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  let s = await state(id);
  assert.equal(s.ready, false);
  s = await act(id, 'show', { on: true });
  assert.equal(s.onScreen, true);
  assert.equal(s.ready, false);
  await sleep(500);
  s = await state(id);
  assert.equal(s.onScreen, false); // salió solo del GC
  assert.equal(s.ready, true); // pero el paso sigue siendo «Iniciar pregunta»
  s = await act(id, 'start');
  assert.ok(s.runningSince);
  assert.equal(s.ready, false);
  // con «Incorrecta» el turno pasa y vuelve el paso 1 (Poner rosko en pantalla)
  s = await act(id, 'miss');
  assert.equal(s.onScreen, false);
  assert.equal(s.ready, false);
  // salió solo y luego «Cambiar turno»: ya no queda listo
  await act(id, 'show', { on: true }); await sleep(500);
  assert.equal((await state(id)).ready, true);
  s = await act(id, 'turn');
  assert.equal(s.ready, false);
});

// Cote (12 dic): tocar una letra de la rueda saltaba las letras («no debería existir esa opción»)
test('rosko: elegir la letra tocando la rueda ya no existe', async () => {
  await srv.admin.post('/api/juego/salir', {}); // el rosko de la prueba anterior sigue en juego: no se carga otro encima (27 dic)
  const { id } = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  await act(id, 'start');
  await assert.rejects(() => act(id, 'select', { index: 3, player: 0 }), /ya no existe/);
  const s = await act(id, 'hit');
  assert.deepEqual(s.players[0].status.slice(0, 2), ['hit', 'pending']);
  assert.equal(s.players[0].current, 1); // sigue en la letra siguiente, no en la D
});
