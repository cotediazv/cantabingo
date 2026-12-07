// PRUEBA DE LA BOTONERA (Luces de Eventos KRB, Code 4, 6 dic): la botonera para marcar las partes bajo el salon del simulador.
// Abre <evento>/simulador/index.html en Chromium (con audio si hay una carpeta con los mp3: SIMAUDIO=<carpeta>) y revisa los botones,
// las teclas, el cuadre al compas y al tiempo, que las marcas reemplacen las partes de la pista y el salon cambie al tiro, elegir,
// renombrar, mover, borrar, deshacer, copiar, el aviso de guardado y que quepa en un celular.
// Uso: node simulador/prueba-botonera.js [carpeta del evento]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
const A = require('./armar.js'), EV = A.carpeta(process.argv[2]);
let n = 0, fallas = 0; const filas = [];
function revisa(que, cond, det){ n++; if (!cond) fallas++; filas.push(`${cond ? 'OK   ' : 'FALLA'} ${que}${det ? ' — ' + det : ''}`); console.log(filas[filas.length - 1]); }
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krbbot-')); fs.copyFileSync(A.salida(EV), path.join(tmp, 'index.html'));
  const au = process.env.SIMAUDIO; if (au && fs.existsSync(au)) fs.symlinkSync(path.resolve(au), path.join(tmp, 'audio'));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + tmp + '/index.html'); await p.waitForTimeout(800);
  const B = await p.$$eval('.mkb-parte', bs => bs.map(x => [x.dataset.k, x.textContent, getComputedStyle(x).backgroundColor, x.getBoundingClientRect().height]));
  revisa('14 botones de parte, cada uno con su color y su tecla (1 Intro … 0 Golpe, F Final, R Redoble, S Intro suave, G Cabezas a los músicos)', B.length === 14 && new Set(B.map(x => x[2])).size === 14 && B[0][1].includes('1') && B[9][1].includes('0') && B[10][1].includes('F') && B[11][0] === 'redoble' && B[11][1].includes('R') && B[12][0] === 'suave' && B[12][1].includes('S') && B[13][0] === 'guitarrista' && B[13][1].includes('G'), B.map(x => x[1]).join(' | '));
  revisa('los botones de parte miden al menos 60 px de alto', B.every(x => x[3] >= 60), B.map(x => Math.round(x[3])).join(','));
  const pos = await p.evaluate(() => { const c = document.getElementById('cv').getBoundingClientRect(), m = document.getElementById('mkBar').getBoundingClientRect(); return [c.bottom, m.top, m.bottom]; });
  revisa('la botonera va justo debajo del salón y se ve entera en la pantalla', pos[1] >= pos[0] - 2 && pos[1] - pos[0] < 40 && pos[2] <= 900, pos.map(Math.round).join(', '));
  await p.selectOption('#mkPista', 'mix1'); await p.waitForTimeout(200);
  const E = () => p.evaluate(() => { const I = estadoAct(); return { s: I.s, parte: I.pa && I.pa.parte, can: document.getElementById('mkCan').textContent, mk: JSON.parse(localStorage.getItem('krb-marcas') || '{}').mix1 || [], cc: I.cc.map(c => [c[0], c[2] && c[2].parte, c[2] && c[2].p, !!(c[2] && c[2].guit)]) }; });
  const G = await p.evaluate(() => SHOW.GRILLA.mix1);
  const bajadas = []; G.forEach(g => { for (let i = g.f; i < g.b.length; i += 4) bajadas.push(g.b[i]); }); const tiempos = []; G.forEach(g => { for (let i = g.f; i < g.b.length; i++) tiempos.push(g.b[i]); });
  const cu = await p.evaluate(() => estadoAct().cuenta);
  await p.keyboard.press('Space'); await p.waitForTimeout(600); let e = await E();
  revisa('barra espaciadora: Play', await p.evaluate(() => estadoAct().tocando), 's=' + e.s.toFixed(2));
  await p.evaluate(x => irA(x), cu + 29.7); await p.waitForTimeout(400);
  await p.keyboard.press('4'); await p.waitForTimeout(300); e = await E();
  const m4 = e.mk[0];
  revisa('tecla 4: marca Coro cuadrada al tiempo 1 del compás más cercano de la grilla', m4 && m4.parte === 'coro' && bajadas.some(v => Math.abs(v - m4.segundo) < 0.001) && Math.abs(m4.segundo - 30) < 1.2, JSON.stringify(m4));
  revisa('las marcas reemplazan las partes de la pista desde la primera marca', e.cc.filter(c => c[0] >= cu + m4.segundo - 0.06).every(c => /Coro/.test(c[1]) || /redoble/.test(c[1])) && e.cc.some(c => c[0] < cu + m4.segundo - 0.2), e.cc.filter(c => c[0] >= cu + m4.segundo - 0.06).map(c => c[1]).join(','));
  await p.waitForTimeout(1600); e = await E();
  revisa('el salón se ilumina al tiro con la parte marcada (Coro)', /^Coro/.test(e.parte || '') && /Coro/.test(await p.textContent('#mkParte')), 'parte ahora: ' + e.parte + ' · ' + e.can);
  await p.evaluate(x => irA(x), cu + 40.2); await p.waitForTimeout(300); await p.keyboard.press('9'); await p.waitForTimeout(250); e = await E();
  const m9 = e.mk.find(q => q.parte === 'corte');
  revisa('tecla 9: Corte cuadrado al tiempo más cercano (no al compás)', m9 && tiempos.some(v => Math.abs(v - m9.segundo) < 0.001) && Math.abs(m9.segundo - 40.2) < 0.4, JSON.stringify(m9));
  await p.evaluate(x => irA(x), cu + 50.1); await p.waitForTimeout(300); await p.keyboard.press('0'); await p.waitForTimeout(250); e = await E();
  const m0 = e.mk.find(q => q.parte === 'golpe');
  revisa('tecla 0: Golpe de un tiempo y después vuelve la parte de antes', m0 && e.cc.some(c => c[2] === 'golpe') && e.cc.some(c => c[0] > cu + m0.segundo && c[0] < cu + m0.segundo + 0.6 && c[2] === 'corte'), JSON.stringify(e.cc.filter(c => c[0] > cu + 45 && c[0] < cu + 52)));
  const b60 = bajadas.reduce((a, v) => Math.abs(v - 60) < Math.abs(a - 60) ? v : a); await p.evaluate(x => irA(x), cu + b60 - 0.15); await p.waitForTimeout(100); await p.keyboard.press('f'); await p.keyboard.press('2'); await p.waitForTimeout(250); e = await E();
  revisa('tecla F: Final; dos partes en el mismo compás: queda la última (Estrofa)', e.mk.filter(q => Math.abs(q.segundo - 60) < 1.2).length === 1 && e.mk.find(q => Math.abs(q.segundo - 60) < 1.2).parte === 'estrofa', JSON.stringify(e.mk.map(q => q.parte)));
  // elegir una marca, renombrarla con los botones, moverla un compas, deshacer, borrarla
  revisa('sin marca elegida no se ve la barra de la marca elegida', !(await p.isVisible('#mkSel')));
  await p.click('.mkb-m[data-k="0"]'); await p.waitForTimeout(100);
  revisa('tocar una marca la elige (barra de la marca elegida a la vista)', await p.isVisible('#mkSel') && (await p.$$('.mkb-m.sel')).length === 1);
  await p.click('.mkb-parte[data-k="puente"]'); await p.waitForTimeout(200); e = await E();
  revisa('con una marca elegida, el botón de parte le cambia el nombre (no crea otra)', e.mk.length === 4 && e.mk[0].parte === 'puente' && Math.abs(e.mk[0].segundo - m4.segundo) < 0.001, JSON.stringify(e.mk.map(q => q.parte)));
  const g1 = G.find(g => g.n === e.mk[0].cancion), i1 = g1.b.findIndex(v => Math.abs(v - e.mk[0].segundo) < 0.001);
  await p.click('#mkSelMas'); await p.waitForTimeout(200); e = await E();
  revisa('+1 compás mueve la marca 4 tiempos de la grilla', Math.abs(e.mk[0].segundo - g1.b[i1 + 4]) < 0.001 && e.mk[0].compas === m4.compas + 1, e.mk[0].segundo + ' vs ' + g1.b[i1 + 4]);
  await p.click('#mkSelMenos'); await p.waitForTimeout(200); e = await E();
  revisa('−1 compás la devuelve', Math.abs(e.mk[0].segundo - m4.segundo) < 0.001);
  await p.keyboard.press('z'); await p.waitForTimeout(200); e = await E();
  revisa('tecla Z deshace el último cambio', Math.abs(e.mk[0].segundo - g1.b[i1 + 4]) < 0.001, JSON.stringify(e.mk[0]));
  await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.waitForTimeout(200); e = await E();
  revisa('Retroceso también deshace (vuelve a Coro)', e.mk[0].parte === 'coro' && Math.abs(e.mk[0].segundo - m4.segundo) < 0.001, JSON.stringify(e.mk[0]));
  await p.click('.mkb-m[data-k="1"]'); await p.click('#mkSelDel'); await p.waitForTimeout(200); e = await E();
  revisa('Borrar quita la marca elegida', e.mk.length === 3 && !e.mk.some(q => q.parte === 'corte'), JSON.stringify(e.mk.map(q => q.parte)));
  // transporte
  await p.evaluate(x => irA(x), cu + 80); await p.waitForTimeout(300); let s0 = (await E()).s; await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); let s1 = (await E()).s;
  revisa('flecha izquierda: 5 s atrás', Math.abs((s0 - s1) - 5) < 0.6, (s0 - s1).toFixed(2));
  s0 = (await E()).s; await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); s1 = (await E()).s;
  revisa('flecha derecha: 5 s adelante', Math.abs((s1 - s0) - 5) < 0.6, (s1 - s0).toFixed(2));
  s0 = (await E()).s; await p.click('#mkAtr2'); await p.waitForTimeout(150); s1 = (await E()).s; const bar = (bajadas[1] - bajadas[0]);
  revisa('«2 compases atrás»', Math.abs((s0 - s1) - 2 * bar) < 0.6, (s0 - s1).toFixed(2) + ' s, compás ' + bar.toFixed(2) + ' s');
  revisa('se ve la canción que suena y la parte actual', (await p.textContent('#mkCan')).length > 3 && (await p.textContent('#mkParte')).length > 1, await p.textContent('#mkCan') + ' · ' + await p.textContent('#mkParte'));
  await p.keyboard.press('Space'); await p.waitForTimeout(200);
  revisa('barra espaciadora: Pausa', !(await p.evaluate(() => estadoAct().tocando)));
  const sv = await p.$eval('#mkSave', x => [x.textContent, x.className, parseFloat(getComputedStyle(x).fontSize)]);
  revisa('el estado de guardado se ve grande (sin la base de la página: «NO se guardó»)', /NO se/.test(sv[0]) && /mal/.test(sv[1]) && sv[2] >= 18, sv.join(' · '));
  await p.evaluate(() => { navigator.clipboard.writeText = t => { window.__copia = t; return Promise.resolve(); }; }); await p.click('#mkCopiar'); await p.waitForTimeout(150);
  const cp = await p.evaluate(() => window.__copia || '');
  revisa('Copiar mis marcas da el texto de respaldo', /^MARCAS KRB/.test(cp) && cp.split('\n').length === 4 && /mix1 \d+\.\d{3} golpe c\d+ k\d+( t\d)?/.test(cp), cp.replace(/\n/g, ' / '));
  // las marcas quedan al recargar (este aparato) y siguen mandando en la pista
  await p.reload(); await p.waitForTimeout(800); await p.selectOption('#mkPista', 'mix1'); await p.waitForTimeout(200); e = await E();
  revisa('al recargar, las marcas siguen y mandan en la pista', e.mk.length === 3 && e.cc.some(c => /^Coro/.test(c[1] || '') && Math.abs(c[0] - (cu + m4.segundo - 0.05)) < 0.002), (await p.$$('.mkb-m')).length + ' marcas en la lista');
  // 3 botones nuevos (Code 0, 7 dic): Redoble (al tiempo, hasta 1 compas y remata en golpe), Intro suave y Cabezas al guitarrista
  const tq = x => tiempos.reduce((a, v) => Math.abs(v - x) < Math.abs(a - x) ? v : a), bq = x => bajadas.reduce((a, v) => Math.abs(v - x) < Math.abs(a - x) ? v : a);
  await p.evaluate(x => irA(x), cu + bq(100) - 0.15); await p.waitForTimeout(150); await p.keyboard.press('r'); await p.waitForTimeout(250); e = await E();
  const mr = e.mk.find(q => q.parte === 'redoble'), crR = mr && e.cc.find(c => c[2] === 'redoble'), crG = crR && e.cc.find(c => c[0] > crR[0] && c[2] === 'golpe');
  revisa('tecla R: Redoble cuadrado al tiempo; dura hasta 1 compás y remata con un golpe de un tiempo', mr && tiempos.some(v => Math.abs(v - mr.segundo) < 0.001) && crG && crG[0] - crR[0] <= bar + 0.06 && crG[0] - crR[0] > 0.5 * bar && e.cc.some(c => c[0] > crG[0] && c[0] < crG[0] + 0.7 * bar / 2 + 0.2 && c[2] !== 'golpe'), JSON.stringify(e.cc.filter(c => crR && c[0] >= crR[0] - 0.01 && c[0] < crR[0] + 2 * bar)));
  await p.evaluate(x => irA(x), cu + bq(110) - 0.15); await p.waitForTimeout(150); await p.keyboard.press('s'); await p.waitForTimeout(250); e = await E();
  const ms = e.mk.find(q => q.parte === 'suave');
  revisa('tecla S: Intro suave cuadrada al compás (la luz del comienzo suave)', ms && bajadas.some(v => Math.abs(v - ms.segundo) < 0.001) && e.cc.some(c => c[2] === 'suave' && /Intro suave/.test(c[1])), JSON.stringify(ms));
  await p.evaluate(x => irA(x), cu + bq(120) - 0.15); await p.waitForTimeout(150); await p.keyboard.press('g'); await p.waitForTimeout(250); e = await E();
  const mg = e.mk.find(q => q.parte === 'guitarrista'), cg = e.cc.find(c => c[3]);
  revisa('tecla G: Cabezas a los músicos cuadrada al compás; la parte de antes sigue (Intro suave) con las cabezas a los músicos', mg && bajadas.some(v => Math.abs(v - mg.segundo) < 0.001) && cg && cg[2] === 'suave' && /cabezas a los músicos/.test(cg[1]), JSON.stringify(cg));
  await p.evaluate(x => irA(x), cu + mg.segundo + 1.5); await p.waitForTimeout(900);
  const LJ = JSON.parse(fs.readFileSync(path.join(EV, 'luces.json'), 'utf8')), gid = id => LJ.grupos.find(x => x.id === id);
  const vg0 = await p.evaluate(() => { const I = estadoAct(); return { parte: I.pa && I.pa.parte, modo: I.modo, txt: I.lineas.join('\n') }; });
  const vg = { parte: vg0.parte, modo: vg0.modo, pt: LJ.cabezas_piso.concat(LJ.cabezas_techo).map(id => { const g = gid(id); return [id, vg0.txt.includes((g.direccion - 1 + g.canales.pan) + ':' + LJ.posiciones[id].guitarrista.pan)]; }) };
  vg.pt.forEach(x => x[2] = x[1]);
  revisa('en el salón las cabezas van a los músicos (escena con su posición «guitarrista»: izquierdas al guitarrista, derechas al bajista en espejo)', /músicos/.test(vg.parte || '') && vg.modo === 'guitarrista' && vg.pt.every(x => x[2]), JSON.stringify(vg));
  const red = await p.evaluate(() => { const m = SHOW.conParte(SHOW.ORDEN[1], { p: 'redoble', parte: 'Redoble' }), L = SHOW.lineasDe(m); return { red: L.some(l => /show-redoble/.test(l)), cab: L.some(l => /show-cabredoble/.test(l)), est: L.filter(l => /api\/set/.test(l)).length }; });
  revisa('la luz del Redoble: persecución que sube en perimetrales y laterales y las cabezas con un golpe por tiempo, sin estrobo', red.red && red.cab, JSON.stringify(red));
  const pan = fs.readFileSync(path.join(__dirname, '..', 'panel', 'panel.html'), 'utf8');
  revisa('el panel del show tiene los 3 a mano (Redoble, Intro suave, Cabezas a los músicos) y «Músicos» en Ajustar cabezas', /id="vRed"/.test(pan) && /id="vSua"/.test(pan) && /id="vGui"[^>]*>Cabezas a los músicos/.test(pan) && /data-aj="guitarrista"/.test(pan));
  // celular de pie
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
  const cel = await p.evaluate(() => ({ ancho: document.documentElement.scrollWidth, botones: [...document.querySelectorAll('.mkb-parte,.mkb-ctl button,.mkb-m')].map(x => x.getBoundingClientRect()).filter(r => r.width).map(r => Math.min(r.width, r.height)) }));
  revisa('en el celular cabe sin moverse de lado y los botones son de buen tamaño para el dedo (≥ 44 px)', cel.ancho <= 392 && cel.botones.every(v => v >= 44), 'ancho ' + cel.ancho + ', menor botón ' + Math.min(...cel.botones).toFixed(0));
  await p.screenshot({ path: path.join(tmp, 'celular.png'), fullPage: false });
  await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(EV, 'botonera.png') });
  // pistas finales (7 dic): marcas viejas de este aparato (audio del ensayo) en una pista final no se usan; las nuevas si quedan
  await p.evaluate(() => { localStorage.setItem('krb-marcas', JSON.stringify({ mix1: [{ cancion: 1, compas: 3, tiempo: 1, segundo: 4.5, parte: 'coro' }] })); localStorage.removeItem('krb-marcas-marco'); });
  await p.reload(); await p.waitForTimeout(800); await p.selectOption('#mkPista', 'mix1'); await p.waitForTimeout(200);
  const viejas = await p.evaluate(() => [document.querySelectorAll('.mkb-m').length, !!SHOW.PISTAS.find(x => x.id === 'mix1').final]);
  revisa('marcas viejas del ensayo guardadas en el aparato no se aplican a la pista final', viejas[0] === 0 || !viejas[1], viejas[0] + ' marcas en la lista' + (viejas[1] ? '' : ' (mix1 no es pista final)'));
  revisa('sin errores en la página', !errs.length, errs.slice(0, 3).join(' | '));
  filas.push('', `${n - fallas} de ${n} revisiones OK`); console.log(filas.slice(-1)[0]); console.log('capturas: ' + tmp);
  try { fs.writeFileSync(path.join(EV, 'resultado-botonera.txt'), filas.join('\n') + '\n'); } catch (e) {}
  await b.close(); process.exit(fallas ? 1 : 0);
})().catch(e => { console.log('FALLA la prueba corrió: ' + e.stack); process.exit(1); });
