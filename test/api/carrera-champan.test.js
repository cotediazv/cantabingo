// El Gran Premio clásico (de toques): el champán con fuegos artificiales, serpentinas y chaya (Cote por Duet, 20 dic: «a las
// personas ganadoras les regalo un champán… tiene que aparecer fuegos artificiales y serpentinas y chaya»), los puntos y las
// estrellas de cada equipo en la tele, y los equipos sin los celulares que ya se fueron («No pueden haber equipos con favoritismo»)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('carrera clásica: champán en el podio de cada carrera y en el final', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '50', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'frida' });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    assert.notEqual(st.cfg.modo, 'gp', 'modo clásico de toques');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'fuegos' })).status, 409, 'no antes del podio');
    await host('open'); const r = await host('go'); await wait(Math.max(0, r.run.start - r.now) + 100); st = await host('stop');
    assert.equal(st.phase, 'result');
    const fx0 = st.fx || 0; st = await host('fuegos'); assert.ok(st.fx > fx0, 'la marca del champán para las pantallas');
    assert.ok(Array.isArray(st.last.row) && st.last.order.every((o) => typeof o.stars === 'number'), 'la tele tiene los puntos y las estrellas de cada equipo');
  } finally { await srv.stop(); }
});

test('carrera clásica: la tele muestra los puntos y las estrellas de cada equipo, y el champán sale en todos los modos', () => {
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /class="cr-gana"><b>\+\$\{p\} puntos<\/b>/, 'puntos de cada equipo en el podio de la tele');
  assert.match(ui, /⭐ \$\{x\.stars \|\| 0\}/, 'estrellas de cada equipo en el podio de la tele');
  assert.match(ui, /data-cr="publico">🎉 Mostrar al ganador del público<\/button>\$\{FUEGOS\}/, 'botón del champán en el podio final clásico');
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  assert.match(cc, /Champán: fuegos artificiales, serpentinas y chaya/);
  const srv = fs.readFileSync(path.join(__dirname, '../../carrera.js'), 'utf8');
  assert.match(srv, /const on = onlineSet\(\); const sup = \{\}; for \(const \[t, h\] of Object\.entries\(s\.team\)\) if \(on\.has\(t\)/, 'el equipo de la carrera solo con los conectados');
});
