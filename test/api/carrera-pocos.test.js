// El Grand Prix con menos pilotos (Cote, 26 dic): con 5, las 3 carreras de siempre (5 → 4 → 3, la última es la final);
// con 4 parte desde la segunda carrera («Carrera 2 de 3» y después la final); con 3, una sola carrera; con 2, también una
// sola. El botón verde «🏁 Iniciar …» es el que larga en todos los casos.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const ui = fs.readFileSync(path.join(ROOT, 'public/carrera-ui.js'), 'utf8');
const cc = fs.readFileSync(path.join(ROOT, 'public/cc.html'), 'utf8');

// Lo que se espera con cada número de pilotos: las carreras que se corren (su número dentro del formato de 5) y cuántos
// autos corren la final
const PLAN = { 5: { races: [1, 2, 3], final: 3 }, 4: { races: [2, 3], final: 3 }, 3: { races: [3], final: 3 }, 2: { races: [3], final: 2 } };

// Cote, 26 dic: los pilotos salen de la inscripción (sin botones «🎲 4/3/2 pilotos»); la cantidad es la de pilotos que hay
// cuando el animador abre la carrera. Se inscriben `n` personas desde el celular y corren esas `n`
const inscribir = async (srv, sid, tokens) => {
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('inscribir', { on: true });
  for (const t of tokens) await srv.ok('POST', '/api/carrera/vol', { sid, token: t });
  return host('inscribir', { on: false });
};

test('Grand Prix con 5, 4, 3 y 2 inscritos: desde qué carrera parte, cuántas se corren y la final', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '300', CARRERA_CLAS_MAX_MS: '500' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const toks = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    for (const n of [5, 4, 3, 2]) {
      const plan = PLAN[n];
      await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, tabla: '1,1 / 2,2 / 3,3' } });
      await inscribir(srv, sid, toks.slice(0, n));
      let st = await host('riders');
      assert.equal(st.horses.length, n, `con ${n} inscritos corren ${n} aunque haya 8 personas en la sala`);
      assert.deepEqual(st.horses.map((h) => h.token).sort(), toks.slice(0, n).sort(), 'solo los inscritos');
      assert.equal(st.first, plan.races[0], `con ${n}: parte en la carrera ${plan.races[0]}`);
      assert.equal(st.races, 3, 'el formato es siempre el de 5: 3 carreras');
      for (const h of st.horses) st = await host('confirm', { horse: h.horse });
      const seen = [];
      for (let i = 0; i < 5 && st.phase !== 'done'; i++) {
        st = await host('open');
        seen.push(st.race);
        // (Grand Prix sin tap, 26 dic: el público suma con sus desafíos, no por el lugar: sin puntos por lugar en el Grand Prix)
        if (i === 0) { // la práctica y la clasificación (vuelta lanzada) son antes de la primera carrera que se corre (aunque no sea la 1)
          st = await host('practica', { forzar: 1 }); assert.equal(st.gp.fase, 'practica', `con ${n}: hay práctica antes de la primera carrera`);
          st = await host('practicastop');
          st = await host('clasif', { forzar: 1 }); assert.equal(st.gp.fase, 'clas', `con ${n}: hay clasificación antes de la primera carrera`);
          st = await host('clasifstop');
          assert.equal(st.gp.next, 'carrera', 'la clasificación terminó');
        } else assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'clasif', forzar: 1 })).status, 409, 'desde la segunda que se corre, sin clasificación');
        st = await host('pista'); assert.equal(st.pista, true);
        const r = await host('go', { forzar: 1 }); assert.equal(r.phase, 'race', `con ${n}: «Iniciar» larga la carrera ${st.race}`);
        await wait(Math.max(0, r.run.start - r.now) + 100);
        st = await host('stop');
        // (sin tap, 26 dic: ya no hay ranking de baterías entre carreras; el público suma con sus desafíos)
      }
      assert.deepEqual(seen, plan.races, `con ${n}: se corren las carreras ${plan.races.join(', ')}`);
      assert.equal(st.phase, 'done', `con ${n}: termina con el podio final`);
      assert.equal(st.last.final, true, 'la última es la final');
      assert.equal(st.last.order.length, plan.final, `con ${n}: la final la corren ${plan.final}`);
      assert.ok(st.champion, 'hay piloto campeón');
    }
    // sin inscripción, el sorteo de siempre: 5 entre todos los de la sala; la cantidad no la elige el animador
    await host('new');
    assert.equal((await host('riders', { n: 2 })).horses.length, 5, 'sin inscripción son 5, aunque llegue una cantidad');
  } finally { await srv.stop(); }
});

