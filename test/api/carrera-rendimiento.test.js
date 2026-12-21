// El Gran Premio con 150 personas (Code 0, 13 dic; aprobado por Cote): (1) lo que es igual para todos los celulares se
// arma una vez cada 250 ms y a cada uno solo se le agrega lo suyo, con los mismos datos de antes; (2) las pantallas
// reciben dónde va cada auto por /api/live (evento «carrera») solo mientras corren; (3) el público manda sus toques cada
// 1,75 s y la potencia del público no oscila; (4) el GC de OBS avisa cuántos cuadros por segundo dibuja y el panel lo ve.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { startServer, ROOT } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// La carrera dentro de esta misma prueba (sin HTTP), con la hora detenida: así el estado común y el armado en el momento
// se pueden comparar a la misma hora
const inProcess = () => {
  const routes = {};
  const app = { get: (p, ...h) => { routes[`GET ${p}`] = h[h.length - 1]; }, post: (p, ...h) => { routes[`POST ${p}`] = h[h.length - 1]; } };
  const players = {}; for (let i = 0; i < 40; i++) players[`tok${i}`] = { name: `PERSONA${i} APELLIDO${i}` };
  const db = { sessions: { s1: { players } }, stage: 'carrera' };
  const api = require(path.join(ROOT, 'carrera.js'))({ sidOf: () => 's1', app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.status(c).json({ error: m }), setStage: (x) => { db.stage = x; }, findPlayer: (sid, t) => players[t], playersOf: () => players });
  const call = (k, body, query) => { let out = null; const res = { set() { return res; }, status() { return res; }, type() { return res; }, writeHead() { return res; }, json(o) { out = o; return res; }, send(s) { out = JSON.parse(s); return res; }, end(s) { out = JSON.parse(s); return res; } }; routes[k]({ body: body || {}, query: query || {}, headers: {} }, res, () => {}); return out; };
  return { api, call, players, db };
};

test('El Gran Premio: el estado común da lo mismo que armarlo para cada celular (dos celulares distintos)', () => {
  const realNow = Date.now; let T = realNow();
  Date.now = () => T;
  try {
    const { api, call, players } = inProcess();
    const host = (action, extra) => call('POST /api/carrera/host', { action, ...(extra || {}) });
    const same = (label) => {
      for (const tok of ['tok7', 'tok12', '']) {
        const a = call('GET /api/carrera', null, { token: tok }); // el estado común + lo suyo
        const b = JSON.parse(JSON.stringify(api._pub(tok, false))); // armado entero en el momento y enviado como antes (res.json)
        assert.deepEqual(a, b, `${label}: ${tok || 'pantalla'}`);
      }
    };
    host('new'); host('cfg', { cfg: { apuestaSeg: 0, metaToques: 2000, modo: 'tap' } }); // el clásico (desde el 20 dic el Grand Prix es el de por defecto)
    same('sin pilotos');
    let st = host('riders'); for (const h of st.horses) st = host('confirm', { horse: h.horse });
    same('con los pilotos');
    host('open');
    const R = st.horses.map((h) => h.token); const fans = Object.keys(players).filter((t) => !R.includes(t));
    fans.forEach((t) => call('GET /api/carrera', null, { token: t })); // la Sala les asigna el equipo al leer el juego
    same('con los equipos asignados');
    st = host('go'); T = st.run.start + 1000;
    for (let k = 1; k <= 6; k++) { T += 300; R.forEach((t, i) => call('POST /api/carrera/tap', { sid: 's1', token: t, n: k * (3 + i) })); fans.forEach((t) => call('POST /api/carrera/tap', { sid: 's1', token: t, n: k * 5 })); }
    same('en la carrera');
    // Los dos celulares reciben lo mismo en lo común y cada uno lo suyo
    const a = call('GET /api/carrera', null, { token: fans[0] }); const b = call('GET /api/carrera', null, { token: R[0] });
    assert.ok(a.me && b.me && a.me.team != null && b.me.rider, 'cada uno con lo suyo (uno del público, otro piloto)');
    const sinMe = (o) => { const x = { ...o }; delete x.me; return x; };
    assert.deepEqual(sinMe(a), sinMe(b), 'lo común es igual para todos');
    assert.equal(a.srv, T, 'la hora del servidor al responder');
    // Dentro de 250 ms, el estado común no se vuelve a armar (las posiciones son de `now`); después, sí
    T += 100; const c = call('GET /api/carrera', null, { token: fans[1] });
    assert.equal(c.now, a.now); assert.equal(c.srv, T);
    T += 200; assert.equal(call('GET /api/carrera', null, { token: fans[1] }).now, T);
    host('stop');
    same('con el resultado');
  } finally { Date.now = realNow; }
});

