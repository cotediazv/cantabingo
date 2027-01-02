// Lotería Enchilada (orden de Cote, 2 ene, aprobada lámina por lámina): seis figuras (cartón lleno, las cuatro mitades y
// cualquier mitad) en el cartón 4x4; cada columna de menor a mayor; el ganador se detecta al salir la carta, el cartón se
// completa solo y a los 2 s aparece en todas las pantallas; con ganador, solo «Confirmar» o «Seguir jugando»; sin «Anda al
// público»; «Manual» siempre al menú de juegos. Solo con la temática mexicana: el bingo normal no cambia.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const LOTERIA = require('../../public/loteria-cartas.js');

const ROOT = path.join(__dirname, '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv;
before(async () => { srv = await startServer({ env: { MX_WIN_MS: '2000' } }); });
after(async () => { await srv.stop(); });

const host = (sid) => srv.admin.get(`/api/sessions/${sid}/host/state`);
async function sala(tematica, patterns = ['linea']) {
  const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 40, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const { id } = await srv.admin.post(`/api/projects/${p.id}/session`, { name: 'Tarde de juegos', theme: 'frida', patterns, ...(tematica ? { tematica } : {}) });
  return id;
}
const close = (sid) => srv.admin.post(`/api/sessions/${sid}/host/close`);

test('las seis figuras: nombres, casillas y «Te faltan N» según la figura', () => {
  assert.deepEqual(LOTERIA.ELEGIBLES, ['lleno', 'mitad-sup', 'mitad-inf', 'mitad-izq', 'mitad-der', 'mitad']);
  assert.deepEqual(LOTERIA.ELEGIBLES.map((id) => LOTERIA.figura(id).name), ['Cartón lleno', 'Mitad superior', 'Mitad inferior', 'Mitad izquierda', 'Mitad derecha', 'Cualquier mitad']);
  const m = (rows) => { let x = 0; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (rows[r][c] === 'X') x |= 1 << (r * 4 + c); return x; };
  const sup = m(['XXXX', 'XXXX', '....', '....']); const inf = m(['....', '....', 'XXXX', 'XXXX']);
  const izq = m(['XX..', 'XX..', 'XX..', 'XX..']); const der = m(['..XX', '..XX', '..XX', '..XX']);
  assert.ok(LOTERIA.completa('mitad-sup', sup)); assert.ok(!LOTERIA.completa('mitad-sup', inf));
  assert.ok(LOTERIA.completa('mitad-inf', inf)); assert.ok(!LOTERIA.completa('mitad-inf', sup));
  assert.ok(LOTERIA.completa('mitad-izq', izq)); assert.ok(!LOTERIA.completa('mitad-izq', der));
  assert.ok(LOTERIA.completa('mitad-der', der)); assert.ok(!LOTERIA.completa('mitad-der', izq));
  for (const h of [sup, inf, izq, der]) { assert.ok(LOTERIA.completa('mitad', h), 'cualquier mitad'); assert.ok(!LOTERIA.completa('lleno', h)); }
  assert.ok(!LOTERIA.completa('mitad', m(['XXX.', 'XXX.', '....', '....'])));
  assert.ok(LOTERIA.completa('lleno', 0xffff));
  assert.equal(LOTERIA.faltan('lleno', 0), 16);
  assert.equal(LOTERIA.faltan('mitad-sup', 0), 8);
  assert.equal(LOTERIA.faltan('mitad-sup', m(['XXX.', '....', '....', '....'])), 5);
  assert.equal(LOTERIA.faltan('mitad', m(['X...', 'X...', 'X...', 'XX..'])), 3, 'cualquier mitad: la más cercana (izquierda)');
  assert.equal(LOTERIA.elegible('marco'), 'lleno'); assert.equal(LOTERIA.elegible('mitad-der'), 'mitad-der');
  // el celular: «Te faltan N» sale de la figura elegida (la variante más avanzada) y, completa, «¡Figura completa!» en las mitades
  const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
  assert.match(app, /st\.patterns\[0\] === 'lleno' \? '¡Cartón lleno!' : '¡Figura completa!'/);
});

test('el servidor guarda la figura elegida (solo las seis) y la manda en el estado', async () => {
  const sid = await sala('mexicana');
  assert.deepEqual((await host(sid)).patterns, ['lleno'], 'parte en cartón lleno');
  for (const f of LOTERIA.ELEGIBLES) {
    await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: [f] });
    const st = await host(sid);
    assert.deepEqual(st.patterns, [f]);
    assert.deepEqual(st.mxFigura, { id: f, name: LOTERIA.figura(f).name });
    assert.equal(st.mxFiguras.length, 6);
  }
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['marco'] });
  assert.deepEqual((await host(sid)).patterns, ['lleno'], 'una figura que no es de las seis: cartón lleno');
  await srv.admin.post(`/api/sessions/${sid}/host/restart`, { patterns: ['mitad'] });
  assert.deepEqual((await host(sid)).patterns, ['mitad'], 'la ronda siguiente también elige figura');
  await close(sid);
});

