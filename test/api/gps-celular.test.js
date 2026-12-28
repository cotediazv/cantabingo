// Copia para /gps (public/gpsim/) de la prueba de gp-glb 8f5dc32.
// Grand Prix: el celular del piloto lleva la vista a bordo 3D nueva (FF1600) si puede (Code 0, 22 dic: «Cote la quiere como
// iRacing y la va a probar desde su celular»). Sin WebGL, o con menos de 24 cuadros por segundo durante unos segundos, pasa
// sola a la vista a bordo 2D (gpScene). Las funciones vienen de public/carrera-ui.js (GP VISTA CEL).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ui = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'carrera-ui.js'), 'utf8');
const src = ui.slice(ui.indexOf('// GP VISTA CEL'), ui.indexOf('// FIN GP VISTA CEL'));
const { gpHayWebGL, gpCpsMide } = new Function(`${src}; return { gpHayWebGL, gpCpsMide };`)();

const doc = (gl) => ({ createElement: () => ({ getContext: (k) => (gl && k === 'webgl' ? { getExtension: () => ({ loseContext() {} }) } : null) }) });
const corre = (cps, seg) => { const e = { w: 0, k: 0, n: 0, paso: '3d' }; const gap = 1000 / cps; for (let t = 0; t < seg * 1000; t += gap) gpCpsMide(e, gap); return e.paso; };

test('celular del piloto: con WebGL y buenos cuadros por segundo, la vista 3D', () => {
  assert.equal(gpHayWebGL(doc(true)), true);
  assert.equal(corre(60, 30), '3d');
  assert.equal(corre(30, 30), '3d');
});

test('celular del piloto: sin WebGL o con menos de 24 cps, la vista 2D', () => {
  assert.equal(gpHayWebGL(doc(false)), false);
  assert.equal(gpHayWebGL({ createElement: () => { throw new Error('sin lienzo'); } }), false);
  // (27 dic: antes de la 2D, la vista mínima; con menos de 17 cps en la 3D completa salta directo a ella; la ventana que sigue
  // a cada cambio no cuenta)
  assert.equal(corre(20, 4), '3d', 'la primera ventana (se arma la escena) no cuenta');
  assert.equal(corre(20, 7), 'liviana', 'primero la vista liviana (a 1x, sin espejos)');
  assert.equal(corre(20, 11), 'liviana', 'la ventana que sigue al cambio no cuenta');
  assert.equal(corre(15, 7), 'minima', 'con menos de 17 cps, directo a la vista mínima');
  assert.equal(corre(15, 11), 'minima', 'la ventana que sigue al cambio no cuenta');
  assert.equal(corre(15, 13), '2d', 'si sigue bajo 17 cps en la mínima, la 2D');
  const e = { w: 0, k: 0, n: 0, paso: '3d' }; for (let i = 0; i < 400; i++) gpCpsMide(e, 1500); assert.equal(e.paso, '3d', 'una pausa (pestaña oculta) no cuenta como lento');
});

test('celular del piloto: conectado a la vista (sin WebGL no carga three.js; el 2D toma el lugar)', () => {
  assert.match(ui, /if \(!gpHayWebGL\(document\)\) \{ gp3dSt = -1; return; \}/);
  assert.match(ui, /if \(cel && !\(window\.__gps && !gpsFx\.liv\)\) \{ const paso = gpCpsMide\(gp3dCps, gap\); if \(paso === '2d'\) \{ gp3dSt = -1; return false; \}/); // (ronda 5, F3: con los efectos ya apagados)
  assert.match(ui, /gp3dDraw\(ctx, W, H, S, others, hs, color, now, M, V, null, true, true\); if \(!d3\) gpScene\(/);
  assert.match(ui, /cel \? \{ pocaGente: true \} : \{\}/, 'sin público 3D denso en el celular');
  const g3 = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'gp3d.js'), 'utf8');
  assert.match(g3, /crowd\.count = minOn \? nP8 : S\.pocaGente \? nP3 : nP;/); // (27 dic: en la vista mínima, un octavo)
});

