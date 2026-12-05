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
async function estado(){ const e = await get('/api/estado'), d = await get('/api/dj'); return { efectos: [...e.efectos].sort().join(','), momento: e.momento, escena: d.escena, auto: d.auto, canales: e.canales.join(','), salida: (e.salida || []).join(',') }; }
(async () => {
  // Dell simulado: carpeta temporal con los archivos del programa
  const tmp = fs.mkdtempSync('/tmp/krbdell-'); execSync(`cp -r ${DIR}/. ${tmp}/`); require("./candados")(tmp);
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
  // escenas de antes (ya no tienen botón: las escenas del DJ son las gamas): se aplican como un toque, por su índice
  const tocar = async (p, grupo, nombre) => { if (await p.evaluate(([g, n]) => { const i = DJ_ESCENAS.findIndex(e => e.grupo === g && e.n === n); if (i >= 0 && DJ_ESCENAS[i].oculta){ djAplicar(i); return true; } return false; }, [grupo, nombre])) { await sleep(1500); return; }
    return tocarBoton(p, grupo, nombre); };
  const tocarBoton = async (p, grupo, nombre) => { const g = p.locator(`#djGrupos button[data-g="${grupo}"]`); if (await g.isVisible()) { await g.click(); await sleep(300); }
    const btn = () => p.locator('#djEsc .djb:not(.hojafuera)', { hasText: nombre }).filter({ visible: true });
    if (!(await btn().count())){ await p.screenshot({ path: path.join(__dirname, 'falla-tocar.png') }); console.log('NO VISIBLE', nombre, await p.evaluate(() => document.body.className + ' ' + [...document.querySelectorAll('#djEsc .djb')].filter(b => b.offsetParent).map(b => b.textContent.trim()).join('|'))); }
    if (!(await btn().count())) await p.evaluate(([g, n]) => { const lista = DJ_ESCENAS.filter(e => e.grupo === g && !e.oculta); const k = lista.findIndex(e => e.n === n);
      if (k >= 0){ djGrupoVisto = g; HOJA[g] = Math.floor(k / HOJA_N); hojaPintar(); } }, [grupo, nombre]);
    for (let k = 0; k < 6 && !(await btn().count()) && await p.locator('#djHSig').isVisible(); k++){ await p.click('#djHSig', { timeout: 3000 }); await sleep(200); }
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
  revisa('R1', 'después el control básico del karaoke toca «Fiesta»: manda el karaoke', DJ_ESC[s.escena] && (DJ_ESC[s.escena].startsWith('Fiesta') || DJ_ESC[s.escena] === 'Intensos · Fiesta'), `escena ${DJ_ESC[s.escena]}`);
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
  await nivelBtn(dj, 'Mínimo'); await sleep(3500);
  const nivIpad = await ipad.evaluate(() => NIVELES[djEstado.nivel]), nivDell = (await get('/api/dj')).int;
  revisa('R7', 'el DJ elige «Mínimo» en el celular: el iPad muestra el mismo nivel (el nivel es de todos los equipos)', nivIpad === 'Mínimo' && nivDell === 200, `iPad ${nivIpad}, Dell ${nivDell}`);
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
  await nivelBtn(dj, 'Previa');
  // fader de ACTITUD con las gamas (P9 y P10)
  await tocarBoton(dj, 'Cálidos', 'Vela'); s = await estado();
  revisa('P10', 'el celular toca la gama «Vela»: sale esa gama en el Dell', s.escena === idx('Cálidos · Vela'), `escena ${DJ_ESC[s.escena]}`);
  await nivelBtn(dj, 'Fiesta'); await sleep(3000); let dd = await get('/api/dj'); const fiIpad = await ipad.evaluate(() => NIVELES[djEstado.nivel]);
  revisa('P10', 'el celular sube el fader a 7 (Fiesta): la misma gama sigue puesta y el iPad ve el 7', dd.int === 207 && dd.escena === idx('Cálidos · Vela') && fiIpad === 'Fiesta', `int ${dd.int}, iPad ${fiIpad}`);
  await kar.evaluate(() => document.getElementById('f').contentWindow.postMessage({ krbLuces: { actitud: 3 } }, '*')); await sleep(2500); dd = await get('/api/dj');
  revisa('P10', 'el control desplegable manda {actitud:3}: el fader queda en 3 con la misma gama', dd.int === 203 && dd.escena === idx('Cálidos · Vela'), `int ${dd.int}`);
  await nivelBtn(dj, 'Previa');
  // ---------- PASO 2 ----------
  const aviso = async (nombre, extra) => { const r = await get('/api/momento?nombre=' + nombre + '&sala=kennedy' + (extra || '')); await sleep(1000); return r; };
  // juego_fin y sala_cerrada (Code 1): vuelve al tiro lo último apretado
  await tocar(ipad, 'Previa', 'Lounge'); const trasLounge = await estado();
  await aviso('rosko_pregunta', '&id=9001'); s = await estado();
  revisa('R2', 'llega rosko_pregunta: gana el juego', s.momento === 'rosko_pregunta' && s.escena === -1);
  await aviso('juego_fin', '&juego=rosko&id=9002'); s = await estado();
  revisa('R2', 'juego_fin (sin esperar el premio): vuelve al tiro lo último apretado, «Previa · Lounge»', s.escena === idx('Previa · Lounge') && s.efectos === trasLounge.efectos && s.momento === '', `escena ${DJ_ESC[s.escena]} momento «${s.momento}»`);
  await aviso('rosko_pregunta', '&id=9001&desde=sonido'); s = await estado();
  revisa('R2', 'un aviso repetido (mismo id, el que llega desde el tablero) se descarta: no vuelve a tomar las luces', s.escena === idx('Previa · Lounge') && s.momento === '', `momento «${s.momento}»`);
  await aviso('bingo_numero', '&id=9003'); await aviso('bingo_ganador_aparece', '&id=9004'); s = await estado();
  await aviso('sala_cerrada', '&id=9005'); s = await estado();
  revisa('R2', 'sala_cerrada: vuelve lo último apretado', s.escena === idx('Previa · Lounge') && s.momento === '', `escena ${DJ_ESC[s.escena]} momento «${s.momento}»`);
  await estable(6, 'y se queda (6 s)', 'R2');
  await aviso('sala_abierta', '&id=9006');
  await estable(6, 'sala_abierta (llega en plena Previa) no cambia nada', 'R3');
  // un botón corta lo que quede encadenado del juego (desafio_inicio: cortina de 15 s y después pasa solo a otra luz)
  await aviso('desafio_inicio', '&id=9007'); await sleep(2000);
  await tocar(dj, 'Previa', 'Mar'); const trasMar = await estado();
  await sleep(16000); s = await estado();
  revisa('R1', 'en la cortina de ¿Quién quiere ser ganador? (encadenada 15 s) el DJ toca «Previa · Mar»: lo encadenado del juego NO vuelve a pisarlo', s.escena === idx('Previa · Mar') && s.efectos === trasMar.efectos && s.momento === '', `escena ${DJ_ESC[s.escena]} momento «${s.momento}»`);
  // tocar una escena apaga el Automático; musica=1 (aparatos viejos) ya no lo prende
  await dj.click('#djAuto'); await sleep(1500); await tocar(ipad, 'Show', 'Rock rojo'); s = await estado();
  revisa('R1', 'con el Automático encendido, tocar una escena la deja fija y apaga el Automático', s.escena === idx('Show · Rock rojo') && s.auto === false, `auto=${s.auto}`);
  await get('/api/dj?musica=1'); await sleep(500); s = await estado();
  revisa('R1', 'un aparato viejo que pide «Auto música» (musica=1) ya no prende el Automático', s.auto === false);
  // silencio entre canciones (regla 9): lo decide el Dell con la estación viva
  const CH = await dj.evaluate(() => { const de = ids => conf.grupos.filter(g => ids.includes(g.id)).flatMap(g => { const ch = g.canales || {}, b = g.direccion - 1;
    return ch.dimmer && !g.dimmer_pleno ? [b + ch.dimmer] : ['r', 'g', 'b', 'w'].filter(c => ch[c]).map(c => b + ch[c]); }); return { f: de(['frontales']), a: de(idsPared()) }; });
  const luzDe = (canales, lista) => { const v = canales.split(',').map(Number); return lista.reduce((x, c) => x + (v[c - 1] || 0), 0); };
  const vivo = setInterval(() => get('/api/dj?estacion=1').catch(() => {}), 2000);
  await tocar(dj, 'Show', 'Balada'); await sleep(2500); const conMusica = await estado();
  await get('/api/energia?c=silencio'); await sleep(4000); const enSilencio = await estado();
  const f0 = luzDe(conMusica.salida, CH.f), f1 = luzDe(enSilencio.salida, CH.f), a0 = luzDe(conMusica.salida, CH.a), a1 = luzDe(enSilencio.salida, CH.a);
  revisa('R9', 'silencio entre canciones: el frente blanco baja (más tenue, sin apagarse) y la pared de atrás queda un poco más prendida', f1 < f0 * 0.6 && f1 > 0 && a1 >= a0, `frente ${f0}→${f1}, atrás ${a0}→${a1}`);
  revisa('R9', 'en el silencio la escena sigue siendo la misma (el silencio no cambia la escena)', enSilencio.escena === conMusica.escena && enSilencio.efectos === conMusica.efectos);
  await get('/api/energia?c=medio'); await sleep(4000); s = await estado();
  revisa('R9', 'vuelve la música: el frente vuelve a como estaba', luzDe(s.salida, CH.f) >= f0 * 0.95, `frente ${luzDe(s.salida, CH.f)}`);
  await aviso('rosko_pregunta', '&id=9010'); await sleep(3000); const jA = await estado();
  await get('/api/energia?c=silencio'); await sleep(4000); const jB = await estado();
  revisa('R9', 'con un juego en curso el silencio no toca las luces del juego', jB.momento === 'rosko_pregunta' && luzDe(jB.salida, CH.f) >= luzDe(jA.salida, CH.f) * 0.95, `frente ${luzDe(jA.salida, CH.f)}→${luzDe(jB.salida, CH.f)}`);
  await aviso('juego_fin', '&juego=rosko&id=9011'); clearInterval(vivo); await sleep(13000); s = await estado();
  revisa('R9', 'si la estación deja de responder, no queda nada bajado (el frente vuelve)', luzDe(s.salida, CH.f) >= f0 * 0.95, `frente ${luzDe(s.salida, CH.f)}`);
  // ---------- Cabezas tomadas (Cote, 01:22 y 01:27) ----------
  const tomarCab = p => p.evaluate(async () => { const id = segIds()[0], g = grupo(id);
    await api('/api/set?d=' + serial(valoresGrupo(g, { color: 'rojo', intensidad: 100, pan: 30, tilt: 40, zoom: 0 })) + '&f=0');
    djSeg.activo = true; djSeg.sel = '0'; await djTomarDell(); return canalesDe([id]); });
  const valCh = (canales, chs) => { const v = canales.split(',').map(Number); return chs.map(c => v[c - 1]).join(','); };
  await tocar(dj, 'Show', 'Rock azul');
  const CAB = await tomarCab(ipad); await sleep(1000); const cab0 = valCh((await estado()).canales, CAB);
  revisa('Cab', 'el iPad toma la cabeza 1 y la mueve (rojo, a un punto)', (await get('/api/estado')).tomadas > 0, `canales ${CAB.join(',')} = ${cab0}`);
  await tocar(dj, 'Fiesta', 'Disco'); s = await estado();
  revisa('Cab', 'otro equipo (el celular) toca Fiesta: la cabeza 1 no se mueve ni cambia de color', valCh(s.canales, CAB) === cab0, `${cab0} → ${valCh(s.canales, CAB)}`);
  await nivelBtn(dj, 'Show'); s = await estado();
  revisa('Cab', 'el celular cambia el nivel: la cabeza 1 sigue igual', valCh(s.canales, CAB) === cab0, `${cab0} → ${valCh(s.canales, CAB)}`);
  await kar.evaluate(() => document.getElementById('f').contentWindow.postMessage({ krbLuces: { grupo: 'Show' } }, '*')); await sleep(2000); s = await estado();
  revisa('Cab', 'el control del karaoke toca Show: la cabeza 1 sigue igual', valCh(s.canales, CAB) === cab0, `${cab0} → ${valCh(s.canales, CAB)}`);
  await dj.evaluate(c => api('/api/set?d=' + c.map(x => x + ':7').join(',') + '&f=0'), CAB); await sleep(800); s = await estado();
  revisa('Cab', 'una orden suelta /api/set de otro equipo (el celular) no mueve la cabeza tomada', valCh(s.canales, CAB) === cab0, `${cab0} → ${valCh(s.canales, CAB)}`);
  await get('/api/set?d=' + CAB.map(x => x + ':9').join(',') + '&f=0'); await sleep(800); s = await estado();
  revisa('Cab', 'una orden /api/set sin marca (aparato viejo) tampoco la mueve', valCh(s.canales, CAB) === cab0, `${cab0} → ${valCh(s.canales, CAB)}`);
  await ipad.evaluate(c => api('/api/set?d=' + c[0] + ':50&f=0'), CAB); await sleep(800); s = await estado();
  revisa('Cab', 'el iPad que la tomó sí la puede mover', +s.canales.split(',')[CAB[0] - 1] === 50, `canal ${CAB[0]} = ${s.canales.split(',')[CAB[0] - 1]}`);
  await aviso('rosko_pregunta', '&id=9020'); await sleep(1500); const ej = await get('/api/estado');
  revisa('Cab', 'llega un momento del juego: el juego toma las cabezas (nadie las tiene tomadas)', ej.tomadas === 0 && ej.momento === 'rosko_pregunta', `tomadas ${ej.tomadas}`);
  const djSuelta = await ipad.evaluate(() => !djSeg.activo);
  revisa('Cab', 'el iPad que las tenía ve que el juego las tomó', djSuelta);
  await aviso('juego_fin', '&juego=rosko&id=9021'); await sleep(2500); s = await estado();
  const esc = await dj.evaluate(() => { const r = {}; segIds().slice(0, 2).forEach(id => { const z = {}; fijarPosicion(z, 'escenario', id); Object.assign(r, z); }); return r; });
  const malas = Object.keys(esc).filter(c => Math.abs(+s.canales.split(',')[+c - 1] - esc[c]) > 2);
  revisa('Cab', 'al terminar el juego las cabezas quedan apuntando al escenario', Object.keys(esc).length > 0 && !malas.length, malas.length ? 'canales distintos ' + malas.join(',') : '');
  // ---------- Intensidad automática (Cote, 01:31) ----------
  let d = await get('/api/dj');
  revisa('Auto', 'el botón «Auto» de intensidad parte apagado', d.int < 300, `int ${d.int}`);
  await tocar(dj, 'Show', 'Rock azul'); await dj.locator('#djNiv [data-auto]').click(); await sleep(3500); d = await get('/api/dj');
  const autoIpad = await ipad.evaluate(() => djEstado.nivAuto);
  revisa('Auto', 'un toque lo enciende y todos los equipos lo ven encendido', d.int >= 300 && autoIpad, `int ${d.int}, iPad ${autoIpad}`);
  await nivelBtn(ipad, 'Standby'); await sleep(3500); d = await get('/api/dj');
  revisa('Auto', 'tocar un nivel apaga el Auto', d.int === 201 && !(await dj.evaluate(() => djEstado.nivAuto)), `int ${d.int}`);
  await dj.locator('#djNiv [data-auto]').click(); await sleep(1500);
  // la estación decide un nivel nuevo con un juego en curso: no pisa el juego
  await aviso('rosko_pregunta', '&id=9030'); await sleep(1000); const jj = await estado();
  const rr = await est.evaluate(async () => { const r = await postApi('/api/escena', { a: '/api/set?d=1:255&f=0', auto: '1' }).catch(e => String(e)); return r; }).catch(() => null);
  await sleep(1000); s = await estado();
  revisa('Auto', 'una escena del Auto (auto=1) con un juego en curso no cambia nada', s.momento === 'rosko_pregunta' && s.canales === jj.canales && s.efectos === jj.efectos);
  await aviso('juego_fin', '&juego=rosko&id=9031'); await sleep(1500);
  await dj.locator('#djNiv [data-auto]').click(); await sleep(1500);
  // ---------- Carreras (Code 2, 4 dic): el Dell revisa con lo suyo, no con lo que un aparato leyó antes ----------
  const ch500 = async () => +(await get('/api/estado')).canales[499];
  const escR = q => get('/api/escena?a=' + encodeURIComponent('/api/set?d=500:77&f=0') + q);
  await get('/api/set?d=500:0&f=0');
  await get('/api/dj?escena=' + idx('Fríos · Hielo') + '&int=304&nombre=' + encodeURIComponent('Show · Hielo'));
  await get('/api/dj?auto=0&escena=-1'); await get('/api/apagar?f=0'); await sleep(300);
  let rz = await escR('&auto=1&nivauto=1&escena=' + idx('Fríos · Hielo')); await sleep(300);
  revisa('Code 2', '1) el DJ apaga durante el Coro: el fin del Coro (auto=1) llega después y el Dell lo ignora; todo sigue apagado', rz.rechazo === 'escena' && await ch500() === 0, `rechazo ${rz.rechazo}, canal ${await ch500()}`);
  await get('/api/dj?escena=' + idx('Fríos · Hielo') + '&int=305&nombre=' + encodeURIComponent('Show · Hielo'));
  await get('/api/dj?int=203');                                         // el DJ baja el fader a 3: Auto apagado
  await get('/api/dj?int=306&porAuto=1'); let d2 = await get('/api/dj');
  rz = await escR('&auto=1&nivauto=1&escena=' + idx('Fríos · Hielo')); await sleep(300);
  revisa('Code 2', '2) el fader baja a 3 justo antes del borde de 4 compases: el paso del Auto que llega después no cambia el nivel ni prende el Auto', d2.int === 203 && rz.rechazo === 'auto' && await ch500() === 0, `int ${d2.int}, rechazo ${rz.rechazo}`);
  await get('/api/dj?escena=' + idx('Cálidos · Vela') + '&int=202&nombre=' + encodeURIComponent('Previa · Vela'));   // el celular toca Vela
  rz = await escR('&solonivel=1&escena=' + idx('Fríos · Hielo')); await sleep(300);
  revisa('Code 2', '3) un botón de base con la gama vieja leída antes: el Dell lo ignora y queda la gama que se tocó (Vela)', rz.rechazo === 'escena' && (await get('/api/dj')).escena === idx('Cálidos · Vela') && await ch500() === 0, `rechazo ${rz.rechazo}`);
  // 3) con los paneles: el control del karaoke cree que está Hielo; el celular toca Vela; el karaoke toca Show → Vela en el 3
  await kar.frames().find(f => f.url().includes('mini=1')).evaluate(() => { djEstado.escena = DJ_ESCENAS.findIndex(e => e.n === 'Hielo'); });
  await tocarBoton(dj, 'Cálidos', 'Vela');
  await kar.evaluate(() => document.getElementById('f').contentWindow.postMessage({ krbLuces: { grupo: 'Show' } }, '*')); await sleep(2500); d2 = await get('/api/dj');
  revisa('Code 2', '3) el celular toca Vela y enseguida el karaoke toca Show: queda Vela en el nivel 3 (no la gama que el karaoke tenía leída)', d2.escena === idx('Cálidos · Vela') && d2.int === 203, `escena ${DJ_ESC[d2.escena]}, int ${d2.int}`);
  // 2) con los paneles: Auto encendido en 5; el DJ baja a 3; un paso del Auto que ya estaba armado no lo pisa
  await get('/api/dj?int=305'); await sleep(3500);
  await dj.locator('#djNiv [data-n="3"]').click().catch(() => dj.evaluate(() => djNivel(3)));
  await est.evaluate(async () => { djEstado.nivAuto = true; djEstado.nivel = 5; djEstado.escena = DJ_ESCENAS.findIndex(e => e.n === 'Vela'); await autoNivPaso(6, 9999); }); await sleep(800); d2 = await get('/api/dj');
  revisa('Code 2', '2) con los paneles: el DJ baja el fader a 3 y un paso del Auto de la estación que venía atrasado no sube el nivel', d2.int === 203, `int ${d2.int}`);
  await get('/api/set?d=500:0&f=0');
  // lo último apretado queda para un reinicio del programa
  await tocar(dj, 'Previa', 'Champagne'); const antesReinicio = await estado();
  const CAB2 = await tomarCab(ipad); await sleep(11500); const cabR = valCh((await estado()).canales, CAB2);
  // errores en los paneles
  for (const [nom, p] of [['DJ', dj], ['iPad', ipad], ['estación', est], ['karaoke', kar]]) revisa('—', `sin errores en el panel ${nom}`, !p.errs.length, p.errs.join(' | '));
  await b.close(); padre.close(); dell.kill();
  await sleep(1500);
  const dellR = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp, String(P), String(VUELTA)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dellR.stdout.on('data', d => { if (String(d).includes('listo')) r(); })); await sleep(2500); s = await estado();
  revisa('E', 'el programa del Dell se reinicia: vuelve solo lo último que se apretó («Previa · Champagne», con sus efectos)', s.escena === idx('Previa · Champagne') && s.efectos === antesReinicio.efectos, `escena ${DJ_ESC[s.escena]}, efectos ${s.efectos}`);
  const er = await get('/api/estado');
  revisa('Cab', 'tras el reinicio la cabeza tomada sigue tomada y en su lugar', er.tomadas > 0 && valCh(er.canales.join(','), CAB2) === cabR, `tomadas ${er.tomadas}, ${cabR} → ${valCh(er.canales.join(','), CAB2)}`);
  dellR.kill(); await sleep(1500);
  // Noche sin botones del DJ: el juego no «vuelve» a nada
  const tmp2 = fs.mkdtempSync('/tmp/krbdell-'); execSync(`cp -r ${DIR}/. ${tmp2}/`); require("./candados")(tmp2);
  const dell2 = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp2, String(P), String(VUELTA)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dell2.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  await momento('bingo_al_publico'); await momento('premio_entrega'); await sleep((VUELTA + 2) * 1000); s = await estado();
  revisa('R2', 'noche en que el DJ no ha apretado nada: al terminar el juego quedan las luces del juego (no se apaga ni inventa)', s.canales.split(',').some(v => +v > 0));
  dell2.kill();
  console.log(`\n${n - fallas} de ${n} revisiones OK${fallas ? ' — ' + fallas + ' FALLAS' : ''}`);
  fs.writeFileSync(path.join(__dirname, 'resultado-dell.txt'), filas.join('\n') + `\n\n${n - fallas} de ${n} revisiones OK\n`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
