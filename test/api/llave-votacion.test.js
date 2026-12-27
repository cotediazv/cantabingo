// La llave del QR del animador con la votación ya empezada (prueba C del 27 dic, falla alta 1): en El Festival y en
// El objeto más extraño, quien entra con la llave cuando ya empezó la votación suma un cupo, como cuando entra antes, para
// que el concurso siga (antes quedaba un participante más que los cupos: «Sortear» respondía «Ya empezó la votación» e
// «Iniciar participante» pedía sortear).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid;
before(async () => { srv = await startServer(); ({ sid } = await srv.openRoom()); });
after(async () => { await srv.stop(); });

const host = (action, extra = {}) => srv.admin.call('POST', '/api/vote/host', { action, ...extra });

for (const [mode, n, extra] of [['karaoke', 3, { song: 'Gracias a la vida', artist: 'Violeta Parra' }], ['objeto', 5, { thing: 'Un zapato con alas' }]]) {
  test(`llave con la votación empezada (${mode === 'karaoke' ? 'El Festival' : 'El objeto más extraño'}): suma el cupo y el concurso sigue`, async () => {
    await host('reset');
    await host('mode', { mode });
    await host('signup', { on: true });
    for (let i = 0; i < n; i++) {
      const p = await srv.join(sid, `PARTICIPANTE ${mode.toUpperCase()} ${i + 1}`, 'VOTO');
      await srv.ok('POST', '/api/vote/join', { sid, token: p.token, ...extra });
    }
    let v = await srv.admin.get('/api/vote/host');
    assert.equal(v.players.length, n); assert.equal(v.max, n); // los inscritos llenan los cupos: no hay sorteo
    const first = v.players[0].id;
    assert.equal((await host('open', { id: first })).status, 200); // empieza la votación del primero
    // entra alguien con la llave del QR
    const k = (await srv.admin.get(`/api/llave?juego=${mode === 'karaoke' ? 'festival' : 'objeto'}`)).code;
    const yo = await srv.join(sid, `LLAVE ${mode.toUpperCase()}`, 'TARDE');
    assert.equal((await srv.call('POST', '/api/llave', { sid, token: yo.token, llave: k })).status, 200);
    v = await srv.admin.get('/api/vote/host');
    assert.equal(v.players.length, n + 1); assert.equal(v.max, n + 1); // se sumó el cupo
    // el concurso sigue: se cierra la votación del primero y se inicia al siguiente
    assert.equal((await host('close')).status, 200);
    const r = await host('present');
    assert.equal(r.status, 200, r.body && r.body.error);
    const second = (await srv.admin.get('/api/vote/host')).players[1].id;
    assert.equal((await host('open', { id: second })).status, 200);
    await host('reset');
  });
}
