// Las 500 Millas (antes «Grand Prix»; Cote, 27 dic: «Ya, las 500 millas… lo que juega la gente se llama la trivia de las
// 500 millas») en vivo con la trivia en el celular del público (Cote por Duet, llamada de voz, 27 dic): «Aprobado.» (la
// trivia de /gpt); «démosle 10 segundos a las preguntas, 20 segundos de juego… Así es hay más tiempo» (10 s para responder
// y una pregunta cada 30 s; antes 6 y 25, y antes 4 y 15); el conejo de su equipo arriba, a la izquierda del puesto («Un monito mirando a
// la izquierda… al lado donde dice primero… con su auto»); el «tururín» de cada pregunta («Cada vez que hay una pregunta
// tiene que sonar un tururín… como una marca característica de pregunta de trivia»), en el celular y en el tablero («No, eso
// tiene que sonar en el tablero.» «Para que suene por los parlantes.»; en los celulares: «También suene.»); y /gpp con la
// trivia («Actualizar pagina de prueba»). Las tres (vivo, /gpp y /gpt) con las mismas 45 preguntas (gpt/trivia.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { startServer } = require('../helpers');
const { PREGUNTAS } = require('../../gpt/trivia.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// La práctica de 1 minuto con los tiempos de verdad (10 s para responder, una pregunta cada 30 s); las personas virtuales no
// responden
const ENV = { CARRERA_MODO: 'gp', CARRERA_COUNT_MS: '150', CARRERA_PRACT_MS: '60000', GPT_SIM_TRIVIA: '0' };
const hastaLaPractica = async (srv) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) ps.push(await srv.join(sid, n, 'PRUEBA'));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  const get = () => srv.admin.get('/api/carrera/host');
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, topeSeg: 120 } });
  await host('inscribir', { on: true }); for (const p of ps.slice(0, 5)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse }).catch(() => st);
  await host('open'); st = await host('practica', { forzar: 1 });
  const pil = st.horses.map((h) => h.token);
  return { sid, host, get, pub: ps.filter((p) => !pil.includes(p.token)) };
};
const sale = async (get, prevN) => {
  let st = await get();
  for (let i = 0; i < 300 && !(st.gp && st.gp.des && st.gp.des.n > prevN); i++) { await wait(50); st = await get(); }
  return st;
};

