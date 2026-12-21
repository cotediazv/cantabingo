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
    assert.ok(h.d > 5 && h.d < 7.5, `sin tocar, avanza unos 3 toques por segundo (${h.d})`);
    assert.ok(h.v >= 3, 'su velocidad incluye la base');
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

test('El Gran Premio: si vuelve con menos toques que lo que avanzó sin señal, anda más lento hasta pagar la deuda', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, st, d } = await start3(srv, { metaToques: 2000, baseToques: 0 });
    const tok = st.horses[0].token; const tap = (n) => srv.ok('POST', '/api/carrera/tap', { sid, token: tok, n });
    let n = 0; for (let i = 0; i < 10; i++) { n += 2; await tap(n); await wait(200); }
    const d0 = (await d(tok)).d;
    await wait(2500); // la inercia lo lleva unos 1,7 s a ~10 por segundo (~17)
    const g = (await d(tok)).d - d0;
    n += 4; await tap(n); // vuelve con solo 4 toques
    const d1 = (await d(tok)).d;
    assert.ok(Math.abs(d1 - d0 - g) < 2, `no retrocede: queda lo que avanzó (${d1 - d0} ~ ${g})`);
    n += 10; await tap(n); // mientras debe, cada toque vale un tercio (Cote: «Un tercio hasta pagar la deuda»)
    const d2 = (await d(tok)).d;
    assert.ok(d2 - d1 > 2.5 && d2 - d1 < 4.5, `anda más lento: 10 toques avanzan 3,3 (${d2 - d1})`);
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: 15 por segundo cuenta entero; 30 por segundo (un truco) corre a 23', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid, host, st, d } = await start3(srv, { metaToques: 2000, baseToques: 0 });
    const [a, b] = [st.horses[0].token, st.horses[1].token];
    const tap = (token, n) => srv.ok('POST', '/api/carrera/tap', { sid, token, n });
    let na = 0; let nb = 0; const t0 = Date.now();
    for (let i = 0; i < 20; i++) { na += 3; nb += 6; await tap(a, na); await tap(b, nb); await wait(t0 + (i + 1) * 200 - Date.now()); } // 4 s
    const ha = await d(a); const hb = await d(b);
    assert.ok(ha.d >= 58, `15 por segundo, todo cuenta (${ha.d} de ${na})`);
    assert.ok(hb.d >= 85 && hb.d <= 100, `30 por segundo corre a 23 (${hb.d} de ${nb})`);
    assert.ok(hb.tps <= 24, `la tarjeta tampoco muestra 30 (${hb.tps})`);
    await wait(2300);
    const tel = (await srv.ok('GET', '/api/carrera/telemetria')).rows;
    assert.ok(tel.length >= 30, `queda la telemetría (${tel.length})`);
    assert.ok(tel.some((x) => x.over > 0), 'con lo que no contó');
    assert.ok(!JSON.stringify(tel).includes('PRUEBA'), 'sin nombres');
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio: el celular del piloto avisa aunque no toque y la tarjeta muestra la vuelta de cada auto', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.ok(/sendTaps\(sid, token, !!rider/.test(src), 'aviso del piloto');
  assert.ok(src.includes('data-lapc'), 'la vuelta en la tarjeta');
  assert.ok(src.includes('L.nose != null'), '«¡Por una nariz!» lo dice el servidor');
  assert.ok(src.includes("other && tp1()"), 'sin tope propio, cuenta aunque haya otro dedo apoyado (las dos manos)');
});

test('El Gran Premio: en la sala simulada, la persona real que pide ser piloto sale antes que las virtuales; y el panel puede hacer piloto a una puntual', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'frida', count: 60 });
    await srv.admin.post('/api/sim/start', { sid, n: 20 });
    await wait(2500); // las virtuales entran y algunas piden ser piloto
    const cote = await srv.join(sid, 'JOSÉ MIGUEL', 'DIAZ');
    await srv.ok('POST', '/api/carrera/vol', { sid, token: cote.token, on: true });
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await wait(1500);
    await srv.ok('POST', '/api/carrera/vol', { sid, token: cote.token, on: true });
    let st = await host('riders');
    assert.ok(st.horses.some((h) => h.token === cote.token), 'la persona real que lo pidió es piloto');
    assert.ok(Array.isArray(st.volList), 'la lista para elegir a una persona puntual');
    const otra = await srv.join(sid, 'ANA', 'REAL'); // llega después del sorteo
    // el panel hace piloto a ANA (toma el lugar de un piloto virtual, no el de la persona real)
    st = await host('pick', { token: otra.token });
    assert.ok(st.horses.some((h) => h.token === otra.token), 'ANA es piloto');
    assert.ok(st.horses.some((h) => h.token === cote.token), 'sin sacar a la otra persona real');
    await srv.admin.post('/api/sim/stop').catch(() => {});
  } finally { await srv.stop(); }
});

test('El Gran Premio: lo guardado con 450 toques en 3 vueltas pasa a 750 (y queda en 3 vueltas, Cote por Duet, 19 dic)', async () => {
  const old = await startServer({ data: { projects: {}, sessions: {}, carrera: { tb3: true, r13: true, r13b: true, r13c: true, r13d: true, r13e: true, r13f: true, r19: true, rev: 1, gen: 1, phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, team: {}, results: [], cfg: { metaToques: 450, desempateToques: 450, vueltas: 3 } } } });
  try { const c = (await old.admin.get('/api/carrera/host')).cfg; assert.equal(c.metaToques, 750); assert.equal(c.desempateToques, 750); assert.equal(c.vueltas, 3); } finally { await old.stop(); }
});

