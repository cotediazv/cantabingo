// La inscripción de pilotos del Grand Prix, como la del Festival (Cote, 26 dic: «creo que la forma de inscripción para el Gran
// Premio sea igual que para el Festival de Karaoke»): el panel abre las inscripciones (con reloj, se cierran solas), la gente
// se anota desde el celular; con más anotados que pilotos se sortea entre los anotados (con la tómbola en pantalla); con menos,
// corren los anotados (2 o más); con menos de 2, se reabre la inscripción (desde el 1 ene ya no hay sorteo entre todos los de la
// sala; Cote: «Saca ese sorteo»). Quien dijo «No, gracias» queda fuera.
// «Quitar», «Cambiar» y 4/3/2 pilotos siguen. Las personas virtuales también se anotan.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');

test('Grand Prix: inscripción de pilotos como en El Festival (abrir, anotarse, sortear entre los anotados, menos de 5, menos de 2)', async () => {
  const srv = await startServer({ env: { CARRERA_INSC_MS: '1500' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const gente = {};
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'INES', 'JUAN']) gente[n] = (await srv.join(sid, n, 'PRUEBA')).token;
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    const call = (action, x = {}) => srv.admin.call('POST', '/api/carrera/host', { action, ...x });
    const anotar = (n, on) => srv.call('POST', '/api/carrera/vol', { sid, token: gente[n], ...(on === false ? { on: false } : {}) });
    const nuevo = async () => { await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } }); };

    // 1) más anotados que pilotos: se sortean los 5 entre los anotados, con la tómbola
    await nuevo();
    let st = await host('inscribir', { on: true });
    assert.equal(st.insc.open, true, 'las inscripciones se abren'); assert.ok(st.insc.until > st.now, 'con su reloj');
    const siete = ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI'];
    for (const n of siete) assert.equal((await anotar(n)).status, 200, `${n} se anota desde su celular`);
    st = await srv.admin.get('/api/carrera/host'); assert.equal(st.insc.n, 7, '7 anotados');
    await wait(2000); st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.insc.open, false, 'al agotarse el reloj, las inscripciones se cierran solas');
    assert.equal((await anotar('HUGO')).status, 409, 'con las inscripciones cerradas ya no se anota nadie');
    st = await host('riders');
    assert.equal(st.horses.length, 5, 'se sortean 5 pilotos');
    const nombres = st.horses.map((h) => h.name.split(' ')[0]);
    assert.ok(nombres.every((n) => siete.includes(n)), `solo entre los anotados: ${nombres.join(', ')}`);
    assert.ok(st.drawRoll && st.drawRoll.picks.length === 5 && st.drawRoll.pool.length === 7, 'la tómbola en pantalla, como en El Festival');
    // «Cambiar» y «Quitar» siguen; «Cambiar» toma primero a otro anotado
    const fuera = siete.filter((n) => !nombres.includes(n));
    st = await host('swap', { horse: 0 });
    assert.ok(fuera.includes(st.horses[0].name.split(' ')[0]), '«Cambiar» trae a un anotado que no había salido');
    st = await host('quitar', { horse: 4 }); assert.equal(st.horses.length, 4, '«Quitar» sigue');
    // con un lugar libre, «Reabrir inscripción»: al cerrarse, un inscrito lo llena solo (con la tómbola si sobran), sin tocar
    // a los demás (Cote, 26 dic: «Es que eso tiene que ser automático»; «Siempre que haya más inscritos de los que se necesitan
    // los cupos, tiene que haber un sorteo»)
    const cuatro = st.horses.map((h) => h.token);
    st = await host('inscribir', { on: true }); assert.equal(st.horses.length, 4, 'reabrir no cambia a los pilotos');
    st = await host('inscribir', { on: false }); assert.equal(st.horses.length, 5, 'al cerrar, el lugar libre se llena solo');
    assert.ok(st.horses[4].ok, 'y el nuevo queda confirmado al salir, sin «¿Quieres jugar?» (Cote por Duet, 27 dic)');
    assert.ok(cuatro.every((t) => st.horses.some((h) => h.token === t)), 'los 4 que estaban siguen');
    assert.ok(st.horses.every((h) => siete.includes(h.name.split(' ')[0])), 'el nuevo también es un anotado');

    // 2) «No, gracias» queda fuera (no vuelve a salir ni se puede anotar de nuevo)
    await nuevo(); await host('inscribir', { on: true });
    for (const n of ['ANA', 'BETO', 'CATA']) await anotar(n);
    st = await host('inscribir', { on: false }); assert.equal(st.insc.open, false, '«Cerrar» las inscripciones');
    st = await host('riders');
    assert.equal(st.horses.length, 3, 'menos anotados que pilotos: corren los 3 anotados');
    assert.ok(!st.drawRoll, 'sin sorteo: caben todos');
    const ana = st.horses.find((h) => h.name.startsWith('ANA'));
    await srv.call('POST', '/api/carrera/ok', { sid, token: gente.ANA, yes: false });
    st = await srv.admin.get('/api/carrera/host');
    assert.ok(!st.horses.some((h) => h.name.startsWith('ANA')), 'quien dijo «No, gracias» sale');
    assert.ok(ana, 'ANA había salido');

    // 3) menos de 2 anotados: no se sortea a nadie; tampoco entre todos los de la sala (Cote, 1 ene: «Saca ese sorteo»): se
    // reabre la inscripción y, con el segundo inscrito, corren los 2
    await nuevo(); await host('inscribir', { on: true }); await anotar('JUAN'); await host('inscribir', { on: false });
    let r = await call('riders'); assert.equal(r.status, 409, 'con 1 anotado no alcanza'); assert.match(r.body.error, /reabre la inscripción$/);
    r = await call('riders', { todos: 1 }); assert.equal(r.status, 409, 'el servidor ya no sortea entre todos los de la sala');
    assert.match(r.body.error, /Ya no se sortea entre todos los de la sala/);
    st = await srv.admin.get('/api/carrera/host'); assert.equal(st.horses.length, 0, 'nadie de la sala quedó de piloto');
    st = await host('inscribir', { on: true }); await anotar('INES'); st = await host('inscribir', { on: false });
    st = await host('riders'); assert.deepEqual(st.horses.map((h) => h.name.split(' ')[0]).sort(), ['INES', 'JUAN'], 'reabrir la inscripción: corren los 2 inscritos');

    // 4) sin abrir inscripciones, como antes
    await nuevo(); st = await host('riders'); assert.equal(st.horses.length, 5); assert.equal(st.insc, null);
  } finally { await srv.stop(); }
});

