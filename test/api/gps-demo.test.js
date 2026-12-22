// /gps: «▶ INICIAR CARRERA DE PRUEBA» en el tablero y el GC (Cote, 22 dic: «poder iniciar una carrera y verla desde arriba.
// Lo mismo en el GC»). POST /gps/api/gps/demo: directo a la carrera con los 5 autos manejados por bots, hasta el podio, y se
// repite («🔁 OTRA») sin que se acumulen bots ni timers.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');

test('/gps demo: el botón está en el tablero y el GC (en una esquina, oculto en carrera), solo en /gps', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/gps-ui.js'), 'utf8');
  assert.match(ui, /▶ INICIAR CARRERA DE PRUEBA/); assert.match(ui, /🔁 OTRA/);
  assert.match(ui, /const dStop = gpsDemoBtn\(cls === 'obs'\);/, 'en las dos pantallas (tablero y GC)');
  assert.match(ui, /corre = e && \(e\.etapa === 'carrera'/, 'se oculta durante la carrera');
  assert.match(fs.readFileSync(path.join(ROOT, 'public/gpsim/gps.css'), 'utf8'), /\.gps-demo \{ position: fixed; right: /);
  for (const f of ['carrera.js', 'public/carrera-ui.js', 'server.js']) assert.ok(!/gps\/demo|INICIAR CARRERA DE PRUEBA/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), `${f} no tiene el demo`);
});

test('/gps demo: carrera con 5 bots hasta el podio, 3 veces seguidas, sin acumular bots ni timers', { timeout: 180000 }, async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '50', CARRERA_SEMAFORO_MS: '50', CARRERA_MIN_META: '10', GPS_PAUSA_MS: '400', GPS_PUBLICO: '10', GPS_DEMO_META: '45' } });
  try {
    assert.equal((await srv.call('POST', '/gps/api/gps/demo', {})).status, 401, 'sin clave no');
    let handles = null; // timers abiertos tras la 1.ª carrera
    for (let vez = 1; vez <= 3; vez++) {
      const e = await srv.admin.post('/gps/api/gps/demo');
      assert.equal(e.demo, true); assert.equal(e.etapa, 'carrera', `vez ${vez}: directo a la carrera`);
      const st = await srv.admin.get('/gps/api/carrera/host');
      assert.equal(st.phase, 'race'); assert.equal(st.horses.length, 5, '5 autos');
      assert.equal(st.horses.filter((h) => h.bot).length, 4, '4 pilotos virtuales y el auto de COTE con el bot del demo');
      const t0 = Date.now(); let fin = null;
      while (Date.now() - t0 < 50000) {
        const h = await srv.admin.get('/gps/api/carrera/host');
        if (h.phase === 'done') { fin = h; break; }
        await wait(300);
      }
      assert.ok(fin, `vez ${vez}: la carrera llegó a la meta`);
      assert.equal(fin.rstep, 'podio', 'el podio'); assert.equal(fin.last.order.length, 5, 'los 5 en el resultado');
      assert.ok(fin.last.order.some((o) => o.horse === st.horses.find((x) => !x.bot).horse), 'el auto de COTE también corre');
      const cote = fin.last.order.find((o) => o.name === 'COTE'); assert.ok(cote && cote.d > 40, `el bot del demo maneja el auto de COTE: ${JSON.stringify(cote)}`);
      const g = await srv.admin.get('/gps/api/gps'); assert.equal(g.etapa, 'final');
      // sin acumular: los mismos procesos abiertos (timers/sockets) que la vez anterior, ± un margen
      await wait(1500);
      const n = await srv.admin.get('/gps/api/gps/demo-n');
      assert.equal(n.bots, 4 + 10, 'los bots no se acumulan (4 pilotos y 10 del público)');
      if (handles == null) handles = n.timers; else assert.ok(n.timers <= handles + 4, `los timers no se acumulan: ${handles} → ${n.timers}`);
    }
  } finally { await srv.stop(); }
});

// Unión de la ronda 7: «🔁 VOLVER A JUGAR» (/api/gps/revancha) y la carrera de prueba conviven; la revancha apaga el demo
// (el auto de COTE lo vuelve a manejar su celular, no el bot del demo) y va directo a la parrilla
test('/gps demo: «VOLVER A JUGAR» después de una carrera de prueba apaga el demo', { timeout: 60000 }, async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '50', CARRERA_SEMAFORO_MS: '50', CARRERA_MIN_META: '10', GPS_PAUSA_MS: '400', GPS_PUBLICO: '10', GPS_DEMO_META: '45' } });
  try {
    const e = await srv.admin.post('/gps/api/gps/demo');
    assert.equal(e.demo, true); assert.equal((await srv.admin.get('/gps/api/gps/demo-n')).on, true);
    const r = await srv.admin.post('/gps/api/gps/revancha');
    assert.equal(r.demo, false, 'la revancha apaga el demo'); assert.equal(r.sid, e.sid, 'la misma sala');
    assert.equal(r.etapa, 'parrilla', 'directo a la parrilla');
    assert.equal((await srv.admin.get('/gps/api/gps/demo-n')).on, false);
    assert.equal((await srv.admin.get('/gps/api/gps')).demo, false);
  } finally { await srv.stop(); }
});
