/* global window, sfx, gcSnd */
// El GC también suena (Cote, 1 ene: «Ya, me di cuenta de algo. Necesitamos que el GC también pueda tener el sonido de los
// juegos que aparecen en el tablero»; «Sí, por favor» a publicarlo apenas esté probado).
// El GC de OBS (#/escena, #/light-gc) toca los mismos sonidos del tablero (sfx de app.js) en todos los juegos, y se puede
// apagar: en OBS suena solo; en otro navegador, desde el primer toque; con ?mudo=1, nunca; dentro del canal 24/7 lo enciende
// y lo apaga el sonido de la señal (window.gcSonido), y el canal baja su música mientras suena un efecto (window.canalAgacha).
// La parte con navegador se salta si no hay uno (p. ej. en GitHub).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const lanzar = async (args) => {
  if (!chromium) return null;
  try { return await chromium.launch({ args }); } catch (e) {
    try { return await chromium.launch({ args, executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { return null; }
  }
};

let srv = null; const abiertos = [];
before(async () => { srv = await startServer(); });
after(async () => { for (const b of abiertos) await b.close(); await srv.stop(); });
const js = async (f) => (await fetch(`${srv.url}/${f}`)).text();

test('el GC engancha los sonidos del tablero en todos los juegos y respeta ?mudo=1', async () => {
  const app = await js('app.js');
  // el enrutador enciende el sonido del GC al abrir #/escena, #/light-gc (o #/obs)
  assert.match(app, /if \(\/\^\(escena\|light-gc\|obs\)\$\/\.test\(screen \|\| ''\)\) gcSonido\.arranca\(\);/);
  // ?mudo=1: nunca suena; dentro de otra página espera a la de afuera; en OBS (o con un toque) suena
  assert.match(app, /const mudo = \(\) => new URLSearchParams\(location\.search\)\.has\('mudo'\);/);
  assert.match(app, /if \(mudo\(\)\) return; \/\/ \?mudo=1: nunca suena/);
  assert.match(app, /if \(enMarco\(\)\) \{ if \(pedido !== null\) poner\(pedido\); return; \} \/\/ dentro del canal/);
  assert.match(app, /window\.gcSonido = poner;/);
  // el interruptor: con el GC apagado no se programa nada y la salida general queda en cero
  assert.match(app, /const callado = \(\) => gcSnd\.es && !gcSnd\.on;/);
  assert.match(app, /const ready = \(\) => !!ctx && ctx\.state === 'running' && !callado\(\);/);
  assert.match(app, /if \(callado\(\)\) return ctx; \/\/ el GC apagado no crea ni enciende el audio/);
  const sfxTxt = app.slice(app.indexOf('const sfx = (() => {'), app.indexOf('// ---------- Sonido del GC'));
  assert.equal((sfxTxt.match(/ctx\.destination/g) || []).length, 1, 'todo pasa por la salida general (dest), que es lo único conectado a los parlantes');
  // la música del comienzo de ¿Quién quiere ser ganador? también en el GC
  assert.match(app, /const desIntro = desIntroSonido\(\); \/\/ el GC también toca la música del comienzo/);
  // cada GC toca lo del tablero
  const vote = await js('vote-ui.js');
  assert.match(vote, /const snd = votoSonidos\('#vg'\);/); assert.match(vote, /const snd = votoSonidos\('#vf'\);/);
  assert.match(vote, /const snd = sfx\.aqui\(full\) && !\/\[\?&\]mudo=1\/\.test\(location\.search\);/); // la tómbola de inscritos
  const des = await js('desafio-ui.js');
  assert.match(des, /views\.desafioGC = async \(\) => \{[\s\S]*?const stopTick = ticking\(\);[\s\S]*?cues\(st, prev\);\s*lastSt = st; cortina\(st\);/);
  assert.match(des, /if \(sfx\.aqui\(full\) && rolled !== key\)/);
  const ep = await js('enpie-ui.js');
  assert.match(ep, /epSonidos\(box, st\); \/\/ los mismos sonidos del tablero/); assert.match(ep, /sfx\.play\('rumble'\), 1100\)/);
  assert.match(await js('verdad-ui.js'), /if \(win && !heard\) \{ sfx\.played\.push\('win'\); sfx\.play\('win'\); \} \/\/ la fanfarria del tablero también en el GC/);
  const raf = await js('raffle-ui.js');
  assert.equal((raf.match(/sfx\.aqui\(\)/g) || []).length, 2);
  const wh = await js('wheel-ui.js');
  assert.match(wh, /if \(!was \|\| !sfx\.aqui\(\)\) return;/);
  assert.match(wh, /const name = now\.win && !was\.win \? 'win' : now\.hit > was\.hit \? 'hit' : gc \? '' :/, 'en el GC el fallo y el paso suenan una sola vez (con su aviso)');
  const cr = await js('carrera-ui.js');
  assert.match(cr, /const snd = crSound\(\(\) => box\._crCars, \(\) => null\); box\._crSnd = snd;/);
  assert.match(cr, /countdown\(\(\) => st0, box\.querySelector\('\[data-count\]'\), \(\) => sfx\.aqui\(false\)\);/);
  assert.match(cr, /lim\.connect\(\(sfx\.dest && sfx\.dest\(\)\) \|\| ctx\.destination\);/);
  // el canal: enciende el GC del juego con su sonido y baja la música mientras suena un efecto
  const canal = await (await fetch(`${srv.url}/canal`)).text();
  assert.match(canal, /w\.gcSonido\(conSonido\)/);
  assert.match(canal, /window\.canalAgacha = function \(ms\)/);
  assert.match(canal, /btnSonido\.onclick = function \(\) \{[^\n]*sonidoJuego\(\);/);
  assert.match(canal, /window\.ponerSonido = function \(on\) \{\n[^\n]*sonidoJuego\(\);/);
});

// Espía lo que toca sfx (y si de verdad podía sonar en ese momento)
const ESPIA = () => { window.__log = []; for (const k of ['play', 'tombola']) { const f = sfx[k]; sfx[k] = (...a) => { if (a[0] !== false) window.__log.push(`${k}:${a[0]}:${sfx.ready() ? 'suena' : 'mudo'}`); return f(...a); }; } };
const sorteoJuego = async () => { await srv.admin.post('/api/gamedraw/mode', { how: 'sorteo' }); await srv.admin.post('/api/gamedraw/ready'); await srv.admin.post('/api/gamedraw'); };
const esperaWin = async (fr) => { for (let i = 0; i < 60; i++) { const l = await fr.evaluate(() => window.__log); if (l.some((x) => x.startsWith('play:win'))) return l; await sleep(250); } return fr.evaluate(() => window.__log); };

test('en OBS el GC suena solo (la tómbola y la fanfarria del sorteo del juego); con ?mudo=1 no', async (t) => {
  const br = await lanzar(['--autoplay-policy=no-user-gesture-required']); // OBS deja sonar sin tocar
  if (!br) { t.skip('sin navegador'); return; }
  abiertos.push(br);
  await srv.openRoom({ theme: 'kennedy' });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript('window.obsstudio = { pluginVersion: "prueba" };');
  const gc = await ctx.newPage(); const mudo = await ctx.newPage();
  await gc.goto(`${srv.url}/#/escena`); await mudo.goto(`${srv.url}/?mudo=1#/escena`);
  await sleep(1500);
  assert.deepEqual(await gc.evaluate(() => ({ es: gcSnd.es, on: gcSnd.on, ready: sfx.ready() })), { es: true, on: true, ready: true });
  assert.deepEqual(await mudo.evaluate(() => ({ on: gcSnd.on, ready: sfx.ready(), ctx: sfx.ctx() })), { on: false, ready: false, ctx: null }, '?mudo=1: ni siquiera crea el audio');
  await gc.evaluate(ESPIA); await mudo.evaluate(ESPIA);
  await sorteoJuego();
  const l = await esperaWin(gc);
  assert.ok(l.includes('tombola:true:suena'), `la tómbola suena en el GC: ${l}`);
  assert.ok(l.includes('play:win:suena'), `y la fanfarria: ${l}`);
  const m = await mudo.evaluate(() => window.__log);
  assert.ok(m.length && m.every((x) => x.endsWith(':mudo')), `con ?mudo=1 no suena nada: ${m}`);
  await ctx.close();
});

test('en el canal 24/7, al activar el sonido de la señal suena también el GC del juego; al silenciarla, se apaga', async (t) => {
  const br = await lanzar([]); // navegador común: sin un toque no suena nada
  if (!br) { t.skip('sin navegador'); return; }
  abiertos.push(br);
  await srv.admin.post('/api/canal/gc', { local: 'kennedy', juego: true });
  const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.goto(`${srv.url}/canal?l=kennedy`);
  let fr = null; for (let i = 0; i < 40 && !fr; i++) { fr = pg.frames().find((f) => /index\.html#\/escena/.test(f.url())); if (!fr) await sleep(250); }
  assert.ok(fr, 'el GC del juego está al aire');
  for (let i = 0; i < 40; i++) { if (await fr.evaluate(() => typeof window.gcSonido === 'function').catch(() => false)) break; await sleep(250); }
  assert.deepEqual(await fr.evaluate(() => ({ es: gcSnd.es, on: gcSnd.on })), { es: true, on: false }, 'antes del toque, el GC de adentro no suena');
  await pg.click('#sonido'); await sleep(500);
  assert.deepEqual(await fr.evaluate(() => ({ on: gcSnd.on, ready: sfx.ready() })), { on: true, ready: true }, 'con «Activar el sonido», el GC del juego suena');
  await fr.evaluate(ESPIA);
  await pg.evaluate(() => { window.__ag = 0; const f = window.canalAgacha; window.canalAgacha = (ms) => { window.__ag++; return f(ms); }; });
  await sorteoJuego();
  const l = await esperaWin(fr);
  assert.ok(l.includes('tombola:true:suena') && l.includes('play:win:suena'), `${l}`);
  assert.ok(await pg.evaluate(() => window.__ag) > 0, 'mientras suena la tómbola, el canal baja su música');
  await pg.evaluate(() => window.ponerSonido(false)); await sleep(200);
  assert.deepEqual(await fr.evaluate(() => ({ on: gcSnd.on, ready: sfx.ready() })), { on: false, ready: false }, 'al silenciar la señal, el GC se calla');
});
