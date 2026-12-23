/* global window, document, DeviceMotionEvent, localStorage, HTMLCanvasElement, innerWidth, innerHeight */
// /gps ronda 8, el retrovisor pegado al borde (Cote, 23 dic, jugando en su iPhone: «Un retrovisor que esté arriba, pero
// pegado al borde» y «Para que no tape el campo visual»). En su celular el espejo de la vista a bordo dejaba un espacio arriba:
// el marco de 3 px encima de la imagen (oscuro, sobre la franja oscura) y, con la página entera a pantalla completa (sin el
// video), la barra de etapa (#gpsbar) encima de la vista. Ahora: la imagen del espejo parte en y 0, al centro, más delgada
// (8 a 1), su borde de abajo queda sobre el horizonte de la recta y los km/h siguen arriba a la izquierda, sin tapar.
//  1) sin navegador: el código (la caja del espejo, el marco, el video sin franja arriba, la barra oculta en la carrera);
//  2) con navegador (solo con GPS_NAVEGADOR=1): 5 iPhone acostados, con el video a pantalla completa y sin video (la página
//     entera a pantalla completa, donde estaba la barra), midiendo en la pantalla el borde de arriba del espejo (0 px).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const P = (f) => fs.readFileSync(path.join(__dirname, '../../public/gpsim', f), 'utf8');
const ui = P('carrera-ui.js'); const gpsUi = P('gps-ui.js'); const css = P('gps.css'); const g3 = P('gp3d.js');
const linea = (n) => { const m = ui.match(new RegExp(`\\n  const ${n} = [^\\n]+`)); assert.ok(m, `falta ${n}`); return m[0]; };
const window0 = { __gps: true };
const { gpsEspejoR } = new Function('window', `${linea('gpsEspejoR')}\nreturn { gpsEspejoR };`)(window0);
// los iPhone acostados (pantalla completa, en puntos): SE (1.ª y 2.ª/3.ª generación), 12, 13 Pro Max, 14 Pro, 15 Pro Max
const IPHONES = [[568, 320], [667, 375], [844, 390], [926, 428], [852, 393], [932, 430]];
const HORIZONTE = 92 / 360; // el horizonte de la recta, con la cámara v5: y ≈ 92-98 de 360 (medido en el navegador, abajo)

test('/gps espejo al borde: la imagen parte en y 0, al centro, más delgada y sobre el horizonte', () => {
  for (const [sw, sh] of IPHONES) {
    const W = Math.floor(360 * Math.min(2.4, Math.max(1.5, sw / sh)));
    for (const [w, h, t] of [[W, 360, `${sw}x${sh} video`], [sw, sh, `${sw}x${sh} sin video`]]) {
      const r = gpsEspejoR(w, h);
      assert.equal(r.y, 0, `${t}: el espejo parte en el borde de arriba (y 0)`);
      assert.ok(Math.abs(r.x + r.w / 2 - w / 2) < 0.01, `${t}: al centro`);
      assert.ok(Math.abs(r.w - Math.min(w * 0.2, 150 * h / 360)) < 0.01, `${t}: el ancho de antes (20 %, como mucho 150 en 360)`);
      assert.ok(Math.abs(r.h - r.w / 8) < 0.01, `${t}: más delgado, 8 a 1 (antes 5 a 1)`);
      assert.ok(r.h + r.m < (r.w / 5) + 6, `${t}: más bajo que antes (${(r.h + r.m).toFixed(1)} < ${(r.w / 5 + 6).toFixed(1)})`);
      assert.ok(r.h + r.m < HORIZONTE * h * 0.4, `${t}: su borde de abajo (${(r.h + r.m).toFixed(1)}) bien arriba del horizonte (${(HORIZONTE * h).toFixed(0)})`);
    }
  }
});

