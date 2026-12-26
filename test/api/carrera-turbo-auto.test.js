// Grand Prix en vivo, turbo automático y puntaje del público (Cote, 26 dic):
// «El turbo no se puede apretar en un botón porque el piloto no tiene cómo apretar la pantalla. Por ende, cada vez que alguien
// consigue enviar turbo, se le aplica inmediatamente al piloto»; «una especie de batería que tienen que ir llenando, que a lo
// mejor con 3 desafíos completados se completa una batería y se le envía el turbo»; «cada desafío vale 50 puntos» y «se tiene
// que sumar a los puntos que le da su escudería, su equipo».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const ENV = { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '400', CARRERA_CLAS_MAX_MS: '600', CARRERA_CLAS_TOPE_MS: '400',
  CARRERA_DES_ORDEN: 'rueda,curva,marcha,conos,bandera,semaforo', CARRERA_DES_CICLO_MS: '700', CARRERA_DES_ANTES_MS: '100', CARRERA_DES_VENTANA_MS: '450' };

// Hasta la carrera: 5 pilotos inscritos, práctica, clasificación y largada (sin que nadie juegue los desafíos de la práctica)
const hastaLaCarrera = async (srv) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IRMA', 'JUAN']) ps.push(await srv.join(sid, n, 'PRUEBA'));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  const get = () => srv.admin.get('/api/carrera/host');
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, topeSeg: 120 } });
  await host('inscribir', { on: true }); for (const p of ps.slice(0, 5)) await srv.ok('POST', '/api/carrera/vol', { sid, token: p.token });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  await host('open'); st = await host('practica', { forzar: 1 });
  for (let i = 0; i < 40 && st.phase !== 'bets'; i++) { await wait(100); st = await get(); }
  await host('clasif', { forzar: 1 }); st = await host('clasifstop');
  for (let i = 0; i < 40 && !(st.phase === 'bets' && st.gp.next === 'carrera'); i++) { await wait(100); st = await get(); }
  st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50);
  const pil = st.horses.map((h) => h.token); const pub = ps.filter((p) => !pil.includes(p.token));
  return { sid, host, get, pub };
};
// Espera el próximo desafío de la carrera y, si `envios` trae algo, lo manda desde esos celulares
const juega = async (srv, sid, get, prevN, envios) => {
  let st = await get();
  for (let i = 0; i < 60 && !(st.gp.des && st.gp.des.n > prevN && st.now >= st.gp.des.at); i++) { await wait(50); st = await get(); }
  const d = st.gp.des; assert.ok(d && d.n > prevN, 'sale un desafío nuevo');
  const out = []; for (const [p, pts, ms] of envios) out.push(await srv.ok('POST', '/api/carrera/des', { sid, token: p.token, n: d.n, pts, ms }));
  for (let i = 0; i < 40; i++) { await wait(50); st = await get(); if (!st.gp.des || st.gp.des.n !== d.n || (st.gp.desR && st.gp.desR.n === d.n)) break; }
  await wait(400); // el cierre y el tick del turbo (cada 250 ms)
  return { n: d.n, out, st: await get() };
};

