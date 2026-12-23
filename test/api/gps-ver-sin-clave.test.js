// /gps: ver no pide clave (Cote, 22 dic: en su tele «/gps?tablero=1#/gps-tablero» le pedía iniciar sesión; es simulación).
// Sin clave se leen el estado, la carrera y los avisos (sin la ficha del piloto); todo lo que cambia algo sigue con la
// clave del moderador, y el piloto (#/gps) sigue pidiendo el ingreso. El botón «▶ INICIAR CARRERA DE PRUEBA» sale solo con sesión.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

test('/gps: el tablero y el GC se ven sin clave, y sin clave no se cambia nada', async () => {
  const srv = await startServer({ env: { GPS_PAUSA_MS: '400', GPS_PUBLICO: '5' } });
  try {
    await srv.admin.post('/gps/api/gps/start');
    const ver = await srv.call('GET', '/gps/api/gps');
    assert.equal(ver.status, 200, 'el estado se lee sin clave');
    assert.equal(ver.body.admin, false); assert.equal(ver.body.token, undefined, 'sin la ficha del piloto'); assert.equal(ver.body.sid, undefined);
    const yo = await srv.admin.get('/gps/api/gps'); assert.equal(yo.admin, true); assert.ok(yo.token, 'con clave, la ficha del piloto');
    for (const u of ['/gps/api/carrera', '/gps/api/stage', '/gps/api/sim', '/gps/api/carrera/telemetria']) assert.equal((await srv.call('GET', u)).status, 200, `${u} sin clave`);
    const sse = await fetch(`${srv.url}/gps/api/live`); assert.equal(sse.status, 200, 'los avisos sin clave'); try { await sse.body.cancel(); } catch (e) { /* listo */ }
    for (const u of ['/gps/api/gps/demo', '/gps/api/gps/start', '/gps/api/gps/otra', '/gps/api/gps/siguiente', '/gps/api/gps/revancha', '/gps/api/carrera/host', '/gps/api/sim/start', '/gps/api/sim/vista']) {
      assert.equal((await srv.call('POST', u, {})).status, 401, `POST ${u} sin clave: no`);
    }
    for (const u of ['/gps/api/carrera/host', '/gps/api/gps/demo-n', '/gps/api/sim/protagonista']) assert.equal((await srv.call('GET', u)).status, 401, `GET ${u} sin clave: no`);
  } finally { await srv.stop(); }
});

test('/gps: sin sesión no sale el botón de iniciar, y el piloto pide el ingreso', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gps-ui.js'), 'utf8');
  assert.match(ui, /const h = !e \|\| !e\.admin \|\| corre/);
  assert.match(ui, /if \(e && e\.admin === false\) \{ const er = new Error\('Inicia sesión como moderador'\); er\.status = 401; throw er; \}/);
});