test('Más inscritos que lugares: tómbola entre los inscritos conectados; «Reabrir inscripción» mantiene a los pilotos y completa los que faltan (Cote, 26 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const tok = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN', 'JOSÉ']) tok.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    // 3 inscritos: corren los 3
    await inscribir(srv, sid, tok.slice(0, 3));
    let st = await host('riders'); assert.equal(st.horses.length, 3);
    st = await host('confirm', { horse: 0 }); st = await host('confirm', { horse: 1 });
    const antes = st.horses.map((h) => ({ token: h.token, horse: h.horse, ok: h.ok }));
    // «Reabrir inscripción»: siguen los 3 pilotos; se inscriben 4 más (y un piloto que ya está, que no cuenta dos veces)
    st = await host('inscribir', { on: true }); assert.ok(st.insc.open); assert.equal(st.horses.length, 3, 'reabrir no borra a los pilotos');
    for (const t of tok.slice(3, 7).concat([tok[0]])) await srv.ok('POST', '/api/carrera/vol', { sid, token: t });
    // uno de los nuevos dice que no al salir sorteado: no vuelve a salir
    st = await host('inscribir', { on: false }); // al cerrarse, los nuevos entran solos (Cote, 26 dic: «Es que eso tiene que ser automático»)
    assert.equal(st.horses.length, 5, 'se completan solos los 2 lugares que faltan');
    for (const a of antes) { const h = st.horses.find((x) => x.token === a.token); assert.ok(h, 'los pilotos que estaban siguen'); assert.equal(h.horse, a.horse, 'en su mismo auto'); assert.equal(h.ok, a.ok, 'y con su confirmación'); }
    const nuevos = st.horses.filter((h) => !antes.some((a) => a.token === h.token));
    assert.ok(nuevos.every((h) => tok.slice(3, 7).includes(h.token)), 'los nuevos salen de los inscritos');
    assert.ok(st.drawRoll && st.drawRoll.pool.length === 4 && st.drawRoll.picks.length === 2, 'con más inscritos que lugares, la tómbola');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'inscribir', on: true })).status, 409, 'con 5 pilotos no se reabre');
    // «No, gracias»: entra otro inscrito en su lugar; si no queda ninguno, el lugar queda libre
    const no = nuevos[0].token;
    await srv.ok('POST', '/api/carrera/ok', { sid, token: no, yes: false });
    st = await srv.admin.get('/api/carrera/host');
    assert.ok(!st.horses.some((h) => h.token === no), 'el que dijo que no sale');
    assert.equal(st.horses.length, 5, 'entra otro inscrito');
    assert.ok(st.horses.every((h) => tok.slice(0, 7).includes(h.token)), 'nunca uno que no se inscribió');
    // los botones «🎲 4/3/2 pilotos» ya no están
    assert.doesNotMatch(ui, /data-cr="riders" data-n=/, 'panel sin botones de cantidad');
    assert.doesNotMatch(cc, /d\('n', ns\[/, '/cc sin botones de cantidad');
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'carrera.js'), 'utf8'), /okAt/, 'sin el sorteo con cantidad que dejaba a los confirmados');
  } finally { await srv.stop(); }
});

test('Con inscripción, «No, gracias» sin otro inscrito: los demás se quedan en su auto (como «Quitar») y con 1 piloto no se abre (consejo, 26 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const toks = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    await inscribir(srv, sid, toks.slice(0, 4));
    let st = await host('riders'); assert.equal(st.horses.length, 4);
    for (const h of st.horses) if (h.horse !== 1) st = await host('confirm', { horse: h.horse });
    const antes = st.horses.map((h) => ({ token: h.token, horse: h.horse }));
    const no = antes[1].token; // el Celeste dice que no y no queda otro inscrito
    await srv.ok('POST', '/api/carrera/ok', { sid, token: no, yes: false });
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.horses.length, 3, 'su lugar queda libre');
    for (const a of antes.filter((x) => x.token !== no)) {
      const h = st.horses.find((y) => y.token === a.token);
      assert.equal(h.horse, a.horse === 3 ? 1 : a.horse, 'cada uno sigue en su auto; solo el último pasa al hueco, como en «Quitar»');
      assert.equal(h.ok, true, 'y sigue confirmado');
    }
    // con un solo piloto: el mínimo es 2
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    await inscribir(srv, sid, toks.slice(0, 2));
    st = await host('riders'); assert.equal(st.horses.length, 2);
    await srv.ok('POST', '/api/carrera/ok', { sid, token: st.horses[1].token, yes: false });
    st = await srv.admin.get('/api/carrera/host'); assert.equal(st.horses.length, 1);
    await host('confirm', { horse: 0 });
    const r = await srv.admin.call('POST', '/api/carrera/host', { action: 'open' });
    assert.equal(r.status, 409); assert.match(JSON.stringify(r.body || r.data || r), /Falta al menos otro piloto: reabre la inscripción/);
  } finally { await srv.stop(); }
});