test('en vivo: 10 s para responder, una pregunta cada 15 s y el resultado recién al terminar los 10 s', async () => {
  const srv = await startServer({ env: ENV });
  try {
    const { sid, get, pub } = await hastaLaPractica(srv);
    let st = await sale(get, 0); const d = st.gp.des;
    assert.equal(st.cfg.gpDesSeg, 15, 'el panel parte con una pregunta cada 15 s (Cote, 27 dic en la noche)'); assert.equal(st.gp.int, 15);
    assert.equal(d.tipo, 'trivia'); assert.equal(d.nombre, 'La trivia de las 500 Millas');
    assert.equal(d.dur, 10000, '10 segundos para responder'); assert.equal(d.cierre, d.at + 10000 + 1000, 'la respuesta se espera 1 s más (lo que tarda en llegar)');
    assert.equal(d.alts.length, 4); assert.equal(d.ok, undefined, 'la correcta no va a las pantallas');
    const q = PREGUNTAS.find((x) => x.p === d.q); assert.ok(q, 'una de las 45 preguntas de gpt/trivia.js');
    assert.deepEqual([...d.alts].sort(), [q.ok, ...q.malas].sort());
    const ok = d.alts.indexOf(q.ok); const [a, b] = pub;
    // antes de que parta: no se acepta
    if (Date.now() < d.at - 300) assert.equal((await srv.ok('POST', '/api/carrera/des', { sid, token: a.token, n: d.n, alt: ok })).motivo, 'antes');
    while (Date.now() < d.at + 200) await wait(50);
    // a tiempo, pero antes del fin de los 10 s: solo «recibida», sin el resultado ni la correcta (fiesta, 26 dic)
    const ra = await srv.ok('POST', '/api/carrera/des', { sid, token: a.token, n: d.n, alt: ok });
    const rb = await srv.ok('POST', '/api/carrera/des', { sid, token: b.token, n: d.n, alt: (ok + 1) % 4 });
    for (const r of [ra, rb]) { assert.equal(r.ok, true); assert.equal(r.pts, undefined, 'sin resultado antes de tiempo'); assert.equal(r.bien, undefined, 'sin la correcta antes de tiempo'); assert.equal(r.espera, d.at + 10000, 'vuelve a preguntar al terminar los 6 s'); }
    // (consejo, 27 dic) el estado del celular tampoco lo adelanta: me.des solo dice que respondió, sin su puntaje
    for (const p of [a, b]) { const x = await srv.ok('GET', `/api/carrera?token=${p.token}`); assert.deepEqual(x.me.des, { n: d.n }, 'me.des sin pts antes de los 10 s'); assert.equal(x.gp.des.ok, undefined); assert.equal(x.gp.desR, null); }
    const otra = await srv.ok('POST', '/api/carrera/des', { sid, token: a.token, n: d.n, alt: ok });
    assert.equal(otra.ya, 1); assert.equal(otra.pts, undefined, 'el reintento tampoco adelanta el resultado');
    st = await get(); assert.equal(JSON.stringify(st.gp.des).includes('"ok"'), false, 'tampoco el panel la ve');
    assert.equal(st.gp.desR, null, 'ni el resultado del equipo antes de tiempo');
    while (Date.now() < d.at + 10000 + 60) await wait(50);
    const fa = await srv.ok('POST', '/api/carrera/des', { sid, token: a.token, n: d.n, alt: ok });
    const fb = await srv.ok('POST', '/api/carrera/des', { sid, token: b.token, n: d.n, alt: ok });
    assert.equal(fa.pts, 100); assert.equal(fa.bien, ok, 'al terminar los 10 s: el resultado y la correcta');
    assert.equal(fb.pts, 0, 'la incorrecta: 0 (vale la primera respuesta)'); assert.equal(fb.bien, ok);
    const meA = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me; if (meA.des) assert.deepEqual(meA.des, { n: d.n, pts: 100 }, 'al terminar los 10 s, me.des con su puntaje');
    // la siguiente: 15 s después de esta
    st = await sale(get, d.n);
    assert.equal(st.gp.des.at - d.at, 15000, 'una pregunta cada 15 s');
    assert.equal(st.gp.des.dur, 10000);
    const me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me; assert.equal(me.pts, 0, 'la práctica no da puntos');
    assert.equal(st.gp.bat[ra.h], 33, 'pero la correcta carga la batería del equipo');
  } finally { await srv.stop(); }
});

for (const [v0, cfg0] of [[30, { gpDesSeg: 30, modo: 'gp', cfgV: 30 }], [25, { gpDesSeg: 25, modo: 'gp', cfgV: 27 }]]) test(`la configuración guardada de antes (una pregunta cada ${v0} s) pasa a 15; si después el panel elige otro valor, queda`, async () => {
  const srv = await startServer({ env: ENV, data: { projects: {}, sessions: {}, carrera: { cfg: cfg0 } } });
  try {
    await srv.openRoom({ theme: 'kennedy', count: 5 });
    let st = await srv.admin.get('/api/carrera/host'); assert.equal(st.cfg.gpDesSeg, 15);
    st = await srv.admin.post('/api/carrera/host', { action: 'cfg', cfg: { gpDesSeg: 20 } }); assert.equal(st.cfg.gpDesSeg, 20, 'el panel lo puede cambiar');
    st = await srv.admin.post('/api/carrera/host', { action: 'new' }); assert.equal(st.cfg.gpDesSeg, 20, 'y queda al empezar otro juego');
  } finally { await srv.stop(); }
});

