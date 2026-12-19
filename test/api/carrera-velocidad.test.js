'use strict';
// El Gran Premio, 19 dic (Cote por Duet, tras la noche en Frida): sin tope de 12, velocidad base, inercia cuando se corta
// la señal del piloto, «¡Por una nariz!» solo si de verdad llegan pegados y los pilotos fuera del ganador del público
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const start3 = async (srv, cfg) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
  for (const n of ['ANA', 'BETO', 'CATA']) await srv.join(sid, n, 'PRUEBA');
  const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, ...cfg } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  st = await host('open'); st = await host('go');
  await wait(Math.max(0, st.run.start - st.now) + 50);
  const d = async (tok) => (await srv.admin.get('/api/carrera/host')).horses.find((x) => x.token === tok);
  return { sid, host, st, d };
};

test('El Gran Premio: los autos andan solos con la velocidad base y sin el tope de 12', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { host, st, d } = await start3(srv, { metaToques: 2000 });
    assert.equal(st.cfg.topePiloto, 0, 'sin tope propio');
    await wait(2000);
    const h = await d(st.horses[0].token);
    assert.ok(h.d > 4 && h.d < 6.5, `sin tocar, avanza unos 2,5 toques por segundo (${h.d})`);
    assert.ok(h.v >= 2.5, 'su velocidad incluye la base');
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: si se corta la señal, el auto sigue con su promedio hasta 3 s y al volver solo suma la diferencia', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, st, d } = await start3(srv, { metaToques: 2000, baseToques: 0 });
    const tok = st.horses[0].token; const tap = (n) => srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n });
    let n = 0; for (let i = 0; i < 10; i++) { n += 2; await tap(n); await wait(200); } // 10 por segundo durante 2 s
    let h = await d(tok); const d0 = h.d;
    assert.ok(d0 >= 19 && d0 <= 21, `20 toques (${d0})`);
    await wait(2000); // sin señal 2 s: la inercia lo lleva unos 1,2 s a ~10 por segundo
    h = await d(tok);
    assert.ok(h.d - d0 > 7 && h.d - d0 < 17, `sigue con su promedio (${h.d - d0})`);
    assert.ok(h.v > 5, 'su velocidad es la de su promedio');
    const ghost = h.d - d0;
    n += 20; await tap(n); // vuelve con los 20 toques que hizo sin señal
    h = await d(tok);
    assert.ok(h.d - d0 >= 19 && h.d - d0 < 21 + 1, `suma solo la diferencia: 20 en total, no ${20 + ghost} (${h.d - d0})`);
    assert.ok(h.tps <= 12, `la tarjeta no salta (${h.tps})`);
    // sin señal y sin tocar más de 3 s: la inercia dura 3 s
    const d1 = h.d; await wait(5000); h = await d(tok);
    assert.ok(h.d - d1 < 36, `la inercia no pasa de 3 s (${h.d - d1})`);
    // el piloto que avisa sin tocar (el celular manda su cuenta igual) no recibe inercia
    await tap(n); const d2 = (await d(tok)).d; for (let i = 0; i < 8; i++) { await tap(n); await wait(250); }
    h = await d(tok);
    assert.ok(h.d - d2 < 0.5, `quieto si avisa y no toca (${h.d - d2})`);
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: el celular del piloto avisa aunque no toque y la tarjeta muestra la vuelta de cada auto', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.ok(/sendTaps\(sid, token, !!rider/.test(src), 'aviso del piloto');
  assert.ok(src.includes('data-lapc'), 'la vuelta en la tarjeta');
  assert.ok(src.includes('L.nose != null'), '«¡Por una nariz!» lo dice el servidor');
});
