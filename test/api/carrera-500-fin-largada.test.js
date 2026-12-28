// Las 500 Millas (27 dic, Cote): (1) la carrera termina cuando cruzan la meta los 3 primeros («La carrera no tiene que terminar
// cuando cruces solamente el primero. Tienen que cruzar por lo menos los primeros tres.» «O cuatro.»; se dejó en 3), con 3 o
// menos pilotos cuando cruzan todos, y el tope de seguridad cuenta desde que cruza el primero; (2) el podio de carrera (cajones
// 2-1-3) en el tablero, el GC y el celular; (3) la práctica parte desde la parrilla y la clasificación con los autos uno al lado
// del otro en la línea de meta («la clasificación deberían partir los cinco autos pegados uno al lado del otro en la línea de meta»).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const F = require('../../gp-fisica.js');
const GX = require('../../gp-sintap.js');

const NOMBRES = ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI'];
// Abre un juego de Las 500 Millas con n pilotos inscritos y confirmados; devuelve los tokens de los pilotos por auto
const setup = async (srv, n, cfg) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const toks = []; for (const nm of NOMBRES) toks.push((await srv.join(sid, nm, 'PRUEBA')).token);
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', ...cfg } });
  await host('inscribir', { on: true }); for (const t of toks.slice(0, n)) await srv.ok('POST', '/api/carrera/vol', { sid, token: t });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const byHorse = {}; for (const t of toks.slice(0, n)) { const me = (await srv.ok('GET', `/api/carrera?token=${t}`)).me; if (me && me.rider) byHorse[me.rider.horse] = t; }
  assert.equal(Object.keys(byHorse).length, n, 'cada piloto con su auto');
  return { sid, host, byHorse };
};
// Acelera a fondo los autos pedidos hasta que se cumpla `hasta` (o se acabe el tiempo)
// (los demás, con el freno apretado: si no, el aspirado los arrastra detrás de los que aceleran)
const drive = async (srv, sid, tokens, hasta, ms = 30000, quietos = []) => {
  const t0 = Date.now(); let st;
  while (Date.now() - t0 < ms) {
    await Promise.all(tokens.map((t) => srv.call('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0 })).concat(quietos.map((t) => srv.call('POST', '/api/carrera/drive', { sid, token: t, th: 0, br: 1 }))));
    st = await srv.admin.get('/api/carrera/host');
    if (hasta(st)) return st;
    await wait(80);
  }
  return st;
};
const cruzaron = (st) => st.horses.filter((h) => h.fin > 0).length;

// Lo acordado con Cote (27 dic, por Duet): con 5 autos la carrera se cierra cuando cruzan 4, con 4 cuando cruzan 3, y en la
// final cruzan los tres, sin tope de segundos
test('Fin de la carrera: con 5 pilotos sigue con 3 en la meta y termina cuando cruza el 4.º', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, byHorse } = await setup(srv, 5, { metaToques: 250, vueltas: 1, gpVmax: 30, gpAcel: 20, topeSeg: 0 });
    await host('open'); let st = await host('go', { forzar: 1, sinClas: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 50);
    st = await drive(srv, sid, [byHorse[0], byHorse[1], byHorse[2]], (x) => cruzaron(x) >= 3 || x.phase !== 'race', 30000, [byHorse[3], byHorse[4]]);
    assert.equal(st.phase, 'race', 'con 3 en la meta la carrera sigue');
    assert.equal(cruzaron(st), 3);
    st = await drive(srv, sid, [byHorse[3]], (x) => x.phase !== 'race', 30000, [byHorse[4]]);
    assert.equal(st.phase, 'result', 'termina al cruzar el 4.º');
    assert.deepEqual(st.last.order.slice(0, 4).map((o) => o.horse).sort(), [0, 1, 2, 3], 'los 4 primeros son los que cruzaron');
    assert.ok(st.last.order.slice(0, 4).every((o) => o.t > 0), 'los 4 con su hora de llegada');
  } finally { await srv.stop(); }
});

test('Fin de la carrera: con 4 pilotos el tope del panel cuenta desde que cruza el primero', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, byHorse } = await setup(srv, 4, { metaToques: 250, vueltas: 1, gpVmax: 30, gpAcel: 20, topeSeg: 2 });
    await host('open'); let st = await host('go', { forzar: 1, sinClas: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 2300); // más que el tope desde la largada, sin que nadie cruce
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'race', 'el tope no corre antes de que cruce el primero (antes contaba desde la largada)');
    st = await drive(srv, sid, [byHorse[0], byHorse[1]], (x) => cruzaron(x) >= 2 || x.phase !== 'race', 30000, [byHorse[2], byHorse[3]]);
    assert.equal(st.phase, 'race', 'con 4 autos, 2 en la meta: sigue');
    const t1 = Date.now();
    for (let i = 0; i < 40 && st.phase === 'race'; i++) { for (const k of [2, 3]) await srv.call('POST', '/api/carrera/drive', { sid, token: byHorse[k], th: 0, br: 1 }); await wait(100); st = await srv.admin.get('/api/carrera/host'); }
    assert.notEqual(st.phase, 'race', 'el 3.º no llega: termina por el tope del panel');
    assert.ok(Date.now() - t1 > 800, 'no al tiro: el tope cuenta desde el primero que cruzó');
  } finally { await srv.stop(); }
});

