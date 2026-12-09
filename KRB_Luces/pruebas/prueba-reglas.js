// PRUEBA DE REGLAS (Code 0 / Cote, 5 dic: «que no vuelvan a repetirse»). OBLIGATORIA antes de cada publicación a luces-estable.
// 1) Compila el programa del Dell igual que Windows (Add-Type trata las advertencias como errores): mcs -warnaserror.
// 2) Revisa que cada archivo del programa esté en la lista del instalador y que el C# no tenga caracteres raros fuera de comentarios.
// 3) Levanta el Dell simulado (con los candados de luces.json) y el panel real, recorre todas las gamas en los niveles 0 a 7,
//    las escenas de antes, Automático, Apagar, cabezas tomadas, el botón de estrobo y un momento de juego, y muestrea la salida
//    DMX cada 40 ms. Falla si se rompe una regla de Cote.
// Uso: node pruebas/prueba-reglas.js [carpeta KRB_Luces]     (RAPIDO=1 recorre menos escenas)
//      CONF=luces-frida.json node pruebas/prueba-reglas.js   (las mismas reglas con la configuracion de otro local; deja resultado-reglas-frida.txt)
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..')), P = 18090, BASE = `http://127.0.0.2:${P}`;
const RAPIDO = process.env.RAPIDO === '1';
const CONF = process.env.CONF || 'luces.json', OTRO = CONF !== 'luces.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
let fallas = 0, n = 0; const filas = [];
function revisa(regla, que, cond, detalle){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} [${regla}] ${que}${detalle ? ' — ' + detalle : ''}`); console.log(filas[filas.length - 1]); }
function fin(){ filas.push('', `${n - fallas} de ${n} revisiones OK`); console.log(filas.slice(-1)[0]);
  try { fs.writeFileSync(path.join(__dirname, OTRO ? 'resultado-reglas-' + CONF.replace(/^luces-|\.json$/g, '') + '.txt' : 'resultado-reglas.txt'), filas.join('\n') + '\n'); } catch(e){}
  process.exit(fallas ? 1 : 0); }

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbreglas-'));
  // ---------- 1. Compilación como en el Dell ----------
  const ps = fs.readFileSync(path.join(DIR, 'krb_luces.ps1'), 'utf8');
  const m = ps.match(/^\$cs = @'\r?\n([\s\S]*?)\r?\n'@/m);
  revisa('Compila', 'se encuentra el C# del programa', !!m);
  if (!m) return fin();
  fs.writeFileSync(path.join(tmp, 'krb.cs'), m[1]);
  let err = '';
  try { execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${tmp}/krb.dll ${tmp}/krb.cs`, { stdio: 'pipe' }); }
  catch(e){ err = String(e.stdout || '') + String(e.stderr || ''); }
  revisa('Compila', 'el programa compila sin NINGUNA advertencia (como Add-Type en Windows)', !err, err.split('\n').filter(l => /error|warning/i.test(l)).slice(0, 3).join(' | '));
  const sinPragma = m[1].split('\n').filter(l => !/^#pragma warning disable/.test(l)).join('\n'); fs.writeFileSync(path.join(tmp, 'krb2.cs'), sinPragma); err = '';
  try { execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${tmp}/krb2.dll ${tmp}/krb2.cs`, { stdio: 'pipe' }); }
  catch(e){ err = String(e.stdout || '') + String(e.stderr || ''); }
  revisa('Compila', 'también compila limpio sin el #pragma (no hay advertencias escondidas)', !err, err.split('\n').filter(l => /error|warning/i.test(l)).slice(0, 3).join(' | '));
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/dellsim.exe ${path.join(__dirname, OTRO ? 'dellsim-local.cs' : 'dellsim.cs')}`, { stdio: 'pipe' }); } catch(e){ revisa('Compila', 'Dell simulado', false, String(e.stdout)); return fin(); }
  if (fallas) return fin();

  // ---------- 2. Archivos ----------
  const inst = fs.readFileSync(path.join(DIR, 'instalar.ps1'), 'utf8');
  // la lista general y la de los archivos propios de otro local ($porLocal: solo se copian en ese local)
  const lista = [/^\$programa = @\(([^)]*)\)/m, /^\$porLocal = @\(([^)]*)\)/m].flatMap(re => ((inst.match(re) || [])[1] || '').split(',').map(x => x.trim().replace(/^"|"$/g, '')));
  const raiz = fs.readdirSync(DIR).filter(f => /\.(ps1|bat|vbs)$/i.test(f) || f === 'ipad.html');
  const faltan = raiz.filter(f => !lista.includes(f));
  revisa('Archivos', 'cada programa (.ps1, .bat, .vbs, ipad.html) está en la lista del instalador', !faltan.length, faltan.join(', '));
  // caracteres fuera de ASCII dentro del C#: solo se permiten en comentarios (Windows PowerShell lee el archivo sin BOM como ANSI)
  let enBloque = false; const raros = [];
  m[1].split('\n').forEach((l, i) => { let codigo = '';
    for (let k = 0; k < l.length; k++){ if (enBloque){ if (l.startsWith('*/', k)){ enBloque = false; k++; } continue; }
      if (l.startsWith('/*', k)){ enBloque = true; k++; continue; } if (l.startsWith('//', k)) break; codigo += l[k]; }
    if (/[^\x00-\x7F]/.test(codigo)) raros.push(i + 49); });
  revisa('Archivos', 'el C# no tiene letras con tilde ni símbolos fuera de los comentarios', !raros.length, raros.slice(0, 5).join(', '));
  const va = path.join(DIR, 'volver-atras.ps1');
  revisa('Archivos', 'volver-atras.ps1 existe y es solo ASCII', fs.existsSync(va) && !/[^\x00-\x7F]/.test(fs.readFileSync(va, 'utf8')));
  revisa('Archivos', 'el vigilante corre volver-atras.ps1 antes de abrir la suite', /volver-atras\.ps1[\s\S]*krb_luces\.ps1/.test(fs.readFileSync(path.join(DIR, 'INICIAR_OCULTO.vbs'), 'latin1')));

  // ---------- 3. Reglas en la salida del Dell ----------
  const dd = path.join(tmp, 'dell'); fs.mkdirSync(dd); execSync(`cp -r ${DIR}/. ${dd}/`);
  if (OTRO){ fs.copyFileSync(path.join(dd, CONF), path.join(dd, 'luces.json'));          // como lo deja instalar.ps1 -Local
    const mo = path.join(dd, 'momentos-' + CONF.replace(/^luces-|\.json$/g, '') + '.txt'); if (fs.existsSync(mo)) fs.copyFileSync(mo, path.join(dd, 'momentos.txt')); }
  require('./candados')(dd);
  const conf = JSON.parse(fs.readFileSync(path.join(dd, 'luces.json'), 'utf8').replace(/^﻿/, ''));
  const G = id => conf.grupos.find(g => g.id === id), ch = (g, k) => g.direccion - 1 + g.canales[k];
  const bl = conf.colores.blanco_calido, seg = conf.seguir.grupos.map(G);
  const FIJOS = [].concat(...conf.grupos.map(g => Object.entries(g.fijos || {}).map(([c, v]) => [g.direccion - 1 + +c, v])));
  const PLENO = conf.grupos.filter(g => g.dimmer_pleno).map(g => ch(g, 'dimmer'));
  const RGB = conf.grupos.filter(g => g.canales.r && g.canales.g && g.canales.b).map(g => [g.id, ch(g, 'r'), ch(g, 'g'), ch(g, 'b')]);
  const fr = G('frontales'), FRENTE = [['dimmer', 255], ['r', bl.r], ['g', bl.g], ['b', bl.b], ['w', bl.w]].filter(([k]) => fr.canales[k]).map(([k, v]) => [ch(fr, k), v]);
  const CABCOL = [].concat(...seg.map(g => ['r', 'g', 'b', 'w'].filter(k => g.canales[k]).map(k => [ch(g, k), bl[k], g.id])));
  const CARA = seg.slice(0, 2).map(g => ch(g, 'dimmer'));
  const POS = [].concat(...seg.map(g => [ch(g, 'pan'), ch(g, 'tilt')]));
  const nombreCh = {}; conf.grupos.forEach(g => Object.entries(g.canales).forEach(([k, c]) => nombreCh[g.direccion - 1 + c] = g.id + '.' + k));

  const dell = spawn('mono', [path.join(tmp, 'dellsim.exe'), dd, String(P), '600'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let cand = ''; dell.stderr.on('data', d => cand += d);
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  revisa('Candados', 'el Dell carga los candados de luces.json', /fijos \d+/.test(cand), cand.trim());

  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1024, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/dj'); await sleep(5000);
  // cabezas con posicion fija (Frida): se simula que ya se apuntaron y guardaron en el local (escenario), para revisar las mismas reglas
  const FIJAS = conf.grupos.filter(g => g.posicion_fija);
  if (FIJAS.length) await get('/api/posiciones?d=' + encodeURIComponent(FIJAS.map(g => g.id + ':128:60').join('|')));

  const muestrear = async ms => { const s = []; const t0 = Date.now(); let ef = [];
    while (Date.now() - t0 < ms){ const e = await get('/api/estado'); s.push([Date.now() - t0, e.salida.map(Number)]); ef = e.efectos; await sleep(40); }
    return { s, ef }; };
  const v = (fr, c) => fr[c - 1];
  // reglas: devuelve la lista de lo que se rompió
  function reglas({ s, ef }, o){
    const mal = [], ult = s[s.length - 1][1];
    if (!ef.includes('dj-estrobo') && !o.juego){
      for (let c = 1; c <= 512; c++){ const xs = s.map(q => q[1][c - 1]); if (xs.every(x => x === xs[0])) continue;
        for (let i = 0; i < s.length; i++){ let j = i, cambios = 0, dir = 0, last = xs[i];
          while (j + 1 < s.length && s[j + 1][0] - s[i][0] <= 1000){ j++; const d = xs[j] - last; if (Math.abs(d) > 40){ const nd = Math.sign(d); if (nd !== dir){ cambios++; dir = nd; } last = xs[j]; } }
          if (cambios >= 3){ mal.push(`estrobo en ${nombreCh[c] || c}`); break; } } }
    }
    FIJOS.forEach(([c, val]) => { if (s.some(q => v(q[1], c) !== val)) mal.push(`canal fijo ${nombreCh[c] || c} distinto de ${val}`); });
    if (!o.juego){
      PLENO.forEach(c => { const x = s.find(q => v(q[1], c) > 0 && v(q[1], c) < 255); if (x) mal.push(`master de mini ${c} en ${v(x[1], c)} (estrobo)`); });
      RGB.forEach(([id, r, g, bb]) => { const x = s.find(q => v(q[1], g) > Math.max(v(q[1], r), v(q[1], bb))); if (x) mal.push(`verde en ${id} (${v(x[1], r)},${v(x[1], g)},${v(x[1], bb)})`); });
    }
    if (o.frente){
      FRENTE.forEach(([c, val]) => { if (s.some(q => v(q[1], c) !== val)) mal.push(`frontales ${nombreCh[c]} no es blanco cálido pleno (${v(ult, c)} en vez de ${val})`); });
      CABCOL.forEach(([c, val, id]) => { if ((o.tomadas || []).includes(c)) return; if (s.some(q => v(q[1], c) !== val)) mal.push(`${nombreCh[c]} no es blanco (${v(ult, c)})`); });
      CARA.forEach(c => { if ((o.tomadas || []).includes(c)) return; if (s.some(q => v(q[1], c) !== 255)) mal.push(`${nombreCh[c]} apagado`); });
      if (o.fijasPos) POS.forEach(c => { if (new Set(s.map(q => v(q[1], c))).size > 1) mal.push(`${nombreCh[c]} se mueve`); });
    }
    return [...new Set(mal)];
  }

  // 3a. Gamas x niveles 0 a 7
  const gamas = await p.evaluate(() => DJ_ESCENAS.map((e, i) => ({ i, n: e.n, gama: !!e.gama, vieja: !!e.vieja, grupo: e.grupo })));
  const listaG = gamas.filter(e => e.gama); const usarG = RAPIDO ? listaG.filter((e, k) => k % 4 === 0) : listaG;
  let malG = [];
  for (const e of usarG) for (let nv = 0; nv <= 7; nv++){
    await p.evaluate(([i, nv]) => { djEstado.nivel = nv; djAplicar(i); }, [e.i, nv]); await sleep(1200);
    const r = reglas(await muestrear(RAPIDO ? 1500 : 2200), { frente: nv >= 2 && nv <= 6, fijasPos: nv >= 2 && nv <= 6 });
    if (r.length) malG.push(`${e.n} nivel ${nv}: ${r.slice(0, 3).join('; ')}`);
  }
  revisa('Gamas', `${usarG.length} gamas x 8 niveles: sin estrobo, sin verde, minis plenas, canales fijos, frente y cabezas en blanco al escenario (2 a 6)`, !malG.length, malG.slice(0, 4).join(' || '));

  // 3b. Escenas de antes (las piden aparatos viejos): sin estrobo, sin verde; en Previa y Show, frente y cabezas en blanco
  const viejas = gamas.filter(e => e.vieja); const usarV = RAPIDO ? viejas.filter((e, k) => k % 6 === 0) : viejas;
  let malV = [];
  for (const e of usarV){
    const modo = await p.evaluate(i => { djEstado.nivel = 4; djAplicar(i); return djModo(DJ_ESCENAS[i]); }, e.i); await sleep(1000);
    const r = reglas(await muestrear(1300), { frente: modo === 'Previa' || modo === 'Show' });
    if (r.length) malV.push(`${e.grupo} · ${e.n}: ${r.slice(0, 2).join('; ')}`);
  }
  revisa('Viejas', `${usarV.length} escenas de antes: sin estrobo, sin verde, minis plenas; Previa y Show con frente y cabezas en blanco`, !malV.length, malV.slice(0, 4).join(' || '));

  const gi = n => (listaG.find(e => e.n === n) || listaG[0]).i;
  // 3c. Automático encendido
  await p.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Hielo')); await sleep(800);
  await p.evaluate(() => { if (!djEstado.auto) $('djAuto').onclick(); }); await sleep(1200);
  let r = reglas(await muestrear(5000), { frente: true });
  revisa('Auto', 'con el Automático encendido en el Show se cumplen las reglas', !r.length, r.slice(0, 3).join('; '));
  await p.evaluate(() => { if (djEstado.auto) $('djAuto').onclick(); }); await sleep(500);

  // 3d. Cabeza tomada: el candado no la toca (sigue roja donde la dejó el operador)
  await p.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Brasas')); await sleep(1000);
  const TOM = await p.evaluate(async () => { const id = segIds()[0], g = grupo(id);
    djSeg.activo = true; djSeg.sel = '0'; await djTomarDell();          // primero se toma (como el panel) y después se mueve
    await api('/api/set?d=' + serial(valoresGrupo(g, { color: 'rojo', intensidad: 100, pan: 30, tilt: 40, zoom: 0 })) + '&f=0');
    return canalesDe([id]); });
  await sleep(1200); let mm = await muestrear(2000);
  const s1 = seg[0], rojo = mm.s.every(q => v(q[1], ch(s1, 'r')) > 200 && v(q[1], ch(s1, 'g')) < 30 && v(q[1], ch(s1, 'w')) < 30);
  const ult1 = mm.s[mm.s.length - 1][1], rgbw1 = ['r', 'g', 'b', 'w'].map(k => v(ult1, ch(s1, k))).join(',') + ' tomados=' + TOM.join(',');
  r = reglas(mm, { frente: true, tomadas: TOM });
  revisa('Tomadas', 'en el Show, la cabeza tomada sigue roja (el candado no la pasa a blanco) y las demás reglas se cumplen', rojo && !r.length, (rojo ? '' : 'la cabeza 1 no quedó roja (' + rgbw1 + '); ') + r.slice(0, 3).join('; '));
  await p.evaluate(async () => { djSeg.activo = false; await djTomarDell(); }); await sleep(800);

  // 3e. Botón de estrobo: en Fiesta sí hace estrobo; en la Previa no
  await p.evaluate(i => { djEstado.nivel = 7; djAplicar(i); }, gi('Hielo')); await sleep(1000);
  await p.evaluate(() => djEstrobo()); await sleep(800); mm = await muestrear(1500);
  const conEst = mm.ef.includes('dj-estrobo') && reglas({ s: mm.s, ef: [] }, {}).some(x => x.startsWith('estrobo'));
  revisa('Estrobo', 'en Fiesta, el botón de estrobo sí hace estrobo (solo con su botón)', conEst);
  await p.evaluate(() => djEstrobo()); await sleep(800);
  await p.evaluate(i => { djEstado.nivel = 2; djAplicar(i); }, gi('Hielo')); await sleep(1000);
  await p.evaluate(() => djEstrobo()); await sleep(800); mm = await muestrear(1500); r = reglas(mm, { frente: true });
  revisa('Estrobo', 'en la Previa el botón de estrobo no hace nada', !mm.ef.includes('dj-estrobo') && !r.length, r.slice(0, 3).join('; '));

  // 3f. Apagar: queda todo apagado (los candados del frente no prenden nada)
  await p.evaluate(i => { djEstado.nivel = 4; djAplicar(i); }, gi('Hielo')); await sleep(1000);
  await p.evaluate(() => $('djApagar').onclick()); await sleep(2500); mm = await muestrear(1500);
  const prendidas = [...FRENTE.filter(([c]) => fr.canales.dimmer && c === ch(fr, 'dimmer')).map(([c]) => c), ...CARA, ...PLENO].filter(c => mm.s.some(q => v(q[1], c) > 0));
  revisa('Apagar', 'Apagar deja apagados el frente, las cabezas y las mini', !prendidas.length, prendidas.map(c => nombreCh[c]).join(', '));

  // 3g. Momento de juego con estrobo: queda exento (se ve el estrobo), pero los canales fijos siguen en 0
  await get('/api/momento?nombre=tombola_gira'); await sleep(1200); mm = await muestrear(1500);
  const juegoEst = reglas({ s: mm.s, ef: [] }, {}).some(x => x.startsWith('estrobo')); r = reglas(mm, { juego: true });
  revisa('Juegos', 'un momento de juego con estrobo (tómbola) queda exento y se ve su estrobo; canales fijos en 0', juegoEst && !r.length, (juegoEst ? '' : 'no se vio el estrobo del juego; ') + r.join('; '));
  await get('/api/momento?nombre=base_juegos'); await sleep(500);

  revisa('Panel', 'sin errores en el panel', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close(); dell.kill(); fin();
})().catch(e => { console.error(e); revisa('Prueba', 'la prueba terminó sin errores', false, e.message); fin(); });
