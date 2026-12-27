// /gpp: el Grand Prix nuevo desde el celular del PÚBLICO (Cote, 26 dic). Servidor: gp-prueba-publico.js.
// #/gpp = el celular de una persona del público (el mismo del juego nuevo: public/gppsim/carrera-ui.js), con una barra
// arriba: la etapa, «⏭ Siguiente» para apurar, «🔁 Otra carrera» y el enlace al tablero de esta misma carrera.
// #/gpp-tablero = el tablero de esta carrera de prueba (la misma vista del juego).
(() => {
  const ETAPA = {
    nada: 'Preparando…', preparando: 'Preparando…',
    // (Cote, 27 dic: «la prueba tiene que ser eh, igual al juego»): la inscripción de pilotos, con los textos del panel en vivo
    inscripcion: '0 · Inscripción', inscAbierta: '0 · Inscripción', inscCerrada: '0 · Inscripción', pilotos: '0 · Pilotos',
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
    const I = e.insc || { n: 0, left: 0 }; const n = I.n || 0; const mm = `${Math.floor((I.left || 0) / 60)}:${String((I.left || 0) % 60).padStart(2, '0')}`;
    const txt = { // los mismos botones del panel en vivo (public/carrera-ui.js, inscPanel)
      inscripcion: '📲 Abrir inscripciones',
      inscAbierta: `⏹ Cerrar · ${mm} · ${n === 1 ? '1 inscrito' : `${n} inscritos`}`, // (corto: la barra es angosta en el celular)
      inscCerrada: n > 5 ? `🎲 Sortear los 5 pilotos (${n} inscritos)` : n >= 2 ? `🏎️ Corren los ${n} inscritos` : '📲 Reabrir inscripción',
      pilotos: '▶ Abrir la carrera',
    }[e.etapa] || '⏭ Siguiente';
    return `<b data-gpse>${esc(ETAPA[e.etapa] || '')}</b>
      ${sig ? `<button type="button" class="primary gps-sig" data-gppsig>${esc(txt)}</button>` : ''}
      <button type="button" class="gps-sig" data-gppotra>🔁 Otra carrera</button>
      <a class="btn" href="/gpp#/gpp-tablero" target="_blank" rel="noopener">📺 Tablero</a>`;
  };

  views.gpp = async () => {
    let e = await api('GET', '/gpp/api/gpp');
    if (e && e.admin === false) { const er = new Error('Inicia sesión como moderador'); er.status = 401; throw er; }
    if (!e.on) e = await api('POST', '/gpp/api/gpp/start');
    document.body.dataset.view = 'jugar'; document.body.dataset.venue = e.venue || 'kennedy';
    document.documentElement.classList.add('cel-fija', 'gpp-on');
    app.innerHTML = '<div class="gps-bar gpp-bar" id="gppbar"></div><div class="pvote pcarrera" id="pcarrera"></div>';
    const barEl = $('#gppbar');
    let rev = ''; let shown = ''; let alive = true; let busy = false;
    const paintBar = () => { const h = bar(e); if (h !== shown) { shown = h; barEl.innerHTML = h; } document.documentElement.style.setProperty('--gpp-bar-h', `${barEl.offsetHeight}px`); };
    const tick = async () => {
      if (busy || !alive) return; busy = true;
      const x = await api('GET', '/gpp/api/gpp').catch(() => null); busy = false;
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
        if (b.hasAttribute('data-gppotra')) { window.phoneCarrera.stop(); window.phoneCarrera.reset(); e = await api('POST', '/gpp/api/gpp/otra'); toast('Otra carrera'); rev = ''; } else e = await api('POST', '/gpp/api/gpp/siguiente');
      } catch (err) { fail(err); } finally { b.disabled = false; }
      if (!alive) return;
      paintBar(); window.phoneCarrera.draw(e.sid, e.token); tick();
    };
    return () => { alive = false; clearInterval(t1); clearInterval(t2); window.phoneCarrera.stop(); document.documentElement.classList.remove('cel-fija', 'gpp-on'); };
  };

  // El tablero de esta carrera de prueba (la misma vista del juego, leyendo /gpp), sin sonido
  views['gpp-tablero'] = async () => {
    const conAudio = window.gpsSinAudio ? window.gpsSinAudio() : () => {};
    const e = await api('GET', '/gpp/api/gpp');
    document.body.dataset.venue = e.venue || 'kennedy';
    document.body.classList.add('full');
    const stop = await views.carreraFull();
    return () => { conAudio(); if (typeof stop === 'function') stop(); document.body.classList.remove('full', 'cr-on'); };
  };
})();