test('en vivo, /gpp y /gpt: la misma trivia (10 s, cada 15 s, las 45 preguntas, el conejo y el tururín)', () => {
  const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
  assert.equal(PREGUNTAS.length, 45, 'las 45 preguntas');
  // el servidor de cada una
  for (const [f, env, req] of [['carrera.js', 'CARRERA_TRIVIA_MS', './gpt/trivia.js'], ['gpp/carrera.js', 'GPT_TRIVIA_MS', '../gpt/trivia.js'], ['gpt/carrera.js', 'GPT_TRIVIA_MS', './trivia.js']]) {
    const c = lee(f);
    assert.ok(c.includes(`const TRIV_MS = Number(process.env.${env}) || 10000;`), `${f}: 10 s`);
    assert.ok(c.includes(`require('${req}')`), `${f}: las preguntas de gpt/trivia.js`);
    assert.match(c, /gpDesSeg: 15,/, `${f}: cada 15 s`); assert.ok(c.includes('const meta = V * L;') && !c.includes('const ult = (V - 1) * L;'), `${f}: también en la última vuelta`); assert.ok(c.includes("nombre: 'La trivia de las 500 Millas'"), `${f}: el nombre de la trivia`);
    assert.match(c, /const tipo = 'trivia'; const dur = TRIV_MS;/, `${f}: siempre la trivia`);
    assert.match(c, /const gan = p > 0 && kindOf\(run\) !== 'prac' \? GP_DES_PTS \* d\.vale : 0;/, `${f}: la práctica sin puntos`);
    assert.match(c, /return res\.json\(yaSe \? \{ ok: true, pts: p, h, bien: d\.ok \} : \{ ok: true, h, espera: d\.at \+ d\.dur \}\);/, `${f}: sin resultado antes de tiempo`);
  }
  assert.equal(lee('gpp/carrera.js').split('\n').slice(1).join('\n').replace("require('../gpt/trivia.js')", "require('./trivia.js')"), lee('gpt/carrera.js').split('\n').slice(1).join('\n'), '/gpp y /gpt: el mismo motor');
  // el celular: el mismo archivo en las tres, cargado en cada página
  assert.equal(sha('public/gptsim/gp-trivia.js'), sha('public/gp-trivia.js')); assert.equal(sha('public/gppsim/gp-trivia.js'), sha('public/gp-trivia.js'));
  assert.match(lee('public/index.html'), /<script src="gp-trivia\.js"><\/script>\n {2}<script src="gp-publico\.js"><\/script>\n {2}<script src="carrera-ui\.js"><\/script>/);
  assert.doesNotMatch(lee('public/index.html'), /gp-desafios\.js/);
  assert.match(lee('gp-prueba-publico.js'), /<script src="gppsim\/gp-trivia\.js"><\/script>/); assert.doesNotMatch(lee('gp-prueba-publico.js'), /gp-desafios\.js/);
  assert.match(lee('gp-trivia.js'), /<script src="gptsim\/gp-trivia\.js"><\/script>/);
  for (const f of ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js']) {
    const ui = lee(f);
    assert.ok(ui.includes("const GP_CONEJO = { '#e5413a': 'rojo', '#3fb8ea': 'celeste', '#2fb35a': 'verde', '#f2c12e': 'amarillo', '#9b5de5': 'morado' };"), `${f}: el conejo de cada color`);
    assert.ok(ui.includes('${gpConejo(cheer.color)}<b data-gpdpos></b>'), `${f}: el conejo a la izquierda del puesto`);
    assert.match(ui, /if \(t < 1500\) window\.GPTururin\.play\(\);/, `${f}: el tururín en el tablero`);
    assert.ok(ui.includes('if (d && now < d.at + d.dur + 500 && !(r && now - r.at < 6000 && now < d.at))'), `${f}: la franja muestra el resultado antes de anunciar la siguiente`);
    assert.ok(ui.includes("const turMudo = new URLSearchParams(location.search).has('mudo') || innerHeight > innerWidth;") && ui.includes('if (turMudo || !d ||'), `${f}: el tururín no suena con ?mudo=1 ni con el tablero de pie (como el resto del sonido)`);
    assert.ok(ui.includes("['gpDesSeg', 'Las 500 Millas: segundos entre una pregunta de la trivia de las 500 Millas y la siguiente (10 a 30; 10 para responder y 5 de juego = 15)'],"));
    assert.ok(ui.includes("const nm = () => (lastModo === 'gp' ? 'Las 500 Millas' : 'El Gran Premio');"), `${f}: el juego se llama Las 500 Millas`);
  }
  assert.equal(lee('public/gppsim/carrera-ui.js').split('\n').slice(1).join('\n'), lee('public/gptsim/carrera-ui.js').split('\n').slice(1).join('\n'), '/gpp y /gpt: el mismo celular');
  for (const f of ['public/gp-vivo.css', 'public/gppsim/gp-vivo.css', 'public/gptsim/gp-vivo.css']) assert.match(lee(f), /\.gpd-top \.gpd-conejo \{ margin-left: auto; height: 44px;/, `${f}: el conejo`);
});

test('las páginas: el vivo carga la trivia; /gpp y /gpt, su copia (no la del vivo); /gps sigue con sus desafíos', async () => {
  const srv = await startServer({ env: { CARRERA_MODO: 'gp' } });
  try {
    const pag = async (u) => String((await srv.call('GET', u)).body);
    const vivo = await pag('/'); assert.match(vivo, /<script src="gp-trivia\.js"><\/script>/); assert.doesNotMatch(vivo, /gp-desafios\.js/);
    for (const [u, tag] of [['/gpp', 'gppsim'], ['/gpt', 'gptsim']]) {
      const h = await pag(u); assert.match(h, new RegExp(`<script src="${tag}/gp-trivia\\.js"></script>`)); assert.doesNotMatch(h, /<script src="gp-trivia\.js">/, `${u}: sin la del vivo`); assert.doesNotMatch(h, /gp-desafios\.js/);
    }
    const gps = await pag('/gps'); assert.match(gps, /<script src="gpsim\/gp-desafios\.js"><\/script>/, '/gps no cambia'); assert.doesNotMatch(gps, /gp-trivia\.js/);
  } finally { await srv.stop(); }
});

test('los conejos: las 5 imágenes de Cote, livianas (60 KB o menos, unos 160 px de ancho)', () => {
  for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) {
    const b = fs.readFileSync(path.join(ROOT, `public/img/conejos/conejo-${c}.png`));
    assert.equal(b.toString('latin1', 1, 4), 'PNG', `${c}: png`);
    assert.ok(b.length <= 60 * 1024, `${c}: ${b.length} bytes`);
    const w = b.readUInt32BE(16); assert.ok(w >= 140 && w <= 180, `${c}: ${w} px de ancho`);
  }
});

