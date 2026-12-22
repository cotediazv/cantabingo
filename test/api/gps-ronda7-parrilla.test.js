// /gps ronda 7 (Code 0, 22 dic): «En un circuito real toda la parrilla está en la recta». La línea de meta va 66 m más
// adelante del centro de la recta de la meta, igual en el servidor (gps/gp-fisica.js, gps/gp-sintap.js), en el plano
// (gp-plano.json, meta) y en el 2D y el 3D (public/gpsim/carrera-ui.js, pointAt; gp3d.js); los 5 cajones quedan en la recta,
// sin curva (kk < 0,05) y sin la rampa del peralte. Y la vista a bordo del verde y del celeste (opción D), con el aro centrado.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const F = require('../../gps/gp-fisica.js');
const X = require('../../gps/gp-sintap.js');
const ui = lee('public/gpsim/carrera-ui.js');
const grab = (n) => { const i = ui.indexOf(`const ${n} = `); assert.ok(i >= 0, n); return ui.slice(i, ui.indexOf('\n  };', i) + 5); };
const metaLinea = ui.slice(ui.indexOf('const GP_META_M = '), ui.indexOf('\n', ui.indexOf('const GP_META_M = ')));
// el 2D del tablero (y el 3D, que toma su forma de aquí): pointAt y la curva del celular (gpCurve)
const UI = new Function(`${metaLinea}\n${ui.match(/const GP_ANCHO_K = [\d.]+;/)[0]}\n${grab('geoFor')}${grab('laneRect')}${grab('pointAt')}\nlet gpK = null;\n${grab('gpCurve')}
  return { pointAt, laneRect, geoFor, gpCurve, GP_META_M, GP_RECTA_MEDIA_M };`)();
const pl = JSON.parse(lee('public/gpsim/gp-plano.json'));
// el peralte del plano (gp-plano.js) a la fracción del plano
const GP_peralte = (() => { const ctx = {}; new Function('window', lee('public/gpsim/gp-plano.js'))(ctx); return ctx.GP_PLANO.peralte; })();

