// Capturas de los paneles tal como los ve el animador (misión de Cote, 26 dic: «una página con pantallazos de cada una de las
// pantallas… desde el punto de vista del animador», para aprobarlas y armar después la guía del animador).
// Parte de Code 3: Centro de control, panel del iPad antiguo (/cc) y panel del animador (/animador).
// Usa la sala de prueba de las pruebas automáticas (test/e2e/fixture.json: nombres inventados, sin claves ni datos de
// personas). No cambia nada del sitio. Uso: node capturas/paneles/sacar.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../../test/helpers');
const fixture = require('../../test/e2e/fixture.json');

const OUT = __dirname;
const { projectId, wheelId } = fixture.fixture;
for (const f of fs.readdirSync(__dirname)) if (f.endsWith('.png')) fs.unlinkSync(path.join(__dirname, f));
const lista = [];
let srv; let browser;

async function pagina({ size, scale = 2, admin = true }) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: scale });
  await ctx.addInitScript(({ tok }) => {
    let seed = 42;
    Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    try { if (!sessionStorage.getItem('ya')) { localStorage.clear(); if (tok) localStorage.setItem('adminToken', tok); sessionStorage.setItem('ya', '1'); } } catch { /* nada */ }
    document.addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = '#neural-bg,#kids-ad,#phone-howto{display:none!important} iframe,video{visibility:hidden!important}';
      document.head.appendChild(st);
    });
  }, { tok: admin ? srv.adminToken() : '' });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.dismiss());
  return p;
}
async function foto(p, archivo, panel, pantalla, { full = true, el } = {}) {
  const f = path.join(OUT, archivo);
  if (el) await el.screenshot({ path: f }); else await p.screenshot({ path: f, fullPage: full });
  lista.push({ archivo, panel, pantalla });
  console.log('✔', archivo);
}
const ir = async (p, url, ms = 2200) => { await p.goto(url); await p.waitForTimeout(ms); };
const hash = async (p, h, ms = 2200) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(ms); };
// Avisos que salen encima del panel (instrucciones, «Baja al público», ranking): se fotografían y se cierran como lo haría
// el animador (tocando el aviso, o su botón)
const AVISOS = [['#an-sign', 'aviso «Baja al público»', '#an-sign button'], ['#an-howto', 'aviso de instrucciones (se cierra tocando)', '#an-howto'],
  ['#an-rank', 'aviso del ranking', '#an-rank'], ['.an-pop', 'aviso (se cierra tocando)', '.an-pop']];
async function conAvisos(p, base, panel, nombre, full) {
  let letra = 97;
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    let hubo = false;
    for (const [sel, txt, cerrar] of AVISOS) {
      const el = await p.$(sel);
      if (el && await el.isVisible()) {
        await foto(p, `${base}-${String.fromCharCode(letra)}.png`, panel, `${nombre}: ${txt}`, { full: false }); letra += 1;
        await p.click(cerrar); await p.waitForTimeout(900); hubo = true;
      }
    }
    if (!hubo) break;
  }
  await foto(p, letra === 97 ? `${base}.png` : `${base}-${String.fromCharCode(letra)}.png`, panel, nombre, { full });
}
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

