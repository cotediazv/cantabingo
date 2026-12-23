// /gps ronda 7 (Code 0, 22 dic): la interfaz del celular del piloto. El espejo tapaba el horizonte de la cámara v5 (y≈100-125
// de 390), «ÚLTIMA VUELTA» salía dos veces (la franja y el cartel), la franja de arriba cortaba el cielo con un borde duro y,
// a 844 x 390, la barra de /gps tapaba el dibujo de «Bloquea la rotación» y «Tu escudería…». Solo en las copias de /gps.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ui = lee('public/gpsim/carrera-ui.js');
const css = lee('public/gpsim/gps.css');
const gpsUi = lee('public/gpsim/gps-ui.js');
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };
const bloque = (a, b) => { const i = ui.indexOf(a); const j = ui.indexOf(b, i); assert.ok(i >= 0 && j > i, `falta ${a}`); return ui.slice(i, j); };

// la franja del horizonte con la cámara v5, en el alto de la pantalla (390): y 100 a 125; el cielo, arriba de y 60
const HORIZONTE = [100 / 390, 125 / 390];
const CIELO = 60 / 390;

test('/gps ronda 7: el espejo va arriba al centro, en la franja del cielo, nunca sobre el horizonte ni sobre los km/h', () => {
  const window = { __gps: true };
  const { gpsEspejoR, gpsBarra } = new Function('window', `${linea('gpsEspejoR')}\n${bloque('  const gpPedX = ', '  window.__gpsBarra')}\nreturn { gpsEspejoR, gpsBarra };`)(window);
  const ctx = { font: '', textAlign: '', fillStyle: '#fff', fillText() {}, measureText(t) { const f = parseFloat(this.font.split(' ')[1]); return { width: t.length * f * 0.56 }; } };
  // el video del celular: 360 de alto y el ancho de la pantalla (gpVidAsp); también sin video (la vista del ancho real)
  for (const [sw, sh] of [[844, 390], [932, 430], [667, 375], [780, 360], [915, 412]]) {
    const W = Math.floor(360 * Math.min(2.4, Math.max(1.5, sw / sh)));
    for (const [w, h, dom] of [[W, 360, false], [sw, sh, true]]) {
      const r = gpsEspejoR(w, h, dom); const abajo = r.y + r.h + r.m; const arriba = r.y; // (ronda 8: la imagen parte en y 0; el marco solo a los lados y abajo)
      assert.ok(arriba >= 0 && abajo <= CIELO * h, `${sw}x${sh}${dom ? ' sin video' : ''}: el espejo en el cielo (y ${arriba.toFixed(1)}-${abajo.toFixed(1)} de ${h})`);
      assert.ok(abajo < HORIZONTE[0] * h, `${sw}x${sh}: el espejo no baja a la franja del horizonte`);
      assert.ok(Math.abs(r.x + r.w / 2 - w / 2) < 0.02 * w, `${sw}x${sh}: arriba al centro (Cote, 22 dic)`);
      if (!dom) { const b = gpsBarra(ctx, w, { pos: '', lap: 'ÚLTIMA VUELTA', kmh: 188, fase: 'carrera' }, true, r); assert.ok(b.cx + b.wm / 2 < r.x - 3, `${sw}x${sh}: los km/h a la izquierda del espejo, sin montarse`); }
    }
  }
  // la v5 de /gps no dibuja el espejo de antes (al medio, y ≥ 88); se dibuja después de la franja, para que no lo oscurezca
  assert.match(ui, /if \(espejo && window\.__gps && !gp3dPerf\.lite\) \{ gpsEsp\.cv = cv; gpsEsp\.q = q; gpsEsp\.dom = !!cel; \}[^\n]*\n {4}else if \(espejo && !\(window\.__gps && gp3dPerf\.lite\)\) \{/);
  assert.match(ui, /gpsBarra\(x, W, txt, d3, gpsEspejoR\(W, H\)\); x\.restore\(\); gpsEspDraw\(x, W, H\); \}/, 'en el video, encima de la franja, con la caja del espejo reservada al centro');
  assert.match(ui, /gpExtras\(ctx, W, H, S, others, hs, color, M, V, d3\); if \(window\.__gps\) gpsEspDraw\(ctx, W, H\); \}/, 'sin video, después de la vista');
});

