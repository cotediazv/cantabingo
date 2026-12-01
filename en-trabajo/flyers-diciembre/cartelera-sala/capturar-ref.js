// Capturas de referencia: cómo se ve hoy la cartelera en la imagen de la Sala (GC Light y pantalla vertical), con datos de diciembre
const path = require('path'), http = require('http');
const R = '/home/user/cantabingo';
const { startServer } = require(R + '/test/helpers');
const { chromium } = require('playwright');
const LOCAL = process.env.LOCAL || 'kennedy', OUT = process.argv[2];
const C = { kennedy: [['JUEVES 3', 'GEORGE MICHAEL'], ['VIERNES 4', 'PIANO MAN'], ['SABADO 5', 'TRIBUTO A INXS'], ['JUEVES 10', 'MIGUEL BOSÉ'], ['VIERNES 11', 'PIANO MAN'], ['SABADO 12', 'JESSE Y JOY'], ['JUEVES 17', 'TRIBUTO A BEE GEES'], ['VIERNES 18', 'PIANO MAN'], ['SABADO 19', 'CHAYANNE'], ['SABADO 26', 'LUIS MIGUEL']] }[LOCAL];
const horarios = [{ dia: 'JUEVES', hora: '20:15', actividad: 'Noche de juegos' }, { dia: 'JUEVES', hora: '21:00', actividad: 'Show' }, { dia: 'VIERNES', hora: '21:00', actividad: 'Show' }, { dia: 'SABADO', hora: '21:00', actividad: 'Show' }];
const DIC = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios, cartelera: C.map(([dia, show]) => ({ dia, show })) };
const mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ ...DIC, meses: [DIC] })); });
(async () => {
  await new Promise((r) => mock.listen(0, r));
  const srv = await startServer({ port: 3312, env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-02T20:00:00-03:00' } });
  await new Promise(r=>setTimeout(r,2500)); const rs = await srv.admin.post('/api/light/stage', { local: LOCAL, show: 'cartelera' }); console.log('stage', JSON.stringify(rs).slice(0,200));
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [name, hash, w, h] of [['gc-cartelera', `#/light-gc/${LOCAL}`, 1920, 1080], ['vertical', `#/light-v/${LOCAL}`, 1080, 1920]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
    await p.goto(`${srv.url}/${hash}`); await p.waitForTimeout(6000);
    await p.screenshot({ path: path.join(OUT, `ref-${LOCAL}-${name}.png`) }); console.log('ok', name);
  }
  await b.close(); await srv.stop(); mock.close();
})().catch((e) => { console.error(e); process.exit(1); });
