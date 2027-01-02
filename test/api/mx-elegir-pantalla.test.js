// Sala mexicana: al elegir cómo sigue la noche, las pantallas pasan al tiro (Cote, llamada del 1 ene, 21:46: «si es manual,
// tiene que ir a la pantalla uno. Si es a sorteo, tiene que ir a la pantalla del sorteo. Si es a la votación, a la pantalla de
// la votación.»). Después del ganador de la Lotería, «Manual» pone la sala de juegos (QR para entrar), «Por sorteo» la
// pantalla del sorteo de juegos antes de girar y «Por votación» la votación del juego. En una sala normal no cambia nada.
// La parte con navegador (/cc y /animador) se salta si no hay uno (p. ej. en GitHub).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const lanzar = async () => {
  if (!chromium) return null;
  try { return await chromium.launch(); } catch (e) {
    for (const p of [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].filter(Boolean)) {
      try { return await chromium.launch({ executablePath: p }); } catch (e2) { /* el siguiente */ }
    }
    return null;
  }
};

let srv = null;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

const MX = ['bingo', 'objeto', 'roskofrida', 'despecho', 'verdad'];
const stage = async () => srv.ok('GET', '/api/stage');
let abierta = null;
// Abre la sala (mexicana o normal), elige la Lotería/el bingo en «Manual» y la juega hasta el ganador confirmado
const conGanador = async (tematica) => {
  if (abierta) await srv.admin.post(`/api/sessions/${abierta}/host/close`).catch(() => {});
  const p = await srv.admin.post('/api/projects', { name: 'Tarde de juegos', theme: 'frida', count: 30, format: 'numbers', values: 75, headers: 'BINGO', freeCenter: false, startNumber: 1 });
  const s = await srv.admin.post(`/api/projects/${p.id}/session`, { name: p.name, theme: 'frida', patterns: ['linea'], ...(tematica ? { tematica } : {}) });
  const sid = s.id; abierta = sid;
  const ana = await srv.join(sid, 'ANA', 'PRUEBA');
  const live = srv.sse(`/api/sessions/${sid}/events?token=${ana.token}`); await live.next();
  await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
  await srv.admin.post('/api/gamedraw/free', { game: 'bingo' });
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: [tematica ? 'lleno' : 'linea'] });
  await srv.admin.post('/api/stage', { show: 'bingo' });
  const cells = tematica ? ana.cards[0].cells : Array.from({ length: 75 }, (_, i) => i + 1);
  for (const v of cells) {
    let r = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: v });
    if (r.status === 409) { await srv.admin.post(`/api/sessions/${sid}/host/publico`); r = await srv.admin.call('POST', `/api/sessions/${sid}/host/draw`, { value: v }); }
    if ((await srv.admin.get(`/api/sessions/${sid}/host/state`)).results.some((x) => x.validated)) break;
  }
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  assert.equal((await srv.admin.get(`/api/sessions/${sid}/host/state`)).winConfirmed, true);
  assert.equal((await stage()).show, 'bingo', 'el tablero en el ganador');
  return { sid, ana, live };
};
// Vuelve a dejar el ganador en pantalla (como recién terminado el juego)
const alGanador = async () => { await srv.admin.post('/api/stage', { show: 'bingo' }); assert.equal((await stage()).show, 'bingo'); };

test('sala mexicana: «Manual» → la sala de juegos (pantalla uno), al tiro, también con la misma modalidad', async () => {
  const { live } = await conGanador('mexicana');
  const avisos = srv.sse('/api/live'); await avisos.next();
  try {
    // la Lotería se eligió en «Manual»: apretar «Manual» otra vez igual pasa las pantallas
    const d = await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    assert.equal(d.mexicana, true);
    const st = await stage();
    assert.equal(st.show, 'qr');
    assert.equal(st.invita, true, 'la sala de juegos (en el GC, la franja «Te invitamos a jugar»)');
    await avisos.next((m) => m === 'cambio'); // el tablero, el GC y pv.html, al instante
    await live.next((m) => m && m.stage === 'qr'); // el celular del público
    // apretarlo de nuevo con la sala ya en pantalla no cambia nada
    await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    assert.equal((await stage()).show, 'qr');
    // el paso siguiente sigue igual: tocar un juego
    await srv.admin.post('/api/gamedraw/free', { game: 'objeto' });
    assert.equal((await stage()).show, 'voto');
  } finally { avisos.close(); live.close(); }
});

test('sala mexicana: «Por sorteo» → la pantalla del sorteo antes de girar; «Iniciar sorteo» y «Girar la tómbola» siguen igual', async () => {
  const { live } = await conGanador('mexicana');
  try {
    const d = await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
    assert.equal((await stage()).show, 'juego');
    await live.next((m) => m && m.stage === 'juego');
    assert.ok(!d.ready, 'no se inicia el sorteo: el panel sigue con «Iniciar sorteo del 1.º juego»');
    assert.deepEqual(d.vista.pool, MX, 'las pantallas muestran los juegos que pueden salir');
    assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).vista.pool, MX);
    // 1.er paso de siempre
    const r = await srv.admin.post('/api/gamedraw/ready');
    assert.ok(r.ready);
    assert.equal(r.vista, undefined, 'con el sorteo iniciado manda el de siempre');
    assert.equal((await stage()).show, 'juego');
    // 2.º paso
    const g = await srv.admin.post('/api/gamedraw');
    assert.ok(MX.includes(g.last.game));
    assert.equal(g.vista, undefined);
    assert.equal(g.list.length, 1);
    // el que salió queda fuera del sorteo siguiente (también en la pantalla de antes de iniciarlo)
    await alGanador();
    const d2 = await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' });
    assert.equal((await stage()).show, 'juego');
    assert.deepEqual(d2.vista.pool, MX.filter((x) => x !== g.last.game));
    // «Manual» desde la pantalla del sorteo: vuelve la sala de juegos
    const m = await srv.admin.post('/api/gamedraw/mode', { how: 'manual' });
    assert.equal(m.vista, undefined);
    assert.equal((await stage()).show, 'qr');
  } finally { live.close(); }
});

