// La física del Grand Prix (20 dic; Cote: «que de verdad se compita y no gane quien no mueve el teléfono», «que haya
// emoción de sobrepasar al siguiente… sensación realista», «aspirar más lejos»): la misma cuenta en el servidor y en el
// celular, el aspirado, el bloqueo, el choque y la largada.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const F = require('../../gp-fisica.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
const grab = (n) => { const i = ui.indexOf(`const ${n} = `); return ui.slice(i, ui.indexOf('\n  };', i) + 5); };
const C = { gpVmax: 16, gpAcel: 6, gpFreno: 12, gpRoce: 1.5 };

test('La física del celular del piloto es la misma del servidor (velocidad, curva y trazada)', () => {
  const code = ui.slice(ui.indexOf('// GP FISICA'), ui.indexOf('// FIN GP FISICA'));
  const L = new Function(`${code}; return { gpStepL, gpTrazadaL };`)();
  for (let i = 0; i < 300; i++) {
    const a = [Math.random() * 18, Math.random(), Math.random() < 0.3 ? Math.random() : 0, Math.random() < 0.1 ? 1 : 0, Math.random() * 1500, C, Math.random() < 0.5 ? 0.7 : 1.06, Math.random() < 0.2 ? Math.random() : 0];
    assert.deepEqual(L.gpStepL(...a), F.gpStep(...a));
    const lat = Math.random() * 2 - 1; const kk = Math.random(); assert.equal(L.gpTrazadaL(lat, kk), F.gpTrazada(lat, kk));
  }
  const geo = new Function(`${grab('geoFor')}${grab('laneRect')}${grab('pointAt')}; return (f) => pointAt(laneRect(geoFor(1600, 900, 'full'), 2), f);`)();
  let bad = 0; for (let i = 0; i < 2000; i++) { const f = (i + 0.5) / 2000; const a = geo(f); const b = geo(f + 1 / 2000); const turn = Math.abs(b.h - a.h) > 1e-6 && Math.abs(b.h - a.h) < 1; const k = F.gpCurva(f); if (turn && k < 0.4) bad++; if (!turn && Math.abs(b.h - a.h) < 1e-9 && k > 0.6) bad++; }
  assert.ok(bad < 20, `la curva del servidor es la de la pista dibujada (${bad} puntos distintos)`);
});

test('Sin batería el auto llega al 70 %; con batería al 100 %; el aspirado suma hasta 6 %; la curva a fondo aguanta un 65 %', () => {
  const top = (m) => { let v = 0; for (let i = 0; i < 300; i++) v = F.gpStep(v, 1, 0, 0, 100, C, m).v; return v; };
  assert.ok(Math.abs(top(0.7) - 11.2) < 0.3, `70 %: ${top(0.7)}`); assert.ok(Math.abs(top(1) - 16) < 0.3, `100 %: ${top(1)}`);
  assert.ok(top(0.7 * 1.06) > top(0.7) * 1.04, 'el aspirado');
  assert.ok(F.gpStep(16, 1, 0, 0, 1000, C, 0.7).v < 16 && F.gpStep(16, 1, 0, 0, 1000, C, 0.7).v > 12, 'se acaba la batería: baja de a poco, sin golpe');
  const grip = Number(/const GP_GRIP = ([\d.]+);/.exec(ui)[1]); const steer = Number(/const GP_STEER = ([\d.]+);/.exec(ui)[1]);
  const vc = grip * Math.sqrt(steer); assert.ok(vc > 0.62 && vc < 0.68, `la curva a fondo: ${Math.round(vc * 100)} % de la máxima`);
  assert.equal(F.gpRebufo(4, 0.2), 1); assert.equal(F.gpRebufo(18, 0.2), 0); assert.ok(F.gpRebufo(12, 0.2) > 0.4 && F.gpRebufo(12, 0.2) < 0.6); assert.equal(F.gpRebufo(4, 0.7), 0); assert.equal(F.gpRebufo(1, 0), 0);
  assert.ok(F.gpTrazada(-1, 1) > 1.05 && F.gpTrazada(1, 1) < 0.95 && F.gpTrazada(1, 0) === 1, 'por adentro en la curva avanza más');
});