test('turbo automático: 3 desafíos completados (con cualquier puntaje) llenan la batería, el turbo sale solo y la batería vuelve a 0; 2 no', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const { sid, get, pub } = await hastaLaCarrera(srv);
    const p = pub[0];
    let r = await juega(srv, sid, get, 0, [[p, 12]]); const h = r.out[0].h; assert.ok(h != null, 'la persona tiene equipo');
    const nm = r.st.horses.find((x) => x.horse === h).hname.replace(/^Equipo /, '');
    assert.equal(r.st.gp.bat[h], 33, '1 desafío completado (12 puntos): un tercio de la batería');
    assert.equal(r.st.gp.desR.car[h], 33);
    r = await juega(srv, sid, get, r.n, [[p, 5]]);
    assert.equal(r.st.gp.bat[h], 67, '2 completados: dos tercios');
    assert.ok(!(r.st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'con 2 no hay turbo');
    r = await juega(srv, sid, get, r.n, []); // nadie de su equipo lo completa: no carga
    assert.equal(r.st.gp.bat[h], 67, 'un desafío que su público no completó no carga');
    r = await juega(srv, sid, get, r.n, [[p, 40]]);
    assert.ok((r.st.gp.tev || []).some((e) => e.h === h && e.k === 'turbo'), 'con el 3.º completado, el turbo sale solo');
    assert.equal(r.st.gp.bat[h], 0, 'y la batería vuelve a 0');
    assert.equal(r.st.run.say.text, `Batería llena: ¡turbo para ${nm}!`, 'el aviso de la tele y el GC');
    // el turbo de cada auto se ve en la tabla del Grand Prix (encendido)
    const row = r.st.gp.tab.find((x) => x.h === h); assert.ok(row && row.tur && row.tur.on, 'el auto va con turbo');
    // el piloto ya no lo pide: no hay gesto ni botón
    assert.equal((await srv.admin.call("POST", "/api/carrera/turbo", { sid, token: p.token, dt: 50, hold: 200 })).status, 404, 'sin la ruta del turbo a pedido');
  } finally { await srv.stop(); }
});

test('puntaje del público: 50 por desafío completado (la reacción adivinada no cuenta) más los puntos de su equipo en cada carrera', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp', CARRERA_DES_ORDEN: 'semaforo,rueda,curva,marcha,conos,bandera' } });
  try {
    const { sid, host, get, pub } = await hastaLaCarrera(srv);
    const [a, b] = pub;
    let r = await juega(srv, sid, get, 0, [[a, 80, 300], [b, 90, 50]]); // b adivinó (menos de 100 ms): 0 y no cuenta
    let me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
    assert.equal(me.pts, 50, 'un desafío completado: 50 puntos'); assert.equal(me.desN, 1);
    const mb = (await srv.ok('GET', `/api/carrera?token=${b.token}`)).me; assert.equal(mb.pts, 0, 'la reacción adivinada vale 0 y no cuenta');
    r = await juega(srv, sid, get, r.n, [[a, 3]]);
    me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
    assert.equal(me.pts, 100, 'cada desafío vale 50, sin importar su puntaje (ya no los 8 mejores)');
    // los puntos del equipo al terminar la carrera (1.º 400, 2.º 250, 3.º 100), sumados
    await host('stop').catch(() => null); let st = await get();
    for (let i = 0; i < 40 && st.phase === 'race'; i++) { await wait(100); st = await get(); }
    if (st.last) {
      const pl = st.last.order.findIndex((o) => o.horse === me.team); const eq = [400, 250, 100][pl] || 0;
      me = (await srv.ok('GET', `/api/carrera?token=${a.token}`)).me;
      assert.equal(me.pts, 100 + eq, `50 × 2 desafíos + ${eq} de su equipo (llegó ${pl + 1}.º)`);
    }
  } finally { await srv.stop(); }
});

