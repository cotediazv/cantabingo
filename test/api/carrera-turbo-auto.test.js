// Grand Prix en vivo, turbo automático y puntaje del público (Cote, 26 dic):
// «El turbo no se puede apretar en un botón porque el piloto no tiene cómo apretar la pantalla. Por ende, cada vez que alguien
// consigue enviar turbo, se le aplica inmediatamente al piloto»; «una especie de batería que tienen que ir llenando, que a lo
// mejor con 3 desafíos completados se completa una batería y se le envía el turbo»; «cada desafío vale 50 puntos» y «se tiene
// que sumar a los puntos que le da su escudería, su equipo».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { PREGUNTAS } = require('../../gpt/trivia.js');

// Desde el 27 dic los desafíos del público son la trivia de carreras (Cote por Duet: «Aprobado»): cada pregunta dura 300 ms
// aquí (6 s en el sitio) y las personas virtuales no responden
const ENV = { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '400', CARRERA_CLAS_MAX_MS: '600', CARRERA_CLAS_TOPE_MS: '400',
  CARRERA_TRIVIA_MS: '300', GPT_SIM_TRIVIA: '0', CARRERA_DES_CICLO_MS: '700', CARRERA_DES_ANTES_MS: '100' };

// Hasta la carrera: 5 pilotos inscritos, práctica, clasificación y largada (sin que nadie juegue los desafíos de la práctica)
const hastaLaCarrera = async (srv) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IRMA', 'JUAN']) ps.push(await srv.join(sid, n, 'PRUEBA'));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  const get = () => srv.admin.get('/api/carrera/host');
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, topeSeg: 120 } });
  await host('inscribir', { on: true }); for (const p of ps.slice(0, 5)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  await host('open'); st = await host('practica', { forzar: 1 });
  for (let i = 0; i < 40 && st.phase !== 'bets'; i++) { await wait(100); st = await get(); }
  await host('clasif', { forzar: 1 }); st = await host('clasifstop');
  for (let i = 0; i < 40 && !(st.phase === 'bets' && st.gp.next === 'carrera'); i++) { await wait(100); st = await get(); }
  st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50);
  const pil = st.horses.map((h) => h.token); const pub = ps.filter((p) => !pil.includes(p.token));
  return { sid, host, get, pub, pil };
};
// Los pilotos aceleran (el turbo sale solo con el auto andando; detenido se guarda: Cote, 26 dic)
const maneja = (srv, sid, pil) => { const iv = setInterval(() => { for (const t of pil) srv.ok('POST', '/api/carrera/drive', { sid, token: t, th: 1, br: 0, hit: 0 }).catch(() => null); }, 150); return () => clearInterval(iv); };
// Espera la próxima pregunta de la carrera y, si `envios` trae algo ([persona, 'bien' | 'mal']), la responde desde esos
// celulares (la correcta se busca en gpt/trivia.js: el servidor no la manda a las pantallas)
const juega = async (srv, sid, get, prevN, envios) => {
  let st = await get();
  for (let i = 0; i < 60 && !(st.gp.des && st.gp.des.n > prevN && st.now >= st.gp.des.at); i++) { await wait(50); st = await get(); }
  const d = st.gp.des; assert.ok(d && d.n > prevN, 'sale una pregunta nueva'); assert.equal(d.tipo, 'trivia');
  const ok = d.alts.indexOf(PREGUNTAS.find((q) => q.p === d.q).ok);
  const out = []; for (const [p, como] of envios) out.push(await srv.ok('POST', '/api/carrera/des', { sid, token: p.token, n: d.n, alt: como === 'bien' ? ok : (ok + 1) % 4 }));
  for (let i = 0; i < 40; i++) { await wait(50); st = await get(); if (!st.gp.des || st.gp.des.n !== d.n || (st.gp.desR && st.gp.desR.n === d.n)) break; }
  await wait(400); // el cierre y el tick del turbo (cada 250 ms)
  return { n: d.n, out, st: await get() };
};

