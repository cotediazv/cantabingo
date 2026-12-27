// Grand Prix (Cote por Duet, 19 dic: «que pudieran manejar como que su teléfono fuera un volante»; «con la derecha acelera y
// con la izquierda frena… teléfono acostado»; «Ese juego de este se llama Grand Prix»): el mismo juego en modo 'gp', donde el
// celular del piloto manda acelerador, freno y choques, y el servidor calcula su velocidad.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const { gpStep } = require('../../carrera.js');
const SUPERADO = 'reemplazado por el Grand Prix nuevo de /gps en vivo (26 dic, Cote: «Todos los arreglos… en el Grand Prix»): lo prueban test/api/gps-*.test.js (el mismo motor) y test/api/gp-vivo-nuevo.test.js'; // (antes probaba el Grand Prix viejo)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const C = { gpVmax: 16, gpAcel: 4, gpFreno: 12, gpRoce: 1.5 };

test('La velocidad del Grand Prix: acelera hasta el tope, frena fuerte, sin acelerar se va frenando y fuera de la pista no pasa de la mitad', () => {
  let v = 0; let d = 0; for (let i = 0; i < 100; i++) { const r = gpStep(v, 1, 0, 0, 100, C); v = r.v; d += r.d; }
  assert.ok(v > 15 && v <= 16, `a fondo 10 s: ${v.toFixed(1)}`); assert.ok(d > 80 && d < 130, `avanzó ${d.toFixed(0)} toques`);
  assert.ok(gpStep(16, 0, 1, 0, 1000, C).v < 9, 'frenar 1 s baja casi la mitad (freno de 4 + 4·(v/vmax)², 20 dic)'); assert.ok(gpStep(16, 0, 1, 0, 3000, C).v < 1, 'frenar 3 s, casi detenido');
  const co = gpStep(16, 0, 0, 0, 1000, C).v; assert.ok(co > 14 && co < 14.8, `sin acelerar baja de a poco (${co})`);
  assert.ok(gpStep(16, 1, 0, 1, 2000, C).v <= 8, 'fuera de la pista, a la mitad');
});

test('El piloto maneja: con el acelerador avanza, el choque le quita velocidad y la pantalla muestra km/h', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 12 });
    const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO']) ps.push(await srv.join(sid, n, 'PRUEBA'));
    const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
    const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
    await host('new'); let st = await host('cfg', { cfg: { apuestaSeg: 0, metaToques: 400, modo: 'gp' } });
    assert.equal(st.cfg.modo, 'gp');
    st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const [a, b] = st.horses.map((h) => h.token);
    const pub = await srv.ok('GET', `/api/carrera?token=${a}`); assert.equal(pub.cfg.modo, 'gp', 'el celular sabe que es Grand Prix');
    st = await host('open'); st = await host('go', { forzar: 1, sinClas: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50);
    let r = await srv.ok('POST', '/api/carrera/drive', { sid, token: a, th: 1, br: 0, hit: 0 }); assert.equal(r.ok, true);
    for (let i = 0; i < 15; i++) { await wait(100); r = await srv.ok('POST', '/api/carrera/drive', { sid, token: a, th: 1, br: 0, hit: 0 }); }
    assert.ok(r.v > 4, `acelera: ${r.v}`); const a0 = (st.horses.find((h) => h.token === a) || {}).adv || 0; assert.ok(r.d - a0 > 2, `avanza: ${r.d} desde ${a0} (la grilla queda antes de la meta)`); assert.equal(r.o.length, 4, 'trae los otros 4 autos');
    const fast = r.v;
    r = await srv.ok('POST', '/api/carrera/drive', { sid, token: a, th: 1, br: 0, hit: 1 }); assert.ok(r.v < fast * 0.85, `el choque le quita velocidad: ${r.v}`);
    r = await srv.ok('POST', '/api/carrera/drive', { sid, token: a, th: 1, br: 0, hit: 1 }); assert.ok(r.v > 0, 'el mismo choque no cuenta dos veces');
    const quiet = await srv.ok('POST', '/api/carrera/drive', { sid, token: b, th: 0, br: 0, hit: 0 }); assert.equal(quiet.v, 0, 'el que no acelera no avanza (no hay velocidad base)');
    const fan = ps.find((p) => !st.horses.some((h) => h.token === p.token));
    const nf = await srv.ok('POST', '/api/carrera/drive', { sid, token: fan.token, th: 1 }); assert.equal(nf.ok, false, 'el público no maneja');
    const hs = (await srv.ok('GET', `/api/carrera?token=${a}`)).horses; const ha = hs.find((h) => h.token === undefined && h.kmh > 0);
    assert.ok(ha, 'la tarjeta del piloto trae su velocidad en km/h');
    const me = (await srv.ok('GET', `/api/carrera?token=${a}`)).me; assert.equal(me.rider.gp.hit, 1, 'si recarga la página, sigue con sus choques');
    // el modo de toques no acepta el volante
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});