test('Fin de la carrera: en la final de 3 cruzan los 3, sin tope de segundos', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, byHorse } = await setup(srv, 3, { metaToques: 250, vueltas: 1, gpVmax: 30, gpAcel: 20, topeSeg: 2 });
    await host('open'); let st = await host('go', { forzar: 1, sinClas: 1 });
    await wait(Math.max(0, st.run.start - st.now) + 50);
    st = await drive(srv, sid, [byHorse[0], byHorse[1]], (x) => cruzaron(x) >= 2 || x.phase !== 'race', 30000, [byHorse[2]]);
    assert.equal(st.phase, 'race', 'en la final de 3, con 2 en la meta sigue');
    for (let i = 0; i < 30; i++) { await srv.call('POST', '/api/carrera/drive', { sid, token: byHorse[2], th: 0, br: 1 }); await wait(100); }
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.phase, 'race', 'pasado el tope del panel (2 s) la final sigue: sin tope');
    assert.equal(st.run.tope, 0, 'el panel no muestra tope en la final');
    st = await drive(srv, sid, [byHorse[2]], (x) => x.phase !== 'race', 30000, []);
    assert.equal(st.phase, 'done', 'termina cuando cruza el 3.º');
    assert.equal(st.last.order.filter((o) => o.t > 0).length, 3, 'los 3 cruzaron');
  } finally { await srv.stop(); }
});

test('Fin de la carrera en el código: 5 → 4, 4 → 3, la final todos y sin tope; tope desde el primero', () => {
  const src = fs.readFileSync(path.join(ROOT, 'carrera.js'), 'utf8');
  assert.match(src, /const GP_FIN_N = 3;/);
  assert.doesNotMatch(src, /GP_TOPE_SEG/, 'sin el tope de 30 s');
  assert.match(src, /const need = isGp\(s\) && !s\.dsp \? \(st\.length <= GP_FIN_N \? st\.length : Math\.max\(GP_FIN_N, st\.length - 1\)\) : Math\.max\(1, st\.length - 1\);/, 'el modo a toques y el desempate del público siguen con el penúltimo');
  assert.match(src, /const t1 = s\.dsp \? run\.start :/, 'el desempate del público, con el tope desde la largada como antes (Cote, 27 dic: queda fuera)');
  assert.match(src, /now >= t1 \+ tope \* 1000/, 'el tope desde el primero que cruzó');
  assert.match(src, /«O cuatro\.»/, 'las palabras de Cote');
});