test('el tururín: WebAudio generado aquí (sin archivos de audio), unos 0,6 s, 4 notas que suben; si no puede sonar, no falla', () => {
  const src = lee('public/gp-trivia.js');
  assert.doesNotMatch(src, /\.(mp3|wav|ogg|m4a)\b/, 'sin archivos de audio');
  // se carga en una página falsa sin AudioContext (como un navegador sin sonido): no falla y play() devuelve false
  const docEv = {}; const win = {};
  new Function('window', 'document', 'navigator', 'requestAnimationFrame', 'Image', src)(win, { addEventListener: (k, f) => { docEv[k] = f; }, removeEventListener() {} }, {}, () => 0, function Img() {});
  assert.ok(win.GPTururin && win.GPDes, 'carga sin AudioContext'); assert.equal(win.GPTururin.play(), false, 'sin sonido: no pasa nada');
  const N = win.GPTururin.NOTAS; assert.equal(N.length, 4); for (let i = 1; i < N.length; i++) assert.ok(N[i] > N[i - 1], 'las notas suben');
  assert.ok(win.GPTururin.DUR >= 0.5 && win.GPTururin.DUR <= 0.7, 'unos 0,6 s');
  for (const k of ['pointerdown', 'touchend', 'click']) assert.equal(typeof docEv[k], 'function', `el audio se desbloquea con el primer toque (${k})`);
  // con un AudioContext de prueba: agenda las 4 notas y las suelta
  const osc = []; let estado = 'suspended';
  function AC() { this.currentTime = 0; this.destination = {}; Object.defineProperty(this, 'state', { get: () => estado }); }
  AC.prototype.resume = function () { estado = 'running'; return Promise.resolve(); };
  AC.prototype.createGain = function () { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; };
  AC.prototype.createOscillator = function () { const o = { frequency: { setValueAtTime(f) { o.f = f; } }, connect() {}, start(t) { o.t = t; }, stop(t) { o.fin = t; } }; osc.push(o); return o; };
  AC.prototype.createBuffer = function () { return {}; }; AC.prototype.createBufferSource = function () { return { connect() {}, start() {} }; };
  const w2 = { AudioContext: AC }; const ev2 = {};
  new Function('window', 'document', 'navigator', 'requestAnimationFrame', 'Image', src)(w2, { addEventListener: (k, f) => { ev2[k] = f; }, removeEventListener() {} }, {}, () => 0, function Img() {});
  ev2.pointerdown(); // el primer toque
  assert.equal(w2.GPTururin.play(), true);
  assert.deepEqual(osc.map((o) => o.f), N, 'las 4 notas, en orden');
  const fin = Math.max(...osc.map((o) => o.fin)) - Math.min(...osc.map((o) => o.t)); assert.ok(fin > 0.5 && fin < 0.7, `dura unos 0,6 s (${fin.toFixed(2)})`);
  // en el celular suena cuando sale la pregunta (una vez por pregunta)
  assert.match(src, /if \(!cur\.tururin && t >= 0\) \{ cur\.tururin = true; if \(t < 1500\) tururin\.play\(\); \}/);
});

