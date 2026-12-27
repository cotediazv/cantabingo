// El Grand Prix con la llave del QR del animador (Cote, 26 dic: «si tenemos 4 confirmados y necesito 5, yo poder con el QR
// agregar a alguien manualmente»): 4 pilotos inscritos y confirmados, más uno que entra con el QR, son 5 pilotos confirmados.
// Prueba de punta a punta: la llave (server.js, /api/llave) llama a carreraLlave de carrera.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv; let sid;
before(async () => { srv = await startServer(); ({ sid } = await srv.openRoom()); });
after(async () => { await srv.stop(); });

test('Grand Prix: 4 pilotos inscritos más uno con la llave del QR terminan en 5 pilotos confirmados', async () => {
  const ppl = [];
  for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) ppl.push(await srv.join(sid, n, 'GP'));
  const conns = [];
  for (const p of ppl) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); conns.push(c); }
  const host = (b) => srv.admin.post('/api/carrera/host', b);
  await host({ action: 'new' });
  await host({ action: 'inscribir', on: true });
  for (const p of ppl.slice(0, 4)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
  await host({ action: 'inscribir', on: false });
  await host({ action: 'riders' });
  for (const p of ppl.slice(0, 4)) await srv.ok('POST', '/api/carrera/ok', { sid, token: p.token, yes: true });
  let h = await srv.admin.get('/api/carrera/host');
  assert.equal(h.horses.length, 4); assert.ok(h.horses.every((r) => r.ok));
  // el QR del animador: el código del Grand Prix en curso; ELI lo escanea y queda de piloto, confirmado
  const k = await srv.admin.get('/api/llave?juego=carrera');
  assert.equal(k.listo, true);
  const r = await srv.call('POST', '/api/llave', { sid, token: ppl[4].token, llave: k.code });
  assert.equal(r.status, 200); assert.equal(r.body.juego, 'carrera'); assert.equal(r.body.nombre, 'Las 500 Millas');
  h = await srv.admin.get('/api/carrera/host');
  assert.equal(h.horses.length, 5); assert.ok(h.horses.every((x) => x.ok));
  assert.ok(h.horses.some((x) => x.name === 'ELI GP'));
  // juego nuevo: el código viejo ya no vale
  await host({ action: 'new' });
  assert.equal((await srv.call('POST', '/api/llave', { sid, token: ppl[4].token, llave: k.code })).status, 410);
  for (const c of conns) await c.close();
});
