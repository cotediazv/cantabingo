/* global views, app, $, $$, esc, api, fail, toast, qr, waiting, route, viewLogin, isAdmin, BACK_BINGO */
// Interfaz del juego «Rueda de palabras»: lista y creación, panel del moderador y pantalla pública.
(() => {
  const DEFAULT_LETTERS = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ';
  // «Reiniciar» pregunta antes (Cote, 26 dic); si dice que no, no pasa nada. Igual en /cc y en el modo animador («⋯ Opciones»)
  const COLORS = { pending: '#2f55d4', hit: '#22a862', miss: '#d64545', pass: '#e0a019' };
  // (Cote, 27 dic: «Nada de eso es necesario»: se quitó del panel la «Pantalla del público», con su enlace, la fuente de OBS y
  // la explicación; y la ayuda «Paso a paso… Teclado…» de abajo: el teclado sigue funcionando)
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
  const clockMS = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // La Corona de Frida (sala mexicana; Cote, 1 ene: «Se llama la corona de Frida»): lo que se ve dice «corona», nunca «rosko».
  // En las salas normales sigue «El Rosko». nm(st) da los nombres según el juego (st.frida)
  const nm = (st) => (st && st.frida ? { game: 'La Corona de Frida', trivia: 'Trivia de la Corona', laTrivia: 'la Trivia de la Corona', obj: 'corona', Obj: 'Corona' }
    : { game: 'El Rosko', trivia: 'Trivia del Rosko', laTrivia: 'la Trivia del Rosko', obj: 'rosko', Obj: 'Rosko' });
  window.roskoNm = nm;

  // La rueda se dibuja en SVG para que escale igual en un celular, una TV o una fuente de OBS.
  // bare: sin nada en el centro, para dejar ver la cámara del concursante.
  const DEFS = `<defs>
    <linearGradient id="wg-ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff4fa3"/><stop offset=".22" stop-color="#ff9a3d"/><stop offset=".42" stop-color="#ffe14d"/>
      <stop offset=".62" stop-color="#3fe08f"/><stop offset=".82" stop-color="#35c6ff"/><stop offset="1" stop-color="#9b5cff"/>
    </linearGradient>
    <radialGradient id="wg-pending" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7f9dff"/><stop offset="1" stop-color="#2f2bd0"/></radialGradient>
    <radialGradient id="wg-hit" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7dffb5"/><stop offset="1" stop-color="#0f9d58"/></radialGradient>
    <radialGradient id="wg-miss" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff9c9c"/><stop offset="1" stop-color="#d01f3c"/></radialGradient>
    <radialGradient id="wg-pass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3a6"/><stop offset="1" stop-color="#f59e0b"/></radialGradient>
    <filter id="wg-shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy=".5" stdDeviation=".7" flood-color="#000" flood-opacity=".45"/></filter>
    <filter id="wg-glow" x="-80%" y="-80%" width="260%" height="260%"><feDropShadow dx="0" dy="0" stdDeviation="1.6" flood-color="#ffe14d" flood-opacity=".95"/></filter>
  </defs>`;
  function wheelSVG(st, pi, pick = false, bare = false) {
    const c = st.players[pi];
    const n = st.letters.length;
    const R = 42.5;
    const r = Math.min(6.4, ((2 * Math.PI * R) / n) * 0.46);
    const mine = st.turn === pi;
    const dots = st.letters.map((ch, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const x = (50 + R * Math.cos(a)).toFixed(2);
      const y = (50 + R * Math.sin(a)).toFixed(2);
      const status = c.status[i];
      const cur = mine && c.active && i === c.current;
      return `<g class="${cur ? 'cur' : ''} ${pick ? 'pick' : ''}" data-letter="${i}" data-player="${pi}" filter="url(#${cur ? 'wg-glow' : 'wg-shadow'})">
        <circle cx="${x}" cy="${y}" r="${cur ? r * 1.22 : r}" fill="url(#wg-${status})" stroke="${cur ? '#ffe14d' : '#fff'}" stroke-width="${cur ? 1.3 : 0.55}"/>
        <text x="${x}" y="${y}" font-size="${(r * (cur ? 1.4 : 1.15)).toFixed(2)}" text-anchor="middle" dominant-baseline="central" fill="${status === 'pass' ? '#4a2c00' : '#fff'}" font-weight="700">${esc(ch)}</text></g>`;
    }).join('');
    const center = bare ? '' : `
      <text x="50" y="44" font-size="17" text-anchor="middle" dominant-baseline="central" fill="currentColor" font-weight="700" data-timer="${pi}">${clock(c.remainingMs)}</text>
      <text x="50" y="58" font-size="${Math.min(5, 62 / (Math.max(1, c.name.length) * 0.62)).toFixed(2)}" text-anchor="middle" fill="currentColor" font-weight="600">${esc(c.name)}</text>
      <text x="50" y="66" font-size="4.6" text-anchor="middle" fill="currentColor"><tspan fill="#35c97a">✔ ${c.hits}</tspan>  <tspan fill="#f07a7a">✘ ${c.misses}</tspan></text>${c.place ? `
      <text x="50" y="72.5" font-size="${Math.min(3.8, 56 / (Math.max(1, c.place.length) * 0.6)).toFixed(2)}" text-anchor="middle" fill="currentColor" opacity=".75">${esc(c.place)}</text>` : ''}`;
    return `<svg viewBox="0 0 100 100" class="wheel ${mine ? 'turn' : ''}" role="img" aria-label="Rosko de ${esc(c.name)}">${DEFS}
      <circle cx="50" cy="50" r="${R}" fill="none" stroke="url(#wg-ring)" stroke-width="${(r * 1.5).toFixed(2)}" opacity=".9"/>
      <circle cx="50" cy="50" r="${(R + r * 0.75).toFixed(2)}" fill="none" stroke="#fff" stroke-width=".35" opacity=".8"/>
      <circle cx="50" cy="50" r="${(R - r * 0.75).toFixed(2)}" fill="none" stroke="#fff" stroke-width=".35" opacity=".8"/>
      ${dots}${center}
    </svg>`;
  }
  // Mantiene los relojes al día entre un aviso del servidor y el siguiente
  function startClocks(getState) {
    const timer = setInterval(() => {
      const st = getState();
      if (!st) return;
      $$('[data-timer]').forEach((el) => {
        const i = Number(el.dataset.timer);
        const c = st.players[i];
        const live = st.runningSince && i === st.turn ? Math.max(0, c.remainingMs - (Date.now() + st.offset - st.runningSince)) : c.remainingMs;
        const t = el.dataset.fmt === 'ms' ? clockMS(live) : clock(live); // La Corona de Frida: siempre «0:38» (boceto aprobado)
        if (el.textContent !== t) el.textContent = t; // solo cuando cambia: escribir lo mismo 5 veces por segundo hacía redibujar
      });
    }, 200);
    return () => clearInterval(timer);
  }
  function watch(id, onState, onGone) {
    // se reconecta sola si se corta (window.liveES en app.js, 11 dic)
    const es = window.liveES(`/api/wheels/${id}/events`, (e) => {
      const st = JSON.parse(e.data);
      if (st.closed) { es.close(); onGone(); return; }
      st.offset = st.now - Date.now(); // diferencia entre el reloj del servidor y el de este dispositivo
      onState(st);
    }, () => { fetch('/api/wheel-current').then((r) => r.json()).then((d) => { if (!d.wheels.some((w) => w.id === id)) { es.close(); onGone(); } }).catch(() => {}); });
    return () => es.close();
  }
  const openWheels = async () => (await api('GET', '/api/wheel-current').catch(() => ({}))).wheels || [];

  // ---------- Moderador: lista de ruedas ----------
  views.ruedas = async () => {
    if (!(await isAdmin())) return viewLogin();
    const list = await api('GET', '/api/wheels');
    app.innerHTML = `<p class="back"><a href="#/">← Inicio</a></p>
      <div class="row between" style="margin-bottom:16px"><h1>El Rosko</h1><a class="btn primary" href="#/ruedanueva">⊕ Nuevo rosco</a></div>
      <div class="panel scroll-x">${list.length ? `<table class="list"><tr><th>Rosko</th><th>Concursantes</th><th>Reloj</th><th></th></tr>
        ${list.map((w) => `<tr><td><b>${esc(w.name)}</b><br><span class="muted small">${w.letters} letras</span></td><td>${w.players.map(esc).join(', ')}</td><td>${w.seconds} s</td>
          <td><div class="row"><a class="btn primary" href="#/ruedactl/${w.id}">Dirigir</a><button class="danger" data-del="${w.id}">Eliminar</button></div></td></tr>`).join('')}</table>`
    : '<p>Aún no hay roscos. Crea el primero.</p>'}</div>`;
    app.onclick = async (e) => {
      const del = e.target.dataset.del;
      if (del && confirm('¿Eliminar este rosco?')) { await api('DELETE', `/api/wheels/${del}`).catch(fail); views.ruedas(); }
    };
    return undefined;
  };

  views.ruedanueva = async () => {
    if (!(await isAdmin())) return viewLogin();
    app.innerHTML = `<p class="back"><a href="#/ruedas">← Roskos</a></p><h1>Nuevo rosco</h1>
      <form class="panel fields" id="wf">
        <label class="f">Nombre<input type="text" name="name" maxlength="50" placeholder="Rosko del viernes"></label>
        <label class="f">Segundos por concursante <span class="hint">20 a 900</span><input type="number" name="seconds" min="20" max="900" value="120"></label>
        <label class="f wide">Letras del rosko <span class="hint">en el orden en que giran</span><input type="text" name="letters" maxlength="40" value="${DEFAULT_LETTERS}"></label>
        <label class="f wide">Concursantes <span class="hint">uno por línea, de 1 a 4; cada uno tiene su rosko y su reloj</span><textarea name="players" style="min-height:90px">Concursante 1</textarea></label>
        <label class="f">Preguntas<select name="source"><option value="bank">Automáticas, del banco de preguntas</option><option value="own">Las escribo yo</option></select></label>
        <div class="wide" id="bank-opts">
          <div class="row"><b class="small">Temas:</b>
            <label class="check"><input type="checkbox" name="cat" value="g" checked> Cultura general</label>
            <label class="check"><input type="checkbox" name="cat" value="m" checked> Música</label>
            <label class="check"><input type="checkbox" name="cat" value="a" checked> Arte</label></div>
          <div class="row" style="margin-top:8px"><b class="small">Nivel:</b>
            <label class="check"><input type="checkbox" name="level" value="f" checked> Fácil</label>
            <label class="check"><input type="checkbox" name="level" value="m" checked> Medio</label></div>
          <p class="muted small" style="margin-top:8px">Cada rosko nuevo toma las preguntas que menos se han usado, así van rotando solas. Solo las ves tú.</p>
        </div>
        <label class="f wide" id="own-opts" hidden>Tus preguntas <span class="hint">una por línea: <b>Letra; definición; respuesta</b>. Separa las de cada concursante con una línea <b>---</b></span>
          <textarea name="questions" placeholder="A; Con la A: fruto del manzano; manzana\nB; Con la B: embarcación pequeña; bote"></textarea></label>
        <div class="wide"><button class="primary big">Crear el rosko</button></div>
      </form>`;
    $('#wf').source.onchange = (e) => { $('#bank-opts').hidden = e.target.value !== 'bank'; $('#own-opts').hidden = e.target.value !== 'own'; };
    $('#wf').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const d = Object.fromEntries(fd);
      const questions = d.questions.split(/^\s*-{3,}\s*$/m).map((block) => {
        const map = {};
        block.split(/\r?\n/).forEach((line) => {
          const [letter, q, a] = line.split(';').map((x) => (x || '').trim());
          if (letter && q) map[letter.toUpperCase().slice(0, 1)] = { q, a: a || '' };
        });
        return map;
      });
      try {
        const w = await api('POST', '/api/wheels', { name: d.name, seconds: d.seconds, letters: d.letters, players: d.players.split(/\r?\n/), source: d.source, cats: fd.getAll('cat'), levels: fd.getAll('level'), questions });
        location.hash = `#/ruedactl/${w.id}`;
      } catch (err) { fail(err); }
    };
    return undefined;
  };

  // ---------- Moderador: panel de control ----------
  // Top 10 de la Trivia del Rosko (lo usan el panel, la pantalla del local y el GC)
  // «Resultados finales» cuando ya se mostró al ganador (pedido de Cote); antes, «Resultados parciales»
  const rankHTML = (st, cls) => `<div class="${cls}"><div class="${cls}-head"><small>${nm(st).trivia} · Top 10</small><b>${window.sinEmoji(`🏅 ${st.crowdWinner || st.winner ? 'Resultados finales' : 'Resultados parciales'}`)}</b><span>${st.rankPlayers} ${st.rankPlayers === 1 ? 'persona jugando' : 'personas jugando'}</span></div>
    ${st.rank.length ? `<ol>${st.rank.map((t) => `<li><b>${esc(t.name)}</b><em>${t.score} pts</em></li>`).join('')}</ol>` : '<p>Todavía nadie suma puntos</p>'}</div>`;
  // En qué paso de la pregunta está el panel: 0 sin juego, 1 poner rosco, 2 iniciar pregunta, 3 responder
  // Clase según el largo de la pregunta: solo la usa el diseño nuevo (tema-rosco.css), para agrandar las cortas y achicar las muy largas
  const qLen = (q) => (q.length > 230 ? 'q-xl' : q.length > 150 ? 'q-l' : q.length <= 60 ? 'q-s' : '');
  const stepOf = (st) => { const c = st.players[st.turn]; return !c.active || st.winner || st.tie ? 0 : st.runningSince ? 3 : st.onScreen || st.ready ? 2 : 1; }; // ready: el rosko salió solo del GC a los 6 s; «Iniciar pregunta» sigue disponible (Cote, 11 dic)
  views.ruedactl = async (id) => {
    if (!(await isAdmin())) return viewLogin();
    const first = await api('GET', `/api/wheels/${id}`);
    const { questions, fromBank } = first;
    const TAGS = { g: 'Cultura general', m: 'Música', a: 'Arte', f: 'Fácil' };
    // La Corona de Frida tiene su banco propio (cat 'f' = vida y obra de Frida, 'mx' = cultura de México, todas del mismo nivel): el
    // panel decía «undefined · Fácil» o «Fácil · Fácil» (revisión de la noche, 2 ene); ahora dice de qué es la pregunta, sin nivel
    const FRIDA_TAGS = { f: 'Vida y obra de Frida Kahlo', mx: 'Cultura de México' };
    const qTag = (q) => (first.frida ? FRIDA_TAGS[q.cat] || '' : TAGS[q.cat] ? `${TAGS[q.cat]} · ${q.level === 'f' ? 'Fácil' : 'Medio'}` : '');
    let st = null;
    let lastTurn = null; // para destacar el nombre cuando cambia el turno
    // El panel usa la respuesta de cada botón (11 dic): aunque el aviso en vivo venga atrasado o cortado, el panel queda
    // al tiro en el paso que corresponde. Un estado más antiguo que el que ya se mostró no se dibuja.
    // La Corona de Frida: la respuesta de la pregunta extra llega solo en las respuestas del panel (extraAns)
    let xAns = { q: '', a: '' }; let xAsk = '';
    const apply = (s) => { if (!s || !s.players || (st && s.now < st.now)) return; if (s.offset == null) s.offset = s.now - Date.now(); if (s.extraAns !== undefined) xAns = { q: s.extra ? s.extra.q : '', a: s.extraAns }; st = s; render(); };
    const act = (action, extra) => api('POST', `/api/wheels/${id}/act`, { action, ...extra }).then((r) => { apply(r); return r; }).catch(fail);
    // Para leer al partir (pedido de Cote)
    const HOWTO = first.frida ? window.FRIDA_HOWTO : window.ROSCO_HOWTO; // en app.js: lo usan también los celulares (La Corona de Frida: sus reglas)
    app.innerHTML = `<div id="rosco-ctl">${window.readAloud ? window.readAloud(first.frida ? 'La Corona de Frida' : 'El Rosko', HOWTO) : ''}<div class="cols">
        <div class="panel">
          <div class="row between"><div><h1 id="w-name" style="margin:0"></h1><span class="muted" id="w-turn"></span></div><div class="w-topright"><div class="w-who" id="w-who" hidden><small>Es el turno de</small><b></b><i class="w-who-pl"></i></div><div class="w-letter" id="w-letter"></div></div></div>
          <div id="w-rankann"></div>
          <div class="w-question" id="w-question"></div>
          <button class="primary big w-accept" id="w-tie" hidden>🎲 Desempatar por sorteo</button>
          ${first.frida ? '<div class="w-extra" id="w-extra" hidden></div><div class="w-alts" id="w-alts" hidden></div>' : ''}
          <div id="w-accepted" hidden><div class="w-accepted">✔ Ganador aceptado</div>
            <button class="primary big w-accept paso" data-paso="2" id="w-crowd">🏅 Resultados del público: lugares y ganador</button>
            <div class="w-ann" id="w-crowd-res" hidden></div><div id="w-after" hidden>${BACK_BINGO}</div></div>
          <div class="barra-abajo"><div class="w-flow">
            <button class="w-back" id="w-back" data-do="undo" title="Un paso atrás"><b>⬅️</b><small>Un paso atrás</small></button>
            <button class="w-show" id="w-show"></button>
            <button class="w-go" id="w-clock"></button>
          </div>
          <div class="w-keys">
            <button class="w-hit" data-do="hit">✔ Correcta <kbd>A</kbd></button>
            <button class="w-miss" data-do="miss">✘ Incorrecta <kbd>F</kbd></button>
            <button class="w-pass" data-do="pass">↷ Pasa <kbd>P</kbd></button>
          </div></div>
          <div class="row w-ctlrow" style="margin-top:14px">
            <button data-do="undo" id="w-undo">⬅️ Un paso atrás</button>
            <button data-do="turn" id="w-swap">Cambiar turno</button>
            ${fromBank ? '<button id="w-newq">↻ Preguntas nuevas</button>' : ''}
          </div>
          <button class="w-rankbtn" id="w-rank"></button>
          <div class="w-ranklist" id="w-ranklist" hidden></div>
        </div>
      </div>
      ${BACK_BINGO}${first.frida ? '' : '<p class="small an-hide" style="margin-top:12px"><a href="#/ruedas">Ver todos los roskos</a></p>'}</div>`;
    if (typeof paintGameNav === 'function') paintGameNav(); // el menú de juegos (BACK_BINGO) se completa al entrar
    const render = () => {
      if (!$('#w-name')) return; // el panel ya pasó a otra vista (un redibujo atrasado)
      const c = st.players[st.turn];
      const N = nm(st);
      $('#w-name').textContent = st.name;
      $('#w-turn').textContent = st.winner ? (st.winner.full ? `🏆 ${st.winner.name} completó el rosko` : `🏆 Gana ${st.winner.name} (${st.winner.hits} ✔ · ${st.winner.misses} ✘)${st.winner.byDraw ? ', por sorteo' : ''}${st.winner.byTime ? ', por más tiempo guardado' : ''}${st.winner.byExtra ? ', en la pregunta extra' : ''}`) : st.tie ? `Empate: ${window.yJoin(st.tie.names)}` : st.finished ? 'Juego terminado' : '';
      // Pedido de Cote (21 nov): arriba a la derecha, «Es el turno de» chico y el nombre grande y en color; al cambiar el
      // turno (Pasa, Incorrecta o se acabó el tiempo) se destaca unos segundos, como guía para el animador
      const who = $('#w-who');
      const showWho = c.active && !st.winner && !st.tie;
      who.hidden = !showWho;
      if (showWho) {
        who.querySelector('b').textContent = c.name;
        window.fitRankList([who.querySelector('b')]); requestAnimationFrame(() => window.fitRankList([who.querySelector('b')])); // el nombre completo: se achica la letra, no se parte (revisión de Code 2, 28 dic)
        who.querySelector('.w-who-pl').textContent = c.place ? `📍 ${c.place}` : '';
        if (lastTurn !== null && lastTurn !== st.turn) { who.classList.remove('flash'); void who.offsetWidth; who.classList.add('flash'); }
      }
      lastTurn = st.turn;
      $('#w-letter').textContent = c.active ? st.letters[c.current] : '—';
      const q = (questions[st.turn] || [])[c.current] || {};
      // La pregunta y su respuesta se muestran al moderador solo con el reloj en marcha
      $('#w-question').innerHTML = !c.active ? (st.tie ? (st.tie.rolling ? '<b>Sorteando el desempate…</b> Mira la pantalla.' : `<b>Hay un empate</b> entre ${window.yJoin(st.tie.names.map(esc))}: mismos aciertos y fallos. Primero desempata por sorteo.`) : st.winner ? `<b>${st.winner.full ? '¡Rosko completo!' : '¡Tenemos ganador!'}</b> ${st.winner.byDraw ? 'Salió elegido en el desempate. ' : ''}La celebración parte sola: en pantalla, la felicitación (después queda abajo al centro). Si fue un error, «Un paso atrás».` : `<span class="muted">Este concursante ya terminó su ${N.obj}.</span>`)
        : !st.runningSince ? '<span class="muted">Pulsa «Iniciar pregunta» para ver la pregunta de esta letra.</span>'
        : q.q ? `${q.cat && qTag(q) ? `<div class="small muted" style="margin-bottom:6px">${qTag(q)}</div>` : ''}<div class="w-qtext">${esc(q.q)}</div>${q.a ? `<div class="w-answer"><small>Respuesta</small><b>${esc(q.a)}</b></div>` : ''}` : '<span class="muted">Sin pregunta cargada para esta letra: léela de tu guion.</span>';
      $('#w-tie').hidden = !st.tie || st.tie.rolling;
      // La Corona de Frida (Cote, 1 ene, diseño aprobado): las cuatro alternativas; el animador toca la que eligió el
      // concursante y en pantalla se pone verde (correcta) o roja (incorrecta). «✔ Correcta» y «✘ Incorrecta» siguen abajo
      if ($('#w-alts')) {
        const alts = st.runningSince && st.crowd && !st.extra ? st.crowd.options : null;
        const akey = alts ? `${st.crowd.key}|${alts.join('|')}|${q.a || ''}` : '';
        $('#w-alts').hidden = !alts;
        $('#rosco-ctl').classList.toggle('con-alts', !!alts); // celular del animador: las cuatro alternativas a la vista sobre los botones (styles.css)
        if ($('#w-alts').dataset.k !== akey) {
          $('#w-alts').dataset.k = akey;
          $('#w-alts').innerHTML = alts ? `<small>Toca la alternativa que eligió</small><div>${alts.map((o, i) => `<button type="button" class="${o === q.a ? 'w-alt-ok' : ''}" data-pick="${i}" data-good="${o === q.a ? 1 : 0}"><b>${'ABCD'[i] || i + 1}</b>${esc(o)}</button>`).join('')}</div>` : '';
        }
      }
      // La Corona de Frida (Cote, 31 dic: si empatan, «se hace otra pregunta para cada uno»): pregunta extra para cada empatado
      if ($('#w-extra')) {
        const x = st.extra;
        $('#w-extra').hidden = !x;
        if (x) {
          if (xAns.q !== x.q && xAsk !== x.q) { xAsk = x.q; api('GET', `/api/wheels/${id}`).then(apply).catch(() => {}); }
          $('#w-question').innerHTML = `<b>Empate</b> entre ${window.yJoin(x.names.map(esc))}: mismas respuestas correctas. Pregunta extra para cada uno.`;
          const html = `<div class="w-xhead"><small>🔥 Pregunta extra${x.n > 1 ? ` · ronda ${x.n}` : ''} · Es el turno de</small><b>${esc(x.name)}</b>${x.place ? `<i>📍 ${esc(x.place)}</i>` : ''}</div>
            <div class="w-qtext">${esc(x.q)}</div>${xAns.q === x.q && xAns.a ? `<div class="w-answer"><small>Respuesta</small><b>${esc(xAns.a)}</b></div>` : ''}
            ${x.done.length ? `<p class="muted small">${x.done.map((d) => `${esc(d.name)}: ${d.ok ? '✔' : '✘'}`).join(' · ')}</p>` : ''}
            <p class="muted small">Responde con «✔ Correcta» o «✘ Incorrecta» de abajo.</p>`;
          if ($('#w-extra').dataset.k !== html) { $('#w-extra').dataset.k = html; $('#w-extra').innerHTML = html; }
        }
      }
      $('#w-accepted').hidden = !st.winAccepted;
      $('#w-crowd').hidden = !!st.crowdWinner;
      $('#w-crowd-res').hidden = !st.crowdWinner && !st.crowdPodium;
      const many = (n, one, more) => `${n} ${n === 1 ? one : more}`; // «1 acierto», «2 aciertos»
      // Como en El Festival (Cote, 27 dic): cada toque revela un lugar (3.º, 2.º) y el último, al gran ganador
      const pd = st.crowdPodium;
      if (!st.crowdWinner) {
        const label = !pd ? '🏅 Resultados del público: lugares y ganador' : pd.next === 2 ? '🥈 Revelar el 2.º lugar' : '🏆 Revelar al gran ganador';
        // el toque que revela al gran ganador (el del premio del público; el ganador del juego sale solo): «(tirar chaya)» abajo,
        // como recordatorio (Cote, 2 ene: «Tanto en el rosco como en la corona de Frida»)
        const lhtml = pd && pd.next !== 2 ? `${esc(label)}<small class="chaya">(tirar chaya)</small>` : esc(label);
        if ($('#w-crowd').innerHTML !== lhtml) $('#w-crowd').innerHTML = lhtml;
        if (pd) $('#w-crowd-res').innerHTML = window.annHtml(`🏅 ${N.trivia}`, pd.places.slice().reverse().map((x) => `${x.place}.º lugar: ${x.name}`), [pd.places.map((x) => `${x.name}: ${many(x.score, 'punto', 'puntos')}`).join(' · ')]);
      }
      const cwRoll = st.crowdWinner && !st.crowdWinner.none && st.crowdWinner.rollMs && Date.now() + (st.now ? st.now - Date.now() : 0) - st.crowdWinner.at < st.crowdWinner.rollMs;
      if (cwRoll) { $('#w-crowd-res').innerHTML = window.annHtml(`🥁 ${N.trivia}`, ['Sorteando en pantalla…'], ['El nombre sale aquí cuando se detiene']); clearTimeout(window.__cwT); window.__cwT = setTimeout(() => render(), st.crowdWinner.rollMs - (st.now - st.crowdWinner.at) + 300); } else
      if (st.crowdWinner) $('#w-crowd-res').innerHTML = st.crowdWinner.none ? window.annHtml(`🏅 ${N.trivia}`, ['Nadie sumó puntos'], [`Jugaron ${many(st.crowdWinner.players, 'persona', 'personas')}`])
        : window.annHtml(`🏅 Premio especial · Ganó la ${N.trivia}`, [st.crowdWinner.name], [`${many(st.crowdWinner.score, 'punto', 'puntos')} · ${many(st.crowdWinner.hits, 'acierto', 'aciertos')}`, `Jugaron ${many(st.crowdWinner.players, 'persona', 'personas')}`]);
      // Pedido de Cote (21 nov): al final, sí o sí se muestra el ganador de la Trivia antes de seguir con lo que viene
      $('#w-after').hidden = !st.crowdWinner;
      // Pedido de Cote (21 nov): con el ganador aceptado, su nombre y su premio grandes para anunciarlo
      const wa = $('#w-accepted .w-accepted');
      // La Corona de Frida (Cote, 2 ene: «ya no es necesario que salga para anunciar premio mayor, porque ya a esa altura ya dimos los
      // ganadores»): el cuadro «📣 Para anunciar · 🏆 Premio mayor» sale mientras se revela al ganador y se va al pasar a los
      // resultados del público y al ranking de la Trivia. En El Rosko sigue como antes.
      const waDone = !!st.frida && !!(st.crowdPodium || st.crowdWinner || st.rank);
      const waKey = st.winAccepted && st.winner && !waDone ? `${st.winner.name}|${st.winner.hits}|${st.winner.misses}` : '';
      if (wa && wa.dataset.k !== waKey) { wa.dataset.k = waKey; wa.classList.toggle('w-ann', !!waKey); wa.innerHTML = waKey ? window.annHtml(`🏆 Premio mayor · ${st.winner.full ? '¡Completó el rosko!' : `Ganó ${N.game}`}`, [st.winner.name], [`${st.winner.hits} ${st.winner.hits === 1 ? 'acierto' : 'aciertos'} · ${st.winner.misses} ${st.winner.misses === 1 ? 'fallo' : 'fallos'}${st.winner.byDraw ? ' · salió en el desempate' : ''}${st.winner.byTime ? ' · empate en correctas: ganó por más tiempo guardado' : ''}${st.winner.byExtra ? ' · ganó en la pregunta extra' : ''}`]) : '✔ Ganador aceptado'; }
      // Pregunta paso a paso (pedido de Cote): solo se puede apretar el botón del paso que toca; los demás quedan
      // bloqueados en blanco y negro. 1) Poner rosko en pantalla → 2) Iniciar pregunta → 3) Correcta / Incorrecta / Pasa
      // (con Correcta se sigue en el paso 3; con Incorrecta o Pasa el rosko sale y se vuelve al paso 1)
      const step = stepOf(st);
      $$('.w-keys button').forEach((b) => { b.disabled = step !== 3; });
      // La Corona de Frida: durante la pregunta extra, «Correcta» e «Incorrecta» de abajo (en su lugar de siempre) la responden
      if (first.frida) {
        const xk = !!st.extra;
        $$('.w-keys [data-do]').forEach((b) => { const base = b.classList.contains('w-hit') ? 'hit' : b.classList.contains('w-miss') ? 'miss' : 'pass'; b.dataset.do = xk && base !== 'pass' ? `x${base}` : base; if (xk) b.disabled = base === 'pass'; });
      }
      $('#w-clock').textContent = st.runningSince ? '⏱ Pregunta en curso' : '▶ Iniciar pregunta';
      $('#w-clock').classList.toggle('on', !!st.runningSince);
      $('#w-show').textContent = st.onScreen ? `📺 ${N.Obj} en pantalla ✓` : `📺 Poner ${N.obj} en pantalla`; // La Corona de Frida: «📺 Poner corona en pantalla» (Cote, 1 ene)
      $('#w-show').classList.toggle('on', !!st.onScreen);
      $('#w-show').classList.toggle('w-opt', step === 2 && !st.onScreen); // salió solo: volver a ponerlo es opcional, el paso que sigue es «Iniciar pregunta»
      $('#w-show').disabled = !(step === 1 || (step === 2 && !st.onScreen)) || !!st.rankDue; // se puede volver a poner si salió solo
      // Ranking de la Trivia del Rosko (pedido de Cote): se despliega en la pantalla del local y a un costado del GC
      $('#w-rank').disabled = !st.rank && !!st.rankLate; // últimos 60 s: el ranking se revela al final (Cote, 24 nov)
      $('#w-rank').textContent = st.rank ? '🏅 Recoger ranking (está en pantalla)' : st.rankLate ? '🔒 Últimos 60 segundos: el ranking se revela al final' : st.rankDue ? `📊 Terminaron ${st.rankEvery || 2} rondas: despliega el ranking de la Trivia (obligatorio)` : '🏅 Desplegar ranking de la Trivia (top 10)';
      $('#w-rank').hidden = !st.rankReady && !st.rank; // solo una vez completadas 2 rondas (Cote, 27 dic)
      $('#w-rank').classList.toggle('on', !!st.rank);
      $('#w-rank').classList.toggle('due', !!st.rankDue); // paso obligatorio cada 2 rondas (pedido de Cote, 21 nov)
      if (st.rankDue && !st.runningSince) $('#w-question').innerHTML = `<b>📊 Terminaron ${st.rankEvery || 2} rondas.</b> Antes de la próxima pregunta, despliega el ranking de la ${N.trivia} en pantalla (botón de abajo).`;
      // La Corona con el ranking desplegado (Cote, 2 ene: «que se vean los botones para seguir en la misma pantalla»): sin el recuadro
      // «Pulsa Iniciar pregunta…», así «Recoger ranking» queda a la vista con la lista corta
      $('#w-question').hidden = !!(st.frida && st.rank && !st.runningSince && !st.aviso);
      $('#w-ranklist').hidden = true; // el ranking desplegado va arriba, grande (pedido de Cote, 21 nov)
      const rk = $('#w-rankann');
      const rkKey = st.rank ? JSON.stringify([st.rank, st.rankPlayers, !!(st.crowdWinner || st.winner)]) : '';
      if (rk.dataset.k !== rkKey) { rk.dataset.k = rkKey; rk.innerHTML = st.rank ? window.rankAnnHtml(st.rank, st.rankPlayers, !!(st.crowdWinner || st.winner), N.laTrivia, st.frida ? 3 : 0) : ''; window.fitRankNames(rk); } // nombres completos: se achica la letra, no se cortan
      $('#w-clock').disabled = step !== 2 || !!st.rankDue || !!st.aviso;
      // Aviso entre turnos (Cote, 2 ene): «Se le acabó el tiempo a…» / «¡… completó La Corona de Frida!» unos segundos en las
      // pantallas; mientras tanto «Iniciar pregunta» espera. Al final de La Corona, el tercer lugar antes del ganador.
      if (st.aviso) {
        const a = st.aviso;
        $('#w-question').innerHTML = `<div class="w-aviso"><small>${a.kind === 'corona' ? '🎉 En pantalla: ¡completó la corona!' : '⏱ En pantalla: se acabó el tiempo'}</small><b>${esc(a.name)}</b><span>✔ ${a.hits} ${a.hits === 1 ? 'correcta' : 'correctas'} · ✘ ${a.misses} ${a.misses === 1 ? 'incorrecta' : 'incorrectas'} · ¡Felicitaciones!</span>${a.next ? `<i>En unos segundos: turno de ${esc(a.next)}</i>` : ''}</div>`;
        $('#w-show').disabled = true;
      } else if (st.tercero) {
        const t = st.tercero;
        $('#w-question').innerHTML = `<div class="w-aviso"><small>🥉 En pantalla: el tercer lugar</small><b>${esc(t.name)}</b><span>✔ ${t.hits} · ✘ ${t.misses} · después, el ganador</span></div>`;
      }
      $('#w-undo').disabled = !st.canUndo;
      $('#w-back').disabled = !st.canUndo; // a la vista junto a los botones del paso (pedido de Cote, 27 nov): vuelve 1 paso con el tiempo pausado
      $('#w-undo').hidden = !!st.crowdWinner; // con el ganador (ya sin «Aceptar»), «Un paso atrás» sigue a mano por si fue un error
      $('#w-swap').hidden = st.players.length < 2;
      // (Cote, 27 dic: «después abajo aparecen los roscos de las personas. Que es lo mismo que se ve en todas las pantallas»): los
      // roscos de los concursantes ya no van en el panel (las pantallas siguen igual)
      if ($('#w-wheels')) $('#w-wheels').innerHTML = st.players.map((_, i) => `<div class="wheel-box ${i === st.turn ? 'on' : 'off'}">${wheelSVG(st, i)}</div>`).join(''); // sin elegir letra tocando la rueda (Cote, 12 dic: «no debería existir esa opción»)
      // Pedido de Cote (20 nov): las instrucciones desaparecen al empezar; con el ganador aceptado desaparece el juego y
      // queda solo lo que viene (ganador de la Trivia, ranking y el menú); mientras se juega, el menú queda plegado
      const started = !!st.runningSince || st.players.some((p) => p.status.some((x) => x !== 'pending'));
      $('#rosco-ctl').classList.toggle('rosco-started', started);
      $('#rosco-ctl').classList.toggle('rosco-done', !!st.winAccepted);
      // «El panel del animador tiene que ser una pura pantalla» (Cote, 27 dic): hasta el ganador, el menú plegado y sin lo de abajo
      // (el QR de la sala va en el sorteo de concursantes, donde está la inscripción; styles.css)
      window.setNavFold(!st.winAccepted);
      document.body.classList.toggle('rosco-jugando', !st.winAccepted);
    };
    const toggleClock = () => { if (stepOf(st) === 2) act('start'); };
    app.onclick = (e) => {
      const pk = e.target.closest('[data-pick]'); // La Corona: la alternativa que eligió el concursante
      if (pk && !pk.disabled && stepOf(st) === 3) return void act(pk.dataset.good === '1' ? 'hit' : 'miss', { pick: Number(pk.dataset.pick) });
      const btn = e.target.closest('[data-do]');
      if (btn && !btn.disabled) return void act(btn.dataset.do);
    };
    $('#w-clock').onclick = toggleClock;
    $('#w-show').onclick = () => { if (!st.onScreen && stepOf(st) <= 2 && stepOf(st) > 0) act('show', { on: true }); };
    $('#w-rank').onclick = () => act('rank', { on: !st.rank });
    // Resultados del público en un solo botón verde (pedido de Cote, 25 nov): como en El Festival (Cote, 27 dic: «mostrar el
    // tercer lugar, luego el segundo y luego el gran ganador. Con papelitos»), cada toque revela un lugar y el último, al
    // ganador; la tabla de posiciones entra sola después del ganador (antes: la tabla 8 s y después la tómbola)
    $('#w-crowd').onclick = async () => {
      const b = $('#w-crowd'); if (b.disabled) return;
      b.disabled = true;
      try { await act('crowdwin'); } finally { setTimeout(() => { b.disabled = false; }, 1300); }
    };
    $('#w-tie').onclick = async () => { try { await api('POST', `/api/wheels/${id}/tiebreak`); } catch (err) { fail(err); } };
    if (fromBank) $('#w-newq').onclick = async () => {
      if (!confirm('¿Cambiar todas las preguntas por otras del banco? El rosko se reinicia.')) return;
      try { await api('POST', `/api/wheels/${id}/newquestions`); route(); } catch (err) { fail(err); }
    };
    const onKey = (e) => {
      if (!st || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      const map = { a: 'hit', f: 'miss', p: 'pass' };
      if (k === ' ') { e.preventDefault(); toggleClock(); } else if (map[k] && stepOf(st) === 3) act(map[k]);
    };
    document.addEventListener('keydown', onKey);
    const stopClocks = startClocks(() => st);
    const off = watch(id, apply, () => { location.hash = '#/ruedas'; });
    return () => { off(); stopClocks(); document.removeEventListener('keydown', onKey); document.body.classList.remove('rosco-jugando'); };
  };

  // ---------- Público: solo la rueda ----------
  async function publicView(kind, id) {
    if (!id) {
      const list = await openWheels();
      const quiet = kind === 'obs' || document.body.classList.contains('full');
      if (!list.length && quiet) {
        // En OBS no se muestra ningún cartel de espera: queda transparente hasta que exista un rosko
        if (kind === 'obs') document.body.classList.add('obs');
        app.innerHTML = '';
        const timer = setInterval(async () => { if ((await openWheels()).length) route(); }, 4000);
        return () => { clearInterval(timer); document.body.classList.remove('obs'); };
      }
      if (!list.length) return waiting(openWheels);
      if (list.length > 1 && !quiet) {
        app.innerHTML = `<div class="panel" style="max-width:520px;margin:6vh auto 0"><h1>Elige el juego</h1>
          <div style="display:grid;gap:10px;margin-top:14px">${list.map((w) => `<a class="btn primary" style="text-align:center;padding:14px;font-size:1.1rem;border-radius:14px" href="#/${kind}/${w.id}">${esc(w.name)}</a>`).join('')}</div></div>`;
        return undefined;
      }
      id = list[0].id;
    }
    let st = null;
    let lastQuestion = null;
    let wonBy = null;
    // Tarjeta de la pregunta: insignia con la letra, encabezado («Con la A») y el enunciado
    const questionCard = (state) => {
      if (!state.question) return '';
      const cut = state.question.indexOf(': ');
      const head = cut > 0 ? state.question.slice(0, cut) : '';
      const body = cut > 0 ? state.question.slice(cut + 2) : state.question;
      const c = state.players[state.turn];
      return `<aside class="obs-question ${qLen(state.question)} ${state.question !== lastQuestion ? 'pop' : ''}"><span class="obs-badge">${esc(state.letters[c.current])}</span>
        ${head ? `<span class="obs-head">${esc(head)}</span>` : ''}<span class="obs-text">${esc(body)}</span></aside>`;
    };
    // La Corona de Frida: la pregunta extra del desempate (Cote, 31 dic), con el nombre del empatado al que le toca
    const extraCard = (state) => {
      const x = state.extra; const cut = x.q.indexOf(': ');
      return `<aside class="obs-question ${qLen(x.q)}"><span class="obs-badge">+</span><span class="obs-head">Pregunta extra</span><span class="obs-text"><b class="obs-xname">${esc(x.name)}</b>${esc(cut > 0 ? x.q.slice(cut + 2) : x.q)}</span></aside>`;
    };
    // Respuesta acertada: se muestra unos segundos y se retira sola
    let lastReveal = 0;
    let revealTimer = null;
    const revealLeft = (state) => (state.reveal ? 4000 - (Date.now() + state.offset - state.reveal.at) : 0);
    const revealCard = (state, cls) => {
      if (revealLeft(state) <= 0) return '';
      const fresh = state.reveal.at !== lastReveal;
      return `<aside class="${cls} ${fresh ? 'pop' : ''}" data-reveal><span class="rv-head">✔ Letra ${esc(state.reveal.letter)}</span><span class="rv-answer">${esc(state.reveal.answer)}</span></aside>`;
    };
    const hideReveal = () => $$('[data-reveal]').forEach((el) => { el.hidden = true; });
    // Aviso en el centro del GC al apretar «Incorrecta» o «Pasa» (pedido de Cote): dura 1,5 s y suena
    let lastFlash = 0;
    let flashTimer = null;
    const flashLeft = (state) => (state.flash ? 1500 - (Date.now() + state.offset - state.flash.at) : 0);
    const flashCard = (state) => {
      if (flashLeft(state) <= 0) return '';
      const f = state.flash;
      return f.kind === 'miss'
        ? `<div class="obs-flash miss" data-flash><b>✘ Incorrecto</b>${f.answer ? `<span>La respuesta correcta era</span><em>${esc(f.answer)}</em>` : ''}</div>`
        : `<div class="obs-flash pass" data-flash><b>↷ ${esc(f.name)} pasa</b></div>`;
    };
    const scheduleFlash = (state) => {
      if (!state.flash || flashLeft(state) <= 0) return;
      if (state.flash.at !== lastFlash) {
        lastFlash = state.flash.at;
        const name = state.flash.kind === 'miss' ? 'miss' : 'pass';
        sfx.played.push(name);
        const c = sfx.unlock(); // en OBS el audio queda activo sin tocar la pantalla
        if (c && c.state !== 'running') Promise.resolve(c.resume()).then(() => sfx.play(name)).catch(() => {}); else sfx.play(name);
      }
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => $$('[data-flash]').forEach((el) => el.remove()), Math.max(0, flashLeft(state)));
    };
    const scheduleRevealEnd = (state) => {
      clearTimeout(revealTimer);
      if (!state.reveal) return;
      lastReveal = state.reveal.at;
      revealTimer = setTimeout(() => { hideReveal(); if (!state.question && $('#pw') && $('.pw-title')) $('#pw').classList.add('pw-idle'); }, Math.max(0, revealLeft(state)));
    };
    document.body.classList.add('wheel-screen');
    if (kind === 'obs') document.body.classList.add('obs');
    app.innerHTML = '<div id="pw"></div>';
    const stopClocks = startClocks(() => st);
    const WIN_HOLD_MS = 15000;
    let winTimer = null;
    const leave = () => { document.body.classList.remove('corona-on', 'rk-wingrande'); clearTimeout(crT); removeEventListener('resize', crFit); const pw = $('#pw'); if (pw) pw.classList.remove('pw-idle'); rankV.hide(); clearTimeout(shrinkTimer); clearTimeout(tickTimer); clearTimeout(winTimer); document.body.classList.remove('wheel-screen', 'obs'); };
    // Efectos de sonido del tablero del DJ: acierto, fallo, paso y ganador
    let heard = null;
    let celebrado = 0; // La Corona: el aviso «completó La Corona de Frida» que ya sonó
    const soundFor = (s) => {
      const sum = (what) => s.players.reduce((n, c) => n + c.status.filter((x) => x === what).length, 0);
      const now = { hit: sum('hit'), miss: sum('miss'), pass: sum('pass'), win: !!s.winner, rk: !!s.rank };
      const was = heard;
      heard = now;
      if (!was || !sfx.aqui()) return; // el primer estado no suena; suena en el tablero y en el GC (Cote, 1 ene)
      const gc = !document.body.classList.contains('full') && !s.frida; // en el GC de El Rosko el fallo y el paso ya suenan con su aviso (scheduleFlash): no dos veces; La Corona no tiene ese aviso, así que suenan aquí (revisión de la noche: en el GC no sonaban)
      const name = now.win && !was.win ? 'win' : now.hit > was.hit ? 'hit' : gc ? '' : now.miss > was.miss ? 'miss' : now.pass > was.pass ? 'pass' : '';
      if (name) { sfx.played.push(name); sfx.play(name); }
      // El ranking de la Trivia se despliega en pantalla: «resultados», los timbales (revisión 2, 2 ene: quedaba en silencio)
      else if (now.rk && !was.rk) { sfx.played.push('resultados'); sfx.play('resultados'); }
      // La Corona: completó las cinco letras (Cote, 2 ene: «tienes que hacer una celebración, tirar papelitos»): con los papelitos,
      // el «ta-dá» de celebración, después de la campanita del acierto (revisión de la noche: no tenía sonido propio)
      const av = s.aviso && s.aviso.kind === 'corona' ? s.aviso.at : 0;
      if (av && av !== celebrado) { celebrado = av; setTimeout(() => { sfx.played.push('tada'); sfx.play('tada'); }, 450); }
    };
    // Reloj sonoro del tablero del DJ: tic-tac mientras corre el tiempo, cada vez más rápido,
    // y una alarma cuando se agota.
    let tickTimer = null;
    let flip = false;
    let alarmed = null;
    let running = null; // { turn, key } del reloj que venía corriendo
    const alarm = (key) => { if (alarmed === key) return; alarmed = key; sfx.played.push('alarm'); sfx.play('alarm'); };
    const tickLoop = () => {
      clearTimeout(tickTimer);
      tickTimer = null;
      if (!st || !st.runningSince || st.winner || !sfx.aqui()) return; // el tic-tac en el tablero y en el GC (Cote, 1 ene)
      const left = st.players[st.turn].remainingMs - (Date.now() + st.offset - st.runningSince);
      if (left <= 0) { alarm(`${st.turn}:${st.runningSince}`); return; }
      sfx.ticks++;
      sfx.play(flip ? 'tock' : 'tick');
      flip = !flip;
      // El ritmo sube de forma pareja: 1 tic por segundo con el tiempo completo, hasta 5 por segundo
      // cuando quedan 5 segundos, y así se mantiene hasta el final.
      const total = Math.max(6, st.seconds || 120) * 1000;
      const rate = left <= 5000 ? 5 : 1 + 4 * Math.min(1, Math.max(0, (total - left) / (total - 5000)));
      const gap = 1000 / rate;
      tickTimer = setTimeout(tickLoop, Math.min(gap, left + 30));
    };
    const clockSound = (s) => {
      // Si el reloj que corría llegó a cero (el servidor ya pasó el turno), suena la alarma
      if (running && s.players[running.turn] && s.players[running.turn].remainingMs <= 0 && sfx.aqui()) alarm(running.key);
      running = s.runningSince && !s.winner ? { turn: s.turn, key: `${s.turn}:${s.runningSince}` } : null;
      if (!running) { clearTimeout(tickTimer); tickTimer = null; } else if (!tickTimer) tickLoop();
    };
    let shrinkTimer = null;
    // Ranking vertical: 5 primeros en grande y el resto en columnas, por páginas que cambian solas; se actualiza cada 5 s
    const rankV = (() => {
      let id = null; let data = null; let page = 0; let tPoll = null; let tPage = null; let cap = 60; let capFor = '';
      const PAGE_MS = 8000;
      const cols = () => (innerWidth >= 700 ? 3 : 2);
      const load = async () => { if (!id) return; const d = await api('GET', `/api/wheels/${id}/ranking`).catch(() => null); if (d && id) { data = d; paint(); } };
      // Cada columna en su propio recuadro (pedido de Cote): 6, 7, 8… hacia abajo y luego la columna siguiente
      const colsOf = (chunk, from) => {
        const n = cols(); const rows = Math.max(1, Math.ceil(chunk.length / n)); let out = '';
        for (let c = 0; c < n; c++) {
          const part = chunk.slice(c * rows, c * rows + rows);
          out += `<ol class="rv-col">${part.map((t, i) => `<li><em>${from + 6 + c * rows + i}</em><b>${esc(t.name)}</b><i>${t.score}</i></li>`).join('')}</ol>`;
        }
        return out;
      };
      // Antes de empezar: «¡Pronto! Ya comenzamos» y la lista de todos los que están en la sala, en muchas columnas, de a
      // 80 por página (pedido de Cote: que se vea la cantidad de gente que participa)
      // Todos los participantes caben siempre en la pantalla (pedido de Cote): con pocos, grandes; con muchos, más columnas
      // y letra más chica. Se actualiza cada 5 s a medida que entra gente (sin páginas).
      const peopleHTML = () => {
        const all = data.people || [];
        return `<div class="rv-soon small"><b>¡Pronto!</b><span>Ya comenzamos</span><small class="rv-howto">Elegimos 3 participantes al azar entre los inscritos</small></div>
          <div class="rv-people"><small>${all.length} ${all.length === 1 ? 'persona participando' : 'personas participando'}</small>
            <ul>${all.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`;
      };
      const layoutPeople = () => {
        window.fitOneLine($('.rv-howto')); // las instrucciones en una línea (pedido de Cote)
        const ul = $('.rv-people ul');
        if (!ul) return;
        const items = Array.from(ul.children);
        const n = items.length;
        if (!n) return;
        const W = ul.clientWidth; const H = ul.clientHeight;
        const font = getComputedStyle(items[0]);
        if (!layoutPeople.c) layoutPeople.c = document.createElement("canvas").getContext("2d");
        const ctx = layoutPeople.c;
        ctx.font = `${font.fontWeight} 100px ${font.fontFamily}`;
        const longest = Math.max(...items.map((li) => ctx.measureText(li.textContent.toUpperCase()).width)) / 100; // ancho por cada px de letra
        const GAP = 0.03 * W; const LH = 1.3;
        let best = { size: 0, cols: 1 };
        for (let cols = 1; cols <= 10; cols++) {
          const rows = Math.ceil(n / cols);
          const colW = (W - GAP * (cols - 1)) / cols;
          const size = Math.min(H / (rows * LH), colW / longest, innerHeight * 0.06);
          if (size > best.size) best = { size, cols };
        }
        ul.style.setProperty('--cols', best.cols);
        ul.style.setProperty('--rows', Math.ceil(n / best.cols));
        ul.style.fontSize = `${Math.max(5, best.size * 0.97).toFixed(1)}px`;
      };
      const html = (from, chunk, pages) => {
        const top = data.list.slice(0, 5);
        // Sin QR en la pantalla vertical (pedido de Cote). Si todavía nadie juega: «¡Pronto! Ya comenzamos»
        return `<div class="rv-rank"><header class="rv-head"><div class="rv-title"><b>Resultados</b><span>La ${nm(st).trivia}</span>${top.length ? `<small>${data.players} ${data.players === 1 ? 'persona jugando' : 'personas jugando'}</small>` : ''}</div></header>
          ${top.length ? `<ol class="rv-top">${top.map((t, i) => `<li><em>${i + 1}</em><b>${esc(t.name)}</b><i>${t.score} pts</i></li>`).join('')}</ol>
          <div class="rv-rest" style="--cols:${cols()}">${colsOf(chunk, from)}</div>
          <footer class="rv-pages">${pages > 1 ? `Puestos ${from + 6} al ${from + 5 + chunk.length} · página ${page + 1} de ${pages}` : ''}</footer>`
    : peopleHTML()}</div>`;
      };
      const fitNames = () => {
        layoutPeople();
        $$('.rv-top b, .rv-col b').forEach((b) => {
          b.style.fontSize = '';
          let f = parseFloat(getComputedStyle(b).fontSize);
          const min = f * 0.45;
          for (let i = 0; i < 30 && b.scrollWidth > b.clientWidth + 1 && f > min; i++) { f *= 0.94; b.style.fontSize = `${f.toFixed(1)}px`; }
        });
      };
      const paint = () => {
        if (!id || !data) return;
        const rest = data.list.slice(5);
        // Cuántos caben en una página: se prueba y se ajusta a lo que de verdad cabe en la pantalla
        const key = `${innerWidth}x${innerHeight}`;
        if (capFor !== key) { capFor = key; cap = 90; }
        for (let tries = 0; tries < 40; tries++) {
          const pages = Math.max(1, Math.ceil(rest.length / cap));
          page %= pages;
          const from = page * cap;
          $('#pw').innerHTML = html(from, rest.slice(from, from + cap), pages);
          // Nombres en una sola línea (pedido de Cote): cada nombre largo se achica hasta caber en su columna
          fitNames();
          const box = $('.rv-rest');
          if (!box || box.scrollHeight <= box.clientHeight + 1 || cap <= cols()) break;
          cap = Math.max(cols(), cap - cols());
        }
      };
      return {
        show(wid) {
          document.body.classList.add('rv-on');
          if (id === wid) return;
          id = wid; page = 0; data = null;
          load(); clearInterval(tPoll); clearInterval(tPage);
          tPoll = setInterval(load, 5000);
          tPage = setInterval(() => { page++; paint(); }, PAGE_MS);
        },
        hide() { document.body.classList.remove('rv-on'); if (!id) return; id = null; clearInterval(tPoll); clearInterval(tPage); },
      };
    })();

    // ---------- La Corona de Frida: GC y tablero con el diseño aprobado por Cote (1 ene) ----------
    // Boceto de 1920×1080 (medidas exactas): la corona de flores reales al centro con las letras F-R-I-D-A en pantallitas
    // redondas (fucsia con letra amarilla; verde si es correcta, roja si es incorrecta; la letra en turno más grande con
    // borde amarillo); arriba «LA CORONA DE FRIDA»; la pregunta a la izquierda y el lado derecho libre para el animador;
    // el QR chico abajo a la izquierda; abajo, las cuatro alternativas; los participantes con los colores de la bandera de
    // México (el rojo cambiado por fucsia); márgenes de 48 px en espejo, logos incluidos. La respuesta no se muestra: la
    // alternativa elegida se pone verde con ✔ o roja con ✘; con «Pasa», «PASA» grande en fucsia. Cuando la corona no está
    // en pantalla, en el GC quedan el marcador y los logos y, abajo, el GC con lo que estamos jugando (Cote, 1 ene).
    // En OBS el fondo es transparente; en el tablero, el del tablero mexicano (tema-mexicana.css, #corona).
    const CR_LOGOS = { kennedy: 'logo-kennedy.png', frida: 'logo-frida.png' };
    const CR_RING = { s: 1.2, x: 491.4, y: 30 }; // el círculo de flores: escala y esquina (tema-mexicana.css, #corona .crn-ring)
    const crFit = () => {
      const box = $('#corona'); if (!box) return;
      const k = Math.min(innerWidth / 1920, innerHeight / 1080);
      box.style.transform = `translate(${((innerWidth - 1920 * k) / 2).toFixed(1)}px, ${((innerHeight - 1080 * k) / 2).toFixed(1)}px) scale(${k.toFixed(4)})`;
      // la pregunta entera: si es larga, se achica la letra hasta que la caja no pase sobre el QR
      const qp = box.querySelector('.crn-q p'); const qb = box.querySelector('.crn-q');
      if (qp && qb) { let f = 38; qp.style.fontSize = ''; qp.style.lineHeight = ''; while (qb.offsetTop + qb.offsetHeight > 850 && f > 22) { f -= 2; qp.style.fontSize = `${f}px`; qp.style.lineHeight = `${Math.round(f * 1.26)}px`; } }
      box.querySelectorAll('.crn-p i, .crn-alt span').forEach((el) => window.fitOneLine(el, 10)); // nombres y alternativas enteros: se achica la letra
    };
    let crT = null; let crKey = '';
    const coronaHTML = (st, full) => {
      const now = Date.now() + (st.offset || 0);
      const onGC = st.onGC != null ? st.onGC : st.onScreen;
      const res = st.result && !st.runningSince && now - st.result.at < st.result.ms ? st.result : null;
      // en el tablero la corona queda siempre; en el GC, solo cuando está en pantalla (con el ranking desplegado, el ranking).
      // Con la pregunta extra del empate, también en el GC: la corona y el QR, con los nombres abajo en la fila de siempre
      // (revisión 3, 3 ene: sin la corona, la fila de nombres subía sobre la gente de la cámara y quedaba bajo la pregunta)
      const crown = !st.rank && (full || onGC || !!res || !!st.extra);
      const pi = res ? res.turn : st.turn; const p = st.players[pi] || st.players[0];
      const curLi = res ? res.li : p.active && (onGC || full) ? p.current : -1;
      const n = st.letters.length;
      // La corona mucho más grande (Cote, 2 ene: «La corona de Frida tiene que ser mucho más grande. En el juego me refiero.»):
      // CR_RING dice dónde va el círculo de flores (antes 781×786 en 570.7, 127.4; ahora ×1,2) y las pantallitas van sobre él
      const K = CR_RING.s;
      const dots = st.letters.map((ch, i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
        const x = CR_RING.x + K * (389.3 + 319.9 * Math.cos(a)); const y = CR_RING.y + K * (404.9 + 319.9 * Math.sin(a));
        const stt = p.status[i]; const cur = i === curLi;
        const fill = stt === 'hit' ? '#12924a' : stt === 'miss' ? '#d7202f' : '#e4007c';
        const r = (cur ? 64 : 51.2) * K; const f = (v) => (v * K).toFixed(1);
        return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${cur ? '#ffc51f' : '#fff3dc'}" stroke-width="${f(cur ? 7.3 : 3.7)}" filter="url(#crn-s)"/>
          <ellipse cx="${x.toFixed(1)}" cy="${(y - (cur ? 32 : 25.6) * K).toFixed(1)}" rx="${f(cur ? 39.7 : 31.7)}" ry="${f(cur ? 16.6 : 13.3)}" fill="#fff" opacity=".16"/>
          <text x="${x.toFixed(1)}" y="${(y + (cur ? 23.7 : 18.9) * K).toFixed(1)}" font-family="Alfa Slab One, Georgia, serif" font-size="${f(cur ? 67.6 : 54)}" text-anchor="middle" fill="#ffe14a" stroke="#5a0030" stroke-opacity=".5" stroke-width="1.4" paint-order="stroke">${esc(ch)}</text></g>`;
      }).join('');
      const FLAG = ['g', 'w', 'r']; // bandera de México: verde, blanco (crema) y fucsia (en vez del rojo)
      const players = `<div class="crn-ps">${st.players.map((c, i) => `<div class="crn-p crn-${FLAG[i % 3]} ${i === (res ? res.turn : st.turn) && !st.finished && !st.aviso ? 'crn-c' : ''}">
          <b data-timer="${i}" data-fmt="ms">${clockMS(c.remainingMs)}</b><div><i>${esc(c.name)}</i><span><em class="crn-o">✔ ${c.hits}</em><em class="crn-x">✘ ${c.misses}</em>${c.place ? `<small>${esc(c.place)}</small>` : ''}</span></div></div>`).join('')}</div>`;
      const logo = CR_LOGOS[document.body.dataset.venue || ''];
      const logos = `<div class="crn-logos"><img src="krb-stage.svg" alt="">${logo ? `<i></i><img src="${logo}" alt="">` : ''}</div>`;
      // la pregunta: «Con la F: …» → «EMPIEZA CON F»; «Contiene la I: …» → «CONTIENE LA I»
      const qtext = res ? res.q : st.runningSince ? st.question : '';
      let qbox = '';
      if (st.extra) qbox = `<div class="crn-q"><div class="crn-pp"></div><div class="crn-h"><b>+</b><span>PREGUNTA EXTRA</span></div><p><strong>${esc(st.extra.name)}</strong> ${esc(st.extra.q.replace(/^[^:]*:\s*/, ''))}</p></div>`;
      else if (crown && qtext) {
        const m = qtext.match(/^(Con la|Contiene la)\s+(\S+):\s*([\s\S]*)$/);
        const letter = m ? m[2] : st.letters[curLi] || '';
        qbox = `<div class="crn-q"><div class="crn-pp"></div><div class="crn-h"><b>${esc(letter)}</b><span>${m && m[1] === 'Contiene la' ? 'CONTIENE LA' : 'EMPIEZA CON'} ${esc(letter)}</span></div><p>${esc(m ? m[3] : qtext)}</p></div>`;
      }
      const opts = crown && qtext ? (res ? res.options : st.crowd && st.crowd.options) : null;
      const pasa = res && res.kind === 'pass' && now - res.at >= 900; // «Pasa»: primero las alternativas y luego «PASA» grande
      const av = st.aviso;
      const alts = av ? (crown ? avisoCorona(av) : '') : pasa ? '<div class="crn-pasa">PASA</div>' : opts && opts.length ? `<div class="crn-ta">ALTERNATIVAS</div><div class="crn-as">${opts.map((o, i) => {
        const ok = res && res.kind === 'hit' && res.pick === i; const no = res && res.kind === 'miss' && res.pick === i;
        return `<div class="crn-alt ${ok ? 'ok' : no ? 'no' : ''}"><b>${ok ? '✔' : no ? '✘' : 'ABCD'[i] || i + 1}</b><span>${esc(o)}</span></div>`;
      }).join('')}</div>` : '';
      const qrBox = crown || full ? `<div class="crn-qr">${qr(joinUrl())}<span>Escanea el código QR con tu celular</span></div>` : '';
      const stage = `<div id="corona" class="${full ? 'crn-full' : 'crn-obs'}${crown ? '' : ' crn-off'}">${crown ? `<img class="crn-ring" src="img/corona-frida.webp" alt="">
        <svg class="crn-letters" viewBox="0 0 1920 1080" width="1920" height="1080"><defs><filter id="crn-s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2.7" stdDeviation="3.7" flood-opacity=".55"/></filter></defs>${dots}</svg>
        <div class="crn-title">LA CORONA DE FRIDA</div>` : ''}${players}${qbox}${qrBox}${alts}${logos}</div>`;
      // En el GC, con la corona fuera de pantalla: abajo el GC con lo que estamos jugando (Cote, 1 ene: «tiene que ir siempre el GC. Abajo»)
      const bar = !full && !crown && !st.rank ? (av ? barAviso(st) : barHTML(st)) : '';
      // re-dibujo a tiempo: cuando «PASA» reemplaza a las alternativas y cuando termina el resultado
      clearTimeout(crT);
      if (res) { const left = res.at + res.ms - now; const toPasa = res.kind === 'pass' && !pasa ? res.at + 900 - now : left; crT = setTimeout(() => { if (st === curSt) onWheel(st); }, Math.max(30, Math.min(left, toPasa) + 30)); }
      return stage + bar + (av && av.kind === 'corona' ? papelitos(av.at) : '');
    };
    // Aviso entre turnos (Cote, 2 ene): «Se le acabó el tiempo a Juanito, completó tantas positivas, tantas negativas.
    // Felicitaciones. Y cambia a los 3 segundos» (El Rosko y La Corona); en La Corona, al completar las cinco, «¡… completó La
    // Corona de Frida!» con papelitos. Con la corona en pantalla va a la derecha (donde van las alternativas y «PASA»); en el GC,
    // sin la corona, en el GC de abajo.
    const cuenta = (a) => `✔ ${a.hits} ${a.hits === 1 ? 'correcta' : 'correctas'} · ✘ ${a.misses} ${a.misses === 1 ? 'incorrecta' : 'incorrectas'}`;
    const avisoCorona = (a) => (a.kind === 'corona'
      ? `<div class="crn-aviso crn-aviso-full"><b>¡${esc(a.name)}</b><small>completó La Corona de Frida!</small><span>${cuenta(a)}</span><em>¡Felicitaciones!</em></div>`
      : `<div class="crn-aviso"><small>Se le acabó el tiempo a</small><b>${esc(a.name)}</b><span>${cuenta(a)}</span><em>¡Felicitaciones!</em></div>`);
    const barAviso = (st) => {
      const a = st.aviso; const N = nm(st);
      const main = a.kind === 'corona' ? `¡${a.name} completó ${N.game}!` : `Se le acabó el tiempo a ${a.name}`;
      return `<div id="vg" class="on rk-bar rk-aviso th-${esc(document.body.dataset.venue || 'frida')}"><div class="vg-bar">
        <div class="vg-tag"><small>${a.kind === 'corona' ? '¡Felicitaciones!' : 'Se acabó el tiempo'}</small><b>${esc(N.game)}</b></div>
        <div class="vg-main"><b style="--n:${main.length}">${esc(main)}</b><span>${cuenta(a)} · ¡Felicitaciones!</span></div>
        <div class="vg-side score"><small>${a.kind === 'corona' ? 'Correctas' : 'Tiempo'}</small><b>${a.kind === 'corona' ? `${a.hits} de ${st.letters.length}` : '0:00'}</b></div></div></div>`;
    };
    // Papelitos de celebración (no banderitas) que caen por toda la pantalla; siempre los mismos (así no se reinician al redibujar)
    const papelitos = (seed) => {
      const colors = ['#e4007c', '#ffb400', '#00a6a6', '#2e9e4f', '#d7263d', '#fff3dc'];
      return `<div class="confetti crn-papel" data-at="${seed}">${Array.from({ length: 70 }, (_, i) => `<i style="left:${((i * 37) % 100).toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${((i * 13) % 20) / 10}s;animation-duration:${(2.6 + ((i * 7) % 10) / 4).toFixed(2)}s"></i>`).join('')}</div>`;
    };
    // El GC de abajo con lo que estamos jugando (El Rosko y La Corona de Frida, cuando la rueda no está en pantalla)
    const barHTML = (st) => {
      const c = st.players[st.turn];
      if (!c || st.winner || st.tie || st.finished) return '';
      const N = nm(st);
      const main = `Turno de ${c.name}`;
      return `<div id="vg" class="on rk-bar th-${esc(document.body.dataset.venue || 'frida')}"><div class="vg-bar">
        <div class="vg-tag"><small>Estamos jugando</small><b>${esc(N.game)}</b></div>
        <div class="vg-main"><b style="--n:${main.length}">${esc(main)}</b><span>${c.active ? `Letra ${esc(st.letters[c.current])} · ` : ''}✔ ${c.hits} · ✘ ${c.misses}${c.place ? ` · ${esc(c.place)}` : ''}</span></div>
        <div class="vg-side score"><small>Tiempo</small><b data-timer="${st.turn}"${st.frida ? ' data-fmt="ms"' : ''}>${st.frida ? clockMS(c.remainingMs) : clock(c.remainingMs)}</b></div></div></div>`;
    };
    let curSt = null;
    const paintCorona = (st, full) => {
      curSt = st;
      document.body.classList.add('corona-on');
      const html = coronaHTML(st, full) + (st.rank ? (full ? `<div class="pw-rankwrap crn-rank">${rankHTML(st, 'pw-rank')}</div>` : `<div class="obs-side obs-rankside wide crn-rank">${rankHTML(st, 'obs-rank')}</div>`) : ''); // el ranking de la Trivia de la Corona (en el GC, a la derecha)
      if (html === crKey) return;
      crKey = html;
      $('#pw').innerHTML = html;
      crFit(); requestAnimationFrame(crFit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(crFit);
    };
    addEventListener('resize', crFit);
    // Tablero: cuando vuelve la Sala de juegos (el QR grande en #pw), el QR chico de la esquina (#join-qr) se esconde, para que
    // quede uno solo (revisión 3, 3 ene: en La Corona salían dos QR a la vez). Clase en <body>, sin :has (Chrome antiguo).
    const salaMark = () => document.body.classList.toggle('pw-sala', !!document.querySelector('#pw .fb-idle'));
    const onWheel = (s) => { pintar(s); salaMark(); };
    const pintar = (s) => {
      st = s;
      if (!s.winner || s.rank || s.crowdWinner || s.crowdPodium) document.body.classList.remove('rk-wingrande');
      // La Corona de Frida: su diseño propio en el GC y en el tablero horizontal (el tablero vertical sigue con el ranking)
      const fullNow = document.body.classList.contains('full');
      const corona = st.frida && !st.winner && !st.crowdWinner && !st.crowdPodium && !(kind === 'rueda' && fullNow && innerHeight > innerWidth);
      if (!corona) { document.body.classList.remove('corona-on'); crKey = ''; clearTimeout(crT); }
      if (st.winner || st.crowdWinner || st.crowdPodium) rankV.hide();
      soundFor(s);
      clockSound(s);
      // Ranking desplegado con el ganador ya en pantalla: los resultados finales encima (al recogerlo vuelve la felicitación)
      if (st.rank && (st.winner || st.crowdWinner)) {
        wonBy = null; clearTimeout(winTimer); clearTimeout(shrinkTimer);
        $('#pw').innerHTML = kind === 'obs' && !document.body.classList.contains('full')
          ? `<div class="obs-side obs-rankside wide">${rankHTML(st, 'obs-rank')}</div>`
          : `<div class="pw-rankwrap">${rankHTML(st, 'pw-rank')}</div>`;
        return;
      }
      // Lugares del público antes del ganador, como en El Festival (Cote, 27 dic): el 3.º, luego el 2.º (y después el ganador)
      if (!st.crowdWinner && st.crowdPodium) {
        const full = document.body.classList.contains('full');
        const pd = st.crowdPodium; const x = pd.places[pd.places.length - 1];
        const key = `pod|${pd.at}`;
        clearTimeout(winTimer); clearTimeout(shrinkTimer);
        if (wonBy === key) return;
        wonBy = key;
        if (sfx.aqui(full)) sfx.play('hit'); // el golpe del Festival al revelar un lugar (tablero y GC)
        const ord = x.place === 2 ? '2.º' : '3.er'; const cup = x.place === 2 ? '🥈' : '🥉';
        const before = pd.places.slice(0, -1).map((y) => `${y.place === 2 ? '2.º' : '3.er'} lugar: ${esc(y.name)}`).join(' · ');
        $('#pw').innerHTML = full ? `<div class="win-screen"><div class="win-card"><span class="win-trophy">${cup}</span><span class="win-text">${ord} lugar de la ${nm(st).trivia}</span><span class="win-name" style="--n:${x.name.length}">${esc(x.name)}</span>
              <span class="win-sub">${x.score} puntos${before ? ` · ${before}` : ''}</span></div></div>`
          : `<div class="rosco-winlow"><span class="rosco-winlow-tag">${window.sinEmoji(`${cup} ${ord} lugar · ${nm(st).trivia}`)}</span><b style="--n:${x.name.length}">${esc(x.name)}</b><small>${x.score} puntos${before ? ` · ${before}` : ''}</small></div>`;
        return;
      }
      // Ganador del Rosko en línea (el público): 15 segundos en pantalla y después se retira
      if (st.crowdWinner) {
        const full = document.body.classList.contains('full');
        const cw = st.crowdWinner;
        const key = `crowd|${cw.at}`;
        // Pedido de Cote (27 nov): cuando la tómbola se detiene, el ganador queda 6 s en pantalla y sale solo
        const left = (cw.holdMs ? (cw.rollMs || 0) + cw.holdMs : WIN_HOLD_MS) - (st.now - cw.at);
        clearTimeout(winTimer); clearTimeout(shrinkTimer);
        const gone = () => {
          wonBy = `${key}|gone`;
          $('#pw').innerHTML = full ? `<div id="fb"><div class="fb-idle"><b><i>KRB Stage</i> Sala de juegos</b><div class="fb-idle-qr">${qr(joinUrl())}</div>
            <small>Escanea el código QR con tu celular y prepárate</small></div></div>` : '';
          if (!full && window.gcSalaFin) window.gcSalaFin($('#pw')); // terminó todo (también la Trivia): el GC pasa a la sala de juegos (Cote, 2 ene)
          salaMark();
        };
        if (left <= 0) { if (wonBy !== `${key}|gone`) gone(); return; }
        // La «tómbola» antes del nombre (pedido de Cote, 24 nov): redoble y los mejores pasando, cada vez más lento
        const rollLeft = cw.none || !cw.roll ? 0 : (cw.rollMs || 0) - (st.now - cw.at);
        if (rollLeft > 200) {
          if (wonBy === `${key}|roll`) return;
          wonBy = `${key}|roll`;
          const names = cw.roll.length > 1 ? cw.roll : [cw.name, cw.name];
          $('#pw').innerHTML = full ? `<div class="win-screen cw-roll"><div class="win-card"><span class="win-trophy">🥁</span><span class="win-text">Y el ganador de la ${nm(st).trivia} es…</span><span class="win-name cw-name"></span></div></div>`
            : `<div class="rosco-winlow cw-roll"><span class="rosco-winlow-tag">${window.sinEmoji(`🥁 La ${nm(st).trivia}`)}</span><b class="cw-name"></b><small>Y el ganador es…</small></div>`;
          if (sfx.aqui(full)) sfx.tombola(true); // sonido de tómbola (Cote, 27 dic: «Taca, taca, taca, taca»; antes el redoble)
          let i = 0; let wait = 70; const t0 = Date.now();
          const spin = () => {
            const el = $('#pw .cw-name'); if (!el || wonBy !== `${key}|roll`) return;
            const n = names[i++ % names.length]; el.textContent = n; el.style.setProperty('--n', n.length);
            wait = Math.min(420, wait * 1.07);
            if (Date.now() - t0 + wait < rollLeft) winTimer = setTimeout(spin, wait);
          };
          spin();
          clearTimeout(shrinkTimer); shrinkTimer = setTimeout(() => { if (sfx.aqui(full)) sfx.tombola(false); onWheel({ ...st, now: st.now + rollLeft + 50 }); }, rollLeft + 50);
          return;
        }
        winTimer = setTimeout(gone, left);
        if (wonBy === key) return;
        wonBy = key;
        if (sfx.aqui(full)) sfx.play('win');
        $('#pw').innerHTML = cw.none ? (full ? `<div class="win-screen"><div class="win-card"><span class="win-trophy">🏅</span><span class="win-name" style="--n:17">${nm(st).trivia}</span><span class="win-text">Esta vez nadie sumó puntos</span><span class="win-sub">¡En la próxima!</span></div></div>`
            : `<div class="rosco-winlow"><span class="rosco-winlow-tag">${window.sinEmoji(`🏅 ${nm(st).trivia}`)}</span><b style="--n:17">Nadie sumó puntos</b><small>¡En la próxima!</small></div>`)
          : full ? `<div class="win-screen"><div class="win-card"><span class="win-trophy">🏅</span><span class="win-name" style="--n:${cw.name.length}">${esc(cw.name)}</span>
              <span class="win-text">¡Ganó la ${nm(st).trivia}! ${cw.score} puntos</span><span class="win-sub">¡Felicitaciones!</span></div></div>`
          : `<div class="rosco-winlow"><span class="rosco-winlow-tag">${window.sinEmoji(`🏅 Ganó la ${nm(st).trivia}`)}</span><b style="--n:${cw.name.length}">${esc(cw.name)}</b><small>${cw.score} puntos · ¡Felicitaciones!</small></div>`;
        return;
      }
      // La Corona de Frida (Cote, 2 ene: «tercero y luego el ganador»): primero el tercer lugar, unos segundos, y después el ganador
      if (st.tercero && !st.winner) {
        const full = document.body.classList.contains('full');
        const t = st.tercero; const key = `ter|${t.at}`;
        clearTimeout(winTimer); clearTimeout(shrinkTimer);
        document.body.classList.remove('corona-on'); crKey = '';
        if (wonBy === key) return;
        wonBy = key;
        if (sfx.aqui(full)) sfx.play('hit');
        const sub = `${cuenta(t)} · ${clockMS(t.left)} guardados`;
        $('#pw').innerHTML = full ? `<div class="win-screen crn-ter"><div class="win-card"><span class="win-trophy">🥉</span><span class="win-text">3.er lugar de ${esc(nm(st).game)}</span><span class="win-name" style="--n:${t.name.length}">${esc(t.name)}</span>
              <span class="win-sub">${sub}</span></div></div>`
          : `<div class="rosco-winlow crn-ter"><span class="rosco-winlow-tag">${window.sinEmoji(`🥉 3.er lugar · ${nm(st).game}`)}</span><b style="--n:${t.name.length}">${esc(t.name)}</b><small>${sub}</small></div>`;
        return;
      }
      if (st.winner) {
        // Rosko completo: se retira todo y queda solo la felicitación, en grande
        // Ganador aceptado, en OBS: la felicitación baja a un cartel al centro para dejar ver a la persona
        const full = document.body.classList.contains('full');
        // En OBS la pantalla completa dura 6 s; después baja sola al cartel, aunque el animador no haya aceptado aún
        const sinceWin = st.now - (st.wonAt || st.now);
        // La Corona de Frida: en el GC, directo al cartel de abajo con la corona junto al nombre, nunca la tarjeta grande sobre la gente
        // de la cámara (Cote, 1 ene: «ya no más sobre las cabezas»; revisión 2, 2 ene). El confeti del GC cae igual. El Rosko sigue igual.
        const low = kind === 'obs' && !full && (!!st.frida || sinceWin >= 6000); // el ganador ya no se acepta (Cote, 27 nov): siempre 6 s en grande
        document.body.classList.toggle('rk-wingrande', kind === 'obs' && !full && !low); // los logos de arriba no se montan sobre la tarjeta grande (revisión de la noche)
        clearTimeout(shrinkTimer);
        if (kind === 'obs' && !full && !low) shrinkTimer = setTimeout(() => onWheel({ ...st, now: st.now + (6000 - sinceWin) + 50 }), 6000 - sinceWin + 50);
        // A los 15 s de aceptar al ganador se retira todo: OBS queda limpio y el tablero del DJ pasa al QR
        const left = st.winAccepted ? WIN_HOLD_MS - (st.now - st.winAcceptedAt) : Infinity;
        const cleared = () => {
          wonBy = st.winner.name + '|gone';
          $('#pw').innerHTML = full ? `<div id="fb"><div class="fb-idle"><b><i>KRB Stage</i> Sala de juegos</b><div class="fb-idle-qr">${qr(joinUrl())}</div>
            <small>Escanea el código QR con tu celular y prepárate</small></div></div>` : '';
          salaMark();
        };
        clearTimeout(winTimer);
        if (left <= 0) { if (wonBy !== st.winner.name + '|gone') cleared(); return; }
        if (st.winAccepted) winTimer = setTimeout(cleared, left);
        const key = st.winner.name + (low ? (st.winAccepted ? '|ok' : '|low') : '');
        if (low && wonBy !== key) {
          wonBy = key;
          $('#pw').innerHTML = `<div class="rosco-winlow ${st.winAccepted ? '' : 'hold'}${st.frida ? ' crn-winlow' : ''}">${st.frida ? window.coronaMini('crn-wl') : ''}<span class="rosco-winlow-tag">${window.sinEmoji(`🏆 ${st.winner.full ? 'Completó el rosko' : `Ganó ${nm(st).game}`}`)}</span><b style="--n:${st.winner.name.length}">${esc(st.winner.name)}</b>${window.placeTag(st.winner.place, 'pw-place')}<small>¡Felicitaciones!</small></div>`;
        } else if (wonBy !== key) {
          wonBy = key;
          const colors = ['#ff4fa3', '#ff9a3d', '#ffe14d', '#3fe08f', '#35c6ff', '#9b5cff'];
          const confetti = Array.from({ length: 60 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${(Math.random() * 3).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s"></i>`).join('');
          $('#pw').innerHTML = `<div class="win-screen"><div class="confetti">${confetti}</div>
            <div class="win-card${st.frida ? ' crn-wincard' : ''}">${st.frida ? window.coronaMini('crn-win') : '<span class="win-trophy">🏆</span>'}<span class="win-name" style="--n:${st.winner.name.length}">${esc(st.winner.name)}</span>${window.placeTag(st.winner.place, 'win-place')}
              <span class="win-text">${st.winner.full ? '¡Completaste el rosko!' : `¡Ganaste ${nm(st).game}! ${st.winner.hits} aciertos`}</span><span class="win-sub">¡Felicitaciones!</span></div></div>`;
        }
        return;
      }
      wonBy = null; clearTimeout(winTimer); clearTimeout(shrinkTimer);
      if (corona) { rankV.hide(); $('#pw').classList.remove('pw-idle', 'pw-howto-on'); paintCorona(st, fullNow); return; }
      if (kind === 'obs') {
        // Rosko fijo en el GC entre turnos (Cote, 10 dic): onGC lo manda el servidor; un servidor viejo no lo trae y vale onScreen
        const onGC = st.onGC != null ? st.onGC : st.onScreen;
        // En OBS: solo la rueda del concursante en turno, con el centro libre para su cámara,
        // y el reloj con el marcador en una esquina. Pedido de Cote: el rosko y la pregunta se ven desde «Iniciar pregunta»
        // (o con el botón «Rosko en pantalla»); con un fallo o un paso salen al instante y queda solo el marcador.
        $('#pw').innerHTML = `<div class="obs-corner">${st.players.map((c, i) => `<div class="obs-player ${i === st.turn && !st.finished ? 'on' : ''}">
            <span class="obs-clock" data-timer="${i}">${clock(c.remainingMs)}</span>
            <span class="obs-name">${esc(c.name)}</span>${c.place ? `<span class="obs-place">${esc(c.place)}</span>` : ''}
            <span class="obs-score"><b class="ok">✔ ${c.hits}</b> <b class="ko">✘ ${c.misses}</b></span></div>`).join('')}</div>
          ${onGC ? `<div class="obs-wheel">${wheelSVG(st, st.turn, false, true)}</div>` : ''}
          ${st.rank ? `<div class="obs-side obs-rankside ${onGC ? '' : 'wide'}">${rankHTML(st, 'obs-rank')}</div>` : onGC ? `<div class="obs-side">${questionCard(st)}${revealCard(st, 'obs-reveal')}</div>` : st.extra ? `<div class="obs-side">${extraCard(st)}</div>` : ''}
          ${flashCard(st)}${!onGC && !st.rank && !st.extra && !document.body.classList.contains('full') ? (st.aviso ? barAviso(st) : barHTML(st)) : ''}`; // El Rosko fuera de pantalla: abajo el GC con lo que estamos jugando (Cote, 1 ene)
        // La pregunta a la izquierda, justo bajo el marcador (Cote, 1 ene: el lado derecho libre para el animador; tema-rosco.css)
        { const oc = $('#pw .obs-corner'); const sd = $('#pw .obs-side:not(.obs-rankside)'); if (oc && sd && innerWidth / innerHeight >= 1.5) {
          sd.style.top = `${Math.round(oc.getBoundingClientRect().bottom + innerHeight * 0.03)}px`;
          // si la pregunta y la respuesta acertada no caben entre el marcador y el QR, se achica la letra de la pregunta
          const tx = sd.querySelector('.obs-text'); if (tx) { tx.style.fontSize = ''; let f = parseFloat(getComputedStyle(tx).fontSize); while (sd.scrollHeight > sd.clientHeight + 1 && f > 14) { f -= 2; tx.style.fontSize = `${f}px`; } }
        } }
        lastQuestion = st.question;
        scheduleRevealEnd(st);
        scheduleFlash(st);
        return;
      }
      // Pantalla vertical (pedido de Cote): en vez de los roskos, el ranking completo de la Trivia del Rosko
      if (kind === 'rueda' && document.body.classList.contains('full') && innerHeight > innerWidth) { rankV.show(st.id); return; }
      rankV.hide();
      // Sin pregunta ni respuesta en pantalla (pedido de Cote): el título crece y ocupa el espacio de arriba, con letras de
      // colores que se mueven; al iniciar la pregunta vuelve a su tamaño
      const idle = !st.question && revealLeft(st) <= 0 && !st.extra && !st.aviso;
      const fun = [...String(st.name)].map((ch, i) => (ch === ' ' ? '<i class="sp"> </i>' : `<i style="--i:${i}">${esc(ch)}</i>`)).join('');
      $('#pw').classList.toggle('pw-idle', idle);
      // Instrucciones antes de empezar (pedido de Cote)
      const started = !!st.runningSince || st.players.some((c) => c.status.some((x) => x !== 'pending'));
      $('#pw').classList.toggle('pw-howto-on', idle && !started);
      $('#pw').innerHTML = `<h1 class="pw-title"><span class="pw-plain">${esc(st.name)}</span><span class="pw-fun" aria-hidden="true">${fun}</span>${started ? '' : '<small class="pw-howto">Elegimos 3 participantes al azar entre los inscritos</small>'}</h1>
        <div class="pw-text">${revealCard(st, 'pw-reveal')}${st.aviso ? `<div class="pw-question pw-aviso"><small>Se le acabó el tiempo a</small><b>${esc(st.aviso.name)}</b><span>${cuenta(st.aviso)} · ¡Felicitaciones!</span></div>` : st.question ? `<div class="pw-question ${qLen(st.question)}">${esc(st.question)}</div>` : st.extra ? `<div class="pw-question pw-extra ${qLen(st.extra.q)}"><small>Pregunta extra · ${esc(st.extra.name)}</small>${esc(st.extra.q)}</div>` : ''}</div>
        <div class="wheels n${st.players.length}">${st.players.map((_, i) => `<div class="wheel-box ${i === st.turn && !st.finished && !st.aviso ? 'on' : 'off'}">${wheelSVG(st, i)}</div>`).join('')}</div>
        ${st.rank ? `<div class="pw-rankwrap">${rankHTML(st, 'pw-rank')}</div>` : ''}`;
      window.fitOneLine($('#pw .pw-howto')); // las instrucciones en una línea (pedido de Cote)
      scheduleRevealEnd(st);
    };
    const off = watch(id, onWheel, () => { leave(); if (['#/escena', '#/gc', '#/obs', '#/tablero', `#/${kind}`].includes(location.hash) || /^#\/light-gc/.test(location.hash)) route(); else location.hash = `#/${kind}`; });
    return () => { off(); stopClocks(); leave(); sfx.tombola(false); document.body.classList.remove('pw-sala'); };
  }
  views.rueda = (id) => publicView('rueda', id);
  views.obs = (id) => publicView('obs', id);
})();
