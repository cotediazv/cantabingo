// El orden del Grand Prix en vivo (Cote, 26 dic: «Primero, tener tiempo para poder que todos configuren su equipo. Luego,
// una sesión de práctica. Luego, una clasificación. Y luego comienzan las carreras. Entre las carreras no hay más
// clasificaciones»). Con 5, 4, 3 y 2 pilotos: la configuración sin tiempo fijo, la práctica, UNA clasificación manejando
// (vuelta lanzada) y después la carrera que toca; entre las carreras no hay práctica ni clasificación: la parrilla de la
// siguiente es el orden de llegada de la anterior.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');

const PLAN = { 5: [1, 2, 3], 4: [2, 3], 3: [3], 2: [3] };

test('Grand Prix en vivo: configuración → práctica → una clasificación → las carreras, con 5, 4, 3 y 2 pilotos', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '400', CARRERA_CLAS_MAX_MS: '600', CARRERA_CLAS_TOPE_MS: '400' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const toks = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    const call = (action, x = {}) => srv.admin.call('POST', '/api/carrera/host', { action, ...x });
    for (const n of [5, 4, 3, 2]) {
      await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000 } });
      await host('inscribir', { on: true }); for (const t of toks.slice(0, n)) await srv.ok('POST', '/api/carrera/vol', { sid, token: t }); // n inscritos (Cote, 26 dic)
      let st = await host('riders'); assert.equal(st.horses.length, n);
      for (const h of st.horses) st = await host('confirm', { horse: h.horse });
      // 1) la configuración: sin tiempo fijo (nadie apura a los pilotos) y lo siguiente es la práctica
      st = await host('open');
      assert.equal(st.race, PLAN[n][0], `con ${n}: parte en la carrera ${PLAN[n][0]}`);
      assert.equal(st.phase, 'bets'); assert.ok(!st.betsUntil, `con ${n}: la configuración no tiene tiempo fijo`);
      assert.equal(st.gp.next, 'practica', `con ${n}: después de la configuración viene la práctica`);
      assert.equal((await call('go', { forzar: 1 })).status, 409, `con ${n}: no se larga sin práctica ni clasificación`);
      await wait(300); st = await srv.admin.get('/api/carrera/host');
      assert.equal(st.phase, 'bets', `con ${n}: la configuración espera (no pasa sola a la práctica)`);
      // 2) la práctica
      st = await host('practica', { forzar: 1 });
      assert.equal(st.gp.fase, 'practica', `con ${n}: la práctica`);
      for (let i = 0; i < 40 && (st.phase !== 'bets'); i++) { await wait(100); st = await srv.admin.get('/api/carrera/host'); }
      assert.equal(st.gp.next, 'clas', `con ${n}: después de la práctica viene la clasificación`);
      assert.equal((await call('go', { forzar: 1 })).status, 409, `con ${n}: sin clasificación no se larga`);
      // 3) la clasificación manejando (vuelta lanzada), una sola
      st = await host('clasif', { forzar: 1 });
      assert.equal(st.gp.fase, 'clas', `con ${n}: la clasificación es una vuelta lanzada (se maneja)`);
      st = await host('clasifstop');
      for (let i = 0; i < 40 && !(st.phase === 'bets' && st.gp.next === 'carrera'); i++) { await wait(100); st = await srv.admin.get('/api/carrera/host'); }
      assert.ok(st.gp.clas && st.gp.clas.order && st.gp.fase === 'parrilla', `con ${n}: la clasificación terminó y queda la parrilla`);
      assert.equal(st.gp.next, 'carrera', `con ${n}: después de la clasificación, la carrera`);
      assert.ok(st.horses.filter((h) => !h.out).every((h) => h.grid && h.grid.pos), `con ${n}: la parrilla sale de la clasificación`);
      // 4) las carreras; entre una y otra, sin práctica ni clasificación
      const seen = [];
      for (let k = 0; k < 4 && st.phase !== 'done'; k++) {
        if (k > 0) {
          st = await host('open');
          assert.equal(st.gp.next, 'carrera', `con ${n}: la carrera ${st.race} va sin práctica ni clasificación`);
          assert.equal((await call('clasif', { forzar: 1 })).status, 409, `con ${n}: entre las carreras no hay más clasificaciones`);
          assert.equal((await call('practica', { forzar: 1 })).status, 409, `con ${n}: entre las carreras no hay más práctica`);
          const prev = st.last.order.map((o) => o.horse).filter((h) => st.horses.some((x) => x.horse === h && !x.out));
          const grid = st.horses.filter((h) => !h.out).sort((a, b) => a.grid.pos - b.grid.pos).map((h) => h.horse);
          assert.deepEqual(grid, prev, `con ${n}: la parrilla de la carrera ${st.race} es el orden de llegada de la anterior`);
        }
        seen.push(st.race);
        st = await host('pista');
        const r = await host('go', { forzar: 1 }); assert.equal(r.phase, 'race', `con ${n}: larga la carrera ${r.race}`);
        await wait(Math.max(0, r.run.start - r.now) + 100);
        st = await host('stop');
      }
      assert.deepEqual(seen, PLAN[n], `con ${n}: se corren las carreras ${PLAN[n].join(', ')}`);
      assert.equal(st.phase, 'done', `con ${n}: termina con el podio`);
    }
  } finally { await srv.stop(); }
});

test('El orden en el panel, el animador y /cc: práctica, clasificación (vuelta lanzada) y «🏁 Iniciar carrera»', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/carrera-ui.js'), 'utf8');
  const cc = fs.readFileSync(path.join(ROOT, 'public/cc.html'), 'utf8');
  for (const [n, f] of [['carrera-ui.js', ui], ['cc.html', cc]]) {
    assert.match(f, /Práctica · 1 minuto/, `${n}: el botón de la práctica`);
    assert.match(f, /Clasificación · vuelta lanzada/, `${n}: la clasificación manejando`);
    assert.match(f, /🏁 Iniciar carrera/, `${n}: «Iniciar carrera»`);
    assert.doesNotMatch(f, /⏱ Clasificación · 1 minuto/, `${n}: ya no está el botón del minuto de toques`);
  }
});
