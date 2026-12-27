// Los conejos de KRB en la pantalla «Sala de juegos» y en las de los juegos (Cote, 27 dic: «Es simplemente meter a los conejos
// entre medio de lo que ya hay.» · «Sin tapar.» · «Que aparezcan saludando, sonriendo»). conejos.js busca los espacios libres
// en el tablero y en la pantalla liviana (pv.html); aquí se revisa que esté todo conectado y que los dibujos sean livianos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, ROOT } = require('../helpers');

const pub = (f) => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8');

test('conejos: dibujos livianos (300 px de alto, pocos KB) en los 5 colores, con el brazo que saluda y el parpadeo', async () => {
  const srv = await startServer();
  try {
    const files = ['saludo-ojos.png'];
    files.push('saludo-ojos-espejo.png');
    for (const c of ['rojo', 'celeste', 'verde', 'amarillo', 'morado']) files.push(`auto-sala-${c}.png`);
    for (const c of ['rojo', 'morado', 'celeste', 'verde', 'amarillo']) for (const e of ['', '-espejo']) files.push(`saludo-${c}${e}.png`, `saludo-${c}${e}-cuerpo.png`, `saludo-${c}${e}-mano.png`);
    for (const f of files) {
      const p = path.join(ROOT, 'public', 'img', 'conejos', f);
      const buf = fs.readFileSync(p);
      assert.ok(buf.length < 40 * 1024, `${f} pesa ${buf.length} bytes`);
      if (!f.startsWith('auto-')) assert.equal(buf.readUInt32BE(16), 164, `${f}: ancho`); assert.equal(buf.readUInt32BE(20), 300, `${f}: alto`);
      const r = await fetch(`${srv.url}/img/conejos/${f}`); assert.equal(r.status, 200, `${f} se sirve`);
    }
  } finally { await srv.stop(); }
});

test('conejos: en el tablero (con saludo y parpadeo) y también en movimiento en pv.html, solo en la sala de juegos y los juegos', () => {
  const js = pub('conejos.js'); const css = pub('styles.css');
  assert.match(pub('index.html'), /<script src="conejos\.js"><\/script>/);
  assert.match(pub('pv.html'), /<script src="conejos\.js"><\/script>/);
  assert.match(pub('app.js'), /const CONEJOS_EN = \['qr', 'invita', 'bingo', 'rueda', 'sorteo', 'voto', 'desafio', 'enpie', 'carrera', 'none'\];/);
  assert.match(pub('app.js'), /window\.krbConejos\.on\(\); window\.krbConejos\.nueva\(\);/);
  assert.match(pub('pv.html'), /window\.krbConejos\.on\(\{ marco: cv \}\)/);
  // se mueven, sonríen y saludan, y de los 5 colores (Cote, 28 dic)
  assert.match(pub('pv.html'), /\.kcj-anim \.kcj-mano \{ -webkit-transform-origin: 66\.1% 56\.1%;/);
  assert.match(js, /var COLORES = \['rojo', 'celeste', 'verde', 'amarillo', 'morado'\];/);
  assert.match(css, /\.kcj-anim \.kcj-mano \{ animation: kcjSaluda2 1\.5s ease-in-out infinite; \}/);
  // autito grande de Las 500 Millas arriba de los juegos en la pantalla «Sala de juegos»
  assert.match(pub('board-full.js'), /\$\{autoSala\(\)\}\$\{juegos\.length/);
  assert.match(pub('tema-bingo.css'), /html\.t2 #fb \.fb-idle-auto \{ grid-area: a;/);
  // sin tapar: textos, imágenes, QR, videos y recuadros cuentan como ocupados; el conejo tapado se va al tiro
  assert.match(js, /createTreeWalker\(document\.body, NodeFilter\.SHOW_TEXT/);
  assert.match(js, /if \(choca\(\[p\.x, p\.y, p\.x \+ p\.w, p\.y \+ p\.h\], occ\)/);
  // simétricos (Cote, 28 dic): dos del mismo tamaño en espejo, uno a cada lado, a la misma altura; si no caben, uno solo
  assert.match(js, /return \[\{ x: best\.d \* c, y: yy, w: w, h: h, espejo: false \}, \{ x: W - best\.d \* c - w, y: yy, w: w, h: h, espejo: true \}\];/);
  assert.match(js, /d \* c \+ h \* ASPECTO \/ 2 <= W \* 0\.35/);
  assert.match(js, /\/\/ 2\) uno solo, al centro del espacio libre más grande/);
  assert.match(css, /\.kcj-anim \.kcj-espejo \.kcj-mano \{ transform-origin: 33\.9% 56\.1%; animation-name: kcjSaludaEsp; \}/);
  // saludando y sonriendo, livianos y quietos para quien pide menos movimiento
  assert.match(css, /\.kcj-anim \.kcj-mano \{ transform-origin: 66\.1% 56\.1%; animation: kcjSaluda/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.kcj, \.kcj-anim \.kcj-mano, \.kcj-anim \.kcj-ojos \{ animation: none; \} \}/);
  // no van en el GC de OBS (taparían la cámara)
  assert.doesNotMatch(pub('bingo-gc.js'), /krbConejos/);
});