test('en vivo, sin gesto de los dos pulgares, sin turbo de prueba ni «perdido»/«perfecto»; /gps no cambia', () => {
  const cj = lee('carrera.js'); const ui = lee('public/carrera-ui.js');
  assert.doesNotMatch(cj, /app\.post\('\/api\/carrera\/turbo'/); assert.doesNotMatch(cj, /turboPide/); assert.doesNotMatch(cj, /PRUEBA_MS/);
  assert.match(cj, /const GP_DES_LLENA = 3;/); assert.match(cj, /const GP_DES_PTS = 50;/);
  assert.doesNotMatch(ui, /carrera\/turbo/); assert.doesNotMatch(ui, /los dos pulgares'/); assert.doesNotMatch(ui, /TURBO LISTO/);
  assert.doesNotMatch(ui, /puede usar el (<b>)?turbo/i); assert.doesNotMatch(ui, /8 mejores desafíos<\/small>/);
  // /gps sigue con lo suyo
  assert.match(lee('gps/gp-sintap.js'), /const DES_PCT = 25;/); assert.match(lee('public/gpsim/carrera-ui.js'), /carrera\/turbo/);
});

// El pedal en vivo (Cote, 26 dic: «90 freno al 100 / 67,5 neutro / 45 acelerador al 100»; «justo en 67,5»): en la escala de
// GP_PEDAL (0 = parado) es 0° freno al 100 %, 22,5° neutro y 45° acelerador al 100 %, lineal entre medio; /gps no cambia
test('pedal en vivo: a 90° (parado) freno al 100 %, a 67,5° neutro, a 45° acelerador al 100 %; lineal y sin margen de neutro', () => {
  const ui = lee('public/carrera-ui.js');
  const src = ui.slice(ui.indexOf('// VOLANTE GP'), ui.indexOf('// FIN VOLANTE GP'));
  const { gpPedalDe } = new Function(`${src}; return { gpPedalDe };`)();
  const en = (desdeParado) => gpPedalDe((desdeParado * Math.PI) / 180);
  assert.deepEqual(en(0), { th: 0, br: 1 }, '90° (vertical): freno al 100 %');
  assert.deepEqual(en(22.5), { th: 0, br: 0 }, '67,5°: neutro');
  assert.deepEqual(en(45), { th: 1, br: 0 }, '45°: acelerador al 100 %');
  assert.ok(Math.abs(en(11.25).br - 0.5) < 0.01 && en(11.25).th === 0, 'lineal: a medio camino, freno al 50 %');
  assert.ok(Math.abs(en(33.75).th - 0.5) < 0.01 && en(33.75).br === 0, 'lineal: a medio camino, acelerador al 50 %');
  assert.ok(en(22.6).th > 0 && en(22.4).br > 0, 'sin margen: pasa por 0 justo en 22,5°');
  assert.deepEqual(en(-20), { th: 0, br: 1 }, 'pasado la vertical sigue el freno al 100 %');
  assert.deepEqual(en(70), { th: 1, br: 0 }, 'más allá de 45° sigue el acelerador al 100 %');
  assert.match(lee('public/gpsim/carrera-ui.js'), /const GP_PEDAL = \{ frenoFondo: -15, neutroDesde: 10, neutroHasta: 20, aFondo: 45 \};/, '/gps no cambia');
});

test('la lámina «Así se juega» del Grand Prix en vivo: el texto de Cote (26 dic) y el logo abajo a la izquierda', () => {
  const ui = lee('public/carrera-ui.js'); const css = lee('public/gp-vivo.css');
  for (const t of ['Suben <b>5 voluntarios del público</b> al escenario. Cada uno representa <b>un color de equipo</b>.',
    'Cada piloto maneja con su celular <b>como volante</b>, a pantalla completa. A 90 grados: <b>freno al 100 %</b>. A 67,5: <b>neutro</b>. A 45: <b>acelerador al 100 %</b>.',
    'Son <b>tres carreras</b>. En las dos primeras <b>se elimina el último</b>. La final la corren <b>tres pilotos</b>.',
    'Habrá <b>sesión de práctica</b> para aclimatarse, y una <b>clasificación</b> para determinar en qué posiciones van a largar.',
    'En tu celular salen <b>desafíos cortos</b> (4 segundos). Cada uno <b>carga la batería</b> de tu piloto: con <b>3 completados</b> se llena y recibe el <b>TURBO</b> de inmediato.',
    'Cada desafío vale <b>50 puntos</b> y se suma a los puntos que te da tu equipo. Gana quien junte <b>más</b>.']) assert.ok(ui.includes(t), t);
  assert.match(css, /body\.cr-lobby-on\.cr-on \.venue-mark\.vm-full \{ left: 1\.5vw; right: auto;/);
});

test('el podio final del tablero: solo los escalones, sin la lista que repetía a los tres ni el segundo «Podio»', () => {
  const ui = lee('public/carrera-ui.js');
  assert.match(ui, /if \(l\.final\) return `<div class="gpr fin">\$\{pod\}<\/div>`;/);
});
