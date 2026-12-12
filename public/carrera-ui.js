// «La carrera de caballos» — VERSIÓN DE PRUEBA (pedido de Cote, 12 dic; reglas en carrera.js).
// Aquí: el panel del animador (#/carreractl), el tablero y la pantalla de pie, el GC de OBS y el celular.
(() => {
  const nf = (n) => Math.round(n || 0).toLocaleString('es-CL');
  const dec = (n) => String(Math.round((n || 0) * 10) / 10).replace('.', ',');
  const cuerpos = (n) => `${dec(n)} ${n === 1 ? 'cuerpo' : 'cuerpos'}`;
  const raceName = (st, n) => { const r = n || st.race; return r && r === st.races ? 'La final' : `Carrera ${r} de ${st.races}`; };
  const HOWTO = [
    'Cada persona que escanea el QR recibe <b>1.000 herraduras</b> para apostar (son fichas del juego, no plata).',
    'Subimos a <b>5 jinetes</b> al escenario: cada uno corre su caballo <b>tocando su celular lo más rápido que pueda</b>.',
    'Antes de cada carrera, el público <b>apuesta</b> las herraduras que quiera a un caballo.',
    'Cada carrera dura <b>30 segundos</b> y <b>el último queda fuera</b>, hasta la final de 2.',
    'El pozo: <b>10 % para el jinete ganador</b>, que se transforma en <b>ventaja</b> para la carrera siguiente (1.000 herraduras = medio cuerpo), y el <b>90 % se reparte</b> entre los que le apostaron al ganador.',
    'Si tu caballo va último, <b>tócale el celular</b> junto a los demás que le apostaron: si juntan los toques, recibe un <b>turbo</b>.',
    'Al final gana <b>el jinete campeón</b> y también <b>la persona del público con más herraduras</b>.',
  ];
  // La herradura (la moneda del juego), dibujada
  const SHOE = '<svg class="cr-shoe" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h3l-.6 9a4.6 4.6 0 0 0 9.2 0L16 3h3l.5 9.5a7.5 7.5 0 0 1-15 0z" fill="currentColor"/><circle cx="6.6" cy="7" r=".9" fill="#0c0b12"/><circle cx="17.4" cy="7" r=".9" fill="#0c0b12"/><circle cx="7.4" cy="13" r=".9" fill="#0c0b12"/><circle cx="16.6" cy="13" r=".9" fill="#0c0b12"/></svg>';
  // El caballo con su jinete, de perfil, mirando hacia la meta (a la derecha). Las patas galopan solo mientras corre.
  const horseSVG = (color, n) => `<svg class="cr-horse" viewBox="0 0 120 80" aria-hidden="true">
    <path class="cr-tail" d="M27 34c-9 1-15 7-20 17 7-3 12-4 17-9z" fill="${color}" opacity=".75"/>
    <g class="cr-legs" stroke="${color}" stroke-width="5" stroke-linecap="round">
      <line class="l1" x1="38" y1="44" x2="30" y2="70"/><line class="l2" x1="44" y1="44" x2="48" y2="70"/>
      <line class="l3" x1="76" y1="44" x2="84" y2="70"/><line class="l4" x1="82" y1="44" x2="74" y2="70"/>
    </g>
    <g class="cr-body">
      <ellipse cx="58" cy="38" rx="33" ry="12" fill="${color}"/>
      <path d="M80 34l13-20 9 3-8 21z" fill="${color}"/>
      <path d="M92 11l17 8-3 7-16-4z" fill="${color}"/>
      <path d="M93 12l2-7 4 6z" fill="${color}"/>
      <path d="M86 14c3-4 8-6 10-5l-8 15z" fill="#0c0b12" opacity=".35"/>
      <rect x="48" y="27" width="18" height="12" rx="2" fill="#fff"/>
      <text x="57" y="37" text-anchor="middle" font-size="11" font-weight="800" font-family="Manrope, sans-serif" fill="#0c0b12">${n}</text>
      <path d="M57 28l7-13 6 2-6 12z" fill="#fff"/>
      <circle cx="69" cy="11" r="5.5" fill="${color}" stroke="#fff" stroke-width="2.5"/>
      <path d="M66 17l13 8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    </g>
  </svg>`;

  // ---------- Hora del servidor y posiciones suaves ----------
  let skew = 0; // diferencia entre la hora del servidor y la de este equipo
  const snow = () => Date.now() + skew;
  const sync = (st) => { if (st && st.now) skew = st.now - Date.now(); };
  // Posición de cada caballo (0 a 1) en la pista: en la carrera, su distancia sobre el largo de la pista (que se
  // estira si alguno pasa la meta antes de tiempo); al terminar, el ganador cruza la meta y los demás quedan a su
  // distancia; antes de largar, cada uno donde lo deja su ventaja
  const targets = (st) => {
    const out = {};
    if (st.phase === 'race' && st.run) { for (const h of st.horses) if (!h.out) out[h.horse] = Math.min(1, h.d / st.run.scale); return out; }
    if ((st.phase === 'result' || st.phase === 'done') && st.last) { const max = Math.max(1, st.last.order[0].d); for (const o of st.last.order) out[o.horse] = Math.min(1, o.d / max); return out; }
    for (const h of st.horses) if (!h.out) out[h.horse] = Math.min(0.5, (h.adv * (st.cfg.cuerpoToques || 8)) / (st.meta || 150));
    return out;
  };
  // Un dibujo por pantalla: mueve los caballos hacia su posición, cuadro a cuadro, solo mientras se mueven
  const mover = () => {
    let raf = 0; let goal = {}; const at = {};
    const step = () => {
      raf = 0; let moving = false;
      for (const el of document.querySelectorAll('[data-run]')) {
        const k = el.dataset.run; const g = goal[k]; if (g == null) continue;
        const cur = at[k] == null ? g : at[k];
        const next = Math.abs(g - cur) < 0.0015 ? g : cur + (g - cur) * 0.14;
        if (next !== g) moving = true;
        at[k] = next;
        const v = `translateX(${(next * 100).toFixed(2)}%)`;
        if (el.style.transform !== v) el.style.transform = v;
      }
      if (moving) raf = requestAnimationFrame(step);
    };
    return {
      set(t) { goal = t; if (!raf) raf = requestAnimationFrame(step); },
      jump(t) { goal = t; for (const k of Object.keys(t)) at[k] = t[k]; if (!raf) raf = requestAnimationFrame(step); },
      stop() { cancelAnimationFrame(raf); raf = 0; },
    };
  };
  // Lee el juego: rápido mientras corre una carrera, tranquilo el resto del tiempo
  const follow = (paint, url = '/api/carrera') => {
    let alive = true; let t = 0; let busy = false;
    const tick = async () => {
      if (busy) return; busy = true;
      const st = await api('GET', url).catch(() => null);
      busy = false;
      if (!alive) return;
      if (st) { sync(st); paint(st); }
      clearTimeout(t);
      const fast = st && st.phase === 'race';
      t = setTimeout(tick, fast ? 300 : 1500);
    };
    tick();
    const off = window.onAviso ? window.onAviso(tick) : () => {};
    return () => { alive = false; clearTimeout(t); off(); };
  };
  const potOf = (st) => ((st.phase === 'result' || st.phase === 'done') && st.last ? st.last.pot : st.pot);
  const secsLeft = (until) => Math.max(0, Math.ceil((until - snow()) / 1000));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // ---------- La pista (tablero, pantalla de pie y celular) ----------
  const laneHTML = (st, h, opts) => {
    const last = st.run && st.run.last === h.horse;
    const won = st.last && (st.phase === 'result' || st.phase === 'done') && st.last.winner === h.horse;
    return `<div class="cr-lane ${h.out ? 'out' : ''} ${last ? 'last' : ''} ${won ? 'won' : ''} ${h.turbo ? 'turbo' : ''}" style="--c:${h.color}">
      <div class="cr-lab"><em>${h.horse + 1}</em><p><b>${esc(h.hname)}</b><span>${esc(h.name)}</span>${opts.small ? '' : window.placeTag(h.place, 'cr-place')}</p>
        ${h.out ? '<i class="cr-tag out">Fuera</i>' : h.adv > 0 && st.phase !== 'result' && st.phase !== 'done' ? `<i class="cr-tag adv">+${cuerpos(h.adv)}</i>` : ''}
        ${!opts.small && st.phase === 'bets' && !h.out ? `<i class="cr-tag pool">${SHOE}${nf(h.pool)}</i>` : ''}</div>
      <div class="cr-track"><div class="cr-run" data-run="${h.horse}">${horseSVG(h.color, h.horse + 1)}${h.turbo ? '<span class="cr-fire"></span>' : ''}</div></div>
    </div>`;
  };
  const trackHTML = (st, opts = {}) => `<div class="cr-lanes ${opts.small ? 'small' : ''}">${st.horses.map((h) => laneHTML(st, h, opts)).join('')}<i class="cr-goal"></i></div>`;
  const resultLines = (st) => {
    const l = st.last; if (!l) return [];
    const win = l.order[0];
    const out = l.out != null ? l.order.find((o) => o.horse === l.out) : null;
    return [
      l.final ? 'Campeón de la carrera de caballos' : `Se lleva ${nf(l.jinete)} herraduras del pozo: +${cuerpos(l.cuerpos)} de ventaja en la próxima carrera`,
      out && !l.final ? `Queda fuera: ${out.hname} (${out.name})` : '',
      l.nWin ? `${l.nWin} ${l.nWin === 1 ? 'persona le apostó y se lleva' : 'personas le apostaron y se reparten'} ${nf(l.share)} herraduras` : l.pot ? (l.final ? 'Nadie le apostó al campeón' : `Nadie le apostó: ${nf(l.carry)} herraduras pasan al pozo de la carrera siguiente`) : '',
    ].filter(Boolean);
  };

  // ---------- Tablero del local y pantalla de pie ----------
  views.carreraFull = async () => {
    app.innerHTML = '<div id="cr"></div>';
    const mv = mover(); let shell = ''; let lastCount = null; let wonKey = ''; let saidAt = 0; let started = 0;
    const paint = (st) => {
      const box = $('#cr'); if (!box) return;
      box.className = `th-${st.venue} ph-${st.phase}`;
      const left = st.phase === 'race' && st.run ? secsLeft(st.run.end) : st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : null;
      const head = `<div class="cr-top"><div><b>La carrera de caballos</b><small>${st.race ? esc(raceName(st)) : 'Elegimos a los jinetes'}</small></div>
        <p class="cr-pot">${SHOE}<span><b>${nf(potOf(st))}</b> en el pozo</span></p>
        <p class="cr-clock ${st.phase === 'race' ? 'go' : ''}" data-crclock>${left == null ? '' : st.phase === 'race' ? left : mmss(left)}</p></div>`;
      let over = '';
      if (st.phase === 'lobby') over = `<div class="cr-card how"><small>Así se juega</small><ul>${HOWTO.map((l) => `<li>${l}</li>`).join('')}</ul></div>`;
      else if (st.phase === 'bets') over = `<div class="cr-card bets"><small>${st.betsOpen ? 'Apuestas abiertas' : 'Apuestas cerradas'}</small><b>${st.betsOpen ? '¡Apuesta desde tu celular!' : '¡Ya largan!'}</b><span>${st.bettors} ${st.bettors === 1 ? 'persona apostó' : 'personas apostaron'}</span></div>`;
      else if (st.phase === 'result' && st.last) { const w = st.last.order[0]; over = `<div class="cr-card win" style="--c:${w.color}"><small>${esc(raceName(st, st.last.race))} · gana</small><b>${esc(w.hname)}</b><span>${esc(w.name)}</span>${resultLines(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`; } else if (st.phase === 'done' && st.champion) {
        over = `<div class="cr-card champ" style="--c:${st.champion.color}"><small>Campeón de la carrera de caballos</small><b>${esc(st.champion.name)}</b>${window.placeTag(st.champion.place, 'cr-place')}<span>con ${esc(st.champion.hname)}</span>${st.best ? `<p class="cr-best">Más herraduras del público: <b>${esc(st.best.name)}</b> · ${nf(st.best.coins)}</p>` : ''}</div>`;
      }
      const say = st.phase === 'race' && st.run && st.run.say ? st.run.say.text : st.phase === 'race' ? '' : '';
      const lanes = st.horses.length ? trackHTML(st) : '';
      const html = `${head}<div class="cr-main">${lanes}${over}</div><div class="cr-say">${esc(say)}</div><div class="cr-count" data-count></div>`;
      const key = `${st.phase}:${st.race}:${st.horses.map((h) => `${h.name}${h.out}${h.turbo}${h.adv}${st.run && st.run.last === h.horse}`).join()}:${over}`;
      if (key !== shell) { shell = key; box.innerHTML = html; mv.jump(targets(st)); }
      else { const c = box.querySelector('[data-crclock]'); const t = left == null ? '' : st.phase === 'race' ? String(left) : mmss(left); if (c && c.textContent !== t) c.textContent = t; const s = box.querySelector('.cr-say'); if (s && s.textContent !== say) s.textContent = say; const p = box.querySelector('.cr-pot b'); if (p && p.textContent !== nf(potOf(st))) p.textContent = nf(potOf(st)); }
      mv.set(targets(st));
      // Sonidos: la cuenta regresiva, el relato y el ganador
      if (st.phase === 'race' && st.run) {
        if (started !== st.run.start) { started = st.run.start; lastCount = null; }
        if (st.run.say && st.run.say.at !== saidAt && snow() > st.run.start + 500) { saidAt = st.run.say.at; if (/Turbo/.test(st.run.say.text)) sfx.play('chime'); }
      }
      const wk = st.phase === 'result' || st.phase === 'done' ? `${st.gen}:${st.race}` : '';
      if (wk && wk !== wonKey) { if (wonKey !== '') sfx.play('win'); wonKey = wk; } else if (!wk && wonKey === '') wonKey = '-';
      count(st);
    };
    // La cuenta regresiva 3, 2, 1, ¡YA! (con su sonido), a pantalla completa sobre la pista
    let cTimer = 0; let cst = null;
    const count = (st) => { cst = st; if (!cTimer) cTimer = setInterval(countTick, 100); };
    const countTick = () => {
      const st = cst; const el = document.querySelector('#cr [data-count]'); if (!el || !st) return;
      let txt = '';
      if (st.phase === 'race' && st.run) {
        const ms = st.run.start - snow();
        if (ms > 0) txt = String(Math.min(3, Math.ceil(ms / 1000)));
        else if (ms > -900) txt = '¡YA!';
        const n = txt === '¡YA!' ? 0 : Number(txt);
        if (txt && n !== lastCount) { lastCount = n; sfx.play(n ? 'tick' : 'largada'); }
        const c = document.querySelector('#cr [data-crclock]'); const left = String(secsLeft(st.run.end)); if (c && ms <= 0 && c.textContent !== left) c.textContent = left;
      }
      if (el.textContent !== txt) { el.textContent = txt; el.className = `cr-count ${txt ? 'on' : ''}`; }
      const box = document.getElementById('cr'); const live = st.phase === 'race' && st.run && snow() >= st.run.start && snow() < st.run.end;
      if (box && box.classList.contains('running') !== !!live) box.classList.toggle('running', !!live); // las patas galopan solo mientras corren
      if (!txt && !live && !(st.phase === 'race' || st.phase === 'bets')) { clearInterval(cTimer); cTimer = 0; }
    };
    const stop = follow(paint);
    return () => { stop(); mv.stop(); clearInterval(cTimer); };
  };

  // ---------- GC de OBS: franja de abajo ----------
  views.carreraGC = async () => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="crg"></div>';
    const mv = mover(); let shell = '';
    const paint = (st) => {
      const box = $('#crg'); if (!box) return;
      let main; let side = '';
      const tag = st.race ? raceName(st) : 'Nuevo juego';
      if (st.phase === 'race' && st.run) {
        const ms = st.run.start - snow();
        main = `<div class="crg-lanes">${st.horses.filter((h) => !h.out).map((h) => `<div class="crg-lane ${st.run.last === h.horse ? 'last' : ''} ${h.turbo ? 'turbo' : ''}" style="--c:${h.color}"><b>${esc(h.hname)}</b><div class="crg-track"><i data-run="${h.horse}"><span></span></i></div></div>`).join('')}</div>`;
        side = `<small>${ms > 0 ? 'Largan en' : 'Quedan'}</small><b data-crclock>${ms > 0 ? Math.ceil(ms / 1000) : secsLeft(st.run.end)}</b>`;
      } else if (st.phase === 'bets') {
        main = `<b>${st.betsOpen ? '¡Apuesta desde tu celular!' : '¡Ya largan!'}</b><span class="crg-chips">${st.horses.filter((h) => !h.out).map((h) => `<i style="--c:${h.color}">${esc(h.hname)}${h.adv > 0 ? ` · +${cuerpos(h.adv)}` : ''}</i>`).join('')}</span>`;
        side = `<small>Pozo</small><b>${nf(st.pot)}</b>`;
      } else if (st.phase === 'result' && st.last) {
        const w = st.last.order[0];
        main = `<b>Gana ${esc(w.hname)} · ${esc(w.name)}</b><span>${esc(resultLines(st).slice(0, 2).join(' · '))}</span>`;
        side = `<small>Pozo</small><b>${nf(st.last.pot)}</b>`;
      } else if (st.phase === 'done' && st.champion) {
        main = `<b>Campeón: ${esc(st.champion.name)}${st.champion.place ? ` · ${esc(st.champion.place)}` : ''}</b><span>${st.best ? `Más herraduras del público: ${esc(st.best.name)} · ${nf(st.best.coins)}` : `con ${esc(st.champion.hname)}`}</span>`;
      } else { main = '<b>Escanea el QR: recibes 1.000 herraduras para apostar</b><span>5 jinetes · el último de cada carrera queda fuera · el pozo para los que le apuestan al ganador</span>'; side = '<small>Prepárate</small>'; }
      box.className = `th-${st.venue} on ph-${st.phase}`;
      const html = `<div class="crg-bar"><div class="crg-tag"><b class="crg-name">La carrera de caballos</b><small>${esc(tag)}</small></div><div class="crg-main">${main}</div><div class="crg-side">${side}</div></div>`;
      const key = st.phase === 'race' ? `race:${st.race}:${st.horses.map((h) => `${h.out}${h.turbo}${st.run && st.run.last === h.horse}`).join()}` : html;
      if (key !== shell) { shell = key; box.innerHTML = html; mv.jump(targets(st)); }
      else { const c = box.querySelector('[data-crclock]'); if (c && st.run) { const ms = st.run.start - snow(); const t = String(ms > 0 ? Math.ceil(ms / 1000) : secsLeft(st.run.end)); if (c.textContent !== t) c.textContent = t; } }
      mv.set(targets(st));
    };
    const stop = follow(paint);
    return () => { stop(); mv.stop(); document.body.classList.remove('obs', 'gc-screen'); };
  };

  // ---------- Panel del animador ----------
  const CFG_LABELS = [
    ['apuestaSeg', 'Tiempo de apuestas (segundos; 0 = sin reloj)'], ['carreraSeg', 'Duración de cada carrera (segundos)'],
    ['turboToques', 'Toques del público para el turbo'], ['turboCuerpos', 'Lo que avanza el turbo (cuerpos)'], ['turboSeg', 'En cuántos segundos avanza'], ['turbosPorCarrera', 'Turbos por caballo en cada carrera'],
    ['cuerposPorMil', 'Ventaja: cuerpos por cada 1.000 herraduras'], ['topeCuerpos', 'Tope de la ventaja (cuerpos)'], ['jinetePct', 'Parte del pozo para el jinete ganador (%)'],
    ['devolucionPct', 'Lo que recupera quien apostó a un perdedor (%)'], ['metaToques', 'Largo de la pista (toques)'], ['cuerpoToques', 'Un cuerpo de caballo (toques)'],
  ];
  views.carreractl = async () => {
    if (!(await isAdmin())) return viewLogin();
    app.innerHTML = `<p class="back"><a href="#/juegos">← Juegos</a></p><div class="panel"><h1>🏇 La carrera de caballos <small class="ep-test">versión de prueba</small></h1><div id="cr-ctl"></div></div><div id="cr-nav"></div>
      <details class="more" id="cr-cfg"><summary>Configuración del juego</summary><div id="cr-cfgbox"></div></details>
      <details class="more"><summary>Más opciones</summary><button type="button" data-cr="new">Empezar un juego nuevo (borra este)</button></details>`;
    const box = $('#cr-ctl'); let shown = ''; let cfgShown = '';
    const paint = (st) => {
      let step = ''; let body = '';
      const alive = st.horses.filter((h) => !h.out);
      const list = (extra) => `<div class="cr-plist">${st.horses.map((h) => `<p class="${h.out ? 'out' : ''}" style="--c:${h.color}"><em>${h.horse + 1}</em><b>${esc(h.hname)}</b><span>${esc(h.name)}${h.place ? ` · 📍 ${esc(h.place)}` : ''}</span>${extra(h)}</p>`).join('')}</div>`;
      if (st.phase === 'lobby') {
        const vols = Array.isArray(st.vols) ? st.vols : [];
        step = st.horses.length ? '<button class="primary big paso" data-cr="open">💰 Abrir apuestas · Carrera 1</button>' : '<button class="primary big paso" data-cr="riders">🎲 Sortear a los 5 jinetes</button>';
        body = `${window.readAloud('La carrera de caballos', HOWTO)}
          <p class="muted">${vols.length ? `Quieren ser jinetes (${vols.length}): ${vols.map(esc).join(', ')}` : 'Desde el celular se puede pedir ser jinete. Si nadie lo pide, se sortea entre todos los de la sala.'}</p>
          ${st.horses.length ? `<h2>Jinetes · que suban al escenario con su celular</h2>${list((h) => `<button type="button" data-cr="swap" data-h="${h.horse}">↻ Cambiar</button>`)}<button type="button" data-cr="riders">🎲 Sortear de nuevo a los 5</button>` : ''}`;
      } else if (st.phase === 'bets') {
        const left = st.betsUntil ? secsLeft(st.betsUntil) : null;
        step = `<button class="primary big paso" data-cr="go">🏁 Cerrar apuestas y largar ${st.race === st.races ? 'la final' : `la carrera ${st.race}`}</button>`;
        body = `<div class="cr-now"><small>${esc(raceName(st))} · ${st.betsOpen ? `apuestas abiertas${left != null ? ` · <span data-crleft>${mmss(left)}</span>` : ''}` : 'apuestas cerradas: larga cuando quieras'}</small><b>${st.bettors} ${st.bettors === 1 ? 'persona apostó' : 'personas apostaron'} · pozo ${nf(st.pot)}</b>${st.carry ? `<span>Incluye ${nf(st.carry)} que vienen de la carrera anterior</span>` : ''}</div>
          ${list((h) => (h.out ? '<i>Fuera</i>' : `<i>${h.adv > 0 ? `+${cuerpos(h.adv)} · ` : ''}${nf(h.pool)} (${h.nb})</i>`))}`;
      } else if (st.phase === 'race' && st.run) {
        const order = alive.slice().sort((a, b) => b.d - a.d);
        const ms = st.run.start - snow();
        body = `<div class="cr-now"><small>${esc(raceName(st))} · ${ms > 0 ? 'largan en' : 'quedan'} <span data-crleft>${ms > 0 ? Math.ceil(ms / 1000) : secsLeft(st.run.end)}</span> s</small><b>${esc(st.run.say ? st.run.say.text : '¡Corren!')}</b></div>
          <div class="cr-plist">${order.map((h, i) => `<p style="--c:${h.color}" class="${st.run.last === h.horse ? 'last' : ''}"><em>${i + 1}.º</em><b>${esc(h.hname)}</b><span>${esc(h.name)}</span><i>${dec(h.d)}${h.turbo ? ' 🔥' : ''}</i>${st.run.last === h.horse ? `<small>Va último · toques del público para el turbo: ${h.tp} de ${st.cfg.turboToques}</small>` : ''}</p>`).join('')}</div>`;
      } else if (st.phase === 'result' && st.last) {
        const w = st.last.order[0];
        step = `<button class="primary big paso" data-cr="open">💰 Abrir apuestas · ${st.race + 1 === st.races ? 'La final' : `Carrera ${st.race + 1}`}</button>`;
        body = window.annHtml(`${raceName(st, st.last.race)} · gana`, [`${w.hname} · ${w.name}`], resultLines(st));
      } else if (st.phase === 'done') {
        body = window.annHtml('La carrera de caballos', st.champion ? [`Campeón: ${st.champion.name}`] : ['Fin del juego'], [st.champion ? `con ${st.champion.hname}${st.champion.place ? ` · 📍 ${st.champion.place}` : ''}` : '', st.best ? `Más herraduras del público: ${st.best.name} · ${nf(st.best.coins)}` : ''].filter(Boolean));
      }
      const top = st.top.length ? `<h2>Herraduras del público</h2><ol class="cr-top10">${st.top.map((p) => `<li><b>${esc(p.name)}</b><span>${nf(p.coins)}</span></li>`).join('')}</ol>` : '';
      const html = `${step}${body}${st.phase !== 'lobby' ? top : ''}`;
      if (html !== shown) { shown = html; window.morph(box, html); }
      const cfgHtml = `<form id="cr-cfgf" class="cr-cfg">${CFG_LABELS.map(([k, l]) => `<label>${esc(l)}<input name="${k}" inputmode="decimal" value="${dec(st.cfg[k])}"></label>`).join('')}<button type="submit">Guardar la configuración</button></form>`;
      if (cfgHtml !== cfgShown && !($('#cr-cfg') || {}).open) { cfgShown = cfgHtml; $('#cr-cfgbox').innerHTML = cfgHtml; }
      const nav = $('#cr-nav'); const want = st.phase === 'done' ? '1' : '';
      if (nav && nav.dataset.on !== want) { nav.dataset.on = want; nav.innerHTML = want && typeof activitiesNav === 'function' ? activitiesNav('carrera') : ''; }
    };
    const stop = follow(paint, '/api/carrera/host');
    const first = await api('GET', '/api/carrera/host').catch(() => null);
    // Al entrar: si no hay un juego a medias, parte uno nuevo y la pantalla pasa al juego
    if (first && (first.phase === 'done' || (first.phase === 'lobby' && !first.horses.length))) { const st = await api('POST', '/api/carrera/host', { action: 'new' }).catch(fail); if (st) { sync(st); paint(st); } }
    const act = async (body, b) => {
      if (b) b.disabled = true;
      try { const st = await api('POST', '/api/carrera/host', body); sync(st); shown = ''; paint(st); } catch (err) { fail(err); if (b) b.disabled = false; }
    };
    document.body.addEventListener('click', views.carreractl.onClick = (e) => {
      const b = e.target.closest('[data-cr]');
      if (!b || !$('#cr-ctl')) return;
      if (b.dataset.cr === 'new' && !confirm('¿Empezar un juego nuevo? Se borra el que está en curso.')) return;
      act({ action: b.dataset.cr, horse: b.dataset.h != null ? Number(b.dataset.h) : undefined }, b);
    });
    document.body.addEventListener('submit', views.carreractl.onSubmit = (e) => {
      if (e.target.id !== 'cr-cfgf') return;
      e.preventDefault();
      const cfg = Object.fromEntries(new FormData(e.target).entries());
      cfgShown = ''; act({ action: 'cfg', cfg }).then(() => { const d = $('#cr-cfg'); if (d) d.open = false; });
    });
    return () => { stop(); document.body.removeEventListener('click', views.carreractl.onClick); document.body.removeEventListener('submit', views.carreractl.onSubmit); };
  };

  // ---------- Celular ----------
  let pShown = ''; let busy = false; let amt = 0; let choice = null; let taps = 0; let sentTaps = -1; let tapRace = ''; let tapTimer = 0; let pst = null; let ttaps = 0; let sentT = -1;
  const pmv = mover();
  const sendTaps = (sid, token) => {
    const n = pst && pst.me && pst.me.rider && !pst.me.rider.out ? taps : ttaps;
    if (n === (n === taps ? sentTaps : sentT)) return;
    if (n === taps) sentTaps = n; else sentT = n;
    api('POST', '/api/carrera/tap', { sid, token, n }).then((r) => { if (r && r.tp != null && pst && pst.run) { const bar = $('#pcarrera .pcr-turbo i'); if (bar) bar.style.width = `${Math.min(100, (r.tp / r.need) * 100)}%`; } }).catch(() => {});
  };
  let fastT = 0;
  window.phoneCarrera = {
    reset() { pShown = ''; },
    stop() { clearInterval(tapTimer); tapTimer = 0; clearTimeout(fastT); fastT = 0; pmv.stop(); },
    async draw(sid, token) {
      const box = $('#pcarrera');
      const st = await api('GET', `/api/carrera?token=${encodeURIComponent(token)}`).catch(() => null);
      if (!st || !box || box.hidden) return;
      sync(st); pst = st;
      const me = st.me || {};
      const rider = me.rider && !me.rider.out ? st.horses.find((h) => h.horse === me.rider.horse) : null;
      const raceKey = `${st.gen}:${st.race}`;
      if (raceKey !== tapRace) { tapRace = raceKey; taps = 0; sentTaps = -1; ttaps = 0; sentT = -1; }
      const wallet = `<p class="pcr-wallet">${SHOE}<b>${nf(me.coins)}</b><span>herraduras${me.pos ? ` · puesto ${me.pos} de ${me.of}` : ''}</span></p>`;
      let body = '';
      if (st.phase === 'lobby') {
        body = me.rider ? `<div class="pvote-win">🏇 ¡Eres jinete!<small>Corres con ${esc(st.horses[me.rider.horse].hname)}. Sube a nuestro escenario con tu celular</small></div>`
          : `<p class="pvote-ask">¡Prepárate!<b>Recibes 1.000 herraduras para apostar</b></p><ul class="pep-how">${HOWTO.slice(1).map((l) => `<li>${l}</li>`).join('')}</ul>${st.horses.length ? '<p class="pvote-wait">Los jinetes ya están elegidos: ¡mira la pantalla!</p>' : `<button type="button" class="primary big pcr-vol ${me.vol ? 'on' : ''}" data-vol="${me.vol ? 0 : 1}">${me.vol ? '✔ Pediste ser jinete · tocar para quitar' : '🏇 Quiero ser jinete'}</button>`}`;
      } else if (st.phase === 'bets' && rider) {
        body = `<div class="pvote-win">🏇 Eres el jinete de ${esc(rider.hname)}<small>Cuando parta la carrera, toca tu botón lo más rápido que puedas</small></div>${rider.adv > 0 ? `<p class="pep-hint">Partes con +${cuerpos(rider.adv)} de ventaja</p>` : ''}`;
      } else if (st.phase === 'bets') {
        const opts = st.horses.filter((h) => !h.out);
        const bet = me.bet;
        if (choice == null || !opts.some((h) => h.horse === choice)) choice = bet ? bet.horse : null;
        const have = me.coins + (bet ? bet.amt : 0);
        if (!amt || amt > have) amt = Math.min(have, bet ? bet.amt : Math.min(250, have));
        body = st.betsOpen ? `<p class="pvote-ask">${esc(raceName(st))}<b>¿A qué caballo le apuestas?</b></p>
          <div class="pcr-horses">${opts.map((h) => `<button type="button" data-horse="${h.horse}" class="${choice === h.horse ? 'on' : ''}" style="--c:${h.color}"><em>${h.horse + 1}</em><b>${esc(h.hname)}</b><span>${esc(h.name)}${h.adv > 0 ? ` · +${cuerpos(h.adv)}` : ''}</span></button>`).join('')}</div>
          <div class="pcr-amt"><p>Apuestas <b data-amt>${nf(amt)}</b> de ${nf(have)}</p><div>${[100, 250, 500].filter((x) => x < have).map((x) => `<button type="button" data-amt="${x}">${nf(x)}</button>`).join('')}<button type="button" data-amt="${have}">Todo</button></div>
            <input type="range" min="1" max="${Math.max(1, have)}" step="1" value="${amt}" data-range></div>
          <button type="button" class="primary big" data-bet ${choice == null || !have ? 'disabled' : ''}>${bet ? 'Cambiar mi apuesta' : 'Apostar'}</button>
          ${bet ? `<p class="pcr-mybet" style="--c:${st.horses[bet.horse].color}">Tu apuesta: <b>${nf(bet.amt)}</b> a <b>${esc(st.horses[bet.horse].hname)}</b> <button type="button" data-unbet>Quitar</button></p>` : ''}`
          : `<p class="pvote-ask">${esc(raceName(st))}<b>Apuestas cerradas: ¡ya largan!</b></p>${bet ? `<p class="pcr-mybet" style="--c:${st.horses[bet.horse].color}">Tu apuesta: <b>${nf(bet.amt)}</b> a <b>${esc(st.horses[bet.horse].hname)}</b></p>` : ''}`;
      } else if (st.phase === 'race' && rider) {
        body = `<div class="pcr-go" style="--c:${rider.color}"><p data-cd></p><button type="button" class="pcr-tap" data-tap><b>¡CORRE!</b><span>${esc(rider.hname)}</span><i data-n>${taps}</i></button></div>`;
      } else if (st.phase === 'race') {
        const bet = me.bet; const mine = bet ? st.horses.find((h) => h.horse === bet.horse) : null;
        const isLast = mine && st.run && st.run.last === mine.horse && mine.turbos < (st.cfg.turbosPorCarrera || 0);
        body = `<p class="pvote-ask">${esc(raceName(st))}<b data-say>${esc(st.run && st.run.say ? st.run.say.text : '¡Mira la pantalla!')}</b></p>${trackHTML(st, { small: true })}
          ${mine ? `<p class="pcr-mybet" style="--c:${mine.color}">Le apostaste <b>${nf(bet.amt)}</b> a <b>${esc(mine.hname)}</b></p>` : '<p class="pvote-wait">No apostaste en esta carrera.</p>'}
          ${isLast ? `<button type="button" class="pcr-turbo" data-turbo style="--c:${mine.color}"><b>🔥 ¡${esc(mine.hname)} va último!</b><span>Toca rápido con los demás para darle turbo</span><i style="width:${Math.min(100, (mine.tp / st.cfg.turboToques) * 100)}%"></i></button>` : mine && mine.turbo ? '<p class="pep-hint">🔥 ¡Turbo! El público lo empuja</p>' : ''}`;
      } else if (st.phase === 'result' && st.last) {
        const w = st.last.order[0]; const out = st.last.out != null ? st.last.order.find((o) => o.horse === st.last.out) : null;
        body = `<div class="pvote-win" style="--c:${w.color}">🏆 Gana ${esc(w.hname)}<small>${esc(w.name)}</small></div>
          ${me.won ? `<div class="pep-res ok">🎉 ¡Ganaste ${nf(me.won)} herraduras!</div>` : me.played ? '<div class="pep-res no">Esta vez no ganaste: ¡apuesta en la próxima!</div>' : ''}
          ${out ? `<p class="pep-last">Queda fuera ${esc(out.hname)} (${esc(out.name)})</p>` : ''}<p class="pvote-wait">Ya vienen las apuestas de ${st.race + 1 === st.races ? 'la final' : `la carrera ${st.race + 1}`}</p>`;
      } else if (st.phase === 'done') {
        body = `<div class="pvote-win">🏆 ${st.champion ? esc(st.champion.name) : 'Fin del juego'}<small>${st.champion ? `Campeón con ${esc(st.champion.hname)}` : ''}</small></div>
          ${st.best ? `<p class="pep-last">Más herraduras del público: <b>${esc(st.best.name)}</b> · ${nf(st.best.coins)}</p>` : ''}${me.won ? `<div class="pep-res ok">🎉 ¡Ganaste ${nf(me.won)} herraduras en la final!</div>` : ''}
          ${st.top.length ? `<h3 class="pep-h">Herraduras del público</h3><ol class="cr-top10">${st.top.map((p) => `<li><b>${esc(p.name)}</b><span>${nf(p.coins)}</span></li>`).join('')}</ol>` : ''}`;
      }
      const html = `<div class="pvote-head"><b>🏇 La carrera de caballos</b></div>${wallet}${body}`;
      const key = st.phase === 'race' ? `race:${raceKey}:${!!rider}:${(me.bet || {}).horse}:${st.run && st.run.last}:${st.horses.map((h) => `${h.turbo}${h.turbos}`).join()}` : html;
      if (key !== pShown) { pShown = key; box.innerHTML = html; pmv.jump(targets(st)); }
      else { const s = box.querySelector('[data-say]'); const t = st.run && st.run.say ? st.run.say.text : ''; if (s && t && s.textContent !== t) s.textContent = t; }
      if (box.querySelector('[data-run]')) pmv.set(targets(st));
      // Mientras corre: los toques se mandan juntos cada cuarto de segundo; la cuenta regresiva en el botón del jinete
      clearInterval(tapTimer); tapTimer = 0;
      // Durante la carrera el celular lee el juego más seguido (quién va último, el turbo, el relato)
      clearTimeout(fastT); fastT = 0;
      if (st.phase === 'race') fastT = setTimeout(() => { fastT = 0; window.phoneCarrera.draw(sid, token); }, rider ? 2000 : 800);
      if (st.phase === 'race') tapTimer = setInterval(() => {
        sendTaps(sid, token);
        const live = pst && pst.run && snow() >= pst.run.start && snow() < pst.run.end;
        if (box.classList.contains('running') !== !!live) box.classList.toggle('running', !!live);
        const cd = box.querySelector('[data-cd]'); if (cd && pst && pst.run) { const ms = pst.run.start - snow(); const t = ms > 0 ? `Largan en ${Math.ceil(ms / 1000)}` : snow() < pst.run.end ? `Quedan ${secsLeft(pst.run.end)} s` : '¡Terminó!'; if (cd.textContent !== t) cd.textContent = t; }
      }, 250);
      // Los toques: al apoyar el dedo (más rápido que el clic) y sin agrandar la pantalla
      box.onpointerdown = (e) => {
        const tap = e.target.closest('[data-tap]'); const tb = e.target.closest('[data-turbo]');
        if (!tap && !tb) return;
        e.preventDefault();
        if (!pst || !pst.run || snow() < pst.run.start || snow() > pst.run.end) return;
        if (tap) { taps++; const n = tap.querySelector('[data-n]'); if (n) n.textContent = String(taps); tap.classList.remove('hit'); void tap.offsetWidth; tap.classList.add('hit'); } else { ttaps++; tb.classList.remove('hit'); void tb.offsetWidth; tb.classList.add('hit'); }
      };
      box.oninput = (e) => { if (e.target.matches('[data-range]')) { amt = Number(e.target.value); const b = box.querySelector('b[data-amt]'); if (b) b.textContent = nf(amt); } };
      box.onclick = async (e) => {
        const h = e.target.closest('[data-horse]'); if (h) { choice = Number(h.dataset.horse); pShown = ''; window.phoneCarrera.draw(sid, token); return; }
        const a = e.target.closest('button[data-amt]'); if (a) { amt = Number(a.dataset.amt); pShown = ''; window.phoneCarrera.draw(sid, token); return; }
        const b = e.target.closest('[data-bet],[data-unbet],[data-vol]'); if (!b || busy) return;
        busy = true; b.disabled = true;
        try {
          if (b.dataset.vol != null) await api('POST', '/api/carrera/vol', { sid, token, on: b.dataset.vol === '1' });
          else if (b.hasAttribute('data-unbet')) { await api('POST', '/api/carrera/unbet', { sid, token }); amt = 0; }
          else await api('POST', '/api/carrera/bet', { sid, token, horse: choice, amt });
        } catch (err) { fail(err); }
        busy = false; pShown = ''; window.phoneCarrera.draw(sid, token);
      };
    },
  };
})();
