// PRUEBA DE FRIDA KAHLO (Code 0, 9 dic: «configuración de Frida con las tablas de Kennedy; parámetros por local; control a mano
// de cada grupo y botón de pánico que siempre gane; pruebas completas»). Corre el programa real del computador de las luces
// (el C# de krb_luces.ps1, simulado, sin cable) con luces-frida.json y el panel real, y revisa:
//  - el horario de Frida (y que Kennedy siga con el suyo);
//  - el panel de Frida: sin errores, sin la geometría de Kennedy, con PÁNICO y «Dejar a mano»;
//  - que nunca salga nada en canales que no son de Frida (65 a 96 y 161 a 512);
//  - que las cabezas grandes queden apagadas mientras no tengan su posición guardada (regla 2: lo que no se conoce va en 0),
//    y con posición guardada, que solo vayan a sus posiciones (o al fundido entre ellas);
//  - el PÁNICO (luz base y negro total) gana sobre escenas, estrobo, juegos y grupos a mano, y sigue tras reiniciar el programa;
//  - los grupos a mano no los cambia ninguna escena ni la intensidad general, respetan «sin verde», y APAGAR TODO los suelta.
// Deja momentos-frida.txt (los momentos de los juegos que arma el panel con la configuración de Frida) si se le pasa GENERAR=1.
// Uso: node pruebas/prueba-frida.js [carpeta KRB_Luces]
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..')), P = 18094, BASE = `http://127.0.0.2:${P}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
let fallas = 0, n = 0; const filas = [];
function revisa(regla, que, cond, detalle){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} [${regla}] ${que}${detalle ? ' — ' + detalle : ''}`); console.log(filas[filas.length - 1]); }
let dell = null, nav = null;
function fin(){ filas.push('', `${n - fallas} de ${n} revisiones OK`); console.log(filas.slice(-1)[0]);
  try { fs.writeFileSync(path.join(__dirname, 'resultado-frida.txt'), filas.join('\n') + '\n'); } catch(e){}
  try { if (nav) nav.close(); } catch(e){} try { if (dell) dell.kill(); } catch(e){}
  setTimeout(() => process.exit(fallas ? 1 : 0), 300); }

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbfrida-'));
  const ps = fs.readFileSync(path.join(DIR, 'krb_luces.ps1'), 'utf8'), m = ps.match(/^\$cs = @'\r?\n([\s\S]*?)\r?\n'@/m);
  fs.writeFileSync(path.join(tmp, 'krb.cs'), m[1]);
  execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${tmp}/krb.dll ${tmp}/krb.cs`, { stdio: 'pipe' });
  execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/dellsim.exe ${path.join(__dirname, 'dellsim-local.cs')}`, { stdio: 'pipe' });

  // ---------- 1. Horario por local ----------
  fs.writeFileSync(path.join(tmp, 'horario.cs'), `using System; class H { static void Main(){
    Func<int,int,int,int,bool> E = (d, h, mi, x) => KRB.Aviso.EnHorario(new DateTime(2026, 12, d, h, mi, 0));
    Console.WriteLine("k " + KRB.Aviso.CargarHorario("") + "|" + E(10,20,0,0) + "," + E(13,14,0,0));
    Console.WriteLine("f " + KRB.Aviso.CargarHorario("5,1110,1470;6,1110,1470;0,780,1020") + "|" + E(10,20,0,0) + "," + E(11,18,29,0) + "," + E(11,18,30,0) + "," + E(12,0,15,0) + "," + E(13,0,40,0) + "," + E(13,14,0,0) + "," + E(13,17,0,0) + "," + E(14,15,0,0));
  } }`);
  execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/horario.exe ${tmp}/horario.cs`, { stdio: 'pipe' });
  const ho = execSync(`MONO_PATH=${tmp} mono ${tmp}/horario.exe`).toString().split('\n');
  const hk = (ho[0] || '').split('|')[1], hf = (ho[1] || '').split('|')[1];
  revisa('Horario', 'sin horario en luces.json queda el de Kennedy (jueves 20:00 sí, domingo 14:00 no)', hk === 'True,False', ho[0]);
  revisa('Horario', 'Frida: jueves no; viernes 18:29 no y 18:30 sí; sábado 00:15 sí (noche del viernes); domingo 00:40 no; domingo 14:00 sí; 17:00 no; lunes no',
    hf === 'False,False,True,True,False,True,False,False', ho[1]);

  // ---------- 2. Computador de Frida (simulado) con el panel real ----------
  const dd = path.join(tmp, 'frida'); fs.mkdirSync(dd); execSync(`cp -r ${DIR}/. ${dd}/`);
  ['ultimo-boton.txt', 'cabezas-tomadas.txt', 'panico.txt', 'mano.txt', 'posiciones-fijas.txt', 'datos.json'].forEach(f => { try { fs.unlinkSync(path.join(dd, f)); } catch(e){} });
  fs.copyFileSync(path.join(dd, 'luces-frida.json'), path.join(dd, 'luces.json'));          // como lo deja INSTALAR_FRIDA.bat
  if (fs.existsSync(path.join(dd, 'momentos-frida.txt'))) fs.copyFileSync(path.join(dd, 'momentos-frida.txt'), path.join(dd, 'momentos.txt')); else fs.writeFileSync(path.join(dd, 'momentos.txt'), '');
  require('./candados')(dd);
  const conf = JSON.parse(fs.readFileSync(path.join(dd, 'luces.json'), 'utf8'));
  const G = id => conf.grupos.find(g => g.id === id), ch = (g, k) => g.direccion - 1 + g.canales[k];
  const nombreCh = {}; conf.grupos.forEach(g => Object.entries(g.canales).forEach(([k, c]) => nombreCh[g.direccion - 1 + c] = g.id + '.' + k));
  const FIJAS = conf.grupos.filter(g => g.posicion_fija);
  const DIMFIJAS = FIJAS.map(g => ch(g, 'dimmer'));
  const FIJOS = [].concat(...conf.grupos.map(g => Object.entries(g.fijos || {}).map(([c, v]) => [g.direccion - 1 + +c, v])));
  const bloques = conf.grupos.map(g => [g.direccion, g.direccion + 15]);
  const deFrida = c => bloques.some(([a, b]) => c >= a && c <= b);
  const bl = conf.colores.blanco_calido, fr = G('frontales');
  const BASE_PAN = [[ch(fr, 'dimmer'), 255], [ch(fr, 'r'), bl.r], [ch(fr, 'g'), bl.g], [ch(fr, 'b'), bl.b], [ch(fr, 'w'), bl.w]];
  const QUEDAN = [].concat(...conf.grupos.filter(g => g.tipo === 'cabeza').map(g => ['pan', 'tilt', 'zoom'].filter(k => g.canales[k]).map(k => ch(g, k))));

  const leerRegistro = () => { try { const rd = path.join(dd, 'registro-noches'); return fs.readdirSync(rd).map(f => fs.readFileSync(path.join(rd, f), 'utf8')).join('\n'); } catch(e){ return ''; } };
  const arrancar = async () => { dell = spawn('mono', [path.join(tmp, 'dellsim.exe'), dd, String(P), '600'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = ''; dell.stderr.on('data', d => err += d);
    await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); })); return () => err; };
  let errDell = await arrancar();
  await sleep(300);
  revisa('Candados', 'el computador carga los candados de Frida (frente con la cabeza del escenario, 4 cabezas con posición fija, sin estrobo extra en la Previa)',
    /cabezas con posicion fija 4/.test(errDell()) && /estrobo de la Previa\s*$/m.test(errDell()), errDell().trim().split('\n').filter(l => /candados/.test(l)).join(' '));
  revisa('Horario', 'el simulador carga el horario de Frida desde luces.json', /viernes 18:30 a 00:30, sabado 18:30 a 00:30, domingo 13:00 a 17:00/.test(errDell()), (errDell().match(/horario: .*/) || [''])[0]);

  nav = await chromium.launch();
  const abrir = async (url, vp) => { const c = await nav.newContext({ viewport: vp }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(url); return p; };
  const ipad = await abrir(BASE + '/', { width: 1024, height: 768 });
  await sleep(6000);
  const ui = await ipad.evaluate(() => ({ h1: document.querySelector('header h1').textContent, nogeo: document.body.classList.contains('nogeo'),
    vista: !!document.getElementById('vista').offsetParent, panico: !!document.getElementById('panicoBtn').offsetParent, apagar: !!document.getElementById('blackout').offsetParent,
    juegos: document.getElementById('juegosSala').textContent }));
  revisa('Panel', 'el panel del iPad abre sin errores', !ipad.errs.length, ipad.errs.slice(0, 2).join(' | '));
  revisa('Panel', 'dice Frida Kahlo arriba y en Juegos', /Frida Kahlo/.test(ui.h1) && /Frida Kahlo/.test(ui.juegos), ui.h1 + ' / ' + ui.juegos);
  revisa('Panel', 'sin la vista 3D del salón de Kennedy', ui.nogeo && !ui.vista);
  revisa('Panel', 'el botón PÁNICO y APAGAR TODO están a la vista', ui.panico && ui.apagar);
  await ipad.screenshot({ path: path.join(tmp, 'ipad-frida.png') });
  await ipad.click('nav button[data-t="seguir"]'); await sleep(800);
  const seg = await ipad.evaluate(() => ({ mapa: !!document.getElementById('panelMapa').offsetParent, mano: !!document.getElementById('panelMano').offsetParent,
    modo: !!document.getElementById('modoSeguir').offsetParent, calib: !!document.getElementById('calib').offsetParent,
    cabezas: [...document.querySelectorAll('#cabezas button')].map(b => b.textContent) }));
  revisa('Panel', 'Seguir: solo «A mano» (sin el mapa ni la calibración por esquinas de Kennedy) y con la cabeza del escenario para elegir',
    !seg.mapa && seg.mano && !seg.modo && !seg.calib && seg.cabezas.includes('Cabeza del escenario'), JSON.stringify(seg));
  await ipad.screenshot({ path: path.join(tmp, 'ipad-frida-seguir.png') });
  // un iPad que queda en «Seguir» sin que nadie lo toque no apaga la corrección de las cabezas; si alguien toca los controles, sí (90 s)
  await sleep(2500); const ap0 = (await get('/api/estado')).apuntando;
  await ipad.evaluate(() => document.getElementById('seguir').dispatchEvent(new Event('pointerdown', { bubbles: true }))); await sleep(2500);
  const ap1 = (await get('/api/estado')).apuntando;
  await ipad.click('nav button[data-t="zonas"]'); await sleep(2500); const ap2 = (await get('/api/estado')).apuntando;
  revisa('Posición fija', 'un iPad olvidado en «Seguir» no deja las cabezas sin corregir; tocar sus controles sí (y al salir de la pestaña se acaba)', ap0 === false && ap1 === true && ap2 === false, `quieto=${ap0} tocado=${ap1} fuera=${ap2}`);
  await ipad.click('nav button[data-t="zonas"]'); await sleep(600);
  const nz = await ipad.evaluate(() => ({ zonas: document.querySelectorAll('#zoneList .zone').length, mano: document.querySelectorAll('#zoneList .manoBtn').length }));
  revisa('Panel', 'Zonas: cada grupo (8) tiene su botón «Dejar a mano»', nz.zonas === 8 && nz.mano === 8, JSON.stringify(nz));
  const dj = await abrir(BASE + '/dj', { width: 390, height: 844 });
  await sleep(5000);
  const uj = await dj.evaluate(() => ({ pan: !!document.getElementById('djPanico').offsetParent, cab: !!document.getElementById('djPagCab').offsetParent }));
  revisa('Panel', 'panel del DJ: abre sin errores, con PÁNICO y sin la página «Cabezas» (es del salón de Kennedy)', !dj.errs.length && uj.pan && !uj.cab, dj.errs.slice(0, 2).join(' | ') + JSON.stringify(uj));
  await dj.screenshot({ path: path.join(tmp, 'dj-frida.png') });
  const neo = await dj.evaluate(() => DJ_ESCENAS.filter(e => /^Neón/.test(e.n)).map(e => e.n));
  revisa('Panel', 'la gama «Neón» lleva el nombre del local (la lista que recibe la Sala dice «Neón Frida», no «Neón Kennedy»)', neo.includes('Neón Frida') && !neo.some(n => /Kennedy/.test(n)), neo.join(','));

  // momentos de los juegos armados por el panel con la configuración de Frida
  const mom = fs.readFileSync(path.join(dd, 'momentos.txt'), 'utf8');
  const nombresMom = (mom.match(/^#([a-z0-9_]+)/gm) || []).map(x => x.slice(1));
  const chMom = [...mom.matchAll(/[?&]d=([0-9:,]+)/g)].flatMap(x => x[1].split(',').map(p => +p.split(':')[0]));
  const ajenos = [...new Set(chMom.filter(c => !deFrida(c)))];
  revisa('Momentos', `el panel arma los momentos de los juegos de Frida (${nombresMom.length}) solo con canales de Frida`, nombresMom.length > 10 && !ajenos.length, ajenos.slice(0, 8).join(','));
  if (process.env.GENERAR === '1'){ fs.writeFileSync(path.join(DIR, 'momentos-frida.txt'), mom); console.log('momentos-frida.txt escrito'); }

  // ---------- 3. Salida: canales ajenos y cabezas sin posición ----------
  const muestrear = async ms => { const s = []; const t0 = Date.now(); let e;
    while (Date.now() - t0 < ms){ e = await get('/api/estado'); s.push(e.salida.map(Number)); await sleep(40); } return { s, e }; };
  const v = (f, c) => f[c - 1];
  const ajenosEn = s => { const x = []; for (const f of s) for (let c = 1; c <= 512; c++) if (!deFrida(c) && v(f, c) !== 0) x.push(c); return [...new Set(x)]; };
  const fijosMal = s => FIJOS.filter(([c, val]) => s.some(f => v(f, c) !== val)).map(([c]) => nombreCh[c] || c);
  const gamas = await dj.evaluate(() => DJ_ESCENAS.map((e, i) => ({ i, n: e.n, gama: !!e.gama })).filter(e => e.gama));
  let aj = [], prend = [], fj = [];
  for (const e of gamas) for (const nv of [1, 4, 7]){
    await dj.evaluate(([i, nv]) => { djEstado.nivel = nv; djAplicar(i); }, [e.i, nv]); await sleep(700);
    const { s } = await muestrear(700);
    aj.push(...ajenosEn(s)); fj.push(...fijosMal(s));
    DIMFIJAS.forEach(c => { if (s.some(f => v(f, c) > 0)) prend.push(e.n + ' n' + nv + ': ' + nombreCh[c]); });
  }
  revisa('Canales', `${gamas.length} escenas x 3 niveles: nunca sale nada en canales que no son de Frida`, !aj.length, [...new Set(aj)].slice(0, 8).join(','));
  revisa('Fijos', 'los canales fijos de las tablas de Kennedy se mantienen', !fj.length, [...new Set(fj)].slice(0, 6).join(', '));
  revisa('Regla 2', 'sin posición guardada, las 4 cabezas grandes quedan apagadas en todas las escenas', !prend.length, prend.slice(0, 4).join(' | '));
  aj = []; prend = [];
  for (const nm of nombresMom){ await get('/api/momento?nombre=' + nm); await sleep(250); const { s } = await muestrear(450);
    aj.push(...ajenosEn(s)); DIMFIJAS.forEach(c => { if (s.some(f => v(f, c) > 0)) prend.push(nm + ': ' + nombreCh[c]); }); }
  await get('/api/momento?nombre=base_juegos'); await sleep(300);
  revisa('Canales', `${nombresMom.length} momentos de juegos: nunca sale nada en canales que no son de Frida`, !aj.length, [...new Set(aj)].slice(0, 8).join(','));
  revisa('Regla 2', 'sin posición guardada, las cabezas grandes quedan apagadas también en los juegos', !prend.length, prend.slice(0, 4).join(' | '));
  { const t1 = G('seguidor1'); await get('/api/tomar?ch=' + ['pan', 'tilt', 'dimmer', 'r', 'g', 'b', 'w'].map(k => ch(t1, k)).join(','));
    await get('/api/set?d=' + [[ch(t1, 'pan'), 90], [ch(t1, 'tilt'), 90], [ch(t1, 'dimmer'), 255], [ch(t1, 'w'), 255]].map(x => x.join(':')).join(',') + '&f=0'); await sleep(1500);
    const { s, e } = await muestrear(600); const luz = s.some(f => v(f, ch(t1, 'dimmer')) > 0), pedido = +e.canales[ch(t1, 'dimmer') - 1] === 255; await get('/api/tomar?ch='); await sleep(300);
    revisa('Regla 2', 'una cabeza tomada por el operador (o por un momento) pero sin posición guardada sigue apagada', !luz && pedido, 'pedido ' + e.canales[ch(t1, 'dimmer') - 1] + ', sale ' + v(s[s.length - 1], ch(t1, 'dimmer'))); }
  { const r = await dj.evaluate(() => { djMomento('bingo_al_publico'); return { activo: !!djSeg.activo, cab: document.body.classList.contains('dj-cabezas') }; });
    revisa('Panel', 'en Frida el momento «Al público» del bingo no abre «Cabezas» ni enciende cabezas para seguir (no hay mapa del salón)', !r.activo && !r.cab, JSON.stringify(r)); }

  // ---------- 4. Cabezas con posición guardada: solo van ahí (o al fundido entre ellas) ----------
  const POSG = { seguidor1: [[40, 100], [200, 60]], seguidor2: [[128, 110], [128, 40]], seguidor3: [[210, 100], [60, 60]], cabeza_escenario: [[128, 30]] };
  await get('/api/posiciones?d=' + encodeURIComponent(Object.entries(POSG).flatMap(([id, l]) => l.map(([a, b]) => id + ':' + a + ':' + b)).join('|')));
  const enRuta = (l, pv, tv) => { const tol = 4; for (let i = 0; i < l.length; i++){ const [ax, ay] = l[i]; if (Math.abs(ax - pv) <= tol && Math.abs(ay - tv) <= tol) return true;
    for (let j = i + 1; j < l.length; j++){ const dx = l[j][0] - ax, dy = l[j][1] - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((pv - ax) * dx + (tv - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const cx = ax + t * dx - pv, cy = ay + t * dy - tv; if (cx * cx + cy * cy <= tol * tol) return true; } } return false; };
  let fuera = [], vistas = 0;
  for (const e of gamas.filter((x, k) => k % 3 === 0)) for (const nv of [4, 7]){
    await dj.evaluate(([i, nv]) => { djEstado.nivel = nv; djAplicar(i); }, [e.i, nv]); await sleep(600);
    const { s } = await muestrear(800);
    FIJAS.forEach(g => s.forEach(f => { const pv = v(f, ch(g, 'pan')), tv = v(f, ch(g, 'tilt')); if (v(f, ch(g, 'dimmer')) > 0) vistas++;
      if (!enRuta(POSG[g.id], pv, tv)) fuera.push(`${e.n} n${nv}: ${g.id} en ${pv},${tv}`); }));
  }
  for (const nm of nombresMom.filter((x, k) => k % 2 === 0)){ await get('/api/momento?nombre=' + nm); await sleep(250); const { s } = await muestrear(400);
    FIJAS.forEach(g => s.forEach(f => { const pv = v(f, ch(g, 'pan')), tv = v(f, ch(g, 'tilt')); if (!enRuta(POSG[g.id], pv, tv)) fuera.push(`${nm}: ${g.id} en ${pv},${tv}`); })); }
  await get('/api/momento?nombre=base_juegos'); await sleep(300);
  revisa('Posición fija', 'con posiciones guardadas, las cabezas grandes solo apuntan a sus posiciones (escenas y juegos) y sí se prenden', !fuera.length && vistas > 0, fuera.slice(0, 4).join(' | ') + ' (prendidas ' + vistas + ')');
  // apuntando (Seguir · A mano o Probar canales): no se corrigen; al terminar, vuelven
  const s1 = G('seguidor1');
  await get('/api/apuntar?on=1'); await get('/api/set?d=' + [[ch(s1, 'pan'), 10], [ch(s1, 'tilt'), 10], [ch(s1, 'dimmer'), 255]].map(x => x.join(':')).join(',') + '&f=0'); await sleep(500);
  let mm = await muestrear(500); const libre = mm.s.every(f => v(f, ch(s1, 'pan')) === 10 && v(f, ch(s1, 'tilt')) === 10);
  await get('/api/apuntar?on=0'); await sleep(400); mm = await muestrear(400);
  const vuelve = mm.s.every(f => v(f, ch(s1, 'pan')) === 40 && v(f, ch(s1, 'tilt')) === 100);
  revisa('Posición fija', 'mientras alguien apunta (Seguir · A mano o Probar canales) la cabeza va donde la mandan; al terminar vuelve a su posición de escenario', libre && vuelve, `libre=${libre} vuelve=${vuelve}`);
  { const s2 = G('seguidor2');
    await get('/api/apuntar?on=1&ids=seguidor1'); await get('/api/set?d=' + [[ch(s1, 'pan'), 10], [ch(s1, 'tilt'), 10], [ch(s2, 'pan'), 10], [ch(s2, 'tilt'), 10]].map(x => x.join(':')).join(',') + '&f=0'); await sleep(500);
    const { s } = await muestrear(500); const uno = s.every(f => v(f, ch(s1, 'pan')) === 10), otra = s.every(f => v(f, ch(s2, 'pan')) === 128 && v(f, ch(s2, 'tilt')) === 110);
    // dos iPads a la vez: cada uno apunta la suya y ninguno suelta la del otro
    await get('/api/apuntar?on=1&ids=seguidor2'); await get('/api/set?d=' + [[ch(s1, 'pan'), 12], [ch(s1, 'tilt'), 12], [ch(s2, 'pan'), 12], [ch(s2, 'tilt'), 12]].map(x => x.join(':')).join(',') + '&f=0'); await sleep(500);
    let m2 = (await muestrear(400)).s; const dos = m2.every(f => v(f, ch(s1, 'pan')) === 12 && v(f, ch(s2, 'pan')) === 12);
    await get('/api/apuntar?on=0&ids=seguidor1'); await sleep(400);
    m2 = (await muestrear(400)).s; const suelta = m2.every(f => v(f, ch(s1, 'pan')) === 40 && v(f, ch(s1, 'tilt')) === 100 && v(f, ch(s2, 'pan')) === 12);
    await get('/api/apuntar?on=0'); await sleep(300);
    revisa('Posición fija', 'al apuntar una cabeza, solo esa queda libre: las demás siguen en sus posiciones guardadas', uno && otra, `apuntada=${uno} otra=${otra}`);
    revisa('Posición fija', 'dos iPads apuntando a la vez no se pisan: al terminar uno, la cabeza del otro sigue libre', dos && suelta, `las dos libres=${dos}, suelta solo la primera=${suelta}`); }

  // ---------- 5. Grupos a mano ----------
  const fo = G('fondo'), fc = k => ch(fo, k);
  const gi = nom => (gamas.find(e => e.n === nom) || gamas[0]).i;
  await dj.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Fuego')); await sleep(800);
  await get('/api/mano?grupo=fondo&d=' + [[fc('dimmer'), 255], [fc('r'), 0], [fc('g'), 0], [fc('b'), 255], [fc('w'), 0]].map(x => x.join(':')).join(','));
  let malMano = [];
  for (const [nom, nv] of [['Hielo', 2], ['Fiesta', 7], ['Rosa', 4]]){ await dj.evaluate(([i, nv]) => { djEstado.nivel = nv; djAplicar(i); }, [gi(nom), nv]); await sleep(600);
    const { s } = await muestrear(600); if (s.some(f => v(f, fc('dimmer')) !== 255 || v(f, fc('r')) !== 0 || v(f, fc('b')) !== 255)) malMano.push(nom); }
  await get('/api/master?v=30&ch=' + fc('dimmer')); await sleep(500); mm = await muestrear(500);
  if (mm.s.some(f => v(f, fc('dimmer')) !== 255)) malMano.push('intensidad general');
  await get('/api/master?v=100&ch=' + fc('dimmer'));
  await get('/api/momento?nombre=tombola_gira'); await sleep(500); mm = await muestrear(600);
  if (mm.s.some(f => v(f, fc('dimmer')) !== 255 || v(f, fc('b')) !== 255)) malMano.push('juego (tómbola)');
  await get('/api/momento?nombre=base_juegos'); await sleep(300);
  revisa('A mano', 'un grupo a mano (pared en azul) no lo cambian las escenas, el Fiesta, la intensidad general ni un juego', !malMano.length, malMano.join(', '));
  // fuera de los juegos (los juegos quedan exentos del «sin verde», como en los candados de Kennedy): el DJ aprieta una escena
  await dj.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Rosa')); await sleep(600);
  await get('/api/mano?grupo=fondo&d=' + [[fc('dimmer'), 255], [fc('r'), 0], [fc('g'), 255], [fc('b'), 0], [fc('w'), 0]].map(x => x.join(':')).join(',')); await sleep(400);
  mm = await muestrear(400);
  revisa('A mano', 'a mano tampoco sale verde (regla de Kennedy)', mm.s.every(f => v(f, fc('g')) <= Math.max(v(f, fc('r')), v(f, fc('b')))), 'verde ' + v(mm.s[0], fc('g')));
  let e1 = await get('/api/estado');
  revisa('A mano', 'el estado avisa qué grupos están a mano (para el panel)', Array.isArray(e1.mano) && e1.mano.includes('fondo'), JSON.stringify(e1.mano));
  await get('/api/apagar?f=0'); await sleep(500); e1 = await get('/api/estado'); mm = await muestrear(400);
  revisa('A mano', 'APAGAR TODO suelta los grupos a mano y apaga todo', e1.mano.length === 0 && mm.s.every(f => v(f, fc('dimmer')) === 0), JSON.stringify(e1.mano));
  { const mi = G('mini'); await dj.evaluate(i => { djEstado.nivel = 7; djAplicar(i); }, gi('Fiesta')); await sleep(1200);
    const m0 = (await muestrear(1500)).s, movia = m0.some(f => v(f, ch(mi, 'pan')) !== v(m0[0], ch(mi, 'pan')) || v(f, ch(mi, 'tilt')) !== v(m0[0], ch(mi, 'tilt')));
    await get('/api/mano?grupo=mini&d=' + ch(mi, 'dimmer') + ':255,' + ch(mi, 'w') + ':255'); await sleep(300);
    const { s } = await muestrear(1500); const p0 = v(s[0], ch(mi, 'pan')), t0 = v(s[0], ch(mi, 'tilt'));
    const quieto = s.every(f => v(f, ch(mi, 'pan')) === p0 && v(f, ch(mi, 'tilt')) === t0);
    await get('/api/mano?soltar=mini'); await sleep(300);
    revisa('A mano', 'un grupo a mano queda quieto: aunque la escena mueva las mini, su pan y tilt no cambian', quieto && movia, `antes se movian=${movia}, a mano pan ${p0} tilt ${t0}`); }
  // desde el panel (Zonas): el botón «Dejar a mano» y «Soltar todos»
  await ipad.click('nav button[data-t="zonas"]'); await sleep(400);
  await ipad.evaluate(() => { const c = [...document.querySelectorAll('#zoneList .zone')].find(z => /Pared/.test(z.textContent)); c.querySelector('.sw[data-c="rojo"]').click(); });
  await sleep(500);
  await ipad.evaluate(() => { const c = [...document.querySelectorAll('#zoneList .zone')].find(z => /Pared/.test(z.textContent)); c.querySelector('.manoBtn').click(); });
  await sleep(1500);
  e1 = await get('/api/estado'); const marc = await ipad.evaluate(() => [...document.querySelectorAll('#zoneList .zone.mano h3')].map(h => h.textContent));
  await ipad.screenshot({ path: path.join(tmp, 'ipad-frida-zonas.png') });
  revisa('A mano', 'desde Zonas: «Dejar a mano» deja la pared a mano (marcada en el panel)', e1.mano.includes('fondo') && marc.length === 1, JSON.stringify(e1.mano) + ' ' + marc.join(','));
  await ipad.evaluate(() => document.getElementById('manoSoltarTodos').click()); await sleep(1000); e1 = await get('/api/estado');
  revisa('A mano', 'desde Zonas: «Soltar todos» los devuelve al programa', e1.mano.length === 0, JSON.stringify(e1.mano));

  // ---------- 6. PÁNICO ----------
  await dj.evaluate(i => { djEstado.nivel = 7; djAplicar(i); }, gi('Fiesta')); await sleep(800);
  await dj.evaluate(() => djEstrobo()); await sleep(600);
  await get('/api/mano?grupo=fondo&d=' + fc('dimmer') + ':255,' + fc('b') + ':255');
  await ipad.click('#panicoBtn'); await sleep(700);
  const antes = (await get('/api/estado')).salida.map(Number);
  const panMal = s => { const x = []; s.forEach(f => { for (let c = 1; c <= 512; c++){ const b = BASE_PAN.find(q => q[0] === c), fx = FIJOS.find(q => q[0] === c);
      const esp = b ? b[1] : fx ? fx[1] : QUEDAN.includes(c) ? v(antes, c) : 0; if (v(f, c) !== esp) x.push((nombreCh[c] || c) + '=' + v(f, c)); } }); return [...new Set(x)]; };
  const banda = await ipad.evaluate(() => document.getElementById('panicoBanda').classList.contains('on') && document.getElementById('panicoTxt').textContent);
  await ipad.screenshot({ path: path.join(tmp, 'ipad-frida-panico.png') });
  mm = await muestrear(1500); let pm = panMal(mm.s);
  revisa('Pánico', 'PÁNICO (luz base) con Fiesta, estrobo y un grupo a mano: solo el frente en blanco cálido pleno, todo lo demás apagado, las cabezas quietas', !pm.length, pm.slice(0, 6).join(', '));
  revisa('Pánico', 'el panel muestra la franja roja de pánico con «Negro total» y «Volver al programa»', !!banda, String(banda));
  await dj.evaluate(i => { djEstado.nivel = 6; djAplicar(i); }, gi('Galaxia')); await get('/api/momento?nombre=tombola_gira'); await sleep(800);
  mm = await muestrear(1500); pm = panMal(mm.s);
  revisa('Pánico', 'con el pánico puesto, otra escena y un juego con estrobo no cambian nada', !pm.length, pm.slice(0, 6).join(', '));
  await ipad.click('#panicoNegro'); await sleep(600); mm = await muestrear(800);
  const negro = mm.s.every(f => { for (let c = 1; c <= 512; c++){ const fx = FIJOS.find(q => q[0] === c); const esp = fx ? fx[1] : QUEDAN.includes(c) ? v(antes, c) : 0; if (v(f, c) !== esp) return false; } return true; });
  revisa('Pánico', 'NEGRO TOTAL: todo apagado (los canales fijos siguen en su valor y las cabezas no se mueven)', negro && (await get('/api/estado')).panico === 'negro');
  await get('/api/panico?modo=xyz'); await get('/api/panico'); await sleep(300);
  revisa('Pánico', 'una orden de pánico mal escrita no lo quita (solo «Volver al programa»)', (await get('/api/estado')).panico === 'negro');
  // reinicio del programa: el pánico sigue (misma noche)
  dell.kill(); await sleep(800); errDell = await arrancar(); await sleep(800);
  e1 = await get('/api/estado'); mm = await muestrear(600);
  revisa('Pánico', 'si el programa se reinicia, el pánico sigue puesto (misma noche) y queda en el registro', e1.panico === 'negro' && mm.s.every(f => BASE_PAN.every(([c]) => v(f, c) === 0)) && /sigue el PANICO/.test(leerRegistro()), e1.panico);
  { const movidas = QUEDAN.filter(c => mm.s.some(f => v(f, c) !== v(antes, c)));
    revisa('Pánico', 'al reiniciar con el pánico puesto, las cabezas no se mueven (quedan donde estaban al apretarlo)', !movidas.length && QUEDAN.some(c => v(antes, c) !== 0), movidas.map(c => nombreCh[c] || c).slice(0, 6).join(', ')); }
  await get('/api/panico?modo=no'); await sleep(300);
  await dj.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Hielo')); await sleep(1200); mm = await muestrear(600);
  e1 = await get('/api/estado');
  revisa('Pánico', '«Volver al programa»: las escenas vuelven a mandar', e1.panico === '' && mm.s.some(f => v(f, ch(G('fondo'), 'dimmer')) > 0 || v(f, ch(G('fondo'), 'b')) > 0));
  revisa('Panel', 'sin errores en los paneles durante toda la prueba', !ipad.errs.length && !dj.errs.length, ipad.errs.concat(dj.errs).slice(0, 2).join(' | '));
  ['ipad-frida.png', 'ipad-frida-seguir.png', 'ipad-frida-zonas.png', 'ipad-frida-panico.png', 'dj-frida.png'].forEach(f => { try { fs.copyFileSync(path.join(tmp, f), path.join(process.env.CAPTURAS || tmp, f)); } catch(e){} });
  console.log('capturas en ' + (process.env.CAPTURAS || tmp));
  fin();
})().catch(e => { console.error(e); revisa('Prueba', 'la prueba terminó sin errores', false, e.message); fin(); });
