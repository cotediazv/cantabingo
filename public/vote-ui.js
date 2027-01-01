/* global views, app, $, esc, api, qr, joinUrl, isAdmin, viewLogin, fail, sfx, activitiesNav */
// Votación del público: panel del animador, teclera del celular, GC de OBS y tablero del DJ.
(() => {
  const n = (t) => `style="--n:${Math.max(6, String(t).length)}"`;
  // Nota promedio con un decimal; con dos si empata con otro (el servidor dice cuántos: dec)
  const note = (x, d) => Number(x).toFixed(d === 2 ? 2 : 1).replace('.', ',');
  const ord = (p) => `${p}.º lugar`;
  const title = (st) => st.title || 'Votación';
  // Número del participante (orden en que se anotó), para que el animador pueda decir «la número 3»
  const badge = (x) => (x ? `<u class="v-no">${x}</u>` : '');
  const nm = (p) => `${badge(p.no)}${esc(p.name)}`;
  // Collage de objetos locos (El objeto más extraño, sala mexicana): láminas de la Lotería que son objetos (la chancla, la piñata,
  // la máscara, el molcajete, el cántaro, el trompo del pastor, la calavera y la torta) y dos monitos de relleno;
  // cada uno en su lugar, inclinado, entra con un salto y después flota (tema-mexicana.css, .oc-*)
  const OC = [['img/loteria/35.webp', 3, 6, 17, -9], ['img/loteria/11.webp', 23, 1, 17, 6], ['img/loteria/28.webp', 43, 7, 17, -5], ['img/loteria/40.webp', 63, 0, 17, 8], ['img/loteria/relleno/tabasco.webp', 84, 10, 12, 12],
    ['img/loteria/relleno/guitarra.webp', 1, 53, 12, -12], ['img/loteria/43.webp', 15, 48, 17, -6], ['img/loteria/47.webp', 35, 53, 17, 7], ['img/loteria/25.webp', 55, 47, 17, -8], ['img/loteria/34.webp', 75, 52, 17, 5]];
  const collageHTML = (s) => `<div class="oc-wall">${OC.map(([src, x, y, w, r], i) => `<img class="oc-i" src="${src}" alt="" style="--x:${x}%;--y:${y}%;--w:${w}%;--r:${r}deg;--d0:${(i * 0.09).toFixed(2)}s;--d:${(0.6 + (i % 5) * 0.35).toFixed(2)}s;--t:${(2.6 + (i % 3) * 0.5).toFixed(1)}s">`).join('')}</div>
    <b class="oc-cap">${esc(s.main)}</b><span class="oc-sub">${esc(s.sub)}</span>`;
  // La gran final: los dos nombres enteros, cada uno en su línea, y la frase; la letra se achica hasta que quepan a lo ancho y a lo
  // alto (GC: fitDuel, contra la franja; tablero: contra su recuadro). Revisión de la noche, 2 ene: en el tablero un nombre largo
  // ocupaba tres líneas y el segundo nombre quedaba cortado abajo.
  window.fitDuelEl = (d, limH) => {
    if (!d || !d.isConnected) return;
    const main = d.parentElement; d.style.fontSize = '';
    let f = parseFloat(getComputedStyle(d).fontSize) || 40;
    const over = () => d.scrollWidth > d.clientWidth + 1 || main.scrollHeight > Math.min(main.clientHeight, limH ? limH() : Infinity) + 1 || Array.prototype.some.call(d.querySelectorAll('.vd-n'), (x) => x.offsetWidth > d.clientWidth + 1);
    for (let i = 0; i < 60 && over() && f > 10; i++) { f *= 0.95; d.style.fontSize = `${f.toFixed(1)}px`; }
  };
  const versus = (st) => st.final.players.map((p) => `<i class="vd-n">${esc(p.name)}</i>`).join(' <em>vs</em> '); // cada nombre en su recuadro (así se mide entero)
  const CELEBRATE_MS = 6000;
  // Reloj del llamado a participar: cada pantalla lo lleva con su propia hora, a partir de lo que dice el servidor
  let clockEnd = 0;
  let clockKey = 0;
  const setClock = (st) => { if (st.clockUntil !== clockKey) { clockKey = st.clockUntil; if (st.clockUntil) clockEnd = Date.now() + (st.clockUntil - st.now); } }; // al cerrarse se conserva la hora de término, para saber si fue antes de tiempo
  const clockLeft = () => Math.max(0, clockEnd - Date.now());
  const clockText = () => { const s = Math.ceil(clockLeft() / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  setInterval(() => { if (clockKey) { const t = clockText(); for (const el of document.querySelectorAll('.v-clock')) if (el.textContent !== t) el.textContent = t; } }, 200);
  // Las 5 notas del público están 8 s en pantalla: en el GC, un reloj que baja («⏱ 0:08»), no «8 s» suelto, que parecía una nota
  // más (revisión 2, 2 ene)
  const notasTxt = (fin) => `⏱ 0:${String(Math.ceil(Math.max(0, fin - Date.now()) / 1000)).padStart(2, '0')}`;
  setInterval(() => { for (const el of document.querySelectorAll('.v-notas')) { const t = notasTxt(Number(el.dataset.fin) || 0); if (el.textContent !== t) el.textContent = t; } }, 250);
  const thing = (p) => (p.thing ? `<i class="v-thing">${esc(p.thing)}</i>` : '');
  // El lugar donde está (Cote, 26 nov): junto a la canción u objeto, bajo el nombre
  const withPlace = (p, txt) => [txt, p && p.place ? p.place : ''].filter(Boolean).join(' · ');
  const withThing = (p) => (p.thing ? `${p.name} · ${p.thing}` : p.name);
  const isK = (st) => st.mode === 'karaoke';
  const fest = (st) => (st.variante === 'despecho' && st.title ? st.title : st.venue === 'evento' && st.mode === 'karaoke' && st.title ? st.title : `El Festival de ${window.lugarCorto ? window.lugarCorto(st.venue) : 'Frida'}`); // Festival del Despecho (sala mexicana, 31 dic): su nombre
  // Para leer al partir cada juego (pedido de Cote)
  const howtoLines = (st) => (isK(st) ? [
    `${st.max} participantes cantan. Si se inscriben más, sorteo.`,
    ...(st.variante === 'despecho' ? ['Canciones de despecho: elige una sugerencia o escribe la tuya.'] : []), // Festival del Despecho (Cote, 31 dic)
    'Canciones cortas.',
    'Todos votan desde las mesas: nota del 1 al 10.',
    'Al terminar la votación, se muestran en pantalla <b>5 notas del público al azar</b>, que no determinan el promedio. El promedio se conoce al final del concurso.',
    'Gana el mejor <b>promedio</b>.',
  ] : [
    `${st.max} participantes muestran su objeto. Si se inscriben más, sorteo.`,
    'Todos votan desde las mesas: nota del 1 al 10.',
    'Gran final entre los dos primeros.',
  ]);
  const howtoTitle = (st) => (isK(st) ? fest(st) : st.title || 'El objeto más extraño');
  const howto = (st) => window.readAloud(howtoTitle(st), howtoLines(st));
  window.voteHowto = (st) => ({ title: howtoTitle(st), lines: howtoLines(st) }); // para los celulares (app.js)
  const icon = (st) => (isK(st) ? '🎤' : '🗳️');
  // 5 notas al azar del público tras cada canción (concurso de karaoke)
  const notesHTML = (st, cls) => (st.sample && st.sample.length ? `<div class="${cls}">${st.sample.map((x) => `<span><i>${x.note}</i><small>${esc(x.name || '')}</small></span>`).join('')}</div>` : '');

  // ---------- Panel del animador ----------
  views.votoctl = async (which) => {
    if (!(await isAdmin())) return viewLogin();
    // El Festival y El objeto más extraño son juegos separados (pedido de Cote): #/votoctl/festival o #/votoctl/objeto
    const want = which === 'festival' || which === 'despecho' ? 'karaoke' : which === 'objeto' ? 'objeto' : ''; // #/votoctl/despecho: el Festival del Despecho (sala mexicana)
    app.innerHTML = `<div id="vc-howto"></div><div class="panel" id="vc-panel"><h1 style="margin:0" id="vc-h1">${want === 'karaoke' ? (which === 'despecho' || window.SALA_MX ? '🎤 Festival del Despecho' : '🎤 El Festival') : '🗳️ El objeto más extraño'}</h1>
        <label class="f" id="vc-title-wrap" style="margin-top:12px" hidden>Nombre del concurso<input type="text" id="vc-title" maxlength="50" placeholder="Ej.: El objeto más extraño"></label>
        <div id="vc-body" style="margin-top:14px"></div>
      </div>
      <div id="vc-win" hidden></div>
      ${activitiesNav(which === 'despecho' ? 'despecho' : want === 'karaoke' ? 'festival' : 'objeto')}
      <details class="vc-more" id="vc-more"><summary>Más opciones</summary><button class="big" id="vc-reset">🗑 Nuevo concurso (borra este)</button></details>`;
    await api('POST', '/api/stage', { show: 'voto', abrir: true }).catch(fail); // abrir el panel no cierra un bingo a medias (26 dic)
    let st = null;
    let last = '';
    const act = async (action, extra = {}) => { try { st = await api('POST', '/api/vote/host', { action, ...extra }); last = ''; paint(); return true; } catch (err) { fail(err); return false; } };
    const paint = () => {
      const box = $('#vc-body');
      if (!box || !st) return;
      setClock(st);
      const sig = JSON.stringify([st.mode, st.title, st.max, st.phase, st.signup, st.players, st.open, st.onstage, st.counts, st.places, st.next, st.final, st.tally, st.winner, st.tie, st.sample, st.overflow, st.trago, st.tragoPuede]);
      if (sig === last) return;
      last = sig;
      if (document.activeElement !== $('#vc-title')) $('#vc-title').value = st.title;
      // El objeto más extraño y El Festival (pedido de Cote, 20 nov: «los dos igual de limpios»): el título ya está
      // definido y la gente se inscribe sola desde su celular: sin campo para el nombre del concurso, sin explicación de
      // las inscripciones y sin anotar a mano
      const obj = true;
      $('#vc-title-wrap').hidden = obj;
      const keep = $('#vc-name') ? $('#vc-name').value : '';
      const keepThing = $('#vc-thing') ? $('#vc-thing').value : '';
      const focus = document.activeElement === $('#vc-name') ? '#vc-name' : document.activeElement === $('#vc-thing') ? '#vc-thing' : '';
      let html = '';
      if (st.phase === 'voting') {
        // Pedido de Cote (20 nov): un solo botón que va avanzando: Abrir inscripciones → Iniciar participante →
        // Iniciar votación → Iniciar participante (el siguiente)… → Pasar a los resultados. La información del principio
        // (instrucciones y cupos) se ve solo antes de abrir las inscripciones.
        const next = st.players.find((p) => !p.done);
        const voted = st.players.some((p) => p.done) || st.onstage || st.open;
        // Mientras gira la tómbola del sorteo en pantalla, el panel no adelanta a los sorteados (Cote, 24 nov)
        const dr = st.drawRoll;
        if (dr && window.__vrKey !== dr.at) { window.__vrKey = dr.at; window.__vrEnd = Date.now() + dr.ms - (st.now - dr.at); } // fin, en la hora de este equipo
        const rollLeft = dr ? window.__vrEnd - Date.now() : 0;
        const rolling = rollLeft > 300;
        if (rolling) { clearTimeout(window.__vrT); window.__vrT = setTimeout(() => { last = ''; paint(); }, rollLeft + 200); }
        const who = (p, label) => `<div class="vc-now"><small>${label}</small><b>${nm(p)}</b>${p.thing ? `<span>${esc(p.thing)}</span>` : ''}${p.place ? `<span>📍 ${esc(p.place)}</span>` : ''}</div>`;
        // Pedido de Cote (24 nov): el animador ve lo mismo que está en pantalla; el siguiente participante aparece en el
        // panel recién cuando sube (así no lee el nombre del que viene en lugar del que está en el escenario)
        const soon = (label) => `<div class="vc-now"><small>${label}</small><span>Su nombre sale en pantalla y aquí al tocar «Iniciar participante»</span></div>`;
        let step;
        if (rolling) step = '<button class="primary big paso" disabled>🎲 Sorteando en pantalla…</button>'; // la tómbola sigue girando: no se sube a nadie todavía
        else if (st.open && isK(st)) step = `${who(st.open, `🎤 Cantando · 🗳️ votación abierta · ${st.counts[st.open.id] || 0} votos`)}<button class="primary big paso" data-act="close">🏁 Terminó la canción · Terminar votación</button>`; // El Festival (Cote, 23 nov): se vota durante la canción, sin tiempo
        else if (st.open) step = `${who(st.open, `🗳️ Votación abierta · <span class="v-clock">${clockText()}</span> · ${st.counts[st.open.id] || 0} votos`)}<button class="primary big paso" data-act="close">Cerrar votación</button>`;
        else if (st.signup) step = `<div class="vc-signup on barra-abajo"><p><b>📲 Inscripciones abiertas · <span class="v-clock">${clockText()}</span> · ${st.players.length} ${st.players.length === 1 ? 'inscrito' : 'inscritos'}</b></p><button data-act="signup">Cerrar</button></div>`; // cuántos van, como en La Hora de la Verdad y El Rosko (revisión de la noche)
        else if (!st.players.length) step = '<button class="primary big paso" data-act="signup" data-on="1">📲 Abrir inscripciones</button>';
        else if (st.overflow) step = `<button class="primary big paso" data-act="draw">🎲 Sortear los ${st.max} que ${isK(st) ? 'cantan' : 'participan'} (se inscribieron ${st.players.length})</button>`;
        // Mínimo 2 participantes (Cote, 2 ene: «no tiene sentido hacer una competencia con una sola persona cuando es una
        // competencia de varias personas»; «No es que no se pueda jugar, sino que no se puede avanzar nomás»): con 1 no se
        // sube a nadie ni se pasa a los resultados; el botón verde reabre las inscripciones (o entra alguien con la llave del
        // QR de abajo, en El Festival y El objeto) y, apenas hay 2, se sigue. Vale también si durante el juego queda 1.
        else if (st.players.length < 2) { // (con la inscripción ya hecha y antes del primero, los tres botones de abajo)
          const fam1 = which === 'despecho' || st.variante === 'despecho' ? 'despecho' : isK(st) ? 'festival' : 'objeto';
          const falta = `Falta al menos 1 persona más para ${voted ? 'seguir' : 'empezar'} (hay 1)`;
          step = `<button class="primary big paso" data-act="signup" data-on="1">📲 Reabrir inscripciones</button>${window.tresBotones ? window.tresBotones.barra({ fam: fam1, hay: 1, total: st.max, sinSorteo: true, titulo: falta, nota: 'Se necesitan al menos 2 participantes: reabre las inscripciones con el botón verde o que alguien entre con el QR; apenas haya 2, se sigue' })
            : `<div class="vc-now vc-falta"><small>Se necesitan al menos 2 participantes</small><b>${falta}</b></div>`}`;
          if (window.tresBotones) setTimeout(() => window.tresBotones.sync(true), 0);
        }
        else if (next && isK(st)) step = `${st.onstage && st.onstage.id === next.id ? who(next, '🎤 En el escenario') : soon(voted ? 'Ya viene el siguiente participante' : 'Primer participante')}<button class="primary big paso" data-act="open" data-id="${next.id}">🎤 Iniciar participante</button>`; // un solo botón: parte la canción y la votación
        else if (next && st.onstage && st.onstage.id === next.id) step = `${who(next, isK(st) ? '🎤 En el escenario' : '🗳️ Presentando su objeto')}<button class="primary big paso" data-act="open" data-id="${next.id}">🗳️ Iniciar votación</button>`;
        else if (next) step = `${soon(voted ? 'Ya viene el siguiente participante' : 'Primer participante')}<button class="primary big paso" data-act="present" data-id="${next.id}">🎤 Iniciar participante</button>`;
        else step = '<button class="primary big paso" data-act="results">🏁 Pasar a los resultados</button>'; // (con 1 solo ya no gana solo: mínimo 2, Cote, 2 ene)
        // Si faltan participantes (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar
        // el juego así nomás»; «Para todos»): con la inscripción ya cerrada, antes del primer participante y con menos inscritos que
        // los cupos. Aquí no quedan inscritos por sortear (el sorteo deja solo a los que participan): «🎲 Nuevo sorteo» reabre la
        // inscripción y, si se inscriben más que los cupos, se sortea entre ellos. El verde sube al primero; los resultados
        // necesitan al menos 2 participantes, así que con menos no se puede comenzar.
        const tbOn = !!window.tresBotones && !rolling && !st.signup && !!st.insc && !voted && !st.overflow && st.players.length < st.max;
        if (tbOn) {
          const fam = which === 'despecho' || st.variante === 'despecho' ? 'despecho' : isK(st) ? 'festival' : 'objeto';
          const o = { fam, hay: st.players.length, total: st.max, quedan: 0, attrSorteo: 'data-act="signup" data-on="1"',
            attrComenzar: next ? `data-act="${isK(st) ? 'open' : 'present'}" data-id="${next.id}"` : '', comenzarNo: st.players.length < 2 ? 'Comenzar el juego con los que hay: se necesitan al menos 2 participantes.' : '',
            ...(st.players.length === 1 ? { titulo: 'Falta al menos 1 persona más para empezar (hay 1)' } : {}) }; // mínimo 2 (Cote, 2 ene)
          step = window.tresBotones.verde(o) + window.tresBotones.barra(o);
          setTimeout(() => window.tresBotones.sync(true), 0);
        }
        html = `${want && st.mode !== want ? `<div class="vc-read"><small>Hay un concurso de «${esc(st.title)}» en curso</small><button class="primary big paso" data-paso="1" data-act="reset">Empezar ${want === 'karaoke' ? esc(fest(st)) : 'El objeto más extraño'} (borra el anterior)</button></div>` : ''}
          ${!st.signup && !st.players.length ? `<label class="f vc-max ${isK(st) ? 'ask' : ''}">${isK(st) ? '¿Cuántos participantes van a cantar?' : 'Cupos (máximo de participantes)'}<input type="number" id="vc-max" min="2" max="30" value="${st.max}"></label>` : ''}
          ${st.sample ? `<div class="vc-read"><small>Notas al azar en pantalla (sin el promedio)</small>${notesHTML(st, 'vc-notes')}</div>` : ''}
          <div class="vc-step">${step}</div>
          ${st.players.length >= 2 && !voted && !st.signup && !tbOn ? '<button class="vc-again" data-act="signup" data-on="1">Abrir inscripciones otra vez</button>' : ''}
          ${rolling ? '<div class="vc-read"><small>🎲 Sorteando en pantalla…</small><span>Los sorteados aparecen aquí cuando termina la tómbola</span></div>' : ''}
          ${st.players.length && !rolling ? `<div class="vc-list vc-mini">${st.players.map((p) => {
    const on = st.open && st.open.id === p.id;
    const up = st.onstage && st.onstage.id === p.id;
    return `<div class="vc-row ${on || up ? 'on' : ''}"><p><b>${nm(p)}</b>${thing(p)}</p><em>${on ? '🗳️' : up ? '🎤' : p.done ? `✔ ${st.counts[p.id]} votos` : ''}</em>${!p.done && !on && !up ? `<button class="vc-x" data-act="remove" data-id="${p.id}" aria-label="Quitar a ${esc(p.name)}">✕</button>` : ''}</div>`;
  }).join('')}</div>` : ''}`;
      } else if (st.phase === 'results') {
        html = `<h2>Resultados</h2>
          ${st.next ? `<div class="vc-read"><small>Lo que viene (el nombre sale en pantalla y aquí al revelarlo)</small><em>${ord(st.next.place)}</em></div>
            <button class="primary big paso" data-act="reveal">Revelar ${ord(st.next.place)}</button>`
    : `<div class="vc-read"><small>Quedan los dos finalistas</small><span>Sus nombres salen en pantalla y aquí al tocar el botón</span></div>
            <button class="primary big paso" data-act="final">${isK(st) ? '🥁 Redoble de tambores: los dos finalistas' : '⚔️ Gran final: abrir votación'}</button>`}
          <div class="vc-list">${[...st.places].reverse().map((p) => `<div class="vc-row"><p><b>${ord(p.place)} · ${esc(p.name)}</b>${thing(p)}<small>Nota ${note(p.score, p.dec)}</small></p></div>`).join('')}</div>`;
      } else if (st.phase === 'final' && isK(st)) {
        html = `<h2>🥁 Redoble de tambores</h2>
          <div class="vc-read"><small>Los dos finalistas están en pantalla</small>${st.final.players.map((p) => `<b>${esc(p.name)}</b>${p.thing ? `<span>${esc(p.thing)}</span>` : ''}`).join('<em class="vs">y</em>')}</div>
          <button class="primary big paso" data-act="winner" style="margin-top:12px">🏆 Revelar al gran ganador</button>`;
      } else if (st.phase === 'final') {
        const total = Object.values(st.tally).reduce((a, b) => a + b, 0);
        html = `<h2>Gran final</h2>
          <div class="vc-list">${st.final.players.map((p) => `<div class="vc-row"><p><b>${esc(p.name)}</b>${thing(p)}<small>${st.final.open ? `Recibiendo votos · <span class="v-clock">${clockText()}</span>` : `${st.tally[p.id]} votos (solo lo ves tú)`}</small></p></div>`).join('')}</div>
          <p class="muted small" style="margin-top:6px">${total} votos en la gran final</p>
          ${st.final.open ? '<button class="primary big paso" data-act="closefinal" style="margin-top:12px">Cerrar votación</button>'
    : '<button class="primary big paso" data-act="winner" style="margin-top:12px">🏆 Revelar quién ganó</button><button class="big" data-act="final" style="margin-top:10px">Reabrir votación</button>'}`;
      } else if (isK(st)) {
        html = `<h2>🏆 Ganó ${esc(st.winner.name)} · ${note(st.winner.score, st.winner.dec)}</h2>
          <div class="vc-list">${st.second ? `<div class="vc-row"><p><b>2.º lugar · ${esc(st.second.name)}</b>${thing(st.second)}<small>Nota ${note(st.second.score, st.second.dec)}</small></p></div>` : ''}
          ${[...st.places].reverse().map((p) => `<div class="vc-row"><p><b>${ord(p.place)} · ${esc(p.name)}</b>${thing(p)}<small>Nota ${note(p.score, p.dec)}</small></p></div>`).join('')}</div>`;
      } else {
        html = `<h2>🏆 Ganó ${esc(st.winner.name)}</h2>${st.tie ? `<p class="vc-tie"><b>${esc(st.tie.title)}.</b> ${esc(st.tie.why)}.</p>` : ''}
          <div class="vc-list">${st.final.players.map((p) => `<div class="vc-row"><p><b>${esc(p.name)}</b><small>${st.tally[p.id]} votos en la gran final</small></p></div>`).join('')}
          ${[...st.places].reverse().map((p) => `<div class="vc-row"><p><b>${ord(p.place)} · ${esc(p.name)}</b><small>Nota ${note(p.score, p.dec)}</small></p></div>`).join('')}</div>`;
      }
      window.morph(box, html); // sin rehacer los botones con cada voto (11 dic)
      const ht = $('#vc-howto');
      const htKey = `${st.mode}|${st.max}|${st.venue}`;
      if (ht && ht.dataset.k !== htKey) { const wasOpen = !ht.firstElementChild || ht.firstElementChild.open; ht.dataset.k = htKey; ht.innerHTML = howto(st); ht.firstElementChild.open = wasOpen; }
      if (ht) ht.hidden = st.phase !== 'voting' || (!st.signup && st.players.length > 0); // las instrucciones al cargar el juego y durante la inscripción; desaparecen al cerrarla con participantes (Cote, 27 dic: «Esto para todos los juegos»)
      // Pedido de Cote (20 nov): con el ganador anunciado desaparece el juego y queda solo lo que viene (el menú)
      $('#vc-panel').hidden = st.phase === 'winner';
      // Pedido de Cote (21 nov): con el ganador anunciado, su nombre y su nota grandes para anunciarlo
      const vw = $('#vc-win');
      const tg = st.trago; // el fin de la tómbola, en la hora de este equipo
      const tgEnd = !tg ? 0 : window.__tgEnd && window.__tgEnd.at === tg.at ? window.__tgEnd.end : (window.__tgEnd = { at: tg.at, end: Date.now() + tg.ms - (st.now - tg.at) }).end;
      const tgOut = !!tg && Date.now() >= tgEnd; // ya salió el nombre en pantalla
      if (tg && !tgOut) { clearTimeout(window.__tgT); window.__tgT = setTimeout(() => { last = ''; paint(); }, tgEnd - Date.now() + 250); }
      const vwKey = st.phase === 'winner' && st.winner ? JSON.stringify([st.winner, st.second, st.tie, st.tragoPuede, tg ? tg.at : 0, tgOut]) : '';
      if (vw && vw.dataset.k !== vwKey) {
        vw.dataset.k = vwKey;
        vw.hidden = !vwKey;
        // Un tequilazo para el público (sala mexicana; Cote, 1 ene: «al final hacemos un sorteo entre todo el público y le
        // regalamos un trago. un tequilazo»): el botón verde y, ya sorteado, «📣 Para anunciar» con el nombre
        const tp = st.tragoPuede;
        const tragoHtml = tg ? (tgOut ? window.annHtml('🍹 Un tequilazo para el público', [tg.winner], [tg.place ? `📍 ${tg.place}` : '', tg.todas ? `Votó en las ${tg.of} votaciones` : `Votó en ${tg.n} de ${tg.of} votaciones (nadie votó en todas)`, 'Que se acerque a nuestro escenario'])
          : window.annHtml('🍹 Un tequilazo para el público', [], ['🎲 Sorteando en pantalla…']))
          : tp ? `<button class="primary big paso" data-act="trago">🍹 Sortear un tequilazo entre los que votaron en todas</button><p class="muted small vc-trago">${tp.todas ? `${tp.entre === 1 ? '1 persona votó' : `${tp.entre} personas votaron`} en las ${tp.of} votaciones.` : `Nadie votó en las ${tp.of} votaciones: se sortea entre ${tp.entre === 1 ? 'la persona que votó' : `las ${tp.entre} que votaron`} en más (${tp.n} de ${tp.of}).`} Los participantes no entran.</p>` : '';
        vw.innerHTML = vwKey ? tragoHtml + window.annHtml(`🏆 Ganó ${title(st)}`, [st.winner.name], [st.winner.thing || '', isK(st) && st.winner.score != null ? `Nota ${note(st.winner.score, st.winner.dec)}` : '',
          st.second ? `2.º lugar: ${st.second.name} · nota ${note(st.second.score, st.second.dec)}` : '', st.tie ? `${st.tie.title}. ${st.tie.why}` : '']) : '';
      }
      window.setNavFold((st.signup || st.players.length > 0) && st.phase !== 'winner');
      if ($('#vc-name')) { $('#vc-name').value = keep; $('#vc-thing').value = keepThing; if (focus) $(focus).focus(); }
      if ($('#vc-add')) $('#vc-add').onsubmit = async (e) => { e.preventDefault(); const name = $('#vc-name').value; const what = $('#vc-thing').value; if (await act('add', { name, thing: what })) { $('#vc-name').value = ''; $('#vc-thing').value = ''; $('#vc-name').focus(); } };
    };
    $('#vc-body').onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      if (b.dataset.act === 'reset') { if (await act('reset')) await ensureMode(); return; }
      act(b.dataset.act, { id: b.dataset.id, on: !!b.dataset.on, mode: b.dataset.mode });
    };
    $('#vc-win').onclick = (e) => { const b = e.target.closest('[data-act="trago"]'); if (b && !b.disabled) { b.disabled = true; act('trago'); } }; // 🍹 el tequilazo (sala mexicana)
    $('#vc-body').onchange = (e) => { if (e.target.id === 'vc-max') act('max', { max: e.target.value }); };
    $('#vc-title').onchange = (e) => act('title', { title: e.target.value });
    $('#vc-reset').onclick = () => { if (window.confirm('¿Borrar este concurso y empezar uno nuevo?')) act('reset'); };
    // Al entrar por el menú, el concurso queda del tipo elegido (si no tiene participantes; si tiene, se ofrece empezar uno nuevo)
    const ensureMode = async () => { if (want && st && st.mode !== want && !st.players.length) { await act('mode', { mode: want }); } };
    const tick = async () => { const r = await api('GET', '/api/vote/host').catch(() => null); if (r) { st = r; paint(); } };
    await tick();
    await ensureMode();
    $('#vc-h1').textContent = (want || st.mode) === 'karaoke' ? `🎤 ${fest(st)}` : '🗳️ El objeto más extraño';
    const timer = setInterval(tick, 1500);
    return () => clearInterval(timer);
  };

  // ---------- Celular: teclera del 1 al 10 y, en la gran final, elegir entre dos ----------
  // app.js llama a draw() cuando cambia algo; aquí se dibuja dentro de #pvote.
  let shown = '';
  window.phoneVote = {
    reset() { shown = ''; },
    async draw(sid, token) {
      const box = $('#pvote');
      const st = await api('GET', `/api/vote?sid=${encodeURIComponent(sid)}&token=${encodeURIComponent(token)}`).catch(() => null);
      if (!st || !box || box.hidden) return;
      setClock(st);
      const sig = JSON.stringify([st.rev, st.mine, st.me, st.tragoMe, st.trago ? st.now - st.trago.at >= st.trago.ms : 0]);
      if (sig === shown) return;
      shown = sig;
      const head = `<div class="pvote-head"><b>${icon(st)} ${esc(title(st))}</b></div>`;
      let body;
      // el tequilazo para el público (sala mexicana; Cote, 1 ene): mientras gira, «mira la pantalla»; después, a quien ganó se le avisa
      const tg = st.phase === 'winner' && st.trago; const tgOut = tg && st.now - tg.at >= tg.ms;
      const tragoP = !tg ? '' : !tgOut ? '<p class="pvote-wait vtg-wait">🍹 Sorteamos un tequilazo entre los que votaron en todas.<br>¡Mira la pantalla!</p>'
        : st.tragoMe ? `<div class="pvote-in vtg-me">🍹 ¡Ganaste un tequilazo!<small>Votaste en ${tg.todas ? 'todas las votaciones' : `${tg.n} de ${tg.of} votaciones`}. Acércate a nuestro escenario</small></div>`
          : `<p class="pvote-ask vtg-otro">🍹 Un tequilazo para<b>${esc(tg.winner)}</b></p>`;
      if (tg && !tgOut) setTimeout(() => { shown = ''; }, Math.max(0, tg.ms - (st.now - tg.at)) + 100); // al salir el nombre, se vuelve a dibujar
      if (st.phase === 'winner') body = tragoP + `<div class="pvote-win">🏆 ${badge('1.º')}${esc(st.winner.name)}${thing(st.winner)}<small>¡Ganó ${esc(title(st))}!</small>${st.tie ? `<small class="pvote-tie">${esc(st.tie.title)}. ${esc(st.tie.why)}.</small>` : ''}</div>`;
      else if (st.phase === 'final' && st.final.drum) body = '<p class="pvote-wait">🥁 ¡Redoble de tambores!<br>Mira la pantalla para conocer al ganador.</p>';
      else if (st.phase === 'final' && st.final.open) {
        body = `<p class="pvote-ask">Gran final<b>¿Quién quieres que gane?</b></p>
          <div class="pvote-duel">${st.final.players.map((p) => `<button type="button" data-v="${p.id}" class="${st.mine === p.id ? 'on' : ''}">${esc(p.name)}${thing(p)}</button>`).join('')}</div>
          <p class="pvote-clock">Quedan <b class="v-clock">${clockText()}</b></p>
          ${st.mine ? '<p class="pvote-ok">✔ Voto recibido. Puedes cambiarlo mientras la votación esté abierta.</p>' : ''}`;
      } else if (st.phase === 'final') body = '<p class="pvote-wait">Votación cerrada.<br>¡Mira la pantalla para conocer el resultado!</p>';
      else if (st.phase === 'results') body = `<p class="pvote-wait">Resultados: ¡mira la pantalla!</p>${[...st.places].reverse().map((p) => `<div class="pvote-place"><b>${ord(p.place)}</b><span>${esc(p.name)}${thing(p)}</span><i>${note(p.score, p.dec)}</i></div>`).join('')}`;
      else if (st.open) {
        body = `<p class="pvote-ask">Pon tu nota a<b>${nm(st.open)}</b>${thing(st.open)}</p>
          <div class="pvote-keys">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-v="${i + 1}" data-id="${st.open.id}" class="${st.mine === i + 1 ? 'on' : ''}">${i + 1}</button>`).join('')}</div>
          ${st.clockUntil ? `<p class="pvote-clock">Quedan <b class="v-clock">${clockText()}</b></p>` : '<p class="pvote-clock">Vota mientras canta: la votación se cierra al terminar la canción.</p>'}
          ${st.mine ? `<p class="pvote-ok">✔ Tu nota: ${st.mine}. Puedes cambiarla mientras la votación esté abierta.</p>` : '<p class="muted small" style="text-align:center">1 es la nota más baja y 10 la más alta.</p>'}`;
      } else if (st.me && st.overflow) body = `<div class="pvote-in">✔ Estás inscrito<b>${esc(st.me.thing)}</b><small>Se inscribieron más personas que los cupos: haremos un sorteo. ¡Mira la pantalla!</small></div>`;
      else if (st.me) body = `<div class="pvote-in">✔ Estás en la lista<b>${badge(st.me.no)}${esc(st.me.thing)}</b><small>Atento al llamado del animador para subir al escenario.</small></div>`;
      else if (st.signup && st.room) {
        body = `<form id="pv-join"><p class="pvote-ask">${isK(st) ? '¿Quieres cantar?<b>¡Inscríbete con tu canción!</b>' : '¿Quieres participar?<b>¡Sube a nuestro escenario!</b>'}</p>
          ${isK(st) && st.lista ? `<label class="f">Sugerencias de despecho<select id="pv-pick"><option value="">Elige una o escribe la tuya abajo…</option>${st.lista.map((c, i) => `<option value="${i}">${esc(c.cancion)} · ${esc(c.artista)}</option>`).join('')}</select></label>` : ''}${'' /* Festival del Despecho: la lista de 30 queda como sugerencias y cada uno puede escribir su canción (Cote, 31 dic) */}
          ${isK(st) ? `<label class="f">Canción<input type="text" id="pv-song" name="song" maxlength="50" required minlength="2" autocomplete="off" placeholder="Nombre de la canción"></label>
          <div class="sug" data-sug="song"></div>
          <label class="f">Artista<input type="text" id="pv-artist" name="artist" maxlength="40" required minlength="2" autocomplete="off" placeholder="Quién la canta"></label>`
    : '<label class="f">¿Con qué participas?<input type="text" id="pv-thing" maxlength="40" required minlength="2" autocomplete="off" placeholder="Descripción de tu objeto"></label>'}
          <button class="primary big" style="margin-top:10px">Inscribirme</button>
          <p class="pvote-clock">Quedan <b class="v-clock">${clockText()}</b></p>
          <p class="muted small" style="text-align:center;margin-top:8px">Te inscribes con el nombre con que entraste a la sala.</p></form>`;
      } else if (st.signup) body = '<p class="pvote-wait">Ya se completaron los cupos para participar.<br>¡Prepárate para votar!</p>';
      else body = `<p class="pvote-wait">${st.last ? 'Votación recibida. ¡Gracias!<br>' : ''}Cuando se abra la votación, aquí aparecerá la teclera.</p>`;
      // Si la pantalla se vuelve a dibujar mientras la persona escribe (llegó otra inscripción), no pierde lo escrito
      const keepIds = ['pv-thing', 'pv-song', 'pv-artist', 'pv-pick'];
      const drafts = Object.fromEntries(keepIds.map((id) => [id, $(`#${id}`) ? $(`#${id}`).value : '']));
      const typing = keepIds.find((id) => document.activeElement === $(`#${id}`));
      box.innerHTML = head + body;
      keepIds.forEach((id) => { if ($(`#${id}`)) $(`#${id}`).value = drafts[id]; });
      if (typing && $(`#${typing}`)) $(`#${typing}`).focus();
      if ($('#pv-join')) {
        if (isK(st) && typeof wireSongSearch === 'function') wireSongSearch($('#pv-join')); // ayuda de iTunes (pedido de Cote)
        if ($('#pv-pick') && st.lista) $('#pv-pick').onchange = () => { const c = st.lista[Number($('#pv-pick').value)]; if (c && $('#pv-pick').value !== '') { $('#pv-song').value = c.cancion; $('#pv-artist').value = c.artista; } }; // la sugerencia llena canción y artista
        $('#pv-join').onsubmit = async (e) => {
          e.preventDefault();
          const val = (id) => ($(`#${id}`) ? $(`#${id}`).value : '');
          try { await api('POST', '/api/vote/join', { sid, token, thing: val('pv-thing'), song: val('pv-song'), artist: val('pv-artist') }); } catch (err) { fail(err); }
          shown = '';
          window.phoneVote.draw(sid, token);
        };
      }
      box.onclick = async (e) => {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        const value = b.dataset.id ? Number(b.dataset.v) : b.dataset.v;
        box.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); // respuesta inmediata al tocar
        try { await api('POST', '/api/vote/cast', { sid, token, value, id: b.dataset.id }); } catch (err) { fail(err); }
        shown = '';
        window.phoneVote.draw(sid, token);
      };
    },
  };

  // ---------- Pantallas ----------
  // Tómbola del sorteo de participantes (pedido de Cote, 24 nov: «al momento de sortear los participantes tiene que haber
  // un sorteo en pantalla, con el redoble de tambores»; en El Festival «que vaya sacando a los sorteados de a uno, pero
  // rápido»): una capa encima de la pantalla que saca un nombre cada 1,3 s; mientras gira, la lista final queda oculta
  // La misma tómbola sirve para el sorteo de los inscritos de El Rosko y de ¿Quién quiere ser ganador? (Cote, 26 dic:
  // «con la misma animación»): window.drawRollShow(drawRoll, { now, venue, head, ask }) desde raffle-ui.js
  let rollAt = 0;
  const voteRoll = (st) => window.drawRollShow(st.drawRoll, { now: st.now, venue: st.venue, head: `${title(st)} · Sorteo de participantes`, ask: isK(st) ? '🎲 ¿Quiénes cantan?' : '🎲 ¿Quiénes participan?' });
  window.drawRollShow = (r, o) => {
    if (!r || rollAt === r.at) return;
    const st = { now: o.now, venue: o.venue };
    const left = r.ms - (st.now - r.at);
    if (left < 400) return;
    rollAt = r.at;
    const step = (r.ms - 900) / r.picks.length;
    const t0 = Date.now() - (r.ms - left); // el comienzo de la tómbola en la hora de este equipo
    const full = document.body.classList.contains('full');
    const el = document.createElement('div');
    el.id = 'vroll'; el.className = `th-${st.venue} ${full ? 'vr-full' : 'vr-gc'}`;
    el.innerHTML = `<div class="vr-card"><small>${esc(o.head)}</small><b>${window.sinEmoji(o.ask)}</b><ol>${r.picks.map(() => '<li>·</li>').join('')}</ol></div>`;
    document.body.appendChild(el); document.body.classList.add('vroll-on');
    if (!full && o.abajo !== false) window.vrAbajo(el); // en el GC, abajo, nunca sobre las cabezas (Cote, 2 ene; revisión de la noche)
    const snd = sfx.aqui(full) && !/[?&]mudo=1/.test(location.search); // el tablero y también el GC (Cote, 1 ene)
    if (snd) { sfx.unlock(); sfx.tombola(true); } // sonido de tómbola (Cote, 27 dic: «Taca, taca, taca, taca»; antes el redoble)
    const lis = el.querySelectorAll('li');
    const spin = setInterval(() => {
      const t = Date.now() - t0; const k = Math.min(r.picks.length, Math.floor(t / step));
      // mientras gira, un nombre que ya salió no se repite en la fila que gira (consejo KRB, 26 dic)
      const out = r.picks.slice(0, k); const free = r.pool.filter((x) => !out.includes(x));
      lis.forEach((li, i) => {
        if (i < k) { if (!li.classList.contains('ok')) { li.classList.add('ok'); li.textContent = r.picks[i]; if (el.classList.contains('vr-abajo') || el.classList.contains('vr-trago')) window.fitOneLine(li, 10); } } else if (i === k) { li.className = 'spin'; li.textContent = free[Math.floor(Math.random() * free.length)] || '·'; if (el.classList.contains('vr-abajo') || el.classList.contains('vr-trago')) window.fitOneLine(li, 10); }
      });
      if (t >= r.ms) {
        clearInterval(spin); if (snd) { sfx.tombola(false); sfx.play('win'); }
        el.classList.add('vr-out'); document.body.classList.remove('vroll-on'); setTimeout(() => el.remove(), 450);
      }
    }, 70);
  };
  // La tómbola de los inscritos en el GC de OBS (revisión de la noche, 2 ene; Cote, 1 y 2 ene: «ya no más sobre las cabezas… si
  // tengo una cámara mostrando personas, no le podéis poner un nombre encima»; «Ordenado, siempre ordenado»): en vez de la tarjeta
  // al centro de la pantalla, va abajo, en el lugar de la franja del GC (la tarjeta de abajo del sorteo de concursantes o la
  // franja del concurso), con los nombres en una fila; cada nombre entero, achicado si es largo. El tablero no cambia.
  window.vrAbajo = (el) => {
    if (!el || !document.body.classList.contains('obs')) return;
    const bar = [...document.querySelectorAll('#rf-stage .rf-card, #vg .vg-bar')].find((x) => x.getBoundingClientRect().height > 0);
    el.classList.add('vr-abajo');
    const card = el.querySelector('.vr-card'); if (!card) return;
    if (!bar) return; // sin franja a la vista: la medida fija de abajo (styles.css)
    const r = bar.getBoundingClientRect();
    Object.assign(card.style, { position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${Math.max(r.height, innerHeight * 0.16)}px`, bottom: 'auto', right: 'auto' });
    if (r.height < innerHeight * 0.16) card.style.top = `${r.bottom - innerHeight * 0.16}px`;
  };
  const follow = (paint) => {
    let last = '';
    let alive = true;
    const tick = async () => {
      const st = await api('GET', '/api/vote').catch(() => null);
      if (!alive || !st) return;
      setClock(st);
      voteRoll(st);
      tragoShow(st);
      const celebrating = st.winner && st.now - st.winAt < CELEBRATE_MS;
      const s = JSON.stringify([st.rev, celebrating]);
      if (s === last) return;
      const first = !last;
      last = s;
      paint(st, celebrating, first);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => { alive = false; clearInterval(timer); const tgEl = document.getElementById('vtrago'); if (tgEl) tgEl.remove(); tgKey = ''; document.body.classList.remove('vtg-on'); };
  };
  // Un tequilazo para el público (sala mexicana; Cote, 1 ene): la tómbola de siempre (con su sonido) y después, unos 20 s, el
  // nombre de quien se lo ganó, con su lugar, encima de la pantalla del ganador (tablero y GC)
  const TRAGO_VER_MS = 20000;
  let tgKey = '';
  const tragoShow = (st) => {
    const tg = st.phase === 'winner' && st.trago; const since = tg ? st.now - tg.at : 0;
    const gc = document.body.classList.contains('obs');
    if (tg && since < tg.ms) {
      const had = document.getElementById('vroll');
      window.drawRollShow({ at: tg.at, ms: tg.ms, pool: tg.pool, picks: [tg.winner] }, { now: st.now, venue: st.venue, head: `${title(st)} · Un tequilazo para el público`, ask: '🍹 ¿Quién se gana un tequilazo?', abajo: false });
      const vr = document.getElementById('vroll');
      if (gc && vr && vr !== had) { vr.classList.add('vr-trago'); franja(vr.querySelector('.vr-card')); } // en el GC, abajo (Cote, 1 ene: «ya no más sobre las cabezas»)
    }
    const on = tg && since >= tg.ms - 300 && since < tg.ms + TRAGO_VER_MS;
    const key = on ? `${tg.at}` : '';
    let el = document.getElementById('vtrago');
    // en el GC, mientras se ve la tómbola o el nombre, la franja de abajo se reemplaza (no se ven las dos)
    document.body.classList.toggle('vtg-on', !!(gc && tg && since < tg.ms + TRAGO_VER_MS));
    if (!key) { if (el) el.remove(); tgKey = ''; return; }
    if (el && key === tgKey) return;
    tgKey = key;
    if (!el) { el = document.createElement('div'); el.id = 'vtrago'; document.body.appendChild(el); }
    el.className = `th-${st.venue}${gc ? ' vtg-gc' : ''}`;
    el.innerHTML = `<div class="confetti">${confetti()}</div><div class="vtg-card"><small class="vtg-t">${esc(title(st))} · Un tequilazo para el público</small><span class="vtg-ico">🍹</span>
      <b class="vtg-name">${esc(tg.winner)}</b>${tg.place ? `<span class="vtg-place">${window.placeTag ? window.placeTag(tg.place) : esc(tg.place)}</span>` : ''}
      <span class="vtg-sub">${tg.todas ? `Votó en las ${tg.of} votaciones` : `Votó en ${tg.n} de ${tg.of} votaciones`}</span></div>`;
    if (gc) franja(el.querySelector('.vtg-card'));
    const nm = el.querySelector('.vtg-name'); if (nm && window.fitOneLine) window.fitOneLine(nm, 24);
  };
  // En el GC de OBS la tómbola y el nombre van abajo, justo donde está la franja del GC (sin tapar el QR ni los logos y con la
  // parte alta y media libre para la cámara; Cote, 1 ene: «si tengo una cámara mostrando personas, no le podéis poner un nombre
  // encima»). Se mide la franja; si no está, la hoja de estilos deja la tarjeta abajo con las mismas medidas.
  const franja = (card) => {
    const bar = document.querySelector('#vg .vg-bar'); const r = bar && bar.getBoundingClientRect();
    if (!card || !r || !r.height) return;
    Object.assign(card.style, { position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, bottom: 'auto', right: 'auto' });
  };
  const confetti = () => {
    const colors = ['#ffc400', '#0a9a94', '#ff7a1a', '#2338a8', '#56b04c', '#e8262e', '#ffffff'];
    return Array.from({ length: 70 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${colors[i % colors.length]};animation-delay:${(Math.random() * 3).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s"></i>`).join('');
  };
  const winHTML = (st) => `<div class="bwin th-${st.venue}"><div class="confetti">${confetti()}</div>
    <div class="bwin-card"><span class="bwin-sub">${esc(title(st))}</span><span class="vwin-cup">🏆</span>
      <div class="bwin-names"><span><b ${n(`${st.winner.name}...`)}>${badge('1.º')}${esc(st.winner.name)}</b>${st.winner.thing || st.winner.place ? `<small>${esc(withPlace(st.winner, st.winner.thing || ''))}</small>` : ''}</span></div>
      ${isK(st) && st.winner.score != null ? `<span class="vk-score">Puntaje <b>${note(st.winner.score, st.winner.dec)}</b></span>` : ''}
      ${st.tie ? `<span class="vwin-tie"><b>${esc(st.tie.title)}</b>${esc(st.tie.why)}</span>` : ''}
      <span class="bwin-sub">¡Felicitaciones!</span></div></div>`;

  // Qué decir en cada momento: etiqueta, línea principal, línea secundaria y bloque de la derecha
  // Pedido de Cote (20 nov): en la final, después del redoble, primero se revela solo al gran ganador; el 2.º lugar
  // aparece después, cuando termina la celebración
  const sceneRaw = (st, celebrating = false) => {
    const lastPlace = st.places[st.places.length - 1];
    if (st.phase === 'winner' && isK(st)) return { tag: 'Ganó', no: '1.º', main: st.winner.name, sub: st.second && !celebrating ? `2.º lugar: ${st.second.name} · ${note(st.second.score, st.second.dec)}` : (st.winner.thing || title(st)), score: st.winner.score, dec: st.winner.dec };
    if (st.phase === 'winner') return { tag: 'Ganó', no: '1.º', main: st.winner.name, sub: st.winner.thing || '', tie: st.tie || null, side: ['🏆', '¡Felicitaciones!'] };
    if (st.phase === 'final' && st.final.drum) return { tag: 'Los finalistas', duel: true, drum: true, sub: window.sinEmoji('🥁 ¡Redoble de tambores!'), side: ['🥁', '¿Quién ganará?'] };
    if (st.phase === 'final') {
      return st.final.open ? { tag: 'Gran final', duel: true, sub: 'Elige en tu celular a quién quieres que gane', clock: 'Vota ahora', qr: true }
        : { tag: 'Gran final', duel: true, sub: 'Votación cerrada', side: ['✔', 'Ya viene el resultado'] };
    }
    if (st.phase === 'results') {
      return lastPlace ? { tag: 'Resultados', no: `${lastPlace.place}.º`, main: lastPlace.name, sub: lastPlace.thing || '', score: lastPlace.score, dec: lastPlace.dec }
        : { tag: 'Resultados', main: 'Vamos desde el último lugar', sub: 'hasta la gran final', side: ['🏁', `${st.players.length} participantes`] };
    }
    if (st.onstage) return { tag: isK(st) ? 'En el escenario' : 'Presenta su objeto', no: st.onstage.no, main: st.onstage.name, featured: !!st.onstage.thing, sub: withPlace(st.onstage, st.onstage.thing || ''), side: isK(st) ? ['🎤', '¡Aplausos!'] : ['🗳️', 'Atentos'] };
    if (st.open && !st.clockUntil) return { tag: 'Votación abierta', no: st.open.no, main: st.open.name, featured: !!st.open.thing, sub: withPlace(st.open, st.open.thing || 'Pon tu nota del 1 al 10 desde tu celular'), side: ['🗳️', 'Vota del 1 al 10'], qr: true }; // El Festival: se vota durante la canción, sin reloj
    if (st.open) return { tag: 'Votación abierta', no: st.open.no, main: st.open.name, featured: !!st.open.thing, sub: withPlace(st.open, st.open.thing || 'Pon tu nota del 1 al 10 desde tu celular'), clock: 'Vota del 1 al 10', qr: true };
    if (st.drawn) return { tag: 'Sorteo de participantes', main: window.sinEmoji(isK(st) ? '🎲 ¡Ellos cantan!' : '🎲 ¡Ellos participan!'), sub: isK(st) ? 'Prepárense para subir al escenario' : 'Prepárense para mostrar su objeto', list: st.drawn, side: [isK(st) ? '🎤' : '🎁', `${st.drawn.length} ${isK(st) ? 'cantan' : 'participan'}`] };
    if (st.last && st.sample && st.sample.length) return { tag: 'Notas del público', no: st.last.no, main: st.last.name, sub: st.last.thing || '', notes: true };
    if (st.last) {
      const next = st.players.find((p) => !p.done);
      return next ? { tag: 'Votación cerrada', main: 'Ya viene el siguiente participante', sub: '¡Gracias por votar!', side: ['🎤', 'Atentos'] }
        : { tag: 'Votación cerrada', no: st.last.no, main: st.last.name, sub: st.last.thing || '¡Gracias por votar!', side: ['🏁', 'Ya vienen los resultados'] };
    }
    if (st.signup) return { tag: 'Inscripciones abiertas', main: isK(st) ? '¿Quieres cantar?' : '¿Quieres participar?', sub: isK(st) ? 'Inscríbete desde tu celular con tu canción y el artista' : 'Inscríbete desde tu celular', clock: 'Tiempo', qr: true };
    // Más inscritos que cupos, antes del sorteo (Cote, 26 nov, respuesta 35.1: «Inscripciones cerradas · sorteamos a los N que participan»)
    if (st.overflow && !st.drawn) return { tag: 'Inscripciones cerradas', main: `Sorteamos a los ${st.max} que participan`, sub: `Se inscribieron ${st.players.length} personas`, side: ['🎲', 'Sorteo'], qr: true };
    // Instrucciones del festival (pedido de Cote)
    if (isK(st)) return { tag: 'Cómo se juega', main: `Elegimos ${st.max} personas para cantar`, sub: 'Las canciones serán cortas en pro del tiempo', side: ['🎤', 'Nota del 1 al 10'], qr: true };
    return { tag: 'Votación del público', main: 'Prepárate para votar', sub: 'Pon tu nota del 1 al 10 desde tu celular', side: ['🗳️', '1 al 10'], qr: true };
  };
  // Diseño nuevo (22 nov): las etiquetas de pantalla van sin emojis (window.sinEmoji no cambia nada con el diseño anterior)
  const scene = (st, celebrating = false) => { const s = sceneRaw(st, celebrating); if (s.side) s.side = s.side.map((x) => window.sinEmoji(x)); return s; };
  const tagText = (st, s) => esc(window.sinEmoji(`${icon(st)} ${s.tag}`));
  // Las letras del diseño nuevo llegan un momento después que la página: al llegar, se ajustan de nuevo los tamaños
  const whenFonts = (fn) => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(fn); };

  // Sonidos de la votación y de El Festival: el reloj (tic-tac suave, cada vez más rápido, de 1 a 5 por segundo, y bocinas o
  // campanita al terminar), el golpe al revelar cada lugar, el redoble de los finalistas (hasta que se revela al ganador) y la
  // fanfarria del ganador. Los mismos en el tablero y en el GC (Cote, 1 ene: «Necesitamos que el GC también pueda tener el
  // sonido de los juegos que aparecen en el tablero»); en el GC suenan si su sonido está encendido (sfx, app.js).
  const votoSonidos = (sel) => {
    let heard = ''; let tickTimer = null; let flip = false; let ticking = 0; let total = 90000; let cantando = ''; // cantando: la votación sin reloj del Festival (dura la canción)
    let antes = null; // revisión 2 (2 ene): lo que ya sonó de abrir inscripciones, subir al escenario y «Ya vienen los resultados»
    const tickLoop = () => {
      clearTimeout(tickTimer);
      tickTimer = null;
      if (!ticking || !$(sel)) return;
      const left = clockLeft();
      if (left <= 0) { ticking = 0; const end = total > 30000 ? 'alarm' : 'chime'; sfx.played.push(end); sfx.play(end); return; } // bocinas solo al cerrar el llamado; campanita al terminar cada evaluación
      sfx.ticks++;
      sfx.play(flip ? 'softTock' : 'softTick');
      flip = !flip;
      const rate = left <= 5000 ? 5 : 1 + 4 * Math.min(1, Math.max(0, (total - left) / (total - 5000)));
      tickTimer = setTimeout(tickLoop, Math.min(1000 / rate, left + 30));
    };
    return {
      paint(st, first) {
        total = Math.max(5500, st.clockMs || 90000);
        if (st.clockUntil && st.clockUntil !== ticking) { ticking = st.clockUntil; tickLoop(); }
        if (!st.clockUntil && ticking && clockLeft() > 700) { ticking = 0; clearTimeout(tickTimer); if ($(sel)) { sfx.played.push('chime'); sfx.play('chime'); } } // el animador las cerró antes de tiempo: sin bocinas, con la campanita de «cerrado» (revisión de la noche: antes quedaba en silencio)
        if (!$(sel)) return;
        // El Festival: «Terminó la canción · Terminar votación» (sin reloj) también suena con la campanita de votación cerrada
        // (revisión de la noche: antes quedaba en silencio)
        const ahora = st.open && !st.clockUntil ? String(st.open.id) : '';
        if (!first && cantando && !ahora) { sfx.played.push('chime'); sfx.play('chime'); }
        cantando = ahora;
        // Revisión 2 (2 ene: quedaban en silencio): «abre» al abrir las inscripciones, «entrada» al subir cada participante («Iniciar
        // participante»: El objeto presenta su objeto; en el Festival parte cantando) y «resultados» cuando ya votaron todos
        // («Ya vienen los resultados»). El primer estado (pantalla recién abierta) no suena.
        const yaTodos = st.phase === 'voting' && !st.open && !st.onstage && !!st.last && !st.sample && st.players.length > 0 && st.players.every((p) => p.done);
        const now = { insc: !!st.signup, sube: st.onstage ? String(st.onstage.id) : isK(st) && ahora ? ahora : '', res: yaTodos };
        const was = antes; antes = now;
        if (!first && was) {
          const x = now.insc && !was.insc ? 'abre' : now.sube && now.sube !== was.sube ? 'entrada' : now.res && !was.res ? 'resultados' : '';
          if (x) { sfx.played.push(x); sfx.play(x); }
        }
        // Sonidos: redoble al revelar un lugar y fanfarria al conocerse quién ganó
        const cue = st.phase === 'winner' ? 'win' : st.phase === 'final' && st.final && st.final.drum ? 'drum' : st.phase === 'results' && st.places.length ? `place${st.places.length}` : '';
        if (cue === 'drum') { if (!sfx.rolling()) sfx.roll(true); } else if (sfx.rolling()) sfx.roll(false); // el redoble suena hasta que se revela al ganador
        if (!first && cue && cue !== heard && cue !== 'drum') sfx.play(cue === 'win' ? 'win' : 'hit');
        heard = cue;
      },
      stop() { ticking = 0; clearTimeout(tickTimer); sfx.roll(false); },
    };
  };

  // GC de OBS: zócalo abajo, para no tapar a quien está en cámara
  views.votoGC = async () => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="vg"></div><div id="vg-win"></div>';
    let swap = null;
    let sceneKey = '';
    // Diseño nuevo: los nombres van siempre enteros; si con la letra nueva alguno no cabe en su línea, se achica
    // La gran final (Cote, 2 ene: «Ojo en el GC al momento de hacer el desempate entre el primero y segundo»: los nombres largos en
    // tres líneas, uno cortado, y la frase cortada abajo): cada nombre en una línea y la letra se achica hasta que los dos nombres
    // y la frase quepan enteros en la franja («Ordenado, siempre ordenado»)
    // (revisión de la noche: también contra el alto de la franja, que es la que recorta; antes el primer nombre quedaba bajo el papel
    // picado y «Votación cerrada» cortada abajo)
    const fitDuel = () => { const d = $('#vg .vg-main > b.vg-duel'); const bar = d && d.closest('.vg-bar'); window.fitDuelEl(d, bar ? () => bar.clientHeight * 0.9 : null); };
    const fitGC = () => { if (window.t2 && window.t2()) document.querySelectorAll('#vg .vg-main > b:not(.vg-duel), #vg .vg-main > span, #vg .vg-side > b, #vg .vg-list > div:nth-child(n+2) p > b').forEach((el) => window.fitOneLine(el)); fitDuel(); }; // (los inscritos también: en columnas, un nombre largo se achica)
    const snd = votoSonidos('#vg'); // los mismos sonidos del tablero (Cote, 1 ene)
    let finT = null;
    const stop = follow((st, celebrating, first) => {
      snd.paint(st, first);
      // Al terminar el concurso, el GC pasa a la sala de juegos (Cote, 2 ene: «Y al terminar un juego, tiene que mantenerse el GC y
      // cambiar a la sala de juegos»; revisión de la noche: El objeto y el Festival se quedaban con la franja del ganador): 15 s
      // después del ganador, como la Lotería; si hay tequilazo, cuando termina de mostrarse. Si después se sortea el tequilazo,
      // la franja vuelve sola (se redibuja) y al terminar pasa otra vez a la sala.
      clearTimeout(finT);
      if (st.phase !== 'winner') document.body.classList.remove('si-fin');
      const finAt = st.phase === 'winner' && st.winAt ? Math.max(st.winAt + 15000, st.trago ? st.trago.at + st.trago.ms + 20000 : 0) : 0;
      const aSala = () => { if (!$('#vg') || !window.gcSalaFin) return; if (document.body.classList.contains('vtg-on')) { finT = setTimeout(aSala, 1000); return; } window.gcSalaFin($('#vg')); }; // con el tequilazo todavía en pantalla, espera
      if (finAt) finT = setTimeout(aSala, Math.max(0, finAt - st.now) + 700);
      const box = $('#vg');
      if (!box) return;
      // Sala mexicana: el ganador va en la franja de abajo, nunca la tarjeta grande al centro sobre la gente de la cámara (Cote, 1 ene:
      // «ya no más sobre las cabezas»; revisión 2, 2 ene). El confeti del GC cae igual por toda la pantalla. El tablero no cambia.
      const big = celebrating && !document.documentElement.classList.contains('mx');
      $('#vg-win').innerHTML = big ? winHTML(st) : '';
      const s = scene(st, celebrating);
      // Lista de inscritos: se ve durante el llamado y hasta que empieza la primera votación
      const roster = st.phase === 'voting' && !st.open && !st.onstage && !st.last && !st.drawn && st.players.length
        ? `<div class="vg-list"><small>Inscritos <b>${st.players.length}/${st.max}</b></small>${st.players.map((p) => `<div><p><b>${nm(p)}</b>${p.thing ? `<span>${esc(p.thing)}</span>` : ''}</p></div>`).join('')}</div>` : '';
      const html = big ? '' : `${s.notes ? `<div class="vk-card">${notesHTML(st, 'vk-notes')}</div>` : ''}${s.list ? `<div class="vk-card"><ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}${s.tie ? `<div class="vk-card vk-tie"><b>${esc(s.tie.title)}</b><span>${esc(s.tie.why)}</span></div>` : ''}${roster}${s.qr || true ? `<div class="vg-qr">${qr(joinUrl())}<b>Escanea el código QR con tu celular</b></div>` : ''}
        <div class="vg-bar">
          <div class="vg-tag${st.variante === 'despecho' ? ' vg-tag-desp' : ''}"><small>${esc(title(st))}</small><b>${tagText(st, s)}</b></div>
          <div class="vg-main ${s.featured ? 'featured' : ''}">${s.duel ? `<b class="vg-duel" ${n(st.final.players.map((p) => `${p.name}...`).join(' vs '))}>${versus(st)}</b>` : `<b ${n(s.no ? `${s.main}...` : s.main)}>${badge(s.no)}${esc(s.main)}</b>`}${s.sub ? `<span ${n(s.sub)}>${esc(s.sub)}</span>` : ''}</div>
          ${s.notes ? `<div class="vg-side score vg-notas"><small>Notas en pantalla</small><b class="v-notas" data-fin="${Date.now() + Math.max(0, (st.sampleUntil || st.now + 8000) - st.now)}">${notasTxt(Date.now() + Math.max(0, (st.sampleUntil || st.now + 8000) - st.now))}</b></div>` : s.clock ? `<div class="vg-side score"><small>${esc(s.clock)}</small><b class="v-clock">${clockText()}</b></div>` : s.score != null ? `<div class="vg-side score"><small>Nota</small><b>${note(s.score, s.dec)}</b></div>` : `<div class="vg-side"><small ${n(s.side[0])}>${esc(s.side[0])}</small><b ${n(s.side[1])}>${esc(s.side[1])}</b></div>`}
        </div>`;
      clearTimeout(swap);
      // Si solo cambió un detalle (llegó otro inscrito), se actualiza en el lugar, sin sacar y volver a entrar el zócalo
      const key = big ? '' : JSON.stringify([s.tag, s.main, s.sub, !!s.qr, !!s.notes]);
      // El redoble de tambores (concurso de karaoke) también en el GC, para la transmisión: va en votoSonidos
      if (key && key === sceneKey && box.classList.contains('on')) { box.classList.add('t2q'); box.innerHTML = html; fitGC(); return; } // t2q: en el diseño nuevo, sin repetir la entrada
      sceneKey = key;
      box.className = `th-${st.venue}`;
      swap = setTimeout(() => { if ($('#vg')) { $('#vg').innerHTML = html; $('#vg').className = `th-${st.venue} ${html ? 'on' : ''}`; fitGC(); whenFonts(fitGC); } }, box.innerHTML ? 650 : 0);
    });
    return () => { stop(); snd.stop(); clearTimeout(swap); clearTimeout(finT); document.body.classList.remove('obs', 'gc-screen'); };
  };

  // Tablero del DJ: lo mismo a pantalla completa, con la lista de participantes al costado
  views.votoFull = async () => {
    app.innerHTML = '<div id="vf"></div>';
    let sceneKey = ''; // diseño nuevo: las piezas entran con movimiento solo cuando cambia la escena (clase t2in)
    const snd = votoSonidos('#vf'); // reloj sonoro, golpes, redoble y fanfarria (los mismos del GC)
    const stop = follow((st, celebrating, first) => {
      snd.paint(st, first);
      const box = $('#vf');
      if (!box) return;
      const s = scene(st, celebrating);
      const key = JSON.stringify([s.tag, s.main, s.sub, !!s.notes, !!s.list, celebrating]);
      box.className = `th-${st.venue}${key !== sceneKey ? ' t2in' : ''}`;
      sceneKey = key;
      const side = st.phase === 'voting' ? st.players.map((p) => `<div class="${(st.open && st.open.id === p.id) || (st.onstage && st.onstage.id === p.id) ? 'on' : p.done ? 'done' : ''}"><em>${p.done ? '✔' : st.open && st.open.id === p.id ? '🗳️' : st.onstage && st.onstage.id === p.id ? '🎤' : '·'}</em><p><b ${n(p.name)}>${nm(p)}</b>${p.thing ? `<span>${esc(p.thing)}</span>` : ''}</p></div>`).join('')
        : [...st.places].reverse().map((p) => `<div><em>${p.place}</em><p><b ${n(p.name)}>${esc(p.name)}</b><span>Nota ${note(p.score, p.dec)}${p.thing ? ` · ${esc(p.thing)}` : ''}</span></p></div>`).join('');
      // El objeto más extraño en la sala mexicana, ya sorteados (Cote, 2 ene: «Y ya los participantes están al lado derecho. Entonces,
      // a este lado tiene que salir el objeto más extraño o algo. No sé, po, una compilación de imágenes locas.»): en vez de repetir
      // los nombres, un collage animado de objetos locos (láminas de la Lotería Enchilada y monitos nuestros) y la frase abajo
      const collage = !celebrating && !isK(st) && st.phase === 'voting' && !!s.list && !st.open && !st.onstage && document.documentElement.classList.contains('mx');
      box.innerHTML = `${celebrating ? winHTML(st) : ''}
        <header class="vf-top"><b>${esc(title(st))}</b><span>${tagText(st, s)}</span></header>
        <section class="vf-main ${s.featured ? 'featured' : ''}${collage ? ' vf-collage' : ''}">${collage ? collageHTML(s) : st.signup ? `<small>¿Quieres participar?</small><b class="v-clock vf-clock">${clockText()}</b><span style="--n:28">Inscríbete desde tu celular</span>`
    : `${s.sub ? `<small ${n(s.sub)}>${esc(s.sub)}</small>` : ''}
          ${s.duel ? `<b class="vg-duel" ${n(st.final.players.map((p) => `${p.name}...`).join(' vs '))}>${versus(st)}</b>` : `<b ${n(s.no ? `${s.main}...` : s.main)}>${badge(s.no)}${esc(s.main)}</b>`}
          ${s.list ? `<ol class="vk-list">${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : s.notes ? notesHTML(st, 'vk-notes big') : s.clock ? `<i class="v-clock">${clockText()}</i>` : s.score != null ? `<i>${s.tag === 'Ganó' ? 'Puntaje' : 'Nota'} ${note(s.score, s.dec)}</i>` : s.side ? `<span ${n(s.side[1])}>${esc(s.side[1])}</span>` : ''}${s.tie ? `<div class="vf-tie"><div class="t">${esc(s.tie.title)}</div><div class="w">${esc(s.tie.why)}</div></div>` : ''}`}</section>
        <aside class="vf-side">
          <div class="vf-qr">${qr(joinUrl())}<b>Escanea el código QR con tu celular</b></div>
          ${side ? `<div class="vf-list"><small>${st.phase === 'voting' ? 'Participantes' : 'Resultados'}</small>${side}</div>` : ''}
        </aside>`;
      const fitAll = () => { if ($('#vf') === box) { box.querySelectorAll('.vf-top > b, .vf-main > small, .vf-main > b:not(.vg-duel), .vf-main > span, .vf-main > i').forEach((el) => window.fitOneLine(el)); window.fitDuelEl(box.querySelector('.vf-main > b.vg-duel')); } }; // cada línea en su línea (el título también: «El Festival de Mercado Kennedy»)
      fitAll();
      whenFonts(fitAll);
    });
    return () => { stop(); snd.stop(); };
  };
})();