// La vista mínima (Cote, 27 dic, tras ver en Frida varios Android del público caer a la versión antigua: «buscar una forma de
// que el juego les ande más parecido a la realidad»): 3D, liviana, mínima y recién después 2D
test('celular del piloto: la escala 3D, liviana, mínima y 2D; un celular de gama baja (~20 cps) se queda en 3D', () => {
  const pasos = (lista) => { const e = { w: 0, k: 0, n: 0, paso: '3d' }; const vistos = []; for (const [cps, seg] of lista) { const gap = 1000 / cps; for (let t = 0; t < seg * 1000; t += gap) { const p = gpCpsMide(e, gap); if (vistos[vistos.length - 1] !== p) vistos.push(p); } } return vistos; };
  assert.deepEqual(pasos([[20, 60]]), ['3d', 'liviana', 'minima'], 'a 20 cps: liviana, mínima y ahí se queda (se juega bien)');
  assert.deepEqual(pasos([[18, 60]]), ['3d', 'liviana', 'minima'], 'a 18 cps: también se queda en la mínima');
  assert.deepEqual(pasos([[22, 9], [30, 60]]), ['3d', 'liviana'], 'si la liviana anda a 30, se queda en la liviana');
  assert.deepEqual(pasos([[20, 9], [12, 30]]), ['3d', 'liviana', 'minima', '2d'], 'recién bajo 17 cps en la mínima, la 2D');
  assert.deepEqual(pasos([[3, 30]]), ['3d', 'minima', '2d'], 'un celular a 3 cps (cuadros de más de 1/4 s) también baja, por la mínima');
  const e = { w: 0, k: 0, n: 0, paso: '3d' }; for (let i = 0; i < 4; i++) gpCpsMide(e, 400); for (let i = 0; i < 200; i++) gpCpsMide(e, 1000 / 40); assert.equal(e.paso, '3d', 'unos pocos tirones sueltos (al cargar) no cuentan');
  assert.equal(e.ult, 40, 'guarda los últimos cps medidos');
});

test('celular del piloto: la vista mínima conectada (0,6x, sin sombras ni haces, menos público, lienzo a 960)', () => {
  assert.match(src, /const GP_CPS_MIN = 24; const GP_CPS_VENTANA = 3000; const GP_CPS_2D = 17; const GP_Q_MINIMA = 0\.6;/);
  assert.match(ui, /gp3dPerf\.lite = paso !== '3d'; gp3dPerf\.min = paso === 'minima'; \}/, 'la mínima también es liviana (sin espejos ni efectos)');
  assert.match(ui, /gp3dEng\.setQ\(gp3dPerf\.min \? GP_Q_MINIMA : gp3dQ \|\| \(gp3dPerf\.lite \? 1 : 1\.5\)\)/, 'a 0,6x (también con el video del iPhone)');
  assert.match(ui, /gp3dPerf\.min \? \{ minima: true \} : \{\}/);
  assert.match(ui, /\(gpCelBajo\(\) \? 960 : 1280\) \/ Math\.max\(W, H\)/, 'el lienzo del celular a 960 puntos en la mínima y la 2D');
  for (const f of ['gpsim/gp3d.js', '../public/gp3d.js']) {
    const g3 = fs.readFileSync(path.join(__dirname, '..', '..', 'public', f), 'utf8');
    assert.match(g3, /if \(!!S\.minima !== minOn\) minima\(!!S\.minima\);/, `${f}: la vista mínima`);
    assert.match(g3, /function minima\(b\) \{\n {6}minOn = b; beamM\.visible = !b && !perf\.lite; if \(hazM\) hazM\.visible = !b && !perf\.lite;\n {6}if \(b && povKey\) \{ povKey\.castShadow = false; sombraP = 2;/, `${f}: sin haces ni sombra, de una vez`);
  }
  for (const f of ['carrera-ui.js', 'gpsim/carrera-ui.js', 'gppsim/carrera-ui.js', 'gptsim/carrera-ui.js']) {
    const u = fs.readFileSync(path.join(__dirname, '..', '..', 'public', f), 'utf8');
    assert.equal(u.slice(u.indexOf('// GP VISTA CEL'), u.indexOf('// FIN GP VISTA CEL')), src, `${f}: el mismo bloque GP VISTA CEL`);
    assert.match(u, /window\.__gpsCps = gp3dCps;/, `${f}: el paso, para las capturas de prueba`);
  }
});