test('/gps espejo al borde: el marco solo a los lados y abajo, sin estirar la imagen; el video sin franja arriba', () => {
  assert.match(ui, /x\.fillRect\(r\.x - r\.m, 0, r\.w \+ 2 \* r\.m, r\.h \+ r\.m\);/, 'el marco parte en y 0 (sin la franja de 3 px arriba)');
  assert.match(ui, /x\.translate\(r\.x \+ r\.w, r\.y\); x\.scale\(-1, 1\); x\.drawImage\(cv, 0, \(360 \+ \(64 - sh\) \/ 2\) \* q, 320 \* q, sh \* q, 0, 0, r\.w, r\.h\);/, 'la franja del medio de lo que ve la cámara de atrás, 8 a 1');
  assert.match(ui, /const sh = \(320 \* r\.h\) \/ r\.w;/);
  // el video nunca más ancho que la pantalla: si lo fuera, el iPhone lo encoge y deja una franja negra arriba y abajo
  assert.match(ui, /return window\.__gps \? Math\.floor\(360 \* Math\.min\(2\.4, Math\.max\(1\.5, a\)\)\) : 640; \};/);
  for (const [sw, sh] of IPHONES) { const W = Math.floor(360 * Math.min(2.4, Math.max(1.5, sw / sh))); assert.ok(W / 360 <= sw / sh, `${sw}x${sh}: el video (${W}x360) no es más ancho que la pantalla`); }
  // el espejo se dibuja después de la franja oscura (encima), en el video y sin video
  assert.match(ui, /gpsBarra\(x, W, txt, d3, gpsEspejoR\(W, H\)\); x\.restore\(\); gpsEspDraw\(x, W, H\);/);
  assert.match(ui, /if \(window\.__gps\) gpsEspDraw\(ctx, W, H\); \}/);
  // la vista a bordo sin margen arriba (styles.css)
  const st = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
  assert.match(st, /\.gp-drive \{ position: fixed; top: 0; right: 0; bottom: 0; left: 0;/);
  assert.match(st, /\.gp-drive canvas \{ position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: block; \}/);
});

