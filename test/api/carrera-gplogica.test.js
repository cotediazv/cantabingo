// Grand Prix, lo que pidió el consejo el 21 dic (lógica, sincronía, textos y avisos): una sola verdad del servidor para el
// lugar de cada auto (tele, GC, público y cabina), la llegada del piloto por /drive (`fin`), el bono de baterías recién con el
// ranking, el público del equipo eliminado con su equipo nuevo al tiro, la diferencia con el ganador y los textos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ENV = { env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } };
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
const srvTxt = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');

const setup = async (srv, cfg) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'INÉS', 'JUAN', 'KIKE', 'LALO']) ps.push(await srv.join(sid, n, 'LOGICA'));
  const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', ...cfg } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const pil = st.horses.map((h) => h.token); const pub = ps.filter((p) => !pil.includes(p.token));
  return { sid, host, st, pil, pub, conns };
};

test('El lugar de cada auto lo da el servidor: /api/carrera (pos), el aviso de las pantallas (o) y /drive (pos y ord) dicen lo mismo', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, conns } = await setup(srv, { metaToques: 2000 });
    await host('open'); const g = await host('go', { forzar: 1 }); await wait(Math.max(0, g.run.start - g.now) + 50);
    let r = null;
    for (let i = 0; i < 8; i++) { for (const [k, t] of pil.entries()) r = await srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1 - k * 0.15, br: 0, hit: 0 }); await wait(120); }
    const st = await srv.ok('GET', '/api/carrera');
    const ps = st.horses.filter((h) => !h.out).map((h) => h.pos).sort();
    assert.deepEqual(ps, [1, 2, 3, 4, 5], 'cada auto con su lugar, sin repetir');
    const lead = st.horses.find((h) => h.pos === 1); assert.equal(lead.d, Math.max(...st.horses.map((h) => h.d)), 'el 1.º es el que va más adelante');
    assert.ok(Array.isArray(r.ord) && r.ord.length === 5, '/drive manda el orden completo');
    const hst = await srv.admin.get('/api/carrera/host'); const h4 = hst.horses.find((h) => h.token === pil[4]).horse;
    assert.equal(r.ord[r.pos - 1], h4, 'pos = su lugar en ord');
    assert.equal(r.of, 5);
    for (const h of st.horses) assert.ok(Math.abs(h.kmh - h.v * 15) <= 1, 'km/h = velocidad × 15 (la misma cuenta que usa la tele al moverse y la cabina)');
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('La llegada del piloto: al cruzar la meta /drive dice fin con su lugar (y si ganó), el auto ya no avanza', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, conns } = await setup(srv, { metaToques: 60, vueltas: 1 });
    await host('open'); const g = await host('go', { forzar: 1 }); await wait(Math.max(0, g.run.start - g.now) + 50);
    let fin = null;
    for (let i = 0; i < 200 && !fin; i++) {
      for (const [k, t] of pil.entries()) { const r = await srv.call('POST', '/api/carrera/drive', { sid, token: t, th: k === 0 ? 1 : 0.2, br: 0, hit: 0 }); const b = r.body || r.data || r; if (k === 0 && b && b.fin) fin = b; }
      await wait(100);
    }
    assert.ok(fin, 'el que cruza la meta recibe fin');
    assert.equal(fin.pl, 1); assert.equal(fin.win, true); assert.equal(fin.ok, false, 'su volante ya no mueve el auto');
    const st = await srv.ok('GET', '/api/carrera'); const h0 = st.horses.find((h) => h.pos === 1);
    assert.ok(h0 && h0.fin > 0, 'la tele lo ve cruzado y en el 1.º lugar');
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('Al terminar: «+s» con el ganador (t), el bono de baterías se suma recién con el ranking y el público del eliminado queda al tiro en otro equipo', async () => {
  const srv = await startServer(ENV);
  try {
    const { sid, host, pil, pub, conns } = await setup(srv, { metaToques: 60, vueltas: 1, gpBatCarga: 1, gpBatSeg: 1 });
    await host('open'); const g = await host('go', { forzar: 1 }); await wait(Math.max(0, g.run.start - g.now) + 50);
    const team = {}; for (const p of pub) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n: 0 }); (team[r.horse] ||= []).push(p); }
    let n = 0; let s = null;
    for (let i = 0; i < 300; i++) {
      await wait(120); n += 2;
      for (const ps of Object.values(team)) for (const p of ps) await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n });
      for (const [k, t] of pil.entries()) await srv.call('POST', '/api/carrera/drive', { sid, token: t, th: 1 - k * 0.12, br: 0, hit: 0 });
      s = await srv.admin.get('/api/carrera/host'); if (s.phase !== 'race') break;
    }
    assert.equal(s.phase, 'result'); assert.equal(s.rstep, 'podio');
    const o = s.last.order; assert.ok(o[0].t > 0 && o[1].t >= o[0].t, 'la hora en que cruzó cada uno');
    // el público no adelanta el bono
    const someone = Object.values(team).flat()[0];
    let me = (await srv.ok('GET', `/api/carrera?token=${someone.token}`)).me; const won0 = me.won; assert.equal(me.batBono, 0);
    // el público del eliminado ya tiene otro equipo, y conserva sus puntos
    const outFans = team[s.last.out] || [];
    for (const p of outFans) { const m = (await srv.ok('GET', `/api/carrera?token=${p.token}`)).me; assert.ok(m.team != null && m.team !== s.last.out, 'equipo nuevo al tiro'); assert.equal(m.nuevo, true); }
    // sin el ranking de baterías (Code 0, 22 dic): no hay ese paso ni sus +200/+100
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'baterias' })).status, 409);
    assert.equal(s.last.bats, null, 'sin ranking de baterías en el resultado');
    await host('open');
    me = (await srv.ok('GET', `/api/carrera?token=${someone.token}`)).me;
    assert.equal(me.won, won0, 'ni al abrir la carrera siguiente se suma un bono de baterías'); assert.equal(me.batBono, 0);
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('Sin el ranking de baterías (Code 0, 22 dic): ni el paso, ni sus puntos, ni el texto en ninguna pantalla', () => {
  assert.doesNotMatch(srvTxt, /s\.rstep = 'baterias'/);
  assert.match(srvTxt, /const bats = null;/);
  assert.match(srvTxt, /action === 'baterias'\) \{[^\n]*\n\s*return fail\(res, 409,/);
  const pub = path.join(__dirname, '../../public');
  for (const f of fs.readdirSync(pub).filter((x) => /\.(js|html)$/.test(x))) {
    const t = fs.readFileSync(path.join(pub, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(t, /ranking de bater[ií]as|data-cr="baterias"|d\('x', 'baterias'\)|\+200|baterías llenas/i, f);
  }
});

test('Textos y avisos del consejo (21 dic)', () => {
  // sin tap (22 dic): el turbo lo activa el piloto: «¡Rojo activa el turbo!» y «¡Rojo pasa a Celeste con turbo!» (antes, «¡Turbo para X!» automático)
  assert.match(srvTxt, /activa el turbo\$\{perfecto \? ' perfecto' : ''\}!/, '«¡Rojo activa el turbo!»'); assert.match(srvTxt, /pasa a \$\{corto\(p\)\} con turbo!/);
  assert.doesNotMatch(srvTxt, /a fondo!`, now\)/);
  assert.match(ui, /'¡Tu piloto usó el turbo que cargaste!'/, 'el titular del público habla de su equipo (sin tap: el turbo que cargó con los desafíos)');
  assert.match(ui, /gpDesStrip/, 'la franja de los desafíos y los avisos en la tele y el GC');
  assert.match(ui, /🏁 ¡Cruzaron la meta!<small>Mira la pantalla<\/small>/, 'en la llegada el público solo mira la pantalla');
  assert.match(ui, /eres \$\{me\.pos\}\.º del público/);
  assert.match(ui, /const apoyaTxt = \(n\) => \(!n \? 'Nadie lo apoya aún' : n === 1 \? 'Lo apoya 1' : `Lo apoyan \$\{nf\(n\)\}`\);/);
  assert.doesNotMatch(ui, /'Elige tu piloto'/); assert.doesNotMatch(ui, /Elige a qué piloto apoyas/);
  assert.doesNotMatch(ui, /<div class="gp-pic">🎮<\/div>/, 'un volante, no un control');
  assert.doesNotMatch(ui, /'ASPIRADO'/); assert.match(ui, /REBUFO/);
  assert.doesNotMatch(ui, /'⚡ ¡BATERÍA!'/, 'el turbo de la cabina va arriba, no sobre la calzada');
  assert.doesNotMatch(ui, /rgba\(244,191,90,\.95\)'; x\.fillRect\(\(W - bw\) \/ 2, H \* 0\.7/, 'sin la banda amarilla');
  assert.match(ui, /const GP_AVISO_MS = 1500;/, 'un aviso a la vez, 1,5 s');
  assert.match(ui, /x\.strokeText\('FRENO'/); assert.match(ui, /'ACELERA'/);
  assert.match(ui, /'¡PODIO!'/); assert.match(ui, /`\$\{res\.pl\}\.º del Grand Prix`/);
  assert.match(ui, /Tu gente pasa a los equipos que siguen/);
  assert.match(ui, /'🏁 ¡ÚLTIMA VUELTA!'/); assert.match(ui, /Última vuelta · \$\{nv\} de \$\{nv\}/);
  assert.match(ui, /const gpLucesN = /); assert.match(ui, /class="gp-luces"/);
  assert.match(ui, /const fuegos = l\.final \? FUEGOS : '';/, 'el champán, solo en el podio final'); assert.match(cc, /!\(st\.cfg && st\.cfg\.modo === 'gp' && !st\.last\.final\)/);
  assert.doesNotMatch(ui, /const gpBatRk = /, 'sin el ranking de baterías (Code 0, 22 dic)');
  assert.match(ui, /class="gp-gap">\+/, '«+1,2 s» con el ganador');
  assert.doesNotMatch(ui, / de la final' : ''/, 'sin puntos por el lugar en el Grand Prix sin tap (Code 0, 22 dic)');
  assert.match(css, /#pcarrera \.pcr-cd3\.on, #pcarrera \.pcr-cd3\.on\.ya \{ background: rgba\(8, 6, 16, \.94\)/, '«¡YA! TOCA» sobre fondo opaco');
  assert.match(css, /#pcarrera \.gp-larga b, \.gp-pole small, \.gp-pole b \{ font-family: var\(--t-disp/);
});

test('Las 5 luces: se encienden de a una, 1 s cada una, en los 5 s antes de la largada (con las luces de Kennedy, Code 4) y se apagan en el ¡YA!', () => {
  const f = new Function(`${ui.match(/const gpLucesN = [^;]+;/)[0]}; return gpLucesN;`)();
  assert.equal(f(5000), 1); assert.equal(f(3900), 2); assert.equal(f(2500), 3); assert.equal(f(1500), 4); assert.equal(f(300), 5); assert.equal(f(0), 0); assert.equal(f(-200), 0);
});