test('«✖ Quitar» a un piloto: con 5 confirmados se quita al Verde, quedan 4, la carrera abre en la 2 y nadie más cambia (consejo, 26 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const toks = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
    const antes = st.horses.map((h) => ({ token: h.token, horse: h.horse, ok: h.ok }));
    const verde = antes[2].token;
    st = await host('quitar', { horse: 2 });
    assert.equal(st.horses.length, 4, 'quedan 4 pilotos, sin sortear a nadie');
    assert.ok(!st.horses.some((h) => h.token === verde), 'el Verde salió');
    assert.deepEqual(st.horses.map((h) => h.horse), [0, 1, 2, 3], 'los autos siguen seguidos desde el Rojo');
    for (const x of antes.filter((a) => a.token !== verde)) {
      const h = st.horses.find((y) => y.token === x.token); assert.ok(h, 'nadie más sale');
      assert.equal(h.ok, true, 'siguen confirmados');
      assert.equal(h.horse, x.horse === 4 ? 2 : x.horse, 'conservan su equipo; solo el Morado pasa al lugar libre del Verde');
    }
    const pub = await srv.ok('GET', `/api/carrera?token=${encodeURIComponent(verde)}`);
    assert.ok(pub.me ? !pub.me.rider : true, 'el que salió ya no es piloto');
    assert.equal(st.first, 2, 'con 4, parte desde la segunda carrera');
    st = await host('open'); assert.equal(st.race, 2, 'la carrera abre en la 2'); assert.equal(st.races, 3);
    // no se baja de 2 pilotos
    await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
    await inscribir(srv, sid, toks.slice(0, 2)); st = await host('riders');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'quitar', horse: 0 })).status, 409, 'con 2 pilotos no se quita a nadie');
    await host('new'); await host('cfg', { cfg: { modo: 'gp' } }); await inscribir(srv, sid, toks.slice(0, 3));
    st = await host('riders'); st = await host('quitar', { horse: 0 }); assert.equal(st.horses.length, 2); assert.equal(st.first, 3, 'con 2, una sola carrera');
  } finally { await srv.stop(); }
});

