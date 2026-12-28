// «El último en pie» (versión de prueba): preguntas desde el celular, vidas, corte de ronda y respuesta oculta.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('El último en pie: pregunta, respuestas, vidas y corte de la ronda', async () => {
  const { sid } = await srv.openRoom({ theme: 'frida', count: 20 });
  const a = await srv.join(sid, 'ANA', 'UNO');
  const b = await srv.join(sid, 'BETO', 'DOS');
  const host = (action) => srv.admin.post('/api/enpie/host', { action });
  let st = await host('new');
  assert.equal(st.phase, 'lobby');
  assert.equal((await srv.ok('GET', '/api/stage')).show, 'enpie');
  const rev0 = (await srv.ok('GET', `/api/sessions/${sid}/state`)).enpieRev;
  for (let i = 1; i <= 4; i++) {
    st = await host('next'); // abre la pregunta
    assert.equal(st.phase, 'question');
    const pub = await srv.ok('GET', `/api/enpie?token=${a.token}`);
    assert.equal(pub.q.correct, null); // el público no ve la respuesta antes de cerrar
    assert.equal((await srv.call('POST', '/api/enpie/answer', { sid, token: 'nadie', pick: 0 })).status, 403);
    await srv.ok('POST', '/api/enpie/answer', { sid, token: a.token, pick: st.q.correct }); // Ana acierta
    await srv.ok('POST', '/api/enpie/answer', { sid, token: b.token, pick: (st.q.correct + 1) % 3 }); // Beto falla
    assert.equal((await srv.call('POST', '/api/enpie/answer', { sid, token: a.token, pick: 0 })).status, 409); // una vez por pregunta
    st = await host('next'); // la cierra
    assert.equal(st.phase, 'reveal');
  }
  assert.equal(st.cutDue, true);
  const me = (t) => srv.ok('GET', `/api/enpie?token=${t}`).then((r) => r.me);
  assert.equal((await me(a.token)).lives, 3);
  assert.equal((await me(b.token)).up, false); // 3 fallos: a la banca
  st = await host('next');
  assert.equal(st.phase, 'cut');
  assert.equal(st.cut.standing, 1);
  assert.equal(st.cut.bench, 1);
  assert.ok((await srv.ok('GET', `/api/sessions/${sid}/state`)).enpieRev > rev0); // los celulares se enteran
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
});

// Con el ganador decidido arriba decía «3 en pie» (revisión de Code 2, 28 dic): el contador cuenta a los finalistas que
// siguen en el escenario también en la fase «done» (enpie-ui.js y pv.html), y el servidor los entrega.
test('El último en pie: con el ganador decidido queda 1 en pie', async () => {
  const fs = require('fs'); const path = require('path'); const { ROOT } = require('../helpers');
  const s2 = await startServer({ env: { ENPIE_ROUNDS: '1' } });
  try {
    const { sid } = await s2.openRoom({ theme: 'kennedy', count: 20 });
    const ppl = [];
    for (const n of ['ANA', 'BETO', 'CATA']) ppl.push(await s2.join(sid, n, 'PRUEBA'));
    const host = (action) => s2.admin.post('/api/enpie/host', { action });
    let st = await host('new');
    for (let i = 0; i < 4; i++) {
      st = await host('next');
      for (const p of ppl) await s2.ok('POST', '/api/enpie/answer', { sid, token: p.token, pick: st.q.correct });
      st = await host('next');
    }
    st = await host('next'); assert.equal(st.phase, 'cut');
    st = await host('next'); assert.equal(st.phase, 'final');
    st = await host('wrong'); st = await host('wrong');
    assert.equal(st.phase, 'done');
    assert.equal(st.standing, 3); // el servidor sigue contando a los que llegaron a la final
    const pub = await s2.ok('GET', '/api/enpie');
    assert.equal(pub.fin.players.filter((p) => !p.out).length, 1); // con esto cuentan las pantallas
    const ui = fs.readFileSync(path.join(ROOT, 'public/enpie-ui.js'), 'utf8');
    assert.match(ui, /const upOf = \(st\) => \(\(st\.phase === 'final' \|\| st\.phase === 'done'\) && st\.fin/);
    // el ranking del panel sigue a los finalistas: el ganador primero, los eliminados «fuera» sin corazón (consejo, 28 dic)
    assert.match(ui, /const rankTop = \(st\) =>/); assert.match(ui, /rankTop\(st\)\.slice\(0, n\)/);
    assert.equal(pub.fin.players.filter((p) => p.out).length, 2);
    const pv = fs.readFileSync(path.join(ROOT, 'public/pv.html'), 'utf8');
    assert.match(pv, /fpl = \(s\.phase === 'final' \|\| s\.phase === 'done'\) && s\.fin && s\.fin\.players/);
  } finally { await s2.stop(); }
});