test('Largada: la práctica desde la parrilla y la clasificación uno al lado del otro en la línea de meta', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '400', CARRERA_PRACT_MS: '60000' } });
  try {
    const { host } = await setup(srv, 5, {});
    let st = await host('open');
    const grid = Object.fromEntries(st.horses.map((h) => [h.horse, h.grid]));
    st = await host('practica', { forzar: 1 });
    for (const h of st.horses) {
      assert.ok(Math.abs(h.d - grid[h.horse].adv) < 0.11, `práctica: el auto ${h.horse} en su cajón de la parrilla (d ${h.d}, cajón ${grid[h.horse].adv})`);
      assert.equal(h.lat, grid[h.horse].lat, `práctica: el auto ${h.horse} en su fila`);
      assert.ok(h.d < 0, 'detrás de la línea');
    }
    st = await host('practicastop');
    st = await host('clasif', { forzar: 1 });
    const lats = st.horses.map((h) => h.lat).sort((a, b) => a - b);
    for (const h of st.horses) assert.ok(Math.abs(h.d + F.GP_LARGO / 2) < 0.11, `clasificación: el auto ${h.horse} con la nariz en la línea (d ${h.d})`);
    for (let i = 1; i < lats.length; i++) assert.ok(lats[i] - lats[i - 1] > F.GP_ANCHO, 'uno al lado del otro, sin tocarse');
    assert.ok(Math.abs(lats[0] + lats[lats.length - 1]) < 1e-6, 'centrados en el ancho de la pista');
    assert.ok(lats.every((x) => Math.abs(x) <= F.GP_LAT_MURO), 'dentro de los muros');
    assert.equal(new Set(lats).size, 5, 'los 5 en la misma línea, cada uno en su lugar');
  } finally { await srv.stop(); }
});

test('Clasificación desde la línea: el tiempo corre desde que cruza la línea y la vuelta se completa', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_PRACT_MS: '60000' } });
  try {
    const { sid, host, byHorse } = await setup(srv, 3, { gpVmax: 30, gpAcel: 20 });
    await host('open'); await host('practica', { forzar: 1 }); await host('practicastop');
    let st = await host('clasif', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50);
    st = await drive(srv, sid, [byHorse[0]], (x) => { const r = x.gp && x.gp.tab && x.gp.tab.find((y) => y.h === 0); return !!(r && r.st === 'listo') || x.phase !== 'race'; }, 40000, [byHorse[1], byHorse[2]]);
    const r = st.gp.tab.find((y) => y.h === 0);
    assert.equal(r.st, 'listo', 'completó su vuelta');
    assert.ok(r.cur > 3000 && r.cur < 40000, `con su tiempo (${r.cur} ms)`);
    assert.equal(st.gp.tab.find((y) => y.h === 1).st, 'lanza', 'el que no se movió no cruzó la línea: su tiempo no corre');
  } finally { await srv.stop(); }
});

test('clasLinea: con 3, 4 o 5 autos, en la línea y centrados', () => {
  for (const n of [2, 3, 4, 5]) {
    const xs = Array.from({ length: n }, (_, i) => GX.clasLinea(n, i));
    assert.ok(xs.every((x) => x.adv === xs[0].adv && x.adv < 0 && x.adv > -F.GP_LARGO), `con ${n}: todos con la nariz en la línea`);
    assert.ok(Math.abs(xs[0].lat + xs[n - 1].lat) < 1e-6, `con ${n}: centrados`);
    assert.ok(xs.every((x) => Math.abs(x.lat) <= F.GP_LAT_MURO), `con ${n}: dentro de los muros`);
  }
  assert.match(fs.readFileSync(path.join(ROOT, 'carrera.js'), 'utf8'), /GX\.clasLinea\(al\.length, i\)/, 'el vivo usa clasLinea (clasSalida queda para \/gps)');
});

