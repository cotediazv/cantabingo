// /gps ronda 7, el espejo (Cote, 22 dic, jugando: «El retrovisor está muy abajo, tapa el campo visual; tiene que estar más
// arriba»): en el celular del piloto el espejo va pegado al techo, como un retrovisor de verdad: su caja (con el marco) parte
// en el borde de arriba (y ≤ 2 % del alto), no baja al horizonte y no se monta con «ÚLTIMA VUELTA», los km/h, el lugar, la
// batería, el mapa, las filas ▲/▼, los avisos ni las luces de la largada. Solo en las copias de /gps.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ui = fs.readFileSync(path.join(__dirname, '../../public/gpsim/carrera-ui.js'), 'utf8');
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };
const bloque = (a, b) => { const i = ui.indexOf(a); const j = ui.indexOf(b, i); assert.ok(i >= 0 && j > i, `falta ${a}`); return ui.slice(i, j); };
const window = { __gps: true };
const { gpsEspejoR, gpsBarra } = new Function('window', `${linea('gpsEspejoR')}\n${bloque('  const gpPedX = ', '  window.__gpsBarra')}\nreturn { gpsEspejoR, gpsBarra };`)(window);
// Manrope 900 es más angosta que esto (≈0,56 del alto por letra): la cuenta queda del lado seguro
const ctx = { font: '', textAlign: '', fillStyle: '#fff', fillText() {}, measureText(t) { const f = parseFloat(this.font.split(' ')[1]); return { width: t.length * f * 0.56 }; } };
const HORIZONTE = 100 / 390; // con la cámara v5, el horizonte en y 100-125 de 390
const choca = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// los tamaños de celular acostado (y 667 x 375, el 16:9: el video de 640 x 360 que se dibuja en el lienzo de 1600 x 900)
const TAM = [[844, 390], [932, 430], [667, 375], [780, 360], [915, 412]];
const DERECHA = ['', 'ÚLTIMA VUELTA', '🏁 Meta', 'Vuelta lanzada · ⏱ 0:14.979', 'Práctica · mejor 0:16.417', 'Práctica · ⏱ 0:04.967'];

test('/gps ronda 7, espejo: pegado al borde de arriba, sin bajar al horizonte', () => {
  for (const [sw, sh] of TAM) {
    const W = Math.round(360 * Math.min(2.4, Math.max(16 / 9, sw / sh)));
    for (const [w, h, dom] of [[W, 360, false], [sw, sh, true]]) {
      const r = gpsEspejoR(w, h, dom, dom ? undefined : w / 2 - 60); const caja = { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 };
      const t = `${sw}x${sh}${dom ? ' sin video' : ''}`;
      assert.ok(caja.y >= 0 && caja.y <= 0.02 * h, `${t}: la caja del espejo parte en el borde de arriba (y ${caja.y} de ${h})`);
      assert.ok(caja.y + caja.h < HORIZONTE * h, `${t}: no baja al horizonte (abajo en ${(caja.y + caja.h).toFixed(1)} de ${h})`);
      assert.ok(caja.y + caja.h <= 0.11 * h, `${t}: no más alto que antes (un retrovisor angosto de arriba)`);
      assert.ok(r.w <= w * 0.2 + 0.01 && r.w >= 55, `${t}: un poco más angosto (${r.w.toFixed(0)} de ${w})`);
      assert.ok(caja.x >= 0 && caja.x + caja.w <= w / 2, `${t}: a la izquierda del medio (al medio van los km/h)`);
    }
  }
});

test('/gps ronda 7, espejo: no se monta con la franja ni con las otras cajas del HUD', () => {
  for (const [sw, sh] of TAM) {
    const W = Math.round(360 * Math.min(2.4, Math.max(16 / 9, sw / sh))); const H = 360; const u = H / 360;
    for (const der of DERECHA) {
      const b = gpsBarra(ctx, W, { pos: 'P3/5', lap: der, kmh: 188, fase: der && /Práctica|lanzada/.test(der) ? 'practica' : 'carrera' }, true);
      const km = { x: b.cx - b.wm / 2, y: 0, w: b.wm, h: 46 };
      const r = gpsEspejoR(W, H, false, b.cx - b.wm / 2); const caja = { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 };
      const t = `${sw}x${sh} «${der}»`;
      assert.ok(caja.x + caja.w + 4 <= km.x, `${t}: el espejo (hasta x ${(caja.x + caja.w).toFixed(0)}) no se monta con los km/h (desde x ${km.x.toFixed(0)})`);
      if (der) { const wr = ctx.measureText(der).width; assert.ok(!choca(caja, { x: W - 14 - wr, y: 0, w: wr, h: 46 }), `${t}: ni con el texto de la derecha («ÚLTIMA VUELTA»)`); }
      const top = Math.max(46, H * 0.128); // gpBattle: la franja de avisos, las filas ▲/▼ y las luces parten aquí
      const lu = 11 * Math.max(0.8, H / 400); const lw = 30 * Math.max(0.8, H / 400) * 5 + 10 * Math.max(0.8, H / 400);
      const cajas = {
        'filas ▲/▼': { x: 8, y: top, w: W * 0.24, h: 26 * 4 },
        aviso: { x: W * 0.25, y: top, w: W * 0.5, h: 36 },
        luces: { x: W / 2 - lw / 2, y: top, w: lw, h: lu * 2 + 12 },
        batería: { x: W - 62 * u - 45 * u - 4 * u, y: H * 0.64 - 11 * u - 4 * u, w: 98 * u, h: 30 * u },
        mapa: { x: W - W * 0.2 - W * 0.02 - 4, y: H - W * 0.2 * 0.5625 - H * 0.04 - 4, w: W * 0.2 + 8, h: W * 0.2 * 0.5625 + 8 },
      };
      for (const [n, c] of Object.entries(cajas)) assert.ok(!choca(caja, c), `${t}: no se monta con ${n}`);
    }
  }
});

test('/gps ronda 7, espejo: sin video, al lado del lugar y antes de los km/h de la franja HTML', () => {
  for (const [sw, sh] of TAM) {
    const r = gpsEspejoR(sw, sh, true); const caja = { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 };
    assert.ok(caja.x >= 12 + 108, `${sw}x${sh}: a la derecha del lugar (P3/5, que parte en x 12)`);
    assert.ok(caja.x + caja.w <= sw / 2 - 50, `${sw}x${sh}: antes de los km/h del medio`);
  }
});

test('/gps ronda 7, espejo: en el video, el borde de los km/h llega al espejo', () => {
  assert.match(ui, /const gb = gpsBarra\(x, W, txt, d3\); x\.restore\(\); gpsEspDraw\(x, W, H, gb\.cx - gb\.wm \/ 2\); \}/);
  assert.match(ui, /const gpsEspDraw = \(x, W, H, lim\) => \{\n[^\n]*const r = gpsEspejoR\(W, H, e\.dom, lim\);/);
});