test('El panel, el modo animador y /cc: sin botones de cantidad, abrir desde la carrera que toca e «Iniciar»', () => {
  assert.doesNotMatch(ui, /🎲 \$\{n\} pilotos/, 'sin botones «🎲 4/3/2 pilotos» en el panel (Cote, 26 dic)');
  assert.match(ui, /data-cr="open">▶ Abrir \$\{st\.first === st\.races \? 'la final' : `la carrera \$\{st\.first \|\| 1\}`\}/, 'abre la carrera con que parte (con 3 o 2, la final)');
  assert.match(ui, /G\.next === 'clas' \? '<button class="primary big paso" data-cr="clasif">/, 'la clasificación, antes de la primera que se corre (el servidor dice cuándo: `gp.next`)');
  assert.match(ui, /class="primary big paso" data-cr="go">🏁 Iniciar carrera</, '«Iniciar carrera», verde, con la clase paso y siempre con ese texto (Cote, 26 dic)');
  assert.doesNotMatch(cc, /' pilotos', 'crAct', d\('x', 'riders'\) \+ d\('n'/, '/cc: sin botones de cantidad');
  assert.match(ui, /data-cr="inscribir" data-on="1">📲 Reabrir inscripción</, '«Reabrir inscripción» en el panel');
  assert.match(cc, /btn\('📲 Reabrir inscripción'/, '«Reabrir inscripción» en /cc');
  assert.match(cc, /else if \(G\.next === 'clas'\) gp \+= btn\('⏱ Clasificación · vuelta lanzada'/, '/cc: la clasificación, antes de la primera que se corre');
  assert.match(cc, /btn\('🏁 Iniciar carrera'/, '/cc: «Iniciar carrera», siempre con ese texto (Cote, 26 dic)');
  assert.match(ui, /data-cr="quitar" data-h="\$\{h\.horse\}"[^>]*>✖ Quitar<\/button>/, '«✖ Quitar» en cada piloto del panel');
  assert.match(ui, /st\.horses\.length > 2 \? `<button type="button" class="small" data-cr="quitar"/, 'solo con más de 2 pilotos');
  assert.match(ui, /confirm\(`¿Quitar a \$\{b\.dataset\.nm\}\? \$\{lastModo === 'gp' \? 'Las 500 Millas' : 'El Gran Premio'\} queda con \$\{b\.dataset\.q\} pilotos\.`\)/, 'pide confirmación');
  assert.match(cc, /btn\('✖ Quitar a ' \+ h\(hs\[qi\]\.name\), 'crAct', d\('x', 'quitar'\)/, '/cc: «✖ Quitar»');
  assert.match(cc, /window\.confirm\('¿Quitar a ' \+ el\.getAttribute\('data-nm'\) \+ '\? Las 500 Millas queda con '/, '/cc: pide confirmación');
});

// Cote, 26 dic: un inscrito dice «No, gracias» y ya no quedan inscritos: «Puede volver a abrir la inscripción» y «con un botón
// reabrir la inscripción o comenzar el juego»: el panel, el modo animador y /cc muestran las dos opciones juntas
test('«No, gracias» sin más inscritos: reabrir la inscripción o comenzar con los pilotos que hay', async () => {
  const srv = await startServer();
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const toks = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI']) toks.push((await srv.join(sid, n, 'PRUEBA')).token);
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { modo: 'gp' } });
    await inscribir(srv, sid, toks.slice(0, 3));
    let st = await host('riders'); assert.equal(st.horses.length, 3);
    await srv.ok('POST', '/api/carrera/ok', { sid, token: toks[2], yes: false }); // dice «No, gracias»
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.horses.length, 2, 'no queda otro inscrito: corren los 2 que hay');
    assert.equal(st.insc.libres, 0, 'no quedan inscritos');
    for (const h of st.horses) await host('confirm', { horse: h.horse });
    // reabrir: siguen los 2 pilotos y se completa con un inscrito nuevo
    st = await host('inscribir', { on: true }); assert.equal(st.horses.length, 2, 'al reabrir, siguen los pilotos');
    await srv.ok('POST', '/api/carrera/vol', { sid, token: toks[3] });
    st = await host('inscribir', { on: false }); // al cerrarse, el inscrito nuevo entra solo (Cote, 26 dic: «Es que eso tiene que ser automático»)
    assert.equal(st.horses.length, 3, 'se completa solo con el inscrito nuevo');
    // o comenzar con los que hay
    for (const h of st.horses) await host('confirm', { horse: h.horse });
    st = await host('open'); assert.equal(st.phase, 'bets', 'el botón verde comienza con los pilotos que hay');
  } finally { await srv.stop(); }
});

test('«No, gracias» sin más inscritos, en el panel, el modo animador y /cc: las dos opciones juntas', () => {
  assert.match(ui, /No quedan inscritos: reabre la inscripción o comienza con/, 'el panel lo dice');
  assert.match(ui, /if \(hay < 2\) return `<p class="muted">No quedan inscritos: reabre la inscripción para completar los pilotos\.<\/p><button class="primary big paso" data-cr="inscribir" data-on="1">📲 Reabrir inscripción/, 'con 1 piloto, el verde es reabrir');
  assert.match(ui, /!\(st\.cfg\.modo === 'gp' && st\.horses\.length < 2\)/, 'con 1 piloto no se ofrece abrir la carrera');
  assert.match(cc, /No quedan inscritos: reabre la inscripción o comienza con los ' \+ hs\.length/, '/cc lo dice');
  assert.match(cc, /else if \(gpm && hs\.length < 2\) gp \+= '<p>No quedan inscritos[^\n]*btn\('📲 Reabrir inscripción', 'crAct', d\('x', 'inscribir'\) \+ d\('on', '1'\), 'big primary paso'\)/, '/cc: con 1 piloto, el verde es reabrir');
});
