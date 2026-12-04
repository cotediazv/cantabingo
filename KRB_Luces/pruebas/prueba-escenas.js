// PRUEBA AUTOMÁTICA de las reglas 3 (Previa) y 5 (sin verde) de Cote (4 dic), sobre el panel real (modo muestra).
// Arma cada escena del DJ (los 6 grupos, también las ocultas) y cada momento de los juegos tal como salen al Dell, y revisa
// los valores DMX que irían a las luces. Deja la tabla de todas las escenas en tabla-escenas.html.
// Uso: node prueba-escenas.js <url de ipad.html servida>   (ej. http://127.0.0.2:8791/ipad.html)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.argv[2] + '?demo=1&dj'); await p.waitForTimeout(4000);
  const R = await p.evaluate(() => {
    // colores pedidos por nombre (se anotan al armar cada escena)
    let pedidos = null; const vg = valoresGrupo;
    window.valoresGrupo = function(g, z){ if (pedidos && z && z.color && z.intensidad !== 0) pedidos.add(z.color); return vg.apply(this, arguments); };
    const RGB = conf.grupos.filter(g => g.canales && g.canales.g).map(g => ({ id: g.id, b: g.direccion - 1, c: g.canales }));
    const verdeEn = pasos => { const v = []; pasos.forEach((p, k) => RGB.forEach(g => { const L = n => g.c[n] ? +(p[g.b + g.c[n]] || 0) : 0, w = L('w');
      const r = L('r') + w, gg = L('g') + w, bb = L('b') + w; if (gg >= 100 && gg > 1.5 * Math.max(r, bb)) v.push(g.id + ' paso ' + (k + 1) + ' (r' + r + ' g' + gg + ' b' + bb + ')'); })); return v; };
    const golpe = 60 / 120;
    const cabs = djCabezas(), posK = new Set(); cabs.forEach(id => { const g = grupo(id), ch = g.canales || {}, bb = g.direccion - 1; [ch.pan, ch.tilt].filter(Boolean).forEach(x => posK.add(String(bb + x))); });
    const filas = [];
    DJ_ESCENAS.forEach((e, i) => {
      djEstado.nivel = 2; pedidos = new Set(); let capas = djCapas(e); const cols = [...pedidos]; pedidos = null;
      const verde = [].concat(...capas.map(c => verdeEn(c.pasos)));
      const vel = capas.filter(c => c.pasos.length > 1).map(c => ({ id: c.id.replace('dj-', ''), t: c.seg != null && c.seg > 0 ? c.seg : c.ritmo * golpe, porTiempo: c.seg != null && c.seg > 0, fx: c.fx }));
      const tMin = vel.length ? Math.min(...vel.map(v => v.t)) : null;
      // destello = paso de menos de 0,3 s sin fundido en que alguna luz se apaga y se prende
      const destello = capas.some(c => { const t = c.seg != null && c.seg > 0 ? c.seg : c.ritmo * golpe; if (c.pasos.length < 2 || t >= 0.3 || c.fx >= 0.3) return false;
        return c.pasos.some((pp, k) => { const q = c.pasos[(k + 1) % c.pasos.length]; return Object.keys(pp).some(ch => (+pp[ch] > 0) !== (+(q[ch] || 0) > 0)); }); });
      const cabFuera = capas.filter(c => c.id !== 'dj-escenario' && c.pasos.some(pp => Object.keys(pp).some(k => posK.has(k)))).map(c => c.id);
      filas.push({ i, grupo: e.grupo, n: e.n, oculta: !!e.oculta, colores: cols, efectos: capas.map(c => c.id.replace('dj-', '')), vel, tMin, destello, verde, cabFuera });
    });
    const tCapa = c => c.seg != null && c.seg > 0 ? c.seg : c.ritmo * golpe;
    const destelloEn = capas => capas.some(c => { const t = tCapa(c); if (c.pasos.length < 2 || t >= 0.3 || c.fx >= 0.3) return false;
      return c.pasos.some((pp, k) => { const q = c.pasos[(k + 1) % c.pasos.length]; return Object.keys(pp).some(ch => (+pp[ch] > 0) !== (+(q[ch] || 0) > 0)); }); });
    const frenteK = new Set(Object.keys(pasoColor({ frontales: 'blanco_calido', ...grupos(djCab12(), 'blanco_calido') })));
    // brillo real de cada equipo en un paso: (r+g+b+w) × dimmer/255 (los que tienen dimmer pleno, solo los colores)
    const esFrente = new Set(['frontales', ...djCab12()]), eqs = conf.grupos.map(g => { const ch = g.canales || {}, bb = g.direccion - 1;
      return { frente: esFrente.has(g.id), col: ['r', 'g', 'b', 'w'].filter(c => ch[c]).map(c => String(bb + ch[c])), dim: ch.dimmer && !g.dimmer_pleno ? String(bb + ch.dimmer) : null }; });
    const luz = (pp, frente) => eqs.filter(q => q.frente === frente && q.col.some(k => pp[k] != null)).reduce((a, q) => a + q.col.reduce((x, k) => x + +(pp[k] || 0), 0) * (q.dim ? +(pp[q.dim] != null ? pp[q.dim] : 255) / 255 : 1), 0);
    const suma = (capas, frente) => capas.reduce((a, c) => a + c.pasos.reduce((b, pp) => b + luz(pp, frente), 0) / c.pasos.length, 0);
    const niveles = NIVELES.map((nom, k) => { djEstado.nivel = k; const rapidas = [], destellos = [], lentasMal = []; let atras = 0, frente = 0;
      DJ_ESCENAS.forEach(e => { const capas = djCapas(e);
        capas.filter(c => c.pasos.length > 1).forEach(c => { if (tCapa(c) < golpe - 1e-6) rapidas.push(e.grupo + ' · ' + e.n + ' ' + c.id + ' ' + tCapa(c).toFixed(2) + ' s');
          if (c.ritmo > 0 && c.ritmo < NIV_GOLPES[k]) lentasMal.push(e.n + ' ' + c.id); });
        if (destelloEn(capas)) destellos.push(e.grupo + ' · ' + e.n);
        if (e.grupo !== 'Standby') { atras += suma(capas, false); frente += suma(capas, true); } });
      return { nom, rapidas, destellos, lentasMal, atras: Math.round(atras), frente: Math.round(frente) }; });
    djEstado.nivel = 2;
    // Previa: combinaciones de ~30 s con fundido lento, distintas y sin repetir seguidas
    const previa = DJ_ESCENAS.filter(e => e.grupo === 'Previa').map(e => { const col = djCapas(e).find(c => c.id === 'dj-col'); const ks = col.pasos.map(pp => JSON.stringify(pp));
      return { n: e.n, seg: col.seg, fx: col.fx, pasos: col.pasos.length, distintas: new Set(ks).size, seguidas: ks.some((x, j) => x === ks[(j + 1) % ks.length]) }; });
    // Show y Animado: el frente fijo (una sola capa con un paso) y la cabeza 3 sin moverse al público
    const c3 = djCabezas().filter(id => !djCab12().includes(id)), p3 = new Set(); c3.forEach(id => { const g = grupo(id), ch = g.canales, bb = g.direccion - 1; [ch.pan, ch.tilt].filter(Boolean).forEach(x => p3.add(String(bb + x))); });
    const show = DJ_ESCENAS.filter(e => ['Show', 'Animado'].includes(e.grupo)).map(e => { const capas = djCapas(e);
      const conFrente = capas.filter(c => c.pasos.some(pp => Object.keys(pp).some(k => frenteK.has(k))));
      const pos3 = new Set(); capas.forEach(c => c.pasos.forEach(pp => pos3.add([...p3].map(k => pp[k]).join(','))));
      return { n: e.grupo + ' · ' + e.n, frenteFijo: conFrente.length === 1 && conFrente[0].pasos.length === 1, cab3: [...pos3].filter(x => x.replace(/,/g, '') !== '').length <= 1 }; });
    // Fiesta: las cabezas apuntan a la tarima (dentro de lo que dan los puntos del escenario)
    const rango = {}; djCabezas().forEach(id => { const g = grupo(id), ch = g.canales, bb = g.direccion - 1; const r = { pan: [255, 0], tilt: [255, 0], kp: String(bb + ch.pan), kt: String(bb + ch.tilt) };
      for (let j = 0; j < 400; j++){ const z = apuntarCabeza(id, PUNTOS.pista()); r.pan = [Math.min(r.pan[0], z.pan), Math.max(r.pan[1], z.pan)]; r.tilt = [Math.min(r.tilt[0], z.tilt), Math.max(r.tilt[1], z.tilt)]; }
      rango[id] = r; });
    const fk = new Set(Object.keys(pasoColor({ frontales: 'blanco' }))), fkCol = conf.grupos.filter(g => g.id === 'frontales').flatMap(g => ['r', 'g', 'b'].filter(c => g.canales[c]).map(c => ({ c, k: String(g.direccion - 1 + g.canales[c]) })));
    const frenteSinColor = []; DJ_ESCENAS.filter(e => e.grupo === 'Fiesta' || e.grupo === 'Locura').forEach(e => { const cs = djCapas(e).filter(c => c.pasos.some(pp => Object.keys(pp).some(k => fk.has(k))));
      const ok = cs.length === 1 && cs[0].pasos.length > 1 && cs[0].pasos.every(pp => { const v = {}; fkCol.forEach(x => v[x.c] = +(pp[x.k] || 0)); return !(v.r > 200 && v.g > 200 && v.b > 200) && v.g <= Math.max(v.r, v.b); });
      if (!ok) frenteSinColor.push(e.n); });
    const fiestaFuera = []; DJ_ESCENAS.filter(e => e.grupo === 'Fiesta' || e.grupo === 'Locura').forEach(e => djCapas(e).forEach(c => c.pasos.forEach(pp => Object.values(rango).forEach(r => {
      if (pp[r.kp] != null && (pp[r.kp] < r.pan[0] - 4 || pp[r.kp] > r.pan[1] + 4 || pp[r.kt] < r.tilt[0] - 4 || pp[r.kt] > r.tilt[1] + 4)) fiestaFuera.push(e.n + ' ' + c.id + ' pan ' + pp[r.kp] + ' tilt ' + pp[r.kt]); }))));
    // Show: la pared nunca se apaga (en ningún paso ni nivel); sin parpadeos: todo cambio con fundido
    const paredG = conf.grupos.filter(g => djPared().includes(g.id) || djPared().includes(g.igual_que)).map(g => { const ch = g.canales || {}, b = g.direccion - 1;
      return { col: ['r', 'g', 'b', 'w'].filter(x => ch[x]).map(x => String(b + ch[x])), dim: ch.dimmer && !g.dimmer_pleno ? String(b + ch.dimmer) : null }; });
    const paredApagada = [], sinFundido = [];
    NIVELES.forEach((nom, k) => { djEstado.nivel = k; DJ_ESCENAS.forEach(e => { const capas = djCapas(e);
      if (e.grupo === 'Show') capas.forEach(c => c.pasos.forEach((pp, j) => paredG.forEach(g => { if (!g.col.some(x => pp[x] != null)) return;
        const luz = (g.dim ? (pp[g.dim] != null ? +pp[g.dim] : 255) : 255) * Math.max(...g.col.map(x => +pp[x] || 0)); if (luz <= 0) paredApagada.push(nom + ' · ' + e.n + ' ' + c.id + ' paso ' + (j + 1)); })));
      if (['Show', 'Animado', 'Fiesta', 'Locura'].includes(e.grupo)) capas.filter(c => c.pasos.length > 1 && (c.fx || 0) < 0.5).forEach(c => sinFundido.push(nom + ' · ' + e.grupo + ' · ' + e.n + ' ' + c.id)); }); });
    djEstado.nivel = 2;
    const nombresEstrobo = DJ_ESCENAS.filter(e => /estrob/i.test(e.n)).map(e => e.grupo + ' · ' + e.n);
    const brilloFrente = canalesIntensidad().filter(c => [...frenteK].map(Number).includes(c));
    const momentos = todosMomentos().map(m => { pedidos = new Set(); const L = compilarMomento(m); const cols = [...pedidos]; pedidos = null;
      const pasos = []; L.forEach(l => { const q = l.indexOf('?'); if (q < 0) return; const u = new URLSearchParams(l.slice(q + 1));
        if (l.startsWith('/api/set')) { const o = {}; (u.get('d') || '').split(',').forEach(x => { const [a, v] = x.split(':'); o[+a] = +v; }); pasos.push(o); }
        if (l.startsWith('/api/efecto') && u.get('pasos')) u.get('pasos').split('|').forEach(s => { const o = {}; s.split(',').forEach(x => { const [a, v] = x.split(':'); o[+a] = +v; }); pasos.push(o); }); });
      return { id: m.id, nombre: m.nombre, colores: cols, verde: verdeEn(pasos) }; });
    // Automático de Previa: solo escenas de Previa (y nunca ocultas), con cualquier fuerza de la música
    const auto = {}; const prev = DJ_ESCENAS.findIndex(e => e.grupo === 'Previa'); djEstado.escena = prev;
    NIVELES.forEach((nom, k) => { djEstado.nivel = k; auto[nom] = djGrupo().map(i => DJ_ESCENAS[i].grupo + (DJ_ESCENAS[i].oculta ? ' (oculta)' : '')); }); djEstado.nivel = 2;
    // la fuerza de la música (volumen) ya no cambia lo que elige el Automático
    djEstado.escena = DJ_ESCENAS.findIndex(e => e.grupo === 'Show'); const porMusica = ['', 'suave', 'fuerte'].map(cl => { djEstado.clase = cl; return djGrupo().join(); }); djEstado.clase = ''; djEstado.escena = prev;
    // posiciones de las cabezas 1 y 2 en la Previa: cerca de la cara de quien canta
    const cara = djPosEsc(), lejos = [];
    DJ_ESCENAS.filter(e => e.grupo === 'Previa').forEach(e => { const esc = djCapas(e).find(c => c.id === 'dj-escenario');
      esc.pasos.forEach(pp => djCab12().forEach(id => { const g = grupo(id), bb = g.direccion - 1, pan = pp[bb + g.canales.pan], tilt = pp[bb + g.canales.tilt];
        if (Math.abs(pan - Math.round(cara[id].pan)) > 4 || Math.abs(tilt - Math.round(cara[id].tilt)) > 3) lejos.push(e.n + ' ' + id + ' pan ' + pan + ' tilt ' + tilt); })); });
    return { filas, momentos, auto, lejos, niveles, paredApagada, sinFundido, nombresEstrobo, brilloFrente, previa, showF: show, fiestaFuera, frenteSinColor, porMusica, show: typeof SHOW_DEL_DIA_ON !== 'undefined' ? SHOW_DEL_DIA_ON : null, ocultasShow: DJ_ESCENAS.filter(e => e.grupo === 'Show del día').length };
  });
  let n = 0, f = 0; const out = []; const rev = (r, q, c, d) => { n++; if (!c) f++; const l = `${c ? 'OK   ' : 'FALLA'} [${r}] ${q}${d ? ' — ' + d : ''}`; out.push(l); console.log(l); };
  const prev = R.filas.filter(x => x.grupo === 'Previa');
  rev('R3', `Previa: ${prev.length} escenas, ninguna con destellos ni estroboscópica`, prev.every(x => !x.destello));
  rev('R3', 'Previa: todo va por tiempo (no se acelera con la música), cada paso dura 5 s o más y con fundido', prev.every(x => x.vel.every(v => v.porTiempo && v.t >= 5 && v.fx > 0)), prev.filter(x => !x.vel.every(v => v.porTiempo && v.t >= 5 && v.fx > 0)).map(x => x.n).join(', '));
  rev('R6', 'Previa: cada combinación de colores se queda 30 s y pasa a la siguiente con un fundido de 6 s', R.previa.every(x => x.seg === 30 && Math.abs(x.fx * x.seg - 6) < 0.01), R.previa.map(x => x.n + ' ' + x.seg + ' s').join(', '));
  rev('R6', 'Previa: al menos 8 combinaciones distintas (4 minutos o más sin repetir) y nunca dos iguales seguidas', R.previa.every(x => x.distintas >= 8 && !x.seguidas), R.previa.map(x => x.n + ' ' + x.distintas + (x.seguidas ? ' (seguidas)' : '')).join(', '));
  rev('R3', 'Previa: da la vuelta sola (colores y cabezas cambian en ciclo)', prev.every(x => x.vel.some(v => v.id === 'col') && x.vel.some(v => v.id === 'escenario')));
  rev('R3', 'Previa: las cabezas grandes solo se mueven en el escenario (ninguna otra capa las mueve)', prev.every(x => !x.cabFuera.length), prev.filter(x => x.cabFuera.length).map(x => x.n + ': ' + x.cabFuera).join('; '));
  rev('R3', 'Previa: cabezas 1 y 2 siempre a la cara de quien canta (vaivén de ±3 en pan y ±2 en tilt)', !R.lejos.length, R.lejos.slice(0, 5).join('; '));
  rev('R3', 'Previa: sin escenas de fiesta: el Automático de Previa solo elige escenas de Previa (en los 7 niveles)', Object.values(R.auto).every(l => l.length && l.every(g => g === 'Previa')), JSON.stringify(R.auto));
  R.niveles.forEach(v => {
    rev('R12', `nivel ${v.nom}: ninguna escena cambia más rápido que la música (como mínimo un golpe por cambio)`, !v.rapidas.length, v.rapidas.slice(0, 4).join('; '));
    rev('R12', `nivel ${v.nom}: lo que va al ritmo cambia como mínimo cada ${['16', '8', '4', '2', '2', '1', '1'][R.niveles.indexOf(v)]} golpes`, !v.lentasMal.length, v.lentasMal.slice(0, 4).join('; '));
    rev('R8', `nivel ${v.nom}: ninguna escena hace estrobo ni destellos sola`, !v.destellos.length, v.destellos.slice(0, 4).join('; ')); });
  const nv = R.niveles; rev('R7', 'el nivel cambia la escena: atrás más tenue en los niveles bajos y el frente igual en todos', nv.every((v, k) => !k || v.atras >= 0.98 * nv[k - 1].atras) && nv[0].atras < nv[4].atras * 0.5 && nv.every(v => Math.abs(v.frente - nv[0].frente) <= 0.02 * nv[0].frente), nv.map(v => v.nom + ' atrás ' + v.atras + ' frente ' + v.frente).join(' · '));
  rev('R7', 'la intensidad no cambia sola: el volumen de la música no cambia las escenas que elige el Automático', new Set(R.porMusica).size === 1);
  rev('R10', 'Show y Animado: el frente fijo y claro (frontales y cabezas 1 y 2 en una sola luz quieta, sin destellos)', R.showF.every(x => x.frenteFijo), R.showF.filter(x => !x.frenteFijo).map(x => x.n).join(', '));
  rev('R10', 'Show y Animado: la cabeza 3 no se va al público (queda quieta mirando la tarima)', R.showF.every(x => x.cab3), R.showF.filter(x => !x.cab3).map(x => x.n).join(', '));
  rev('R10', 'Show: la pared nunca se apaga (en los 7 niveles): donde parpadeaba, queda tenue con su color', !R.paredApagada.length, R.paredApagada.slice(0, 4).join('; '));
  rev('R6', 'Show, Animado, Fiesta y Locura: ningún cambio seco, todo con fundido (en los 7 niveles)', !R.sinFundido.length, R.sinFundido.slice(0, 4).join('; '));
  rev('R8', 'ninguna escena se llama «Estrobo» (la estroboscópica es solo su botón)', !R.nombresEstrobo.length, R.nombresEstrobo.join(', '));
  rev('R10', 'el Brillo general no baja el frente (frontales y cabezas 1 y 2)', !R.brilloFrente.length, R.brilloFrente.join(','));
  rev('P8', 'Fiesta y Locura (pista de baile): las cabezas grandes recorren la pista, nunca el resto del salón ni el techo', !R.fiestaFuera.length, R.fiestaFuera.slice(0, 4).join('; '));
  rev('P8', 'Fiesta y Locura: el frente va con los colores de la escena (cambia, sin blanco y sin verde)', !R.frenteSinColor.length, R.frenteSinColor.slice(0, 6).join(', '));
  rev('R1', 'el Show del día está apagado y sus escenas no existen', R.show === false && R.ocultasShow === 0);
  const conVerde = R.filas.filter(x => x.verde.length || x.colores.some(c => c === 'verde' || c === 'lima'));
  rev('R5', `ninguna de las ${R.filas.length} escenas del DJ pide verde o lima ni manda luz verde a las luces`, !conVerde.length, conVerde.map(x => x.grupo + ' · ' + x.n + ': ' + x.verde.slice(0, 2).join(', ') + ' ' + x.colores.filter(c => c === 'verde' || c === 'lima')).join('; '));
  const momVerde = R.momentos.filter(m => m.verde.length || m.colores.some(c => c === 'verde' || c === 'lima'));
  rev('R5', `ninguno de los ${R.momentos.length} momentos de los juegos manda verde`, !momVerde.length, momVerde.map(m => m.id + ': ' + m.verde.slice(0, 2).join(', ')).join('; '));
  rev('—', 'sin errores en el panel', !errs.length, errs.join(' | '));
  // tabla
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const filasHtml = R.filas.map(x => `<tr${x.oculta ? ' class=oc' : ''}><td>${x.i}</td><td>${esc(x.grupo)}</td><td>${esc(x.n)}${x.oculta ? ' <small>(oculta: no tiene botón)</small>' : ''}</td><td>${x.colores.map(esc).join(', ')}</td><td>${x.efectos.map(esc).join(', ')}</td><td>${x.vel.map(v => esc(v.id) + ' ' + v.t.toFixed(1) + ' s' + (v.porTiempo ? '' : ' (al ritmo)') + (v.fx ? ' · fundido ' + Math.round(v.fx * 100) + '%' : ' · sin fundido')).join('<br>')}</td><td>${x.destello ? 'sí' : 'no'}</td><td>${x.verde.length ? 'SÍ' : 'no'}</td></tr>`).join('\n');
  const momHtml = R.momentos.map(m => `<tr><td>${esc(m.id)}</td><td>${esc(m.nombre)}</td><td>${m.colores.map(esc).join(', ')}</td><td>${m.verde.length ? 'SÍ' : 'no'}</td></tr>`).join('\n');
  fs.writeFileSync(path.join(__dirname, 'tabla-escenas.html'), `<!doctype html><meta charset=utf-8><title>Escenas de luces</title><style>body{font:14px system-ui;margin:16px;background:#fff;color:#111}table{border-collapse:collapse;width:100%;margin-bottom:24px}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top;text-align:left}th{background:#eee}.oc{color:#888}</style>
<h1>Escenas de luces: colores, efectos y velocidad</h1><p>Velocidad: lo que dura cada paso (al ritmo, a 120 BPM). Destellos: algún paso de menos de 0,3 s sin fundido que apaga y prende luces. Verde: alguna luz con verde dominante en los valores DMX.</p>
<pre>${out.map(esc).join('\n')}</pre><h2>Escenas del DJ (${R.filas.length})</h2><table><tr><th>#</th><th>Grupo</th><th>Escena</th><th>Colores</th><th>Efectos (capas)</th><th>Velocidad</th><th>Destellos</th><th>Verde</th></tr>${filasHtml}</table>
<h2>Momentos de los juegos (${R.momentos.length})</h2><table><tr><th>id</th><th>Momento</th><th>Colores</th><th>Verde</th></tr>${momHtml}</table>`);
  fs.writeFileSync(path.join(__dirname, 'resultado-escenas.txt'), out.join('\n') + `\n\n${n - f} de ${n} revisiones OK\n`);
  console.log(`\n${n - f} de ${n} revisiones OK${f ? ' — ' + f + ' FALLAS' : ''}`); await b.close(); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
