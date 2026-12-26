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

test('Grand Prix con 5, 4, 3 y 2 pilotos: desde qué carrera parte, cuántas se corren y la final', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_PRACT_MS: '300', CARRERA_CLAS_MAX_MS: '500' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    for (const n of [5, 4, 3, 2]) {
      const plan = PLAN[n];
      await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, tabla: '1,1 / 2,2 / 3,3' } });
      let st = await host('riders', { n });
      assert.equal(st.horses.length, n, `con ${n}: se sortean ${n} pilotos aunque haya 8 personas en la sala`);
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
    // 1 piloto o más de 5: no
    await host('new');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'riders', n: 1 })).status, 400);
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'riders', n: 6 })).status, 400);
    assert.equal((await host('riders')).horses.length, 5, 'sin decir cuántos, son 5 como siempre');
  } finally { await srv.stop(); }
});

test('Sortear de nuevo con menos: quedan los confirmados, sale el que se fue y no vuelve quien dijo «No, gracias» (consejo, 26 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    const tok = {}; const names = ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IVÁN'];
    for (const n of names) tok[(await srv.join(sid, n, 'PRUEBA')).token] = n;
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    const verCel = (t) => srv.ok('GET', `/api/carrera?token=${encodeURIComponent(t)}`); // el celular abierto: cuenta como conectado
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    let st = await host('riders', { n: 5 }); assert.equal(st.horses.length, 5);
    // uno dice «No, gracias»: entra otro en su lugar, y el que dijo que no queda en la lista
    const no = st.horses[4].token;
    await srv.ok('POST', '/api/carrera/ok', { sid, token: no, yes: false });
    st = await srv.admin.get('/api/carrera/host');
    assert.ok(!st.horses.some((h) => h.token === no), 'el que dijo que no sale');
    // los 5 confirman en su celular, en orden (Rojo primero … Morado último), y tienen el celular abierto
    for (const h of st.horses) { await verCel(h.token); await srv.ok('POST', '/api/carrera/ok', { sid, token: h.token, yes: true }); await wait(5); }
    st = await srv.admin.get('/api/carrera/host'); assert.ok(st.horses.every((h) => h.ok));
    const antes = st.horses.map((h) => ({ token: h.token, horse: h.horse }));
    // el Verde (asiento 2) se va: su celular deja de leer el juego (pasan los 20 s de conectado); los demás siguen
    const ido = antes[2].token; const quedan = antes.filter((x) => x.token !== ido);
    const t0 = Date.now(); while (Date.now() - t0 < 20500) { for (const x of quedan) await verCel(x.token); await wait(2000); }
    st = await host('riders', { n: 4 });
    assert.equal(st.horses.length, 4, 'quedan 4 pilotos');
    assert.deepEqual(st.horses.map((h) => h.token).sort(), quedan.map((x) => x.token).sort(), 'quedan los 4 que confirmaron y siguen; sale solo el que se fue');
    assert.ok(st.horses.every((h) => h.ok), 'siguen confirmados: no hay que confirmar de nuevo');
    for (const x of quedan.filter((q) => q.horse < 4)) assert.equal(st.horses.find((h) => h.token === x.token).horse, x.horse, 'los que caben conservan su equipo');
    assert.equal(st.horses.find((h) => h.token === antes[4].token).horse, 2, 'el Morado pasa al lugar libre (el Verde)');
    // con más de los que siguen: se completa sorteando, nunca con quien dijo «No, gracias»
    for (let i = 0; i < 4; i++) {
      st = await host('riders', { n: 5 });
      assert.equal(st.horses.length, 5);
      assert.ok(!st.horses.some((h) => h.token === no), 'quien dijo «No, gracias» no vuelve a salir');
      assert.equal(st.horses.filter((h) => h.ok).length, 4, 'los 4 confirmados siguen');
      for (const x of quedan) await verCel(x.token);
    }
    // con menos confirmados que los que siguen: quedan los primeros que confirmaron
    st = await host('riders', { n: 2 });
    assert.deepEqual(st.horses.map((h) => h.token), [antes[0].token, antes[1].token], 'quedan los 2 primeros que confirmaron');
  } finally { await srv.stop(); }
});

