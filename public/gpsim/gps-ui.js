// /gps: el Grand Prix nuevo de prueba desde el celular (pedido de Cote por Code 0, 22 dic). Servidor: gp-prueba.js.
// #/gps = el celular del piloto (el mismo del juego: carrera-ui.js de public/gpsim), con una barra arriba: la etapa,
// «⏭ Siguiente» para apurar, y los enlaces al tablero y al GC de esta misma carrera; al final, «🔁 Otra carrera».
// En el podio, en la pantalla misma, «🔁 VOLVER A JUGAR» (Cote, 22 dic: «Que uno pueda volver a jugar el juego»): otra
// carrera al tiro, directo a la parrilla (/gps/api/gps/revancha); debajo, chico, «Desde el principio» (= «Otra carrera»).
// #/gps-tablero y #/gps-gc = el tablero y el GC de esta carrera de prueba (las mismas vistas del juego).
(() => {
  const ETAPA = {
    nada: 'Preparando…', preparando: 'Preparando…',
    config: '1 · Configura tu celular: activa el volante',
    practica: '2 · Reconocimiento (práctica libre)',
    trasPractica: '2 · Reconocimiento terminado',
    clas: '3 · Clasificación: vuelta lanzada',
    parrilla: '3 · La parrilla',
    carrera: '4 · Carrera · 3 vueltas',
    final: '🏁 Llegada y podio',
  };
  const bar = (e) => {
    const corre = e.etapa === 'practica' || e.etapa === 'clas' || e.etapa === 'carrera';
    return `<b data-gpse>${esc(ETAPA[e.etapa] || '')}</b>
      ${e.etapa === 'final' ? '<button type="button" class="primary gps-sig" data-gpsotra>🔁 Otra carrera</button>' : e.etapa !== 'carrera' && e.etapa !== 'nada' && e.etapa !== 'preparando' ? '<button type="button" class="primary gps-sig" data-gpssig>⏭ Siguiente</button>' : ''}
      ${corre ? '' : '<a class="btn" href="/gps#/gps-tablero" target="_blank" rel="noopener">📺 Tablero</a><a class="btn" href="/gps#/gps-gc" target="_blank" rel="noopener">🎬 GC</a>'}`;
  };

  views.gps = async () => {
    let e = await api('GET', '/gps/api/gps'); // sin la clave del moderador: 401 → ingreso (ver el estado no pide clave: el piloto sí)
    if (e && e.admin === false) { const er = new Error('Inicia sesión como moderador'); er.status = 401; throw er; }
    if (!e.on) e = await api('POST', '/gps/api/gps/start');
    document.body.dataset.view = 'jugar'; document.body.dataset.venue = e.venue || 'kennedy';
    document.documentElement.classList.add('cel-fija', 'gps-on');
    app.innerHTML = '<div class="gps-bar" id="gpsbar"></div><div class="pvote pcarrera" id="pcarrera"></div>'
      + '<div class="gps-fin" id="gpsfin" hidden><button type="button" class="gps-otra-si" data-gpsrev>🔁 VOLVER A JUGAR</button><button type="button" class="gps-desde" data-gpsotra>Desde el principio</button></div>';
    const barEl = $('#gpsbar'); const finEl = $('#gpsfin');
    let rev = ''; let shown = ''; let alive = true; let busy = false; let finAt = 0; let armando = false; let vez = 0;
    // al final, después de ver la llegada y el podio, sale de la pantalla completa solo si lo que está a pantalla completa
    // tapa «🔁 VOLVER A JUGAR» (el video de la vista a bordo); con la página entera a pantalla completa el botón ya se ve y se toca
    const tapa = () => { const v = document.querySelector('video'); const fe = document.fullscreenElement || document.webkitFullscreenElement; return !!((v && v.webkitDisplayingFullscreen) || (fe && !fe.contains(finEl))); };
    const salir = () => { if (!tapa()) return; try { const v = document.querySelector('video'); if (v && v.webkitDisplayingFullscreen && v.webkitExitFullscreen) v.webkitExitFullscreen(); else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen(); } catch (err) { /* sigue */ } };
    // (ronda 7, celular acostado: con el botón a la vista, la página deja abajo su alto (--gps-fin-h) para que el botón no tape
    // la tarjeta del podio ni «Tu mejor vuelta»; gps.css)
    const finAlto = () => { const de = document.documentElement; de.classList.toggle('gps-fin-on', !finEl.hidden); if (!finEl.hidden) de.style.setProperty('--gps-fin-h', `${finEl.offsetHeight}px`); };
    const paintBar = () => { const h = bar(e); if (h !== shown) { shown = h; barEl.innerHTML = h; } barEl.className = `gps-bar gps-${e.etapa}`; finEl.hidden = e.etapa !== 'final' || armando; document.documentElement.style.setProperty('--gps-bar-h', `${barEl.offsetHeight}px`); finAlto(); }; // (ronda 7: el alto real de la barra, para que nada quede bajo ella; gps.css)
    // ronda 8 (Cote, 23 dic: «Un retrovisor que esté arriba, pero pegado al borde»): con la página entera a pantalla completa
    // (sin el video), mientras se maneja la barra de etapa no queda encima de la vista a bordo (tapaba el borde de arriba del
    // espejo); con el video a pantalla completa ya no se ve. gps.css: html.gps-fs
    const fsMira = () => { const fe = document.fullscreenElement || document.webkitFullscreenElement; document.documentElement.classList.toggle('gps-fs', !!(alive && fe && fe.contains(barEl))); };
    document.addEventListener('fullscreenchange', fsMira); document.addEventListener('webkitfullscreenchange', fsMira);
    const tick = async () => {
      if (busy || !alive) return; busy = true; const v0 = vez;
      const x = await api('GET', '/gps/api/gps').catch(() => null); busy = false;
      if (!x || !alive || armando || v0 !== vez) return; // (una lectura de antes de «Volver a jugar» no vuelve a mostrar el podio)
      e = x; paintBar();
      if (e.etapa !== 'final') finAt = 0; else if (!finAt) finAt = Date.now(); else if (finAt > 1 && Date.now() - finAt > 8000) { finAt = 1; salir(); }
      if (x.rev !== rev) { rev = x.rev; window.phoneCarrera.draw(e.sid, e.token); } // como la sala: sin rehacer (la vista a bordo sigue a pantalla completa)
    };
    paintBar(); window.phoneCarrera.reset(); rev = e.rev; window.phoneCarrera.draw(e.sid, e.token);
    const t1 = setInterval(tick, 800);
    const t2 = setInterval(() => window.phoneCarrera.poll(e.sid, e.token), 5000);
    // otra carrera en la misma pantalla, sin recargar: se sueltan los relojes, el volante y el sonido de la anterior (la vista
    // 3D a bordo es una sola y se vuelve a usar) y se dibuja de nuevo
    const limpia = () => {
      window.phoneCarrera.stop(); window.phoneCarrera.reset(); finAt = 0;
      try { if (window.GPSonido && typeof window.GPSonido.reset === 'function') window.GPSonido.reset(); } catch (err) { /* sin sonido */ }
    };
    const onClick = async (ev) => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      const revancha = b.hasAttribute('data-gpsrev'); const otra = b.hasAttribute('data-gpsotra');
      b.disabled = true; vez += 1; if (revancha || otra) { armando = true; finEl.hidden = true; finAlto(); }
      try {
        if (revancha) { limpia(); e = await api('POST', '/gps/api/gps/revancha'); toast('¡Otra carrera! A la parrilla'); } else if (otra) { limpia(); e = await api('POST', '/gps/api/gps/otra'); toast('Otra carrera: parte la configuración'); } else if (b.hasAttribute('data-gpssig')) e = await api('POST', '/gps/api/gps/siguiente');
      } catch (err) { fail(err); } finally { b.disabled = false; armando = false; }
      if (!alive) return;
      paintBar(); rev = e.rev || ''; window.phoneCarrera.draw(e.sid, e.token); tick();
    };
    barEl.onclick = onClick; finEl.onclick = onClick;
    return () => { document.removeEventListener('fullscreenchange', fsMira); document.removeEventListener('webkitfullscreenchange', fsMira); document.documentElement.classList.remove('gps-fs'); document.documentElement.style.removeProperty('--gps-bar-h'); alive = false; clearInterval(t1); clearInterval(t2); window.phoneCarrera.stop(); document.documentElement.classList.remove('cel-fija', 'gps-on', 'gps-fin-on'); };
  };

  // «▶ INICIAR CARRERA DE PRUEBA» en el tablero y el GC (Cote, 22 dic): una carrera con los 5 autos manejados por bots, para
  // verla desde arriba. En una esquina; se oculta durante la carrera (el GC va en OBS). Al final, «🔁 OTRA».
  const gpsDemoBtn = (gc) => {
    const el = document.createElement('div'); el.className = `gps-demo${gc ? ' gps-demo-gc' : ''}`; document.body.appendChild(el);
    let alive = true; let busy = false; let shown = '';
    const paint = (e) => {
      const corre = e && (e.etapa === 'carrera' || e.etapa === 'practica' || e.etapa === 'clas');
      const h = !e || !e.admin || corre || busy ? '' : // sin sesión de moderador, solo se mira (sin botón)
        e.demo && e.etapa === 'final' ? '<button type="button" class="primary" data-gpsdemo>🔁 OTRA</button>' : '<button type="button" class="primary" data-gpsdemo>▶ INICIAR CARRERA DE PRUEBA</button>';
      if (h !== shown) { shown = h; el.innerHTML = h; }
      el.style.display = h ? '' : 'none';
    };
    const tick = async () => { if (!alive) return; const e = await api('GET', '/gps/api/gps').catch(() => null); if (alive) paint(e); };
    el.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b || busy) return;
      busy = true; paint(null);
      try { await api('POST', '/gps/api/gps/demo'); } catch (err) { fail(err); } finally { busy = false; tick(); }
    };
    tick(); const t = setInterval(tick, 1000);
    return () => { alive = false; clearInterval(t); el.remove(); };
  };

  // El tablero y el GC de esta carrera de prueba (las mismas vistas del juego, leyendo /gps)
  // Si el tablero se abre en un celular (Cote, 22 dic: en su iPhone el enlace del piloto caía en la pestaña del tablero),
  // avisa y ofrece ir al piloto en vez de mostrar el tablero
  let gpsAquiMem = false; const gpsAquiOk = () => { if (gpsAquiMem) return true; try { return sessionStorage.getItem('gpsTableroAqui') === '1'; } catch (e) { return false; } };
  // dentro de un iframe (la tele de Cote: /tv, «Pantalla Cote») nunca es el celular: sin aviso (Code 0, 22 dic)
  const enIframe = () => { try { return window.self !== window.top; } catch (e) { return true; } };
  const enCelular = () => !enIframe() && Math.min(window.innerWidth, window.innerHeight) < 600 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  // El tablero y el GC no suenan nunca (Cote, 22 dic: «En el GC hay ruido, hay sonido. No debería haber sonido.»): el
  // sonido va solo en el celular del piloto. Mientras se ve el tablero o el GC no existe AudioContext (nadie lo puede
  // crear: el motor, los chirridos, los golpes, los efectos del tablero) ni la voz; al salir de la vista vuelve todo.
  const gpsSinAudio = () => {
    const A = window.AudioContext; const W = window.webkitAudioContext; let habla = null;
    window.__gpsSinAudio = true;
    try { window.AudioContext = undefined; window.webkitAudioContext = undefined; } catch (e) { /* sigue */ }
    try { if (window.speechSynthesis) { habla = window.speechSynthesis.speak; window.speechSynthesis.cancel(); window.speechSynthesis.speak = function () {}; } } catch (e) { /* sigue */ }
    try { if (window.GPSonido && window.GPSonido.reset) window.GPSonido.reset(); } catch (e) { /* sigue */ }
    return () => {
      window.__gpsSinAudio = false;
      try { window.AudioContext = A; window.webkitAudioContext = W; } catch (e) { /* sigue */ }
      try { if (habla) window.speechSynthesis.speak = habla; } catch (e) { /* sigue */ }
    };
  };
  window.gpsSinAudio = gpsSinAudio;
  const pantalla = (cls, view) => async () => {
    const conAudio = gpsSinAudio();
    // (Cote, 22 dic: quiere ver la transmisión en su celular) «📺 VER EL TABLERO AQUÍ» lo muestra igual, ajustado a la
    // pantalla; la elección queda en esa pestaña (sessionStorage)
    if (cls === 'full' && enCelular() && !/[?&]tablero=1/.test(location.search) && !gpsAquiOk()) {
      app.innerHTML = '<div class="panel gps-aviso"><h1>📺 Esto es el tablero</h1><p>El tablero va en una pantalla grande. Para manejar, abre el celular del piloto.</p><a class="btn primary" href="/gps#/gps">🏎️ Ir al piloto</a><button type="button" class="btn primary gps-aqui" data-gpsaqui>📺 VER EL TABLERO AQUÍ</button></div>';
      const bt = app.querySelector('[data-gpsaqui]');
      if (bt) bt.addEventListener('click', () => { try { sessionStorage.setItem('gpsTableroAqui', '1'); } catch (e) { /* sigue */ } gpsAquiMem = true; location.href = '/gps?tablero=1#/gps-tablero'; }); // con ?tablero=1: el enlace que queda sirve también en la tele
      return () => { conAudio(); };
    }
    const e = await api('GET', '/gps/api/gps');
    document.body.dataset.venue = e.venue || 'kennedy';
    document.body.classList.add(cls, 'gps-pant'); // gps.css: sin el logo chico de la esquina (quedaba sobre el borde de la pista)
    const stop = await views[view]();
    const dStop = gpsDemoBtn(cls === 'obs');
    return () => { conAudio(); dStop(); if (typeof stop === 'function') stop(); document.body.classList.remove(cls, 'gps-pant', 'cr-on', 'gc-screen'); };
  };
  views['gps-tablero'] = pantalla('full', 'carreraFull');
  views['gps-gc'] = pantalla('obs', 'carreraGC');
})();