// Lee /api/live guardando el nombre de cada evento
const live = (url) => {
  const ctrl = new AbortController(); const events = [];
  (async () => {
    try {
      const r = await fetch(`${url}/api/live`, { signal: ctrl.signal }); const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (chunk.match(/^event: (.*)$/m) || [])[1] || 'message'; const data = chunk.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
          events.push({ ev, data, at: Date.now() });
        }
      }
    } catch { /* cerrado */ }
  })();
  return { events, close: () => ctrl.abort() };
};

test('El Gran Premio: dónde va cada auto llega por /api/live (evento «carrera») solo mientras corren', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '300', CARRERA_MIN_META: '10' } });
  const lv = live(srv.url);
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await host('cfg', { cfg: { metaToques: 2000, apuestaSeg: 0 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    st = await host('open');
    await wait(800);
    const cr = () => lv.events.filter((e) => e.ev === 'carrera');
    assert.equal(cr().length, 0, 'eligiendo equipos no se empuja nada');
    st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 300);
    await srv.ok('POST', '/api/carrera/tap', { sid, token: st.horses[0].token, n: 8 });
    await wait(1300);
    const got = cr();
    assert.ok(got.length >= 4 && got.length <= 9, `unas 4 por segundo (${got.length} en ~1,6 s)`);
    const p = JSON.parse(got[got.length - 1].data);
    assert.equal(p.k, 'r'); assert.equal(p.h.length, 4, 'los 4 autos'); assert.ok(p.now && p.rev && p.gen);
    const h0 = p.h.find((x) => x[0] === st.horses[0].horse); assert.ok(h0[1] > 0, 'con su distancia');
    assert.ok(got.every((e) => e.data.length < 400), `liviano (${got[got.length - 1].data.length} bytes)`);
    assert.ok(!/ANA|BETO|CATA|DANI|PRUEBA/.test(got.map((e) => e.data).join('')), 'sin nombres');
    assert.ok(lv.events.some((e) => e.ev === 'message'), 'el aviso «cambio» de siempre sigue llegando aparte');
    await host('stop');
    await wait(400); const n = cr().length; await wait(800);
    assert.equal(cr().length, n, 'terminada la carrera, ya no se empuja');
  } finally { lv.close(); await srv.stop(); }
});

test('El Gran Premio: con los toques del público cada 1,75 s, la potencia del público no oscila', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
    const people = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI']) people.push(await srv.join(sid, n, 'PRUEBA'));
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await host('cfg', { cfg: { metaToques: 2000, apuestaSeg: 0, barraToques: 10, barraPct: 25 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const R = st.horses.map((h) => h.token); const fan = people.find((p) => !R.includes(p.token));
    st = await host('open');
    const myTeam = (await srv.ok('GET', `/api/carrera?token=${fan.token}`)).me.team; // la Sala le asigna el equipo
    assert.ok(myTeam != null, 'con equipo asignado');
    st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 100);
    // 5 toques por segundo (la mitad de los 10 que llenan la barra: 12,5 %), mandados juntos cada 1,75 s
    const seen = []; const t00 = Date.now(); // toca parejo desde aquí: 5 por segundo
    await wait(1750);
    for (let k = 0; k < 5; k++) {
      const t0 = Date.now(); await srv.ok('POST', '/api/carrera/tap', { sid, token: fan.token, n: Math.round((5 * (t0 - t00)) / 1000) });
      if (k > 0) for (const at of [250, 950, 1600]) { await wait(at - (Date.now() - t0)); seen.push((await srv.admin.get('/api/carrera/host')).horses.find((x) => x.horse === myTeam).barra); }
      await wait(1750 - (Date.now() - t0));
    }
    assert.ok(seen.every((b) => b >= 11 && b <= 14), `la potencia queda pareja cerca de 12,5 % (${seen.join(', ')})`);
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: el GC de OBS avisa sus cuadros por segundo y el panel lo ve', async () => {
  const srv = await startServer();
  try {
    await srv.openRoom({ theme: 'frida', count: 10 });
    await srv.admin.post('/api/carrera/host', { action: 'new' });
    assert.equal((await srv.call('POST', '/api/carrera/fps', { p: 'escena', fps: 'mucho' })).status, 400);
    await srv.ok('POST', '/api/carrera/fps', { p: 'escena', fps: 12.34, run: true }); // público: lo manda el GC sin sesión
    await srv.ok('POST', '/api/carrera/fps', { p: 'light-gc/frida', fps: 29.9 });
    const st = await srv.admin.get('/api/carrera/host');
    assert.deepEqual(st.gcFps.map((x) => [x.p, x.fps, x.run]), [['escena', 12.3, true], ['light-gc/frida', 29.9, false]]);
    const pub = await srv.ok('GET', '/api/carrera');
    assert.equal(pub.gcFps, undefined, 'los celulares no lo reciben');
  } finally { await srv.stop(); }
});
