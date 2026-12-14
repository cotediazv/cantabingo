// PRUEBA de fluidez del panel de luces (Code 0, 14 dic: «tiene que verse fluido»), con el programa real del Dell simulado.
// Revisa: (2a) three.js y vista3d.js quedan guardados en el navegador (304 sin cuerpo), (2b) el mini panel y la estación de
// ritmo no bajan three.js ni prenden la vista escondida al cambiar el tamaño, (2c) con el panel completo abierto el mini no
// pregunta el estado, y el panel completo escondido (pestaña «Luces» de la sala light) deja de preguntar 7 veces por
// segundo, (2d) la vista se dibuja solo cuando algo cambia, y la hora del Dell corregida contra la Sala en el registro.
// Uso: node pruebas/prueba-fluidez.js [carpeta con KRB_Luces]   (necesita mono y Playwright con Chromium; ~2 min)
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, '..')), P = 18100, BASE = `http://127.0.0.2:${P}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallas = 0, n = 0; const filas = [];
function revisa(que, cond, detalle){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} ${que}${detalle ? ' — ' + detalle : ''}`); console.log(filas[filas.length - 1]); }
const pedir = (u, cab) => new Promise((ok, no) => http.get(BASE + u, { headers: cab || {} }, r => { let b = 0; r.on('data', d => b += d.length); r.on('end', () => ok({ st: r.statusCode, h: r.headers, largo: b })); }).on('error', no));
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbfluidez-'));
  const ps = fs.readFileSync(path.join(DIR, 'krb_luces.ps1'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'krb.cs'), ps.match(/^\$cs = @'\r?\n([\s\S]*?)\r?\n'@/m)[1]);
  execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${tmp}/krb.dll ${tmp}/krb.cs`, { stdio: 'pipe' });
  execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/dellsim.exe ${path.join(__dirname, 'dellsim.cs')}`, { stdio: 'pipe' });
  const dir = path.join(tmp, 'dell'); execSync(`cp -r ${DIR}/. ${dir}/`); fs.rmSync(path.join(dir, 'registro-noches'), { recursive: true, force: true });
  // Sala simulada con la hora 4 s adelantada (como si el reloj del Dell fuera 4 s atrasado, lo que se vio el 10 dic)
  const sala = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ seq: 0, now: Date.now() + 4000, sala: null, momentos: [] })); }).listen(P + 1, '127.0.0.1');
  const dell = spawn('mono', [path.join(tmp, 'dellsim.exe'), dir, String(P), '60'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SALA_URL: `http://127.0.0.1:${P + 1}` } });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  const b = await chromium.launch();
  try {
    // ---------- 2a. three.js y vista3d.js guardados en el navegador ----------
    for (const f of ['/lib/three.module.min.js', '/vista3d.js']) {
      const a = await pedir(f); const et = a.h.etag || '"sin-marca"';
      revisa(`${f}: 200 con marca (ETag) y «no-cache»`, a.st === 200 && !!et && /no-cache/.test(a.h['cache-control'] || '') && a.largo > 1000, `${a.st} ${et} ${a.h['cache-control']}`);
      const c = await pedir(f, { 'If-None-Match': et }), w = await pedir(f, { 'If-None-Match': 'W/' + et }), v = await pedir(f, { 'If-None-Match': '"0-0"' });
      revisa(`${f}: con la marca responde 304 sin cuerpo (también con W/); con otra marca, el archivo entero`, c.st === 304 && c.largo === 0 && w.st === 304 && v.st === 200 && v.largo === a.largo, `${c.st}/${c.largo} ${w.st} ${v.st}/${v.largo}`);
    }
    const dj = await pedir('/dj'); revisa('/dj (el panel) no se guarda: sigue con «no-store» (renueva la sesión al abrir)', /no-store/.test(dj.h['cache-control'] || '') && !dj.h.etag);
    { const ctx = await b.newContext(); const kb = [];
      for (let v = 0; v < 2; v++) { const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); const id = {}; let t = 0;
        cdp.on('Network.responseReceived', e => { if (/three\.module/.test(e.response.url)) id[e.requestId] = 1; });
        cdp.on('Network.loadingFinished', e => { if (id[e.requestId]) t += e.encodedDataLength; });
        await p.goto(BASE + '/dj'); await sleep(2500); kb.push(Math.round(t / 1024)); await p.close(); }
      revisa('Chromium: la segunda vez que se abre el panel no vuelve a bajar three.js', kb[0] > 500 && kb[1] < 5, `1.ª ${kb[0]} KB, 2.ª ${kb[1]} KB`); await ctx.close(); }

    // ---------- 2b. mini panel y estación: sin 3D, tampoco después de cambiar el tamaño ----------
    for (const q of ['/dj?mini=1', '/dj?estacion=1']) {
      const ctx = await b.newContext({ viewport: { width: 420, height: 700 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      let est = 0, js = 0; p.on('request', r => { if (r.url().includes('/api/estado')) est++; if (/three\.module|vista3d/.test(r.url())) js++; });
      await p.goto(BASE + q); await sleep(3000);
      await p.setViewportSize({ width: 700, height: 420 }); await sleep(1000); est = 0; await sleep(6000);
      const cls = await p.evaluate(() => document.getElementById('vista').className);
      revisa(`${q}: no baja three.js y al cambiar el tamaño la vista sigue apagada (≤3 consultas del estado en 6 s)`, js === 0 && est <= 3 && /oculta/.test(cls) && !errs.length, `three.js ${js}, estado ${est}/6 s, vista "${cls}", errores ${errs.join(' | ')}`);
      await ctx.close();
    }

    // ---------- 2c y 2d. Sala light: mini + panel completo; el completo escondido deja de preguntar ----------
    const padre = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' });
      r.end(`<!doctype html><body style="margin:0"><iframe id=mini src="${BASE}/dj?mini=1" style="width:1px;height:1px;border:0"></iframe><div id=box><iframe id=f src="${BASE}/dj" width=390 height=800></iframe></div></body>`); }).listen(P + 2);
    { const ctx = await b.newContext({ viewport: { width: 400, height: 820 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      const c = { mini: 0, completo: 0 }; p.on('request', r => { if (!r.url().includes('/api/estado')) return; let f = ''; try { f = r.frame().url(); } catch(e){} c[/mini=1/.test(f) ? 'mini' : 'completo']++; });
      await p.goto(`http://localhost:${P + 2}/`); await sleep(7000);
      const f = p.frames().find(x => /\/dj$/.test(x.url()));
      const fr0 = await f.evaluate(() => { window.__r = 0; const o = requestAnimationFrame; window.requestAnimationFrame = cb => o(t => { window.__r++; cb(t); }); return true; });
      c.mini = c.completo = 0; await sleep(10000); const vis = { ...c }; const fr = await f.evaluate(() => window.__r) / 10;
      revisa('con el panel completo abierto, el mini no pregunta el estado (se lo pasa el completo)', vis.mini === 0, `mini ${vis.mini} en 10 s`);
      revisa('panel completo a la vista: la vista 3D sigue preguntando ~7 veces por segundo', vis.completo >= 50, `${vis.completo} en 10 s`);
      revisa('la vista se dibuja solo cuando algo cambia (no 60 cuadros por segundo)', fr0 && fr <= 12, `${fr.toFixed(1)} cuadros/s`);
      await p.evaluate(() => { document.getElementById('box').style.display = 'none'; }); await sleep(1500);
      c.mini = c.completo = 0; await sleep(10000); const esc = { ...c };
      revisa('panel completo escondido (pestaña «Luces» cerrada): deja de preguntar 7 veces por segundo', esc.completo <= 5, `${esc.completo} en 10 s (mini ${esc.mini})`);
      await f.evaluate(() => { window.__r = 0; }); await p.evaluate(() => { document.getElementById('box').style.display = ''; }); await sleep(1500);
      c.mini = c.completo = 0; await sleep(3000); const vuelta = { ...c };
      const gl = await f.evaluate(() => ({ ok: !!(window.Vista3D && Vista3D.ok), cuadros: window.__r }));
      revisa('al volver a mostrarlo pregunta y se dibuja al tiro', vuelta.completo >= 12 && gl.ok && gl.cuadros >= 1, `${vuelta.completo} consultas en 3 s, ${gl.cuadros} cuadros en 4,5 s, 3D ${gl.ok}`);
      revisa('sin errores en la página', !errs.length, errs.join(' | '));
      await ctx.close(); }
    padre.close();

    // ---------- Más casos (revisión independiente, 14 dic) ----------
    { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); await p.goto(BASE + '/dj'); await sleep(4000);
      await p.evaluate(() => $('djApagar').onclick()); await sleep(3000);
      await p.evaluate(() => { window.__d = 0; const r = Vista3D.render; Vista3D.render = (...a) => { window.__d++; return r(...a); }; }); await sleep(6000);
      const d = await p.evaluate(() => window.__d) / 6;
      revisa('con la escena quieta (todo apagado) la vista 3D no se vuelve a dibujar', d <= 0.5, `${d.toFixed(1)} dibujos por segundo`); await ctx.close(); }
    { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 } }); const p = await ctx.newPage(); let js = 0; p.on('request', r => { if (/three\.module/.test(r.url())) js++; });
      await p.goto(`http://localhost:${P}/`); await sleep(3000); const a = js; await p.click('#vOcultar'); await sleep(3000);
      const gl = await p.evaluate(() => !!(window.Vista3D && Vista3D.ok));
      revisa('panel de siempre abierto en el mismo Dell (vista oculta): three.js se carga recién al tocar «Mostrar vista 3D»', a === 0 && js === 1 && gl, `al abrir ${a}, al mostrar ${js}, 3D ${gl}`); await ctx.close(); }
    { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 } }); const p = await ctx.newPage(); let k = 0; p.on('request', r => { if (r.url().includes('/api/estado')) k++; });
      await p.goto(BASE + '/'); await sleep(3000); await p.evaluate(() => window.scrollTo(0, 5000)); await sleep(1000); k = 0; await sleep(6000);
      revisa('iPad abierto directo con la vista fuera de la pantalla: sigue preguntando (esas consultas traen los momentos)', k >= 30, `${k} en 6 s`); await ctx.close(); }
    { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { try { localStorage.setItem('krb_vista', '{"oculta":true,"grande":false}'); } catch(e){} });
      const p = await ctx.newPage(); await p.goto(BASE + '/dj'); await sleep(3000); await p.setViewportSize({ width: 844, height: 390 }); await sleep(800); await p.setViewportSize({ width: 390, height: 844 }); await sleep(1500);
      const cls = await p.evaluate(() => document.getElementById('vista').className);
      revisa('panel del DJ: al girar, la vista no desaparece aunque el iPad haya guardado «oculta» en el mismo aparato', !/oculta/.test(cls), cls); await ctx.close(); }

    // ---------- Hora del Dell corregida contra la Sala ----------
    await sleep(1000);
    const tq = Date.now() + 4000; await pedir(`/api/momento?nombre=bingo_numero&sala=kennedy&id=fluidez1&t=${tq}`); await sleep(500);
    const noches = fs.readdirSync(path.join(dir, 'registro-noches')).map(x => fs.readFileSync(path.join(dir, 'registro-noches', x), 'utf8')).join('\n');
    const h = noches.match(/Hora del Dell: ([0-9.]+) s (atrasada|adelantada)/), ll = noches.match(/Aviso bingo_numero llego en (-?\d+) ms/);
    revisa('el registro anota la hora del Dell contra la Sala (4 s atrasada en la prueba)', h && h[2] === 'atrasada' && Math.abs(+h[1] - 4) < 0.3, h ? h[0] : 'sin línea');
    revisa('«llegó en» sale con la hora corregida (cerca de 0 ms, no -4000)', ll && Math.abs(+ll[1]) < 500, ll ? ll[0] : 'sin línea');
  } catch(e){ revisa('la prueba terminó sin errores', false, e.message); }
  await b.close(); dell.kill(); sala.close();
  fs.writeFileSync(path.join(__dirname, 'resultado-fluidez.txt'), `Prueba de fluidez del panel de luces · ${new Date().toISOString()}\n${n - fallas} de ${n} revisiones OK\n\n${filas.join('\n')}\n`);
  console.log(`\n${n - fallas} de ${n} revisiones OK`); process.exit(fallas ? 1 : 0);
})();
