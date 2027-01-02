/* global views, app, $, esc, api, subscribe, ballHTML, PATTERNS, qr, joinUrl, winKey, winScreenHTML, rangeOf */
// Pantalla completa para las pantallas del local (tablero del DJ): muestra en grande lo que
// está pasando en cada momento, en paralelo a la gráfica de OBS. No es transparente.
(() => {
  // Bingo a pantalla completa: bolita gigante, tablero de los 75 números, figura, QR y participantes
  // QR a pantalla completa (centro de control): la portada con el QR, aunque haya un juego en curso
  // Al abrir la sala (invita, la espera antes del primer juego) van además los juegos de la noche, los mismos de la franja
  // del GC (Cote, 26 dic: «Agregar juegos… Sí, pues, como en el GC»); el QR puesto a mano queda como siempre
  // Desde el 27 dic los juegos van siempre que está la pantalla «Sala de juegos» con el QR, también con el QR puesto a mano y en
  // la espera del bingo (Cote: «Cuando aparece en pantalla la sala de juegos, deberían aparecer los juegos al lado del QR»)
  // Un autito grande de Las 500 Millas arriba de los juegos (Cote, 28 dic: «En sala de juegos quisiera que se viera un autito
  // grande, arriba de juegos»), cada vez de uno de los 5 colores
  const AUTOS = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];
  const autoSala = () => `<img class="fb-idle-auto" alt="" src="img/conejos/auto-sala-${AUTOS[Math.floor(Math.random() * AUTOS.length)]}.png" height="300">`;
  views.qrFull = async (invita = false) => { // eslint-disable-line no-unused-vars
    if (window.SALA_MX && window.mxSalaTablero) return window.mxSalaTablero(); // sala mexicana (Lotería Enchilada, 2 ene): su sala de juegos (mx-pantallas.js)
    const juegos = window.SALA_JUEGOS || [];
    app.innerHTML = `<div id="fb"><div class="fb-idle${juegos.length ? ' fb-invita' : ''}"><b><i>KRB Stage</i> Sala de juegos</b>
      <div class="fb-idle-qr">${qr(joinUrl())}</div>
      <small>Escanea el código QR con tu celular, pon tu nombre, apellido y participa</small>
      ${autoSala()}${juegos.length ? `<div class="fb-idle-games">${juegos.map((j) => `<span>${esc(j)}</span>`).join('')}</div>` : ''}</div></div>`;
    const games = () => { const g = $('#fb .fb-idle-games'); if (g) g.innerHTML = (window.SALA_JUEGOS || []).map((j) => `<span>${esc(j)}</span>`).join(''); }; // sala mexicana avisada después: sus juegos
    let mxOff = null; // la sala mexicana avisada después: pasa a su sala de juegos
    const onMx = () => { games(); if (window.SALA_MX && window.mxSalaTablero && !mxOff) window.mxSalaTablero().then((f) => { mxOff = f; }); };
    window.addEventListener('mx', onMx);
    return () => { window.removeEventListener('mx', onMx); if (mxOff) mxOff(); };
  };
  views.bingoFull = async () => {
    app.innerHTML = '<div id="fb"></div>';
    let off = null;
    let sid = null;
    let lastCount = -1;
    let shown = null; // qué pantalla especial está dibujada (para no redibujar y cortar animaciones)
    let inPlay = false; // diseño nuevo: las piezas entran con movimiento solo la primera vez que se dibuja el bingo
    const leave = () => { if (off) off(); off = null; sid = null; lastCount = -1; shown = null; inPlay = false; };
    // Sin nada en juego: portada con el QR, para que la gente vaya entrando desde ya
    const idle = () => {
      $('#fb').className = '';
      $('#fb').innerHTML = `<div class="fb-idle fb-invita fb-espera"><b><i>KRB Stage</i> Sala de juegos</b>
        <div class="fb-idle-qr">${qr(joinUrl())}</div>
        <small>Escanea el código QR con tu celular y prepárate</small><small class="soon">En unos momentos comenzamos</small>${autoSala()}
        <div class="fb-idle-games">${(window.SALA_JUEGOS || []).map((j) => `<span>${esc(j)}</span>`).join('')}</div></div>`;
    };

    const fitTitle = () => { if (window.fitOneLine) window.fitOneLine($('#fb .fb-title'), 14); };
    // Al cambiar de diseño sin recargar, el título se vuelve a ajustar (y otra vez cuando cargan las letras de ese diseño)
    const onTema = () => { fitTitle(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle); };
    window.addEventListener('tema', onTema);

    const draw = (st) => {
      if (!$('#fb')) return; // la pantalla ya pasó a otro juego (llegó un aviso atrasado)
      const mxl = !!(st.tematica && window.LOTERIA); // Lotería Enchilada (2 ene): el tablero del video aprobado (tema-mx-pantallas.css)
      $('#fb').className = `th-${st.theme}${mxl ? ' mxl' : ''}`;
      if (st.celebrate) {
        inPlay = false;
        if (shown !== `win:${winKey(st)}`) {
          shown = `win:${winKey(st)}`; $('#fb').innerHTML = winScreenHTML(st);
          const t = $('#fb .bwin-title'); if (mxl && t) t.textContent = '¡Lotería Enchilada!'; // el ganador: «¡Lotería Enchilada!», el nombre y el cartón
        }
        return;
      }
      if (st.bigQr) {
        inPlay = false;
        const count = st.players === 1 ? '1 participante ya está dentro' : `${st.players} participantes ya están dentro`;
        if (shown !== 'qr' || !$('.gc-big-count')) {
          shown = 'qr';
          $('#fb').innerHTML = `<div class="gc-big-wrap"><div class="gc-big fb-bigqr"><b class="gc-big-title">${esc(window.salaLot ? window.salaLot(st) : st.name)}</b>
            <div class="gc-big-qr">${qr(joinUrl())}</div>
            <span class="gc-big-text">Escanea el código QR con tu celular, pon tu nombre, apellido y participa</span>
            <span class="gc-big-count"></span></div></div>`;
        }
        $('.gc-big-count').textContent = count;
        lastCount = st.drawn.length;
        return;
      }
      shown = null;
      const fresh = st.drawn.length !== lastCount && lastCount >= 0 && st.drawn.length > 0;
      lastCount = st.drawn.length;
      const current = st.drawn.at(-1);
      const hit = new Set(st.drawn);
      const id = st.patterns[0];
      const mx = !!(st.tematica && window.LOTERIA); // Lotería Enchilada (31 dic): figura de 4x4 y las cartas en sus columnas T A C O
      // (cada carta que ya salió llena su casilla con su lámina aprobada, completa y sin nada encima; Cote, 31 dic: «cuando sale
      // O51, el gusano, tiene que llenarse con el gusano»)
      const pat = mx ? window.LOTERIA.figura(id) || window.LOTERIA.figura('linea') : PATTERNS.byId[id];
      const mask = pat.variants[0];
      const figure = mx ? window.LOTERIA.figGrid(pat.id) : Array.from({ length: 25 }, (_, i) => `<i class="${mask & (1 << i) ? 'x' : ''}"></i>`).join('');
      const rows = mx ? window.LOTERIA.reparto().map((col, c) => `<div class="fb-row"><b>${esc(window.LOTERIA.COLUMNAS.charAt(c))}</b>${col.map((v) => (hit.has(v) && window.LOTERIA.tiene(v, st.loteriaImgs) ? `<span class="hit lam ${v === current ? 'last' : ''}" data-n="${v}"><img src="${window.LOTERIA.img(v)}" alt="${esc(window.LOTERIA.nombre(v))}"></span>` : `<span class="${hit.has(v) ? 'hit' : ''} ${v === current ? 'last' : ''}">${v}</span>`)).join('')}</div>`).join('') : [0, 1, 2, 3, 4].map((c) => {
        const [lo, hi] = rangeOf(st, c);
        let cells = '';
        for (let v = lo; v <= hi; v++) cells += `<span class="${hit.has(v) ? 'hit' : ''} ${v === current ? 'last' : ''}">${v}</span>`;
        return `<div class="fb-row"><b>${esc(st.headers[c])}</b>${cells}</div>`;
      }).join('');
      const previous = mx ? '' : st.drawn.slice(-6, -1).reverse().map((v) => ballHTML(st, v, 'fbprev')).join('');
      // Lotería Enchilada (2 ene): las cuatro anteriores van abajo, junto a «Van N de 54»
      const prevMx = mx ? `<div class="fb-van">Van <b>${st.drawn.length}</b> de ${st.values}</div><div class="fb-prevmx">${st.drawn.slice(-5, -1).reverse().map((v) => ballHTML(st, v, 'fbprev')).join('')}</div>` : '';
      setKeepQr($('#fb'), `
        <header class="fb-top">
          <b class="fb-title">${esc(bingoName(st.name, st.theme, st.tematica))}</b>
          <span class="fb-pill"><span class="t2-emo">👥</span> <b>${st.players}</b> ${st.players === 1 ? 'participante' : 'participantes'}</span>
          <span class="fb-pill">Ronda <b>${st.round}</b></span>
          <span class="fb-pill"><b>${st.drawn.length}</b> de ${st.values}</span>
        </header>
        <section class="fb-left">
          ${st.drawn.length ? `<div class="fb-ballwrap ${fresh ? 'pop' : ''}">${ballHTML(st, current, 'fbball')}</div>` : `<div class="fb-soon">${window.bx('¡Ya comienza<br>el bingo!', mx)}</div>`}
          <div class="fb-prev">${previous}</div>
        </section>${prevMx}
        <section class="fb-board${mx ? ' fb-mx4' : ''}"${mx ? ` style="--per:${Math.max(...window.LOTERIA.reparto().map((c) => c.length))}"` : ''}>${rows}</section>
        <aside class="fb-side">
          <div class="fb-figure${/^figura\b/i.test(pat.name) ? ' fig-sola' : ''}"><span>Figura</span><div class="gc-grid${mx ? ' grid4' : ''}">${figure}</div><b>${esc(pat.name)}</b></div>
          <div class="fb-qr">${qr(joinUrl())}<span>Escanea el código QR con tu celular y juega</span></div>
        </aside>`); // sin volver a cargar el QR (no se va a blanco con cada bolita)
      // El título entero (ej. «El Bingo de Mercado Kennedy»): si no cabe se achica la letra, nunca se corta con «…»
      fitTitle(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
      if (st.tematica && window.LOTERIA) { const fb = $('#fb'); window.LOTERIA.ajusta(fb); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => window.LOTERIA.ajusta(fb)); } // temática mexicana: nombres enteros
      if (!inPlay) { inPlay = true; $('#fb').classList.add('t2-entra'); }
    };

    const follow = async () => {
      const list = (await api('GET', '/api/current').catch(() => ({}))).sessions || [];
      const next = list.length ? list[0].id : null;
      if (next === sid) return;
      leave();
      if (!next) { idle(); return; }
      sid = next;
      off = subscribe(sid, draw, () => { leave(); idle(); });
    };
    idle();
    await follow();
    const poll = setInterval(follow, 5000);
    const onMx = () => { const g = $('#fb .fb-idle-games'); if (g) g.innerHTML = (window.SALA_JUEGOS || []).map((j) => `<span>${esc(j)}</span>`).join(''); }; // sala mexicana avisada después: sus juegos
    window.addEventListener('mx', onMx);
    return () => { clearInterval(poll); leave(); window.removeEventListener('tema', onTema); window.removeEventListener('mx', onMx); };
  };
})();
