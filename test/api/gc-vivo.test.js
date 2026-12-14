// GC en vivo (aprobado por Cote, 14 dic): la foto del show por fecha y local (public/gc-vivo/foto y circ), la fecha de la
// noche en /api/light/cartelera, la miniatura del «A continuación» en /api/agenda y la franja en las pantallas horizontales
// con «GC SHOW» puesto en la sala light.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { startServer, sleep } = require('../helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcv-'));
for (const d of ['foto', 'circ']) fs.mkdirSync(path.join(dir, d));
const put = (d, f) => fs.writeFileSync(path.join(dir, d, f), 'x');
put('foto', '2026-12-16_mercado-kennedy_tributo-a-bee-gees.png'); // con el nombre largo de Code 2
put('circ', '2026-12-16_kennedy.png');
put('foto', '2026-12-16_frida.jpg'); // Frida: sin miniatura (se usa la foto)
put('foto', '2026-12-17_tobalaba.png'); // otra fecha: hoy Tobalaba no tiene foto

const DIC = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [{ dia: 'MIERCOLES', hora: '20:00', actividad: 'MÚSICA' }, { dia: 'MIERCOLES', hora: '22:30', actividad: 'SHOW' }],
  cartelera: [{ dia: 'MIERCOLES 16', show: 'TRIBUTO A BEE GEES "BG\'S FEVER" (X)' }] };
const mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(DIC)); });
let srv;
after(async () => { if (srv) await srv.stop(); mock.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const data = () => ({ projects: {}, sessions: {}, fondoAuto: { 'kennedy:ini': '2026-12-01', 'frida:ini': '2026-12-01', 'tobalaba:ini': '2026-12-01' },
  vertical: { 'kennedy-h': { video: 5, size: 10, mode: 'auto' }, 'frida-h': { video: 6, size: 10, mode: 'video' } } });

test('GC en vivo: foto por fecha y local, fecha de la noche, miniatura y pantallas horizontales', async () => {
  await new Promise((r) => mock.listen(0, r));
  // miércoles 16 de diciembre, 21:00 en Chile
  srv = await startServer({ data: data(), env: { KRB_FECHA: '2026-12-17T00:00:00Z', GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g`, GC_VIVO_DIR: dir } });
  await sleep(2600);
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.deepEqual(k.hoy, { dow: 3, d: 16, m: 12 });
  assert.match(k.foto, /^\/gc-vivo\/foto\/2026-12-16_mercado-kennedy_tributo-a-bee-gees\.png\?v=\d+$/);
  assert.match(k.circ, /^\/gc-vivo\/circ\/2026-12-16_kennedy\.png\?v=\d+$/);
  assert.equal(k.showSolo, "TRIBUTO A BEE GEES (BG'S FEVER)");
  // la semana y la cartelera del mes como una suma de GC en la vertical (Cote, 14 dic): cada día con su show y su foto
  assert.match(k.week[0].foto, /2026-12-16_mercado-kennedy_tributo-a-bee-gees\.png/);
  assert.equal(k.week[0].solo, "TRIBUTO A BEE GEES (BG'S FEVER)");
  assert.match(k.month[0].foto, /2026-12-16_mercado-kennedy_tributo-a-bee-gees\.png/);
  const f = await srv.ok('GET', '/api/light/cartelera?local=frida');
  assert.match(f.foto, /2026-12-16_frida\.jpg/);
  assert.equal(f.circ, f.foto); // sin miniatura propia, la foto
  const t = await srv.ok('GET', '/api/light/cartelera?local=tobalaba');
  assert.equal(t.foto, ''); assert.equal(t.circ, '');
  // la foto se entrega
  const img = await fetch(srv.url + k.foto);
  assert.equal(img.status, 200);
  // «A continuación»: la miniatura del show de hoy
  const a = await srv.ok('GET', '/api/agenda');
  if (a.venue === 'kennedy') assert.match(a.showFoto, /^\/gc-vivo\/foto\/2026-12-16_mercado-kennedy_tributo-a-bee-gees\.png/); // la foto del GC, no la redonda
  // Pantallas horizontales: con «GC SHOW» en la sala light y sin juegos, la franja del show; «Siempre el video» manda
  assert.notEqual((await srv.ok('GET', '/api/vertical/kennedy-h')).show, 'light-h');
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'show' });
  await srv.admin.post('/api/light/stage', { local: 'frida', show: 'show' });
  assert.equal((await srv.ok('GET', '/api/vertical/kennedy-h')).show, 'light-h');
  assert.notEqual((await srv.ok('GET', '/api/vertical/frida-h')).show, 'light-h');
  // la vertical sigue como antes (la información del local con el show)
  assert.notEqual((await srv.ok('GET', '/api/vertical/kennedy')).show, 'light-h');
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'karaoke' });
  assert.notEqual((await srv.ok('GET', '/api/vertical/kennedy-h')).show, 'light-h');
});

// Noches sin show (Cote, 14 dic): la de juegos con Gonzalo (foto/juegos.png) y la de karaoke con el micrófono
// (foto/karaoke.png, o karaoke_<local>.png para un local); una noche con show lleva la foto del show
for (const [show, local, foto] of [['NOCHE DE JUEGOS', 'kennedy', 'juegos.png'], ['KARAOKE', 'frida', 'karaoke_frida.png'], ['KARAOKE', 'tobalaba', 'karaoke.png'], ['NOCHE DE JUEGOS + DOBLE DE YURI', 'kennedy', '']]) {
  test(`GC en vivo: ${show} en ${local}`, async () => {
    const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'gcv2-'));
    fs.mkdirSync(path.join(d2, 'foto'));
    for (const f of ['juegos.png', 'karaoke.png', 'karaoke_frida.png']) fs.writeFileSync(path.join(d2, 'foto', f), 'x');
    const m2 = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [{ dia: 'MIERCOLES', hora: '20:00', actividad: 'SHOW' }], cartelera: [{ dia: 'MIERCOLES 16', show }] })); });
    await new Promise((r) => m2.listen(0, r));
    const s2 = await startServer({ data: data(), env: { KRB_FECHA: '2026-12-17T00:00:00Z', GLOSA_TEST_URL: `http://localhost:${m2.address().port}/g`, GC_VIVO_DIR: d2 } });
    try {
      await sleep(2600);
      const c = await s2.ok('GET', `/api/light/cartelera?local=${local}`);
      if (foto) assert.match(c.foto, new RegExp(`^/gc-vivo/foto/${foto.replace('.', '\\.')}\\?v=\\d+$`));
      else assert.equal(c.foto, '');
    } finally { await s2.stop(); m2.close(); fs.rmSync(d2, { recursive: true, force: true }); }
  });
}