test('El Gran Premio Final en el celular: toques por segundo (no «X de 750»), pista de pie con puntos y pantalla fija', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.ok(src.includes('data-tbtrack') && src.includes('paintTbTrack'), 'la pista alrededor del botón');
  assert.ok(!/data-mytb>\$\{nf\(me\.tb\.taps\)\}<\/b> de/.test(src), 'sin el conteo de toques');
  assert.ok(src.includes("classList.toggle('pcr-lock'"), 'pantalla fija');
});

test('El Gran Premio: la estrella del público (al llenar su batería, el auto de su equipo anda 20 % más rápido 2 s y sale su nombre)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_STAR_TAU: '300' } }); // la batería se carga en un instante
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 10 });
    for (const n of ['ANA', 'BETO', 'CATA']) await srv.join(sid, n, 'PRUEBA');
    const pub = []; for (const n of ['LUCÍA', 'MARTA', 'NICO', 'OLGA', 'PEDRO', 'ROSA']) pub.push(await srv.join(sid, n, 'PÚBLICO'));
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, metaToques: 2000, estrellaTps: 3 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    assert.equal(st.cfg.estrellaPct, 20); assert.equal(st.cfg.estrellaSeg, 2);
    const pil = st.horses.map((h) => h.token);
    const lu = pub.find((p) => !pil.includes(p.token)); assert.ok(lu, 'alguien del público');
    st = await host('open'); st = await host('go');
    await wait(Math.max(0, st.run.start - st.now) + 50);
    const r0 = await srv.ok('POST', '/api/carrera/tap', { sid, token: lu.token, n: 0 });
    const mine = r0.horse; assert.ok(mine != null, 'tiene equipo');
    await wait(1200);
    const r1 = await srv.ok('POST', '/api/carrera/tap', { sid, token: lu.token, n: 12 });
    assert.equal(r1.star, true, 'a buen ritmo se llena la batería y manda la estrella');
    assert.equal(r1.sp, 0, 'la batería vuelve a cero'); assert.equal(r1.stars, 1, 'cuántas lleva mandadas');
    const get = async () => (await srv.admin.get('/api/carrera/host')).horses;
    let hs = await get(); const a0 = hs.find((h) => h.horse === mine); const b0 = hs.find((h) => h.horse !== mine && !h.out);
    assert.equal(a0.stars, 1); assert.match(a0.starBy, / PÚBLICO$/, 'en pantalla: «Estrella por <su nombre>»');
    assert.ok(a0.turbo, 'sale el fuego');
    await wait(1000);
    const r2 = await srv.ok('POST', '/api/carrera/tap', { sid, token: lu.token, n: 24 }); // otra estrella mientras dura: la alarga
    assert.equal(r2.star, true);
    await wait(1600);
    hs = await get(); const a1 = hs.find((h) => h.horse === mine); const b1 = hs.find((h) => h.horse === b0.horse);
    assert.equal(a1.stars, 2); assert.ok(a1.starOn, 'la segunda estrella alargó la primera (2,6 s después sigue)');
    const gain = (a1.d - a0.d) - (b1.d - b0.d);
    assert.ok(gain > 0.8 && gain < 2.2, `anda un 20 % más rápido (${gain.toFixed(2)} toques de ventaja en 2,6 s a 3 por segundo)`);
    await wait(1300);
    hs = await get(); assert.ok(!hs.find((h) => h.horse === mine).starOn, 'a los 2 s de la última, se acaba');
    await host('stop');
  } finally { await srv.stop(); }
});

test('El Gran Premio en el celular del público: batería de la estrella a toda la pantalla, toques por segundo, pista de pie y pantalla fija', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(src, /id = 'pcr-bat'/); assert.ok(!/data-starbar/.test(src), 'sin la barrita'); assert.match(src, /data-crtrack/); assert.match(src, /\[data-tbtap\],\[data-cheer\],\[data-tap\]/); assert.match(src, /touchmove/); assert.match(src, /pcr-team/); assert.match(src, /crDown\(e\)/);
  assert.match(src, /Estrella por/); assert.match(src, /trin\(/);
});

// Cote por Duet, 19 dic: «Prefiero que sean tres vueltas»: lo guardado con 5 vueltas pasa a 3 (el largo de 750 no cambia)
test('El Gran Premio: lo guardado con 5 vueltas pasa a 3, con el mismo largo', async () => {
  const old = await startServer({ data: { projects: {}, sessions: {}, carrera: { tb3: true, r13: true, r13b: true, r13c: true, r13d: true, r13e: true, r13f: true, r19: true, r19b: true, rev: 1, gen: 1, phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, team: {}, results: [], cfg: { metaToques: 750, desempateToques: 750, vueltas: 5 } } } });
  try { const c = (await old.admin.get('/api/carrera/host')).cfg; assert.equal(c.vueltas, 3); assert.equal(c.metaToques, 750); } finally { await old.stop(); }
});