test('sala mexicana: «Por votación» → la votación del juego (en cero, con sus 5 juegos); «Iniciar instrucciones» sigue igual', async () => {
  const { live } = await conGanador('mexicana');
  try {
    await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
    assert.equal((await stage()).show, 'votojuego');
    await live.next((m) => m && m.stage === 'votojuego');
    let v = await srv.ok('GET', '/api/gamevote');
    assert.equal(v.phase, 'idle');
    assert.deepEqual(v.options, MX, 'los juegos de la sala mexicana, no los de siempre');
    assert.equal(v.total, 0);
    // el paso siguiente: «Iniciar instrucciones»
    await srv.admin.post('/api/gamevote/intro');
    v = await srv.ok('GET', '/api/gamevote');
    assert.equal(v.phase, 'intro');
    // apretar «Por votación» con la votación ya en pantalla no la borra
    await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
    assert.equal((await srv.ok('GET', '/api/gamevote')).phase, 'intro');
    // una votación terminada no vuelve a salir al elegir «Por votación» después de otro juego
    await srv.admin.post('/api/gamevote/start');
    await srv.ok('POST', '/api/gamevote/vote', { sid: abierta, token: (await srv.join(abierta, 'LUIS', 'PRUEBA')).token, game: 'objeto' });
    await srv.admin.post('/api/gamevote/reset'); // (sin esperar los 30 s)
    await alGanador();
    await srv.admin.post('/api/gamedraw/mode', { how: 'votacion' });
    assert.equal((await stage()).show, 'votojuego');
    v = await srv.ok('GET', '/api/gamevote');
    assert.equal(v.phase, 'idle');
    assert.equal(v.total, 0);
    // «Iniciar votación sin instrucciones» también sigue igual
    v = await srv.admin.post('/api/gamevote/start');
    assert.equal(v.phase, 'voting');
    assert.deepEqual(v.options, MX);
    await srv.admin.post('/api/gamevote/reset');
  } finally { live.close(); }
});

test('sala mexicana: con una partida a medias el botón no saca el juego de pantalla', async () => {
  const { sid, live } = await conGanador('mexicana');
  try {
    await srv.admin.post(`/api/sessions/${sid}/host/restart`, { patterns: ['lleno'] });
    await srv.admin.post('/api/stage', { show: 'bingo' });
    await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: 1 });
    assert.deepEqual((await srv.ok('GET', '/api/gamedraw')).enCurso, ['bingo']);
    for (const how of ['manual', 'sorteo', 'votacion']) {
      await srv.admin.post('/api/gamedraw/mode', { how });
      assert.equal((await stage()).show, 'bingo', how);
    }
    assert.equal((await srv.admin.get(`/api/sessions/${sid}/host/state`)).drawn.length, 1, 'la Lotería sigue');
  } finally { live.close(); }
});

test('sala normal: los tres botones no cambian las pantallas (queda el ganador, como siempre)', async () => {
  const { live } = await conGanador('');
  try {
    for (const how of ['manual', 'sorteo', 'votacion', 'manual']) {
      const d = await srv.admin.post('/api/gamedraw/mode', { how });
      assert.equal((await stage()).show, 'bingo', how);
      assert.equal(d.vista, undefined);
      assert.equal(d.mexicana, undefined);
    }
    const v = await srv.ok('GET', '/api/gamevote');
    assert.equal(v.phase, 'idle');
    assert.deepEqual(v.options, []);
  } finally { live.close(); }
});

test('con navegador: los botones del panel, de /animador y de /cc pasan las pantallas en la sala mexicana', async (t) => {
  const br = await lanzar();
  if (!br) { t.skip('sin navegador'); return; }
  try {
    const paneles = [
      ['plataforma', '/?mudo=1#/juegos', '[data-draw-mode="@"]'],
      ['animador', '/animador?mudo=1#/juegos', '[data-draw-mode="@"]'],
      ['cc', '/cc.html#/juegos', '[data-a="drawMode"][data-how="@"]'],
    ];
    for (const [nombre, url, sel] of paneles) {
      const { live } = await conGanador('mexicana');
      const c = await br.newContext({ viewport: { width: 390, height: 844 } }); const pg = await c.newPage();
      await pg.goto(`${srv.url}/krb-stage.svg`);
      await pg.evaluate((a) => localStorage.setItem('adminToken', a), srv.adminToken());
      await pg.goto(srv.url + url);
      for (const [how, show] of [['manual', 'qr'], ['sorteo', 'juego'], ['votacion', 'votojuego']]) {
        await alGanador();
        const b = pg.locator(sel.replace('@', how)).first();
        await b.waitFor({ timeout: 8000 });
        // si la modalidad quedó desplegada, el primer toque la pliega: se toca hasta que la pantalla cambie
        for (let i = 0; i < 3 && (await stage()).show !== show; i++) { await b.click(); await sleep(1200); }
        assert.equal((await stage()).show, show, `${nombre}: ${how}`);
        // «Manual» lleva al menú «Juegos» (orden de Cote, 2 ene: Lotería Enchilada): «← Escoge la forma» vuelve a los tres botones
        const formas = pg.locator('[data-mx-formas]:visible');
        if (how === 'manual' && await formas.count()) { await formas.first().click(); await sleep(300); }
      }
      await srv.admin.post('/api/gamevote/reset');
      live.close();
      await c.close();
    }
  } finally { await br.close(); }
});
