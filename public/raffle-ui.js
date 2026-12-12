/* global views, app, $, esc, api, fail, toast, isAdmin, viewLogin, BACK_BINGO */
// Sorteo de concursantes para El Rosko: panel del moderador y animación para la pantalla de OBS.
(() => {
  // ---------- Moderador ----------
  // El mismo sorteo sirve para El Rosko (#/sorteoctl: 3 concursantes) y para ¿Quién quiere ser ganador?
  // (#/sorteoctl/desafio: un participante a la vez; el primero y, cuando alguien pierde, su reemplazo; hasta 4)
  views.sorteoctl = async (arg) => {
    if (!(await isAdmin())) return viewLogin();
    const des = arg === 'desafio';
    const G = des ? { name: '¿Quién quiere ser ganador?', n: 4, role: (i) => (i === 0 ? 'primer participante' : `reemplazo (participante ${i + 1} de 4)`), Role: (i) => `${i + 1}.` }
      : { name: 'El Rosko', n: 3, role: (i) => `concursante (${i + 1}.º de 3)`, Role: (i) => `${i + 1}.` };
    app.innerHTML = `<h1>Sorteo de concursantes${des ? ` · ${G.name}` : ''}</h1>
      <div class="cols">
        <div class="panel">
          <div id="rf-ann"></div>
          <p style="margin:14px 0"><button class="primary big rf-main paso" id="rf-draw">🎲 Sortear un concursante</button></p>
          <h2>Concursantes elegidos</h2>
          <div id="rf-picked" style="margin:10px 0"></div>
          <div class="row">
            <button class="primary" id="rf-create" hidden>✔ Aceptar y cargar ${G.name}</button>
            <button id="rf-reset">Empezar de nuevo</button>
          </div>
        </div>
        <details class="panel rf-more"><summary id="rf-count"></summary>
          <p class="muted small">Solo entran al sorteo quienes tienen su cartón abierto en este momento (🟢). Los demás (⚪) vuelven a entrar si abren de nuevo la página.</p>
          <div id="rf-people" style="margin-top:10px;max-height:420px;overflow:auto"></div>
          <p style="margin-top:10px"><button class="danger" id="rf-clear">Vaciar la lista</button></p>
        </details>
      </div>${BACK_BINGO}`;
    let picked = [];
    if (typeof paintGameNav === 'function') paintGameNav(); // el menú de juegos (BACK_BINGO) se completa al entrar
    api('POST', '/api/raffle/open', { game: des ? 'desafio' : 'rosco' }).catch(() => {});
    const load = async () => {
      const [r, p] = await Promise.all([api('GET', '/api/raffle'), api('GET', '/api/people')]);
      picked = r.picked;
      const online = new Set(p.connected);
      $('#rf-count').textContent = `${p.connected.length} conectados ahora · ${p.names.length} en la lista`;
      $('#rf-people').innerHTML = p.names.map((n) => `<div class="row between rf-row ${online.has(n) ? 'on' : 'off'}"><span>${online.has(n) ? '🟢' : '⚪'} ${esc(n)}</span><span class="row" style="gap:6px"><button data-edit="${esc(n)}">✏️ Editar</button><button class="danger" data-drop="${esc(n)}">Quitar</button></span></div>`).join('')
        || '<p class="muted">Aún no hay nadie. Aparecerán al unirse al bingo.</p>';
      const cf = r.confirm || {};
      const allOk = picked.length > 0 && picked.every((n) => cf[n] === 'ok');
      $('#rf-picked').innerHTML = picked.length ? picked.map((n, i) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${G.Role(i)} ${esc(n)} ${window.placeTag((r.places || {})[n])} <small class="rf-st ${cf[n] === 'ok' ? 'ok' : ''}">${cf[n] === 'ok' ? '✅ Confirmó' : '⏳ Esperando que confirme en su celular'}</small></b>${cf[n] === 'ok' ? '' : `<button data-confirm="${esc(n)}">✔ Confirmar a mano</button>`}<span class="row" style="gap:6px"><button data-edit="${esc(n)}">✏️ Editar</button><button data-remove="${esc(n)}">Quitar</button></span></div>`).join('')
        : '<p class="muted">Todavía no has sorteado a nadie.</p>';
      // Pedido de Cote (21 nov): el concursante que salió, grande para anunciarlo (cuando la tómbola ya terminó en pantalla)
      const off = (r.now || Date.now()) - Date.now();
      const rolling = r.mode !== 'tie' && r.roll && Date.now() + off < r.roll.at + (r.rollMs || 6000);
      const lastP = picked[picked.length - 1];
      const dec = r.declined || [];
      // Pedido de Cote (12 dic): antes de sortear se pregunta a todos si quieren participar; el sorteo es solo entre los del Sí
      const ask = r.ask; const asking = !!(ask && ask.open);
      const annKey = rolling ? 'roll' : `${picked.join('|')}#${lastP ? cf[lastP] : ''}#${dec.join('|')}#${asking ? `ask${ask.yes}` : ''}`;
      if ($('#rf-ann').dataset.k !== annKey) {
        $('#rf-ann').dataset.k = annKey;
        $('#rf-ann').innerHTML = rolling ? '<div class="panel ann"><small>📣 Para anunciar</small><span class="ann-t">🎲 Sorteando en pantalla…</span></div>'
          : asking && !picked.length ? window.annHtml(`¿Quién quiere subir a nuestro escenario a jugar ${G.name}?`, [], ['Contesten en su celular: Sí o No', `🙋 ${ask.yes} ${ask.yes === 1 ? 'quiere' : 'quieren'} participar`])
          : picked.length ? window.annHtml(des ? `🎲 Salió sorteado · ${G.role(picked.length - 1)} de ${G.name}` : `🎲 Salió sorteado · ${picked.length}.º de 3 para El Rosko`, [lastP], [(r.places || {})[lastP] ? `📍 ${r.places[lastP]}` : '', cf[lastP] === 'ok' ? (ask ? '✅ Que se acerque a nuestro escenario' : '✅ ¡Confirmó! Que se acerque a nuestro escenario') : '⏳ Esperando que confirme en su celular si quiere jugar'])
          : '';
        if (!rolling && dec.length) $('#rf-ann').insertAdjacentHTML('beforeend', `<p class="rf-dec">🙅 Prefirieron jugar online (no entran al sorteo): ${dec.map(esc).join(', ')}</p>`);
        if (rolling) setTimeout(load, r.roll.at + (r.rollMs || 6000) - (Date.now() + off) + 300);
      }
      // Pedido de Cote (20 nov): un solo botón que avanza: sortear a los 3 concursantes y, con los 3, cargar El Rosko
      // ¿Quién quiere ser ganador?: uno a la vez; el que salió y confirmó sube al escenario (si es reemplazo, sigue desde
      // la pregunta en que quedó el anterior)
      const dg = des ? await api('GET', '/api/desafio').catch(() => null) : null;
      const waiting = des && dg && picked.length > (dg.team || []).length; // el último sorteado todavía no sube
      const full = des ? waiting || picked.length >= G.n : picked.length >= G.n;
      const lastOk = lastP && cf[lastP] === 'ok';
      // Con los 3 elegidos, El Rosko se carga cuando los 3 confirmaron (pedido de Cote, 21 nov)
      $('#rf-draw').textContent = des ? (waiting ? (lastOk ? `✔ Que suba al escenario: ${lastP}` : '⏳ Esperando que confirme en su celular') : full ? 'Ya jugaron los 4 participantes' : `🎲 Sortear ${G.role(picked.length)}`)
        : full ? (allOk ? '✔ Cargar El Rosko con los 3' : '⏳ Esperando que confirmen en su celular') : `🎲 Sortear ${G.role(picked.length)}`;
      // Sin preguntar todavía (y sin nadie sorteado): el paso que sigue es la pregunta
      const needAsk = !ask && !picked.length && !full;
      if (needAsk) $('#rf-draw').textContent = '📣 Preguntar quién quiere participar';
      else if (asking && !full && !(des && waiting)) $('#rf-draw').textContent = ask.yes ? `🎲 Sortear ${G.role(picked.length)} · entre ${ask.yes} que ${ask.yes === 1 ? 'quiere' : 'quieren'}` : `🎲 Sortear ${G.role(picked.length)} · entre todos (nadie dijo que sí)`;
      $('#rf-draw').dataset.ask = needAsk ? '1' : '';
      $('#rf-draw').dataset.load = full ? '1' : '';
      $('#rf-draw').dataset.sube = waiting && lastOk ? lastP : '';
      $('#rf-draw').dataset.swap = waiting && lastOk && dg && dg.phase === 'swap' ? '1' : '';
      $('#rf-draw').disabled = needAsk ? false : des ? (waiting ? !lastOk : full || p.connected.filter((n) => !picked.includes(n) && !dec.includes(n)).length === 0)
        : full ? !allOk : p.connected.filter((n) => !picked.includes(n) && !dec.includes(n)).length === 0;
      // Mientras gira la tómbola en pantalla no se puede volver a sortear (simulación del 26 nov: el botón quedaba activo y daba error)
      if (rolling) { $('#rf-draw').disabled = true; $('#rf-draw').textContent = '🎲 Sorteando en pantalla…'; }
      $('#rf-create').hidden = full || !picked.length || des; // ¿Quién quiere ser ganador? necesita a los 2
      $('#rf-create').textContent = `✔ Cargar El Rosko con ${picked.length}`;
      $('#rf-create').disabled = !allOk;
    };
    $('#rf-draw').onclick = async () => {
      const d = $('#rf-draw').dataset;
      if (des && d.sube) { // sube al escenario: si es un reemplazo, entra en la partida; si es el primero, va al formulario del juego
        if (d.swap) { try { await api('POST', '/api/desafio/host', { action: 'sub', player: d.sube }); } catch (err) { fail(err); return; } }
        location.hash = '#/desafioctl'; return;
      }
      if (d.load) { $('#rf-create').click(); return; }
      if (d.ask) { try { await api('POST', '/api/raffle/ask'); toast('Pregunta enviada a todos los celulares'); await load(); } catch (err) { fail(err); } return; }
      try { await api('POST', '/api/raffle/draw'); toast('Sorteando en pantalla…'); await load(); } catch (err) { fail(err); }
    };
    // Corregir un nombre mal escrito o inapropiado; el cambio llega también al bingo y al rosco
    const edit = async (from) => {
      const to = prompt('Corrige el nombre:', from);
      if (to === null || to.trim() === from) return;
      try { await api('POST', '/api/people/rename', { from, to }); toast('Nombre corregido'); } catch (err) { fail(err); }
      await load();
    };
    $('#rf-picked').onclick = async (e) => {
      const d = e.target.dataset;
      if (d.edit) return void edit(d.edit);
      if (d.remove) { await api('POST', '/api/raffle/remove', { name: d.remove }).catch(fail); await load(); }
      if (d.confirm) { await api('POST', '/api/raffle/confirm', { name: d.confirm }).catch(fail); await load(); } // ya está en el escenario
    };
    $('#rf-people').onclick = async (e) => {
      const d = e.target.dataset;
      if (d.edit) return void edit(d.edit);
      if (d.drop && confirm(`¿Quitar a ${d.drop} de la lista? Ya no podrá salir sorteado.`)) { await api('POST', '/api/people/remove', { name: d.drop }).catch(fail); await load(); }
    };
    $('#rf-reset').onclick = async () => { await api('POST', '/api/raffle/reset').catch(fail); await load(); };
    $('#rf-clear').onclick = async () => {
      if (!confirm('¿Vaciar la lista de participantes? Se borran también los concursantes elegidos.')) return;
      await api('DELETE', '/api/people').catch(fail);
      await load();
    };
    $('#rf-create').onclick = async () => {
      if (des) { location.hash = '#/desafioctl'; return; } // el panel del juego toma a los 2 confirmados (principal y suplente)
      try {
        const w = await api('POST', '/api/wheels', { name: 'El Rosko', players: picked });
        location.hash = `#/ruedactl/${w.id}`;
      } catch (err) { fail(err); }
    };
    await load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  };

  // ---------- Pantalla de OBS ----------
  views.sorteo = async () => {
    document.body.classList.add('obs', 'raffle-screen');
    app.innerHTML = `<div id="rf"><div class="rf-title" id="rf-title">Sorteo de concursantes</div>
      <div class="rf-stage" id="rf-stage"></div><div class="rf-picked" id="rf-list"></div><div class="rf-rays"></div></div>`;
    let shownRoll = 0; // sorteo cuya animación ya se inició
    let spin = null;
    const confetti = () => {
      const colors = ['#ff4fa3', '#ff9a3d', '#ffe14d', '#3fe08f', '#35c6ff', '#9b5cff'];
      return `<div class="confetti">${Array.from({ length: 50 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${(Math.random() * 2).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s"></i>`).join('')}</div>`;
    };
    let isDes = false; // sorteo de ¿Quién quiere ser ganador?: un participante a la vez (hasta 4)
    let PL = {}; // dónde está cada sorteado
    const list = (names) => { $('#rf-list').classList.remove('rf-des'); $('#rf-list').innerHTML = names.map((n, i) => `<span><b>${i + 1}</b>${esc(n)}${window.placeTag(PL[n], 'rf-lplace')}</span>`).join(''); };
    const reveal = (st, celebrate) => {
      const des = st.game === 'desafio'; const at = st.picked.indexOf(st.roll.winner);
      const kick = st.mode === 'tie' ? (st.roll.game === 'rosco' ? '🏆 ¡Ganador de El Rosko!' : '🏆 ¡Ganador del bingo!') : des ? (at > 0 ? `🎉 Reemplazo · participante ${at + 1} de 4` : '🎉 Primer participante') : '🎉 ¡A jugar El Rosko!';
      $('#rf-stage').innerHTML = `${celebrate ? confetti() : ''}<div class="rf-card win ${celebrate ? 'pop' : ''}"><span class="rf-kicker">${window.sinEmoji(kick)}</span><span class="rf-name" style="--n:${st.roll.winner.length}">${esc(st.roll.winner)}</span>${window.placeTag((st.places || {})[st.roll.winner], 'rf-place')}</div>`;
      list(st.picked);
    };
    const poll = async () => {
      const st = await api('GET', '/api/raffle').catch(() => null);
      if (!st || !$('#rf-title')) return; // la pantalla ya pasó a otro juego mientras llegaba la respuesta
      isDes = st.mode !== 'tie' && st.game === 'desafio';
      PL = st.places || {};
      $('#rf-title').textContent = st.mode === 'tie' ? 'Desempate' : isDes ? '¿Quién quiere ser ganador? · Sorteo' : 'Sorteo de concursantes';
      if (!st.roll) {
        clearTimeout(spin); spin = null; shownRoll = 0;
        const ak = st.ask && st.ask.open ? st.ask : null; // la pregunta a todos los celulares (Cote, 12 dic)
        $('#rf-stage').innerHTML = ak ? `<div class="rf-card rf-ask"><span class="rf-dice">🙋</span><span class="rf-kicker">${ak.yes} ${ak.yes === 1 ? 'quiere' : 'quieren'} participar · Responde en tu celular</span><span class="rf-name small">¿Quieres subir a nuestro escenario?</span></div>`
          : `<div class="rf-card"><span class="rf-dice">🎲</span><span class="rf-kicker">${st.pool} participantes</span><span class="rf-name small">${isDes ? (st.picked.length ? '¿Quién será el reemplazo?' : '¿Quién será el primer participante?') : '¿Quién jugará El Rosko?'}</span></div>`;
        list(st.picked);
        return;
      }
      if (st.roll.at === shownRoll) { if (!spin) list(st.picked); return; }
      shownRoll = st.roll.at;
      clearTimeout(spin); spin = null;
      const left = st.rollMs - (st.now - st.roll.at);
      if (left <= 200) { reveal(st, false); return; } // ya había terminado: se muestra el resultado sin animar
      // Mientras gira no se muestra todavía al elegido en la lista de abajo
      list(st.picked.filter((n) => n !== st.roll.winner));
      const rollingText = st.mode === 'tie' ? `Sorteando entre ${st.pool} ${st.roll.game === 'rosco' ? 'concursantes empatados' : 'ganadores'}…` : isDes ? (st.picked.indexOf(st.roll.winner) > 0 ? 'Sorteando al reemplazo…' : 'Sorteando al primer participante…') : 'Sorteando…';
      $('#rf-stage').innerHTML = `<div class="rf-card rolling"><span class="rf-kicker">${rollingText}</span><span class="rf-reel" id="rf-prev"></span><span class="rf-name" id="rf-roll"></span><span class="rf-reel" id="rf-next"></span></div>`;
      let i = 0;
      const end = Date.now() + left;
      const tick = () => {
        const remaining = end - Date.now();
        if (remaining <= 0) { spin = null; reveal(st, true); if (document.body.classList.contains('full')) { sfx.played.push('tada'); sfx.play('tada'); } return; }
        const el = $('#rf-roll');
        const pool = st.roll.names;
        if (el) {
          el.textContent = pool[i % pool.length];
          el.style.setProperty('--n', pool[i % pool.length].length);
          if (document.body.classList.contains('full')) { sfx.ticks++; sfx.play('ratchet'); } // sonido de tómbola en el tablero del DJ
          const prev = $('#rf-prev');
          const next = $('#rf-next');
          if (prev) prev.textContent = pool[(i + pool.length - 1) % pool.length];
          if (next) next.textContent = pool[(i + 1) % pool.length];
          i++;
        }
        // rápido al comienzo (70 ms por nombre) y cada vez más lento en el último segundo y medio
        spin = setTimeout(tick, remaining > 1500 ? 70 : 70 + (1500 - remaining) / 4);
      };
      tick();
    };
    await poll();
    const timer = setInterval(poll, 700);
    return () => { clearInterval(timer); clearTimeout(spin); document.body.classList.remove('obs', 'raffle-screen'); };
  };
})();
