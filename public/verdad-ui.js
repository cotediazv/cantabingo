/* global views, app, $, esc, api, qr, joinUrl, isAdmin, viewLogin, fail, sfx, activitiesNav, toast */
// «La Hora de la Verdad» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic): panel del animador, celular, GC de
// OBS y tablero. Copia aparte de la estructura de El Festival (vote-ui.js no cambia): usa las mismas piezas de pantalla
// (#vf en el tablero, #vg en el GC, la tómbola window.drawRollShow) con sus propios textos.
// Cote, 1 ene: «Si son tres personas, y son tres preguntas, hay que hacer una pregunta por persona. Y al final, las personas
// tienen que votar por el que le creen.» Suben 3, una pregunta para cada una y, recién al final, una sola votación en el
// celular con los tres nombres; la más votada gana el premio.
(() => {
  const TITLE = 'La Hora de la Verdad';
  // Para leer al partir (📢 Instrucciones) y 2 s en los celulares (phoneHowto)
  window.VERDAD_HOWTO = (max) => [
    `Inscripción desde el celular. Si se inscriben más, sorteo: ${max === 1 ? 'sube 1 persona' : `suben ${max} personas`}.`,
    `El animador le hace <b>una pregunta picante a cada ${max === 1 ? 'persona' : 'una'}</b>.`,
    'Al final, el público vota en el celular: <b>¿a quién le cree más?</b>',
    'La persona más votada <b>gana el premio</b>.',
  ];
  let clockEnd = 0; let clockKey = 0;
  const setClock = (st) => { if (st.clockUntil !== clockKey) { clockKey = st.clockUntil; if (st.clockUntil) clockEnd = Date.now() + (st.clockUntil - st.now); } };
  const clockText = () => { const s = Math.ceil(Math.max(0, clockEnd - Date.now()) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  setInterval(() => { if (clockKey) { const t = clockText(); for (const el of document.querySelectorAll('.vd-clock')) if (el.textContent !== t) el.textContent = t; } }, 200);
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  const votos = (n) => many(n, 'voto', 'votos');
  const yJoin = (a) => (window.yJoin ? window.yJoin(a) : a.join(' y '));
  const names = (rows) => yJoin(rows.map((r) => r.name));
  const counts = (rows) => rows.map((r) => `${r.name}: ${votos(r.n)}`).join(' · ');
  const rollKey = { at: 0, end: 0 };
  const rolling = (st) => {
    const dr = st.drawRoll;
    if (!dr) return false;
    if (rollKey.at !== dr.at) { rollKey.at = dr.at; rollKey.end = Date.now() + dr.ms - (st.now - dr.at); }
    return rollKey.end - Date.now() > 300;
  };
  const upNames = (st) => st.drawn || (st.phase === 'insc' && !st.signup && !st.overflow && st.players.length ? st.players.map((p) => p.name) : null);
  const fitAll = (box, sel, min) => { box.querySelectorAll(sel).forEach((el) => window.fitOneLine(el, min)); };

  // ---------- Panel del animador ----------
  views.verdadctl = async () => {
    if (!(await isAdmin())) return viewLogin();
    app.innerHTML = `<div id="vd-howto"></div><div class="panel" id="vd-panel"><h1 style="margin:0">🔥 ${TITLE}</h1><div id="vd-body" style="margin-top:14px"></div></div>
      ${activitiesNav('verdad')}
      <details class="vc-more"><summary>Más opciones</summary><button class="big" id="vd-reset">🗑 Partida nueva (borra esta)</button></details>`;
    if (typeof window.paintGameNav === 'function') window.paintGameNav();
    let st = null; let last = '';
    const act = async (action, extra = {}) => { try { st = await api('POST', '/api/verdad/host', { action, ...extra }); last = ''; paint(); return true; } catch (err) { fail(err); return false; } };
    const paint = () => {
      const box = $('#vd-body');
      if (!box || !st) return;
      setClock(st);
      const roll = rolling(st);
      if (roll) { clearTimeout(window.__vdT); window.__vdT = setTimeout(() => { last = ''; paint(); }, rollKey.end - Date.now() + 200); }
      const sig = JSON.stringify([st.rev, roll, st.vote && st.vote.rows]); // los votos no cambian rev: el conteo también repinta
      if (sig === last) return;
      last = sig;
      const c = st.cur; const v = st.vote;
      // Las preguntas que ya se hicieron, con el nombre de cada persona
      const done = st.players.filter((p) => p.asked && (!c || p.id !== c.id) && p.q);
      const asked = done.length ? `<div class="vd-asked"><small class="muted">Ya preguntaste</small>${done.map((p) => `<p><b>${esc(p.name)}</b><span>${esc(p.q)}</span></p>`).join('')}</div>` : '';
      const rowsHtml = (rows, lead) => `<div class="vd-rows">${rows.map((r, k) => `<p class="${k === 0 && lead ? 'lead' : ''}"><b>${esc(r.name)}</b>${r.place ? `<i>📍 ${esc(r.place)}</i>` : ''}<span>${votos(r.n)}</span></p>`).join('')}</div>`;
      let html = '';
      if (roll) html = '<button class="primary big paso" disabled>🎲 Sorteando en pantalla…</button><div class="vc-read"><small>🎲 Sorteando en pantalla…</small><span>Los sorteados aparecen aquí cuando termina la tómbola</span></div>';
      else if (v && v.result) {
        html = window.annHtml('🏆 ¡Le creen más! Gana el premio', [v.result.name], [v.result.place ? `📍 ${v.result.place}` : '', counts(v.result.rows)]);
      } else if (v && v.open) {
        html = `<div class="vc-read"><small>🗳️ Votación abierta · ${votos(v.total)} (solo lo ves tú)</small><span>¿A quién le creen más?</span></div>${rowsHtml(v.rows, false)}
          <button class="primary big paso" data-act="close">🏁 Cerrar votación</button>`;
      } else if (v && v.tie) {
        html = `<div class="vc-read"><small>Empate${v.tie.n ? ` · ${votos(v.tie.n)} cada uno` : ' · nadie votó'}</small><span>Vota el público otra vez, solo entre ${v.tie.rows.length === 2 ? 'los dos' : `los ${v.tie.rows.length}`}.</span></div>${rowsHtml(v.tie.rows, false)}
          <button class="primary big paso" data-act="open">🗳️ Votar de nuevo entre ${esc(names(v.tie.rows))}</button>`;
      } else if (c) {
        const who = `<div class="vc-now"><small>🎤 Pregunta para · ${c.num} de ${c.of}</small><b>${esc(c.name)}</b>${c.place ? `<span>📍 ${esc(c.place)}</span>` : ''}</div>`;
        // Lo que el animador lee va grande (reglas generales): la pregunta en juego
        const read = `<div class="vd-read"><small>📢 Léela en voz alta</small><b>${esc(c.q)}</b></div>`;
        html = `${who}${read}
          ${st.next ? `<button class="primary big paso" data-act="ask">❓ Pregunta para ${esc(st.next)} (${c.num + 1} de ${c.of})</button>` : `<button class="primary big paso" data-act="open">🗳️ Abrir votación: ¿a quién le creen más?</button>`}
          <div class="row" style="margin-top:10px"><button data-act="other">↻ Cambiar esta pregunta</button></div>${asked}`;
      } else if (st.phase === 'fin') {
        html = window.annHtml(st.winners.length ? `🏆 ${TITLE}: ganó el premio` : `${TITLE}: nadie ganó el premio`, st.winners.length ? st.winners : ['Nadie'], ['Ya viene el próximo juego']);
      } else if (st.signup) {
        html = `<div class="vc-signup on barra-abajo"><p><b>📲 Inscripciones abiertas · <span class="vd-clock">${clockText()}</span> · ${many(st.players.length, 'inscrito', 'inscritos')}</b></p><button data-act="signup">Cerrar</button></div>`;
      } else if (window.tresBotones && st.insc && !st.overflow && st.players.length < st.max) {
        // Si faltan participantes (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar
        // el juego así nomás»; «Para todos»): con la inscripción ya cerrada y menos inscritos que los cupos. No quedan inscritos por
        // sortear (caben todos): «🎲 Nuevo sorteo» reabre la inscripción. El verde sube al primero.
        const o = { fam: 'verdad', hay: st.players.length, total: st.max, quedan: 0, attrSorteo: 'data-act="signup" data-on="1"', attrComenzar: 'data-act="present"',
          comenzarNo: st.players.length >= 2 ? '' : st.players.length ? 'Comenzar el juego con los que hay: se necesitan al menos 2 participantes.' : 'Comenzar el juego con los que hay: todavía no hay nadie.',
          ...(st.players.length === 1 ? { titulo: 'Falta al menos 1 persona más para empezar (hay 1)' } : {}) }; // mínimo 2 (Cote, 2 ene)
        html = window.tresBotones.verde(o) + window.tresBotones.barra(o);
      } else if (!st.players.length) {
        html = `<label class="f vc-max">¿Cuántas personas suben al escenario?<input type="number" id="vd-max" min="2" max="10" value="${st.max}"></label>
          <button class="primary big paso" data-act="signup" data-on="1">📲 Abrir inscripciones</button>`;
      } else if (st.overflow) {
        html = `<button class="primary big paso" data-act="draw">🎲 Sortear entre ${st.players.length} inscritos</button><button class="vc-again" data-act="signup" data-on="1">📲 Reabrir inscripciones</button>`;
      } else if (st.players.length < 2) {
        // Mínimo 2 (Cote, 2 ene: «si es multijugador, no puede ser monojugador»; «No es que no se pueda jugar, sino que no se
        // puede avanzar nomás»): con 1 inscrita no parte; el botón verde reabre la inscripción y, apenas hay 2, se sigue
        html = `<button class="primary big paso" data-act="signup" data-on="1">📲 Reabrir inscripciones</button>${window.tresBotones ? window.tresBotones.barra({ fam: 'verdad', hay: 1, total: st.max, sinSorteo: true, titulo: 'Falta al menos 1 persona más para empezar (hay 1)', nota: 'Se necesitan al menos 2 participantes: reabre las inscripciones con el botón verde o que alguien entre con el QR; apenas haya 2, se sigue' })
          : '<div class="vc-now vc-falta"><small>Se necesitan al menos 2 participantes</small><b>Falta al menos 1 persona más para empezar (hay 1)</b></div>'}`;
        if (window.tresBotones) setTimeout(() => window.tresBotones.sync(true), 0);
      } else {
        // Con menos inscritos que cupos se juega con los que hay (una pregunta por persona); se puede reabrir la inscripción
        const few = st.players.length < st.max;
        html = `${st.drawn ? window.annHtml(st.drawn.length > 1 ? '🎲 ¡Ellos suben al escenario!' : '🎲 ¡Sube al escenario!', st.drawn, ['Que se acerquen a nuestro escenario']) : ''}
          ${few ? `<div class="vc-read"><small>Se ${st.players.length === 1 ? 'inscribió' : 'inscribieron'} ${st.players.length} de ${st.max}</small><span>Se juega con ${st.players.length === 2 ? 'los dos' : `los ${st.players.length}`}: una pregunta para cada uno. O reabre la inscripción.</span></div>` : ''}
          <button class="primary big paso" data-act="present">🎤 ${few ? `Seguir con los ${st.players.length}: pregunta para ${esc(st.players[0].name)}` : `Primera pregunta: ${esc(st.players[0].name)}`}</button>
          <button class="vc-again" data-act="signup" data-on="1">📲 Reabrir inscripciones</button>`;
      }
      if (!roll && st.phase === 'insc' && st.players.length) {
        html += `<div class="vc-list vc-mini"><small class="muted">📲 Inscritos (${st.players.length})</small>${st.players.map((p) => `<div class="vc-row"><p><b>${esc(p.name)}</b>${p.place ? `<i class="v-thing">📍 ${esc(p.place)}</i>` : ''}</p><button class="vc-x" data-act="remove" data-id="${p.id}" aria-label="Quitar a ${esc(p.name)}">✕</button></div>`).join('')}</div>`;
      }
      window.morph(box, html);
      const ht = $('#vd-howto');
      const hk = String(st.max);
      if (ht && ht.dataset.k !== hk) { ht.dataset.k = hk; ht.innerHTML = window.readAloud(TITLE, window.VERDAD_HOWTO(st.max)); }
      if (ht) ht.hidden = st.phase !== 'insc' || (!st.signup && st.players.length > 0 && !st.overflow);
      window.setNavFold(st.phase !== 'fin' && (st.signup || st.players.length > 0));
    };
    $('#vd-body').onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      act(b.dataset.act, { id: b.dataset.id, on: !!b.dataset.on });
    };
    $('#vd-body').onchange = (e) => { if (e.target.id === 'vd-max') act('max', { max: e.target.value }); };
    $('#vd-reset').onclick = () => { if (window.confirm('¿Borrar esta partida y empezar una nueva?')) act('reset'); };
    await api('POST', '/api/stage', { show: 'verdad', abrir: true }).catch(() => {}); // abrir el panel pone el juego en pantalla (sin cerrar un bingo a medias)
    const tick = async () => { const r = await api('GET', '/api/verdad/host').catch(() => null); if (r) { st = r; paint(); } };
    await tick();
    const timer = setInterval(tick, 1500);
    return () => clearInterval(timer);
  };

  // ---------- Celular ----------
  let shown = '';
  window.phoneVerdad = {
    reset() { shown = ''; },
    async draw(sid, token) {
      const box = $('#pverdad');
      const st = await api('GET', `/api/verdad?sid=${encodeURIComponent(sid)}&token=${encodeURIComponent(token)}`).catch(() => null);
      if (!st || !box || box.hidden) return;
      setClock(st);
      const roll = rolling(st);
      const sig = JSON.stringify([st.rev, st.mine, st.me, roll]);
      if (sig === shown) return;
      shown = sig;
      if (roll) setTimeout(() => { shown = ''; window.phoneVerdad.draw(sid, token); }, rollKey.end - Date.now() + 300);
      const c = st.cur; const v = st.vote;
      const T = window.INSC_TXT;
      let body;
      if (roll) body = '<p class="pvote-wait">🎲 Sorteando en pantalla…<br>¡Mira la pantalla!</p>';
      else if (v && v.result) body = `<div class="pvote-win">🏆 <b class="vd-fit">${esc(v.result.name)}</b><small>¡Le creyeron más! Gana el premio</small></div><p class="pact-next">${esc(counts(v.result.rows))}</p>`;
      else if (st.onStage && (c || v)) body = '<div class="pvote-win">🎤 ¡Estás en el escenario!<small>Responde con la verdad… al final el público vota a quién le cree más</small></div>';
      else if (v && v.open) {
        body = `<p class="pvote-ask">¿A quién le crees más?</p>
          <div class="vd-pick">${v.among.map((p) => `<button type="button" data-v="${esc(p.id)}" class="${st.mine === p.id ? 'on' : ''}"><b class="vd-fit">${esc(p.name)}</b>${p.place ? `<small>📍 ${esc(p.place)}</small>` : ''}</button>`).join('')}</div>
          ${st.mine ? '<p class="pvote-ok">✔ Voto recibido. Puedes cambiarlo mientras la votación esté abierta.</p>' : '<p class="muted small" style="text-align:center">Toca a la persona a la que más le crees. La votación se cierra cuando lo diga el animador.</p>'}`;
      } else if (v && v.tie) body = `<p class="pvote-wait">¡Empate entre ${esc(names(v.tie.rows))}!<br>Atento: vamos a votar de nuevo.</p>`;
      else if (c) body = `<p class="pvote-ask">Pregunta ${c.num} de ${c.of} para<b class="vd-fit">${esc(c.name)}</b></p><p class="vd-phq">${esc(c.q)}</p><p class="pact-next">Al final votas: ¿a quién le crees más?</p>`;
      else if (st.phase === 'fin') body = `<p class="pvote-ask">${st.winners.length ? `¡Ganó el premio!${st.winners.map((x) => `<b class="vd-fit">${esc(x)}</b>`).join('')}` : 'Esta vez nadie ganó el premio'}</p><p class="pact-next">Ya viene el próximo juego</p>`;
      else if (st.signup && !st.me) body = `${window.inscAsk(TITLE)}<p class="pvote-clock">Quedan <b class="vd-clock">${clockText()}</b></p><p class="muted small" style="text-align:center;margin-top:8px">${esc(T.note)}</p>`;
      else if (st.me && (st.signup || st.overflow || (st.phase === 'insc' && !st.drawn))) body = `<div class="pvote-in">${esc(T.done)}<small>${esc(T.doneSub)}</small></div>`; // también quien entró con el QR del animador, con la inscripción cerrada (Cote, 1 ene: «a ella le tiene que aparecer el juego… como estando desde adentro»)
      else if (upNames(st)) body = `<p class="pvote-ask">¡${upNames(st).length > 1 ? 'Suben' : 'Sube'} al escenario!${upNames(st).map((x) => `<b class="vd-fit">${esc(x)}</b>`).join('')}</p><p class="pact-next">Una pregunta picante para cada uno y al final votas desde aquí: ¿a quién le crees más?</p>`;
      else if (st.overflow) body = '<p class="pvote-wait">Inscripciones cerradas: ¡mira la pantalla!<br>Ya viene el sorteo.</p>';
      else body = '<p class="pvote-wait">Una pregunta picante para cada persona en el escenario y, al final, tú decides desde aquí a quién le crees más.</p><p class="pact-next">Atento: ya vienen las inscripciones</p>';
      box.innerHTML = `<div class="pvote-head"><b>🔥 ${TITLE}</b></div>${body}`;
      fitAll(box, '.vd-fit', 12); // los nombres enteros: si no caben, se achica la letra
      box.onclick = async (e) => {
        const ib = e.target.closest('[data-insc]');
        if (ib) { ib.disabled = true; try { await api('POST', '/api/verdad/join', { sid, token }); } catch (err) { fail(err); } shown = ''; window.phoneVerdad.draw(sid, token); return; }
        const b = e.target.closest('[data-v]');
        if (!b) return;
        box.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b));
        try { await api('POST', '/api/verdad/vote', { sid, token, value: b.dataset.v }); } catch (err) { fail(err); }
        shown = ''; window.phoneVerdad.draw(sid, token);
      };
    },
  };

  // ---------- Pantallas ----------
  const sceneOf = (st) => {
    const c = st.cur; const v = st.vote;
    // el resultado: en el tablero, «¡Gana el premio!» y los nombres con sus votos (el más votado destacado); en el GC, solo la franja
    if (v && v.result) return { tag: '¡Le creen más!', main: v.result.name, place: v.result.place, sub: `Gana el premio · ${votos(v.result.n)}`, head: '¡Gana el premio!', cands: v.result.rows, won: v.result.id, side: ['🏆', 'Premio'], win: true };
    if (v && v.open) return { tag: 'Votación final', main: '¿A quién le crees más?', sub: 'Vota en tu celular por la persona a la que más le crees', cands: v.among, side: ['🗳️', `Elige 1 de ${v.among.length}`], qr: true };
    if (v && v.tie) return { tag: 'Empate', main: 'Votamos de nuevo', sub: 'Vota otra vez en tu celular, solo entre los empatados', cands: v.tie.rows, side: ['🗳️', `Entre ${v.tie.rows.length}`] };
    if (c) return { tag: `Pregunta ${c.num} de ${c.of}`, main: c.name, place: c.place, q: c.q, side: ['🔥', '¿Dirá la verdad?'] };
    if (st.phase === 'fin') return { tag: 'Resultado', main: st.winners.length ? st.winners.join(' · ') : 'Nadie ganó el premio', sub: st.winners.length ? 'Ganó el premio' : 'Ya viene el próximo juego', side: ['🏆', '¡Gracias!'] };
    if (st.signup) return { tag: 'Inscripciones abiertas', main: '¿Te atreves a decir la verdad?', sub: 'Inscríbete desde tu celular', clock: true, qr: true };
    if (st.overflow) return { tag: 'Inscripciones cerradas', main: st.max === 1 ? 'Sorteamos a la persona que sube' : `Sorteamos a los ${st.max} que suben`, sub: `Se inscribieron ${st.players.length} personas`, side: ['🎲', 'Sorteo'], qr: true };
    if (upNames(st)) return { tag: st.drawn ? 'Sorteo' : 'Inscritos', main: upNames(st).length > 1 ? '¡Ellos suben al escenario!' : '¡Sube al escenario!', list: upNames(st), sub: 'Una pregunta picante para cada uno… y el público decide', side: ['🎤', 'Atentos'] };
    return { tag: 'Cómo se juega', main: 'Una pregunta picante para cada uno', sub: 'Al final votas en tu celular: ¿a quién le crees más?', side: ['🔥', 'Gana el más creído'], qr: true };
  };
  // Los nombres en juego (votación, empate y resultado): tarjetas en fila, el nombre entero en una línea (si no cabe, se achica)
  const candsHTML = (s) => `<div class="vd-cands vd-c${s.cands.length}">${s.cands.map((p, k) => `<div class="vd-cand${s.won ? (p.id === s.won ? ' won' : ' lost') : ''}${p.place ? '' : ' sin-lugar'}"><em>${k + 1}</em><b class="vd-fit">${esc(p.name)}</b>${p.place ? `<small class="vd-fit">${esc(p.place)}</small>` : ''}${p.n != null ? `<i>${votos(p.n)}</i>` : ''}</div>`).join('')}</div>`;
  const n = (t) => `style="--n:${Math.max(6, String(t).length)}"`;
  const se = (t) => (window.sinEmoji ? window.sinEmoji(t) : t);
  const follow = (paint) => {
    let last = ''; let alive = true;
    const tick = async () => {
      const st = await api('GET', '/api/verdad').catch(() => null);
      if (!alive || !st) return;
      setClock(st);
      if (st.drawRoll) window.drawRollShow(st.drawRoll, { now: st.now, venue: st.venue, head: `${TITLE} · Sorteo de participantes`, ask: st.drawRoll.picks.length > 1 ? '🎲 ¿Quiénes suben?' : '🎲 ¿Quién sube?' });
      const roll = rolling(st);
      const win = !!(st.vote && st.vote.result && st.now - st.vote.result.at < 6000);
      const s = JSON.stringify([st.rev, roll, win]);
      if (s === last) return;
      last = s;
      paint(st, roll, win);
    };
    tick();
    const timer = setInterval(tick, 1000);
    const off = window.onAviso ? window.onAviso(tick) : () => {};
    return () => { alive = false; clearInterval(timer); off(); };
  };
  // Sonidos de La Hora de la Verdad (revisión de la noche, 2 ene: «ponle sonidos a lo que creas que falte»; antes solo sonaba la
  // fanfarria del ganador): el mismo reloj suave de la inscripción que en El objeto y el Festival (con las bocinas si se acaba el
  // tiempo; la campanita si el animador la cierra antes), la campanita al entrar cada pregunta, el golpe al abrir la votación y al
  // empate. La tocan el tablero y el GC (cada uno una vez); el primer estado (pantalla recién abierta) no suena.
  const vdSonidos = () => {
    let antes = null; let tickT = null; let flip = false; let tickKey = 0;
    const tick = () => {
      clearTimeout(tickT); tickT = null;
      if (!tickKey) return;
      const left = clockEnd - Date.now();
      if (left <= 0) { tickKey = 0; sfx.played.push('alarm'); sfx.play('alarm'); return; }
      sfx.ticks++; sfx.play(flip ? 'softTock' : 'softTick'); flip = !flip;
      const rate = left <= 5000 ? 5 : 1 + 4 * Math.min(1, Math.max(0, (90000 - left) / 85000));
      tickT = setTimeout(tick, Math.min(1000 / rate, left + 30));
    };
    const play = (x) => { sfx.played.push(x); sfx.play(x); };
    return {
      paint(st) {
        const v = st.vote || {};
        const now = { q: st.cur ? `${st.cur.num}|${st.cur.q}` : '', open: v.open ? `${v.round || 1}|${(v.among || []).join()}` : '', tie: v.tie ? JSON.stringify(v.tie.rows.map((r) => r.id)) : '', insc: st.signup ? st.clockUntil || 1 : 0 };
        const was = antes; antes = now;
        if (now.insc && was && !was.insc) play('abre'); // se abren las inscripciones (revisión 2, 2 ene: quedaba en silencio)
        if (now.insc && now.insc !== tickKey) { tickKey = now.insc; if (was) tick(); else tickKey = 0; }
        if (!now.insc && tickKey) { const early = clockEnd - Date.now() > 700; tickKey = 0; clearTimeout(tickT); if (early) play('chime'); }
        if (!was) return;
        if (now.q && now.q !== was.q) play('chime');
        else if (now.open && now.open !== was.open) play('hit');
        else if (now.tie && now.tie !== was.tie) play('hit');
      },
      stop() { tickKey = 0; clearTimeout(tickT); },
    };
  };
  // papelitos del ganador en el tablero, como en los demás juegos (revisión 3, 3 ene); siempre los mismos, así no saltan al redibujar
  const papel = () => Array.from({ length: 70 }, (_, i) => `<i style="left:${((i * 37) % 100).toFixed(1)}%;animation-delay:${((i * 13) % 30) / 10}s;animation-duration:${(3 + ((i * 7) % 12) / 4).toFixed(2)}s"></i>`).join('');
  const winHTML = (st) => { const r = st.vote.result; return `<div class="bwin th-${st.venue}"><div class="confetti">${papel()}</div><div class="bwin-card"><span class="bwin-sub">${esc(TITLE)}</span><span class="vwin-cup">🏆</span>
    <div class="bwin-names"><span><b ${n(`${r.name}...`)}>${esc(r.name)}</b>${r.place ? `<small>${esc(r.place)}</small>` : ''}</span></div>
    <span class="bwin-sub">¡Le creen más! Gana el premio</span></div></div>`; };

  // Tablero del local (pantalla completa): las piezas de El Festival (#vf), con la pregunta en grande
  views.verdadFull = async () => {
    app.innerHTML = '<div id="vf" class="vd-full"></div>';
    let heard = false; const snd = vdSonidos();
    const FIT = '.vf-top > b, .vf-main > small, .vf-main > b, .vf-main > span, .vd-fit, .vk-list li';
    const stop = follow((st, roll, win) => {
      const box = $('#vf');
      if (!box) return;
      const s = sceneOf(st);
      if (win && !heard) { sfx.played.push('win'); sfx.play('win'); }
      heard = win; snd.paint(st);
      const side = st.phase === 'insc' && st.players.length && !s.list ? st.players.map((p) => `<div><em>·</em><p><b ${n(p.name)}>${esc(p.name)}</b>${p.place ? `<span>${esc(p.place)}</span>` : ''}</p></div>`).join('') : '';
      box.className = `th-${st.venue} vd-full${s.cands ? ' vd-vote' : ''}`;
      box.innerHTML = `${win ? winHTML(st) : ''}
        <header class="vf-top"><b>${esc(TITLE)}</b><span>${esc(se(s.tag))}</span></header>
        <section class="vf-main">${s.q ? `<small ${n(s.main)}>${esc(s.main)}${s.place ? ` · ${esc(s.place)}` : ''}</small><p class="vd-q">${esc(s.q)}</p>`
    : s.cands ? `<b ${n(s.head || s.main)}>${esc(s.head || s.main)}</b>${candsHTML(s)}${s.head ? '' : `<span ${n(s.sub)}>${esc(s.sub)}</span>`}`
      : `${s.sub && !s.clock ? `<small ${n(s.sub)}>${esc(s.sub)}</small>` : ''}<b ${n(s.main)}>${esc(s.main)}</b>
          ${s.list ? `<ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : s.clock ? `<b class="vd-clock vf-clock">${clockText()}</b><span style="--n:28">${esc(s.sub)}</span>` : s.side ? `<span ${n(s.side[1])}>${esc(se(s.side[1]))}</span>` : ''}`}</section>
        <aside class="vf-side">
          <div class="vf-qr">${qr(joinUrl())}<b>Escanea el código QR con tu celular</b></div>
          ${side ? `<div class="vf-list"><small>Inscritos</small>${side}</div>` : ''}
        </aside>`;
      fitAll(box, FIT);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('#vf') === box) fitAll(box, FIT); }); // con las letras mexicanas ya cargadas, los nombres enteros
    });
    return () => { stop(); snd.stop(); };
  };

  // GC de OBS: el zócalo de El Festival (#vg), abajo, sin tapar a quien está en cámara. Los nombres en juego van en fila
  // justo sobre la franja de abajo (Cote: «ya no más sobre las cabezas»); el ganador, en la franja (no al centro).
  views.verdadGC = async () => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="vg"></div><div id="vg-win"></div>';
    let heard = false; const snd = vdSonidos(); let finT = null;
    const FIT = '.vg-main > b, .vg-side > b, .vd-fit';
    const stop = follow((st, roll, win) => {
      const box = $('#vg');
      if (!box) return;
      if (win && !heard) { sfx.played.push('win'); sfx.play('win'); } // la fanfarria del tablero también en el GC (Cote, 1 ene)
      heard = win; snd.paint(st);
      // Al terminar, el GC pasa a la sala de juegos (Cote, 2 ene: «al terminar un juego, tiene que mantenerse el GC y cambiar a la
      // sala de juegos»; revisión de la noche): 15 s después de conocerse a la persona más creída, como la Lotería
      clearTimeout(finT);
      const res = st.vote && st.vote.result;
      if (!res) document.body.classList.remove('si-fin');
      else finT = setTimeout(() => { if ($('#vg') && window.gcSalaFin) window.gcSalaFin($('#vg')); }, Math.max(0, res.at + 15000 - st.now) + 300);
      $('#vg-win').innerHTML = '';
      const s = sceneOf(st);
      const sub = s.q || s.sub || '';
      // El QR para entrar a la sala, como en El objeto y el Festival (revisión 2, 2 ene: en la inscripción del GC no estaba); no
      // mientras la fila de los nombres de la votación va sobre la franja
      const qrGC = s.cands && !s.win ? '' : `<div class="vg-qr">${qr(joinUrl())}<b>Escanea el código QR con tu celular</b></div>`;
      const html = `${s.list ? `<div class="vk-card"><ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}${s.cands && !s.win ? candsHTML(s) : ''}${qrGC}
        <div class="vg-bar">
          <div class="vg-tag"><small>${esc(TITLE)}</small><b>${esc(se(s.tag))}</b></div>
          <div class="vg-main ${s.q ? 'featured vd-gcq' : ''}${s.win ? ' featured' : ''}"><b ${n(s.main)}>${esc(s.main)}</b>${sub ? `<span ${n(sub)}>${esc(sub)}</span>` : ''}</div>
          ${s.clock ? `<div class="vg-side score"><small>Tiempo</small><b class="vd-clock">${clockText()}</b></div>` : s.side ? `<div class="vg-side"><small>${esc(se(s.side[0]))}</small><b>${esc(se(s.side[1]))}</b></div>` : ''}
        </div>`;
      box.className = `th-${st.venue} on${s.cands && !s.win ? ' vd-vote' : ''}${win ? ' vd-win' : ''}`;
      box.innerHTML = html;
      if (window.t2 && window.t2()) { fitAll(box, FIT); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('#vg') === box) fitAll(box, FIT); }); } // los nombres enteros, también con las letras mexicanas
    });
    return () => { stop(); snd.stop(); clearTimeout(finT); document.body.classList.remove('obs', 'gc-screen'); };
  };
})();
