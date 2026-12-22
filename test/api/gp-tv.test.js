// Grand Prix: la transmisión del tablero como una televisión (Cote, 23 dic: «En el tablero quiero que se vea la pista
// completa. Desde arriba. Y dentro de la pista quiero que se vea la transmisión como una televisión. Y en esa transmisión,
// también al lado izquierdo, tiene que aparecer las posiciones como en la Fórmula 1, el número de vuelta, y la distancia en
// tiempo»). Se prueba: la torre F1 (VUELTA n/N, orden, diferencia con punto), el respaldo (menos de 10 cuadros por segundo
// durante 3 s apaga la transmisión), que el 3D va solo en el tablero (el GC queda sin 3D) y que la torre se arma con el
// estado real del servidor.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const UI = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../public/styles.css'), 'utf8');
const pure = () => {
  const a = UI.indexOf('  // GP TV (lo prueba'); const b = UI.indexOf('  // FIN GP TV');
  assert.ok(a > 0 && b > a, 'el bloque de la torre de la transmisión está en carrera-ui.js');
  // eslint-disable-next-line no-new-func
  return new Function(`${UI.slice(a, b)}; return { gpTvRows, gpTvHead, gpTvLento, gpTvFmt, GP_TV_BAJA, GP_TV_APAGA };`)();
};
const ST = {
  cfg: { vueltas: 3 },
  horses: [
    { horse: 0, hname: 'Equipo Rojo', color: '#e33' }, { horse: 1, hname: 'Equipo Celeste', color: '#3ae' }, { horse: 2, hname: 'Equipo Verde', color: '#3b5' },
  ],
  gp: { laps: 3, tab: [
    { h: 1, pos: 2, lap: 2, gap: 153, st: 'pista' }, { h: 0, pos: 1, lap: 2, gap: null, st: 'pista' }, { h: 2, pos: 3, lap: 2, gap: 1204, st: 'pista' },
  ] },
};

test('torre F1: VUELTA n/N, en orden, con número y color del equipo y la diferencia con punto', () => {
  const { gpTvRows, gpTvHead } = pure();
  assert.equal(gpTvHead(ST), 'VUELTA 2/3');
  const r = gpTvRows(ST);
  assert.deepEqual(r.map((x) => x.name), ['Equipo Rojo', 'Equipo Celeste', 'Equipo Verde']);
  assert.deepEqual(r.map((x) => x.gap), ['Líder', '+0.153', '+1.204']);
  assert.deepEqual(r.map((x) => x.num), [1, 2, 3]);
  assert.equal(r[1].color, '#3ae');
  // un adelantamiento: cambian los lugares en gp.tab y la torre se reordena
  const st2 = JSON.parse(JSON.stringify(ST)); st2.gp.tab[0].pos = 1; st2.gp.tab[0].gap = null; st2.gp.tab[1].pos = 2; st2.gp.tab[1].gap = 87;
  assert.deepEqual(gpTvRows(st2).map((x) => x.name), ['Equipo Celeste', 'Equipo Rojo', 'Equipo Verde']);
  assert.equal(gpTvRows(st2)[1].gap, '+0.087');
  // la meta
  const st3 = JSON.parse(JSON.stringify(ST)); st3.gp.tab[1].st = 'meta'; st3.gp.tab[1].lap = 3;
  assert.equal(gpTvHead(st3), '¡META!');
  assert.equal(gpTvRows(st3)[0].gap, 'Meta');
});

test('respaldo: baja la calidad tras 3 s seguidos bajo 10 cps y se apaga solo tras 8 s seguidos; un bajón pasajero no cuenta', () => {
  const { gpTvLento } = pure();
  const serie = (fps, ms, t0 = 0) => Array.from({ length: Math.floor((ms / 1000) * fps) + 1 }, (_, i) => t0 + (i * 1000) / fps);
  const fin = (a) => a[a.length - 1];
  const a30 = serie(30, 9000); assert.equal(gpTvLento(a30, fin(a30), 8), false);
  const a6 = serie(6, 9000); assert.equal(gpTvLento(a6, fin(a6), 3), true, 'baja la calidad'); assert.equal(gpTvLento(a6, fin(a6), 8), true, 'se apaga');
  const a6c = serie(6, 5000); assert.equal(gpTvLento(a6c, fin(a6c), 3), true); assert.equal(gpTvLento(a6c, fin(a6c), 8), false, 'a los 5 s todavía no se apaga');
  // 6 s lentos, 1 s bueno, 2 s lentos: no son 8 s seguidos
  const mix = serie(6, 6000).concat(serie(30, 1000, 6050)).concat(serie(6, 2000, 7100)); assert.equal(gpTvLento(mix, fin(mix), 8), false, 'un segundo bueno corta la cuenta');
  assert.equal(gpTvLento([], 9000, 8), false);
});

test('el 3D va solo en el tablero (el GC queda sin 3D), con respaldo y sin sintaxis nueva', () => {
  assert.match(UI, /if \(est\.st \|\| mode !== 'full' \|\| lite\) return;/, 'el estadio en 3D carga solo en el tablero (mode full)');
  assert.match(UI, /gpTvLento\(tvTs, t, GP_TV_BAJA\)\) \{ est\.baja = true; if \(est\.eng\.bajar\) est\.eng\.bajar\(\); \}/, 'primero baja la calidad');
  assert.match(UI, /gpTvLento\(tvTs, t, GP_TV_APAGA\)\) \{ tvOff\('lenta'\)/, 'y se apaga sola solo si sigue lenta');
  assert.match(UI, /const GP_TV_BAJA = 3; const GP_TV_APAGA = 8;/);
  assert.match(UI, /catch \(e\) \{ tvOff\(`error: /, 'si el 3D da error, el respaldo entra de inmediato');
  assert.match(UI, /webglcontextlost', \(\) => \{ tvOff\('sin WebGL'\)/, 'y si se pierde WebGL');
  assert.match(css, /#cr\.gp3dtv > \.cr-tv \{ display: block; \}/);
  const a = UI.indexOf('let tvEl = null;'); const b = UI.indexOf('// FIN GP TV');
  for (const bad of ['??', '?.', '||=', '&&=']) assert.ok(!UI.slice(a, b).includes(bad), `sin ${bad}`);
});

test('la torre se arma con el estado real del servidor en una carrera de 3 vueltas', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'frida', count: 10 });
    for (const n of ['ANA', 'BETO', 'CARLA', 'DANI', 'ELSA', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSE']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', vueltas: 3 } });
    let h = await host('riders'); for (const x of h.horses) h = await host('confirm', { horse: x.horse });
    await host('open'); await host('go', { forzar: 1 });
    let st = null;
    for (let i = 0; i < 40; i++) { st = await srv.ok('GET', '/api/carrera'); if (st.phase === 'race' && st.gp && st.gp.tab && st.gp.tab.length) break; await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(st.phase, 'race');
    const { gpTvRows, gpTvHead } = pure();
    assert.match(gpTvHead(st), /^VUELTA 1\/3$/);
    const rows = gpTvRows(st);
    assert.equal(rows.length, st.gp.tab.length);
    assert.equal(rows[0].gap, 'Líder');
    for (const r of rows.slice(1)) assert.match(r.gap, /^(\+\d+\.\d{3}|—|\+\d+ V)$/);
    for (const r of rows) assert.ok(r.name && r.color, 'nombre y color de cada equipo');
  } finally { await srv.stop(); }
});
