/* global views, app, $, esc, api, subscribe, sfx, ballHTML, PATTERNS, qr, joinUrl, winKey, winScreenHTML */
// Gráfica del bingo para OBS (GC), con fondo transparente para ir encima de la cámara:
// franja superior con título y guirnalda, QR arriba a la derecha, sorteo actual abajo a la
// izquierda, figura abajo a la derecha y una franja inferior con texto libre.
(() => {
  const FLAGS = ['#ffc400', '#0a9a94', '#ff7a1a', '#2338a8', '#56b04c', '#e8262e'];
  const bunting = Array.from({ length: 20 }, (_, i) => `<i style="background:${FLAGS[i % FLAGS.length]}"></i>`).join('');
  // En el texto inferior, lo escrito entre asteriscos se resalta en amarillo: *CONTRASEÑA: 1234*
  const rich = (text) => esc(text).replace(/\*([^*]+)\*/g, '<b>$1</b>');

  // QR a pantalla completa, elegido a mano en el centro de control: cartel grande sobre fondo transparente (corrección
  // de Cote, 24 nov: tiene que ser un elemento importante, no un GC). «KRB Stage» va chico arriba de «Sala de juegos», como en el
  // tablero (revisión 3, 3 ene: «KRB Stage · Sala de juegos» se partía en «· SALA DE», con el punto suelto al comienzo)
  views.qrBig = async () => {
    document.body.classList.add('obs', 'gc-screen');
    const s = ((await api('GET', '/api/current').catch(() => ({}))).sessions || [])[0];
    app.innerHTML = `<div id="gc" class="th-${s ? s.theme : 'frida'}"><div class="gc-big-wrap"><div class="gc-big"><b class="gc-big-title"><small class="gc-big-kick">KRB Stage</small> Sala de juegos</b>
      <div class="gc-big-qr">${qr(joinUrl())}</div>
      <span class="gc-big-text">Escanea el código QR con tu celular, pon tu nombre, apellido y participa</span>
      <div class="gc-big-games">${window.SALA_JUEGOS.map((j) => `<span>${esc(j)}</span>`).join('')}</div></div></div></div>`; // los juegos al lado del QR (Cote, 27 dic)
    const games = () => { const g = $('#gc .gc-big-games'); if (g) g.innerHTML = window.SALA_JUEGOS.map((j) => `<span>${esc(j)}</span>`).join(''); }; // sala mexicana avisada después: sus juegos
    window.addEventListener('mx', games);
    return () => { window.removeEventListener('mx', games); document.body.classList.remove('obs', 'gc-screen'); };
  };

  // Inicio de la sala en el GC (Cote, 10 dic: «al momento de partir la sala de juegos, tiene que decir Te invitamos a jugar en
  // la sala de juegos y abajo… los cinco juegos que tenemos. En el GC tiene que verse… el QR tiene que ser más grande en esta
  // etapa… y que esté a un costado»). Franja abajo con el QR grande a la izquierda; el cartel grande (qrBig) queda solo a mano.
  // Todos los juegos de la sala, los mismos que se pueden elegir (DRAW_GAMES en server.js): con Las 500 Millas (Cote, 27 dic:
  // «Cuando aparece en pantalla la sala de juegos, deberían aparecer los juegos al lado del QR… con todo lo que tenemos»)
  window.SALA_JUEGOS = ['Bingo', 'El Rosko', 'El Festival', 'El objeto más extraño', '¿Quién quiere ser ganador?', 'Las 500 Millas'];
  window.SALA_JUEGOS_BASE = window.SALA_JUEGOS; // sala mexicana (31 dic): marcaMx() pone sus juegos (SALA_JUEGOS_MX, en app.js)
  if (window.SALA_MX) window.SALA_JUEGOS = window.SALA_JUEGOS_MX;
  // La franja «Te invitamos a jugar en la Sala de juegos» (con el QR y los juegos), también al terminar un juego (Cote, 2 ene: «Y al
  // terminar un juego, tiene que mantenerse el GC y cambiar a la sala de juegos»): window.gcSalaFin(el) la pone dentro de la
  // pantalla del juego que terminó (en vez de dejar el GC en blanco), con el título entero (se achica si no cabe)
  // Sala mexicana (Lotería Enchilada, 2 ene; lámina 1): «Te invitamos a participar en la SALA DE JUEGOS», los cinco juegos en dos
  // líneas (sin karaoke), el QR sin texto con borde fucsia grueso y la hora real arriba a la izquierda (mx-pantallas.js)
  const siMx = (theme) => `<div id="si" class="th-${theme || 'frida'} si-mx">${window.mxReloj ? window.mxReloj() : ''}<div class="si-qr">${qr(joinUrl())}</div>
      <div class="si-band"><b class="si-title">Te invitamos a participar en la <em>Sala de juegos</em></b>${window.mxJuegosGC ? window.mxJuegosGC() : ''}</div></div>`;
  const siHTML = (theme) => (window.SALA_MX ? siMx(theme) : `<div id="si" class="th-${theme || 'frida'}"><div class="si-qr">${qr(joinUrl())}<span>Escanea el código QR<br>con tu celular</span></div>
      <div class="si-band"><b class="si-title">Te invitamos a jugar en la Sala de juegos</b>
        <div class="si-games">${window.SALA_JUEGOS.map((j) => `<span>${esc(j)}</span>`).join('')}</div></div></div>`);
  const siFit = () => { const t = $('#si .si-title'); if (!t) return; t.style.fontSize = ''; let f = parseFloat(getComputedStyle(t).fontSize); for (let i = 0; i < 40 && t.scrollWidth > t.clientWidth + 1; i++) { f *= 0.96; t.style.fontSize = `${f.toFixed(1)}px`; } };
  window.gcSalaFin = (el) => {
    if (!el) return;
    if (el.querySelector('#si')) return; // ya está
    el.innerHTML = siHTML(document.body.dataset.venue || 'frida');
    document.body.classList.add('si-fin'); // el QR chico del juego no se duplica (la quita escenaSala al cambiar de pantalla)
    siFit(); requestAnimationFrame(siFit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(siFit);
  };
  views.salaInvita = async () => {
    document.body.classList.add('obs', 'gc-screen');
    const s = ((await api('GET', '/api/current').catch(() => ({}))).sessions || [])[0];
    if (s && window.marcaMx) window.marcaMx(s.tematica === 'mexicana'); // la sala abierta manda (sin esperar el aviso de /api/tema)
    const juegos = window.SALA_JUEGOS; // los mismos del tablero de espera (Cote, 26 dic: «como en el GC»)
    app.innerHTML = window.SALA_MX ? siMx(s ? s.theme : 'frida') : `<div id="si" class="th-${s ? s.theme : 'frida'}"><div class="si-qr">${qr(joinUrl())}<span>Escanea el código QR<br>con tu celular</span></div>
      <div class="si-band"><b class="si-title">Te invitamos a jugar en la Sala de juegos</b>
        <div class="si-games">${juegos.map((j) => `<span>${esc(j)}</span>`).join('')}</div></div></div>`;
    const fit = () => { const t = $('#si .si-title'); if (!t) return; t.style.fontSize = ''; let f = parseFloat(getComputedStyle(t).fontSize); for (let i = 0; i < 40 && t.scrollWidth > t.clientWidth + 1; i++) { f *= 0.96; t.style.fontSize = `${f.toFixed(1)}px`; } };
    // Sala mexicana (Cote, 1 ene: «¿Y no debería ya estar así?»): si el aviso de la sala mexicana llega después de dibujar (o
    // se abre otra sala con el GC ya abierto), se ponen sus juegos y se vuelve a ajustar el título, que con la letra mexicana es
    // más ancho (nunca cortado: se achica la letra). También cuando terminan de cargar las letras.
    const games = () => { const si = $('#si'); if (si && !!window.SALA_MX !== si.classList.contains('si-mx')) { si.outerHTML = siHTML(si.className.replace(/.*th-(\w+).*/, '$1')); fit(); return; } const g = $('#si .si-games'); if (!g || window.SALA_MX) return; const html = window.SALA_JUEGOS.map((j) => `<span>${esc(j)}</span>`).join(''); if (g.innerHTML !== html) g.innerHTML = html; fit(); requestAnimationFrame(fit); };
    const onFonts = () => fit();
    fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', onFonts);
    addEventListener('resize', fit); window.addEventListener('tema', fit); window.addEventListener('mx', games);
    // se abrió otra sala con el GC ya en la invitación (el escenario sigue en «invita»): se mira su temática al instante
    const offAviso = window.onAviso ? window.onAviso(async () => {
      const n = ((await api('GET', '/api/current').catch(() => ({}))).sessions || [])[0];
      if (n && window.marcaMx && $('#si')) { window.marcaMx(n.tematica === 'mexicana'); const si = $('#si'); si.className = `th-${n.theme || 'frida'}${window.SALA_MX ? ' si-mx' : ''}`; }
    }) : null;
    return () => { if (offAviso) offAviso(); removeEventListener('resize', fit); window.removeEventListener('tema', fit); window.removeEventListener('mx', games); if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', onFonts); document.body.classList.remove('obs', 'gc-screen'); };
  };

  // ---------- GC de la Lotería Enchilada (sala mexicana), como el boceto que aprobó Cote (1 ene: «Que quede igual como el
  // que está en la pantalla.»): la carta grande y entera (la lámina de la última carta) sobre el panel de participantes, a la
  // derecha, con su borde de abajo alineado con el de la franja; las dos anteriores chiquititas a su izquierda, encima de la
  // franja (en vez de los números); un destello en vez del salto a negro y la entrada entretenida: la carta nueva cae girando,
  // rebota y salta papel picado; la anterior se achica y se va a quedar con las chiquititas (mismas curvas y tiempos del
  // boceto: clases lot-in, lot-ou, lot-mv, lot-by, lot-on y lot-ss en tema-mexicana.css). Las cartas son nodos que se quedan
  // entre un dibujo y otro (lotKeep): así la animación no se corta cuando llega otro aviso y la lámina no se recarga.
  const LOT_COLORES = ['#e1007e', '#ffb014', '#00a6a6', '#2ea04f', '#e0303c', '#fff'];
  const lotNuevo = () => {
    const el = document.createElement('div');
    el.className = 'lot';
    let papel = '';
    for (let k = 0; k < 34; k++) { // 34 papelitos en círculo, como el boceto (ahí en vw; aquí en vh, ×16/9)
      const a = (k * Math.PI) / 17; const v = (13 + ((k * 7) % 11)) * 16 / 9;
      papel += `<i class="lot-s" style="background:${LOT_COLORES[k % 6]};--x:${(Math.cos(a) * v).toFixed(2)}vh;--y:${(Math.sin(a) * v + 64 / 9).toFixed(2)}vh;--r:${k % 2 ? 700 : -600}deg"></i>`;
    }
    el.innerHTML = `<div class="lot-c lot-o"></div><div class="lot-c lot-p"></div><div class="lot-g lot-h"></div><div class="lot-f"></div><div class="lot-g lot-a"></div>${papel}`;
    const q = (c) => el.querySelector(`.${c}`);
    return { el, o: q('lot-o'), p: q('lot-p'), h: q('lot-h'), f: q('lot-f'), a: q('lot-a'), papel: Array.prototype.slice.call(el.querySelectorAll('.lot-s')), cur: [0, 0, 0], timers: [] }; // cur: sin cartas (la primera también cae)
  };
  // Pone la lámina de la carta n en su caja (sin volver a cargarla si ya es la misma); sin lámina, el marco con número y nombre
  const lotPon = (box, n, st) => {
    const L = window.LOTERIA;
    if (!n) { box.innerHTML = ''; box.setAttribute('data-n', ''); box.classList.add('lot-vacia'); return; }
    box.classList.remove('lot-vacia');
    if (box.getAttribute('data-n') === String(n)) return;
    box.setAttribute('data-n', String(n));
    if (L.LAMINA && L.tiene(n, st.loteriaImgs)) {
      let img = box.firstChild;
      if (!img || img.tagName !== 'IMG') { box.innerHTML = '<img alt="">'; img = box.firstChild; }
      img.src = L.img(n); img.alt = L.nombre(n);
    } else { box.innerHTML = L.html(n, 'lot-marco', st.loteriaImgs, '', L.etiqueta(n)); L.ajusta(box); }
  };
  // Vuelve a poner una animación desde el principio (como r() del boceto)
  const lotRe = (x, c) => { x.classList.remove(c); void x.offsetWidth; x.classList.add(c); };
  const lotQuieto = (lot) => {
    lot.timers.forEach(clearTimeout); lot.timers = [];
    [lot.o, lot.p, lot.h, lot.a, lot.f].forEach((x) => x.classList.remove('lot-in', 'lot-ou', 'lot-mv', 'lot-by', 'lot-on'));
    lot.papel.forEach((x) => x.classList.remove('lot-ss'));
  };
  // Dibuja las tres cartas (o = antepenúltima, p = penúltima, a = la última). Si salió una carta nueva justo después de la que
  // se veía (también la primera), va la animación del boceto (T()); si no (GC recién abierto a mitad de juego, carta borrada,
  // vuelta de la celebración), quedan puestas de una.
  const lotCartas = (lot, st, fresh) => {
    const d = st.drawn; const n = d.length;
    const quiero = [d[n - 3] || 0, d[n - 2] || 0, d[n - 1] || 0];
    const antes = lot.cur;
    lot.cur = quiero;
    const anima = fresh && antes[2] === quiero[1] && antes[1] === quiero[0]; // también la primera carta (también justo después del QR grande)
    if (!anima) {
      lotQuieto(lot);
      lotPon(lot.o, quiero[0], st); lotPon(lot.p, quiero[1], st); lotPon(lot.a, quiero[2], st);
      return;
    }
    const T = () => {
      if (lot.cur !== quiero) return; // llegó otra carta mientras cargaba la lámina
      lotQuieto(lot);
      lotPon(lot.h, antes[2], st); lotRe(lot.h, 'lot-ou'); // la que estaba se achica y se va con las chiquititas
      lotRe(lot.p, 'lot-mv'); lotRe(lot.o, 'lot-by'); // las chiquititas corren un lugar; la más vieja se va
      lotPon(lot.a, quiero[2], st); lotRe(lot.a, 'lot-in'); // la nueva cae girando y rebota
      // el sonido (Cote, 2 ene): el remolino mientras cae girando y la moneda al aterrizar (con el destello); solo en el GC, una vez
      if (typeof sfx !== 'undefined' && sfx.aqui()) { sfx.played.push('giro'); sfx.play('giro'); }
      lot.timers.push(setTimeout(() => { lotRe(lot.f, 'lot-on'); lot.papel.forEach((x) => lotRe(x, 'lot-ss')); if (typeof sfx !== 'undefined' && sfx.aqui()) { sfx.played.push('moneda'); sfx.play('moneda'); } }, 600)); // destello y papel picado
      lot.timers.push(setTimeout(() => {
        lotPon(lot.p, quiero[1], st); lotPon(lot.o, quiero[0], st);
        lot.p.classList.remove('lot-mv'); lot.o.classList.remove('lot-by');
        lot.timers.push(setTimeout(() => { lot.h.classList.remove('lot-ou'); }, 120));
      }, 640));
    };
    // La lámina nueva se carga antes de empezar: así no hay salto a negro (como máximo se espera 0,8 s)
    const L = window.LOTERIA;
    if (!(L.LAMINA && L.tiene(quiero[2], st.loteriaImgs))) { T(); return; }
    let listo = false;
    const ya = () => { if (!listo) { listo = true; T(); } };
    const pre = new Image(); pre.onload = ya; pre.onerror = ya; pre.src = L.img(quiero[2]);
    lot.timers.push(setTimeout(ya, 800));
  };
  // Como setKeepQr, pero sin sacar del GC las cartas de la Lotería (sacar un nodo y volver a ponerlo reinicia su animación)
  const lotKeep = (el, html, keep) => {
    const old = {};
    Array.prototype.forEach.call(el.querySelectorAll('img.qr'), (i) => { old[i.getAttribute('src')] = i; });
    Array.prototype.slice.call(el.childNodes).forEach((c) => { if (c !== keep) el.removeChild(c); });
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    Array.prototype.forEach.call(tmp.querySelectorAll('img.qr'), (q) => { const o = old[q.getAttribute('src')]; if (o && q.parentNode) { q.parentNode.replaceChild(o, q); delete old[q.getAttribute('src')]; } });
    if (keep.parentNode !== el) el.appendChild(keep);
    while (tmp.firstChild) el.insertBefore(tmp.firstChild, keep);
  };
  // El nombre de la sala en el GC de la Lotería: en Frida la sala mexicana es «Canta y Gana» (Cote, 1 ene: la franja debe decir
  // «Canta y Gana», no «Tarde de juegos»). El servidor le pone a la sala de Frida el nombre automático «Tarde de juegos»
  // (nombreSala en server.js); un nombre escrito a mano al crear la sala se respeta.
  // (también el tablero, board-full.js: revisión 2, 2 ene: el QR grande decía «Tarde de juegos» en el tablero y «Canta y Gana» en el GC)
  const salaLot = window.salaLot = (st) => (st.tematica === 'mexicana' && st.theme === 'frida' && /^(?:(?:Tarde|Noche) de juegos|Los Juegos de|El Bingo de)\b/i.test(String(st.name || '').trim()) ? 'Canta y Gana' : st.name);

  views.gc = async () => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="gc"></div>';
    let off = null;
    let poll = null;
    let sid = null;
    let lastCount = -1;
    let winShown = null;
    let winTimer = null;
    let shrinkTimer = null;
    const FULL_MS = 6000; // cuánto dura la celebración a pantalla completa
    let bigShown = false;
    let inPlay = false; // diseño nuevo: las piezas entran con movimiento solo la primera vez que se dibuja el bingo
    let lot = null; // las cartas de la Lotería Enchilada (sala mexicana), que se quedan entre un dibujo y otro
    const leave = () => { clearTimeout(winTimer); clearTimeout(shrinkTimer); if (lot) lotQuieto(lot); lot = null; if (off) off(); off = null; sid = null; lastCount = -1; winShown = null; bigShown = false; inPlay = false; };

    // Diseño nuevo: se parte del tamaño que da su CSS (en el anterior, de 6 y 4 vh como siempre)
    const fitTop = () => {
      const t2 = !!(window.t2 && window.t2());
      const fit = (el, top) => {
        if (!el) return;
        el.style.fontSize = '';
        const from = t2 ? (parseFloat(getComputedStyle(el).fontSize) / innerHeight) * 100 || top : top;
        for (let f = from; f > from / 2 && el.scrollWidth > el.clientWidth + 1; f -= 0.2) el.style.fontSize = `${f.toFixed(1)}vh`;
      };
      fit($('.gc-title'), 6);
      fit($('.gc-sub'), 4);
      // El texto libre va en un recuadro de varias líneas: si no cabe, se achica la letra (nunca se corta)
      const msg = $('.gc-msg');
      if (msg) { msg.style.fontSize = ''; if (t2) { const box = msg.parentElement; let f = parseFloat(getComputedStyle(msg).fontSize); for (let i = 0; i < 30 && f > 9 && (box.scrollHeight > box.clientHeight + 1 || msg.scrollWidth > msg.clientWidth + 1); i++) { f *= 0.94; msg.style.fontSize = `${f.toFixed(1)}px`; } } }
    };
    // Al cambiar de diseño sin recargar, la letra se vuelve a ajustar (y otra vez cuando cargan las letras de ese diseño)
    const onTema = () => { fitTop(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTop); };
    window.addEventListener('tema', onTema);

    const draw = (st) => {
      if (!$('#gc')) return; // llegó un aviso justo después de salir de esta pantalla (otro juego en el GC)
      const current = st.drawn.at(-1);
      const fresh = st.drawn.length !== lastCount && lastCount >= 0 && st.drawn.length > 0;
      lastCount = st.drawn.length;
      const id = st.patterns[0];
      const mx = !!(st.tematica && window.LOTERIA); // Lotería Enchilada (31 dic): figura de 4x4
      const pat = mx ? window.LOTERIA.figura(id) || window.LOTERIA.figura('linea') : PATTERNS.byId[id];
      const mask = pat.variants[0];
      const figure = mx ? window.LOTERIA.figGrid(pat.id) : Array.from({ length: 25 }, (_, i) => `<i class="${mask & (1 << i) ? 'x' : ''}"></i>`).join('');
      // Con ganadores: se retira la gráfica y queda la celebración a pantalla completa
      if (st.celebrate) {
        bigShown = false; inPlay = false;
        if (lot) { lotQuieto(lot); lot = null; } // la celebración ocupa el GC; después las cartas vuelven sin animación
        // Ganador ya confirmado: la celebración se recoge a un cartel abajo al centro, para dejar ver la cámara
        // A los 15 s de confirmado, el cartel se retira y el GC queda limpio
        const left = st.winConfirmed ? 15000 - (st.now - st.winConfirmedAt) : Infinity;
        clearTimeout(winTimer);
        // (2 ene) y después, en vez del GC limpio, la franja de la sala de juegos: «tiene que mantenerse el GC y cambiar a la sala de juegos»
        if (left <= 0) { if (winShown !== 'gone') { winShown = 'gone'; window.gcSalaFin($('#gc')); } return; }
        if (st.winConfirmed) winTimer = setTimeout(() => { winShown = 'gone'; window.gcSalaFin($('#gc')); }, left);
        // Sin confirmar todavía: la pantalla completa dura 6 s y después baja sola al cartel, que se queda
        // hasta que el animador confirme (ahí cuenta sus 15 s) o siga jugando.
        const sinceWin = st.now - (st.celebrateAt || 0);
        // Lotería Enchilada: directo al cartel de abajo, nunca la tarjeta grande sobre la gente de la cámara (Cote, 1 ene: «ya no más
        // sobre las cabezas»; revisión 2, 2 ene: «¡Lotería!» y el nombre iban al centro, con el nombre largo cortado). El tablero
        // sigue con «¡LOTERÍA!» grande; el confeti cae por toda la pantalla igual.
        const low = mx || st.winConfirmed || sinceWin >= FULL_MS;
        clearTimeout(shrinkTimer);
        if (!low) shrinkTimer = setTimeout(() => draw({ ...st, now: st.now + (FULL_MS - sinceWin) + 50 }), FULL_MS - sinceWin + 50);
        const key = winKey(st) + (st.winConfirmed ? '|ok' : low ? '|low' : '');
        if (key !== winShown) {
          winShown = key;
          if (low) {
            const seen = new Set();
            const w = st.results.filter((r) => r.validated && !seen.has(r.cardNo) && seen.add(r.cardNo));
            $('#gc').className = `th-${st.theme}${mx ? ' gc-mxw' : ''}`;
            // Lotería Enchilada (2 ene; láminas 9 y 10): en la misma franja, «Lotería Enchilada», el nombre y «¡Ganador! · Cartón #N ·
            // figura», con fuegos artificiales sobre la cámara y detrás del GC (mx-pantallas.js), a velocidad normal
            if (mx) {
              $('#gc').innerHTML = `${window.mxReloj ? window.mxReloj() : ''}<canvas class="mx-fuegos"></canvas><div class="gc-winlow mxw ${w.length > 1 ? 'many' : ''}"><span class="gc-winlow-tag">${esc(window.LOTERIA.NOMBRE)}</span>
                <b>${w.slice(0, 4).map((r) => esc(r.name || 'Participante')).join(' · ')}</b>
                <small>${w.length > 1 ? `¡Ganadores! · ${esc(pat.name)}` : `¡Ganador! · Cartón #${st.startNumber + w[0].cardNo - 1} · ${esc(pat.name)}`}</small></div>`;
              if (window.mxFuegos) window.mxFuegos($('#gc canvas.mx-fuegos'));
              if (window.mxLlena) { const llena = () => { window.mxLlena($('#gc .mxw > b'), true); window.mxLlena($('#gc .mxw > small')); }; llena(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(llena); }
            } else $('#gc').innerHTML = `<div class="gc-winlow ${w.length > 1 ? 'many' : ''} ${st.winConfirmed ? '' : 'hold'}"><span class="gc-winlow-tag">${window.bx('¡Bingo!', mx)} · ${w.length > 1 ? 'Ganadores' : 'Ganador'}</span>
              <b${mx ? '' : ` style="--n:${w.slice(0, 4).map((r) => r.name || 'Participante').join(' · ').length}"`}>${w.slice(0, 4).map((r) => esc(r.name || 'Participante')).join(' · ')}</b>
              <small>${w.length > 1 ? esc(bingoName(st.name, st.theme, st.tematica)) : `Cartón #${st.startNumber + w[0].cardNo - 1}${w[0].place ? ` · ${esc(w[0].place)}` : ''} · ${esc(pat.name)}`}</small></div>`;
            if (mx && !$('#gc .mxw')) { // Lotería: con la letra mexicana, más ancha, el nombre se achica hasta caber entero (nunca cortado). Sin --n, para
              // que fitNames (app.js), que mide contra el ancho del cartel y no contra su columna, no le devuelva la letra grande
              const fitWin = () => { const b = $('#gc .gc-winlow > b'); if (!b) return; b.style.fontSize = ''; let f = parseFloat(getComputedStyle(b).fontSize); const lim = innerWidth - innerHeight * 0.05; for (let i = 0; i < 40 && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > lim + 1) && f > 9; i++) { f *= 0.96; b.style.fontSize = `${f.toFixed(1)}px`; } };
              fitWin(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitWin);
            }
          } else $('#gc').innerHTML = winScreenHTML(st);
        }
        return;
      }
      winShown = null; clearTimeout(winTimer); clearTimeout(shrinkTimer);
      $('#gc').className = `th-${st.theme}${mx ? ' gc-lot' : ''}`; // colores según el local (gc-lot: GC de la Lotería Enchilada)
      // Antes de empezar: cartel con el QR en grande para que la gente entre
      if (st.bigQr) {
        inPlay = false;
        if (lot) { lotQuieto(lot); lot = null; }
        lastCount = st.drawn.length;
        const count = st.players === 1 ? '1 participante ya está dentro' : `${st.players} participantes ya están dentro`;
        // Se dibuja una sola vez; después solo se actualiza el contador, para que el cartel no salte
        if (!bigShown || !$('.gc-big-count')) {
          bigShown = true;
          $('#gc').innerHTML = `<div class="gc-big-wrap"><div class="gc-big${mx ? ' mxq' : ''}"><b class="gc-big-title">${esc(mx ? salaLot(st) : st.name)}</b>
            <div class="gc-big-qr">${qr(joinUrl())}</div>
            <span class="gc-big-text">Escanea el código QR con tu celular, pon tu nombre, apellido y participa</span>
            <span class="gc-big-count"></span></div></div>`;
        }
        $('.gc-big-count').textContent = count;
        return;
      }
      bigShown = false;
      // Lotería Enchilada (2 ene; láminas 4 a 7): la franja del video aprobado. El cuadro de la figura en fucsia; antes de la
      // primera carta, «Escanea el código QR con tu celular y participa» en una línea; con carta, «Completa el cartón» y el texto le
      // deja su espacio a la carta (nunca queda debajo). El QR, con borde fucsia, arriba de la franja. Las letras llenan la franja.
      const htmlMx = () => `${window.mxReloj ? window.mxReloj() : ''}
        <div class="gc-qr mxg-qr">${qr(joinUrl())}</div>
        <div class="mxg-band${st.drawn.length ? ' con-carta' : ''}">
          <div class="mxg-fig"><div class="gc-grid grid4">${figure}</div><span>Figura</span><b>${esc(pat.name)}</b></div>
          <div class="mxg-txt"><b class="mxg-title">${esc(bingoName(st.name, st.theme, st.tematica))}</b><span class="mxg-sub">${st.drawn.length ? 'Completa el cartón' : 'Escanea el código QR con tu celular y participa'}</span></div>
        </div>`;
      const html = mx ? htmlMx() : `
        <header class="gc-top"><b class="gc-title">${esc(bingoName(st.name, st.theme, st.tematica))}</b>${st.gc.top ? `<span class="gc-sub">${esc(st.gc.top)}</span>` : ''}</header>
        <div class="gc-bunting">${bunting}</div>
        <div class="gc-people"><span class="t2-emo">👥</span> <b>${st.players}</b> ${st.players === 1 ? 'participante' : 'participantes'}</div>
        ${nextUpHTML()}
        <div class="gc-qr">${qr(joinUrl())}</div>
        <footer class="gc-bottom">${st.gc.bottom ? `<span class="gc-msg">${rich(st.gc.bottom)}</span>` : ''}</footer>
        ${mx ? (st.drawn.length ? '' : `<div class="gc-draw"><div class="gc-soon">${window.bx('¡Ya comienza<br>el bingo!', mx)}</div></div>`) : `<div class="gc-draw">
          ${st.drawn.length ? `<div class="gc-ballwrap ${fresh ? 'pop' : ''}">${ballHTML(st, current, 'gcball')}</div>` : `<div class="gc-soon">${window.bx('¡Ya comienza<br>el bingo!', mx)}</div>`}
          <div class="gc-prev" hidden>${st.drawn.slice(-5, -1).map((v) => ballHTML(st, v, 'gcprev')).join('')}</div>
        </div>`}
        <div class="gc-figure${/^figura\b/i.test(pat.name) ? ' fig-sola' : ''}">
          <div class="gc-grid${mx ? ' grid4' : ''}">${figure}</div>
          <b class="${pat.name.length > 10 ? 'long' : ''}">${esc(pat.name)}</b>
        </div>`;
      if (mx) { // Lotería Enchilada: las cartas se quedan (lotKeep) y se animan como en el boceto
        if (!lot) lot = lotNuevo();
        lotKeep($('#gc'), html, lot.el);
        lot.el.classList.toggle('lot-sin', !st.drawn.length);
        lotCartas(lot, st, fresh);
        $('#gc').classList.add('mxg');
        if (window.mxLlena) { const llena = () => { window.mxLlena($('#gc .mxg-title')); window.mxLlena($('#gc .mxg-sub')); }; llena(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(llena); }
      } else {
        if (lot) { lotQuieto(lot); lot = null; }
        setKeepQr($('#gc'), html); // sin volver a cargar el QR (no se va a blanco con cada bolita)
      }
      // La frase de la franja de arriba se achica hasta caber completa (pedido de Cote: que no se corte con «…»)
      // El título también (ej. «El Bingo de Mercado Kennedy»), antes que la frase, que usa el espacio que él deja
      fitTop();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTop);
      if (st.tematica && window.LOTERIA) { const gc = $('#gc'); window.LOTERIA.ajusta(gc); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => window.LOTERIA.ajusta(gc)); } // temática mexicana: nombres enteros
      if (!inPlay) { inPlay = true; $('#gc').classList.add('t2-entra'); }
    };

    // Sin sesión activa: queda solo el QR arriba a la derecha, sobre fondo transparente
    const idle = () => {
      if (!$('#gc')) return;
      $('#gc').className = 'th-frida';
      $('#gc').innerHTML = `<div class="gc-qr">${qr(joinUrl())}</div><div class="gc-idle-label">Escanea el código QR con tu celular y prepárate</div>`;
    };
    // Sigue siempre a la sesión activa más reciente; sin sesión, la gráfica queda vacía (transparente)
    const follow = async () => {
      if (!$('#gc')) { clearInterval(poll); return; } // ya se salió de esta pantalla
      const list = (await api('GET', '/api/current').catch(() => ({}))).sessions || [];
      if (!$('#gc')) return;
      const next = list.length ? list[0].id : null;
      if (next === sid) return;
      leave();
      idle();
      if (!next) return;
      sid = next;
      off = subscribe(sid, draw, () => { leave(); idle(); });
    };
    idle();
    await follow();
    poll = setInterval(follow, 5000);
    return () => { clearInterval(poll); leave(); window.removeEventListener('tema', onTema); document.body.classList.remove('obs', 'gc-screen'); };
  };
})();