test('el celular: «Tienes 10 segundos», la cuenta antes de la pregunta solo sus últimos 10 s y alternativas de 44 px o más', () => {
  const src = lee('public/gp-trivia.js'); const css = lee('public/gp-vivo.css');
  assert.ok(src.includes("sub = 'Tienes ' + Math.round((cur.d.dur || 10000) / 1000) + ' segundos para responder';"));
  assert.ok(src.includes("var tit = '🏁 La trivia de las 500 Millas';") && src.includes('if (tw > W * 0.92)'), 'el nombre de la trivia, entero (si no cabe, la letra más chica)');
  assert.match(src, /now >= cur\.d\.at - 10000 && now < cur\.d\.at \+ cur\.d\.dur \+ 2500/);
  // el lienzo mide 316 px o más de alto: con el plano de gp-trivia.js, cada alternativa queda de 44 px o más
  const pl = src.slice(src.indexOf('  var plano = function (W, H) {'), src.indexOf('  // ---------- La trivia: la pregunta'));
  const plano = new Function(`${pl}; return plano;`)();
  for (const [w, h] of [[300, 316], [340, 380], [304, 318], [344, 390]]) for (const b of plano(w, h).bs) assert.ok(b.h >= 44, `${w}x${h}: alternativa de ${b.h} px`);
  assert.match(css, /html\.gp-triv-on \.gpd-cv \{ min-height: 316px; height: calc\(100vh - 250px\); flex: none; \}/);
  // la práctica no da puntos: el celular no dice «+50 puntos» en la práctica
  assert.ok(src.includes("if (gp.fase === 'practica') { msg = '¡Correcta!'; sub = 'La práctica no da puntos: tu equipo carga batería'; }"));
});

// Cote, 27 dic: «La pregunta de la trivia en el panel del animador»: la pregunta y sus 4 alternativas, grande, en el panel de la
// plataforma (práctica y carrera) y en /cc. Probado además con capturas (Playwright) con una pregunta real.
test('la pregunta de la trivia y sus alternativas salen en el panel del animador y en /cc', () => {
  const ui = lee('public/carrera-ui.js');
  assert.ok(ui.includes('<div class="cr-trivq"><small>📢 Pregunta de la trivia</small><b>${esc(G.des.q)}</b>'));
  assert.ok(ui.includes('<div class="cr-trivq"><small>📢 Pregunta de la trivia</small><b>${esc(st.gp.des.q)}</b>'));
  assert.ok(!ui.includes('esc(gpTabCell(')); // el reloj de la vuelta ya no se ve como código
  assert.ok(lee('public/cc.html').includes("gp += '<div class=\"cr-trivq\"><small>📢 Pregunta de la trivia</small><b>' + h(st.gp.des.q)"));
});

// Consejo, 27 dic en la noche: ahora hay preguntas en la última vuelta; ninguna pantalla dice «sin preguntas»
test('la última vuelta ya no dice «sin preguntas» (tablero, GC y celular) y el celular muestra antes el resultado', () => {
  for (const f of ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js']) {
    const ui = lee(f);
    assert.doesNotMatch(ui, /[Ss]in preguntas/, f);
    assert.ok(ui.indexOf("const r = g.desR; if (r && cheer && now - r.at < 6000 && r.val)") < ui.indexOf("sub: 'Última vuelta' }"), `${f}: el resultado antes que «Última vuelta»`);
  }
});