test('Largada en las pantallas: el celular del piloto y los virtuales parten donde los pone el servidor; la cuenta de la clasificación no se dibuja en la parrilla', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/carrera-ui.js'), 'utf8');
  assert.match(ui, /S\.lat = h1 && h1\.lat != null \? h1\.lat : h1 && h1\.grid && h1\.grid\.lat != null \? h1\.grid\.lat : gpLaneLat\(me0\.horse\)/, 'el celular: el lado que dice el servidor');
  assert.match(ui, /st\.phase === 'race' && !\(st\.run && st\.run\.kind === 'clas'\)/, 'en la cuenta de la clasificación, no sobre la parrilla');
  const sim = fs.readFileSync(path.join(ROOT, 'simulador.js'), 'utf8');
  assert.match(sim, /lat: run\.lat0 && run\.lat0\[me\.horse\] != null \? run\.lat0\[me\.horse\] : me\.gl != null \? me\.gl : lane/, 'los virtuales también');
});

test('El podio de carrera: cajones 2-1-3 en el tablero, el GC y el celular, con su hoja', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/carrera-ui.js'), 'utf8');
  assert.match(ui, /const gpPodioHTML = \(tres, cls\) =>/);
  assert.match(ui, /\[2, 1, 3\]\.map\(\(n\) => \{ const o = tres\[n - 1\];/, 'el 2.º, el 1.º y el 3.º');
  assert.match(ui, /gpPodioHTML\(l\.order\.slice\(0, 3\), 'tab'\)/, 'el tablero');
  assert.match(ui, /gpPodioHTML\(st\.last\.order\.slice\(0, 3\), 'gc'\)/, 'el GC');
  assert.match(ui, /gpPodioHTML\(\[1, 2, 3\]\.map\(\(n\) => \(st\.podium \|\| \[\]\)\.find\(\(x\) => x\.pos === n\)\), 'cel'\)/, 'el celular');
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  assert.match(html, /<link rel="stylesheet" href="gp-vivo\.css">\n {2}<link rel="stylesheet" href="gp-podio\.css">/, 'la hoja del podio, después de gp-vivo.css (sin romper el reemplazo de \/gps)');
  const css = fs.readFileSync(path.join(ROOT, 'public/gp-podio.css'), 'utf8');
  for (const p of ['p1', 'p2', 'p3']) assert.match(css, new RegExp(`\\.gpq-col\\.${p} \\.gpq-caj \\{ height:`), `la altura del cajón ${p}`);
  for (const d of ['gppsim', 'gptsim']) assert.match(fs.readFileSync(path.join(ROOT, `public/${d}/carrera-ui.js`), 'utf8'), /const gpPodioHTML = /, `/${d === 'gppsim' ? 'gpp' : 'gpt'} con el mismo podio`);
});

// Consejo, 27 dic: en el GC de OBS el podio quedaba pegado bajo «Ganador del público» (la clave del GC no lo incluía)
test('el GC de OBS redibuja al entrar y salir el podio (no queda pegado bajo «Ganador del público»)', () => {
  for (const f of ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js']) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(s.includes("const key = `${podGc ? 'pod:' : ''}"), f);
    assert.ok(s.indexOf('const podGc') < s.indexOf("const key = `${podGc ? 'pod:' : ''}"), `${f}: podGc antes de la clave`);
  }
});

// Consejo, 27 dic: la final ya no tiene tope; /cc necesita el mismo «Terminar la carrera ahora» del panel
test('/cc tiene «⏹ Terminar la carrera ahora» en la carrera, con confirmación', () => {
  const s = fs.readFileSync(path.join(ROOT, 'public/cc.html'), 'utf8');
  assert.ok(s.includes("gp += btn('⏹ Terminar la carrera ahora (con el orden de este momento)', 'crAct', d('x', 'stop'), '');"));
  assert.ok(s.includes("if (x === 'stop' && !window.confirm("));
});
