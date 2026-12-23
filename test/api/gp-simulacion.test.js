// /gps: el Grand Prix nuevo de prueba desde el celular (pedido de Cote por Code 0, 22 dic: «Quisiera que existiera la forma
// de entrar al juego desde mi celular directo y correr unas carreras de simulación»; «que incluya todo el proceso, desde la
// configuración de la pantalla, después la práctica… luego la clasificación y luego la carrera»). Instancia aparte del
// motor nuevo (gp-prueba.js, gps/), en memoria: la sala en vivo, el escenario, las salas light y data.json no cambian.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');

// Los archivos del Grand Prix en vivo, con su resumen (sha256) guardado en gp-simulacion.vivos.json: /gps usa sus propias
// copias (gps/, public/gpsim/) y no los cambia. Se compara contra ese resumen fijo (no contra origin/main), así sirve también
// después de unir a main y en GitHub Actions. Si alguien cambia a propósito el juego en vivo, se pone al día el resumen con
// «GPS_RESUMEN=1 node --test test/api/gp-simulacion.test.js» (y se revisa que /gps siga con sus copias).
const VIVOS = ['carrera.js', 'gp-fisica.js', 'simulador.js', 'momentos.js', 'public/carrera-ui.js', 'public/gp3d.js', 'public/gp-auto3d.js'];
const RESUMEN = path.join(__dirname, 'gp-simulacion.vivos.json');
const sha = (f) => require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
test('/gps: los archivos del Grand Prix en vivo no cambian (resumen fijo) y server.js solo suma el bloque de /gps', () => {
  if (process.env.GPS_RESUMEN === '1') fs.writeFileSync(RESUMEN, `${JSON.stringify(Object.fromEntries(VIVOS.map((f) => [f, sha(f)])), null, 2)}\n`);
  const guardado = JSON.parse(fs.readFileSync(RESUMEN, 'utf8'));
  assert.deepEqual(Object.keys(guardado).sort(), [...VIVOS].sort());
  const cambiados = VIVOS.filter((f) => sha(f) !== guardado[f]);
  assert.deepEqual(cambiados, [], `archivos del juego en vivo cambiados: ${cambiados.join(', ')}`);
  const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  assert.equal((srv.match(/require\('\.\/gp-prueba\.js'\)/g) || []).length, 1, 'server.js registra /gps una sola vez');
  assert.ok(!/require\('\.\/gps\//.test(srv), 'server.js no usa las copias de gps/ (solo gp-prueba.js)');
  for (const f of ['public/app.js', 'public/index.html', 'public/cc.html']) assert.ok(!/gpsim\//.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), `${f} no carga los archivos de /gps`);
});

// El confeti, solo en el festejo del final, nunca durante la práctica, la clasificación ni la carrera (Code 0, 22 dic)
test('/gps: el confeti solo en el festejo', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/carrera-ui.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(ROOT, 'public/gpsim/gp3d.js'), 'utf8');
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'a bordo: el confeti solo con el festejo');
  assert.match(g3, /confeti\.visible = !!op\.fiesta;/, 'la tele: el confeti solo con la fiesta');
  assert.match(ui, /fiesta: \(st\.phase === 'result' \|\| st\.phase === 'done'\) && !!st\.last/, 'la fiesta, solo con el resultado');
  assert.ok(!/festejo: /.test(ui), 'el celular no pide festejo a bordo');
  for (const l of ui.split('\n').filter((x) => /gpConfeti\(fctx/.test(x))) assert.match(l, /st\.phase === 'result' \|\| st\.phase === 'done'/, 'el confeti de la pista, solo en el resultado');
});

// La torre, el GC y el celular: la misma vuelta del líder (de st.gp.tab) y los avisos «X pasa a Y» sin ráfagas (Code 0, 22 dic)
test('/gps: la misma vuelta en todas las pantallas y «pasa a» sin ráfagas', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/carrera-ui.js'), 'utf8');
  const lin = ui.split('\n').find((l) => /const gpLeadLap = /.test(l));
  const gpLeadLap = new Function(`${lin.replace(/ \/\/ la vuelta del líder.*$/, "")}; return gpLeadLap;`)();
  const st = { gp: { tab: [{ h: 2, pos: 2, lap: 1 }, { h: 0, pos: 1, lap: 2 }, { h: 1, pos: 3, lap: 1 }] } };
  assert.equal(gpLeadLap(st), 2, 'la vuelta del 1.º de la tabla, aunque venga desordenada');
  assert.match(ui, /return `VUELTA \$\{Math\.min\(laps, gpLeadLap\(st\)\)\}\/\$\{laps\}`;/, 'la torre del tablero lee gpLeadLap');
  assert.match(ui, /const n = gp && st\.gp && st\.gp\.tab && st\.gp\.tab\.length \? Math\.min\(nv, gpLeadLap\(st\)\)/, 'el letrero de la vuelta (tablero y GC) lee gpLeadLap');
  assert.match(ui, /if \(g\.fase === 'carrera'\) \{ const n = gpLeadLap\(st\);/, 'el GC lee gpLeadLap');
  const src = ui.slice(ui.indexOf('// GP PASA'), ui.indexOf('// FIN GP PASA'));
  const { gpPasaOk, GP_PASA_MS } = new Function(`${src}; return { gpPasaOk, GP_PASA_MS };`)();
  const mem = {}; let n = 0;
  for (let t = 0; t < 10000; t += 500) if (gpPasaOk(mem, t % 1000 ? 1 : 3, t % 1000 ? 3 : 1, t)) n++; // 3 y 1 se pasan y se repasan cada medio segundo
  assert.equal(n, Math.ceil(10000 / GP_PASA_MS), `un aviso cada ${GP_PASA_MS} ms por par`);
  assert.ok(GP_PASA_MS >= 3000);
  assert.ok(gpPasaOk(mem, 0, 4, 9999), 'otro par sí avisa');
  assert.match(ui, /if \(a && b && gpPasaOk\(/, 'el tablero y el GC usan gpPasaOk');
  assert.match(ui, /if \(won\.length && !gpPasaOk\(pm, me, won\[0\], tnow\)\)/, 'el celular también');
});

// Lo que se lee en el tablero, el GC y el celular de /gps: sin «Carrera 1 de 3», «carrera 2» ni «la próxima carrera»
test('/gps: los textos dicen que es una sola carrera', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'public/gpsim/carrera-ui.js'), 'utf8');
  const linea = ui.split('\n').find((l) => /const raceName = /.test(l));
  const raceName = new Function(`${linea.replace(/\/\/.*$/, '')}; return raceName;`)();
  assert.equal(raceName({ race: 1, races: 1 }), 'La carrera');
  assert.equal(raceName({ race: 1, races: 3 }), 'Carrera 1 de 3', 'con 3 carreras sigue igual (el motor es el mismo)');
  assert.ok(ui.split('\n').filter((l) => l.includes('Ya viene el ganador del público')).every((l) => l.includes('window.__gps ?')), 'en /gps no se anuncia un ganador del público que no viene');
  // en la configuración, el celular no muestra ninguna posición de partida (Code 0, 22 dic): solo después de la clasificación
  assert.match(ui, /G\.clas && G\.clas\.order\)\) \? g\.pos : st\.race > 1 \? h\.lar : 0;/, 'antes de la clasificación, sin «Largas 1.º»');
  const motor = fs.readFileSync(path.join(ROOT, 'gps/carrera.js'), 'utf8');
  assert.match(motor, /const isFinalOf = \(n\) => unaCarrera \|\|/, 'con unaCarrera, la única carrera es la final');
  assert.match(fs.readFileSync(path.join(ROOT, 'gp-prueba.js'), 'utf8'), /require\('\.\/gps\/carrera\.js'\)\(\{ unaCarrera: true/, '/gps arma el motor con unaCarrera');
  assert.match(motor, /`¡Última vuelta\$\{isFinal && !unaCarrera \? ' de la final' : ''\}!/, 'en /gps: «¡Última vuelta!», sin «de la final»');
  assert.match(ui, /n === nv && !window\.__gps \? `Última vuelta/, 'el GC no repite «Última vuelta» (lo dice el aviso)');
  assert.match(ui, /n >= g\.laps && !window\.__gps \? `Última vuelta/);
});

test('/gps: sin clave no entra; con clave, la carrera de prueba completa (configuración, reconocimiento, clasificación, carrera) y «Otra carrera», sin tocar la sala en vivo', { timeout: 120000 }, async () => {
  const srv = await startServer({ env: { CARRERA_COUNT_MS: '50', CARRERA_SEMAFORO_MS: '50', CARRERA_PRACT_MS: '2500', CARRERA_CLAS_TOPE_MS: '3000', CARRERA_CLAS_MAX_MS: '15000', CARRERA_MIN_META: '10', GPS_PAUSA_MS: '400', GPS_PUBLICO: '10' } });
  try {
    // La sala en vivo: una sala de Kennedy abierta con gente y una sala light, para ver que no cambian
    const { sid: vivo } = await srv.openRoom({ theme: 'kennedy' });
    await srv.join(vivo, 'ANA', 'PRUEBA');
    const foto = async () => ({
      stage: await srv.ok('GET', '/api/stage'),
      current: await srv.ok('GET', '/api/current'),
      sala: await srv.admin.get(`/api/sessions/${vivo}/host/state`).catch(() => null),
      carrera: (await srv.admin.get('/api/carrera/host')).phase,
    });
    const limpia = (f) => (f === undefined ? null : JSON.parse(JSON.stringify(f, (k, v) => (['now', 'srv', 'at', 'salaAt', 'gen', 'online', 'conectados', 'reloj'].includes(k) ? undefined : v))));
    for (let i = 0; i < 50 && !fs.existsSync(srv.dataFile); i++) await wait(100); // los datos se guardan un momento después
    await wait(3500); // y después del fondo automático de las salas light (2 s después de arrancar)
    const antes = limpia(await foto());
    const datosAntes = JSON.parse(fs.readFileSync(srv.dataFile, 'utf8'));

    // Sin clave no entra (la página sí abre: pide el ingreso)
    assert.equal((await srv.call('GET', '/gps')).status, 200, 'la página abre');
    assert.match(String((await srv.call('GET', '/gps')).body), /gpsim\/carrera-ui\.js/, 'con el Grand Prix nuevo de /gps');
    // Ver sí, sin clave (Cote, 22 dic: la tele de su casa abre el tablero y no debe pedir clave); cambiar algo, no
    for (const p of ['/gps/api/gps', '/gps/api/carrera', '/gps/api/stage']) {
      assert.equal((await srv.call('GET', p)).status, 200, `GET ${p} se puede ver sin clave`);
    }
    for (const [m, p] of [['POST', '/gps/api/gps/start'], ['POST', '/gps/api/gps/otra'], ['POST', '/gps/api/gps/siguiente'], ['GET', '/gps/api/carrera/host'], ['POST', '/gps/api/carrera/host']]) {
      assert.equal((await srv.call(m, p, m === 'POST' ? {} : undefined)).status, 401, `${m} ${p} sin clave`);
    }
    assert.equal((await srv.call('POST', '/gps/api/carrera/drive', { sid: 'x', token: 'y', th: 1 })).status, 403, 'el volante solo con la ficha de /gps');
    // /gps/ con barra final va a /gps (si no, los archivos relativos pedían clave y la pantalla quedaba en blanco)
    for (const [de, a] of [['/gps/', '/gps'], ['/gps/?x=1', '/gps?x=1']]) {
      const rr = await fetch(srv.url + de, { redirect: 'manual' });
      assert.equal(rr.status, 301, `${de} redirige`); assert.equal(rr.headers.get('location'), a);
    }

    // Con clave: 1 piloto humano y 4 virtuales, en la configuración de la pantalla
    let e = await srv.admin.post('/gps/api/gps/start');
    assert.equal(e.etapa, 'config'); assert.ok(e.token && e.sid);
    const host = (action, x = {}) => srv.admin.post('/gps/api/carrera/host', { action, ...x });
    let st = await host('cfg', { cfg: { metaToques: 60 } }); // carrera corta: 3 vueltas de 20
    assert.equal(st.cfg.modo, 'gp'); assert.equal(st.horses.length, 5);
    assert.equal(st.horses.filter((h) => !h.bot).length, 1, '1 piloto humano'); assert.equal(st.horses.filter((h) => h.bot).length, 4, '4 pilotos virtuales');
    const yo = st.horses.find((h) => !h.bot);
    assert.equal(yo.name, 'COTE');

    // El piloto maneja: el volante encendido (configuración) y acelerando por su carril
    const vistas = new Set([e.etapa]); let fin = null; let lat = -0.25; let nTorre = 0; const dichos = new Set();
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      await srv.call('POST', '/gps/api/carrera/drive', { sid: e.sid, token: e.token, sen: 1, th: 0.85, br: 0, lat, paso: 'listo' });
      e = await srv.admin.get('/gps/api/gps'); vistas.add(e.etapa);
      if (e.etapa === 'carrera' || e.etapa === 'clas' || e.etapa === 'practica') {
        const h0 = await srv.admin.get('/gps/api/carrera/host'); assert.ok(!h0.fx, `sin fuegos ni confeti en ${e.etapa}`);
        if (h0.run && h0.run.say) dichos.add(h0.run.say.text);
        // la torre: la diferencia con el líder siempre crece hacia atrás (la suma de los intervalos)
        const tab = ((h0.gp && h0.gp.tab) || []).slice().sort((a, b) => a.pos - b.pos);
        if (e.etapa === 'carrera' && h0.phase === 'race') { let g0 = 0; for (const x of tab.slice(1)) { if (x.gap == null) continue; assert.ok(x.gap >= g0, `la diferencia crece: ${tab.map((y) => y.gap).join(', ')}`); g0 = x.gap; nTorre++; } }
      }
      if (e.etapa === 'final') { fin = await srv.admin.get('/gps/api/carrera/host'); break; }
      lat = lat === -0.25 ? -0.3 : -0.25;
      await wait(120);
    }
    assert.ok(nTorre > 0, 'se revisó la torre en la carrera');
    assert.ok(dichos.size > 0, 'se leyeron los avisos');
    assert.ok(![...dichos].some((t) => /final|carrera 2|próxima carrera/i.test(t)), `los avisos no hablan de otra carrera ni de «la final»: ${[...dichos].join(' | ')}`);
    assert.deepEqual([...vistas], ['config', 'practica', 'trasPractica', 'clas', 'parrilla', 'carrera', 'final'], 'pasa sola por cada etapa');
    assert.ok(fin, 'la carrera llegó a la meta');
    assert.equal(fin.phase, 'done', 'una sola carrera: termina el Grand Prix'); assert.equal(fin.rstep, 'podio'); assert.equal(fin.last.order.length, 5, 'los 5 en el resultado');
    assert.ok(fin.gp && fin.gp.clas, 'la clasificación quedó hecha (la parrilla)');
    // /gps es UNA carrera (consejo, 22 dic): es la final, nadie queda fuera y no hay «carrera 2»
    assert.equal(fin.races, 1, 'una sola carrera'); assert.equal(fin.race, 1);
    assert.equal(fin.last.final, true, 'el resultado es el final (podio y campeón)');
    assert.ok(fin.horses.every((h) => !h.out), 'nadie queda fuera');
    const celTxt = JSON.stringify(await srv.admin.get(`/gps/api/carrera?token=${e.token}`));
    assert.match(celTxt, /"rider":\{[^}]*"out":false/, 'el piloto sigue en carrera (no eliminado)');
    assert.ok(!/carrera 2|próxima carrera/i.test(celTxt), 'el celular no anuncia otra carrera');
    await wait(900);
    assert.ok((await host('fuegos').catch(() => null)) !== undefined);

    // «Siguiente» apura la etapa; «Otra carrera» parte de nuevo con la configuración
    e = await srv.admin.post('/gps/api/gps/otra');
    assert.equal(e.etapa, 'config'); st = await srv.admin.get('/gps/api/carrera/host');
    assert.equal(st.phase, 'bets'); assert.equal(st.last, null, 'sin resultado anterior'); assert.equal(st.horses.length, 5);
    e = await srv.admin.post('/gps/api/gps/siguiente');
    await wait(200); e = await srv.admin.get('/gps/api/gps');
    assert.equal(e.etapa, 'practica', '«Siguiente» en la configuración larga el reconocimiento');
    e = await srv.admin.post('/gps/api/gps/siguiente'); e = await srv.admin.get('/gps/api/gps');
    assert.equal(e.etapa, 'trasPractica', '«Siguiente» termina el reconocimiento');

    // La sala en vivo y los datos no cambiaron
    await wait(1500);
    const despues = limpia(await foto());
    assert.deepEqual(despues, antes, 'la sala en vivo, el escenario y el Grand Prix en vivo siguen iguales');
    const datos = JSON.parse(fs.readFileSync(srv.dataFile, 'utf8'));
    for (const k of ['sessions', 'stage', 'lights', 'carrera', 'sim']) assert.deepEqual(limpia(datos[k]), limpia(datosAntes[k]), `data.json: ${k} igual`);
    assert.ok(!fs.readFileSync(srv.dataFile, 'utf8').includes(e.sid), 'nada de /gps en data.json');
    assert.ok(!fs.readFileSync(srv.dataFile, 'utf8').includes('COTE'), 'el piloto de /gps no queda en los datos');
  } finally { await srv.stop(); }
});
