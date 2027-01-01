// El QR de las pantallas del bingo no se va a blanco con cada bolita (Cote por Duet, 19 dic: «en el bingo de Kennedy el día
// jueves, cada vez que aparecía una bolita, el código QR se iba a blanco y volvía») y pantalla fija en todos los celulares
// (Cote por Duet, 19 dic: «Pantalla fija en todos los celulares»).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

const pub = (f) => fs.readFileSync(path.join(__dirname, '../../public', f), 'utf8');
let srv;
after(async () => { if (srv) await srv.stop(); });

test('el QR se guarda en el navegador (no se vuelve a pedir)', async () => {
  srv = await startServer({});
  const r = await fetch(`${srv.url}/api/qr?text=hola`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control') || '', /max-age=86400/);
});

test('las pantallas del bingo cambian sin volver a cargar el QR', () => {
  assert.match(pub('app.js'), /const setKeepQr = \(el, html\) =>/);
  assert.match(pub('board-full.js'), /setKeepQr\(\$\('#fb'\), `\n\s+<header class="fb-top">/);
  assert.match(pub('bingo-gc.js'), /const html = `\n\s+<header class="gc-top">/);
  assert.match(pub('bingo-gc.js'), /setKeepQr\(\$\('#gc'\), html\);/);
  // la Lotería Enchilada (1 ene) arma igual, pero deja sus cartas quietas: también reutiliza el mismo QR (img.qr)
  assert.match(pub('bingo-gc.js'), /const lotKeep = \(el, html, keep\) => \{[\s\S]*?querySelectorAll\('img\.qr'\)/);
  assert.match(pub('pv.html'), /function putKeepQr\(el, html\)/);
  assert.match(pub('pv.html'), /putKeepQr\(view, o\);/);
});

test('pantalla fija en los celulares de la sala y de la sala light', () => {
  const app = pub('app.js');
  assert.match(app, /classList\.toggle\('cel-fija', screen === 'jugar' \|\| screen === 'l'\)/);
  assert.match(app, /document\.addEventListener\('touchmove', \(e\) => \{\s+if \(!on\(\) \|\| !e\.cancelable\) return;/);
  assert.match(pub('styles.css'), /html\.cel-fija body \{ touch-action: pan-x pan-y;/);
});

// Revisión del Gran Premio (19 dic): las tarjetas de los equipos no quedan debajo de los logos ni del QR de abajo
test('El Gran Premio: las tarjetas se achican para no meterse bajo los logos y el QR', () => {
  const ui = pub('carrera-ui.js');
  assert.match(ui, /const fitRiders = \(inf\) =>/);
  assert.match(ui, /fitBox\(inf\); fitHow\(inf\); fitRiders\(inf\); \}/);
});
