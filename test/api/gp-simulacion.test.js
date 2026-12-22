// /gps: el Grand Prix nuevo de prueba desde el celular (pedido de Cote por Code 0, 22 dic: «Quisiera que existiera la forma
// de entrar al juego desde mi celular directo y correr unas carreras de simulación»; «que incluya todo el proceso, desde la
// configuración de la pantalla, después la práctica… luego la clasificación y luego la carrera»). Instancia aparte del
// motor nuevo (gp-prueba.js, gps/), en memoria: la sala en vivo, el escenario, las salas light y data.json no cambian.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');

test('/gps: los archivos del Grand Prix en vivo no cambian (los commits de /gps solo agregan)', (t) => {
  let base = '';
  try { base = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { base = ''; }
  if (!base) { t.skip('sin origin/main a mano (copia sin historia)'); return; }
  const vivos = ['carrera.js', 'gp-fisica.js', 'simulador.js', 'momentos.js', 'public/carrera-ui.js', 'public/app.js', 'public/styles.css', 'public/index.html', 'public/cc.html', 'public/gp3d.js', 'public/gp-auto3d.js', 'public/gameintro.js', 'public/tema-juegos.css', 'public/tema-celular.css'];
  // solo los commits del trabajo de /gps (los que tocan gp-prueba.js, gps/ o public/gpsim/): en la rama del Grand Prix
  // en vivo (claude/gp-entrega) los archivos del juego cambian a propósito, pero ningún commit de /gps los toca
  // (Cote por Code 0, 22 dic: «armen el juego completo»): los arreglos que van a propósito a /gps y al juego en vivo a la vez
  // (como el volante de 7da4146) no son de la rama de /gps; si está a mano, solo cuentan los commits de claude/gp-simulacion
  let sim = ''; try { sim = execFileSync('git', ['rev-parse', '--verify', '-q', 'origin/claude/gp-simulacion'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { sim = ''; }
  const deSim = (c) => { if (!sim) return true; try { execFileSync('git', ['merge-base', '--is-ancestor', c, sim], { cwd: ROOT, stdio: 'ignore' }); return true; } catch (e) { return false; } };
  const propios = execFileSync('git', ['log', '--no-merges', '--format=%H', `${base}..HEAD`, '--', 'gp-prueba.js', 'gps', 'public/gpsim'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean).filter(deSim);
  for (const c of propios) {
    const cambiados = execFileSync('git', ['diff-tree', '--no-commit-id', '--name-only', '-r', c, '--', ...vivos], { cwd: ROOT, encoding: 'utf8' }).trim();
    assert.equal(cambiados, '', `archivos del juego en vivo cambiados por ${c.slice(0, 7)}: ${cambiados}`);
    const borrados = execFileSync('git', ['diff-tree', '--no-commit-id', '--name-only', '-r', '--diff-filter=DMR', c, '--', 'public/img', 'public/vendor'], { cwd: ROOT, encoding: 'utf8' }).trim();
    assert.equal(borrados, '', `imágenes o librerías del juego en vivo cambiadas por ${c.slice(0, 7)}: ${borrados}`);
    const srv = execFileSync('git', ['show', '-U0', '--format=', c, '--', 'server.js'], { cwd: ROOT, encoding: 'utf8' });
    assert.ok(!srv.split('\n').some((l) => /^-[^-]/.test(l)), 'server.js: no se quita ni cambia nada, solo se agrega el bloque de /gps');
  }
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
    for (const [m, p] of [['GET', '/gps/api/gps'], ['POST', '/gps/api/gps/start'], ['POST', '/gps/api/gps/otra'], ['POST', '/gps/api/gps/siguiente'], ['GET', '/gps/api/carrera'], ['GET', '/gps/api/carrera/host'], ['POST', '/gps/api/carrera/host'], ['GET', '/gps/api/live'], ['GET', '/gps/api/stage']]) {
      assert.equal((await srv.call(m, p, m === 'POST' ? {} : undefined)).status, 401, `${m} ${p} sin clave`);
    }
    assert.equal((await srv.call('POST', '/gps/api/carrera/drive', { sid: 'x', token: 'y', th: 1 })).status, 403, 'el volante solo con la ficha de /gps');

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
    const vistas = new Set([e.etapa]); let fin = null; let lat = -0.25;
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      await srv.call('POST', '/gps/api/carrera/drive', { sid: e.sid, token: e.token, sen: 1, th: 0.85, br: 0, lat, paso: 'listo' });
      e = await srv.admin.get('/gps/api/gps'); vistas.add(e.etapa);
      if (e.etapa === 'final') { fin = await srv.admin.get('/gps/api/carrera/host'); break; }
      lat = lat === -0.25 ? -0.3 : -0.25;
      await wait(120);
    }
    assert.deepEqual([...vistas], ['config', 'practica', 'trasPractica', 'clas', 'parrilla', 'carrera', 'final'], 'pasa sola por cada etapa');
    assert.ok(fin, 'la carrera llegó a la meta');
    assert.equal(fin.phase, 'result'); assert.equal(fin.last.order.length, 5, 'los 5 en el resultado');
    assert.ok(fin.gp && fin.gp.clas, 'la clasificación quedó hecha (la parrilla)');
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