test('«✖ Quitar» a un piloto: con 5 confirmados se quita al Verde, quedan 4, la carrera abre en la 2 y nadie más cambia (consejo, 26 dic)', async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10' } });
  try {
    const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
    for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI']) await srv.join(sid, n, 'PRUEBA');
    const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
    await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp' } });
    let st = await host('riders', { n: 5 }); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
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
    st = await host('riders', { n: 2 });
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'quitar', horse: 0 })).status, 409, 'con 2 pilotos no se quita a nadie');
    st = await host('riders', { n: 3 }); st = await host('quitar', { horse: 0 }); assert.equal(st.horses.length, 2); assert.equal(st.first, 3, 'con 2, una sola carrera');
  } finally { await srv.stop(); }
});

test('El panel, el modo animador y /cc: elegir 4, 3 o 2 pilotos, abrir desde la carrera que toca e «Iniciar»', () => {
  assert.match(ui, /data-cr="riders" data-n="\$\{n\}">🎲 \$\{n\} pilotos/, 'botones para sortear 5, 4, 3 o 2 pilotos en el panel');
  assert.match(ui, /n: b\.dataset\.n \? Number\(b\.dataset\.n\) : undefined/, 'el panel manda cuántos pilotos');
  assert.match(ui, /data-cr="open">▶ Abrir \$\{st\.first === st\.races \? 'la final' : `la carrera \$\{st\.first \|\| 1\}`\}/, 'abre la carrera con que parte (con 3 o 2, la final)');
  assert.match(ui, /G\.next === 'clas' \? '<button class="primary big paso" data-cr="clasif">/, 'la clasificación, antes de la primera que se corre (el servidor dice cuándo: `gp.next`)');
  assert.match(ui, /class="primary big paso" data-cr="go">🏁 Iniciar carrera</, '«Iniciar carrera», verde, con la clase paso y siempre con ese texto (Cote, 26 dic)');
  assert.match(cc, /btn\('🎲 ' \+ ns\[ni\] \+ ' pilotos', 'crAct', d\('x', 'riders'\) \+ d\('n', ns\[ni\]\)/, '/cc: sortear 5, 4, 3 o 2 pilotos');
  assert.match(cc, /if \(n\) body\.n = Number\(n\)/, '/cc manda cuántos pilotos');
  assert.match(cc, /else if \(G\.next === 'clas'\) gp \+= btn\('⏱ Clasificación · vuelta lanzada'/, '/cc: la clasificación, antes de la primera que se corre');
  assert.match(cc, /btn\('🏁 Iniciar carrera'/, '/cc: «Iniciar carrera», siempre con ese texto (Cote, 26 dic)');
  assert.match(ui, /data-cr="quitar" data-h="\$\{h\.horse\}"[^>]*>✖ Quitar<\/button>/, '«✖ Quitar» en cada piloto del panel');
  assert.match(ui, /st\.horses\.length > 2 \? `<button type="button" class="small" data-cr="quitar"/, 'solo con más de 2 pilotos');
  assert.match(ui, /confirm\(`¿Quitar a \$\{b\.dataset\.nm\}\? \$\{lastModo === 'gp' \? 'El Grand Prix' : 'El Gran Premio'\} queda con \$\{b\.dataset\.q\} pilotos\.`\)/, 'pide confirmación');
  assert.match(cc, /btn\('✖ Quitar a ' \+ h\(hs\[qi\]\.name\), 'crAct', d\('x', 'quitar'\)/, '/cc: «✖ Quitar»');
  assert.match(cc, /window\.confirm\('¿Quitar a ' \+ el\.getAttribute\('data-nm'\) \+ '\? El Grand Prix queda con '/, '/cc: pide confirmación');
});
