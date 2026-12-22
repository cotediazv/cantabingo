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
  assert.equal(corre(15, 4), '3d', 'la primera ventana (se arma la escena) no cuenta');
  assert.equal(corre(15, 7), 'liviana', 'primero la vista liviana (a 1x, sin espejos)');
  assert.equal(corre(15, 10), '2d', 'si sigue lenta, la 2D');
  const e = { w: 0, k: 0, n: 0, paso: '3d' }; for (let i = 0; i < 400; i++) gpCpsMide(e, 400); assert.equal(e.paso, '3d', 'una pausa (pestaña oculta) no cuenta como lento');
});

test('celular del piloto: conectado a la vista (sin WebGL no carga three.js; el 2D toma el lugar)', () => {
  assert.match(ui, /if \(!gpHayWebGL\(document\)\) \{ gp3dSt = -1; return; \}/);
  assert.match(ui, /if \(cel && !\(window\.__gps && !gpsFx\.liv\)\) \{ const paso = gpCpsMide\(gp3dCps, gap\); if \(paso === '2d'\) \{ gp3dSt = -1; return false; \}/); // (ronda 5, F3: con los efectos ya apagados)
  assert.match(ui, /gp3dDraw\(ctx, W, H, S, others, hs, color, now, M, V, null, true, true\); if \(!d3\) gpScene\(/);
  assert.match(ui, /cel \? \{ pocaGente: true \} : \{\}/, 'sin público 3D denso en el celular');
  const g3 = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'gpsim', 'gp3d.js'), 'utf8');
  assert.match(g3, /crowd\.count = S\.pocaGente \? nP3 : nP;/);
});
