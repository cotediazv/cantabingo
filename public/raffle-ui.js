/* global views, app, $, esc, api, fail, toast, isAdmin, viewLogin, BACK_BINGO, sfx, paintGameNav */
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
      <div id="rf-howto"></div>
      <div class="cols">
        <div class="panel">
          <div id="rf-ann"></div>
          <p style="margin:14px 0"><button class="primary big rf-main paso" id="rf-draw">📲 Abrir inscripciones</button></p>
          <p class="rf-alt" id="rf-alt" hidden><button class="big" id="rf-alt-b"></button></p>
          <div id="rf-tres"></div>
          <div id="rf-insc"></div>
          <div id="rf-pickbox"><h2>Concursantes elegidos</h2>
          <div id="rf-picked" style="margin:10px 0"></div></div>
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
    let frida = false; // La Corona de Frida (sala mexicana, Cote, 31 dic): el mismo sorteo; el rosko se carga con F-R-I-D-A
    if (typeof paintGameNav === 'function') paintGameNav(); // el menú de juegos (BACK_BINGO) se completa al entrar
    api('POST', '/api/raffle/open', { game: des ? 'desafio' : 'rosco' }).catch(() => {});
    const load = async () => {
      const [r, p] = await Promise.all([api('GET', '/api/raffle'), api('GET', '/api/people')]);
      picked = r.picked;
      if (!des && !!r.frida !== frida) { frida = !!r.frida; G.name = frida ? 'La Corona de Frida' : 'El Rosko'; $('h1').textContent = frida ? 'Sorteo de concursantes · La Corona de Frida' : 'Sorteo de concursantes'; }
      const online = new Set(p.connected);
      $('#rf-count').textContent = `${p.connected.length} conectados ahora · ${p.names.length} en la lista`;
      $('#rf-people').innerHTML = p.names.map((n) => `<div class="row between rf-row ${online.has(n) ? 'on' : 'off'}"><span>${online.has(n) ? '🟢' : '⚪'} ${esc(n)}</span><span class="row" style="gap:6px"><button data-edit="${esc(n)}">✏️ Editar</button><button class="danger" data-drop="${esc(n)}">Quitar</button></span></div>`).join('')
        || window.bx('<p class="muted">Aún no hay nadie. Aparecerán al unirse al bingo.</p>');
      const cf = r.confirm || {};
      const allOk = picked.length > 0 && picked.every((n) => cf[n] === 'ok');
      $('#rf-picked').innerHTML = picked.length ? picked.map((n, i) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${G.Role(i)} ${esc(n)} ${window.placeTag((r.places || {})[n])} <small class="rf-st ${cf[n] === 'ok' ? 'ok' : ''}">${cf[n] === 'ok' ? '✅ Confirmó' : '⏳ Esperando que confirme en su celular'}</small></b>${cf[n] === 'ok' ? '' : `<button data-confirm="${esc(n)}">✔ Confirmar a mano</button>`}<span class="row" style="gap:6px"><button data-edit="${esc(n)}">✏️ Editar</button><button data-remove="${esc(n)}">Quitar</button></span></div>`).join('')
        : '<p class="muted">Todavía no has sorteado a nadie.</p>';
      // Pedido de Cote (21 nov): el concursante que salió, grande para anunciarlo (cuando la tómbola ya terminó en pantalla)
      const off = (r.now || Date.now()) - Date.now();
      // La tómbola de los inscritos (la de El Festival; Cote, 26 dic): mientras gira, el panel no adelanta a los sorteados
      const dRolling = r.mode !== 'tie' && r.drawRoll && Date.now() + off < r.drawRoll.at + r.drawRoll.ms;
      const rolling = (r.mode !== 'tie' && r.roll && Date.now() + off < r.roll.at + (r.rollMs || 6000)) || dRolling;
      const hideNow = dRolling ? r.drawRoll.picks : [];
      if (hideNow.length) $('#rf-picked').innerHTML = '<p class="muted">🎲 Sorteando en pantalla… Los sorteados aparecen aquí cuando termina la tómbola.</p>';
      // ¿Quién quiere ser ganador?: uno a la vez; el que salió y confirmó sube al escenario (si es reemplazo, sigue desde
      // la pregunta en que quedó el anterior)
      const dg = des ? await api('GET', '/api/desafio').catch(() => null) : null;
      // El que sube: el primero de los sorteados que todavía no jugó en esta partida (prueba del 27 dic: quien entra con la
      // llave del QR va a la cola, después del reemplazo que ya confirmó, y nunca se ofrece a alguien que ya jugó)
      const team = des && dg ? (dg.team || []).map((n) => n.toLocaleUpperCase('es')) : [];
      const upP = des ? picked.find((n) => !team.includes(n.toLocaleUpperCase('es'))) : null;
      const waiting = des && dg && picked.length > (dg.team || []).length && !!upP; // un sorteado todavía no sube
      // «📣 Para anunciar» nombra al mismo que ofrece el botón verde mientras alguien espera subir (experto, 27 dic)
      const lastP = waiting ? upP : picked[picked.length - 1];
      const lastI = picked.indexOf(lastP);
      const dec = r.declined || [];
      const bt = r.batch && !rolling && r.batch.names.every((n) => picked.includes(n)) && r.batch.names.includes(lastP) ? r.batch : null; // entraron los inscritos
      const annKey = rolling ? 'roll' : `${picked.join('|')}#${picked.map((n) => cf[n]).join('|')}#${dec.join('|')}#${bt ? bt.at : ''}#${lastP}`;
      if ($('#rf-ann').dataset.k !== annKey) {
        $('#rf-ann').dataset.k = annKey;
        $('#rf-ann').innerHTML = rolling ? '<div class="panel ann"><small>📣 Para anunciar</small><span class="ann-t">🎲 Sorteando en pantalla…</span></div>'
          : bt && bt.names.length > 1 ? window.annHtml(`${bt.drawn ? '🎲 ¡Ellos participan!' : '✔ Participan los inscritos'} · ${G.name}`, bt.names.map((n) => ((r.places || {})[n] ? `${n} · 📍 ${r.places[n]}` : n)), [bt.names.every((n) => cf[n] === 'ok') ? 'Que se acerquen a nuestro escenario' : '⏳ Esperando que confirmen en su celular'])
          : bt ? window.annHtml(`${bt.drawn ? '🎲 Salió sorteado entre los inscritos' : '✔ Participa el inscrito'} · ${des ? G.role(lastI) : G.name}`, [lastP], [(r.places || {})[lastP] ? `📍 ${r.places[lastP]}` : '', cf[lastP] === 'ok' ? 'Que se acerque a nuestro escenario' : '⏳ Esperando que confirme en su celular si quiere jugar'])
          : picked.length && (r.llaves || []).includes(lastP) ? window.annHtml(`📱 Entró con el QR · ${des ? G.role(lastI) : `${picked.length}.º de 3`} de ${G.name}`, [lastP], [(r.places || {})[lastP] ? `📍 ${r.places[lastP]}` : '', 'Que se acerque a nuestro escenario'])
          : picked.length ? window.annHtml(des ? `🎲 Salió sorteado · ${G.role(lastI)} de ${G.name}` : `🎲 Salió sorteado · ${picked.length}.º de 3 para ${G.name}`, [lastP], [(r.places || {})[lastP] ? `📍 ${r.places[lastP]}` : '', cf[lastP] === 'ok' ? '✅ ¡Confirmó! Que se acerque a nuestro escenario' : '⏳ Esperando que confirme en su celular si quiere jugar'])
          : '';
        if (!rolling && dec.length) $('#rf-ann').insertAdjacentHTML('beforeend', `<p class="rf-dec">🙅 Prefirieron jugar online (no entran al sorteo): ${dec.map(esc).join(', ')}</p>`);
        if (rolling) setTimeout(load, (dRolling ? r.drawRoll.at + r.drawRoll.ms : r.roll.at + (r.rollMs || 6000)) - (Date.now() + off) + 300);
      }
      // Pedido de Cote (20 nov): un solo botón que avanza: sortear a los 3 concursantes y, con los 3, cargar El Rosko
      const full = des ? waiting || picked.length >= G.n : picked.length >= G.n;
      const lastOk = upP && cf[upP] === 'ok';
      // Con los 3 elegidos, El Rosko se carga cuando los 3 confirmaron (pedido de Cote, 21 nov)
      $('#rf-draw').textContent = des ? (waiting ? (lastOk ? `✔ Que suba al escenario: ${upP}` : '⏳ Esperando que confirme en su celular') : full ? 'Ya jugaron los 4 participantes' : `🎲 Sortear ${G.role(picked.length)}`)
        : full ? (allOk ? `✔ Cargar ${G.name} con los 3` : '⏳ Esperando que confirmen en su celular') : `🎲 Sortear ${G.role(picked.length)}`;
      $('#rf-draw').dataset.load = full ? '1' : '';
      $('#rf-draw').dataset.sube = waiting && lastOk ? upP : '';
      $('#rf-draw').dataset.swap = waiting && lastOk && dg && dg.phase === 'swap' ? '1' : '';
      $('#rf-draw').disabled = des ? (waiting ? !lastOk : full || p.connected.filter((n) => !picked.includes(n) && !dec.includes(n)).length === 0)
        : full ? !allOk : p.connected.filter((n) => !picked.includes(n) && !dec.includes(n)).length === 0;
      // ---------- Inscripción desde el celular (Cote, 26 dic: como en El Festival) ----------
      // Abrir inscripciones (60 s) → si se inscriben más que los cupos, «Sortear los N que participan» (tómbola de El
      // Festival); si son menos, «Seguir con los N inscritos»; si nadie se inscribe, el botón verde reabre la inscripción
      // (Cote, 1 ene: «todos los juegos eran con inscripción voluntaria. No por sorteo así a cualquiera»; antes, el sorteo
      // entre todos los conectados). Los inscritos que no salen quedan para el próximo cupo (en ¿Quién quiere ser ganador?,
      // el reemplazo).
      const ins = r.signups || [];
      const away = r.away || []; // inscritos que ya no tienen el celular abierto: no entran al sorteo
      const pend = ins.filter((n) => !picked.includes(n) && !dec.includes(n) && !away.includes(n));
      const canMore = !full && !rolling;
      const nWant = des ? 1 : Math.max(0, G.n - picked.length);
      let alt = null; // botón de abajo (opcional, sin verde)
      $('#rf-draw').dataset.signup = '';
      $('#rf-draw').classList.remove('rf-on');
      if (canMore && r.signup) {
        // el botón verde cierra las inscripciones (consejo KRB, 26 dic: sin franja gris), con el reloj y cuántos van
        const end = Date.now() + (r.clockUntil - (r.now || Date.now()));
        $('#rf-draw').innerHTML = `⏹ Cerrar inscripciones · <span class="insc-clock" data-end="${end}">${window.clockOf(end)}</span> · ${ins.length} ${ins.length === 1 ? 'inscrito' : 'inscritos'}`;
        $('#rf-draw').disabled = false; $('#rf-draw').classList.add('rf-on');
        $('#rf-draw').dataset.signup = '0'; $('#rf-draw').dataset.load = '';
      } else if (canMore && pend.length > nWant) {
        $('#rf-draw').textContent = `🎲 Sortear entre ${pend.length} inscritos`;
        $('#rf-draw').disabled = false; $('#rf-draw').dataset.load = '';
        alt = { t: '📲 Reabrir inscripciones', signup: '1' }; // mantiene a los que ya están y suma a los nuevos (Cote, 26 dic)
      } else if (canMore && pend.length) {
        $('#rf-draw').textContent = des || pend.length === 1 ? `✔ Seguir con ${pend[0]}` : `✔ Seguir con los ${pend.length} inscritos`;
        $('#rf-draw').disabled = false; $('#rf-draw').dataset.load = '';
        alt = { t: '📲 Reabrir inscripciones', signup: '1' };
      } else if (canMore && !r.signupAt && !picked.length) { // al empezar: abrir inscripciones
        $('#rf-draw').textContent = '📲 Abrir inscripciones'; $('#rf-draw').disabled = false;
        $('#rf-draw').dataset.signup = '1'; $('#rf-draw').dataset.load = '';
      } else if (canMore && !des && bt && picked.length >= 2 && picked.every((n) => cf[n] === 'ok')) { // (con 1 no: mínimo 2, Cote, 2 ene) // entraron menos inscritos que cupos: se sigue con los que hay
        $('#rf-draw').textContent = `✔ Cargar ${G.name} con ${picked.length}`; $('#rf-draw').disabled = false; $('#rf-draw').dataset.load = '1';
        alt = { t: '📲 Reabrir inscripciones', signup: '1' }; // faltan participantes: se reabre y quedan los que ya están (Cote, 26 dic)
      } else if (canMore) { // nadie se inscribió (o ya salieron todos los inscritos): el paso que sigue es reabrir la inscripción
        // (Cote, 1 ene: «No por sorteo así a cualquiera»): nunca se sortea entre todos los conectados
        $('#rf-draw').textContent = r.signupAt ? `📲 ${ins.length ? 'No quedan inscritos' : 'Nadie se inscribió'}: reabrir inscripciones` : '📲 Abrir inscripciones';
        $('#rf-draw').disabled = false; $('#rf-draw').dataset.signup = '1'; $('#rf-draw').dataset.load = '';
      }
      // Si faltan jugadores (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar el
      // juego así nomás»; «Para todos»): con la inscripción ya cerrada, menos concursantes que los cupos y nadie más por sortear
      // que sobre. «🎲 Nuevo sorteo (solo entre los inscritos)»: entre los inscritos que no han salido; si no queda ninguno,
      // reabre la inscripción. «📱 Inscribir a alguien con QR»: la llave en grande en las pantallas. El verde, «▶ Comenzar el
      // juego con los que hay»: carga El Rosko con los que hay (y los inscritos que quedan). En ¿Quién quiere ser ganador? se
      // juega con un participante a la vez: sin ninguno, no se puede comenzar.
      const tbOn = !!window.tresBotones && canMore && !r.signup && !!r.signupAt && !r.roscoEnJuego && (des ? !pend.length : picked.length + pend.length < G.n);
      delete $('#rf-draw').dataset.tb;
      if (tbOn) {
        const TB = window.tresBotones;
        const no = des ? `Comenzar el juego con los que hay: ${G.name} se juega con un participante a la vez; primero tiene que entrar uno (Nuevo sorteo o QR).`
          : !picked.length && !pend.length ? 'Comenzar el juego con los que hay: todavía no hay nadie.' : picked.length + pend.length < 2 ? 'Comenzar el juego con los que hay: se necesitan al menos 2 participantes.' // mínimo 2 (Cote, 2 ene: «Sí, a los dos»)
            : !pend.length && !allOk ? 'Comenzar el juego con los que hay: falta que confirmen en su celular.' : '';
        const o = { fam: des ? 'desafio' : 'rosco', hay: picked.length, total: des ? 1 : G.n, quedan: pend.length, attrSorteo: `data-tbs="${pend.length ? 'draw' : 'signup'}"`, comenzarNo: no,
          ...(des ? { titulo: picked.length ? `Falta el participante que sigue (${G.role(picked.length)})` : 'Falta el primer participante' } : picked.length + pend.length === 1 ? { titulo: 'Falta al menos 1 persona más para empezar (hay 1)' } : {}) };
        const k = JSON.stringify(o);
        if ($('#rf-tres').dataset.k !== k) { $('#rf-tres').dataset.k = k; $('#rf-tres').innerHTML = TB.barra(o); TB.sync(true); }
        $('#rf-draw').textContent = TB.TXT.comenzar; $('#rf-draw').disabled = !!no;
        $('#rf-draw').dataset.tb = pend.length ? 'drawload' : 'load'; $('#rf-draw').dataset.signup = ''; $('#rf-draw').dataset.load = '';
        alt = null;
      } else if (!des && canMore && !r.signup && !r.roscoEnJuego && picked.length === 1 && !pend.length && window.tresBotones) {
        // Mínimo 2 (Cote, 2 ene: «Sí, a los dos»), sin los tres botones (p. ej. entró 1 con el QR sin abrir la inscripción): el
        // verde reabre las inscripciones y, debajo, solo el QR del animador (como en El Festival y La Hora de la Verdad)
        const TB = window.tresBotones;
        const o = { fam: 'rosco', hay: 1, total: G.n, sinSorteo: true, titulo: 'Falta al menos 1 persona más para empezar (hay 1)', nota: 'Se necesitan al menos 2 participantes: reabre las inscripciones con el botón verde o que alguien entre con el QR; apenas haya 2, se sigue' };
        const k = JSON.stringify(o);
        if ($('#rf-tres').dataset.k !== k) { $('#rf-tres').dataset.k = k; $('#rf-tres').innerHTML = TB.barra(o); TB.sync(true); }
        $('#rf-draw').textContent = '📲 Reabrir inscripciones'; $('#rf-draw').disabled = false;
        $('#rf-draw').dataset.signup = '1'; $('#rf-draw').dataset.load = '';
        alt = null;
      } else if ($('#rf-tres').dataset.k) { $('#rf-tres').dataset.k = ''; $('#rf-tres').innerHTML = ''; }
      $('#rf-alt').hidden = !alt;
      if (alt) { $('#rf-alt-b').textContent = alt.t; $('#rf-alt-b').disabled = !!alt.disabled; $('#rf-alt-b').dataset.signup = alt.signup || ''; }
      // (Cote, 27 dic: «Las instrucciones al momento de cargar el juego le tienen que aparecer al animador. Después desaparecen»,
      // lo mismo que en Las 500 Millas): se ven al cargar y durante la inscripción; desaparecen con el sorteo
      // (Cote, 27 dic: «lo primero que tiene que aparecer es la lista de las personas que van a jugar. En primer lugar.»): ya
      // sorteados, «Concursantes elegidos» sube arriba de todo en el panel; antes del sorteo queda donde estaba
      { const pb = $('#rf-pickbox'); const pn = pb.parentNode; const top = picked.length > 0;
        if (top && pn.firstElementChild !== pb) pn.insertBefore(pb, pn.firstElementChild);
        else if (!top && pb.previousElementSibling !== $('#rf-insc')) pn.insertBefore(pb, $('#rf-insc').nextSibling); }
      $('#rf-howto').innerHTML = !picked.length && !rolling ? window.readAloud(`${G.name} · Inscripciones`, window.INSC_HOWTO(des)) : '';
      // Lista de inscritos en el panel (con su lugar); los que ya salieron, marcados
      const insSig = JSON.stringify([ins, picked, dec, r.places, hideNow, away, picked.map((n) => cf[n])]);
      if ($('#rf-insc').dataset.k !== insSig) {
        $('#rf-insc').dataset.k = insSig;
        $('#rf-insc').innerHTML = ins.length || r.signup ? `<h2>📲 Inscritos (${ins.length})</h2><div class="rf-ins">${ins.map((n) => `<div class="rf-ins-row ${picked.includes(n) && !hideNow.includes(n) ? 'in' : ''}"><b>${esc(n)}</b>${window.placeTag((r.places || {})[n])}<em>${picked.includes(n) && !hideNow.includes(n) ? (cf[n] === 'ok' ? '✅ Participa' : '⏳ Salió: confirma en su celular') : dec.includes(n) ? '🙅' : away.includes(n) ? '⚪ Se desconectó: no entra' : ''}</em></div>`).join('') || '<p class="muted">Todavía nadie. Se inscriben desde su celular.</p>'}</div>` : '';
      }
      // Mientras gira la tómbola en pantalla no se puede volver a sortear (simulación del 26 nov: el botón quedaba activo y daba error)
      if (rolling) { $('#rf-draw').disabled = true; $('#rf-draw').textContent = '🎲 Sorteando en pantalla…'; }
      $('#rf-create').hidden = full || picked.length < 2 || des || tbOn; // (con 1 no se carga: mínimo 2, Cote, 2 ene) // ¿Quién quiere ser ganador? necesita a los 2 (con los tres botones, el verde ya carga)
      $('#rf-create').textContent = `✔ Cargar ${G.name} con ${picked.length}`;
      $('#rf-create').disabled = !allOk;
      // Con un rosko en juego, el sorteo no carga otro encima (Cote, 27 dic: «la idea es que no se vuelva a trabar»)
      delete $('#rf-draw').dataset.vuelve;
      if (!des && r.roscoEnJuego) {
        // y el botón lleva de vuelta al rosko en curso: el panel nunca queda sin salida (consejo KRB, 27 dic)
        $('#rf-draw').textContent = `Volver a ${G.name} en juego`; $('#rf-draw').disabled = false; $('#rf-draw').dataset.load = ''; $('#rf-draw').dataset.signup = ''; $('#rf-draw').dataset.vuelve = '1';
        $('#rf-create').hidden = true; $('#rf-alt').hidden = true;
      }
    };
    $('#rf-draw').onclick = async () => {
      const d = $('#rf-draw').dataset;
      if (d.vuelve) { const w = ((await api('GET', '/api/wheel-current').catch(() => ({}))).wheels || [])[0]; if (w) location.hash = `#/ruedactl/${w.id}`; else toast('Sin conexión, prueba de nuevo'); return; }
      if (des && d.sube) { // sube al escenario: si es un reemplazo, entra en la partida; si es el primero, va al formulario del juego
        if (d.swap) { try { await api('POST', '/api/desafio/host', { action: 'sub', player: d.sube }); } catch (err) { fail(err); return; } }
        location.hash = '#/desafioctl'; return;
      }
      if (d.tb) { // «▶ Comenzar el juego con los que hay» (Cote, 1 ene): entran los inscritos que quedan y se carga El Rosko
        if (d.tb === 'drawload') { try { await api('POST', '/api/raffle/draw'); await load(); } catch (err) { fail(err); return; } }
        $('#rf-create').click(); return;
      }
      if (d.load) { $('#rf-create').click(); return; }
      if (d.signup) { try { await api('POST', '/api/raffle/signup', { on: d.signup === '1' }); toast(d.signup === '1' ? 'Inscripciones abiertas' : 'Inscripciones cerradas'); await load(); } catch (err) { fail(err); } return; }
      try { await api('POST', '/api/raffle/draw'); toast('Sorteando en pantalla…'); await load(); } catch (err) { fail(err); }
    };
    // «🎲 Nuevo sorteo (solo entre los inscritos)» de los tres botones (Cote, 1 ene): entre los inscritos que no han salido o,
    // si no queda ninguno, reabrir la inscripción (el QR lo maneja window.tresBotones)
    $('#rf-tres').onclick = async (e) => {
      const b = e.target.closest('[data-tbs]'); if (!b) return;
      try {
        if (b.dataset.tbs === 'draw') { await api('POST', '/api/raffle/draw'); toast('Sorteando entre los inscritos…'); } else { await api('POST', '/api/raffle/signup', { on: true }); toast('Inscripciones abiertas'); }
      } catch (err) { fail(err); }
      await load();
    };
    // Botón de abajo: reabrir las inscripciones (ya no hay sorteo entre todos los conectados; Cote, 1 ene)
    $('#rf-alt-b').onclick = async () => {
      const sg = $('#rf-alt-b').dataset.signup;
      try {
        if (sg) await api('POST', '/api/raffle/signup', { on: sg === '1' });
      } catch (err) { fail(err); }
      await load();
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
      if (window.rfLoading) return; // un doble toque con mala señal no carga dos roskos (consejo KRB, 27 dic)
      window.rfLoading = true; $('#rf-create').disabled = true; $('#rf-draw').disabled = true;
      try {
        const w = await api('POST', '/api/wheels', { name: 'El Rosko', players: picked, ...(frida ? { frida: true } : {}) });
        location.hash = `#/ruedactl/${w.id}`;
      } catch (err) { fail(err); }
      window.rfLoading = false;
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
    // Sonidos de la inscripción de La Corona, El Rosko y ¿Quién quiere ser ganador? (revisión 2, 2 ene: quedaban en silencio): «abre»
    // al abrir las inscripciones; mientras están abiertas, el mismo reloj suave de El objeto y el Festival (cada vez más rápido);
    // al agotarse, las bocinas; si el animador las cierra antes, «cierra». En el tablero y en el GC (sfx.aqui), una vez cada uno,
    // nada con ?mudo=1. El primer estado (pantalla recién abierta) no toca «abre».
    const inscSnd = (() => {
      let was = null; let end = 0; let total = 60000; let t = null; let flip = false;
      const play = (x) => { sfx.played.push(x); sfx.play(x); };
      const loop = () => {
        clearTimeout(t); t = null;
        if (!end || !$('#rf-title')) return;
        const left = end - Date.now();
        if (left <= 0) { end = 0; play('alarm'); return; }
        sfx.ticks++; sfx.play(flip ? 'softTock' : 'softTick'); flip = !flip;
        const rate = left <= 5000 ? 5 : 1 + 4 * Math.min(1, Math.max(0, (total - left) / (total - 5000)));
        t = setTimeout(loop, Math.min(1000 / rate, left + 30));
      };
      return {
        paint(st) {
          const on = st.mode !== 'tie' && !!st.signup && !!st.clockUntil;
          if (!sfx.aqui(document.body.classList.contains('full'))) { was = on; return; }
          if (on && (was === false || (was === null && st.signupAt && st.now - st.signupAt < 4000))) play('abre'); // (al abrirlas, la pantalla recién pasa al sorteo: cuenta si se abrieron hace un momento)
          if (!on && end) { const early = end - Date.now() > 700; end = 0; clearTimeout(t); if (early) play('cierra'); }
          if (on) { const e = Date.now() + (st.clockUntil - st.now); if (!end || Math.abs(e - end) > 1500) { end = e; total = Math.max(5500, st.clockMs || 60000); loop(); } }
          was = on;
        },
        stop() { end = 0; clearTimeout(t); },
      };
    })();
    let isDes = false; // sorteo de ¿Quién quiere ser ganador?: un participante a la vez (hasta 4)
    let PL = {}; // dónde está cada sorteado
    const list = (names) => { $('#rf-list').classList.remove('rf-des'); $('#rf-list').innerHTML = names.map((n, i) => `<span><b>${i + 1}</b><i class="rf-nm">${esc(n)}</i>${window.placeTag(PL[n], 'rf-lplace')}</span>`).join(''); };
    const reveal = (st, celebrate) => {
      const des = st.game === 'desafio'; const at = st.picked.indexOf(st.roll.winner);
      const kick = st.mode === 'tie' ? (st.roll.game === 'rosco' ? '🏆 ¡Ganador de El Rosko!' : window.bx('🏆 ¡Ganador del bingo!')) : des ? (at > 0 ? `🎉 Reemplazo · participante ${at + 1} de 4` : '🎉 Primer participante') : `🎉 ¡A jugar ${st.frida ? 'La Corona de Frida' : 'El Rosko'}!`; // sala mexicana: La Corona de Frida (Cote, 1 ene)
      $('#rf-stage').innerHTML = `${celebrate ? confetti() : ''}<div class="rf-card win ${celebrate ? 'pop' : ''}"><span class="rf-kicker">${window.sinEmoji(kick)}</span><span class="rf-name" style="--n:${st.roll.winner.length}">${esc(st.roll.winner)}</span>${window.placeTag((st.places || {})[st.roll.winner], 'rf-place')}</div>`;
      list(st.picked);
    };
    // La frase grande de la tarjeta («¿Quieres jugar La Corona de Frida?», «Prepárense para subir al escenario») siempre entera:
    // si no cabe en su línea (en el GC queda a la izquierda del QR), se achica la letra (Cote, 1 ene: revisión de la sala mexicana)
    const fitSmall = () => { const el = document.querySelector('#rf .rf-name.small'); if (!el) return; el.style.fontSize = ''; const box = el.parentElement; const room = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight); let f = parseFloat(getComputedStyle(el).fontSize); el.style.whiteSpace = 'nowrap'; const one = el.scrollWidth; el.style.whiteSpace = ''; if (document.body.classList.contains('full') || one <= room || !room) return; f = f * room / one * 0.97; el.style.fontSize = `${f.toFixed(1)}px`; };
    new MutationObserver(() => requestAnimationFrame(fitSmall)).observe($('#rf-stage'), { childList: true });
    const poll = async () => {
      const st = await api('GET', '/api/raffle').catch(() => null);
      if (!st || !$('#rf-title')) return; // la pantalla ya pasó a otro juego mientras llegaba la respuesta
      inscSnd.paint(st);
      isDes = st.mode !== 'tie' && st.game === 'desafio';
      PL = st.places || {};
      $('#rf').classList.toggle('rf-frida', st.mode !== 'tie' && !!st.frida); // La Corona: los sorteados en fila, sobre las banderitas (filaFrida)
      $('#rf-title').textContent = st.mode === 'tie' ? 'Desempate' : isDes ? '¿Quién quiere ser ganador? · Sorteo' : 'Sorteo de concursantes';
      // Inscripción desde el celular (Cote, 26 dic: como en El Festival): llamado con el reloj (el QR va en la esquina); si se inscribieron
      // más que los cupos, «Inscripciones cerradas · Sorteamos a los N que participan»; la tómbola es la de El Festival
      const gName = isDes ? '¿Quién quiere ser ganador?' : st.frida ? 'La Corona de Frida' : 'El Rosko'; // La Corona de Frida (sala mexicana, 31 dic)
      if (st.mode !== 'tie' && st.drawRoll) {
        window.drawRollShow(st.drawRoll, { now: st.now, venue: document.body.dataset.venue || '', head: `${gName} · Sorteo de participantes`, ask: st.drawRoll.picks.length > 1 ? '🎲 ¿Quiénes participan?' : isDes && st.picked.length > 1 ? '🎲 ¿Quién es el reemplazo?' : '🎲 ¿Quién participa?' });
        const left = st.drawRoll.ms - (st.now - st.drawRoll.at);
        if (left > 0) { list(st.picked.filter((n) => !st.drawRoll.picks.includes(n))); $('#rf-stage').innerHTML = '<div class="rf-card rolling"><span class="rf-kicker">Sorteando entre los inscritos…</span></div>'; return; }
      }
      const iSig = JSON.stringify([st.signup, st.clockUntil, (st.signups || []).length, st.overflow, st.batch && st.batch.at, st.picked]);
      if (st.mode !== 'tie' && !st.roll && (st.signup || st.overflow || st.batch)) {
        clearTimeout(spin); spin = null; shownRoll = 0;
        if ($('#rf-stage').dataset.i === iSig) return;
        $('#rf-stage').dataset.i = iSig;
        const end = Date.now() + ((st.clockUntil || 0) - st.now);
        if (st.signup) {
          $('#rf-stage').innerHTML = `<div class="rf-card rf-insc${st.frida ? ' rf-crn' : ''}">${st.frida ? window.coronaMini('crn-insc') : ''}<span class="rf-kicker">Inscripciones abiertas</span><span class="rf-name small">${isDes ? esc(gName) : `¿Quieres jugar ${esc(gName)}?`}</span>
            <span class="rf-sub">Inscríbete desde tu celular · <b class="insc-clock" data-end="${end}">${window.clockOf(end)}</b> · ${(st.signups || []).length} ${(st.signups || []).length === 1 ? 'inscrito' : 'inscritos'}</span></div>`; // el QR ya está en la esquina (sin información duplicada)
        } else if (st.overflow) {
          $('#rf-stage').innerHTML = `<div class="rf-card rf-insc"><span class="rf-kicker">Inscripciones cerradas</span><span class="rf-name small">${isDes ? (st.picked.length ? 'Sorteamos al reemplazo' : 'Sorteamos al participante') : `Sorteamos a los ${st.need} que participan`}</span><span class="rf-sub">Se inscribieron ${st.pending} personas</span></div>`;
        } else {
          const b = st.batch;
          $('#rf-stage').innerHTML = b.names.length > 1 ? `<div class="rf-card win"><span class="rf-kicker">${window.sinEmoji(b.drawn ? '🎲 ¡Ellos participan!' : '🎉 ¡Ellos participan!')}</span><span class="rf-name small">Prepárense para subir al escenario</span></div>`
            : `<div class="rf-card win"><span class="rf-kicker">${window.sinEmoji(isDes ? (st.picked.indexOf(b.names[0]) > 0 ? `🎉 Reemplazo · participante ${st.picked.indexOf(b.names[0]) + 1} de 4` : '🎉 Primer participante') : `🎉 ¡A jugar ${gName}!`)}</span><span class="rf-name" style="--n:${b.names[0].length}">${esc(b.names[0])}</span>${window.placeTag((st.places || {})[b.names[0]], 'rf-place')}</div>`;
        }
        list(st.picked);
        return;
      }
      $('#rf-stage').dataset.i = '';
      if (!st.roll) {
        clearTimeout(spin); spin = null; shownRoll = 0;
        $('#rf-stage').innerHTML = `<div class="rf-card"><span class="rf-dice">🎲</span><span class="rf-kicker">${st.pool} participantes</span><span class="rf-name small">${isDes ? (st.picked.length ? '¿Quién será el reemplazo?' : '¿Quién será el primer participante?') : `¿Quién jugará ${gName}?`}</span></div>`;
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
        if (remaining <= 0) { spin = null; reveal(st, true); if (sfx.aqui()) { sfx.tombola(false); sfx.played.push('tada'); sfx.play('tada'); } return; } // el tablero y el GC (Cote, 1 ene)
        const el = $('#rf-roll');
        const pool = st.roll.names;
        if (el) {
          el.textContent = pool[i % pool.length];
          el.style.setProperty('--n', pool[i % pool.length].length);
          if (sfx.aqui()) { sfx.ticks++; if (!sfx.tombolando()) sfx.tombola(true); } // sonido de tómbola en el tablero del DJ y en el GC (Cote, 1 ene) (Cote, 27 dic: «Taca, taca, taca, taca»; antes un golpe por nombre)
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
    // La Corona de Frida en el GC (Cote, 2 ene: «Los concursantes tienen que aparecer sobre el GC… Ya no más sobre las cabezas»;
    // «La parte superior a donde están las banderitas, ponéis los tres, uno al lado del otro, y se van achicando a medida que son
    // muy largos»): los sorteados van en una fila pareja justo encima del papel picado de la tarjeta de abajo; cada nombre en una
    // línea, achicado si es largo (nunca cortado). Nada arriba ni al medio de la pantalla.
    const filaFrida = () => {
      const rf = $('#rf'); const ls = $('#rf-list'); const card = $('#rf-stage .rf-card');
      if (!rf || !ls) return;
      const on = rf.classList.contains('rf-frida') && document.documentElement.classList.contains('mx') && !document.body.classList.contains('full');
      if (!on || !card) { ls.style.top = ''; ls.style.left = ''; ls.style.width = ''; return; }
      const r = card.getBoundingClientRect();
      ls.style.left = `${Math.round(r.left)}px`; ls.style.width = `${Math.round(r.width)}px`;
      ls.style.top = `${Math.round(r.top - innerHeight * 0.074 - ls.offsetHeight - innerHeight * 0.008)}px`; // sobre el papel picado (7,4 vh)
      ls.querySelectorAll('.rf-nm').forEach((x) => window.fitOneLine(x, 10));
    };
    new MutationObserver(() => requestAnimationFrame(filaFrida)).observe($('#rf-stage'), { childList: true, subtree: true });
    new MutationObserver(() => requestAnimationFrame(filaFrida)).observe($('#rf-list'), { childList: true });
    addEventListener('resize', filaFrida);
    const timer = setInterval(() => { poll(); fitSmall(); filaFrida(); }, 700); // también cuando ya cargaron las letras (la de lotería es más ancha)
    return () => { clearInterval(timer); removeEventListener('resize', filaFrida); clearTimeout(spin); sfx.tombola(false); inscSnd.stop(); document.body.classList.remove('obs', 'raffle-screen'); };
  };
})();
