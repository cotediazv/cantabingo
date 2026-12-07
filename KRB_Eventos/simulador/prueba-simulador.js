// PRUEBA DEL SIMULADOR (Luces de Eventos KRB, Code 4): el simulador tiene que dar canal por canal lo mismo que el motor real.
// 1) <evento>/simulador/index.html esta armado con el programa, luces.json, panel y motor.js de ahora (si no: node simulador/armar.js).
// 2) Levanta el motor real (C# de motor/krb_eventos.ps1, en simulacion, el mismo de pruebas/showsim.cs) y, para unos momentos de cada
//    pista (la primera cancion y una del medio, mas la Previa), le manda lo mismo que el notebook al llegar el click
//    (/api/dj + /api/escena con las lineas que arma el panel). Muestrea los 512 canales durante 4 s y compara cada muestra con el
//    motor de JavaScript en el mismo instante (con +-0,1 s de margen por la demora de la red local).
// Uso: node simulador/prueba-simulador.js [carpeta del evento]
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm');
const BASEDIR = path.join(__dirname, '..'), P = 18191, BASE = `http://127.0.0.2:${P}`;
const A = require('./armar.js'), Motor = require('./motor.js'), EV = A.carpeta(process.argv[2]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pedir = (u, cuerpo) => new Promise((ok, no) => {
  const q = http.request(BASE + u, { method: cuerpo ? 'POST' : 'GET', headers: cuerpo ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(cuerpo) } : {} },
    r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch (e) { ok(b); } }); });
  q.on('error', no); if (cuerpo) q.write(cuerpo); q.end(); });