test('/gps espejo al borde: con la página a pantalla completa, la barra de etapa se oculta en la carrera', () => {
  assert.match(css, /html\.gps-fs \.gps-bar\.gps-carrera \{ display: none; \}/);
  assert.doesNotMatch(css, /html\.gps-fs \.gps-bar\.gps-(practica|clas|final)/, 'en la práctica, la clasificación y el final la barra sigue (sus botones)');
  assert.match(gpsUi, /document\.documentElement\.classList\.toggle\('gps-fs', !!\(alive && fe && fe\.contains\(barEl\)\)\);/, 'solo si la barra está dentro de lo que va a pantalla completa');
  assert.match(gpsUi, /document\.addEventListener\('fullscreenchange', fsMira\); document\.addEventListener\('webkitfullscreenchange', fsMira\);/);
  assert.match(gpsUi, /document\.removeEventListener\('fullscreenchange', fsMira\);[^\n]*document\.documentElement\.classList\.remove\('gps-fs'\);/, 'al salir de /gps se suelta');
  assert.match(g3, /if \(window\.__gps\) \{ var hzP = cam\.getWorldPosition/, 'el horizonte, para medirlo en el navegador');
});

// 2) en el navegador
let pw = null;
try { pw = require('playwright'); } catch (e) { pw = null; }
let srv = null; let browser = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const abrir = async () => {
  const cands = [process.env.PW_CHROMIUM];
  try { for (const d of fs.readdirSync('/opt/pw-browsers')) if (/^chromium-\d+$/.test(d)) cands.push(path.join('/opt/pw-browsers', d, 'chrome-linux64', 'chrome'), path.join('/opt/pw-browsers', d, 'chrome-linux', 'chrome')); } catch (e) { /* sin carpeta */ }
  for (const c of cands) { if (!c || !fs.existsSync(c)) continue; try { return await pw.chromium.launch({ executablePath: c, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); } catch (e) { /* el siguiente */ } }
  try { return await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); } catch (e) { return null; }
};
const DISP = ['iPhone SE landscape', 'iPhone 12 landscape', 'iPhone 13 Pro Max landscape', 'iPhone 14 Pro landscape', 'iPhone 15 Pro Max landscape'];

// lo que se ve arriba, medido en la página: el borde de arriba del espejo en la pantalla, su borde de abajo, el horizonte y los km/h
const mide = () => {
  const fe = document.fullscreenElement; const R = window.__gpsEspejoR; const hz = window.__gpsHz; const S = window.__gpsS;
  const bar = document.querySelector('#gpsbar'); const o = { fe: fe ? fe.tagName : null, kk: S ? S.kk || 0 : null, etapa: bar ? bar.className : '', vw: innerWidth, vh: innerHeight };
  if (fe && fe.tagName === 'VIDEO') {
    const v = fe; const er = v.getBoundingClientRect(); const s = Math.min(er.width / v.videoWidth, er.height / v.videoHeight);
    const top = er.top + (er.height - v.videoHeight * s) / 2; const G = window.__gpsVid; const W = G.sc.width / (G.sc.height / 360); const r = R(W, 360); const u = (v.videoHeight * s) / 360;
    // la fila de arriba del dibujo, donde va el espejo: la imagen del espejo (no el color del marco)
    const q = G.sc.height / 360; const row = G.sc.getContext('2d').getImageData(Math.round(r.x * q), 0, Math.round(r.w * q), 1).data; let marco = 0; for (let i = 0; i < row.length; i += 4) if (Math.abs(row[i] - 13) < 4 && Math.abs(row[i + 1] - 14) < 4 && Math.abs(row[i + 2] - 18) < 4) marco += 1;
    Object.assign(o, { modo: 'video', arriba: top + r.y * u, abajo: top + (r.y + r.h + r.m) * u, alto: (r.h + r.m) * u, ancho: r.w * u, centro: er.left + (er.width - v.videoWidth * s) / 2 + (r.x + r.w / 2) * u - innerWidth / 2, hz: hz ? top + hz.y * u : null, fila0Marco: marco / (row.length / 4) });
  } else {
    const c = document.querySelector('.gp-drive canvas'); const cr = c.getBoundingClientRect(); const r = R(cr.width, cr.height);
    const sw = hz ? hz.gw : 640; const k = Math.max(cr.width / sw, cr.height / 360);
    const km = document.querySelector('[data-gpkmh]'); const kr = km.getBoundingClientRect(); const enKm = document.elementFromPoint(kr.left + kr.width / 2, kr.top + kr.height / 2);
    const enEsp = document.elementFromPoint(cr.left + r.x + r.w / 2, cr.top + 1);
    Object.assign(o, { modo: 'sin video', arriba: cr.top + r.y, abajo: cr.top + r.y + r.h + r.m, alto: r.h + r.m, ancho: r.w, centro: cr.left + r.x + r.w / 2 - innerWidth / 2, hz: hz ? cr.top + (cr.height - 360 * k) / 2 + hz.y * k : null, sobreEspejo: enEsp ? enEsp.tagName : '', barVisible: bar ? bar.offsetHeight > 0 : false, km: { x: kr.left, y: kr.top, w: kr.width, h: kr.height, tapado: !!(enKm && bar && bar.contains(enKm)) }, espIzq: cr.left + r.x - r.m });
  }
  return o;
};

test('/gps espejo al borde, en el navegador: 5 iPhone acostados, con video y sin video, el espejo a 0 px del borde', { timeout: 600000 }, async (t) => {
  if (!process.env.GPS_NAVEGADOR) { t.skip('solo con GPS_NAVEGADOR=1'); return; }
  if (!pw) { t.skip('sin playwright'); return; }
  browser = await abrir(); if (!browser) { t.skip('sin navegador'); return; }
  const { startServer, ADMIN } = require('../helpers');
  srv = await startServer({ env: { CARRERA_MODO: 'gp', GPS_PUBLICO: '5' } });
  const tok = (await (await fetch(`${srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
  const res = [];
  for (const dn of DISP) {
    for (const sinVideo of [false, true]) {
      await fetch(`${srv.url}/gps/api/gps/demo`, { method: 'POST', headers: { 'x-admin': tok, 'content-type': 'application/json' }, body: '{}' });
      const dev = pw.devices[dn];
      const cel = await browser.newContext({ ...dev, screen: { width: dev.viewport.width, height: dev.viewport.height } });
      await cel.addInitScript((k) => { try { localStorage.setItem('adminToken', k); } catch (e) { /* sigue */ } }, tok);
      if (sinVideo) await cel.addInitScript(() => { HTMLCanvasElement.prototype.captureStream = undefined; }); // sin video: la página entera a pantalla completa
      await cel.addInitScript(() => { const sens = () => { const a = (70 * Math.PI) / 180; const g = 9.8; window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: Math.max(g * Math.cos(a), 2), y: 0, z: g * Math.sin(a) }, interval: 16 })); }; setInterval(sens, 16); });
      const p = await cel.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`${srv.url}/gps`); await sleep(2000);
      let m = null;
      for (let i = 0; i < 80 && !m; i++) {
        const btn = p.locator('[data-gpon]').first();
        if (await btn.count() && await btn.isVisible().catch(() => false)) await btn.tap({ timeout: 3000 }).catch(() => {});
        const x = await p.evaluate(mide).catch(() => null);
        // en la carrera, en una recta, con el espejo dibujado
        if (x && x.fe && /gps-carrera/.test(x.etapa) && x.kk === 0 && x.hz != null && (x.modo === 'sin video' || x.fila0Marco != null)) m = x; else await sleep(600);
      }
      const tt = `${dn}${sinVideo ? ' sin video' : ' con video'}`;
      assert.ok(m, `${tt}: llegó a la carrera`);
      console.log(`${tt}: ${JSON.stringify(m)}`);
      res.push(`${tt}: espejo arriba ${m.arriba.toFixed(2)} px, abajo ${m.abajo.toFixed(1)} px, horizonte ${m.hz.toFixed(1)} px, ${m.ancho.toFixed(0)} x ${m.alto.toFixed(1)}`);
      assert.ok(Math.abs(m.arriba) < 0.5, `${tt}: el borde de arriba del espejo a 0 px del borde visible (${m.arriba})`);
      assert.ok(Math.abs(m.centro) < 1, `${tt}: al centro (${m.centro})`);
      assert.ok(m.abajo < m.hz - 20, `${tt}: el borde de abajo (${m.abajo.toFixed(1)}) sobre el horizonte de la recta (${m.hz.toFixed(1)})`);
      if (m.modo === 'video') {
        assert.ok(m.fila0Marco < 0.5, `${tt}: en la fila 0 ya está la imagen del espejo, no el marco (${m.fila0Marco})`);
      } else {
        assert.equal(m.barVisible, false, `${tt}: la barra de etapa oculta durante la carrera`);
        assert.equal(m.sobreEspejo, 'CANVAS', `${tt}: nada encima del espejo en el borde de arriba`);
        assert.ok(!m.km.tapado && m.km.y >= 0 && m.km.x + m.km.w <= m.espIzq, `${tt}: los km/h arriba a la izquierda, sin tapar y antes del espejo`);
      }
      if (process.env.GPS_CAPTURAS) await p.screenshot({ timeout: 120000, path: path.join(process.env.GPS_CAPTURAS, `${dn.replace(/ /g, '_')}${sinVideo ? '_sin-video' : ''}.png`) }).catch(() => {});
      assert.deepEqual(errs, [], `${tt}: sin errores`);
      await cel.close();
    }
  }
  console.log(res.join('\n'));
});