test('turbo automático: 3 respuestas correctas llenan la batería, el turbo sale solo y la batería vuelve a 0; 2 no', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const { sid, get, pub, pil } = await hastaLaCarrera(srv); const para = maneja(srv, sid, pil);
    const p = pub[0];
    let r = await juega(srv, sid, get, 0, [[p, 'bien']]); const h = r.out[0].h; assert.ok(h != null, 'la persona tiene equipo');
    const nm = r.st.horses.find((x) => x.horse === h).hname.replace(/^Equipo /, '');
    assert.equal(r.st.gp.bat[h], 33, '1 correcta: un tercio de la batería');
    assert.equal(r.st.gp.desR.car[h], 33);
    r = await juega(srv, sid, get, r.n, [[p, 'bien']]);
    assert.equal(r.st.gp.bat[h], 67, '2 correctas: dos tercios');
    assert.ok(!(r.st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'con 2 no hay turbo');
    r = await juega(srv, sid, get, r.n, [[p, 'mal']]); // nadie de su equipo acierta: no carga
    assert.equal(r.st.gp.bat[h], 67, 'una pregunta que su público no acertó no carga');
    r = await juega(srv, sid, get, r.n, [[p, 'bien']]);
    assert.ok((r.st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'con la 3.ª correcta, el turbo sale solo');
    assert.equal(r.st.gp.bat[h], 0, 'y la batería vuelve a 0');
    assert.equal(r.st.run.say.text, `Batería llena: ¡turbo para ${nm}!`, 'el aviso de la tele y el GC');
    // el turbo de cada auto se ve en la tabla del Grand Prix (encendido)
    const row = r.st.gp.tab.find((x) => x.h === h); assert.ok(row && row.tur && row.tur.on, 'el auto va con turbo');
    // el piloto ya no lo pide: no hay gesto ni botón
    assert.equal((await srv.admin.call("POST", "/api/carrera/turbo", { sid, token: p.token, dt: 50, hold: 200 })).status, 404, 'sin la ruta del turbo a pedido');
    para();
  } finally { await srv.stop(); }
});

test('puntaje del público: 50 por respuesta correcta (la incorrecta no cuenta) más los puntos de su equipo en cada carrera', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const { sid, host, get, pub } = await hastaLaCarrera(srv);
    const [a, b] = pub;
    let r = await juega(srv, sid, get, 0, [[a, 'bien'], [b, 'mal']]); // b se equivocó: 0 y no cuenta
    let me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
    assert.equal(me.pts, 50, 'una correcta: 50 puntos'); assert.equal(me.desN, 1);
    const mb = (await srv.ok('GET', `/api/carrera?token=${b.token}`)).me; assert.equal(mb.pts, 0, 'la incorrecta vale 0 y no cuenta');
    r = await juega(srv, sid, get, r.n, [[a, 'bien']]);
    me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
    assert.equal(me.pts, 100, 'cada correcta vale 50 (ya no los 8 mejores)');
    // los puntos del equipo al terminar la carrera (1.º 400, 2.º 250, 3.º 100), sumados
    await host('stop').catch(() => null); let st = await get();
    for (let i = 0; i < 40 && st.phase === 'race'; i++) { await wait(100); st = await get(); }
    if (st.last) {
      const pl = st.last.order.findIndex((o) => o.horse === me.team); const eq = [400, 250, 100][pl] || 0;
      me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
      assert.equal(me.pts, 100 + eq, `50 × 2 correctas + ${eq} de su equipo (llegó ${pl + 1}.º)`);
    }
  } finally { await srv.stop(); }
});

