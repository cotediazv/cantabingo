// Segunda tanda de la revisión de Code 2 (28 dic), vista en capturas:
// 1) El Rosko: el nombre del turno («Es el turno de») se partía a mitad de palabra («MAXIMILIAN / O»): ahora se achica la letra;
// 2) ¿Quién quiere ser ganador?: las alternativas del panel se partían a mitad de palabra («sobrevivient / es»): se achica la letra;
// 3) El último en pie: la etiqueta «versión de prueba» se partía en dos líneas y quedaba cortada en el borde;
// 4) Las 500 Millas: «100 %» con espacio duro (no se separa el número del %), y «ahora:» sin repetir el título de la trivia;
// 5) en el celular, el enlace «🎛️ Centro de control» del final quedaba tapado por el botón verde fijo, aun bajando hasta el final.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, sleep, ROOT } = require('../helpers');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const COPIAS = ['public/carrera-ui.js', 'public/gppsim/carrera-ui.js', 'public/gptsim/carrera-ui.js'];

test('Las reglas están en su lugar (Rosko, desafío, versión de prueba, 500 Millas, enlace del final)', () => {
  const css = lee('public/styles.css'); const cola = css.slice(css.lastIndexOf('revisión de Code 2, 28 dic') - 4000);
  assert.match(lee('public/wheel-ui.js'), /who\.querySelector\('b'\)\.textContent = c\.name;\n\s+window\.fitRankList\(\[who\.querySelector\('b'\)\]\)/);
  assert.match(cola, /\.w-who b \{ overflow-wrap: normal; \}/);
  const cc = lee('public/cc.html');
  assert.match(cc, /\.who b \{ word-wrap: normal; overflow-wrap: normal; \}/);
  assert.match(cc, /querySelectorAll\('\.who > b'\); for \(j = 0; j < ls\.length; j\+\+\) fitRankList\(\[ls\[j\]\]\)/);
  assert.match(lee('public/desafio-ui.js'), /const sp = \[\.\.\.box\.querySelectorAll\('\.dc-opts button span'\)\]; window\.fitRankList\(sp\)/);
  assert.match(cola, /\.dc-opts button span \{ min-width: 0; overflow-wrap: normal; \}/);
  assert.match(cola, /\.pdes-opts button \{ overflow-wrap: normal; \}/);
  assert.match(cola, /\.ep-test \{ display: inline-block; white-space: nowrap; \}/);
  assert.match(cola, /body\.con-paso #ctl-home-link \{ margin-bottom: calc\(var\(--paso-h, 64px\) \+ 32px/);
  // el espacio del botón verde se deja una sola vez (consejo): con el enlace, #app no lo deja; sin :has() (Chrome antiguo)
  assert.match(cola, /body\.con-enlace\.con-paso:not\(\.anim\):not\(\.rosco-jugando\) #app, body\.con-enlace\.con-barra:not\(\.anim\):not\(\.rosco-jugando\) #app \{ padding-bottom: 0 !important; \}/);
  assert.match(lee('public/app.js'), /document\.body\.classList\.toggle\('con-enlace', !!document\.getElementById\('ctl-home-link'\)\)/);
  assert.ok(!/:has\(/.test(css.slice(css.lastIndexOf('revisión de Code 2, 28 dic') - 4000)), 'sin :has() en lo nuevo');
  // /animador: las cuatro alternativas caben en la barra fija sin desplazarse por dentro (piso 14 px)
  assert.match(lee('public/desafio-ui.js'), /const over = \(\) => bar\.scrollHeight > bar\.clientHeight \+ 1;[\s\S]*while \(over\(\) && f > 14\)/);
  // /cc: la alternativa no hereda el óvalo de los botones
  assert.match(cc, /\.dopt \{ border-radius: 14px; \}/);
  // /animador: las negritas a mitad de frase de las instrucciones siguen en la frase
  assert.match(lee('public/animador-ui.js'), /el\.querySelectorAll\('li b'\)\.forEach\(\(b\) => \{ const p = b\.previousSibling; if \(p && \(p\.nodeType !== 3 \|\| p\.textContent\.trim\(\)\)\) b\.classList\.add\('an-in'\); \}\)/);
  assert.match(css, /#an-howto li b\.an-in \{ display: inline;/);
  // diseñador (28 dic): en pantallas bajas, «apretado» y, en /animador, «alto»; el aviso de instrucciones se baja por dentro
  const des = lee('public/desafio-ui.js');
  assert.match(des, /if \(over\(\)\) bar\.classList\.add\('apretado'\);/);
  assert.match(des, /if \(over\(\) && document\.body\.classList\.contains\('anim'\)\) bar\.classList\.add\('alto'\);/);
  assert.match(css, /\.dc-opts\.apretado button \{ padding: 8px 10px; \}/);
  assert.match(css, /body\.anim \.dc-opts\.barra-abajo\.alto \{ max-height: 50vh; \}/);
  assert.match(css, /#an-howto \.an-card \{ max-height: 100%; overflow-y: auto;/);
  for (const f of COPIAS) {
    const ui = lee(f);
    assert.ok(ui.includes('freno al 100\u00a0%') && ui.includes('acelerador al 100\u00a0%'), `${f}: la lámina con espacio duro`);
    assert.ok(ui.includes("h.batOn ? '⚡ 100\u00a0%' : `${h.bat || 0}\u00a0%`"), `${f}: la batería de la tarjeta`);
    assert.ok(ui.includes('batería ${Math.round(h.bat || 0)}\u00a0%'), `${f}: la batería en la lista del panel`);
    assert.ok(!ui.includes("` · ahora: ${esc(st.gp.des.nombre || '')}`"), `${f}: «ahora:» no repite el título`);
    assert.ok(ui.includes("${st.gp.des && st.gp.des.nombre && st.gp.des.nombre !== 'La trivia de las 500 Millas' ? ` · ahora: ${esc(st.gp.des.nombre)}` : ''}"), `${f}: sin «ahora: La trivia…» repetido`); assert.ok(!ui.includes("'en curso'"), `${f}: sin palabras nuevas`);
  }
});

let browser = null; let srv = null;
after(async () => { if (browser) await browser.close(); if (srv) await srv.stop(); });

// Palabras de un texto que el navegador dibujó en dos líneas
const partidas = (pg, sel) => pg.evaluate((s) => {
  const out = [];
  for (const el of document.querySelectorAll(s)) {
    const tw = document.createTreeWalker(el, 4); let n;
    while ((n = tw.nextNode())) {
      const re = /\S{2,}/g; let m;
      while ((m = re.exec(n.data))) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const tops = new Set([...r.getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top / 4)));
        if (tops.size > 1) out.push(m[0]);
      }
    }
  }
  return out;
}, sel);

test('En el celular (390 px): el turno del Rosko sin palabras partidas, la etiqueta de prueba en una línea y el enlace del final a la vista', async (t) => {
  if (!chromium) { t.skip('sin navegador'); return; }
  try { browser = await chromium.launch(); } catch (e) {
    try { browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }); } catch (e2) { t.skip('sin navegador'); return; }
  }
  srv = await startServer();
  const { sid, project } = await srv.openRoom({ theme: 'kennedy' });
  const abrir = async (u, w = 390, h = 844) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((tk) => { localStorage.setItem('adminToken', tk); }, srv.adminToken());
    const pg = await ctx.newPage(); await pg.goto(srv.url + u); return pg;
  };
  // 5) el bingo en juego: abajo del todo, el enlace «Centro de control» queda sobre la franja del botón verde
  await srv.admin.post(`/api/sessions/${sid}/host/patterns`, { patterns: ['linea'] });
  for (let i = 0; i < 6; i++) await srv.admin.post(`/api/sessions/${sid}/host/draw`, {});
  const pb = await abrir(`/?mudo=1#/anfitrion/${project.id}`);
  await pb.waitForSelector('#ctl-home-link a', { timeout: 8000 }); await sleep(1500);
  await pb.evaluate(() => globalThis.scrollTo(0, document.documentElement.scrollHeight)); await sleep(400);
  const fin = await pb.evaluate(() => {
    const a = document.querySelector('#ctl-home-link a').getBoundingClientRect();
    const paso = [...document.querySelectorAll('.paso')].find((x) => globalThis.getComputedStyle(x).position === 'fixed');
    return { link: a.bottom, paso: paso ? paso.getBoundingClientRect().top - 10 : globalThis.innerHeight };
  });
  assert.ok(fin.link <= fin.paso, `el enlace del final no queda bajo el botón verde (${Math.round(fin.link)} > ${Math.round(fin.paso)})`);
  assert.ok(fin.paso - fin.link < 40, `sin hueco entre el enlace y el botón verde: el espacio se deja una sola vez (${Math.round(fin.paso - fin.link)} px)`);
  // 4) /animador: las instrucciones de El último en pie sin negritas a mitad de frase como títulos (nada empieza con «, pero…»)
  const ph = await abrir('/animador#/enpiectl');
  await ph.waitForSelector('#an-howto li', { timeout: 8000 }); await sleep(400);
  const malas = await ph.evaluate(() => [...document.querySelectorAll('#an-howto li')].filter((li) => li.innerText.split('\n').some((x) => /^[,.;:]/.test(x.trim()))).length);
  assert.equal(malas, 0, 'ninguna línea de las instrucciones empieza con puntuación');
  // el aviso cabe en la pantalla y se baja por dentro hasta «Gana el último en pie» sin cerrarse
  const av = await ph.evaluate(() => { const c = document.querySelector('#an-howto .an-card'); const r = c.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, alto: globalThis.innerHeight, baja: c.scrollHeight > c.clientHeight }; });
  assert.ok(av.top >= 0 && av.bottom <= av.alto, `el aviso cabe en la pantalla (${Math.round(av.top)}–${Math.round(av.bottom)} de ${av.alto})`);
  await ph.mouse.move(195, 420); await ph.mouse.wheel(0, 2000); await sleep(400);
  const ult = await ph.evaluate(() => { const lis = document.querySelectorAll('#an-howto li'); const r = lis[lis.length - 1].getBoundingClientRect(); return { bottom: r.bottom, abierto: !!document.getElementById('an-howto') }; });
  assert.ok(ult.abierto, 'bajar dentro del aviso no lo cierra');
  assert.ok(ult.bottom <= av.bottom, 'bajando se lee la última línea («Gana el último en pie»)');
  await ph.mouse.click(195, 420); await sleep(300);
  assert.equal(await ph.evaluate(() => document.getElementById('an-howto')), null, 'tocar sigue cerrando el aviso');
  // 3) «versión de prueba» en una sola línea
  const pe = await abrir('/?mudo=1#/enpiectl');
  await pe.waitForSelector('.ep-test', { timeout: 8000 });
  assert.equal(await pe.evaluate(() => document.querySelector('.ep-test').getClientRects().length), 1, '«versión de prueba» en una línea');
  // 1) el turno del Rosko, en el panel del animador y en /cc
  const { id } = await srv.admin.post('/api/wheels', { players: ['MAXIMILIANO SOTO JARA', 'VALENTINA MARTÍNEZ'], letters: 'ABCDE', seconds: 120 });
  const pags = { animador: await abrir(`/animador#/ruedactl/${id}`), panel: await abrir(`/?mudo=1#/ruedactl/${id}`), cc: await abrir('/cc#/rosco') };
  await sleep(2000);
  await srv.admin.post(`/api/wheels/${id}/act`, { action: 'start' });
  for (const [k, pg] of Object.entries(pags)) {
    const sel = k === 'cc' ? '.who > b' : '#w-who b';
    await pg.waitForFunction((s) => { const b = document.querySelector(s); return b && /MAXIMILIANO/.test(b.textContent); }, sel, { timeout: 8000 }); await sleep(800);
    assert.deepEqual(await partidas(pg, sel), [], `${k}: el nombre del turno sin palabras partidas`);
    const fs1 = await pg.evaluate((s) => parseFloat(globalThis.getComputedStyle(document.querySelector(s)).fontSize), sel);
    assert.ok(fs1 >= 13.9, `${k}: la letra no baja de ~14 px (${fs1})`);
  }
});
