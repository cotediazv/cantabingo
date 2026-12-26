// /gpt: la trivia de carreras en el celular del PÚBLICO (Cote, 26 dic; copia de /gpp). Servidor: gp-trivia.js.
// #/gpt = el celular de una persona del público (el mismo del juego nuevo: public/gptsim/carrera-ui.js), con una barra
// arriba: la etapa, «⏭ Siguiente» para apurar, «🔁 Otra carrera» y el enlace al tablero de esta misma carrera.
// #/gpt-tablero = el tablero de esta carrera de prueba (la misma vista del juego).
(() => {
  const ETAPA = {
    nada: 'Preparando…', preparando: 'Preparando…',
    config: '1 · Los pilotos se preparan',
    practica: '2 · Práctica: ¡responde la trivia!',
    trasPractica: '2 · Práctica terminada',
    clas: '3 · Clasificación: vuelta lanzada',
    parrilla: '3 · La parrilla',
    carrera: '4 · Carrera: ¡responde la trivia!',
    final: '🏁 Llegada y podio',
  };
  const bar = (e) => {
    const sig = e.etapa !== 'carrera' && e.etapa !== 'final' && e.etapa !== 'nada' && e.etapa !== 'preparando';
    return `<b data-gpse>${esc(ETAPA[e.etapa] || '')}</b>
      ${sig ? '<button type="button" class="primary gps-sig" data-gptsig>⏭ Siguiente</button>' : ''}
      <button type="button" class="gps-sig" data-gptotra>🔁 Otra carrera</button>
      <a class="btn" href="/gpt#/gpt-tablero" target="_blank" rel="noopener">📺 Tablero</a>`;
  };

  views.gpt = async () => {
    let e = await api('GET', '/gpt/api/gpt');
    if (e && e.admin === false) { const er = new Error('Inicia sesión como moderador'); er.status = 401; throw er; }
    if (!e.on) e = await api('POST', '/gpt/api/gpt/start');
    document.body.dataset.view = 'jugar'; document.body.dataset.venue = e.venue || 'kennedy';
    document.documentElement.classList.add('cel-fija', 'gpt-on');
    app.innerHTML = '<div class="gps-bar gpt-bar" id="gptbar"></div><div class="pvote pcarrera" id="pcarrera"></div>';
    const barEl = $('#gptbar');
    let rev = ''; let shown = ''; let alive = true; let busy = false;
    const paintBar = () => { const h = bar(e); if (h !== shown) { shown = h; barEl.innerHTML = h; } document.documentElement.style.setProperty('--gpt-bar-h', `${barEl.offsetHeight}px`); };
    const tick = async () => {
      if (busy || !alive) return; busy = true;
      const x = await api('GET', '/gpt/api/gpt').catch(() => null); busy = false;
      if (!x || !alive) return;
      const otra = x.sid !== e.sid; e = x; paintBar();
      if (otra) { window.phoneCarrera.stop(); window.phoneCarrera.reset(); }
      if (x.rev !== rev || otra) { rev = x.rev; window.phoneCarrera.draw(e.sid, e.token); }
    };
    paintBar(); window.phoneCarrera.reset(); rev = e.rev; window.phoneCarrera.draw(e.sid, e.token);
    const t1 = setInterval(tick, 800);
    const t2 = setInterval(() => window.phoneCarrera.poll(e.sid, e.token), 2000);
    barEl.onclick = async (ev) => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      b.disabled = true;
      try {
        if (b.hasAttribute('data-gptotra')) { window.phoneCarrera.stop(); window.phoneCarrera.reset(); e = await api('POST', '/gpt/api/gpt/otra'); toast('Otra carrera'); rev = ''; } else e = await api('POST', '/gpt/api/gpt/siguiente');
      } catch (err) { fail(err); } finally { b.disabled = false; }
      if (!alive) return;
      paintBar(); window.phoneCarrera.draw(e.sid, e.token); tick();
    };
    return () => { alive = false; clearInterval(t1); clearInterval(t2); window.phoneCarrera.stop(); document.documentElement.classList.remove('cel-fija', 'gpt-on'); };
  };

  // El tablero de esta carrera de prueba (la misma vista del juego, leyendo /gpt), sin sonido
  views['gpt-tablero'] = async () => {
    const conAudio = window.gpsSinAudio ? window.gpsSinAudio() : () => {};
    const e = await api('GET', '/gpt/api/gpt');
    document.body.dataset.venue = e.venue || 'kennedy';
    document.body.classList.add('full');
    const stop = await views.carreraFull();
    return () => { conAudio(); if (typeof stop === 'function') stop(); document.body.classList.remove('full', 'cr-on'); };
  };
})();
