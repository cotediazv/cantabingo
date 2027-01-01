/* global views, app, $, esc, api, qr, joinUrl, isAdmin, viewLogin, fail, sfx, activitiesNav, toast */
// «La Hora de la Verdad» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic): panel del animador, celular, GC de
// OBS y tablero. Copia aparte de la estructura de El Festival (vote-ui.js no cambia): usa las mismas piezas de pantalla
// (#vf en el tablero, #vg en el GC, la tómbola window.drawRollShow) con sus propios textos.
(() => {
  const TITLE = 'La Hora de la Verdad';
  // Para leer al partir (📢 Instrucciones) y 2 s en los celulares (phoneHowto)
  window.VERDAD_HOWTO = (max) => [
    `Inscripción desde el celular. Si se inscriben más, sorteo: ${max === 1 ? 'sube 1 persona' : `suben ${max} personas`}.`,
    'El animador le hace <b>2 o 3 preguntas picantes</b>.',
    'El público vota desde las mesas: <b>Le creo</b> o <b>No le creo</b>.',
    'Si gana «Le creo», <b>se gana el premio</b>.',
  ];
  let clockEnd = 0; let clockKey = 0;
  const setClock = (st) => { if (st.clockUntil !== clockKey) { clockKey = st.clockUntil; if (st.clockUntil) clockEnd = Date.now() + (st.clockUntil - st.now); } };
  const clockText = () => { const s = Math.ceil(Math.max(0, clockEnd - Date.now()) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  setInterval(() => { if (clockKey) { const t = clockText(); for (const el of document.querySelectorAll('.vd-clock')) if (el.textContent !== t) el.textContent = t; } }, 200);
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  const counts = (r) => `Le creo: ${many(r.creen, 'voto', 'votos')} · No le creo: ${many(r.no, 'voto', 'votos')}`;
  const rollKey = { at: 0, end: 0 };
  const rolling = (st) => {
    const dr = st.drawRoll;
    if (!dr) return false;
    if (rollKey.at !== dr.at) { rollKey.at = dr.at; rollKey.end = Date.now() + dr.ms - (st.now - dr.at); }
    return rollKey.end - Date.now() > 300;
  };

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
      const sig = JSON.stringify([st.rev, roll]);
      if (sig === last) return;
      last = sig;
      const c = st.cur;
      let html = '';
      if (roll) html = '<button class="primary big paso" disabled>🎲 Sorteando en pantalla…</button><div class="vc-read"><small>🎲 Sorteando en pantalla…</small><span>Los sorteados aparecen aquí cuando termina la tómbola</span></div>';
      else if (c) {
        const who = `<div class="vc-now"><small>🎤 En el escenario</small><b>${esc(c.name)}</b>${c.place ? `<span>📍 ${esc(c.place)}</span>` : ''}</div>`;
        // Lo que el animador lee va grande (reglas generales): la pregunta en juego
        const read = `<div class="vd-read"><small>📢 Pregunta ${c.asked} de ${c.max} · léela en voz alta</small><b>${esc(c.q)}</b></div>`;
        if (c.result) {
          html = `${window.annHtml(c.result.gana ? `🏆 ¡Le creen! ${c.name} gana el premio` : `🤥 No le creen a ${c.name}`, [c.name], [counts(c.result), c.result.gana ? 'Premio para quien dijo la verdad' : 'Esta vez no hay premio'])}
            <button class="primary big paso" data-act="next">${st.next ? '🎤 Siguiente participante' : '🏁 Terminar La Hora de la Verdad'}</button>`;
        } else if (c.open) {
          html = `${who}<div class="vc-read"><small>🗳️ Votación abierta · ${many(c.votes, 'voto', 'votos')} (solo lo ves tú)</small><span>Le creo: ${c.creen} · No le creo: ${c.no}</span></div>
            <button class="primary big paso" data-act="close">🏁 Cerrar votación</button>`;
        } else if (c.tie) {
          html = `${who}<div class="vc-read"><small>Empate</small><span>${counts(c.tie)}. Vota el público otra vez.</span></div>
            <button class="primary big paso" data-act="open">🗳️ Votar de nuevo: ¿le creen?</button>`;
        } else {
          html = `${who}${read}
            ${c.asked < c.min ? `<button class="primary big paso" data-act="ask">❓ Siguiente pregunta (${c.asked + 1} de ${c.max})</button>` : '<button class="primary big paso" data-act="open">🗳️ Abrir votación: ¿le creen?</button>'}
            <div class="row" style="margin-top:10px">${c.asked >= c.min && c.asked < c.max ? `<button data-act="ask">❓ Una pregunta más (${c.asked + 1} de ${c.max})</button>` : ''}<button data-act="other">↻ Cambiar esta pregunta</button></div>
            ${c.qs && c.qs.length > 1 ? `<p class="muted small" style="margin-top:8px">Ya preguntaste: ${c.qs.slice(0, -1).map(esc).join(' · ')}</p>` : ''}`;
        }
      } else if (st.phase === 'fin') {
        html = window.annHtml(st.winners.length ? `🏆 ${TITLE}: ganaron el premio` : `${TITLE}: nadie ganó el premio`, st.winners.length ? st.winners : ['Nadie'], ['Ya viene el próximo juego']);
      } else if (st.signup) {
        html = `<div class="vc-signup on barra-abajo"><p><b>📲 Inscripciones abiertas · <span class="vd-clock">${clockText()}</span> · ${many(st.players.length, 'inscrito', 'inscritos')}</b></p><button data-act="signup">Cerrar</button></div>`;
      } else if (window.tresBotones && st.insc && !st.overflow && st.players.length < st.max) {
        // Si faltan participantes (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar
        // el juego así nomás»; «Para todos»): con la inscripción ya cerrada y menos inscritos que los cupos. No quedan inscritos por
        // sortear (caben todos): «🎲 Nuevo sorteo» reabre la inscripción. El verde sube al primero.
        const o = { fam: 'verdad', hay: st.players.length, total: st.max, quedan: 0, attrSorteo: 'data-act="signup" data-on="1"', attrComenzar: 'data-act="present"',
          comenzarNo: st.players.length ? '' : 'Comenzar el juego con los que hay: todavía no hay nadie.' };
        html = window.tresBotones.verde(o) + window.tresBotones.barra(o);
      } else if (!st.players.length) {
        html = `<label class="f vc-max">¿Cuántas personas suben al escenario?<input type="number" id="vd-max" min="1" max="10" value="${st.max}"></label>
          <button class="primary big paso" data-act="signup" data-on="1">📲 Abrir inscripciones</button>`;
      } else if (st.overflow) {
        html = `<button class="primary big paso" data-act="draw">🎲 Sortear entre ${st.players.length} inscritos</button><button class="vc-again" data-act="signup" data-on="1">📲 Reabrir inscripciones</button>`;
      } else {
        const up = st.players.find((p) => !p.done);
        html = `${st.drawn ? window.annHtml(st.drawn.length > 1 ? '🎲 ¡Ellos suben al escenario!' : '🎲 ¡Sube al escenario!', st.drawn, ['Que se acerque a nuestro escenario']) : ''}
          <button class="primary big paso" data-act="present">🎤 Subir al escenario${up ? `: ${esc(up.name)}` : ''}</button>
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
      const c = st.cur;
      const T = window.INSC_TXT;
      let body;
      if (roll) body = '<p class="pvote-wait">🎲 Sorteando en pantalla…<br>¡Mira la pantalla!</p>';
      else if (c && c.result) body = c.result.gana ? `<div class="pvote-win">🏆 ${esc(c.name)}<small>¡Le creyeron! Gana el premio</small></div>` : `<div class="pvote-win">🤥 ${esc(c.name)}<small>No le creyeron. Esta vez no hay premio</small></div>`;
      else if (c && st.onStage) body = `<div class="pvote-win">🎤 ¡Estás en el escenario!<small>Responde con la verdad… el público decide si te cree</small></div>`;
      else if (c && c.open) {
        body = `<p class="pvote-ask">¿Le crees a<b>${esc(c.name)}?</b></p>
          <div class="pvote-duel vd-duel"><button type="button" data-v="si" class="${st.mine === 'si' ? 'on' : ''}">😇 Le creo</button><button type="button" data-v="no" class="${st.mine === 'no' ? 'on' : ''}">🤥 No le creo</button></div>
          ${st.mine ? '<p class="pvote-ok">✔ Voto recibido. Puedes cambiarlo mientras la votación esté abierta.</p>' : '<p class="muted small" style="text-align:center">La votación se cierra cuando lo diga el animador.</p>'}`;
      } else if (c && c.tie) body = '<p class="pvote-wait">¡Empate!<br>Atento: vamos a votar de nuevo.</p>';
      else if (c) body = `<p class="pvote-ask">Pregunta ${c.asked} para<b>${esc(c.name)}</b></p><p class="vd-phq">${esc(c.q)}</p><p class="pact-next">Después votas: ¿le crees o no le crees?</p>`;
      else if (st.phase === 'fin') body = `<p class="pvote-ask">${st.winners.length ? `¡Ganaron el premio!${st.winners.map((n) => `<b>${esc(n)}</b>`).join('')}` : 'Esta vez nadie ganó el premio'}</p><p class="pact-next">Ya viene el próximo juego</p>`;
      else if (st.signup && !st.me) body = `${window.inscAsk(TITLE)}<p class="pvote-clock">Quedan <b class="vd-clock">${clockText()}</b></p><p class="muted small" style="text-align:center;margin-top:8px">${esc(T.note)}</p>`;
      else if (st.me && (st.signup || st.overflow || (st.phase === 'insc' && !st.drawn))) body = `<div class="pvote-in">${esc(T.done)}<small>${esc(T.doneSub)}</small></div>`; // también quien entró con el QR del animador, con la inscripción cerrada (Cote, 1 ene: «a ella le tiene que aparecer el juego… como estando desde adentro»)
      else if (st.drawn) body = `<p class="pvote-ask">¡${st.drawn.length > 1 ? 'Suben' : 'Sube'} al escenario!${st.drawn.map((n) => `<b>${esc(n)}</b>`).join('')}</p><p class="pact-next">Después votas desde aquí: ¿le crees o no le crees?</p>`;
      else if (st.overflow) body = '<p class="pvote-wait">Inscripciones cerradas: ¡mira la pantalla!<br>Ya viene el sorteo.</p>';
      else body = '<p class="pvote-wait">Preguntas picantes en el escenario y tú decides desde aquí si le crees o no le crees.</p><p class="pact-next">Atento: ya vienen las inscripciones</p>';
      box.innerHTML = `<div class="pvote-head"><b>🔥 ${TITLE}</b></div>${body}`;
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
    const c = st.cur;
    if (c && c.result) return c.result.gana ? { tag: '¡Le creen!', main: c.name, sub: `Gana el premio · ${counts(c.result)}`, win: true } : { tag: 'No le creen', main: c.name, sub: counts(c.result), side: ['🤥', 'Sin premio'] };
    if (c && c.open) return { tag: 'Vota en tu celular', main: c.name, place: c.place, sub: '¿Le crees o no le crees?', side: ['😇 🤥', 'Le creo · No le creo'], qr: true };
    if (c && c.tie) return { tag: 'Empate', main: c.name, sub: `${counts(c.tie)} · votamos de nuevo`, side: ['🗳️', 'Otra vez'] };
    if (c) return { tag: `Pregunta ${c.asked} de ${c.max}`, main: c.name, place: c.place, q: c.q, side: ['🔥', '¿Dirá la verdad?'] };
    if (st.phase === 'fin') return { tag: 'Resultado', main: st.winners.length ? st.winners.join(' · ') : 'Nadie ganó el premio', sub: st.winners.length ? 'Ganaron el premio' : 'Ya viene el próximo juego', side: ['🏆', '¡Gracias!'] };
    if (st.signup) return { tag: 'Inscripciones abiertas', main: '¿Te atreves a decir la verdad?', sub: 'Inscríbete desde tu celular', clock: true, qr: true };
    if (st.overflow) return { tag: 'Inscripciones cerradas', main: st.max === 1 ? 'Sorteamos a la persona que sube' : `Sorteamos a los ${st.max} que suben`, sub: `Se inscribieron ${st.players.length} personas`, side: ['🎲', 'Sorteo'], qr: true };
    if (st.drawn) return { tag: 'Sorteo', main: st.drawn.length > 1 ? '¡Ellos suben al escenario!' : '¡Sube al escenario!', list: st.drawn, sub: 'Preguntas picantes… y el público decide', side: ['🎤', 'Atentos'] };
    return { tag: 'Cómo se juega', main: 'Preguntas picantes en el escenario', sub: 'Tú decides en tu celular: Le creo o No le creo', side: ['🔥', 'Si le creen, gana'], qr: true };
  };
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
      const win = !!(st.cur && st.cur.result && st.cur.result.gana && st.now - st.cur.result.at < 6000);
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
  const winHTML = (st) => `<div class="bwin th-${st.venue}"><div class="bwin-card"><span class="bwin-sub">${esc(TITLE)}</span><span class="vwin-cup">🏆</span>
    <div class="bwin-names"><span><b ${n(`${st.cur.name}...`)}>${esc(st.cur.name)}</b>${st.cur.place ? `<small>${esc(st.cur.place)}</small>` : ''}</span></div>
    <span class="bwin-sub">¡Le creen! Gana el premio</span></div></div>`;
  const fitAll = (box, sel) => { box.querySelectorAll(sel).forEach((el) => window.fitOneLine(el)); };

  // Tablero del local (pantalla completa): las piezas de El Festival (#vf), con la pregunta en grande
  views.verdadFull = async () => {
    app.innerHTML = '<div id="vf" class="vd-full"></div>';
    let heard = false;
    const stop = follow((st, roll, win) => {
      const box = $('#vf');
      if (!box) return;
      const s = sceneOf(st);
      if (win && !heard) { sfx.played.push('win'); sfx.play('win'); }
      heard = win;
      const side = st.phase === 'insc' && st.players.length ? st.players.map((p) => `<div><em>·</em><p><b ${n(p.name)}>${esc(p.name)}</b>${p.place ? `<span>${esc(p.place)}</span>` : ''}</p></div>`).join('') : '';
      box.className = `th-${st.venue} vd-full`;
      box.innerHTML = `${win ? winHTML(st) : ''}
        <header class="vf-top"><b>${esc(TITLE)}</b><span>${esc(se(s.tag))}</span></header>
        <section class="vf-main">${s.q ? `<small ${n(s.main)}>${esc(s.main)}${s.place ? ` · ${esc(s.place)}` : ''}</small><p class="vd-q">${esc(s.q)}</p>`
    : `${s.sub && !s.clock ? `<small ${n(s.sub)}>${esc(s.sub)}</small>` : ''}<b ${n(s.main)}>${esc(s.main)}</b>
          ${s.list ? `<ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : s.clock ? `<b class="vd-clock vf-clock">${clockText()}</b><span style="--n:28">${esc(s.sub)}</span>` : s.side ? `<span ${n(s.side[1])}>${esc(se(s.side[1]))}</span>` : ''}`}</section>
        <aside class="vf-side">
          <div class="vf-qr">${qr(joinUrl())}<b>Escanea el código QR con tu celular</b></div>
          ${side ? `<div class="vf-list"><small>Inscritos</small>${side}</div>` : ''}
        </aside>`;
      fitAll(box, '.vf-top > b, .vf-main > small, .vf-main > b, .vf-main > span');
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('#vf') === box) fitAll(box, '.vf-top > b, .vf-main > small, .vf-main > b, .vf-main > span'); }); // con las letras mexicanas ya cargadas, los nombres enteros
    });
    return () => { stop(); };
  };

  // GC de OBS: el zócalo de El Festival (#vg), abajo, sin tapar a quien está en cámara
  views.verdadGC = async () => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="vg"></div><div id="vg-win"></div>';
    let heard = false;
    const stop = follow((st, roll, win) => {
      const box = $('#vg');
      if (!box) return;
      if (win && !heard) { sfx.played.push('win'); sfx.play('win'); } // la fanfarria del tablero también en el GC (Cote, 1 ene)
      heard = win;
      $('#vg-win').innerHTML = win ? winHTML(st) : '';
      const s = sceneOf(st);
      const sub = s.q || s.sub || '';
      const html = win ? '' : `${s.list ? `<div class="vk-card"><ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
        <div class="vg-bar">
          <div class="vg-tag"><small>${esc(TITLE)}</small><b>${esc(se(s.tag))}</b></div>
          <div class="vg-main ${s.q ? 'featured vd-gcq' : ''}"><b ${n(s.main)}>${esc(s.main)}</b>${sub ? `<span ${n(sub)}>${esc(sub)}</span>` : ''}</div>
          ${s.clock ? `<div class="vg-side score"><small>Tiempo</small><b class="vd-clock">${clockText()}</b></div>` : s.side ? `<div class="vg-side"><small>${esc(se(s.side[0]))}</small><b>${esc(se(s.side[1]))}</b></div>` : ''}
        </div>`;
      box.className = `th-${st.venue} ${html ? 'on' : ''}`;
      box.innerHTML = html;
      if (window.t2 && window.t2()) { fitAll(box, '.vg-main > b, .vg-side > b'); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('#vg') === box) fitAll(box, '.vg-main > b, .vg-side > b'); }); } // los nombres enteros, también con las letras mexicanas
    });
    return () => { stop(); document.body.classList.remove('obs', 'gc-screen'); };
  };
})();
