// Nada encima de otra cosa en pantalla (pedidos de Cote, 13 dic):
// 1) El Gran Premio, antes de la primera carrera: el QR no tapa «Así se juega» (desde la lámina del 13 dic, el QR va arriba
//    a la derecha y sin texto).
// 2) Sorteo de concursantes de El Rosko en el GC de OBS: los que ya salieron van a los costados, no arriba al centro
//    («en el centro arriba no me tapen, porque normalmente es la cara del animador»).
// Mira las pantallas en un navegador de verdad; si no hay navegador (p. ej. en GitHub), la prueba se salta.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const srvs = []; let browser = null;
after(async () => { if (browser) await browser.close(); for (const s of srvs) await s.stop(); });
const abrir = async (t) => {
  if (!chromium) { t.skip('sin navegador'); return null; }
  if (!browser) {
    try { browser = await chromium.launch(); } catch (e) { // la versión del proyecto no trae su navegador: se usa el de la máquina, si hay
      try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return null; }
    }
  }
  const s = await startServer(); srvs.push(s);
  const p = await s.admin.post('/api/projects', { name: 'Prueba', theme: 'tobalaba', count: 200 });
  const ses = await s.admin.post(`/api/projects/${p.id}/session`, { theme: 'tobalaba', patterns: ['linea'] });
  await s.admin.post('/api/sim/start', { sid: ses.id, n: 40 });
  await sleep(3000);
  return s;
};
const caja = (pg, sel) => pg.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }), sel);

test('El Gran Premio: el QR no tapa «Así se juega»', async (t) => {
  const s = await abrir(t); if (!s) return;
  await s.admin.post('/api/carrera/host', { action: 'new' });
  await s.admin.post('/api/stage', { show: 'carrera' });
  for (const [w, h] of [[1920, 1080], [1280, 720], [1080, 1920]]) {
    const pg = await browser.newPage({ viewport: { width: w, height: h } });
    await pg.goto(`${s.url}/?mudo=1#/tablero`); await pg.waitForSelector('#cr .cr-how li'); await sleep(800);
    const [how] = await caja(pg, '#cr .cr-how'); const qrs = await caja(pg, '#cr .cr-qr'); const [mid] = await caja(pg, '#cr .cr-mid');
    // la lámina del 13 dic: el QR arriba a la derecha (uno solo, sin «Escanea…»), sin tocar la lámina, y la lámina cabe
    assert.equal(qrs.length, 1); const qr = qrs[0];
    assert.ok(qr.b <= how.t + 1 || qr.r <= how.l + 1, `${w}x${h}: el QR (${JSON.stringify(qr)}) toca la lámina (${JSON.stringify(how)})`);
    assert.ok(how.b <= mid.b + 1, `${w}x${h}: la lámina se sale (${how.b} > ${mid.b})`);
    assert.equal(await pg.evaluate(() => /Escanea/.test(document.querySelector('#cr').textContent)), false, 'sin «Escanea el código QR»');
    await pg.close();
  }
});

test('Sorteo de El Rosko en el GC: los elegidos a los costados, arriba al centro libre', async (t) => {
  const s = await abrir(t); if (!s) return;
  await s.admin.post('/api/raffle/open', { game: 'rosco' });
  // Solo se sortea entre los inscritos (Cote, 1 ene: «No por sorteo así a cualquiera»): las personas virtuales se inscriben
  // (al menos 4, en los primeros segundos) y, con más inscritos que cupos, la tómbola saca a los 3, ya confirmados
  // (se inscribieron voluntariamente). Antes, el sorteo de siempre entre los conectados, con «¿Quieres jugar?».
  await s.admin.post('/api/raffle/signup', { on: true });
  const hasta = Date.now() + 60000;
  let rf = await s.admin.get('/api/raffle');
  while (rf.pending < 4) { assert.ok(Date.now() < hasta, `no se inscribieron: ${JSON.stringify(rf.signups)}`); await sleep(300); rf = await s.admin.get('/api/raffle'); }
  await s.admin.post('/api/raffle/signup', { on: false });
  const d = await s.admin.post('/api/raffle/draw');
  assert.equal(d.picks.length, 3); assert.equal(d.drawn, true);
  rf = await s.admin.get('/api/raffle');
  await sleep(rf.drawRoll.ms + 300); // la tómbola se detiene
  rf = await s.admin.get('/api/raffle');
  assert.ok(rf.picked.length === 3 && rf.picked.every((n) => rf.confirm[n] === 'ok'), JSON.stringify(rf.confirm));
  const { picked } = rf;
  assert.equal(picked.length, 3);
  const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await pg.goto(`${s.url}/?mudo=1#/escena`); await pg.waitForSelector('#rf-list > span:nth-child(3)'); await sleep(500);
  const [title] = await caja(pg, '#rf-title'); const items = await caja(pg, '#rf-list > span');
  assert.equal(items.length, 3);
  for (const it of items) assert.ok(it.r < title.l || it.l > title.r, `un elegido queda en el centro: ${JSON.stringify(it)} (título ${JSON.stringify(title)})`);
  assert.ok(items[0].r < 960 && items[1].l > 960 && items[2].r < 960, 'el 1.º y el 3.º a la izquierda, el 2.º a la derecha');
  await pg.close();
  // en el tablero del local la lista sigue abajo, como antes
  const tb = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await tb.goto(`${s.url}/?mudo=1#/tablero`); await tb.waitForSelector('#rf-list > span:nth-child(3)'); await sleep(500);
  const tItems = await caja(tb, '#rf-list > span');
  assert.ok(tItems.every((it) => it.t > 540), 'en el tablero la lista va abajo');
  await tb.close();
});
