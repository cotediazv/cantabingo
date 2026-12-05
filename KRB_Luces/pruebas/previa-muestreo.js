// Muestrea la salida DMX del Dell simulado en la Previa (nivel 2) de cada gama y busca parpadeos en cualquier canal.
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2]), P = 18081, BASE = `http://127.0.0.2:${P}`;
const SEG = +(process.argv[3] || 12);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((ok, no) => http.get(BASE + u, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { ok(JSON.parse(b)); } catch(e){ ok(b); } }); }).on('error', no));
(async () => {
  const tmp = fs.mkdtempSync('/tmp/krbprev-'); execSync(`cp -r ${DIR}/. ${tmp}/`); require("./candados")(tmp);
  const dell = spawn('mono', [path.join(__dirname, 'dellsim.exe'), tmp, String(P), '600'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => dell.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1024, height: 768 } })).newPage();
  await p.goto(BASE + '/dj'); await sleep(5000);
  const nombres = await p.evaluate(() => conf.grupos.map(g => [g.id, g.direccion, Object.entries(g.canales)]));
  const nomCh = {}; nombres.forEach(([id, d, ch]) => ch.forEach(([k, c]) => nomCh[d - 1 + c] = id + '.' + k));
  const casos = (process.argv[4] || 'Medianoche,Hielo,Terciopelo,Atardecer,Brasas,Galaxia').split(',');
  const desde = (process.argv[5] || '').split(',').filter(Boolean);   // escenas/niveles previos: "Fiesta:7"
  let malos = 0;
  for (const g of casos){
    for (const pre of [''].concat(desde)){
      if (pre){ const [gp, np] = pre.split(':'); await p.evaluate(([gp, np]) => { djEstado.nivel = +np; djAplicar(DJ_ESCENAS.findIndex(e => e.n === gp && e.gama)); }, [gp, np]); await sleep(4000); }
      await p.evaluate(g => { djEstado.nivel = 2; djAplicar(DJ_ESCENAS.findIndex(e => e.n === g && e.gama)); }, g);
      const serie = []; const t0 = Date.now();
      while (Date.now() - t0 < SEG * 1000){ const e = await get('/api/estado'); serie.push([Date.now() - t0, (e.salida && e.salida.length ? e.salida : e.canales).map(Number)]); await sleep(40); }
      // parpadeo: un canal que cambia de dirección (sube y baja) más de 2 veces en 1 s con salto > 40
      const res = [];
      for (let c = 1; c <= 512; c++){
        const v = serie.map(s => s[1][c - 1]); if (v.every(x => x === v[0])) continue;
        let peor = 0, lugar = 0;
        for (let i = 0; i < serie.length; i++){ let j = i, cambios = 0, dir = 0, last = v[i];
          while (j + 1 < serie.length && serie[j + 1][0] - serie[i][0] <= 1000){ j++; const d = v[j] - last; if (Math.abs(d) > 40){ const nd = Math.sign(d); if (nd !== dir){ cambios++; dir = nd; } last = v[j]; } }
          if (cambios > peor){ peor = cambios; lugar = serie[i][0]; } }
        if (peor >= 3) res.push(`${nomCh[c] || c}(${c}) ${peor} cambios/s en t=${lugar}ms valores ${[...new Set(v)].slice(0, 8).join('/')}`);
      }
      // dimmer de las mini abajo de 255 y encima de 0 = estrobo del aparato
      const minis = nombres.filter(([id]) => id.startsWith('mini')).map(([id, d, ch]) => d - 1 + Object.fromEntries(ch).dimmer);
      minis.forEach(c => { const m = serie.filter(s => s[1][c - 1] > 0 && s[1][c - 1] < 255); if (m.length) res.push(`${nomCh[c]}(${c}) en ${m.length} muestras entre 1 y 254 (ESTROBO de la mini): ${[...new Set(m.map(s => s[1][c - 1]))].slice(0, 6).join('/')}`); });
      const ef = (await get('/api/estado')).efectos;
      console.log(`${pre ? pre + ' → ' : ''}Previa · ${g}: ${res.length ? 'PARPADEO' : 'ok'} (${serie.length} muestras) efectos=${ef.join(',')}`); res.forEach(x => console.log('   ' + x)); if (res.length) malos++;
    }
  }
  console.log(malos ? `HAY ${malos} CASOS CON PARPADEO` : 'SIN PARPADEOS');
  await b.close(); dell.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
