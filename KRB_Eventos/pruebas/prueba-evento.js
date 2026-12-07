// PRUEBA DE LUCES DE EVENTOS KRB (Code 4). Obligatoria antes de entregar el ZIP de un evento.
// 1) Compila el motor (motor/krb_eventos.ps1) igual que Windows (Add-Type): mcs -warnaserror, con y sin #pragma.
// 2) Revisa que no quede nada de red hacia afuera (tunel, actualizacion, Sala, avisos, OBS) y que la parte PowerShell sea ASCII.
// 3) Revisa los equipos del evento (direcciones, bloques sin pisarse, estrobo solo donde se marca, espejo de las cabezas).
// 4) Levanta el notebook simulado con el panel real (panel/panel.html) y el programa del evento; pone todos los momentos con
//    «Siguiente» y muestrea la salida DMX cada 40 ms: sin estrobo, verde solo donde se marca, canales fijos, frente parejo y prendido.
// 5) Botones: Estrobo (solo mientras se mantiene, solo en sus grupos y nunca en la Previa), Blackout, Apagar, Cabezas; y el click.
// Uso: node pruebas/prueba-evento.js [carpeta del evento]   (sin carpeta: el evento mas reciente de eventos/)
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const BASEDIR = path.join(__dirname, '..'), A = require('../simulador/armar.js'), DIR = A.carpeta(process.argv[2]), P = 18190, BASE = `http://127.0.0.2:${P}`;
const EVENTO = path.basename(DIR);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
let fallas = 0, n = 0; const filas = [];
function revisa(regla, que, cond, detalle){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} [${regla}] ${que}${detalle ? ' — ' + detalle : ''}`); console.log(filas[filas.length - 1]); }
let dell = null, nav = null;
function fin(){ filas.push('', `${n - fallas} de ${n} revisiones OK`); console.log(filas.slice(-1)[0]);
  try { fs.writeFileSync(path.join(DIR, 'resultado-prueba.txt'), filas.join('\n') + '\n'); } catch(e){}
  try { if (dell) dell.kill(); } catch(e){} try { if (nav) nav.close(); } catch(e){}
  setTimeout(() => process.exit(fallas ? 1 : 0), 300); }

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbeventos-'));
  // ---------- 1. Compilacion ----------
  const ps = fs.readFileSync(path.join(BASEDIR, 'motor', 'krb_eventos.ps1'), 'utf8');
  const m = ps.match(/^\$cs = @'\r?\n([\s\S]*?)\r?\n'@/m);
  revisa('Compila', 'se encuentra el C# del motor', !!m); if (!m) return fin();
  fs.writeFileSync(path.join(tmp, 'k.cs'), m[1]);
  const compila = (f, out) => { try { execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${out} ${f}`, { stdio: 'pipe' }); return ''; } catch(e){ return String(e.stdout || '') + String(e.stderr || ''); } };
  let err = compila(`${tmp}/k.cs`, `${tmp}/krb.dll`);
  revisa('Compila', 'el motor compila sin NINGUNA advertencia (-warnaserror)', !err, err.split('\n').filter(l => /error|warning/i.test(l)).slice(0, 3).join(' | '));
  fs.writeFileSync(path.join(tmp, 'k2.cs'), m[1].split('\n').filter(l => !/^#pragma warning disable/.test(l)).join('\n'));
  err = compila(`${tmp}/k2.cs`, `${tmp}/krb2.dll`);
  revisa('Compila', 'tambien compila limpio sin el #pragma', !err, err.split('\n').filter(l => /error|warning/i.test(l)).slice(0, 3).join(' | '));
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/showsim.exe ${path.join(__dirname, 'showsim.cs')}`, { stdio: 'pipe' }); } catch(e){ revisa('Compila', 'notebook simulado', false, String(e.stdout)); return fin(); }
  // detector de golpes con un click sintetico (con ruido y graves en el mismo canal)
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/detector.exe ${path.join(__dirname, 'detector.cs')}`, { stdio: 'pipe' });
    const out = execSync(`cd ${tmp} && mono detector.exe`).toString().trim().split('\n').map(l => l.split(' ').map(Number));
    revisa('Click', 'el detector cuenta los golpes del click (fuerte, medio y bajo, con musica y ruido en el canal)', out.length === 3 && out.every(([nv, e, d]) => Math.abs(e - d) <= 1), out.map(([nv, e, d]) => `nivel ${nv}: ${d} de ${e}`).join(', '));
    revisa('Click', '15 s de solo musica en el canal antes del click: ningun golpe falso y la pista no parte', out.length === 3 && out.every(x => x[3] === 0) && out[0][4] === 0, out.map(x => x[3] + '/' + x[4]).join(' '));
  } catch(e){ revisa('Click', 'prueba del detector', false, String(e.stdout || e.message)); }
  // cambios por numero de golpe (pistas finales con click, 7 dic): CUE|g|N se pone justo en el golpe N
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/golpecue.exe ${path.join(__dirname, 'golpecue.cs')}`, { stdio: 'pipe' });
    const out = execSync(`cd ${tmp} && mono golpecue.exe`).toString().trim();
    revisa('Click', 'un cambio con numero de golpe (CUE|g|N) se pone justo en ese golpe del click', out === 'A 9\nB 13', out.replace(/\n/g, ', '));
  } catch(e){ revisa('Click', 'prueba de cambios por numero de golpe', false, String(e.stdout || e.message)); }
  // click con voz encima (pistas definitivas, 7 dic): con la grilla de la pista (GRID|) el motor cuenta los golpes exactos y pone cada
  // cambio en su golpe; sin grilla, la misma voz le hace contar golpes de mas (asi se ve que la prueba tiene voz de verdad)
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/vozgrilla.exe ${path.join(__dirname, 'vozgrilla.cs')}`, { stdio: 'pipe' });
    const corre = arg => execSync(`cd ${tmp} && mono vozgrilla.exe ${arg}`).toString().trim().split('\n').map(l => l.split(' '));
    for (const fr of [1024, 256]){
      const con = corre('con ' + fr), sin = corre('sin ' + fr), gol = o => o.find(l => l[0] === 'GOLPES') || [], cues = con.filter(l => l[0] === 'CUE');
      revisa('Click', `click con voz encima (búferes de ${fr}): con la grilla cuenta los golpes exactos (también 2 que no suenan) y cada cambio cae en su golpe (menos de 30 ms)`,
        gol(con)[1] === gol(con)[2] && (con.find(l => l[0] === 'GRILLA') || [])[1] === '1' && cues.length === 3 && cues.every(l => Math.abs(+l[3]) < 30),
        `golpes ${gol(con)[1]} de ${gol(con)[2]}; cambios ${cues.map(l => l[1] + ' golpe ' + l[2] + ': ' + l[3] + ' ms').join(', ')}`);
      revisa('Click', `click con voz encima (búferes de ${fr}): sin grilla, el detector solo se equivoca (la prueba tiene voz de verdad)`, Math.abs(+gol(sin)[1] - +gol(sin)[2]) >= 5, `sin grilla: ${gol(sin)[1]} de ${gol(sin)[2]}`);
    }
  } catch(e){ revisa('Click', 'prueba del click con voz', false, String(e.stdout || e.message)); }
  // corte del click sin luz base (despues de Apagar): al volver sigue la misma pista en su golpe, no salta a la siguiente
  try { execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/vuelve.exe ${path.join(__dirname, 'vuelve.cs')}`, { stdio: 'pipe' });
    const out = execSync(`cd ${tmp} && mono vuelve.exe`).toString().trim().split('\n').map(l => l.split(' ')), f = out.find(l => l[0] === 'FIN') || [], c = out.find(l => l[0] === 'CORTE') || [];
    revisa('Click', 'corte de 7 s del click sin luz base: la pista se da por terminada y al volver el click sigue la misma (enganchada a su grilla), no salta a la siguiente',
      c[1] === '0' && f[1] === 'a' && +f[2] >= 27 && +f[2] <= 30 && f[3] === '1', out.map(l => l.join(' ')).join(', '));
  } catch(e){ revisa('Click', 'prueba del corte sin luz base', false, String(e.stdout || e.message)); }
  // pista equivocada y reinicio (Code 0, 7 dic): click sintetico en la hora de cada golpe de las grillas reales del programa, con voz
  // encima de las cuentas (nivel 0,10). Si suena otra pista que la esperada, el motor se engancha a la que calza; si la banda reinicia
  // la pista o pasa a otra, se re-engancha desde la cuenta nueva sin quedar corrido; si el click solo se corto, sigue donde iba
  try { const vm = require('vm'), cx = {}; vm.runInNewContext(fs.readFileSync(path.join(DIR, 'programa.js'), 'utf8') + ';this.G=typeof GRILLA_CLICK!=="undefined"?GRILLA_CLICK:{};this.P=PISTAS.map(x=>x.id);', cx);
    const ids = cx.P.filter(i => cx.G[i]);
    if (ids.length >= 2) {
      fs.writeFileSync(path.join(tmp, 'grillas.txt'), ids.map(i => i + ' ' + cx.G[i].join(',')).join('\n') + '\n');
      execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/pistas.exe ${path.join(__dirname, 'pistas.cs')}`, { stdio: 'pipe' });
      const { exec } = require('child_process'), has = i => ids.includes(i) ? i : null;
      const corre = c => new Promise(r => exec(`cd ${tmp} && VOZ=0.10 mono pistas.exe grillas.txt ${c} 1024`, (e, so) => { const l = String(so || '').trim().split('\n').map(x => x.split(' '));
        const f = l.find(x => x[0] === 'FIN') || [], s = l.find(x => x[0] === 'ESP') || []; r({ c, f, s, ok: f[1] === s[1] && f[2] === s[2] && f[3] === '1' }); }));
      // pares de tempo parecido en la cuenta (Mix 2, Mix 4, Kiss On My List, Just Can't Get Enough) y pares distintos
      const par = (p, q) => has(p) && has(q) ? [p, q] : [ids[0], ids[1]];
      const eq = [par('mix2', 'mix4'), par('mix4', 'jcge'), par('jcge', 'koml'), par('koml', 'mix2'), par('mix1', 'dsb'), par('sexo', 'mix3')].map(([p, q]) => `equivocada ${p} ${q}`);
      const r1 = await Promise.all(eq.map(corre));
      revisa('Click', 'pista equivocada: si suena otra pista que la esperada (también de tempo parecido), el motor se engancha a la que suena, en su golpe exacto, y lo avisa', r1.every(x => x.ok && /^otra/.test(x.f[4] || '')),
        r1.map(x => `${x.c.split(' ').slice(1).join(' se espera ')}: ${x.f[1]} ${x.f[2]}/${x.s[2]} ${x.f[4]}`).join(', '));
      const p0 = has('mix3') || ids[0], p1 = has('jcge') || ids[1], p2 = has('koml') || ids[0];
      const r2 = await Promise.all([`reinicio ${p0} 0`, `reinicio ${p1} 3`, `reinicio ${p2} 3`].map(corre));
      revisa('Click', 'la banda reinicia la pista a la mitad (sin pausa o con 3 s de pausa): se re-engancha desde la cuenta nueva sin quedar corrido', r2.every(x => x.ok && /^reinicio/.test(x.f[4] || '')),
        r2.map(x => `${x.c}: ${x.f[1]} ${x.f[2]}/${x.s[2]} ${x.f[4]}`).join(', '));
      const q1 = has('dsb') || ids[1], q2 = has('sexo') || ids[1];
      const r3 = await Promise.all([`otra ${p1} ${q1}`, `otra ${has('mix4') || ids[0]} ${q2}`, `corte ${has('mix2') || ids[0]}`].map(corre));
      revisa('Click', 'se para la pista y parte otra (fuera de orden): se engancha a la nueva desde su cuenta; si solo se cortó el cable del click, sigue la misma donde iba', r3.every(x => x.ok && /^(otra|corte)/.test(x.f[4] || '')),
        r3.map(x => `${x.c}: ${x.f[1]} ${x.f[2]}/${x.s[2]} ${x.f[4]}`).join(', '));
      const r4 = await Promise.all([`coincide ${has('mix1') || ids[0]}`, `tecla ${has('mix2') || ids[0]}`, `tecla ${p1}`].map(corre));
      revisa('Click', 'reinicio con la cuenta nueva justo sobre los golpes de antes: donde el tempo cambia se re-engancha solo; donde es parejo, el operador toca la pista en el panel y queda en su golpe exacto', r4.every(x => x.ok),
        r4.map(x => `${x.c}: ${x.f[1]} ${x.f[2]}/${x.s[2]} ${x.f[4]}`).join(', '));
    }
  } catch(e){ revisa('Click', 'prueba de pista equivocada y reinicio', false, String(e.stdout || e.message)); }
  // el programa de las pistas finales trae cambios por golpe, en orden
  { const txt = fs.readFileSync(path.join(DIR, 'programa.js'), 'utf8'), nf = (txt.match(/final:true/g) || []).length;
    const gs = (txt.match(/, g:\d+/g) || []).length;
    revisa('Click', 'las pistas finales con click traen cambios por numero de golpe', !nf || gs > 0, nf + ' pistas finales, ' + gs + ' cambios por golpe'); }
  if (fallas) return fin();

  // ---------- 2. Sin red hacia afuera, ASCII ----------
  const fuera = ps.replace(m[0], '');                                          // la parte PowerShell
  const red = ['cantabingo', 'github', 'cloudflared', 'tunel.yml', 'Revisar-Actualizacion', 'Subir-Registro', 'Revisar-Tunel', 'Obs]::Iniciar', 'instalar.ps1 -', 'ntfy'];
  const hay = red.filter(w => fuera.split('\n').some(l => !/^\s*#/.test(l) && l.includes(w)));
  revisa('Sin red', 'krb_eventos.ps1 no abre tunel, no se actualiza, no sube registros, no usa la Sala, OBS ni avisos', !hay.length, hay.join(', '));
  revisa('Sin red', 'la Sala queda vacia (el motor no pregunta nada a internet)', /\[KRB\.Web\]::SalaUrl = ""/.test(fuera) && /if \(SalaUrl == ""\) return "";/.test(m[1]));
  const html = fs.readFileSync(path.join(BASEDIR, 'panel', 'panel.html'), 'utf8'), prog = fs.readFileSync(path.join(DIR, 'programa.js'), 'utf8');
  revisa('Sin red', 'el panel y el programa del evento no cargan nada de internet', !/(src|href)=["']https?:/i.test(html) && !/fetch\(['"]https?:/.test(html) && !/https?:\/\//.test(prog));
  revisa('Sin red', 'nada de Kennedy ni de los locales en la parte PowerShell, el panel ni el evento', !/kennedy|cantabingo|mercado|frida|tobalaba/i.test(ps.replace(m[0], '').split('\n').filter(l => !/^\s*#/.test(l)).join('\n') + html + prog));
  const noAscii = fuera.split('\n').map((l, i) => [i, l]).filter(([i, l]) => /[^\x00-\x7F]/.test(l));
  revisa('ASCII', 'la parte PowerShell es solo ASCII (Windows la lee como ANSI)', !noAscii.length, noAscii.slice(0, 3).map(x => x[1].slice(0, 60)).join(' | '));
  for (const f of ['INICIAR.bat', 'DETENER.bat']) { const p = path.join(BASEDIR, f);
    revisa('Archivos', f + ' existe, es ASCII y apunta a krb_eventos.ps1 o a su proceso', fs.existsSync(p) && !/[^\x00-\x7F]/.test(fs.readFileSync(p, 'latin1')) && /krb_eventos\.ps1/.test(fs.readFileSync(p, 'latin1'))); }
  const ini = fs.readFileSync(path.join(BASEDIR, 'INICIAR.bat'), 'latin1');
  revisa('Archivos', 'INICIAR.bat lista los eventos, deja elegir o abrir el ultimo usado y le pasa la carpeta al motor', /for \/d %%D in \("%~dp0eventos\\\*"\)/.test(ini) && /ultimo-evento\.txt/.test(ini) && /-Evento "%~dp0eventos\\!EVENTO!"/.test(ini));

  // ---------- 3. Reglas en la salida ----------
  const dd = path.join(tmp, 'nb'); fs.mkdirSync(dd); execSync(`cp -r ${DIR}/. ${dd}/`); require('./candados')(dd);
  for (const f of ['ultimo-boton.txt', 'programa.txt', 'intensidad.txt']) try { fs.unlinkSync(path.join(dd, f)); } catch(e){}
  const conf = JSON.parse(fs.readFileSync(path.join(DIR, 'luces.json'), 'utf8').replace(/^﻿/, ''));
  const G = {}; conf.grupos.forEach(g => G[g.id] = g); const ch = (id, k) => G[id].direccion - 1 + G[id].canales[k];
  const EC = conf.grupos.filter(g => g.canales.strobe).map(g => ch(g.id, 'strobe')), PL = conf.grupos.filter(g => g.dimmer_pleno).map(g => ch(g.id, 'dimmer'));
  fs.writeFileSync(path.join(dd, 'estrobo.txt'), EC.join(',') + '|' + PL.join(','));
  // valor "sin estrobo" de cada canal strobe (modelos de Jose: 0 en los PAR, 255 = obturador abierto en las Beam)
  const OFF = {}; conf.grupos.forEach(g => { if (g.canales.strobe) OFF[ch(g.id, 'strobe')] = (g.estrobo_valores || {}).off || 0; });
  const LAMP = conf.grupos.filter(g => g.lampara).map(g => [g.direccion - 1 + g.lampara.canal, g.lampara.on, g.lampara.off]);
  const FIJOS = [].concat(...conf.grupos.map(g => Object.entries(g.fijos || {}).map(([c, v]) => [g.direccion - 1 + +c, v])));
  const RGB = conf.grupos.filter(g => g.canales.r && g.canales.g && g.canales.b).map(g => [g.id, ch(g.id, 'r'), ch(g.id, 'g'), ch(g.id, 'b')]);
  const FB = conf.frente_blanco.map(id => ch(id, 'dimmer')), DIMS = conf.grupos.map(g => ch(g.id, 'dimmer'));
  const ESTD = (conf.estrobo || []).map(id => ch(id, 'dimmer'));
  const CABS = conf.cabezas_piso.concat(conf.cabezas_techo);
  const nombreCh = {}; conf.grupos.forEach(g => Object.entries(g.canales).forEach(([k, c]) => nombreCh[g.direccion - 1 + c] = g.id + '.' + k));
  // direcciones sin pisarse
  const usados = {}; let pisa = [];
  conf.grupos.forEach(g => { for (let c = g.direccion; c < g.direccion + 16; c++){ if (usados[c]) pisa.push(g.id + '/' + usados[c]); usados[c] = g.id; } });
  const nEq = conf.grupos.reduce((a, g) => a + (g.equipos || 1), 0);
  revisa('Equipos', `${conf.grupos.length} grupos (${nEq} equipos) en bloques de 16 canales que no se pisan (hasta el canal ${Math.max(...Object.keys(usados).map(Number))})`, !pisa.length && conf.grupos.every(g => Object.values(g.canales).every(c => c >= 1 && c <= 16)), pisa.slice(0, 3).join(', '));
  if (EVENTO === '2026-12-07-show80s-israeli'){
    const esperado = { frente:1, pared:17, per_centro:33, per_izq:49, per_der:65, laterales:81, cab_atriles:97, cab_piso:113 };
    revisa('Equipos', 'Show 80s: las 8 direcciones de Code 0 y Cote (frente 1, pared 17, perimetrales 33/49/65, laterales 81, cabezas 97 y 113)', Object.keys(esperado).every(id => G[id] && G[id].direccion === esperado[id]) && conf.grupos.length === 8, conf.grupos.map(g => g.id + ' ' + g.direccion).join(', '));
  }
  const conStrobe = conf.grupos.filter(g => g.canales.strobe).map(g => g.id);
  const ESTG = (conf.estrobo || []).concat(conf.estrobo_partes || []);
  revisa('Equipos', 'cada grupo con canal de estrobo dice su modelo, la fuente de su tabla, su tabla de canales y su valor sin estrobo', conf.grupos.every(g => g.modelo && g.fuente && Array.isArray(g.tabla) && (!g.canales.strobe || (g.estrobo_valores && g.estrobo_valores.off != null))), conStrobe.join(','));
  revisa('Equipos', 'Beam 230: color por rueda, sin RGB ni zoom, figuras (gobo y prisma), y la lampara con su canal si la tabla la trae', CABS.every(id => G[id].canales.rueda && !G[id].canales.r && !G[id].canales.zoom && (!G[id].lampara || G[id].lampara.canal) && G[id].figuras && G[id].canales.gobo && G[id].canales.prisma));
  // tabla de las cabezas confirmada por Cote en el lugar con la consola (7 dic): 1 pan, 3 tilt, 6 master, 7 estrobo, 8 colores, 9 gobo,
  // 10 prisma; el 12 (automatico) y todos los demas siempre en 0
  revisa('Equipos', 'cabezas con la tabla de la consola (1 pan, 3 tilt, 6 master, 7 estrobo, 8 colores, 9 gobo, 10 prisma) y el automatico (12) fijo en 0', CABS.every(id => { const c = G[id].canales, fj = G[id].fijos || {};
    return c.pan === 1 && c.tilt === 3 && c.dimmer === 6 && c.strobe === 7 && c.rueda === 8 && c.gobo === 9 && c.prisma === 10 && fj['12'] === 0 && !c.prisma_giro; }));
  revisa('Equipos', 'las cabezas van en espejo (la derecha de cada par con Pan inverso) y tienen sus 3 posiciones', CABS.every(id => G[id].espejo === true && ['techo', 'escenario', 'publico'].every(k => conf.posiciones[id] && conf.posiciones[id][k])));

  dell = spawn('mono', [path.join(tmp, 'showsim.exe'), dd, String(P), path.join(BASEDIR, 'panel')], { stdio: ['ignore', 'pipe', 'pipe'] });
  let cand = ''; dell.stderr.on('data', d => cand += d);
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  revisa('Candados', 'el notebook carga los candados de luces.json', /fijos \d+/.test(cand), cand.trim());
  nav = await chromium.launch(); const p = await (await nav.newContext({ viewport: { width: 1024, height: 768 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/'); await sleep(2500);

  const muestrear = async ms => { const s = []; const t0 = Date.now(); let ef = [];
    while (Date.now() - t0 < ms){ const e = await get('/api/estado'); s.push([Date.now() - t0, e.salida.map(Number)]); ef = e.efectos; await sleep(40); }
    return { s, ef }; };
  const v = (fr, c) => fr[c - 1];
  function reglas({ s, ef }, o){
    const mal = [];
    if (!ef.includes('dj-estrobo')){
      for (let c = 1; c <= 512; c++){ const xs = s.map(q => q[1][c - 1]); if (xs.every(x => x === xs[0])) continue;
        for (let i = 0; i < s.length; i++){ let j = i, cambios = 0, dir = 0, last = xs[i];
          while (j + 1 < s.length && s[j + 1][0] - s[i][0] <= 1000){ j++; const d = xs[j] - last; if (Math.abs(d) > 40){ const nd = Math.sign(d); if (nd !== dir){ cambios++; dir = nd; } last = xs[j]; } }
          if (cambios >= 3){ mal.push(`estrobo en ${nombreCh[c] || c}`); break; } } }
    }
    FIJOS.forEach(([c, val]) => { if (s.some(q => v(q[1], c) !== val)) mal.push(`canal fijo ${nombreCh[c] || c} distinto de ${val}`); });
    if (!o.verdeOk) RGB.forEach(([id, r, g, bb]) => { const x = s.find(q => v(q[1], g) > Math.max(v(q[1], r), v(q[1], bb))); if (x) mal.push(`verde en ${id} (${v(x[1], r)},${v(x[1], g)},${v(x[1], bb)})`); });
    if (o.verdeOk) verdeVisto = verdeVisto || RGB.some(([id, r, g, bb]) => s.some(q => v(q[1], g) > Math.max(v(q[1], r), v(q[1], bb))));
    if (o.frente) FB.forEach(c => { const xs = s.map(q => v(q[1], c)); if (xs.some(x => x === 0)) mal.push(`${nombreCh[c]} apagado`); if (new Set(xs).size > 1) mal.push(`${nombreCh[c]} no esta parejo`); });
    return [...new Set(mal)];
  }

  // ---------- luz base sin cancion (Code 0 / Cote, 7 dic) ----------
  const BASEL = await p.evaluate(() => typeof BASE !== 'undefined' && BASE ? lineasDe(BASE) : null), objB = {};
  if (BASEL){
    BASEL.filter(l => /^\/api\/set\?/.test(l)).forEach(l => (l.match(/d=([^&]*)/)[1]).split(',').forEach(par => { const [c, x] = par.split(':').map(Number); objB[c] = x; }));
    await sleep(2500); const cA = await get('/api/click'), muA = await muestrear(1200), rA = reglas(muA, { frente: true, verdeOk: false }), ultA = muA.s[muA.s.length - 1][1];
    const cabA = CABS.map(id => ch(id, 'dimmer'));
    revisa('Base', 'al abrir el programa, sin pista sonando, entra sola la luz base: frente blanco parejo y prendido, cabezas suaves, sin estrobo ni verde',
      cA.conBase && cA.base && !rA.length && FB.concat(cabA).every(c => v(ultA, c) === objB[c] && objB[c] > 0) && EC.every(c => v(ultA, c) === OFF[c]) && cabA.every(c => objB[c] < 160),
      JSON.stringify({ base: cA.base, conBase: cA.conBase, frente: FB.map(c => v(ultA, c)), cabezas: cabA.map(c => v(ultA, c)) }) + ' ' + rA.join('; '));
    revisa('Base', 'la luz base: fondo con colores, sin pulso (cambia muy lento), frente blanco calido al 100 %, cabezas al techo, fundido de 2,5 s y efectos despues del fundido',
      BASEL.some(l => /&f=2\.5$/.test(l)) && BASEL[0] === '/api/efecto?todos=off&congelar=1' && BASEL.filter(l => /^\/api\/efecto\?id=/.test(l)).every(l => /&espera=2\.5$/.test(l)) && BASEL.some(l => /id=show-color&.*&t=12\.000&fx=1/.test(l)) && !BASEL.some(l => /show-cabcolor|show-cabfig/.test(l)), BASEL.map(l => l.slice(0, 40)).join(' | '));
  } else revisa('Base', 'el programa del evento trae la luz base (BASE)', false);

  const N = await p.evaluate(() => ORDEN.length), NC = await p.evaluate(() => nCan), NOMEV = await p.evaluate(() => document.getElementById('evNom').textContent);
  const ORDEN_N = await p.evaluate(() => ORDEN.map(m => m.n || 0));
  revisa('Panel', `el panel carga el programa del evento: ${NOMEV} · ${N} momentos (Previa, ${NC} canciones y los especiales)`, N > 1 && N === 1 + NC + (await p.evaluate(() => ORDEN.filter(m => m.esp).length)) - 1 && NOMEV.length > 3, String(N));
  let mal = [], frenteOk = true; const perDistinto = new Set(), atrilesBajo = new Set(), ruedaRara = new Set(); var verdeVisto = false;
  for (let i = 0; i < N; i++){
    if (i === 0) await p.click('#prev'); else await p.click('#sig');
    await sleep(1700);
    const nom = await p.evaluate(i => ORDEN[i].t, i), verdeOk = await p.evaluate(i => !!ORDEN[i].verde, i);
    const mm = await muestrear(2400), r = reglas(mm, { frente: true, verdeOk });
    if (G.per_izq && G.per_der) mm.s.forEach(q => { for (let k = 1; k <= 16; k++) if (v(q[1], G.per_izq.direccion - 1 + k) !== v(q[1], G.per_der.direccion - 1 + k)) perDistinto.add(nom); });
    conf.cabezas_techo.forEach(id => mm.s.forEach(q => { if (v(q[1], ch(id, 'tilt')) > Math.max(...['techo', 'escenario', 'publico'].map(k => conf.posiciones[id][k].tilt)) + 12) atrilesBajo.add(nom + ' ' + v(q[1], ch(id, 'tilt'))); }));
    CABS.forEach(id => mm.s.forEach(q => { const x = v(q[1], ch(id, 'rueda')); if (!G[id].rueda_colores.some(rc => rc[0] === x)) ruedaRara.add(nom + ' ' + x); }));
    const idx = await p.evaluate(() => idx);
    if (idx !== i) mal.push(`Siguiente no llevo a ${nom}`);
    if (r.length) mal.push(`${nom}: ${r.slice(0, 3).join('; ')}`);
  }
  revisa('Equipos', 'PER1 y PER5 (mismo numero, Cote 6 dic) reciben siempre exactamente lo mismo', !perDistinto.size, [...perDistinto].slice(0, 3).join(', '));
  revisa('Cabezas', 'las cabezas de los atriles nunca bajan a apuntar directo a la gente (Cote, 6 dic)', !atrilesBajo.size, [...atrilesBajo].slice(0, 3).join(', '));
  revisa('Cabezas', 'la rueda de color de las Beam salta de un color a otro sin pasar por medios colores', !ruedaRara.size, [...ruedaRara].slice(0, 3).join(', '));
  revisa('Show', `los ${N} momentos con «Siguiente»: sin estrobo, verde solo en las canciones marcadas, canales fijos, frente blanco parejo y prendido`, !mal.length, mal.slice(0, 4).join(' || '));
  if (await p.evaluate(() => ORDEN.some(m => m.verde))) revisa('Show', 'las canciones marcadas verde:true se ven en verde (Cote: «Usa todos los colores»)', verdeVisto, '');
  // las cabezas se mueven en las canciones con movimiento (no quedan pegadas)
  await p.evaluate(() => poner(ORDEN.findIndex(m => m.mov >= 2))); await sleep(1500);
  let mu = await muestrear(3000);
  const pan1 = ch(CABS[0], 'pan'); revisa('Cabezas', 'en una cancion movida las cabezas se mueven suave', new Set(mu.s.map(q => v(q[1], pan1))).size > 3);

  // a mano (Code 0, 7 dic): Cabezas al guitarrista, Redoble e Intro suave sobre la cancion puesta
  await p.click('#vGui'); await sleep(1500); mu = await muestrear(1500);
  const enGuit = CABS.every(id => mu.s.every(q => v(q[1], ch(id, 'pan')) === conf.posiciones[id].guitarrista.pan && v(q[1], ch(id, 'tilt')) === conf.posiciones[id].guitarrista.tilt));
  const rG = reglas(mu, { frente: true, verdeOk: true });
  revisa('A mano', '«Cabezas a los músicos»: las 4 cabezas quietas en su posición «guitarrista» y el resto sigue con la canción (frente blanco, sin estrobo)', enGuit && !rG.length && mu.ef.some(e => /^show-color/.test(e)), rG.join('; ') + ' · efectos ' + mu.ef.join(','));
  await p.click('#vGui'); await sleep(2000); mu = await muestrear(1500);
  revisa('A mano', 'al tocarlo otra vez, las cabezas vuelven a moverse con la canción', !CABS.every(id => mu.s.every(q => v(q[1], ch(id, 'pan')) === conf.posiciones[id].guitarrista.pan)) && !(await p.evaluate(() => vGui)));
  await p.click('#vRed'); await sleep(250); const er = (await get('/api/estado')).efectos;
  const bpmR = await p.evaluate(() => ORDEN[idx].bpm || 120); await sleep(Math.round(5.6 * 60000 / bpmR)); const er2 = (await get('/api/estado')).efectos;
  revisa('A mano', '«Redoble»: persecución que sube y las cabezas golpean un compás, y después vuelve la canción', er.includes('show-redoble') && er.includes('show-cabredoble') && !er2.includes('show-redoble'), er.join(',') + ' → ' + er2.join(','));
  await p.click('#vSua'); await sleep(2500); mu = await muestrear(1500); const rS = reglas(mu, { verdeOk: false });
  const fb = conf.frente_blanco.map(id => ch(id, 'dimmer')).filter(Boolean)[0];
  revisa('A mano', '«Intro suave»: la luz baja del comienzo suave, sin estrobo y sin verde', !rS.length && (!fb || mu.s.every(q => v(q[1], fb) < 120)), rS.join('; ') + (fb ? ' · frente ' + v(mu.s[0][1], fb) : ''));
  await p.click('#vSua'); await sleep(300);

  // Cabezas techo / escenario: cambia hacia donde apuntan
  const CT = CABS[CABS.length - 1], tilt = ch(CT, 'tilt'), prom = s => s.reduce((a, q) => a + v(q[1], tilt), 0) / s.length;
  await p.evaluate(() => poner(ORDEN.findIndex(m => m.n && m.mov === 1 && !m.pos))); await sleep(300);
  await p.click('[data-pos="techo"]'); await sleep(2500); const tT = prom((await muestrear(1500)).s);
  await p.click('[data-pos="escenario"]'); await sleep(2500); const tE = prom((await muestrear(1500)).s);
  const pt = conf.posiciones[CT];
  revisa('Cabezas', 'Techo y Escenario cambian hacia donde apuntan las cabezas', Math.abs(tT - pt.techo.tilt) < 15 && Math.abs(tE - pt.escenario.tilt) < 15, `tilt ${tT.toFixed(0)} y ${tE.toFixed(0)}`);

  // Estrobo: en una cancion, solo mientras se mantiene apretado
  const bx = await p.locator('#est').boundingBox();
  await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await sleep(500);
  mu = await muestrear(800); const conEst = mu.ef.includes('dj-estrobo');
  const parpadea = ESTD.length && ESTD.every(c => new Set(mu.s.map(q => v(q[1], c))).size > 1);
  const frenteQuieto = FB.every(c => new Set(mu.s.map(q => v(q[1], c))).size === 1 && mu.s[0][1][c - 1] > 0);
  // el resto no parpadea: se cuentan los cambios de direccion (sube / baja) de mas de 40, no cada muestra que cambia; asi el
  // fundido de 0,09 s de un cambio de color del programa (que cae entre 2 o 3 muestras) cuenta una vez y no parece estrobo
  const otros = DIMS.filter(c => !ESTD.includes(c) && !FB.includes(c)), soloSuyos = otros.every(c => { const xs = mu.s.map(q => v(q[1], c));
    let ch2 = 0, dir = 0, last = xs[0]; for (let i = 1; i < xs.length; i++){ const d = xs[i] - last; if (Math.abs(d) > 40){ const nd = Math.sign(d); if (nd !== dir){ ch2++; dir = nd; } last = xs[i]; } } return ch2 < 3; });
  await p.mouse.up(); await sleep(600); mu = await muestrear(600);
  revisa('Estrobo', 'en una cancion el estrobo parpadea mientras se mantiene y se va al soltar', conEst && parpadea && !mu.ef.includes('dj-estrobo'), `con=${conEst} parpadea=${parpadea} despues=${mu.ef.join(',')}`);
  revisa('Estrobo', `el estrobo va solo en ${(conf.estrobo || []).join(', ')}: el frente sigue en blanco y el resto no parpadea`, frenteQuieto && soloSuyos, `frente=${frenteQuieto} resto=${soloSuyos}`);
  revisa('Estrobo', 'el canal de estrobo propio de los focos queda en su valor sin estrobo (0 en los PAR, obturador abierto en las Beam)', mu.s.every(q => EC.every(c => v(q[1], c) === OFF[c])));
  // Partes (Code 0, 6 dic): en las instrumentales hay estrobo en la bateria y en las cabezas (al publico) y el frente juega;
  // donde se canta, el frente vuelve al blanco parejo y ningun canal de estrobo se prende
  if (await p.evaluate(() => typeof PARTES !== 'undefined' && !!PARTES.interludio)){
    const ponParte = (tipo, e) => p.evaluate(([tipo, e]) => { const i = ORDEN.findIndex(m => m.n && !m.verde && !m.pos), x = conParte(ORDEN[i], {p:tipo, parte:tipo, e});
      return post('/api/escena', {a: lineasDe(x).join('\n')}).then(() => ({juego: x.juego, frente: x.juegoFrente})); }, [tipo, e]);
    const ECAB = CABS.map(id => ch(id, 'strobe')).filter(Boolean), ELAT = (conf.estrobo || []).map(id => ch(id, 'strobe'));
    const j = await ponParte('interludio', -0.3); await sleep(1500); mu = await muestrear(3000);
    const cabEst = ECAB.length && ECAB.every(c => mu.s.some(q => v(q[1], c) !== OFF[c]) && mu.s.some(q => v(q[1], c) === OFF[c]));
    const latEst = ELAT.every(c => mu.s.every(q => v(q[1], c) > 0));
    const alPublico = CABS.every(id => mu.s.some(q => Math.abs(v(q[1], ch(id, 'tilt')) - conf.posiciones[id].publico.tilt) < 25));
    const r1 = reglas(mu, { frente: false }).filter(x => !/^estrobo en/.test(x));
    revisa('Partes', `interludio: estrobo en la bateria y en las cabezas (alternando con movimiento, al publico; juego ${j.juego}, frente ${j.frente})`, cabEst && latEst && alPublico && !r1.length, `cabezas=${cabEst} laterales=${latEst} publico=${alPublico} ${r1.join(';')}`);
    await ponParte('estrofa'); await sleep(1500); mu = await muestrear(2000);
    const r2 = reglas(mu, { frente: true }), est0 = mu.s.every(q => EC.every(c => v(q[1], c) === OFF[c]));
    // estrofa al ritmo (Cote, 6 dic): la pared cambia sola y las cabezas del escenario se mueven mas que las de los atriles
    const PD = ch(conf.pared[0], 'dimmer'), paredRitmo = new Set(mu.s.map(q => v(q[1], PD))).size > 1 || new Set(mu.s.map(q => v(q[1], ch(conf.pared[0], 'r')))).size > 1;
    const rango = id => { const xs = mu.s.map(q => v(q[1], ch(id, 'pan'))); return Math.max(...xs) - Math.min(...xs); };
    const pisoMas = conf.cabezas_piso.every(a => conf.cabezas_techo.every(b => rango(a) > rango(b)));
    revisa('Partes', 'estrofa al ritmo: la pared cambia de color o marca el pulso y las cabezas del escenario se mueven mas que las de los atriles', paredRitmo && pisoMas, `pared=${paredRitmo} piso=${conf.cabezas_piso.map(rango)} atriles=${conf.cabezas_techo.map(rango)}`);
    const alTecho = CABS.every(id => { const xs = mu.s.map(q => v(q[1], ch(id, 'tilt'))), pr = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.abs(pr - conf.posiciones[id].techo.tilt) < 15; });
    revisa('Partes', 'estrofa (se canta): frente blanco parejo y prendido, sin estrobo, cabezas al techo (Cote: nunca al publico)', !r2.length && est0 && alTecho, r2.join('; ') + ' estrobo0=' + est0 + ' techo=' + alTecho);
    if (await p.evaluate(() => !!PARTES.riff)){
      await ponParte('riff'); await sleep(600); mu = await muestrear(2500);
      const EF = (conf.estrobo_full || []).map(id => ch(id, 'strobe')).filter(Boolean), ECB = CABS.map(id => ch(id, 'strobe'));
      const efOk = mu.s.every(q => EF.every(c => v(q[1], c) !== OFF[c])), cabSin = mu.s.every(q => ECB.every(c => v(q[1], c) === OFF[c]));
      const cabMueve = CABS.every(id => new Set(mu.s.map(q => v(q[1], ch(id, 'pan')))).size > 3), paredOn = mu.s.every(q => v(q[1], ch(conf.pared[0], 'dimmer')) > 0);
      revisa('Partes', 'riff de teclado (Take On Me, Cote 6 dic): estrobo solo en la bateria y el frente; pared con color; cabezas sin estrobo y moviendose', efOk && cabSin && cabMueve && paredOn, `estrobo=${efOk} cabezasSin=${cabSin} mueven=${cabMueve} pared=${paredOn}`);
    }
    await ponParte('coro'); await sleep(1200); mu = await muestrear(2500);
    const pisoAlto = conf.cabezas_piso.every(id => mu.s.every(q => v(q[1], ch(id, 'tilt')) <= conf.posiciones[id].publico.tilt + 12));
    const pisoMueve = conf.cabezas_piso.every(id => { const xs = mu.s.map(q => v(q[1], ch(id, 'pan'))); return Math.max(...xs) - Math.min(...xs) > 40; });
    revisa('Cabezas', 'coro: las cabezas del escenario barren harto de lado y van por encima de la gente (Cote, 6 dic)', pisoAlto && pisoMueve, `alto=${pisoAlto} mueve=${pisoMueve}`);
    await ponParte('corte'); mu = await muestrear(1500);
    const PDc = ch(conf.pared[0], 'dimmer'), golpeC = mu.s.some(q => v(q[1], PDc) === 255) && v(mu.s[mu.s.length - 1][1], PDc) === 0;
    revisa('Partes', 'corte marcado (Cote, 6 dic): un golpe blanco de un tiempo y despues negro', golpeC, mu.s.map(q => v(q[1], PDc)).filter((x, i, a) => i === 0 || x !== a[i - 1]).join(' '));
    mu = await muestrear(600);
    const zc = CABS.every(id => (!G[id].canales.zoom || v(mu.s[0][1], ch(id, 'zoom')) > 200) && (!G[id].canales.prisma || v(mu.s[0][1], ch(id, 'prisma')) < 128)), cabOn = CABS.every(id => v(mu.s[0][1], ch(id, 'dimmer')) > 200);
    const quieto = CABS.every(id => new Set(mu.s.map(q => v(q[1], ch(id, 'pan')))).size === 1);
    revisa('Partes', 'corte: negro con haces blancos finos y quietos de las cabezas (para el humo)', zc && cabOn && quieto, `zoom=${zc} prendidas=${cabOn} quietas=${quieto}`);
  }
  // Humo: el boton aparece si luces.json trae la maquina y prende y apaga su canal
  if (conf.humo && conf.humo.direccion > 0){
    const hc = conf.humo.direccion - 1 + (conf.humo.canal || 1), vis = await p.isVisible('#humo');
    await p.click('#humo'); await sleep(400); const h1 = (await get('/api/estado')).salida.map(Number)[hc - 1];
    await p.click('#humo'); await sleep(400); const h2 = (await get('/api/estado')).salida.map(Number)[hc - 1];
    revisa('Humo', `boton Humo: prende y apaga el canal ${hc} de la maquina`, vis && h1 === (conf.humo.valor || 255) && h2 === 0, `visible=${vis} ${h1} ${h2}`);
  }
  // Cabezas en blanco (Code 0, 7 dic): red de seguridad; mientras esta puesto, el canal de colores (rueda) de las cabezas queda en
  // blanco en todo lo que manda el panel (escenas, programa del click y a mano) y nada mas cambia; se apaga con otro toque y queda guardado
  { const RU = await p.evaluate(() => { const o = {}; Object.keys(G).forEach(id => { const c = ch(id, 'rueda'); if (c && G[id].rueda_colores) o[c] = ruedaDe(G[id], COL.blanco); }); return o; });
    const RC = Object.keys(RU).map(Number);
    if (RC.length){
      const solo = await p.evaluate(() => { const lin = L => L.join('\n'), ms = []; ORDEN.forEach(m => { ms.push(m); Object.keys(PARTES).forEach(k => ms.push(conParte(m, { p: k, parte: k }))); });
        const ru = new Set(Object.keys(G).map(id => ch(id, 'rueda')).filter(Boolean).map(String)); let malas = 0, total = 0, colores = 0;
        ms.forEach(m => { cabBlanco = false; const A = lineasDe(m); cabBlanco = true; const B = lineasDe(m); cabBlanco = false; total++;
          const norm = (L, quita) => lin(L.map(l => l.replace(/([?&](?:d|pasos)=)([^&]*)/g, (x, a, v) => a + v.split('|').map(s => s.split(',').map(par => { const k = par.split(':'); return k.length === 2 && ru.has(k[0]) ? k[0] + ':R' : par; }).join(',')).join('|'))));
          if (B.length !== A.length + 1 || norm(B.slice(0, -1)) !== norm(A) || !/^\/api\/set\?d=/.test(B[B.length - 1])) malas++;
          if (A.some(l => /[?&](?:d|pasos)=/.test(l) && [...ru].some(c => new RegExp('(^|[=,|])' + c + ':(?!' + 2 + '\\b)').test(l.split('?')[1] || '')))) colores++; });
        cabBlanco = true; const prog = programaTxt(); cabBlanco = false;
        return { malas, total, colores, prog }; });
      const progMal = solo.prog.split('\n').filter(l => /[?&](?:d|pasos)=/.test(l)).some(l => RC.some(c => { const m = (l.split('?')[1] || '').match(new RegExp('(?:^|[=,|])' + c + ':(\\d+)', 'g')); return m && m.some(x => +x.split(':')[1] !== RU[c]); }));
      revisa('Cabezas en blanco', 'el botón deja solo el canal de colores de las cabezas en blanco en todas las escenas y partes, sin cambiar nada más, y también en el programa que se manda al notebook', !solo.malas && !progMal, `${solo.malas} de ${solo.total} distintas; programa con color=${progMal}`);
      const iCol = await p.evaluate(() => ORDEN.findIndex(m => !m.esp && lineasDe(m).some(l => Object.keys(G).some(id => { const c = ch(id, 'rueda'); return c && new RegExp('(?:[=,|])' + c + ':(\\d+)').test(l) && +l.match(new RegExp('(?:[=,|])' + c + ':(\\d+)'))[1] !== ruedaDe(G[id], COL.blanco); }))));
      await p.click(`.tecla[data-i="${iCol}"]`); await sleep(1800); let mb = await muestrear(2500);
      const conColor = mb.s.some(q => RC.some(c => v(q[1], c) !== RU[c]));
      await p.click('#cbl'); await sleep(1200); mb = await muestrear(3000);
      const blanco = mb.s.every(q => RC.every(c => v(q[1], c) === RU[c])), on1 = await p.$eval('#cbl', b => b.classList.contains('on'));
      await p.click('#sig'); await sleep(1500); const mb2 = await muestrear(2000); const blanco2 = mb2.s.every(q => RC.every(c => v(q[1], c) === RU[c]));
      await p.reload(); await sleep(2500); const guardado = await p.$eval('#cbl', b => b.classList.contains('on'));
      await p.click(`.tecla[data-i="${iCol}"]`); await sleep(1800); const mb3 = await muestrear(2000); const blanco3 = mb3.s.every(q => RC.every(c => v(q[1], c) === RU[c]));
      await p.click('#cbl'); await sleep(1800); const mb4 = await muestrear(3000); const vuelve = mb4.s.some(q => RC.some(c => v(q[1], c) !== RU[c])), off = !(await p.$eval('#cbl', b => b.classList.contains('on')));
      revisa('Cabezas en blanco', 'en vivo: con el botón las cabezas quedan en blanco al instante y al cambiar de canción; queda guardado si se recarga el panel; otro toque devuelve los colores', conColor && on1 && blanco && blanco2 && guardado && blanco3 && off && vuelve, `momento ${iCol} color=${conColor} blanco=${blanco}/${blanco2}/${blanco3} guardado=${guardado} vuelve=${vuelve}`);
      const rr = reglas(mb, { frente: true, verdeOk: false });
      revisa('Cabezas en blanco', 'con el botón puesto siguen las reglas (sin estrobo, sin verde, canales fijos, frente parejo y prendido)', !rr.length, rr.slice(0, 3).join('; '));
    }
  }
  // Previa: ni el boton ni una orden directa lo prenden
  await p.click('#prev'); await sleep(1500);
  await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await sleep(400);
  const ef1 = (await get('/api/estado')).efectos; await p.mouse.up();
  await get('/api/efecto?id=dj-estrobo&tipo=sec&pasos=' + DIMS.map(c => c + ':255').join(',') + '|' + DIMS.map(c => c + ':0').join(',') + '&t=0.06&fx=0'); await sleep(300);
  mu = await muestrear(1500);
  revisa('Previa', 'en la Previa no hay estrobo: el boton no lo prende y el notebook rechaza la orden directa', !ef1.includes('dj-estrobo') && !mu.ef.includes('dj-estrobo') && !reglas(mu, { frente: true }).length, ef1.concat(mu.ef).join(','));
  await get('/api/set?d=' + EC.map(c => c + ':200').join(',') + '&f=0'); await sleep(400); mu = await muestrear(600);
  revisa('Previa', 'en la Previa el canal de estrobo de focos y cabezas queda sin estrobo aunque se lo pidan', mu.s.every(q => EC.every(c => v(q[1], c) === OFF[c])), EC.join(','));

  // ---------- 5. Click (golpes simulados, programa con los tiempos achicados: 1 s del show = 0,02 s) ----------
  // el programa que el panel manda al notebook lleva la grilla del click de cada pista definitiva, y sus cambios por golpe caen dentro
  const gc = await p.evaluate(() => PISTAS.filter(x => x.final).map(x => [x.id, typeof GRILLA_CLICK !== 'undefined' && GRILLA_CLICK[x.id] ? GRILLA_CLICK[x.id].length : 0,
    Math.max(0, ...cuesDe(x).map(c => c.golpe || 0))]).concat([['GRID', (programaTxt().match(/^GRID\|/gm) || []).length, 0]]));
  const gcF = gc.filter(r => r[0] !== 'GRID'), gcT = gc.find(r => r[0] === 'GRID');
  revisa('Click', 'cada pista definitiva lleva al notebook la grilla de su click (GRID|) y sus cambios por golpe caen dentro de ella',
    gcF.length >= 8 && gcF.every(([, n, mx]) => n > 8 && mx <= n) && gcT[1] === gcF.length, gc.map(r => r.join(':')).join(' '));
  // (los golpes simulados van cada 350 ms: sin las grillas reales de las pistas, que son para el click de verdad)
  await p.evaluate(() => { if (typeof GRILLA_CLICK !== 'undefined') Object.keys(GRILLA_CLICK).forEach(k => delete GRILLA_CLICK[k]); PISTAS.forEach(x => { x.c = x.c.filter((c, k, l) => k === 0 || c[1] !== l[k - 1][1]).map(([s, n]) => [Math.round(s * 0.02 * 10) / 10, n]); x.dur = Math.round(x.dur * 0.02 * 10) / 10; x.cuenta = 0; }); return enviarPrograma(); });
  let golpeando = false, gT = null;
  const golpear = on => { golpeando = on; clearInterval(gT); if (on) gT = setInterval(() => get('/api/click?simular=1').catch(() => {}), 350); };
  const ck = () => get('/api/click');
  await get('/api/click?seguir=1'); await get('/api/click?armar=mix1'); await sleep(4000);         // por si quedaba algo corriendo
  const NP = await p.evaluate(() => PISTAS.length);
  let c0 = await ck(); revisa('Click', `el notebook tiene las ${NP} pistas y la proxima es el Mix 1`, c0.programas === NP && c0.armado === 'mix1' && !c0.corriendo, JSON.stringify(c0));
  // el panel dice grande qué pista espera y, si suena otra o empezó de nuevo, lo avisa en rojo
  { await sleep(1200); const px = await p.evaluate(() => { const e = document.getElementById('cProx'); return { t: e.textContent, fs: parseFloat(getComputedStyle(e).fontSize), t1: PISTAS[0].t }; });
    revisa('Click', 'el panel muestra grande la pista que viene (la que espera el notebook)', px.t.includes('PISTA QUE VIENE') && px.t.includes(px.t1) && px.fs >= 22, `«${px.t}» ${px.fs}px`);
    const av = await p.evaluate(() => { const a = PISTAS[1], b = PISTAS[2]; pintarProx({ corriendo: true, grilla: true, golpes: 12, aviso: 'otra|' + a.id + '|' + b.id }, a, null);
      const e = document.getElementById('cAviso'); return { t: e.textContent, rojo: getComputedStyle(e).backgroundColor, vis: e.offsetHeight > 0, s: document.getElementById('cProx').textContent }; });
    revisa('Click', 'si suena otra pista que la esperada, el panel lo avisa en rojo y muestra cuál suena', /Esperaba/.test(av.t) && av.vis && /SUENA/.test(av.s) && (m => m && +m[1] >= 150 && +m[2] < 110 && +m[3] < 110)(av.rojo.match(/(\d+), *(\d+), *(\d+)/)), `«${av.t}» ${av.rojo} «${av.s}»`); }
  golpear(true); const vistos = new Set(); let malC = [];
  for (let k = 0; k < 28; k++){ await sleep(400); const i = await p.evaluate(() => idx); vistos.add(i);
    if (k % 7 === 6){ const r = reglas(await muestrear(300), { frente: true }); if (r.length) malC.push(r.slice(0, 2).join('; ')); } }
  const nums = [...vistos].map(i => ORDEN_N[i]).filter(Boolean);
  revisa('Click', 'con el click, el Mix 1 pasa solo por sus 5 canciones y el panel las muestra', [1, 2, 3, 4, 5].every(n => nums.includes(n)), 'vistas: ' + nums.join(','));
  revisa('Click', 'mientras sigue el click se cumplen las reglas (sin estrobo, sin verde, frente parejo)', !malC.length, malC.slice(0, 2).join(' || '));
  golpear(false); const tC = Date.now(); await sleep(800); const antesCorte = (await get('/api/estado')).salida.map(Number), muB = [];
  while (Date.now() - tC < 7600){ const e = await get('/api/estado'); muB.push([Date.now() - tC, e.salida.map(Number), e.efectos]); await sleep(50); }
  let c1 = await ck(); const trasCorte = muB[muB.length - 1][1], txtB = await p.textContent('#cInfo');
  const quietoB = muB.filter(([t]) => t < 2600).every(([, sb]) => FB.every(c => sb[c - 1] === antesCorte[c - 1]));
  revisa('Click', 'si el click se corta, la pista se da por terminada y antes de 3 s sin click las luces siguen como estaban', !c1.corriendo && quietoB, `corriendo=${c1.corriendo} quieto=${quietoB}`);
  const cdB = ch(CABS[0], 'dimmer'), xsB = muB.map(([, sb]) => sb[cdB - 1]), x0B = xsB[0], x1B = xsB[xsB.length - 1];
  const mediosB = new Set(xsB.filter(x => x > Math.min(x0B, x1B) + 8 && x < Math.max(x0B, x1B) - 8)).size;
  revisa('Base', 'al terminar la pista (3 s sin click) entra sola la luz base: frente blanco parejo, sin estrobo, cabezas suaves, y el panel lo dice',
    !c1.corriendo && c1.base && FB.concat([cdB]).every(c => trasCorte[c - 1] === objB[c]) && EC.every(c => trasCorte[c - 1] === OFF[c]) && muB[muB.length - 1][2].includes('show-color') && /luz base/.test(txtB),
    `base=${c1.base} frente=${FB.map(c => trasCorte[c - 1])} cabeza=${trasCorte[cdB - 1]}/${objB[cdB]} efectos=${muB[muB.length - 1][2].join(',')} panel=«${txtB}»`);
  revisa('Base', 'el paso a la base es con fundido suave (unos 2,5 s), no seco', Math.abs(x0B - x1B) >= 40 && mediosB >= 4, `cabeza ${x0B} -> ${x1B}, ${mediosB} valores intermedios`);
  // en la luz base el Estrobo a mano funciona (no es la Previa) y al soltarlo sigue la base
  await p.locator('#est').scrollIntoViewIfNeeded(); const bxB = await p.locator('#est').boundingBox();
  await p.mouse.move(bxB.x + bxB.width / 2, bxB.y + bxB.height / 2); await p.mouse.down(); await sleep(500); const efE = (await get('/api/estado')).efectos;
  await p.mouse.up(); await sleep(600); const efE2 = (await get('/api/estado')).efectos, cE = await ck();
  revisa('Base', 'en la luz base el Estrobo a mano funciona mientras se mantiene y al soltarlo sigue la base', efE.includes('dj-estrobo') && !efE2.includes('dj-estrobo') && cE.base && efE2.includes('show-color'), `con=${efE.join(',')} despues=${efE2.join(',')} base=${cE.base}`);
  revisa('Click', 'despues del Mix 1 la proxima pista es el Mix 3 (orden del show)', c1.armado === 'mix3', c1.armado);
  // corte corto en medio de una pista: vuelve y sigue la misma
  golpear(true); await sleep(3000); golpear(false); await sleep(4500); golpear(true); await sleep(2000);
  let c2 = await ck(); revisa('Click', 'un corte de unos segundos en medio del Mix 3 no salta a otra pista: sigue el Mix 3', c2.corriendo && c2.mix === 'mix3', `${c2.mix} ${c2.seg}s`);
  const e2 = await get('/api/estado');
  revisa('Base', 'en ese corte entra la luz base y, al volver el click, vuelve la parte que iba', c2.baseN > cE.baseN && !c2.base && e2.djEscena >= 0, `baseN ${cE.baseN} -> ${c2.baseN}, base=${c2.base}, escena=${e2.djEscena}`);
  // pausa: no cambia las luces; al volver, salta a la cancion que corresponde
  await get('/api/click?seguir=0'); const escP = (await get('/api/estado')).djEscena; await sleep(3500);
  const escP2 = (await get('/api/estado')).djEscena;
  await get('/api/click?seguir=1'); await sleep(800); const escP3 = (await get('/api/estado')).djEscena;
  revisa('Click', 'Pausa del click: las luces no cambian solas; al volver a seguir, saltan a la cancion que va', escP === escP2 && escP3 !== escP2, `${escP} ${escP2} ${escP3}`);
  // tecla a mano en medio del click: manda la tecla hasta la proxima cancion del programa
  await p.evaluate(() => poner(ORDEN.findIndex(m => m.t === 'Kiss'))); await sleep(600);
  const escM = (await get('/api/estado')).djEscena, kissI = await p.evaluate(() => ORDEN.findIndex(m => m.t === 'Kiss'));
  revisa('Click', 'una tecla a mano funciona aunque el click este corriendo', escM === kissI, `${escM} ${kissI}`);
  // corregir la pista: armar otra mientras corre
  await get('/api/click?armar=mix2'); await sleep(800); let c3 = await ck();
  revisa('Click', 'tocar otra pista mientras corre la corrige al instante', c3.mix === 'mix2' && c3.corriendo, c3.mix);
  // Blackout se respeta aunque el click cambie de cancion
  await p.click('#bo'); await sleep(500); const nAntes = (await get('/api/estado')).clickN; await get('/api/click?armar=mix1'); await sleep(1500); mu = await muestrear(500);
  const nDesp = (await get('/api/estado')).clickN;
  revisa('Click', 'con Blackout puesto, el click cambia de cancion pero no vuelve a prender las luces', nDesp > nAntes && mu.s.every(q => DIMS.every(c => v(q[1], c) === 0)), `${nAntes} ${nDesp}`);
  await p.click('#bo'); golpear(false); await sleep(3500);
  // una tecla le gana a la base; con la Pausa del click no vuelve sola, y al volver a seguir el click (sin pista) vuelve la base
  await sleep(1500); const nB = (await ck()).baseN; await get('/api/click?seguir=0'); await p.evaluate(() => poner(ORDEN.findIndex(m => m.t === 'Kiss'))); await sleep(800);
  const cT = await ck(), eT = await get('/api/estado'); await get('/api/click?seguir=1'); await sleep(900); const cS = await ck();
  revisa('Base', 'una tecla a mano le gana a la luz base; al volver de la Pausa del click sin pista sonando, vuelve la base', !cT.base && eT.djEscena >= 0 && cS.base && cS.baseN > nB, `tecla: base=${cT.base} escena=${eT.djEscena}; vuelta: base=${cS.base} ${nB}->${cS.baseN}`);
  await p.screenshot({ path: path.join(DIR, 'panel.png'), fullPage: false });

  // Blackout y vuelta
  await p.click('#sig'); await sleep(1500); await p.click('#bo'); await sleep(600);
  mu = await muestrear(800); const todo0 = mu.s.every(q => DIMS.every(c => v(q[1], c) === 0));
  await p.click('#bo'); await sleep(1500); mu = await muestrear(600); const vuelve = FB.every(c => v(mu.s[mu.s.length - 1][1], c) > 0);
  revisa('Blackout', 'Blackout deja todo en 0 y al tocarlo otra vez vuelve', todo0 && vuelve, `todo0=${todo0} vuelve=${vuelve}`);
  await p.click('#bo'); await sleep(400); await p.click('#sig'); await sleep(1700); mu = await muestrear(600);
  revisa('Blackout', 'despues de un Blackout, tocar la cancion siguiente vuelve a prender', FB.every(c => v(mu.s[mu.s.length - 1][1], c) > 0));
  // Apagar
  p.once('dialog', d => d.accept()); await p.click('#apa'); await sleep(1800); mu = await muestrear(600);
  revisa('Apagar', 'Apagar deja todos los canales de luz en 0 (salvo los fijos y la lampara de las Beam, que no se apaga)', mu.s[mu.s.length - 1][1].every((x, i) => x === 0 || FIJOS.some(([c, val]) => c === i + 1 && val === x) || LAMP.some(([c, on]) => c === i + 1 && on === x)));
  if (LAMP.length){
    const lv = () => get('/api/estado').then(e => LAMP.map(([c]) => +e.salida[c - 1]));
    const l0 = await lv(); await p.click('summary >> text=Lámparas'); p.once('dialog', d => d.accept()); await p.click('#lamp'); await sleep(500); const l1 = await lv();
    await p.click('#lamp'); await sleep(500); const l2 = await lv();
    revisa('Lampara', 'la lampara de las Beam queda encendida desde el inicio (tambien con Apagar) y solo el boton Lampara la apaga y la vuelve a encender', l0.every((x, k) => x === LAMP[k][1]) && l1.every((x, k) => x === LAMP[k][2]) && l2.every((x, k) => x === LAMP[k][1]), `${l0} / ${l1} / ${l2}`);
  }
  {
    // probar canal por canal: el canal sube, los fijos se pueden tocar y al terminar vuelve el programa
    if (!(await p.$eval('#equipos', d => d.open))){ await p.click('summary >> text=Lámparas'); await sleep(300); }   // sin lampara no se abrio arriba
    const g0 = CABS[0], d0 = G[g0].direccion - 1; await p.selectOption('#prG', g0); await sleep(500);
    await p.click('#prSig'); await sleep(400); let e = await get('/api/estado'); const c1 = +e.salida[d0];
    for (let k = 0; k < 8; k++) await p.click('#prSig'); await sleep(500); e = await get('/api/estado'); const c9 = +e.salida[d0 + 8], txt = await p.textContent('#prTxt');
    await p.click('#prFin'); await sleep(800); e = await get('/api/estado');
    // el valor que pone el panel en cada canal (igual que prPaso): rueda 10, gobo 9, pan y tilt 200, estrobo a media velocidad, lampara su on, el resto 255
    const gq = G[g0], ev = (gq.estrobo_valores || {}), esp = n => { const k = Object.keys(gq.canales).find(x => gq.canales[x] === n);
      return k === 'strobe' ? Math.round((ev.min || 1) + ((ev.max || 255) - (ev.min || 1)) / 2) : k === 'rueda' ? 10 : k === 'gobo' ? 9 : k === 'pan' || k === 'tilt' ? 200 : gq.lampara && gq.lampara.canal === n ? gq.lampara.on : 255; };
    revisa('Prueba', 'Probar canal por canal: cada canal sube con su explicacion (tambien los fijos), y al terminar vuelve el programa', c1 === esp(1) && c9 === esp(9) && /Canal 9/.test(txt) && e.prueba === false && e.lampara === true, `canal1=${c1} canal9=${c9} ${txt}`);
  }
  revisa('Panel', 'el panel no tuvo errores', !errs.length, errs.slice(0, 2).join(' | '));
  fin();
})().catch(e => { revisa('Prueba', 'la prueba termino', false, e.stack); fin(); });