test('Grand Prix: las personas virtuales también se anotan mientras la inscripción está abierta', async () => {
  const srv = await startServer({ env: { CARRERA_INSC_MS: '30000' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 200 });
    await srv.admin.post('/api/sim/start', { sid, n: 120 });
    await srv.admin.post('/api/stage', { show: 'carrera' });
    await srv.admin.post('/api/carrera/host', { action: 'new' }); await srv.admin.post('/api/carrera/host', { action: 'cfg', cfg: { modo: 'gp', apuestaSeg: 0 } });
    await srv.admin.post('/api/carrera/host', { action: 'inscribir', on: true });
    let st = null;
    for (let i = 0; i < 50; i++) { await wait(500); st = await srv.admin.get('/api/carrera/host'); if (st.insc.n >= 3) break; }
    assert.ok(st.insc.n >= 3, `se anotaron ${st.insc.n} personas virtuales`);
  } finally { await srv.stop(); }
});

// Sin el sorteo entre todos los de la sala (Cote, 1 ene), la sala simulada tiene que poder seguir jugando: con pocas personas
// virtuales se inscriben siempre al menos 5 (los 5 autos), en los primeros segundos
test('Las 500 Millas: con pocas personas virtuales se inscriben al menos 5 y corren', async () => {
  const srv = await startServer({ env: { CARRERA_INSC_MS: '30000' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 20 });
    await srv.admin.post('/api/sim/start', { sid, n: 8 });
    await srv.admin.post('/api/stage', { show: 'carrera' });
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { modo: 'gp', apuestaSeg: 0 } });
    await host('inscribir', { on: true });
    let st = null;
    for (let i = 0; i < 40; i++) { await wait(500); st = await srv.admin.get('/api/carrera/host'); if (st.insc.n >= 5) break; }
    assert.ok(st.insc.n >= 5, `se inscribieron ${st.insc.n} de 8 personas virtuales`);
    await host('inscribir', { on: false });
    st = await host('riders'); assert.equal(st.horses.length, 5, 'corren los 5 autos, todos inscritos');
  } finally { await srv.stop(); }
});

