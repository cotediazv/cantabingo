// PRUEBA de los ciclos del Show (consejo, 28 dic): el Automático cambia de escena en el borde de una frase de 32 tiempos, así que
// lo más llamativo de cada programa tiene que caer dentro de esos 32 tiempos, también después del freno del Dell (MinPaso 0,35 s
// fuera del estrobo; MinPasoX2 0,172 s en el parpadeo). A 90, 100 y 128 BPM revisa:
//   - Show fuerte (Rítmico y Muy intenso): el ciclo del parpadeo dura 32 tiempos y el parpadeo (pared apagada) aparece en él;
//   - Jugado, en Show suave a Show fuerte: la frase dura 32 tiempos y la ráfaga (pared de abajo apagada) aparece en ella.
// Uso: node prueba-ciclos.js <url de ipad.html servida>   (ej. http://127.0.0.2:8791/ipad.html)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.argv[2] + '?demo=1&dj'); await p.waitForTimeout(4000);
  const R = await p.evaluate(() => {
    const out = [], G = DJ_ESCENAS[gamaIdx('Fuego')], ab = djAbajo(), dimAb = ab.map(id => { const g = grupo(id); return g.direccion - 1 + g.canales.dimmer; });
    const apagada = paso => dimAb.some(c => paso[c] === 0);
    for (const bpm of [90, 100, 128]) {
      djEstado.bpm = bpm; const golpe = 60 / bpm;
      for (const prog of ['ritmo', 'intenso', 'jugado']) for (const n of (prog === 'jugado' ? [3, 4, 5, 6] : [6])) {
        djEstado.prog = prog; djEstado.nivel = n;
        const c = djCapas(G).find(x => x.id === (prog === 'jugado' ? 'dj-col' : 'dj-pared-x2'));
        if (!c) { out.push([false, `${prog} nivel ${n} a ${bpm} BPM: no tiene su capa`]); continue; }
        const x2 = /-x2$/.test(c.id), min = x2 ? 0.172 : 0.35, paso = c.ritmo * golpe, m = paso < min ? Math.ceil(min / paso) : 1;
        const tiempos = c.pasos.length * c.ritmo * m, hay = c.pasos.some(apagada);
        if (prog === 'jugado' && n >= 4) {   // en la calma las mini alternan colores (investigador, 28 dic)
          const g = grupo(djMini()[0]), chs = Object.values(g.canales || {}).map(o => g.direccion - 1 + o);
          const calma = c.pasos.slice(0, Math.round((32 - [4, 8, 8, 12][n - 3]) / c.ritmo)), cols = new Set(calma.map(p => chs.map(ch => p[ch]).join('/')));
          out.push([cols.size >= 2, `jugado nivel ${n} a ${bpm} BPM: las mini alternan ${cols.size} colores en la calma (deben ser 2 o más)`]); }
        out.push([Math.abs(tiempos - 32) < 0.01 && hay, `${prog} nivel ${n} a ${bpm} BPM: ciclo de ${tiempos} tiempos (debe ser 32), ${prog === 'jugado' ? 'ráfaga' : 'parpadeo'} ${hay ? 'sí' : 'NO'}`]);
      }
    }
    return out;
  });
  let f = 0; R.forEach(([ok, t]) => { if (!ok) f++; console.log((ok ? 'OK    ' : 'FALLA ') + t); });
  if (errs.length) { f++; console.log('FALLA errores en la página: ' + errs.join(' | ')); }
  console.log(f ? f + ' FALLAS' : 'TODO OK'); await b.close(); process.exit(f ? 1 : 0);
})();