(async () => {
  srv = await startServer({ port: 3311, data: fixture, env: { GLOSA_TEST_URL: 'http://127.0.0.1:9/glosa', AGENDA_NOW: '2026-11-18T20:00:00-03:00' } });
  browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const setStage = (show) => srv.admin.post('/api/stage', { show });
  try {
    // ---------- 12. Centro de control (plataforma completa, computador o tablet) ----------
    let p = await pagina({ size: { width: 1280, height: 900 }, scale: 1 });
    await setStage('bingo');
    await ir(p, `${srv.url}/#/control`);
    await foto(p, '12-centro-de-control-01-inicio.png', 'Centro de control', 'Inicio (secciones plegadas)');
    const titulos = await p.$$eval('#app .ctl-col > h2', (hs) => hs.map((h) => h.textContent.trim()));
    let n = 2;
    for (const t of titulos) {
      await p.evaluate((txt) => {
        document.querySelectorAll('#app .ctl-col.open').forEach((x) => x.classList.remove('open'));
        const h = [...document.querySelectorAll('#app .ctl-col > h2')].find((x) => x.textContent.trim() === txt);
        if (h) { h.parentNode.classList.add('open'); h.scrollIntoView(); }
      }, t);
      await p.waitForTimeout(700);
      const el = await p.evaluateHandle((txt) => [...document.querySelectorAll('#app .ctl-col > h2')].find((x) => x.textContent.trim() === txt).parentNode, t);
      await foto(p, `12-centro-de-control-${String(n).padStart(2, '0')}-${slug(t).slice(0, 40)}.png`, 'Centro de control', `Sección «${t.replace(/\s+/g, ' ')}» abierta`, { el });
      n += 1;
    }
    const det = await p.$('#app details.ctl-fold');
    if (det) {
      await p.evaluate(() => { document.querySelectorAll('#app .ctl-col.open').forEach((x) => x.classList.remove('open')); const d = document.querySelector('#app details.ctl-fold'); d.open = true; d.scrollIntoView(); });
      await p.waitForTimeout(700);
      await foto(p, `12-centro-de-control-${String(n).padStart(2, '0')}-en-pantalla.png`, 'Centro de control', 'Pestaña «En pantalla» abierta', { el: det });
    }
    await p.context().close();

    // ---------- 13. Panel del iPad antiguo (/cc), tamaño iPad (1024 x 768) ----------
    const ipad = { width: 1024, height: 768 };
    p = await pagina({ size: ipad, admin: false });
    await ir(p, `${srv.url}/cc.html#/login`);
    await foto(p, '13-cc-01-ingreso.png', 'Panel del iPad antiguo (/cc)', 'Ingreso (clave del moderador o «Soy animador»)');
    await ir(p, `${srv.url}/ca`);
    await foto(p, '13-cc-02-ingreso-animador.png', 'Panel del iPad antiguo (/ca)', 'Ingreso del animador');
    await p.context().close();
    const CC = [
      ['#/', 'Inicio'], ['#/nuevo', 'Nuevo proyecto de bingo'], ['#/juegos', 'Elegir el juego'],
      ['#/bingo', 'Bingo en juego'], ['#/ronda', 'Bingo: ronda siguiente'], ['#/sorteoctl', 'Sorteo de concursantes (El Rosko)'], ['#/rosco', 'El Rosko'],
      ['#/festival', 'El Festival'], ['#/objeto', 'El objeto más extraño'], ['#/desafio', '¿Quién quiere ser ganador?'],
      ['#/sorteoctl/desafio', 'Sorteo de concursantes (¿Quién quiere ser ganador?)'], ['#/carrera', 'El Gran Premio'], ['#/karaoke', 'Karaoke'], ['#/control', 'Centro de control'],
    ];
    for (const anim of [false, true]) {
      p = await pagina({ size: ipad });
      await ir(p, `${srv.url}/cc.html#/`);
      if (anim) { await p.evaluate(() => { localStorage.setItem('ccAnim', '1'); }); await p.reload(); await p.waitForTimeout(1500); }
      let i = anim ? 40 : 10;
      for (const [h, nombre] of CC) {
        if (anim && h === '#/control') continue;
        await setStage('bingo');
        await hash(p, h);
        await conAvisos(p, `13-cc-${i}-${anim ? 'animador-' : ''}${slug(nombre).slice(0, 40)}`, `Panel del iPad antiguo (${anim ? '/ca, modo animador' : '/cc'})`, nombre, true);
        i += 1;
      }
      await p.context().close();
    }

    // ---------- 14. Panel del animador (/animador), en el celular (390 x 844) ----------
    const cel = { width: 390, height: 844 };
    p = await pagina({ size: cel, admin: false });
    await ir(p, `${srv.url}/animador`);
    await foto(p, '14-animador-01-ingreso.png', 'Panel del animador (/animador)', 'Ingreso con la clave del animador', { full: false });
    await p.context().close();
    const AN = [
      ['#/juegos', 'Elegir el juego'], [`#/anfitrion/${projectId}`, 'Bingo en juego'],
      [`#/ronda/${projectId}`, 'Bingo: ronda siguiente'], ['#/sorteoctl', 'Sorteo de concursantes (El Rosko)'], [`#/ruedactl/${wheelId}`, 'El Rosko'],
      ['#/votoctl/festival', 'El Festival'], ['#/votoctl/objeto', 'El objeto más extraño'], ['#/desafioctl', '¿Quién quiere ser ganador?'],
      ['#/sorteoctl/desafio', 'Sorteo de concursantes (¿Quién quiere ser ganador?)'], ['#/carreractl', 'El Gran Premio'], ['#/enpiectl', 'El último en pie'],
      ['#/karaokectl', 'Karaoke'], ['#/simulada', 'Crear sala simulada'],
    ];
    p = await pagina({ size: cel });
    await ir(p, `${srv.url}/animador`);
    let i = 10;
    for (const [h, nombre] of AN) {
      await setStage('bingo');
      await hash(p, h, h === '#/simulada' ? 6000 : 2600);
      await conAvisos(p, `14-animador-${i}-${slug(nombre).slice(0, 40)}`, 'Panel del animador (/animador)', nombre, true);
      i += 1;
    }
    await p.context().close();
  } finally {
    await browser.close(); await srv.stop();
  }
  const md = ['# Capturas de los paneles (Code 3)', '', 'Centro de control, panel del iPad antiguo (/cc y /ca) y panel del animador (/animador), con la sala de prueba de las pruebas automáticas (nombres inventados). Se vuelven a sacar con `node capturas/paneles/sacar.js`.', '', '| Archivo | Panel | Pantalla |', '|---|---|---|',
    ...lista.map((x) => `| [${x.archivo}](${x.archivo}) | ${x.panel} | ${x.pantalla.replace(/\|/g, '/')} |`)];
  fs.writeFileSync(path.join(OUT, 'LEEME.md'), md.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, 'lista.json'), JSON.stringify(lista, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
