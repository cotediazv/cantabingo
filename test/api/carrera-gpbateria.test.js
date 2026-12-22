// Grand Prix, 20 dic (Cote por Duet): «No alcanza a cargar el público» (en la carrera 1 la potencia del público quedó en
// +0 % toda la carrera); «yo lo haría que los autos anduvieran al 70% de la velocidad y cuando le llega una batería, anda más
// rápido»; «pasamos a quién dio más baterías… el equipo que dio más batería 200 puntos, el segundo 100 puntos».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const setup = async (srv, extra = {}) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IRMA', 'JUAN', 'KIKE', 'LALO']) ps.push(await srv.join(sid, n, 'PRUEBA'));
  const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', gpBatCarga: 2, gpBatSeg: 3, ...extra } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const pil = st.horses.map((h) => h.token); const pub = ps.filter((p) => !pil.includes(p.token));
  return { sid, host, st, pil, pub, conns };
};
const go = async (host) => { await host('open'); const st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50); };
const teams = async (srv, sid, pub) => { const t = {}; for (const p of pub) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n: 0 }); (t[r.horse] ||= []).push(p); } return t; };

test('Grand Prix, carrera 1: los toques del público cargan la batería de su piloto y con la batería llena anda al 100 % (sin batería, al 70 %)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, pub, conns } = await setup(srv, { metaToques: 2000 });
    await go(host);
    const team = await teams(srv, sid, pub); const mine = Number(Object.keys(team)[0]); const fans = team[mine];
    const hs0 = (await srv.admin.get('/api/carrera/host')).horses;
    const me = hs0.find((h) => h.horse === mine).token; const otro = hs0.find((h) => h.horse !== mine).token;
    let n = 0; let full = null; let seen = 0;
    for (let i = 0; i < 14; i++) {
      await wait(250); n += 3;
      for (const f of fans) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n }); if (r.batOn) full = r; }
      await srv.ok('POST', '/api/carrera/drive', { sid, token: me, th: 1, br: 0, hit: 0 }); await srv.ok('POST', '/api/carrera/drive', { sid, token: otro, th: 1, br: 0, hit: 0 });
      const h = (await srv.admin.get('/api/carrera/host')).horses.find((x) => x.horse === mine);
      seen = Math.max(seen, h.bat || 0, h.batOn ? 100 : 0);
    }
    assert.ok(seen > 0, 'la batería se carga en la carrera 1');
    assert.ok(full, 'la batería se llena y el celular del público lo sabe');
    const h = (await srv.admin.get('/api/carrera/host')).horses.find((x) => x.horse === mine);
    assert.ok(h.batN >= 1, 'cuenta las baterías del equipo');
    for (let i = 0; i < 30; i++) { const r = await srv.ok('POST', '/api/carrera/drive', { sid, token: me, th: 1, br: 0, hit: 0 }); if (r.batOn) { assert.ok(r.m >= 1, `con batería, al 100 %: m=${r.m}`); break; } await wait(100); for (const f of fans) { n += 1; await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n }); } }
    const r2 = await srv.ok('POST', '/api/carrera/drive', { sid, token: otro, th: 1, br: 0, hit: 0 });
    assert.ok(r2.m < 0.75, `sin batería, al 70 %: m=${r2.m}`);
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('Grand Prix: batería llena → 100 % de inmediato y solo → dura 2 s → vuelve al 70 % (Cote, 20 dic: «yo pedí que fuera inmediato y durara 2 segundos»)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, pub, conns } = await setup(srv, { metaToques: 2000, gpBatSeg: undefined });
    assert.equal((await srv.admin.get('/api/carrera/host')).cfg.gpBatSeg, 2, 'por defecto, 2 s');
    await go(host);
    const team = await teams(srv, sid, pub); const mine = Number(Object.keys(team)[0]); const fans = team[mine];
    const me = (await srv.admin.get('/api/carrera/host')).horses.find((h) => h.horse === mine).token;
    let n = 0; let t0 = 0;
    for (let i = 0; i < 40 && !t0; i++) {
      await wait(150); n += 2;
      for (const f of fans) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n }); if (r.batOn && !t0) t0 = Date.now(); }
    }
    assert.ok(t0, 'la batería se llena');
    const r1 = await srv.ok('POST', '/api/carrera/drive', { sid, token: me, th: 1, br: 0, hit: 0 }); // el piloto no activa nada
    assert.ok(r1.batOn && r1.m >= 1, `lleno → 100 % de inmediato: m=${r1.m}`);
    await wait(Math.max(0, t0 + 1500 - Date.now()));
    const r2 = await srv.ok('POST', '/api/carrera/drive', { sid, token: me, th: 1, br: 0, hit: 0 });
    assert.ok(r2.batOn && r2.m >= 1, `a los 1,5 s sigue al 100 %: m=${r2.m}`);
    await wait(Math.max(0, t0 + 2400 - Date.now())); // sin tocar: la batería no se vuelve a llenar
    const r3 = await srv.ok('POST', '/api/carrera/drive', { sid, token: me, th: 1, br: 0, hit: 0 });
    assert.ok(!r3.batOn && r3.m < 0.75, `pasados 2 s, al 70 %: m=${r3.m}`);
    assert.ok(r3.bat < 100, 'y la batería se vuelve a cargar desde abajo');
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('Grand Prix: si la cuenta de toques de una persona vuelve a cero (se reinició su celular o la sala simulada), sus toques siguen contando', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, pub, conns } = await setup(srv, { metaToques: 2000 });
    await go(host);
    const f = pub[0]; const r0 = await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n: 0 });
    for (const n of [12, 24]) { await wait(1000); await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n }); }
    await wait(1000); await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n: 2 }); // la cuenta vuelve a partir
    await wait(1000); await srv.ok('POST', '/api/carrera/tap', { sid, token: f.token, n: 14 });
    const h = (await srv.admin.get('/api/carrera/host')).horses.find((x) => x.horse === r0.horse);
    assert.ok(h.barra > 0, `la potencia del público no queda en 0: ${h.barra}`);
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('Grand Prix: ranking de baterías al final de la carrera (1.º +200, 2.º +100, sumados al marcador) y el podio queda fijo hasta el paso del animador', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, pil, pub, conns } = await setup(srv, { metaToques: 60, vueltas: 1, gpBatCarga: 1, gpBatSeg: 1 });
    await go(host);
    const team = await teams(srv, sid, pub); const [A, B] = Object.keys(team).map(Number); // A toca a fondo, B a la mitad
    let n = 0; let s = null;
    for (let i = 0; i < 200; i++) {
      await wait(200); n += 2;
      for (const p of team[A]) await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n });
      for (const p of team[B]) await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n: Math.floor(n / 2) });
      for (const t of pil) await srv.call('POST', '/api/carrera/drive', { sid, token: t, th: 0.6, br: 0, hit: 0 });
      s = await srv.admin.get('/api/carrera/host'); if (s.phase !== 'race') break;
    }
    assert.equal(s.phase, 'result'); assert.equal(s.rstep, 'podio', 'primero el podio, fijo');
    const bats = s.last.bats; assert.equal(bats.length, 5);
    const a = bats.find((x) => x.horse === A); const b = bats.find((x) => x.horse === B);
    assert.ok(a.n > b.n && b.n > 0, `A ${a.n} baterías, B ${b.n}`);
    assert.equal(a.pts, 200); assert.equal(b.pts, 100);
    assert.equal(bats.filter((x) => x.pts).length, 2, 'solo los dos primeros suman');
    const ord = s.last.order; const pa = ord.findIndex((o) => o.horse === A);
    const w = s.teams ? Object.entries(s.teams).find(([, h]) => h === A) : null; assert.ok(w, 'el equipo de cada persona');
    let wal = (await srv.ok('GET', `/api/carrera?token=${team[A][0].token}`)).me;
    assert.equal(wal.won, s.last.row[pa] || 0, 'con el podio todavía no se suma el bono de baterías (consejo, 21 dic: el público no lo adelanta)');
    assert.equal(wal.batBono, 0);
    const s2 = await host('baterias'); assert.equal(s2.rstep, 'baterias', 'el animador pasa al ranking de baterías');
    wal = (await srv.ok('GET', `/api/carrera?token=${team[A][0].token}`)).me;
    assert.equal(wal.won, (s.last.row[pa] || 0) + 200, 'con el ranking, los +200 se suman al marcador de cada persona del equipo');
    assert.equal(wal.batBono, 200);
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});