test('cartón 4x4: cada columna (T, A, C, O) de menor a mayor, de arriba abajo', async () => {
  const sid = await sala('mexicana');
  const cols = LOTERIA.reparto();
  for (let k = 0; k < 12; k++) {
    const p = await srv.join(sid, `PERSONA${k}`, 'PRUEBA');
    const cells = p.cards[0].cells;
    for (let c = 0; c < 4; c++) {
      const col = [0, 1, 2, 3].map((r) => cells[r * 4 + c]);
      assert.deepEqual(col, [...col].sort((a, b) => a - b), `cartón ${k}, columna ${LOTERIA.COLUMNAS[c]}`);
      for (const v of col) assert.ok(cols[c].includes(v));
    }
  }
  await close(sid);
});

test('ganador: al salir la carta el cartón se completa solo; a los 2 s aparece; mientras tanto y con ganador no salen más cartas', async () => {
  const sid = await sala('mexicana');
  const p = await srv.join(sid, 'MARÍA JOSÉ', 'DÍAZ TAPIA');
  const cells = p.cards[0].cells; const cardNo = p.cards[0].no;
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['mitad-sup'] });
  await srv.admin.post('/api/stage', { show: 'bingo' });
  // sin «Anda al público» en la Lotería: 7 de la mitad de arriba más otras cartas, sin que pida bajar al público
  const otras = LOTERIA.activas().filter((v) => !cells.includes(v)).slice(0, 4);
  for (const v of [...cells.slice(0, 7), ...otras]) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  let st = await host(sid);
  assert.equal(st.drawn.length, 11);
  assert.equal(st.publico.due, false, 'sin «Anda al público» en la Lotería');
  assert.equal(st.results.length, 0);
  // la carta que completa la mitad de arriba: la persona no marcó nada
  const t0 = Date.now();
  await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: cells[7] });
  st = await host(sid);
  assert.equal(st.results.length, 0, 'todavía no aparece (2 s)');
  assert.equal(st.celebrate, false);
  assert.equal(st.mxWinPending, true);
  assert.ok(st.mxWinAt >= t0 + 1900 && st.mxWinAt <= t0 + 2600);
  assert.equal(st.mxGanador, null);
  const pend = await live.next((m) => m.drawn && m.drawn.length === 12);
  assert.deepEqual(pend.mxCompletos, [cardNo], 'el celular de ese cartón se completa al tiro');
  assert.equal(pend.results.length, 0);
  const sync = await srv.ok('POST', `/api/sessions/${sid}/sync`, { token: p.token });
  assert.deepEqual([...sync.marks[cardNo]].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7], 'el cartón se completó solo');
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, {})).status, 409, 'no salen más cartas');
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/confirmwin`)).status, 400, 'no se confirma antes de que aparezca');
  // a los 2 s: el ganador en todas las pantallas (llega solo por el flujo, sin otra acción)
  const shown = await live.next((m) => m.results && m.results.length === 1, 4000);
  assert.ok(Date.now() - t0 >= 1900, `apareció a los ${Date.now() - t0} ms`);
  assert.equal(shown.celebrate, true);
  assert.equal(shown.mxWinPending, false);
  assert.deepEqual(shown.mxGanador, { name: 'MARÍA JOSÉ DÍAZ TAPIA', cardNo, place: '', figura: 'Mitad superior', confirmed: false, tie: false });
  st = await host(sid);
  assert.equal(st.results[0].pattern, 'mitad-sup');
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, {})).status, 409, 'con ganador: solo Confirmar o Seguir jugando');
  // «Seguir jugando»: se vuelve a sacar carta
  await srv.admin.post(`/api/sessions/${sid}/host/keepplaying`);
  assert.equal((await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, {})).status, 200);
  await live.close();
  await close(sid);
});

test('«Confirmar ganador» tira la chaya y cierra la ronda; «Manual» lleva las pantallas a la sala de juegos', async () => {
  const sid = await sala('mexicana');
  const p = await srv.join(sid, 'ANA', 'PRUEBA');
  const cells = p.cards[0].cells;
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'bingo' }); // «Manual» → «Lotería Enchilada»
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['mitad'] });
  await srv.admin.post('/api/stage', { show: 'bingo' });
  for (const i of [0, 4, 8, 12, 1, 5, 9, 13]) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: cells[i] }); // la mitad izquierda
  await sleep(2200);
  const st = await host(sid);
  assert.equal(st.results.length, 1);
  assert.equal(st.mxGanador.figura, 'Cualquier mitad');
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  const fin = await host(sid);
  assert.equal(fin.winConfirmed, true);
  assert.equal(fin.mxGanador.confirmed, true);
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  assert.equal((await srv.admin.get('/api/stage')).show, 'qr', 'tablero, GC y público vuelven a la sala de juegos');
  await live.close();
  await close(sid);
});

test('celular del animador: «Escoge la forma de poner el juego», «Manual» siempre al menú «Juegos» y el ganador solo con Confirmar y Seguir', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'public/tema-mx-juego.css'), 'utf8');
  assert.match(app, /<h2 class="g-mx-tit" hidden>Escoge la forma de poner el juego<\/h2>/);
  assert.match(app, /<h2 class="g-mx-jue" hidden>Juegos<\/h2>/);
  assert.match(app, /store\.set\('mxManual', '1'\); location\.hash = '#\/juegos'/, 'desde otro panel (después de un ganador) va directo al menú');
  assert.match(app, /if \(navOpen === how && !mxMan\)/, '«Manual» no se pliega: siempre el menú');
  assert.match(app, /classList\.toggle\('mx-gan', temaMx\(st\) && pending > 0\)/);
  assert.match(css, /#host-bingo\.mx-gan #draws, html\.mx #host-bingo\.mx-gan #gen/);
  assert.match(app, /window\.LOTERIA\.ELEGIBLES\.map/, 'las seis figuras en el panel');
  assert.match(fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8'), /<link rel="stylesheet" href="tema-mx-juego\.css">/);
  // celular del público: ¡La tienes!, arrastrar (pointer: dedo y mouse) y la ventana del ganador
  assert.match(app, /'<b class="mx-latienes">¡La tienes!<\/b>'/);
  assert.match(app, /addEventListener\('pointerdown', dragDown\)/);
  assert.match(app, /<b>¡Felicidades!<\/b><span>Completaste el cartón<\/span><em>Anda al escenario con tu celular<\/em>/);
});

test('el bingo normal no cambia: su figura, el ganador al tiro, «Anda al público» y el estado sin claves nuevas', async () => {
  const sid = await sala('', ['linea']);
  const p = await srv.join(sid, 'ANA', 'PRUEBA');
  const cells = p.cards[0].cells;
  const live = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`);
  await live.next();
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['cruz'] });
  assert.deepEqual((await host(sid)).patterns, ['cruz']);
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
  await srv.admin.post('/api/stage', { show: 'bingo' });
  const row = [0, 1, 2, 3, 4].map((c) => cells[c]).filter((v) => v !== 0);
  for (const v of row) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  const st = await host(sid);
  assert.equal(st.results.length, 1, 'el ganador aparece al tiro (sin los 2 s)');
  for (const k of ['mxFigura', 'mxFiguras', 'mxWinPending', 'mxWinAt', 'mxGanador', 'mxCompletos', 'tematica']) assert.equal(st[k], undefined, k);
  await srv.admin.post(`/api/sessions/${sid}/host/keepplaying`);
  const otras = []; for (let v = 1; v <= 75 && otras.length < 3; v++) if (!cells.includes(v)) otras.push(v);
  for (const v of otras) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  const st2 = await host(sid);
  assert.equal(st2.drawn.length, row.length + otras.length);
  if (st2.drawn.length >= 8) assert.equal(st2.publico.due, true, '«Anda al público» sigue en el bingo normal');
  await live.close();
  await close(sid);
});