test('En la pista: el que maneja le gana al que no; el de atrás aspira y no atraviesa al de adelante en su carril; chocar cuesta; salida en falso', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '600', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 12 });
    const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI']) ps.push(await srv.join(sid, n, 'PRUEBA'));
    const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000 } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const T = st.horses.map((h) => h.token); const [A, B, Cc, D, E] = T;
    await host('open'); st = await host('go');
    await wait(Math.max(0, st.run.start - st.now - 400));
    const fs1 = await srv.ok('POST', '/api/carrera/drive', { sid, token: D, th: 1, br: 0, hit: 0 }); assert.equal(fs1.fs, 1, 'aceleró antes de «¡YA!»: salida en falso');
    await wait(450);
    const drive = (t, o) => srv.ok('POST', '/api/carrera/drive', { sid, token: t, br: 0, hit: 0, ...o });
    let ra; let rb; let rc; let rd; let re;
    for (let i = 0; i < 12; i++) { ra = await drive(A, { th: 0.3, lat: 0 }); rb = await drive(B, { th: 1, lat: 0 }); rc = await drive(Cc, { th: 0, lat: 0.5 }); rd = await drive(D, { th: 1, lat: -0.5 }); re = await drive(E, { th: 1, lat: 0.98 }); await wait(100); }
    // desde el 20 dic la largada es en grilla de dos filas (bloque E): cada auto parte de su lugar (`adv`), así que se mide lo que avanzó
    const adv = {}; for (const h of st.horses) adv[h.token] = h.adv || 0; const av = (r, t) => Math.round((r.d - adv[t]) * 10) / 10;
    assert.ok(av(rd, D) < av(re, E) - 1, `la salida en falso: 1 s detenido (${av(rd, D)} vs ${av(re, E)})`); assert.ok(av(rb, B) > av(ra, A), 'B avanza más');
    assert.equal(av(rc, Cc), 0, 'el que no acelera (celular en neutro) no avanza');
    // B adelante en el mismo carril, A lo alcanza: A no lo atraviesa mientras siga en su carril
    // con la grilla (bloque E, 20 dic) A larga en la pole: primero B lo pasa por otro carril y se aleja, y después se prueba como antes
    for (let i = 0; i < 30 && !(rb && ra && rb.d > ra.d + 6); i++) { ra = await drive(A, { th: 0.2, lat: 0 }); rb = await drive(B, { th: 1, lat: -0.6 }); await wait(100); }
    assert.ok(rb.d > ra.d + 6, `B adelante (B ${rb.d}, A ${ra.d})`);
    for (let i = 0; i < 40; i++) { rb = await drive(B, { th: 0.15, lat: 0 }); ra = await drive(A, { th: 1, lat: 0 }); await wait(100); }
    assert.ok(ra.d < rb.d, `A queda detrás de B (A ${ra.d}, B ${rb.d})`);
    assert.ok(ra.dk > 0.3, `detrás de otro, aspira: ${ra.dk}`);
    // A sale al lado y lo pasa
    for (let i = 0; i < 40; i++) { rb = await drive(B, { th: 0.15, lat: 0 }); ra = await drive(A, { th: 1, lat: 0.5 }); await wait(100); }
    assert.ok(ra.d > rb.d + 1, `por el lado lo pasa (A ${ra.d}, B ${rb.d})`);
    // chocar contra el muro: pierde el 40 % y 0,4 s sin acelerador
    const v0 = (await drive(A, { th: 1, lat: 0.5 })).v; const hit = await drive(A, { th: 1, lat: 1, hit: 1 }); assert.ok(hit.v < v0 * 0.65, `el choque: ${v0} → ${hit.v}`); assert.equal(hit.nt, 1, 'sin acelerador un momento');
    for (const c of conns) await c.close();
  } finally { await srv.stop(); }
});