let fallas = 0, n = 0; const filas = [];
function revisa(que, cond, det){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} ${que}${det ? ' — ' + det : ''}`); console.log(filas[filas.length - 1]); }
let dell = null;
function fin(){ filas.push('', `${n - fallas} de ${n} revisiones OK`); console.log(filas.slice(-1)[0]);
  try { fs.writeFileSync(path.join(EV, 'resultado-simulador.txt'), filas.join('\n') + '\n'); } catch (e) {}
  try { if (dell) dell.kill(); } catch (e) {} setTimeout(() => process.exit(fallas ? 1 : 0), 300); }

(async () => {
  // ---- 1. armado al dia ----
  const armado = A.armar(EV), actual = fs.existsSync(A.salida(EV)) ? fs.readFileSync(A.salida(EV), 'utf8') : '';
  revisa('simulador/index.html del evento esta armado con el programa, luces.json, panel y motor.js de ahora', armado === actual, armado === actual ? '' : 'correr: node simulador/armar.js ' + path.relative(process.cwd(), EV));
  // ---- programa del show, el mismo que va en el simulador ----
  const ctx = { localStorage: { getItem: () => null, setItem(){} }, console }; vm.createContext(ctx);
  vm.runInContext(A.programa(EV) + ';this.SHOW = SHOW;', ctx); const S = ctx.SHOW, conf = JSON.parse(A.conf(EV)); S.ponerConf(conf);
  // ---- 2. motor real ----
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbevsim-'));
  const ps = fs.readFileSync(path.join(BASEDIR, 'motor', 'krb_eventos.ps1'), 'utf8'), m = ps.match(/^\$cs = @'\r?\n([\s\S]*?)\r?\n'@/m);
  fs.writeFileSync(path.join(tmp, 'k.cs'), m[1]);
  execSync(`mcs -langversion:5 -warn:4 -warnaserror -target:library -out:${tmp}/krb.dll ${tmp}/k.cs`, { stdio: 'pipe' });
  execSync(`mcs -r:${tmp}/krb.dll -out:${tmp}/showsim.exe ${path.join(BASEDIR, 'pruebas', 'showsim.cs')}`, { stdio: 'pipe' });
  const dd = path.join(tmp, 'nb'); fs.mkdirSync(dd); execSync(`cp -r ${EV}/. ${dd}/`); require(path.join(BASEDIR, 'pruebas', 'candados'))(dd);
  const G = {}; conf.grupos.forEach(g => G[g.id] = g); const ch = (id, k) => G[id].direccion - 1 + G[id].canales[k];
  fs.writeFileSync(path.join(dd, 'estrobo.txt'), conf.grupos.filter(g => g.canales.strobe).map(g => ch(g.id, 'strobe')).join(',') + '|' + conf.grupos.filter(g => g.dimmer_pleno).map(g => ch(g.id, 'dimmer')).join(','));
  for (const f of ['ultimo-boton.txt', 'programa.txt', 'intensidad.txt']) try { fs.unlinkSync(path.join(dd, f)); } catch (e) {}
  dell = spawn('mono', [path.join(tmp, 'showsim.exe'), dd, String(P)], { stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  await sleep(1500);
  const nombre = {}; conf.grupos.forEach(g => Object.entries(g.canales).forEach(([k, c]) => nombre[g.direccion - 1 + c] = g.id + '.' + k));
  // momentos: la Previa y, de cada pista, la primera cancion y una del medio
  const momentos = [0];
  S.PISTAS.forEach(p => { momentos.push(S.porN(p.c[0][1])); if (p.c.length > 2) momentos.push(S.porN(p.c[Math.floor(p.c.length / 2)][1])); });
  S.ORDEN.forEach((o, i) => { if ((o.grupo === 'Verde' || (o.esp && i > 0)) && !momentos.includes(i)) momentos.push(i); });   // las canciones con verde permitido y los momentos especiales (pausa, final)
  // y las partes de una cancion (estrofa, coro, final) que trae el programa: una de cada pista que las tenga
  const pruebas = momentos.map(i => [i, null]);
  S.PISTAS.forEach(p => { const x = p.c.find(c => c[2]); if (x) pruebas.push([S.porN(x[1]), p.c[p.c.length - 1][2] || x[2]]); });
  // y un ejemplo de cada tipo de parte (intro, estrofa, pre-coro, coro, puente, interludio con estrobo, corte, golpe, final)
  const tipos = new Set(); S.PISTAS.forEach(p => p.c.forEach(c => { if (c[2] && c[2].p && !tipos.has(c[2].p)){ tipos.add(c[2].p); pruebas.push([S.porN(c[1]), c[2]]); } }));
  if (S.BASE) pruebas.push(['base', null]);          // la luz base sin cancion (escena -1; fundido de 2,5 s y efectos despues del fundido)
  const resumen = [];
  for (const [i0, parte] of pruebas){
    const esB = i0 === 'base', i = esB ? -1 : i0, o = esB ? Object.assign({}, S.BASE, { t: 'Luz base (sin canción)' }) : S.ORDEN[i], nom = o.grupo + ' · ' + o.t, lineas = S.lineasDe(esB ? o : S.conParte(o, parte)).join('\n');
    await pedir('/api/apagar?f=0'); await sleep(500);
    await pedir('/api/dj?escena=' + i + '&nombre=' + encodeURIComponent(nom));
    const tA = Date.now(); await pedir('/api/escena', 'a=' + encodeURIComponent(lineas)); const t0 = (tA + Date.now()) / 2;
    const muestras = [];
    while (Date.now() - t0 < 4000){ const a = Date.now(); const e = await pedir('/api/estado'); const b = Date.now(); muestras.push([(a + b) / 2 - t0, e.salida.map(Number)]); await sleep(30); }
    // motor de JavaScript: lo mismo, desde apagado
    // (un cuadro por milisegundo; los de antes de 0 son el apagado: /api/estado entrega el ultimo cuadro calculado, hasta 20 ms viejo)
    const js = new Motor(conf); js.reiniciar(-1); js.accion('/api/apagar', 'f=0'); const antes = Array.from(js.paso(0)).slice(1); js.dj(i, nom, false); js.escena(lineas);
    const DESDE = -200, cuadros = []; for (let t = DESDE; t <= 4300; t++) cuadros.push(t < 0 ? antes : Array.from(js.paso(t / 1000)).slice(1));
    let peor = 0, peorDet = '', suma = 0, malas = 0;
    // el instante mismo del cambio (los primeros 40 ms) no se compara: depende de la demora de la red local, y con fundidos cortos
    // (0,1 a 0,2 s, los golpes de las partes) unos milisegundos ya son varios puntos de diferencia
    muestras.filter(([tm]) => tm >= 40).forEach(([tm, sal]) => {
      let mejor = 1e9, det = '';
      for (let k = Math.max(0, Math.round(tm - 100 - DESDE)); k <= Math.min(cuadros.length - 1, Math.round(tm + 100 - DESDE)); k++){
        const c = cuadros[k]; let d = 0, dc = 0; for (let x = 0; x < 512; x++){ const y = Math.abs(c[x] - sal[x]); if (y > d){ d = y; dc = x + 1; } }
        if (d < mejor){ mejor = d; det = `${nombre[dc] || dc}: motor ${sal[dc - 1]}, simulador ${c[dc - 1]} (t=${(tm / 1000).toFixed(2)} s)`; } }
      if (mejor > peor){ peor = mejor; peorDet = det; } suma += mejor; if (mejor > 2) malas++; });
    resumen.push({ t: (o.n ? o.n + ' ' : '') + o.t, peor, prom: suma / muestras.length, malas, total: muestras.length, peorDet });
    revisa(`${(o.n ? o.n + ' · ' : '') + o.t + (parte && parte.parte ? ' · ' + parte.parte : '')}: los 512 canales iguales al motor real (${muestras.length} muestras en 4 s)`, peor <= 2, peor > 2 ? `diferencia maxima ${peor} en ${peorDet}; ${malas} muestras con mas de 2` : 'diferencia maxima ' + peor);
  }
  fin();
})().catch(e => { revisa('la prueba corrio', false, e.message); fin(); });
