const { chromium } = require('playwright'); const { spawn, execSync } = require('child_process'); const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2]), P = 18084, BASE = `http://127.0.0.2:${P}`; const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => ok(JSON.parse(b))); }).on('error', no));
(async () => { const tmp = fs.mkdtempSync('/tmp/krbb-'); execSync(`cp -r ${DIR}/. ${tmp}/`); require("./candados")(tmp);
  const dell = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp, String(P), '600'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); await p.goto(BASE + '/dj'); await sleep(5000);
  let mal = 0;
  for (const g of ['Hielo', 'Medianoche', 'Galaxia', 'Brasas', 'Neón Kennedy']) for (const nv of [2, 3, 4, 5, 6, 7]){
    await p.evaluate(([g, nv]) => { djEstado.nivel = nv; djAplicar(DJ_ESCENAS.findIndex(e => e.n === g && e.gama)); }, [g, nv]);
    const vs = []; for (let i = 0; i < 12; i++){ await sleep(500); vs.push((await get('/api/estado')).salida); }
    const f149 = Math.max(...vs.map(v => v[148])), cab = [0, 16, 32].map(b0 => vs.map(v => [v[b0 + 5], v[b0 + 7], v[b0 + 8], v[b0 + 9], v[b0 + 10]].join('/')));
    const blanco = cab.every(c => c.every(x => { const [d, r, gg, bb, w] = x.split('/').map(Number); return d > 0 && w > 150 && r > 150; }));
    const fijo = cab.every(c => new Set(c).size === 1);
    const pos = [0, 16, 32].map(b0 => [...new Set(vs.map(v => v[b0] + ',' + v[b0 + 2]))].length);
    const ok = f149 === 0 && (nv === 7 || (blanco && pos.every(x => x === 1)));
    if (!ok) mal++;
    console.log(`${ok ? 'OK   ' : 'FALLA'} ${g} nivel ${nv}: fondo canal 5 max=${f149} cabezas ${nv === 7 ? '(libres)' : blanco ? 'BLANCO' : 'COLOR ' + cab.map(c => c[0]).join(' ')} ${fijo ? 'color fijo' : 'cambia'} posiciones distintas=${pos.join(',')}`);
  }
  console.log(mal ? mal + ' FALLAS' : 'TODO OK'); await b.close(); dell.kill(); process.exit(0); })();