test('/gps ronda 7: «ÚLTIMA VUELTA» una sola vez (en la franja de arriba, sin el cartel encima)', () => {
  const m = ui.match(/if \((go && fase === 'carrera'[^)]*)\) \{ S\.ultima = 1; gpAviso\(bt, '🏁 ¡ÚLTIMA VUELTA!', 'turbo'\); \}/);
  assert.ok(m, 'el cartel de la última vuelta');
  const cartel = (gps) => new Function('go', 'fase', 'V', 'lap', 'S', 'window', `return !!(${m[1]});`)(true, 'carrera', 3, 3, {}, { __gps: gps });
  assert.equal(cartel(true), false, '/gps: sin el cartel');
  assert.equal(cartel(false), true, 'el juego de siempre lo sigue mostrando');
  // la franja sí lo dice (y en la carrera es lo único a la derecha)
  const window = { __gps: true }; const out = [];
  const gpsBarra = new Function('window', `${bloque('  const gpPedX = ', '  window.__gpsBarra')}\nreturn gpsBarra;`)(window);
  const ctx = { font: '', textAlign: '', fillStyle: '#fff', fillText(t) { out.push([t, this.fillStyle]); }, measureText(t) { const f = parseFloat(this.font.split(' ')[1]); return { width: t.length * f * 0.56 }; } };
  gpsBarra(ctx, 779, { pos: '', lap: 'ÚLTIMA VUELTA', kmh: 188, fase: 'carrera' }, true);
  assert.deepEqual(out.filter((o) => /ÚLTIMA/.test(o[0])), [['ÚLTIMA VUELTA', '#ffd84d']], 'una vez, en amarillo');
  assert.equal(ctx.fillStyle, '#fff', 'después vuelve al blanco');
  out.length = 0; gpsBarra(ctx, 779, { pos: '', lap: 'Vuelta 2/3', kmh: 188, fase: 'carrera' }, true);
  assert.ok(!out.some((o) => /Vuelta/.test(o[0])), 'las otras vueltas van en la pantallita, no en la franja');
});

test('/gps ronda 7: la franja de arriba en degradado (sin el corte a 44) y las filas ▲/▼ más arriba', () => {
  assert.match(ui, /if \(window\.__gps\) \{ const gr = x\.createLinearGradient\(0, 0, 0, 66\); gr\.addColorStop\(0, 'rgba\(0,0,0,\.56\)'\); gr\.addColorStop\(0\.45, 'rgba\(0,0,0,\.3\)'\); gr\.addColorStop\(1, 'rgba\(0,0,0,0\)'\);/);
  assert.match(ui, /const by = \(window\.__gps \? top : top \+ 40\) \+ i \* 26;/);
});

test('/gps ronda 7: a 844 x 390 la barra de /gps no tapa la configuración ni la parrilla', () => {
  assert.match(gpsUi, /document\.documentElement\.style\.setProperty\('--gps-bar-h', `\$\{barEl\.offsetHeight\}px`\);/, 'el alto real de la barra');
  const i = css.indexOf('@media (orientation: landscape) and (max-height: 500px) {'); assert.ok(i >= 0, 'el celular acostado');
  const q = css.slice(i);
  assert.match(q, /html\.gps-on \.gps-bar b \{ flex: 1 1 auto; \}/, 'la barra en una fila');
  assert.match(q, /html\.gps-on #app \{ padding-top: calc\(var\(--gps-bar-h, 48px\) \+ 6px\); \}/);
  assert.match(q, /html\.gps-on \.gp-drive \.gp-enter \{ top: var\(--gps-bar-h, 48px\);/, 'el «Toca aquí» de la vista a bordo parte bajo la barra');
  assert.match(q, /html\.gps-on \.gp-paso\[data-k="rota"\] \{ display: grid;/, 'el dibujo del teléfono al lado del texto');
});
