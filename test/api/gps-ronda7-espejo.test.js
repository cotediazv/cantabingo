// /gps ronda 7, el espejo (Cote, 22 dic, jugando: «El retrovisor está muy abajo, tapa el campo visual; tiene que estar más
// arriba»): en el celular del piloto el espejo va pegado al techo, como un retrovisor de verdad: su caja (con el marco) parte
// en el borde de arriba (y ≤ 2 % del alto), no baja al horizonte y no se monta con «ÚLTIMA VUELTA», los km/h, el lugar, la
// batería, el mapa, las filas ▲/▼, los avisos ni las luces de la largada. Solo en las copias de /gps. Después (Cote, 22 dic): «No
// tiene que ir a la izquierda, tiene que ir al centro. Arriba al centro»: el espejo arriba al centro y los km/h a la izquierda.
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

test('/gps ronda 7, espejo: arriba al centro, pegado al borde de arriba, sin bajar al horizonte', () => {
  for (const [sw, sh] of TAM) {
    const W = Math.floor(360 * Math.min(2.4, Math.max(1.5, sw / sh)));
    for (const [w, h, dom] of [[W, 360, false], [sw, sh, true]]) {
      const r = gpsEspejoR(w, h, dom); const caja = { x: r.x - r.m, y: r.y, w: r.w + 2 * r.m, h: r.h + r.m }; // (ronda 8: el marco a los lados y abajo)
      const t = `${sw}x${sh}${dom ? ' sin video' : ''}`;
      assert.ok(Math.abs(r.x + r.w / 2 - w / 2) < 0.02 * w, `${t}: centrado (centro en x ${(r.x + r.w / 2).toFixed(1)} de ${w})`);
      assert.ok(caja.y >= 0 && caja.y <= 0.02 * h, `${t}: la caja del espejo parte en el borde de arriba (y ${caja.y} de ${h})`);
      assert.ok(caja.y + caja.h < HORIZONTE * h, `${t}: no baja al horizonte (abajo en ${(caja.y + caja.h).toFixed(1)} de ${h})`);
      assert.ok(caja.y + caja.h <= 0.11 * h, `${t}: un retrovisor angosto de arriba`);
      assert.ok(Math.abs(r.w - Math.min(w * 0.2, 150 * h / 360)) < 0.01, `${t}: 20 % del ancho, como mucho 150 de ancho en 360 de alto (${r.w.toFixed(0)} de ${w})`);
      assert.ok(Math.abs(r.h - r.w / 8) < 0.01, `${t}: 8 a 1 (ronda 8: más delgado; antes 5 a 1)`);
    }
  }
});

test('/gps ronda 7, espejo: no se cruza con los km/h, el texto de la derecha ni las otras cajas del HUD (con video)', () => {
  for (const [sw, sh] of TAM) {
    const W = Math.floor(360 * Math.min(2.4, Math.max(1.5, sw / sh))); const H = 360; const u = H / 360;
    for (const der of DERECHA) {
      const r = gpsEspejoR(W, H, false); const caja = { x: r.x - r.m, y: r.y, w: r.w + 2 * r.m, h: r.h + r.m }; // (ronda 8: el marco a los lados y abajo)
      const b = gpsBarra(ctx, W, { pos: 'P3/5', lap: der, kmh: 188, fase: der && /Práctica|lanzada/.test(der) ? 'practica' : 'carrera' }, true, r);
      const km = { x: b.cx - b.wm / 2, y: 0, w: b.wm, h: 46 };
      const t = `${sw}x${sh} «${der}»`;
      assert.ok(km.x >= 14 && km.x + km.w + 4 <= caja.x, `${t}: los km/h a la izquierda (x ${km.x.toFixed(0)}-${(km.x + km.w).toFixed(0)}), sin llegar al espejo (desde x ${caja.x.toFixed(0)})`);
      assert.ok(b.f >= 20, `${t}: los km/h no se achican (${b.f} px)`);
      if (der) {
        ctx.font = `900 ${b.fr}px Manrope, Arial, sans-serif`; const wr = ctx.measureText(der).width;
        assert.ok(W - 14 - wr >= caja.x + caja.w + 4, `${t}: el texto de la derecha (letra ${b.fr}) no llega al espejo`);
        assert.ok(!choca(caja, { x: W - 14 - wr, y: 0, w: wr, h: 46 }), `${t}: ni se cruza con el texto de la derecha`);
        assert.ok(!choca(km, { x: W - 14 - wr, y: 0, w: wr, h: 46 }), `${t}: los km/h y el texto de la derecha no se cruzan`);
        if (/^(ÚLTIMA VUELTA|🏁 Meta)$/.test(der)) assert.equal(b.fr, 26, `${t}: un texto corto sigue en 26`);
      }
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

test('/gps ronda 7, espejo: sin video, el lugar y los km/h de la franja HTML a la izquierda, el texto de la derecha se achica', () => {
  const css = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gps.css'), 'utf8');
  assert.match(css, /html\.gps-on \.gp-hud \{ justify-content: flex-start; gap: 12px; \}/, 'el lugar y los km/h juntos a la izquierda');
  assert.match(css, /html\.gps-on \.gp-hud > b\[data-gplap\] \{ margin-left: auto; white-space: nowrap; overflow: hidden; \}/, 'el texto de la derecha, a la derecha');
  assert.match(ui, /const r = gpsEspejoR\(W, H\); const mx = Math\.max\(40, W \/ 2 - r\.w \/ 2 - 3 - 12 - 12\); le\.style\.maxWidth = `\$\{mx\}px`;[^\n]*while \(fz > 10 && le\.scrollWidth > mx\)/, 'su ancho máximo llega hasta antes del espejo y achica la letra');
  for (const [sw, sh] of TAM) {
    const r = gpsEspejoR(sw, sh, true); const caja = { x: r.x - r.m, y: r.y, w: r.w + 2 * r.m, h: r.h + r.m }; // (ronda 8: el marco a los lados y abajo)
    // la franja HTML (styles.css .gp-hud, desde x 12): el lugar «P3/5» (26 px y 10 px de margen a cada lado, hasta ~110 px),
    // 12 px y los km/h (46 px de letra: «888» ≈ 3 × 0,6 × 46), del lado seguro
    const finKm = 12 + 110 + 12 + 3 * 0.6 * 46;
    assert.ok(finKm + 4 <= caja.x, `${sw}x${sh}: el lugar y los km/h (hasta x ${finKm.toFixed(0)}) antes del espejo (desde x ${caja.x.toFixed(0)})`);
    const mx = Math.max(40, sw / 2 - r.w / 2 - 3 - 12 - 12);
    assert.ok(sw - 12 - mx >= caja.x + caja.w + 4, `${sw}x${sh}: el texto de la derecha (como mucho ${mx.toFixed(0)} px) no llega al espejo`);
  }
});