test('El celular del piloto del Grand Prix: volante, sin pedales (acelera solo) y vista desde la cabina', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(src, /\/api\/carrera\/drive/); assert.match(src, /devicemotion/); assert.match(src, /requestPermission/);
  assert.doesNotMatch(src, /gp-ped gp-br">FRENO/); assert.doesNotMatch(src, /gp-ped gp-th">ACELERA/); // sin pedales (Cote, 19 dic: «Donde tenía que apretar el acelerador desde la pantalla»)
  assert.match(src, /'Las 500 Millas'/); // (Cote, 27 dic; antes «Grand Prix») assert.match(src, /el peralte/);
});

test('Grand Prix: la vista a bordo del 1.º en la pantalla grande y los pilotos virtuales manejan en la sala simulada', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  // las medidas de la pista de la cabina son código, no quedan dentro de un comentario (19 dic: la cabina quedaba en negro)
  assert.match(src, /^\s*const GP_KMH = 15;[^/\n]*const GP_SEG = 0\.45; const GP_N = 90;$/m);
  assert.match(src, /const gpOnboard = \(box\)/); assert.match(src, /A bordo del \$\{tk\.pos \+ 1\}\.º/); assert.match(src, /tk = gpDirige\(/); assert.match(src, /if \(!gp3dDraw\(ctx, W, H, S, oth, st\.horses, L\.color, now, M, V, pistaOf\(st\), false\)\) gpScene\(ctx, W, H, S, oth,/); // el director elige la toma y el recuadro usa la vista 3D (20 dic)
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(css, /\.gp-ob \{ position: absolute; top: 1\.2%; right: 1%/);
  const sim = fs.readFileSync(path.join(__dirname, '../../simulador.js'), 'utf8');
  assert.match(sim, /modo === 'gp'\) \{ for \(const ms of \[0, 250, 500, 750\]\) later\(ms, \(\) => gpBot\(b, sid\)\)/); assert.match(sim, /post\('\/api\/carrera\/drive', \{ sid, token: b.token, th:/);
});

test('El Grand Prix es el juego principal y El Gran Premio clásico queda chico como prueba (solo a mano); el panel abre en su modo; sin ventana a bordo en la tele', { skip: SUPERADO }, () => {
  const app = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');
  assert.match(app, /\['carrera', '<a class="btn" data-game="carrera" href="#\/carreractl"><span>🏁<\/span>Las 500 Millas<\/a>'\]/);
  assert.match(app, /\['grandprix', '<a class="btn g-gp" data-game="carrera" data-gpgame href="#\/carreractl\/prueba"><span>🧪<\/span>El Gran Premio <small>prueba<\/small>/);
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  assert.match(cc, /\['carrera', '🏁', 'Las 500 Millas'\]\]/); assert.match(cc, /btn\('🧪 El Gran Premio \(prueba\)', 'crModo', d\('m', 'tap'\)/);
  const src = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(src, /const want = \/\^#\\\/carreractl\\\/prueba\/\.test\(location\.hash\) \? 'tap' : 'gp'/);
  assert.match(src, /const gpo = \{ set\(\) \{\}, stop\(\) \{\} \};/);
  assert.match(src, /como volante<\/b>, a pantalla completa: <b>acostado acelera<\/b>/); // Cote por Duet, 20 dic
  const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(css, /\.games-nav\.g-smode \[data-gpgame\], \.games-nav\.g-vmode \[data-gpgame\] \{ display: none; \}/);
});

// Cote por Duet, 20 dic: el acelerador por inclinación da valores de 0 a 1: a medio acelerador el auto va más lento
test('Grand Prix: el acelerador a medias anda más lento que a fondo', () => {
  const { gpStep } = require('../../gp-fisica.js');
  const c = { gpVmax: 16, gpAcel: 4, gpFreno: 12, gpRoce: 1.5 };
  const run = (th, br) => { let v = 0; let d = 0; for (let i = 0; i < 100; i++) { const r = gpStep(v, th, br, 0, 100, c); v = r.v; d += r.d; } return { v, d }; };
  const full = run(1, 0); const half = run(0.5, 0); const none = run(0, 0);
  assert.ok(full.v > half.v && half.v > none.v, `${full.v} > ${half.v} > ${none.v}`);
  assert.equal(run(true, false).v, full.v, 'true sigue siendo a fondo');
  const brk = run(1, 0.5); assert.ok(brk.v < full.v, 'frenando a medias, más lento');
});