test('la inscripción en el panel, en el modo animador y en /cc; los textos del celular en un solo lugar', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/carrera-ui.js'), 'utf8');
  const cc = fs.readFileSync(path.join(ROOT, 'public/cc.html'), 'utf8');
  // al juntar las ramas (26 dic): el título, la pregunta y el botón salen de window.INSC_TXT (app.js), el mismo lugar de El Rosko
  // y ¿Quién quiere ser ganador?; GP_INSC queda de respaldo
  assert.match(ui, /const IT = \(\) => window\.INSC_TXT \|\| \{\};\n {2}const GP_INSC = \{\n {4}titulo: \(\) => \{ const n = \/\^\(El\|Las\) \/\.test\(nm\(\)\) \? nm\(\) : `El \$\{nm\(\)\}`; return IT\(\)\.big \? IT\(\)\.big\(n\) : `¡Sube a jugar \$\{n\}!`; \},[^\n]*\n {4}get pregunta\(\) \{ return IT\(\)\.ask \|\| '¿Quieres participar en nuestro escenario\?'; \},[^\n]*\n {4}get boton\(\) \{ return IT\(\)\.btn \|\| 'Inscribirse'; \},/, 'los textos de Cote (26 dic), desde INSC_TXT');
  for (const x of ['¡Sube a jugar ', '¿Quieres participar en nuestro escenario?', "'Inscribirse'"]) assert.equal(ui.split(x).length - 1, 1, `«${x}» está una sola vez`);
  const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
  assert.match(app, /big: \(game\) => `¡Sube a jugar \$\{game\}!`/); assert.match(app, /ask: '¿Quieres participar en nuestro escenario\?'/); assert.match(app, /btn: 'Inscribirse'/);
  assert.match(ui, /<p class="pvote-ask"><b>\$\{esc\(GP_INSC\.titulo\(\)\)\}<\/b>\$\{esc\(GP_INSC\.pregunta\)\}<\/p>/, 'el título arriba y la pregunta debajo');
  assert.match(ui, /data-cr="inscribir" data-on="1">📲 Abrir inscripciones</, 'el panel abre las inscripciones (como en El Festival)');
  assert.match(ui, /🎲 Sortear los 5 pilotos \(\$\{n\} inscritos\)/); assert.match(ui, /🏎️ Corren los \$\{n\} inscritos/);
  // con menos de 2 inscritos, solo «📲 Reabrir inscripción», verde (Cote, 1 ene: «Saca ese sorteo»)
  assert.match(ui, /inscribieron menos de 2 personas'\}: reabre la inscripción\.<\/p><button class="primary big paso" data-cr="inscribir" data-on="1">📲 Reabrir inscripción<\/button>`;/);
  assert.match(cc, /'<p>Se inscribieron menos de 2 personas: reabre la inscripción\.<\/p>' \+ btn\('📲 Reabrir inscripción', 'crAct', d\('x', 'inscribir'\) \+ d\('on', '1'\), 'big primary paso'\);/);
  assert.doesNotMatch(ui + cc, /Sortear entre todos los de la sala|data-todos|body\.todos/, 'sin el sorteo entre todos los de la sala (panel, modo animador y /cc)');
  assert.match(ui, /el\.id = 'vroll';/, 'la misma tómbola del Festival');
  assert.match(cc, /btn\('📲 Abrir inscripciones', 'crAct', d\('x', 'inscribir'\) \+ d\('on', '1'\)/, '/cc: abrir inscripciones');
  assert.doesNotMatch(ui + cc, /🎲 Completar/, 'sin «Completar los lugares que faltan»: al cerrar la inscripción reabierta entran solos (Cote, 26 dic)');
});

test('Legibilidad del Grand Prix en vivo (consejo, 26 dic): torre grande, cartel en 2 líneas, GC sin tapar los logos, celular acostado, un solo «Para anunciar» y «Cerrar inscripciones» en el botón verde', () => {
  const fs2 = require('fs'); const path2 = require('path'); const R = path2.join(__dirname, '../..');
  const ui = fs2.readFileSync(path2.join(R, 'public/carrera-ui.js'), 'utf8');
  const css = fs2.readFileSync(path2.join(R, 'public/gp-vivo.css'), 'utf8');
  const cc = fs2.readFileSync(path2.join(R, 'public/cc.html'), 'utf8');
  assert.match(css, /#cr\.gps-comp \.cr-tvt \{ font-size: 3\.3em; width: 58em; \}/, 'la torre con letra 3,3 veces más grande');
  assert.match(ui, /const GPS_TORRE = window\.__gps \? 0\.74 : 0\.58 \* 3\.3;/, 'y su lugar en la composición (en /gps, igual)');
  assert.match(ui, /const tres = \(\) => !window\.__gps && el\.scrollHeight - pad > f \* 1\.12 \* 2\.6;/, 'el cartel rosado en 2 líneas como mucho');
  assert.match(css, /#crg\.gpm \.cr-in > \.crg-top \{ padding-right: calc\(var\(--crg-vmw, 0px\) \+ 2\.5vw\); \}/, 'GC: la fila de arriba termina antes de los logos');
  assert.match(ui, /box\.style\.setProperty\('--crg-vmw', v\)/, 'GC: mide el ancho de los logos');
  assert.match(css, /@media \(orientation: landscape\) and \(max-height: 520px\) \{\n {2}\.gpd \{ display: grid;/, 'celular acostado: el desafío entero');
  assert.match(ui, /window\.__gps \? top : top \+ 28/, 'celular del piloto: las diferencias bajo el «km/h»');
  assert.match(ui, /window\.annHtml\('La pole',/, 'un solo «Para anunciar»');
  assert.match(ui, /class="primary big paso" data-cr="inscribir" data-on="0">⏹ Cerrar inscripciones · <span data-crclock>/, 'panel: «Cerrar inscripciones» en el botón verde');
  assert.match(cc, /btn\('⏹ Cerrar inscripciones · '/, '/cc: lo mismo');
  assert.match(ui, /first\.phase === 'lobby' && !first\.horses\.length && !first\.insc\)/, 'abrir el panel con la inscripción abierta no borra a los inscritos');
});