test('/gps ronda 7: la línea de meta en el mismo lugar en el servidor, el plano, el 2D y el 3D', () => {
  const lc = pl.ovalo.lineaCentral; const media = lc.semiX - lc.radio;
  assert.equal(F.GP_META_M, 66); assert.equal(UI.GP_META_M, 66); assert.equal(pl.meta.aLoLargo, 66); assert.equal(pl.meta.x, 66);
  assert.ok(Math.abs(F.GP_RECTA_MEDIA_M - media) < 1e-3 && Math.abs(UI.GP_RECTA_MEDIA_M - media) < 1e-3, 'la media recta del plano');
  assert.ok(Math.abs(F.GP_META_F * pl.pista.vuelta - 66) < 0.1, `el servidor: ${F.GP_META_F * pl.pista.vuelta} m`);
  // el 2D: la fracción 0 cae 66 m a la derecha del centro de la recta de abajo, en todos los carriles (la línea derecha)
  const g = UI.geoFor(1600, 900, 'full'); const mpp = pl.ovalo.metrosPorPixel;
  for (const ln of [0, 1, 2, 3, 4]) { const p = UI.pointAt(UI.laneRect(g, ln), 0); assert.ok(Math.abs((p.x - 800) * mpp - 66) < 0.3, `carril ${ln}: ${((p.x - 800) * mpp).toFixed(2)} m`); assert.equal(p.h, 0); }
  // el 2D pinta la meta ahí y el 3D lleva lo del plano (pits, barrera, tribunas, peralte) desde el centro de la recta
  assert.match(ui, /const cx = pointAt\(laneRect\(g, 2\), 0\)\.x;/);
  const g3 = lee('public/gpsim/gp3d.js');
  assert.match(g3, /var MO = EM\.metaM \|\| 0; var MF = MO \/ TRACK_M;/);
  assert.match(g3, /function sOf\(ii\) \{ var sv = \(\(\(ii \* DS \+ MO\) % TRACK_M\) \+ TRACK_M\) % TRACK_M;/);
  assert.match(g3, /function iOf\(sv\) \{ return Math\.round\(\(sv - MO\) \/ DS\); \}/);
  assert.match(g3, /EM\.peralteF\(i \/ N \+ MF\)/); assert.equal((g3.match(/PLANO\.peralte\(fr0 \+ MF\)/g) || []).length, 2);
  // el plano: los puestos en x desde la línea; .js igual al .json
  pl.parrilla.puestos.forEach((q) => assert.ok(Math.abs(q.x - (66 - q.atrasDeLaMeta)) < 0.01));
  const m = (lee('public/gpsim/gp-plano.js').match(/var DATOS = (\{.*?\});\n/s) || [])[1]; const d = JSON.parse(m);
  assert.deepEqual(d.meta, pl.meta); assert.deepEqual(d.parrilla, pl.parrilla);
});

test('/gps ronda 7: los 5 cajones en la recta (kk < 0,05 en el servidor y en el celular) y sin la rampa del peralte', () => {
  const lap = 250; const L = F.GP_LARGO; const M = pl.pista.vuelta / lap; // metros por toque
  const p = X.parrilla([0, 1, 2, 3, 4]); assert.equal(X.PARR_HUECO, 1.25); assert.equal(X.PARR_ENTRE, 1.75);
  const P = pl.peralte; const q = UI.laneRect(UI.geoFor(1600, 900, 'full'), 2);
  for (const c of p) {
    // de la nariz a la cola del auto (el cajón entero), cada medio metro
    for (let t = c.adv + L / 2; t >= c.adv - L / 2; t -= 0.5 / M) {
      const f = t / lap; const kS = F.gpCurva(f); const kC = UI.gpCurve(f);
      assert.ok(kS < 0.05 && kC < 0.05, `P${c.pos} a ${(t * M).toFixed(1)} m de la línea: servidor ${kS}, celular ${kC}`);
      const s = t * M + 66; // metros desde el centro de la recta
      assert.ok(Math.abs(s) <= P.cambio.hasta, `P${c.pos}: ${s.toFixed(1)} m del centro, en el peralte plano`);
      assert.equal(GP_peralte(f + F.GP_META_F), P.rectaLarga, `P${c.pos}: 3° (la recta)`);
      assert.equal(UI.pointAt(q, f).h, 0, `P${c.pos}: el rumbo de la recta`);
    }
  }
  // la vuelta lanzada larga donde largaba antes (un cuarto de vuelta antes del centro de la recta)
  assert.ok(Math.abs(-X.clasSalida(lap, 0, 0).adv - (lap / 4 + lap * F.GP_META_F)) < 0.01);
});


test('/gps ronda 7: la vista a bordo del verde y del celeste (opción D); el aro centrado en los 5 colores', () => {
  const pv = lee('public/gpsim/gp-pov.js');
  assert.match(pv, /celeste: \{ base: 0\.4547, p: \[0, 0\.02, -0\.08\], corte: -0\.07, vol: \{ c: \[0, -0\.14, 0\.09\], r: 0\.11 \}, pecho: \{ x: 0\.03, y: -0\.3, z: -0\.03 \} \},/);
  assert.match(pv, /var yo = sinCabeza\(T0, sc, POR_COLOR\[cn\]\.corte, CAM\.cortaZ, POR_COLOR\[cn\]\.pecho\);/, 'el pecho y la placa KRB del celeste, fuera');
  assert.match(pv, /verde: \{ base: 0\.4166, p: \[0, -0\.025, 0\.035\], corte: -0\.045,/);
  assert.match(pv, /var CAM = \{ mira: 30, fov: 104,/, 'el lente de siempre');
  const ctx = {}; new Function('window', pv)(ctx);
  const G = ctx.GPPov; assert.ok(G && G.POR_COLOR);
  // sin render: el centro del aro (vol.c) proyectado con la cámara de cada color (mira 30° abajo, lente vertical 104° en 844 x 390)
  const mira = G.CAM.mira * Math.PI / 180; const tv = Math.tan(G.CAM.fov * Math.PI / 360); const th = tv * G.CAM.aspecto;
  for (const cn of G.COLORES) {
    const c = G.POR_COLOR[cn]; const d = [c.vol.c[0] - c.p[0], c.vol.c[1] - c.p[1], c.vol.c[2] - c.p[2]];
    // la cámara mira hacia +z (adelante del auto) y baja la vista «mira» grados
    const fwd = d[2] * Math.cos(mira) - d[1] * Math.sin(mira); const up = d[1] * Math.cos(mira) + d[2] * Math.sin(mira);
    assert.ok(fwd > 0, `${cn}: el aro está delante de la cámara`);
    const xs = d[0] / (fwd * th); const ys = up / (fwd * tv); // -1 a 1
    assert.ok(Math.abs(xs / 2) <= 0.03, `${cn}: el centro del aro a ${(xs * 50).toFixed(1)} % del centro (±3 %)`);
    assert.ok(ys < 0 && ys > -1, `${cn}: el aro abajo, dentro del cuadro (${ys.toFixed(2)})`);
  }
});
