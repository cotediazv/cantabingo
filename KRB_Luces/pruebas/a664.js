// Revisión Code 2 de a664b45: Auto 3–6, Coro, Apagar, control del karaoke (1/2/3/7) y órdenes del desplegable.
// Uso: node a664.js <carpeta pruebas con dellsim.exe> <carpeta copia KRB_Luces>
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const http = require('http'), path = require('path');
const P = 18097, BASE = `http://127.0.0.2:${P}`, sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
let n = 0, f = 0; const R = (q, c, d) => { n++; if (!c) f++; console.log((c ? 'OK   ' : 'FALLA') + ' ' + q + (d ? ' — ' + d : '')); };
(async () => {
  const dell = spawn('mono', [path.join(path.resolve(process.argv[2]), 'dellsim.exe'), path.resolve(process.argv[3]), String(P), '3'], { stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  const padre = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<iframe id=f src="${BASE}/dj?mini=1" width=420 height=700></iframe>`); }).listen(18098);
  const b = await chromium.launch(); const errs = [];
  const abrir = async (url, vp) => { const c = await b.newContext({ viewport: vp }); const p = await c.newPage(); p.on('pageerror', e => errs.push(url + ': ' + e.message)); await p.goto(url); return p; };
  const dj = await abrir(BASE + '/dj', { width: 390, height: 844 });
  const est = await abrir(BASE + '/dj?estacion=1', { width: 480, height: 860 });
  const kar = await abrir('http://localhost:18098/', { width: 500, height: 760 });
  await sleep(6000);
  const mini = async o => { await kar.evaluate(o => document.getElementById('f').contentWindow.postMessage({ krbLuces: o }, '*'), o); await sleep(2500); };
  const dd = () => get('/api/dj'), es = () => get('/api/estado');
  const gi = (p, fam, nom) => p.evaluate(([a, c]) => DJ_ESCENAS.findIndex(e => e.grupo === a && e.n === c), [fam, nom]);
  const golpes = (k, ms) => est.evaluate(async ([k, ms]) => { for (let i = 0; i < k; i++){ ritmo.mic = ritmo.mic || { stop(){}, vivo(){ return true; } }; energia.silencio = false; autoNivGolpe(); if (ms) await new Promise(r => setTimeout(r, ms)); } }, [k, ms || 0]);
  const iVela = await gi(dj, 'Cálidos', 'Vela');
  await dj.evaluate(i => djAplicar(i), iVela); await sleep(1500);
  await dj.evaluate(() => djNivel(4)); await sleep(5000);
  // --- AUTO APAGADO: nunca cambia el nivel
  await est.evaluate(() => { autoNiv.meta = 6; autoNiv.coroPend = true; });
  await golpes(64); await sleep(1500); let d = await dd(), sn = await est.evaluate(() => djEstado.nivel);
  R('[Auto] con el Auto apagado, 64 tiempos con la música «fuerte» y un coro pendiente: el nivel no cambia', d.int === 204 && sn === 4, `Dell int ${d.int}, estación ${sn}`);
  R('[Coro] con el Auto apagado no hay coro', !(await es()).efectos.includes('dj-coro') && !(await est.evaluate(() => djEstado.coro)));
  // --- AUTO ENCENDIDO: sube hasta 6 como máximo
  await dj.evaluate(() => djNivAuto()); await sleep(5000);
  await est.evaluate(() => { autoNiv.meta = 9; autoNiv.coroPend = false; autoNiv.silencio = true; });
  for (let i = 0; i < 12; i++){ await est.evaluate(() => { autoNiv.meta = 9; autoNiv.coroPend = false; }); await golpes(16); }
  await sleep(1500); d = await dd(); sn = await est.evaluate(() => djEstado.nivel);
  R('[Auto] Auto encendido y música muy fuerte: sube y se queda en 6 (nunca 7)', sn === 6 && d.int === 306, `estación ${sn}, Dell int ${d.int}`);
  for (let i = 0; i < 16; i++){ await est.evaluate(() => { autoNiv.meta = 0; autoNiv.coroPend = false; }); await golpes(16); }
  await sleep(1500); d = await dd(); sn = await est.evaluate(() => djEstado.nivel);
  R('[Auto] música muy suave: baja y se queda en 3 (nunca 2, 1 ni 0)', sn === 3 && d.int === 303, `estación ${sn}, Dell int ${d.int}`);
  for (const k of [2, 7]){ await dj.evaluate(k => { djNivel(k); djNivAuto(); }, k); await sleep(5000);
    for (let i = 0; i < 6; i++){ await est.evaluate(() => { autoNiv.meta = 5; autoNiv.coroPend = false; }); await golpes(16); }
    await sleep(1500); d = await dd(); R(`[Auto] fader en ${k} y Auto encendido: el Auto no lo mueve (solo trabaja entre 3 y 6)`, d.int === 300 + k, `Dell int ${d.int}`); }
  // --- CORO
  await dj.evaluate(() => { djNivel(4); djNivAuto(); }); await sleep(5000);
  await est.evaluate(() => { autoNiv.meta = 4; autoNiv.coroPend = true; autoNiv.silencio = true; autoNiv.coroUlt = -999; }); await golpes(16); await sleep(1200);
  let e = await es(); R('[Coro] Auto encendido, nivel 4, gama puesta: el coro entra al cerrar 4 compases', e.efectos.includes('dj-coro'), e.efectos.join(','));
  await golpes(8); await sleep(1200); e = await es(); R('[Coro] a los 8 tiempos termina y vuelve la escena', !e.efectos.includes('dj-coro'), e.efectos.join(','));
  await get('/api/momento?nombre=rosko_pregunta&sala=kennedy&id=7001'); await sleep(5000);
  await est.evaluate(() => { autoNiv.coroPend = true; autoNiv.coroUlt = -999; autoNiv.silencio = true; }); await golpes(16); await sleep(1200);
  e = await es(); R('[Coro] con un juego en curso no hay coro', !e.efectos.includes('dj-coro') && !(await est.evaluate(() => djEstado.coro)), `momento ${e.momento}`);
  await get('/api/momento?nombre=juego_fin&sala=kennedy&id=7002'); await sleep(5000);
  // --- CORO + botón del DJ, con el tiempo real (120 BPM)
  const carrera = async (que, accion, revisar) => { let malas = 0, det = [];
    for (let t = 0; t < 4; t++){
      await dj.evaluate(i => { djAplicar(i); }, iVela); await sleep(800); await dj.evaluate(() => { if (djEstado.nivel !== 4) djNivel(4); if (!djEstado.nivAuto) djNivAuto(); }); await sleep(5000);
      await est.evaluate(() => { autoNiv.meta = 4; autoNiv.coroPend = true; autoNiv.silencio = true; autoNiv.coroUlt = -999; }); await golpes(16);
      const g = est.evaluate(() => (async () => { for (let i = 0; i < 8; i++){ await new Promise(r => setTimeout(r, 500)); ritmo.mic = ritmo.mic || { stop(){}, vivo(){ return true; } }; autoNivGolpe(); } })());
      await sleep(600 + t * 700); await dj.evaluate(accion); await g; await sleep(1500);
      const r = await revisar(); if (!r.ok){ malas++; det.push(r.d); } }
    R(que, malas === 0, malas ? `${malas} de 4 veces: ${det[0]}` : '4 de 4'); };
  await carrera('[Coro] el DJ aprieta APAGAR durante el coro: queda todo apagado (manda el último botón)', () => $('djApagar').onclick(),
    async () => { const x = await es(), y = await dd(); const luz = x.canales.some(v => +v > 0); return { ok: !luz && !x.efectos.length, d: `Dell escena ${y.escena}, efectos ${x.efectos.join(',') || '—'}, canales con luz ${x.canales.filter(v => +v > 0).length}` }; });
  const iHielo = await gi(dj, 'Fríos', 'Hielo');
  await carrera('[Coro] el DJ toca otra gama («Hielo») durante el coro: queda «Hielo» (manda el último botón)', () => djAplicar(DJ_ESCENAS.findIndex(e => e.grupo === 'Fríos' && e.n === 'Hielo')),
    async () => { const y = await dd(); const x = await es(); return { ok: y.escena === iHielo && !x.efectos.includes('dj-coro'), d: `Dell escena ${y.escena}, efectos ${x.efectos.join(',')}` }; });
  // --- Auto que sube justo después de que el DJ apaga el Auto
  { let malas = 0, det = '';
    for (let t = 0; t < 4; t++){
      await dj.evaluate(() => { djNivel(4); djNivAuto(); }); await sleep(5000);
      await est.evaluate(() => { autoNiv.meta = 6; autoNiv.coroPend = false; autoNiv.silencio = true; }); await golpes(15);
      const g = est.evaluate(() => (async () => { for (let i = 0; i < 4; i++){ await new Promise(r => setTimeout(r, 500)); autoNiv.meta = 6; ritmo.mic = ritmo.mic || { stop(){}, vivo(){ return true; } }; autoNivGolpe(); } })());
      await sleep(200 + t * 250); await dj.evaluate(() => djNivel(3)); await g; await sleep(2000);
      const y = await dd(); if (y.int !== 203){ malas++; det = `Dell int ${y.int} (esperado 203: nivel 3 y Auto apagado)`; } }
    R('[Auto] el DJ baja el fader a 3 (apaga el Auto) justo antes del borde de 4 compases: queda 3 y Auto apagado', malas === 0, malas ? `${malas} de 4 veces: ${det}` : '4 de 4'); }
  // --- control del karaoke: 1/2/3/7
  await dj.evaluate(i => djAplicar(i), iVela); await sleep(800);
  { await mini({ grupo: 'Show' }); const d0 = await dd(); R('[Karaoke] el DJ toca «Vela» y 0,8 s después el karaoke toca «Show»: sigue «Vela»', d0.escena === iVela, `escena ${d0.escena} (Vela = ${iVela})`); }
  await dj.evaluate(i => djAplicar(i), iVela); await sleep(6000);
  for (const [g, k] of [['Standby', 1], ['Previa', 2], ['Show', 3], ['Fiesta', 7]]){ await mini({ grupo: g }); d = await dd();
    R(`[Karaoke] botón «${g}»: fader en ${k}, Auto apagado, la gama sigue`, d.int === 200 + k && d.escena === iVela && !d.auto, `int ${d.int}, escena ${d.escena}`); }
  // --- órdenes del desplegable
  await mini({ escena: 'Hielo', grupoDe: 'Fríos' }); d = await dd(); R('[Desplegable] {escena:"Hielo", grupoDe:"Fríos"}', d.escena === iHielo, `escena ${d.escena}`);
  await mini({ escena: 'Hielo', grupoDe: 'Cálidos' }); d = await dd(); R('[Desplegable] {escena:"Hielo", grupoDe:"Cálidos"} no cambia nada', d.escena === iHielo);
  await mini({ actitud: 5 }); d = await dd(); R('[Desplegable] {actitud:5}', d.int === 205 && d.escena === iHielo, `int ${d.int}`);
  await mini({ nivAuto: true }); d = await dd(); R('[Desplegable] {nivAuto:true}', d.int === 305, `int ${d.int}`);
  await mini({ nivAuto: true }); d = await dd(); R('[Desplegable] {nivAuto:true} otra vez no lo apaga', d.int === 305, `int ${d.int}`);
  await mini({ nivel: 6 }); d = await dd(); R('[Desplegable] {nivel:6} pone 6 y apaga el Auto', d.int === 206, `int ${d.int}`);
  await mini({ actitud: 99 }); d = await dd(); R('[Desplegable] {actitud:99} queda en 7', d.int === 207, `int ${d.int}`);
  await mini({ estrobo: true }); e = await es(); R('[Desplegable] {estrobo:true} la prende', e.efectos.includes('dj-estrobo'));
  await mini({ estrobo: true }); e = await es(); R('[Desplegable] {estrobo:true} otra vez la deja prendida', e.efectos.includes('dj-estrobo'));
  await mini({ estrobo: false }); e = await es(); R('[Desplegable] {estrobo:false} la apaga', !e.efectos.includes('dj-estrobo'));
  await mini({ nivel: 2 }); await mini({ estrobo: true }); e = await es(); R('[Desplegable] en Previa (2) {estrobo:true} no la prende', !e.efectos.includes('dj-estrobo'));
  await get('/api/tomar?ch=1,2,3,4,5,6,7,8,9,10,11&quien=otroIpad'); await sleep(500);
  await mini({ cabezas: 'escenario' }); let t = await get('/api/set'); R('[Desplegable] {cabezas:"escenario"} suelta las cabezas tomadas', !(t.tomadas || []).length, `tomadas ${JSON.stringify(t.tomadas)}`);
  await get('/api/tomar?ch=1,2,3,4,5,6,7,8,9,10,11&quien=otroIpad'); await mini({ nivel: 4 }); await mini({ estrobo: true });
  await mini({ apagar: true }); e = await es(); t = await get('/api/set'); d = await dd();
  R('[Apagar] {apagar:true}: todo a cero, sin efectos, cabezas sueltas, escena -1', !e.canales.some(v => +v > 0) && !e.efectos.length && !(t.tomadas || []).length && d.escena === -1,
    `luz en ${e.canales.filter(v => +v > 0).length} canales, efectos ${e.efectos.join(',') || '—'}, tomadas ${JSON.stringify(t.tomadas)}, escena ${d.escena}`);
  await sleep(8000); e = await es(); R('[Apagar] y 8 s después sigue apagado', !e.canales.some(v => +v > 0) && !e.efectos.length, e.efectos.join(','));
  R('[—] sin errores en los paneles', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(`\n${n - f} de ${n} OK`); await b.close(); padre.close(); dell.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