test('en vivo, sin gesto de los dos pulgares, sin turbo de prueba ni «perdido»/«perfecto»; /gps no cambia', () => {
  const cj = lee('carrera.js'); const ui = lee('public/carrera-ui.js');
  assert.doesNotMatch(cj, /app\.post\('\/api\/carrera\/turbo'/); assert.doesNotMatch(cj, /turboPide/); assert.doesNotMatch(cj, /PRUEBA_MS/);
  assert.match(cj, /const GP_DES_LLENA = 3;/); assert.match(cj, /const GP_DES_PTS = 50;/);
  assert.doesNotMatch(ui, /carrera\/turbo/); assert.doesNotMatch(ui, /los dos pulgares'/); assert.doesNotMatch(ui, /TURBO LISTO/);
  assert.doesNotMatch(ui, /puede usar el (<b>)?turbo/i); assert.doesNotMatch(ui, /8 mejores desafíos<\/small>/);
  // /gps sigue con lo suyo
  assert.match(lee('gps/gp-sintap.js'), /const DES_PCT = 25;/); assert.match(lee('public/gpsim/carrera-ui.js'), /carrera\/turbo/);
});

// El pedal en vivo (Cote, 26 dic: «90 freno al 100 / 67,5 neutro / 45 acelerador al 100»; «justo en 67,5»): en la escala de
// GP_PEDAL (0 = parado) es 0° freno al 100 %, 22,5° neutro y 45° acelerador al 100 %, lineal entre medio; /gps no cambia
test('pedal en vivo: a 90° (parado) freno al 100 %, a 67,5° neutro, a 45° acelerador al 100 %; lineal y sin margen de neutro', () => {
  const ui = lee('public/carrera-ui.js');
  const src = ui.slice(ui.indexOf('// VOLANTE GP'), ui.indexOf('// FIN VOLANTE GP'));
  const { gpPedalDe } = new Function(`${src}; return { gpPedalDe };`)();
  const en = (desdeParado) => gpPedalDe((desdeParado * Math.PI) / 180);
  assert.deepEqual(en(0), { th: 0, br: 1 }, '90° (vertical): freno al 100 %');
  assert.deepEqual(en(22.5), { th: 0, br: 0 }, '67,5°: neutro');
  assert.deepEqual(en(45), { th: 1, br: 0 }, '45°: acelerador al 100 %');
  assert.ok(Math.abs(en(11.25).br - 0.5) < 0.01 && en(11.25).th === 0, 'lineal: a medio camino, freno al 50 %');
  assert.ok(Math.abs(en(33.75).th - 0.5) < 0.01 && en(33.75).br === 0, 'lineal: a medio camino, acelerador al 50 %');
  assert.ok(en(22.6).th > 0 && en(22.4).br > 0, 'sin margen: pasa por 0 justo en 22,5°');
  assert.deepEqual(en(-20), { th: 0, br: 1 }, 'pasado la vertical sigue el freno al 100 %');
  assert.deepEqual(en(70), { th: 1, br: 0 }, 'más allá de 45° sigue el acelerador al 100 %');
  assert.match(lee('public/gpsim/carrera-ui.js'), /const GP_PEDAL = \{ frenoFondo: -15, neutroDesde: 10, neutroHasta: 20, aFondo: 45 \};/, '/gps no cambia');
});

test('la lámina «Así se juega» del Grand Prix en vivo: el texto de Cote (26 dic) y el logo abajo a la izquierda', () => {
  const ui = lee('public/carrera-ui.js'); const css = lee('public/gp-vivo.css');
  for (const t of ['Suben <b>5 voluntarios del público</b> al escenario. Cada uno representa <b>un color de equipo</b>.',
    'Cada piloto maneja con su celular <b>como volante</b>, a pantalla completa. A 90 grados: <b>freno al 100\u00a0%</b>. A 67,5: <b>neutro</b>. A 45: <b>acelerador al 100\u00a0%</b>.', // «100 %» con espacio duro: no se parte (Code 2, 28 dic)
    'Son <b>tres carreras</b>. En las dos primeras <b>se elimina el último</b>. La final la corren <b>tres pilotos</b>.',
    'Habrá <b>sesión de práctica</b> para aclimatarse, y una <b>clasificación</b> para determinar en qué posiciones van a largar.',
    // (Cote, 27 dic: «El mismo») las dos frases de los desafíos pasan a ser la de la trivia
    'En tu celular salen <b>preguntas de carreras</b> (10 segundos para responder). Cada respuesta correcta vale <b>50 puntos</b> y carga la batería de tu equipo.']) assert.ok(ui.includes(t), t);
  assert.ok(!ui.includes('desafíos cortos</b> (4 segundos)') && !ui.includes('Cada desafío vale <b>50 puntos</b>'), 'sin las frases de los desafíos');
  assert.ok(ui.includes('const publico = () => (lastModo === \'gp\' ? [PUBLICO[0], GP_PUB[0]] : PUBLICO);'));
  assert.match(css, /body\.cr-lobby-on\.cr-on \.venue-mark\.vm-full \{ left: 1\.5vw; right: auto;/);
});

test('el podio final del tablero: solo los escalones, sin la lista que repetía a los tres ni el segundo «Podio»', () => {
  const ui = lee('public/carrera-ui.js');
  // (27 dic: los escalones son ahora el podio de carrera, gpPodioHTML; sigue sin la lista ni el segundo «Podio»)
  assert.match(ui, /if \(l\.final\) return `<div class="gpr fin">\$\{gpPodioHTML\(l\.order\.slice\(0, 3\), 'tab'\)\}<\/div>`;/);
});

// Consejo, 26 dic (y fiesta, en /gpt): la respuesta se reintenta hasta que el servidor la recibe; un reintento no se cuenta
// dos veces; el resultado y la correcta llegan recién al terminar el tiempo (también después del cierre, por mala señal)
test('trivia del público: el reintento de la misma respuesta se cuenta una sola vez (batería y puntos)', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const { sid, get, pub } = await hastaLaCarrera(srv);
    const p = pub[0];
    const r = await juega(srv, sid, get, 0, [[p, 'bien'], [p, 'mal'], [p, 'bien']]);
    assert.ok(r.out[0].ok && !r.out[0].ya && r.out[0].espera, 'la primera se recibe («recibida»: el resultado, al terminar el tiempo)');
    assert.ok(r.out[1].ok && r.out[1].ya === 1, 'el reintento: ya estaba (no cambia la respuesta)');
    assert.ok(r.out[2].ok && r.out[2].ya === 1);
    const tarde = await srv.ok('POST', '/api/carrera/des', { sid, token: p.token, n: r.n, alt: 0 });
    assert.equal(tarde.ya, 1); assert.equal(tarde.pts, 100, 'después del cierre igual recibe su resultado (la primera respuesta)'); assert.ok(tarde.bien >= 0 && tarde.bien <= 3, 'y cuál era la correcta');
    assert.equal(r.st.gp.bat[r.out[0].h], 33, 'carga un tercio, no tres');
    const me = (await srv.ok('GET', `/api/carrera?token=${p.token}`)).me;
    assert.equal(me.pts, 50, '50 puntos por una correcta, una sola vez'); assert.equal(me.desN, 1);
  } finally { await srv.stop(); }
});

test('trivia del público en el celular: reintento hasta la confirmación y el resultado solo con lo que confirmó el servidor', () => {
  const ui = lee('public/carrera-ui.js'); const css = lee('public/gp-vivo.css'); const c = lee('carrera.js'); const tv = lee('public/gp-trivia.js');
  const post = ui.slice(ui.indexOf('post: (n, alt) => {'), ui.indexOf('text: (msg, sub) => {'));
  assert.match(post, /d0\.cierre \? d0\.cierre : snow\(\) \+ 5000/, 'reintenta hasta el cierre de la pregunta (o 5 s)');
  assert.match(post, /if \(r && r\.ok && r\.bien != null\) \{ desOk\[n\] = \{ pts: r\.pts, bien: r\.bien \}; return; \}/, 'se queda con lo que confirmó el servidor');
  assert.match(post, /\.catch\(\(\) => \(recibida\(\) \? insiste\(\) : otra\(\)\)\)/, 'si falla la red, reintenta');
  assert.match(post, /r\.motivo === 'antes'\) otra\(\)/);
  assert.ok(tv.includes("msg = 'Enviando tu respuesta…'"), 'sin confirmación todavía no dice el resultado');
  assert.ok(tv.includes("'Tu respuesta no alcanzó a llegar'"));
  assert.match(c, /const tick = \(s\) => \{ if \(s\.insc && s\.insc\.open && Date\.now\(\) >= s\.insc\.until\) \{ inscCierra\(s, Date\.now\(\)\); s\.rev = \(s\.rev \|\| 0\) \+ 1; save\(\); \}/, 'al cerrar la inscripción en una lectura queda guardado');
  assert.match(css, /\.gpd-bat i \{ background: linear-gradient\(90deg, #0a5a90, #0b6aa8\); \}/, 'la batería: celeste oscuro, el texto blanco se lee');
  assert.match(css, /\.pcr-starfx\.gp-turbo \{ justify-content: flex-start; padding: 14vh 16px 0;/, 'el aviso del turbo con margen y arriba');
  assert.match(css, /#crg \.cr-rc\.gp \.cr-barra \{ flex-wrap: wrap;/, 'GC: «⚡ 100 %» no se sale de la tarjeta');
});

// Cote, 26 dic: «si al auto le llega el turbo cuando está detenido… se guarda y se aplica cuando vuelve a andar»
test('turbo con el auto detenido: la batería llena se guarda y el turbo sale cuando vuelve a andar', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const { sid, get, pub, pil } = await hastaLaCarrera(srv);
    const p = pub[0]; let r = await juega(srv, sid, get, 0, [[p, 'bien']]); const h = r.out[0].h;
    r = await juega(srv, sid, get, r.n, [[p, 'bien']]); r = await juega(srv, sid, get, r.n, [[p, 'bien']]);
    assert.equal(r.st.gp.bat[h], 100, 'con 3 completados la batería está llena');
    assert.ok(!(r.st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'detenido (nadie acelera): el turbo no sale, no se pierde');
    const para = maneja(srv, sid, pil); let st = r.st;
    for (let i = 0; i < 60 && !(st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'); i++) { await wait(100); st = await get(); }
    para();
    assert.ok((st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'al andar, sale el turbo guardado');
    assert.equal(st.gp.bat[h], 0);
  } finally { await srv.stop(); }
});

test('los desafíos de la práctica no dan puntos (los 50 cuentan solo en las carreras); la batería sí carga', () => {
  const c = lee('carrera.js');
  assert.match(c, /const gan = p > 0 && kindOf\(run\) !== 'prac' \? GP_DES_PTS \* d\.vale : 0;/);
  assert.match(c, /if \(velOf\(s, r, now\) < GP_TURBO_VMIN\) continue;/);
});

test('trivia del público: arrastrar el dedo no mueve la página (touch-action y touchmove con passive: false)', () => {
  const ui = lee('public/carrera-ui.js'); const css = lee('public/gp-vivo.css');
  assert.match(ui, /cvb\.addEventListener\('touchmove', \(e\) => \{ if \(pst && pst\.gp && pst\.gp\.des && e\.cancelable\) e\.preventDefault\(\); \}, \{ passive: false \}\);/);
  assert.match(css, /\.gpd-cv, \.gpd-cv canvas \{ touch-action: none; \}/);
});
