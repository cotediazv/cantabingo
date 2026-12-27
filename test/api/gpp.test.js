// /gpp: la prueba del celular del público del Grand Prix nuevo (Cote, 26 dic). Instancia aparte (gp-prueba-publico.js, gpp/,
// public/gppsim/): con la clave del moderador arma una carrera con 5 pilotos virtuales y Cote en el público; sin la clave, 401.
// No toca el juego de los locales ni /gps.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const ROOT = path.join(__dirname, '../..');

test('/gpp: con la clave arma la carrera (Cote en el público, 5 pilotos virtuales); sin la clave, 401', async () => {
  const srv = await startServer({ env: { GPP_PUBLICO: '6', GPP_PAUSA_MS: '60000' } });
  try {
    const pag = await srv.call('GET', '/gpp'); assert.equal(pag.status, 200, 'la página abre (el ingreso lo pide ella misma)');
    assert.match(String(pag.body), /gppsim\/carrera-ui\.js/); assert.match(String(pag.body), /gppsim\/gpp-ui\.js/);
    assert.equal((await srv.call('POST', '/gpp/api/gpp/start', {})).status, 401, 'sin la clave: 401');
    assert.equal((await srv.call('POST', '/gpp/api/carrera/host', { action: 'new' })).status, 401, 'el panel de /gpp, sin la clave: 401');
    const e = await srv.admin.post('/gpp/api/gpp/start');
    assert.ok(e.on && e.sid && e.token, 'con la clave: la carrera de prueba');
    const st = await srv.admin.get('/gpp/api/carrera/host');
    assert.equal(st.horses.length, 5, '5 pilotos'); assert.ok(st.horses.every((h) => h.token !== e.token), 'Cote no es piloto: está en el público');
    assert.equal(st.cfg.modo, 'gp');
    const pub = await srv.ok('GET', `/gpp/api/carrera?token=${e.token}`); assert.ok(pub.me && pub.me.team != null, 'Cote tiene equipo');
    // la sala de verdad no cambia
    const vivo = await srv.admin.get('/api/carrera/host'); assert.notEqual(vivo.sid, e.sid);
  } finally { await srv.stop(); }
});

test('/gpp usa sus propias copias (turbo automático, 50 puntos por desafío, pedal nuevo) y no las del juego de los locales', () => {
  const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const g = lee('gp-prueba-publico.js');
  assert.match(g, /require\('\.\/gpp\/carrera\.js'\)/); assert.match(g, /require\('\.\/gpp\/simulador\.js'\)/);
  const cj = lee('gpp/carrera.js'); assert.match(cj, /const GP_DES_LLENA = 3;/); assert.match(cj, /const GP_DES_PTS = 50;/); assert.doesNotMatch(cj, /app\.post\('\/api\/carrera\/turbo'/);
  const ui = lee('public/gppsim/carrera-ui.js'); assert.match(ui, /const GP_PEDAL = \{ frenoFondo: 0, neutroDesde: 22\.5, neutroHasta: 22\.5, aFondo: 45 \};/);
  assert.match(ui, /add\('\/gp3d\.js'/, 'el 3D del vivo (27 dic: el de /gpsim con «LAS 500 MILLAS» en el pasto)');
  assert.match(lee('server.js'), /require\('\.\/gp-prueba-publico\.js'\)\(\{ app,/);
});
