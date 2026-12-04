// PRUEBA AUTOMÁTICA de las reglas 1, 2 y 4 de Cote (4 dic), con el programa real del Dell (simulado, sin cable) y los
// paneles reales abiertos en 4 «equipos»: celular del DJ, iPad, control básico del karaoke (mini panel) y estación de ritmo.
// Uso: node prueba-dell.js <carpeta con KRB_Luces>   (compila y levanta el Dell en el puerto 18080)
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2]), P = 18080, BASE = `http://127.0.0.2:${P}`, VUELTA = 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
let fallas = 0, n = 0; const filas = [];
function revisa(regla, que, cond, detalle){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} [${regla}] ${que}${detalle ? ' — ' + detalle : ''}`); console.log(filas[filas.length - 1]); }
async function estado(){ const e = await get('/api/estado'), d = await get('/api/dj'); return { efectos: [...e.efectos].sort().join(','), momento: e.momento, escena: d.escena, auto: d.auto, canales: e.canales.join(',') }; }
(async () => {
  // Dell simulado: carpeta temporal con los archivos del programa
  const tmp = fs.mkdtempSync('/tmp/krbdell-'); execSync(`cp -r ${DIR}/. ${tmp}/`);
  const dell = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp, String(P), String(VUELTA)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  const padre = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<iframe id=f src="${BASE}/dj?mini=1" width=420 height=700></iframe>`); }).listen(18092);
  const b = await chromium.launch();
  const abrir = async (url, vp) => { const c = await b.newContext({ viewport: vp }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(url); p.errs = errs; return p; };
  const dj = await abrir(BASE + '/dj', { width: 390, height: 844 });
  const ipad = await abrir(BASE + '/dj', { width: 1024, height: 768 });
  const est = await abrir(BASE + '/dj?estacion=1', { width: 480, height: 860 });
  const kar = await abrir('http://localhost:18092/', { width: 500, height: 760 });
  await sleep(6000);
  const DJ_ESC = await dj.evaluate(() => DJ_ESCENAS.map(e => e.grupo + ' · ' + e.n));
  const idx = nom => DJ_ESC.indexOf(nom);
  const tocar = async (p, grupo, nombre) => { const g = p.locator(`#djGrupos button[data-g="${grupo}"]`); if (await g.isVisible()) { await g.click(); await sleep(300); }
    const btn = () => p.locator('#djEsc .djb:not(.hojafuera)', { hasText: nombre }).filter({ visible: true });
    if (!(await btn().count())){ await p.screenshot({ path: path.join(__dirname, 'falla-tocar.png') }); console.log('NO VISIBLE', nombre, await p.evaluate(() => document.body.className + ' ' + [...document.querySelectorAll('#djEsc .djb')].filter(b => b.offsetParent).map(b => b.textContent.trim()).join('|'))); }
    for (let k = 0; k < 6 && !(await btn().count()); k++){ await p.click('#djHSig', { timeout: 3000 }); await sleep(200); }
    await btn().first().click(); await sleep(1500); };
  const momento = async m => { await get('/api/momento?nombre=' + m); await sleep(800); };
  const estable = async (seg, que, regla) => { const a = await estado(); let ok = true, cambio = '';
    for (let i = 0; i < seg; i++){ await sleep(1000); const x = await estado(); if (x.escena !== a.escena || x.efectos !== a.efectos || x.auto !== a.auto){ ok = false; cambio = JSON.stringify(x).slice(0, 160); break; } }
    revisa(regla, que, ok, cambio); return a; };

  // R1: nada cambia solo
  await estable(15, 'con 4 equipos abiertos y nadie apretando nada, durante 15 s nada cambia solo (ni Show del día ni Automático)', 'R1');
  // R1: manda el último que aprieta, desde cualquier equipo
  await tocar(dj, 'Previa', 'Piano bar'); let s = await estado();
  revisa('R1', 'el celular del DJ toca «Previa · Piano bar»: sale esa escena', s.escena === idx('Previa · Piano bar') && !s.auto, `escena ${DJ_ESC[s.escena]}`);
  await estable(12, 'Piano bar se queda (12 s) hasta que alguien apriete otro botón', 'R1');
  await tocar(ipad, 'Show', 'Rock azul'); s = await estado();
  revisa('R1', 'después el iPad toca «Show · Rock azul»: manda el iPad (último botón)', s.escena === idx('Show · Rock azul'), `escena ${DJ_ESC[s.escena]}`);
  await kar.evaluate(() => document.getElementById('f').contentWindow.postMessage({ krbLuces: { grupo: 'Fiesta' } }, '*')); await sleep(2000); s = await estado();
  revisa('R1', 'después el control básico del karaoke toca «Fiesta»: manda el karaoke', DJ_ESC[s.escena] && DJ_ESC[s.escena].startsWith('Fiesta'), `escena ${DJ_ESC[s.escena]}`);
  revisa('R1', 'el botón del control básico NO enciende el Automático', s.auto === false, `auto=${s.auto}`);
  await estable(10, 'la escena del karaoke se queda (10 s): la estación de ritmo no manda nada', 'R1');
  // R2: el juego gana, el DJ puede tomar, y al terminar vuelve lo último apretado
  await tocar(dj, 'Previa', 'Jazz azul'); const trasJazz = await estado();
  await momento('rosko_pregunta'); s = await estado();
  revisa('R2', 'llega un momento del juego (rosko_pregunta): gana el juego', s.momento === 'rosko_pregunta' && s.efectos !== trasJazz.efectos && s.escena === -1, `momento ${s.momento}`);
  await estable(8, 'el juego se mantiene (8 s): ningún panel vuelve a poner la escena del DJ', 'R2');
  await momento('rosko_correcta'); await sleep(2000); s = await estado();
  revisa('R2', 'Correcta (de paso) vuelve a la pregunta del juego, no al DJ', s.escena === -1 && s.momento === 'rosko_pregunta', `momento ${s.momento}`);
  await tocar(ipad, 'Previa', 'Vino'); const trasVino = await estado();
  revisa('R1', 'en medio del juego el iPad toca «Previa · Vino»: manda ese botón', trasVino.escena === idx('Previa · Vino'), `escena ${DJ_ESC[trasVino.escena]}`);
  await momento('rosko_pregunta'); s = await estado();
  revisa('R2', 'el siguiente momento del juego vuelve a ganar', s.escena === -1 && s.momento === 'rosko_pregunta');
  await momento('premio_entrega'); s = await estado();
  revisa('R2', 'premio_entrega: luz del premio mientras se entrega', s.momento === 'premio_entrega');
  await sleep((VUELTA + 2) * 1000); s = await estado();
  revisa('R2', `al terminar el juego (${VUELTA} s después del premio en la prueba; 60 s en el local) vuelve lo último apretado: «Previa · Vino»`, s.escena === idx('Previa · Vino') && s.efectos === trasVino.efectos, `escena ${DJ_ESC[s.escena]}, efectos ${s.efectos} (antes ${trasVino.efectos})`);
  await estable(8, 'y se queda (8 s)', 'R2');
  // R2 con Automático: vuelve también el Automático
  await dj.click('#djAuto'); await sleep(1500); s = await estado();
  revisa('R1', 'el DJ aprieta «Automático»: queda encendido', s.auto === true);
  await momento('tombola_gira'); s = await estado();
  revisa('R2', 'la tómbola del juego gana y apaga el Automático mientras dura el juego', s.auto === false && s.escena === -1);
  await momento('premio_entrega'); await sleep((VUELTA + 2) * 1000); s = await estado();
  revisa('R2', 'al terminar vuelve la escena con su Automático encendido', s.auto === true && DJ_ESC[s.escena] && DJ_ESC[s.escena].startsWith('Previa'), `escena ${DJ_ESC[s.escena]} auto=${s.auto}`);
  // R2 con Apagar: vuelve apagado
  await dj.click('#djApagar'); await sleep(1500);
  await momento('bingo_al_publico'); s = await estado(); const conLuz = s.canales.split(',').some(v => +v > 0);
  revisa('R2', 'el DJ apagó; llega el bingo: el juego prende sus luces', conLuz && s.momento === 'bingo_al_publico');
  await momento('premio_entrega'); await sleep((VUELTA + 2) * 1000); s = await estado();
  revisa('R2', 'al terminar el juego vuelve lo último apretado: todo apagado', s.canales.split(',').every(v => +v === 0) && s.efectos === '' && !s.auto, `efectos «${s.efectos}»`);
  // Intensidad en 7 niveles (la elige el DJ, es de todos los equipos) y estroboscópica solo con su botón
  await tocar(dj, 'Show', 'Rock azul');
  const nivelBtn = async (p, n) => { await p.locator('#djNiv button', { hasText: new RegExp('^' + n + '$') }).click(); await sleep(1500); };
  await nivelBtn(dj, 'Muy baja'); await sleep(3500);
  const nivIpad = await ipad.evaluate(() => NIVELES[djEstado.nivel]), nivDell = (await get('/api/dj')).int;
  revisa('R7', 'el DJ elige «Muy baja» en el celular: el iPad muestra el mismo nivel (el nivel es de todos los equipos)', nivIpad === 'Muy baja' && nivDell === 200, `iPad ${nivIpad}, Dell ${nivDell}`);
  await estable(10, 'el nivel no cambia solo (10 s, con la estación escuchando)', 'R7');
  revisa('R8', 'ninguna escena prende la estroboscópica sola', !(await estado()).efectos.includes('dj-estrobo'));
  await ipad.locator('#djNiv [data-est]').click(); await sleep(1500); s = await estado();
  revisa('R8', 'el iPad aprieta «⚡ Estrobo»: se prende la estroboscópica', s.efectos.includes('dj-estrobo'), s.efectos);
  await tocar(dj, 'Show', 'Rock rojo'); s = await estado();
  revisa('R8', 'cambiar de escena NO apaga la estroboscópica (es independiente de las escenas)', s.efectos.includes('dj-estrobo') && s.escena === idx('Show · Rock rojo'), s.efectos);
  await tocar(dj, 'Previa', 'Bolero'); s = await estado();
  const estDis = await dj.evaluate(() => document.querySelector('#djNiv [data-est]').disabled);
  revisa('R3', 'al pasar a la Previa la estroboscópica se apaga y su botón queda bloqueado', !s.efectos.includes('dj-estrobo') && estDis, s.efectos);
  await tocar(dj, 'Show', 'Rock azul'); await dj.locator('#djNiv [data-est]').click(); await sleep(1500);
  await dj.locator('#djNiv [data-est]').click(); await sleep(1500); s = await estado();
  revisa('R8', 'el mismo botón apaga la estroboscópica', !s.efectos.includes('dj-estrobo'), s.efectos);
  await nivelBtn(dj, 'Media');
  // errores en los paneles
  for (const [nom, p] of [['DJ', dj], ['iPad', ipad], ['estación', est], ['karaoke', kar]]) revisa('—', `sin errores en el panel ${nom}`, !p.errs.length, p.errs.join(' | '));
  await b.close(); padre.close(); dell.kill();
  // Noche sin botones del DJ: el juego no «vuelve» a nada
  const tmp2 = fs.mkdtempSync('/tmp/krbdell-'); execSync(`cp -r ${DIR}/. ${tmp2}/`);
  const dell2 = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp2, String(P), String(VUELTA)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dell2.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  await momento('bingo_al_publico'); await momento('premio_entrega'); await sleep((VUELTA + 2) * 1000); s = await estado();
  revisa('R2', 'noche en que el DJ no ha apretado nada: al terminar el juego quedan las luces del juego (no se apaga ni inventa)', s.canales.split(',').some(v => +v > 0));
  dell2.kill();
  console.log(`\n${n - fallas} de ${n} revisiones OK${fallas ? ' — ' + fallas + ' FALLAS' : ''}`);
  fs.writeFileSync(path.join(__dirname, 'resultado-dell.txt'), filas.join('\n') + `\n\n${n - fallas} de ${n} revisiones OK\n`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
