/* global views, app, $, esc, api, isAdmin, viewLogin, fail, toast, qr, store, wireSongSearch */
// Sala light: karaoke, show, lo que viene y cartelera de la semana en un local, al mismo tiempo que la
// sala principal y sin tocarla. Panel (#/light), GC para OBS (#/light-gc) y celular del público (#/l/<sala>).
(() => {
  const VENUES = { kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' }; // el local se llama Mercado Kennedy (pedido de Cote, 21 nov)
  const lightJoin = (id) => `${window.pubBase()}#/l/${id}`;
  const gcUrl = (v) => `${location.origin}${location.pathname}#/light-gc/${v}`;
  const teamUrl = (v) => `${location.origin}${location.pathname}#/equipo/${v}`;
  // ¿Quién maneja este panel? El moderador, o el equipo del local (clave del equipo)
  const staffVenue = async () => (store.get('staffToken') ? (await api('GET', '/api/staff/me').catch(() => ({}))).venue || '' : '');
  // Orden y nombres que pidió Cote (27 nov): 1 GC KARAOKE, 2 QR GRANDE, 3 GC SHOW, 4 GC CARTELERA, 5 INFO GRAL, 6 NADA
  const STAGES = [['karaoke', '🎤', 'GC KARAOKE'], ['qr', '📱', 'QR GRANDE'], ['show', '⭐', 'GC SHOW'], ['cartelera', '📅', 'GC CARTELERA'], ['info', '🔄', 'INFO GRAL'], ['none', '⛔', 'NADA']];
  // En Kennedy, «NADA» pasa a ser «FONDO KENNEDY» (pedido de Cote, 27 nov): el video horizontal del local en el GC de OBS
  // Después, lo mismo en Frida y Tobalaba (pedido de Cote, 27 nov: «aplicar lo mismo… fondo Tobalaba y Frida»)
  const FONDO_NAME = { kennedy: 'FONDO KENNEDY', frida: 'FONDO FRIDA', tobalaba: 'FONDO TOBALABA' };
  // «SIN GC» (Cote, 13 dic: «Al GC Lite de todos los locales hay que agregarle el botón sin GC»): el GC de OBS queda
  // vacío (el «Nada» de antes); va después de FONDO <LOCAL>
  const SIN_GC = ['none', '⛔', 'SIN GC'];
  const stagesOf = (v) => (FONDO_NAME[v] ? STAGES.map((x) => (x[0] === 'none' ? ['fondo', '🎬', FONDO_NAME[v]] : x)).concat([SIN_GC]) : STAGES);
  window.lightStagesOf = stagesOf; // los mismos botones en «En pantalla» del Centro de control (pedido de Cote, 28 nov)
  const dayName = (d) => ({ MIERCOLES: 'Miércoles', SABADO: 'Sábado' }[d] || d.charAt(0) + d.slice(1).toLowerCase());
  // Diseño nuevo (tema.js): las etiquetas de las pantallas van sin emojis; con el diseño anterior quedan como siempre
  const se = (s) => (window.sinEmoji ? window.sinEmoji(s) : s);
  const t2on = () => (window.t2 && window.t2() ? 1 : 0);

  // ---------- Panel del moderador: salas light de cada local ----------
  views.light = async () => {
    if (!(await isAdmin())) return viewLogin();
    app.innerHTML = '<p class="back"><a href="#/control">← Centro de control</a></p><div id="lp"></div>';
    let last = '';
    const paint = async () => {
      const st = await api('GET', '/api/light').catch(() => null);
      const key = await api('GET', '/api/staff/clave').catch(() => ({}));
      if (!st || !$('#lp')) return;
      const sig = JSON.stringify([st.lights, key]);
      if (sig === last) return;
      last = sig;
      const open = st.lights || [];
      $('#lp').innerHTML = `<div class="panel"><h1 style="margin-top:0">Salas light</h1>
          <p class="muted">Karaoke, show, lo que viene y cartelera de la semana, con su propio QR. Están siempre activas, una por local, al mismo tiempo que la sala principal.</p>
          <div class="lp-open-list">${open.map((l) => `<a class="btn primary big" href="#/karaokectl/${l.venue}">💡 ${esc(l.title)} · ${l.players} ${l.players === 1 ? 'persona' : 'personas'}</a>`).join('')}</div></div>
        <div class="panel"><h2 style="margin-top:0">Enlaces y claves del equipo</h2>
          <p class="muted small">Cada local tiene su enlace y su clave: con ellos, el equipo maneja solo su sala light. No puede tocar la sala principal ni otros locales.</p>
          ${Object.keys(VENUES).map((v) => `<form class="lp-key" data-v="${v}"><b>${esc(VENUES[v])}</b> <span class="muted small">${key[v] ? '· clave puesta' : '· todavía sin clave'}</span><br>
            <a class="small" href="${esc(teamUrl(v))}" target="_blank">${esc(teamUrl(v))}</a>
            <div class="lp-key-row"><input type="text" name="clave" minlength="4" required autocomplete="off" placeholder="${key[v] ? 'Cambiar la clave' : 'Clave de este local'}"><button class="primary">Guardar</button></div></form>`).join('')}</div>
        <div class="panel"><h2 style="margin-top:0">Pantallas verticales</h2>
          <p class="muted small">Enlace para el decodificador de cada pantalla de pie (sale girado). El video y el modo se manejan en <a href="#/verticalctl/kennedy">Pantallas de los locales</a>.</p>
          ${[['kennedy', 'Mercado Kennedy'], ['frida', 'Frida Kahlo'], ['tobalaba-v', 'Tobalaba']].map(([k, n]) => `<p class="small"><b>${esc(n)}</b><br><a href="${esc(`${location.origin}${location.pathname}#/vertical/${k}`)}" target="_blank">${esc(`${location.origin}${location.pathname}#/vertical/${k}`)}</a></p>`).join('')}</div>`;
      document.querySelectorAll('.lp-key').forEach((f) => { f.onsubmit = async (e) => { e.preventDefault(); try { await api('POST', '/api/staff/clave', { local: f.dataset.v, clave: new FormData(f).get('clave') }); toast(`Clave de ${VENUES[f.dataset.v]} guardada`); last = ''; paint(); } catch (err) { fail(err); } }; });
    };
    await paint();
    const timer = setInterval(paint, 5000);
    return () => clearInterval(timer);
  };

  // ---------- Enlace del equipo de un local: #/equipo/<local> ----------
  views.equipo = async (v) => {
    if (!VENUES[v]) { app.innerHTML = '<div class="panel"><h1>Enlace incompleto</h1><p class="muted">Pide a Cote el enlace de tu local.</p></div>'; return undefined; }
    const go = async () => {
      // Si la sala light del local no está abierta, el equipo la abre al entrar
      location.hash = `#/karaokectl/${v}`; // la sala light del local está siempre activa
    };
    if ((await isAdmin()) || (await staffVenue()) === v) return go();
    app.innerHTML = `<form class="panel" id="eq" style="max-width:460px;margin:0 auto"><h1 style="margin-top:0">Sala light · ${esc(VENUES[v])}</h1>
      <p class="muted">Ingreso del equipo del local.</p>
      <label class="f">Clave del equipo<input type="password" name="clave" required autocomplete="current-password"></label>
      <button class="primary big" style="margin-top:12px">Entrar</button></form>`;
    $('#eq').onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await api('POST', '/api/staff/login', { local: v, clave: new FormData(e.target).get('clave') }); store.set('staffToken', r.token); go(); } catch (err) { fail(err); }
    };
    return undefined;
  };

  // Botones del GC (arriba) y direcciones (abajo) de la sala light, dentro del panel del karaoke de su local
  views.lightBar = (top, bottom, v, staff = false) => {
    let last = '';
    let manualHasta = 0;
    // «⏱️ Vuelve al automático en 2:10» mientras dura el GC puesto a mano
    const cuenta = () => {
      const p = top.querySelector('[data-manual]');
      if (!p) return;
      const ms = manualHasta - Date.now();
      p.hidden = !(ms > 0);
      if (ms > 0) { const sg = Math.ceil(ms / 1000); p.textContent = `⏱️ GC puesto a mano: vuelve al automático en ${Math.floor(sg / 60)}:${String(sg % 60).padStart(2, '0')}`; }
    };
    const paint = async () => {
      const st = await api('GET', `/api/light?local=${v}`).catch(() => null);
      if (!st || !top.isConnected) return;
      // GC a mano: como mucho 3 minutos (Cote por Code 0, 22 dic); el servidor lo devuelve solo al automático
      manualHasta = st.manualMs ? Date.now() + st.manualMs : 0;
      cuenta();
      const sig = JSON.stringify({ ...st, manualMs: !!st.manualMs });
      if (sig === last) return;
      // Mientras se escribe el texto del GC personalizable no se redibuja (se perdería lo escrito)
      if (document.activeElement && document.activeElement.name === 'text' && bottom.contains(document.activeElement)) return;
      last = sig;
      // Titulo chico y en una linea, sin el numero de personas (pedido de Cote, 27 nov: «no es relevante»)
      // Los botones del GC lo mas arriba posible (Cote, 27 nov): sin el subtitulo «En pantalla (GC)» (los botones ya dicen GC)
      top.innerHTML = `<h1 class="lp-title">${esc(st.title)}</h1><p class="lp-sala" data-manual hidden></p>
        ${st.horasRespaldo ? '<p class="lp-sala">🕒 <b>La GLOSA no trae horarios de este local:</b> se usan las horas del mes anterior (cartelera de noviembre). Cuando la GLOSA vuelva a traer horarios, se usan esos solos.</p>' : ''}
        ${st.salaHoy ? `<p class="lp-sala">🎮 <b>Hoy hay sala de juegos en este local.</b> ${st.sala ? 'Ahora el GC muestra la sala de juegos. Toca cualquier botón para poner ese GC.' : 'Ahora el GC muestra el botón que tocaste.'} Cuando el animador cambie de juego, el GC vuelve solo a la sala de juegos.</p>` : ''}
        <div class="lp-stages">${st.salaHoy ? `<button type="button" data-st="sala" class="${st.sala ? 'on' : ''}"><span>🎮</span>SALA DE JUEGOS</button>` : ''}${stagesOf(v).map(([k, i, t]) => `<button type="button" data-st="${k}" class="${st.stage === k && !st.sala ? 'on' : ''}"><span>${i}</span>${t}</button>`).join('')}</div>
`;
      // Orden de Cote (27 nov): arriba los botones del GC, luego la lista del karaoke y despues el GC personalizable.
      // El switch «Video cartelera» ya no va (Cote: «esta demas, eso funciona automatico»).
      bottom.innerHTML = `<form class="lp-custom${st.stage === 'custom' ? ' on' : ''}"><input type="text" name="text" maxlength="120" autocomplete="off" placeholder="Escribe aquí el texto del GC" value="${esc(st.text || '')}"><button class="${st.stage === 'custom' ? 'on' : ''}">✏️ GC personalizable</button></form>
        <h2 style="margin-top:18px">Direcciones</h2>
        <div class="lp-links"><div>${qr(lightJoin(st.id))}</div><div>
          <p class="small"><b>Para entrar desde el celular</b> (es el QR de la sala light):<br><a href="${esc(lightJoin(st.id))}" target="_blank">${esc(lightJoin(st.id))}</a></p>
          <p class="small"><b>GC para OBS</b> (fuente de navegador):<br><a href="${esc(gcUrl(v))}" target="_blank">${esc(gcUrl(v))}</a></p></div></div>
`;
      top.querySelectorAll('[data-st]').forEach((b) => { b.onclick = async () => { try { await api('POST', '/api/light/stage', { show: b.dataset.st, local: v }); last = ''; paint(); } catch (err) { fail(err); } }; });
      // GC personalizable (pedido de Cote, 21 nov): pone en el GC el texto escrito
      const cf = bottom.querySelector('.lp-custom');
      if (cf) cf.onsubmit = async (e) => { e.preventDefault(); const text = cf.text.value.trim(); if (!text) { toast('Escribe el texto del GC'); cf.text.focus(); return; } try { cf.text.blur(); await api('POST', '/api/light/stage', { show: 'custom', local: v, text }); toast('GC personalizable en pantalla'); last = ''; paint(); } catch (err) { fail(err); } };
    };
    paint();
    const timer = setInterval(paint, 4000);
    const tCuenta = setInterval(cuenta, 1000);
    return () => { clearInterval(timer); clearInterval(tCuenta); };
  };

  // ---------- Consola general: los 3 locales en una sola pantalla (solo el moderador) ----------
  views.consola = async () => {
    if (!(await isAdmin())) return viewLogin();
    const ORDER = ['kennedy', 'frida', 'tobalaba'];
    app.innerHTML = `<p class="back"><a href="#/control">← Centro de control</a></p><h1 style="margin-top:0">Consola general</h1>
      <div class="cs-grid">${ORDER.map((v) => `<section class="cs-card th-${v}" id="cs-${v}"><header><b>${esc(VENUES[v])}</b><span class="cs-badge" data-k="badge"></span></header>
        <div class="cs-screen"><iframe data-k="frame" title="Pantalla de ${esc(VENUES[v])}" tabindex="-1"></iframe><p class="cs-off" data-k="off">Sin sala abierta</p></div>
        <dl><dt>En pantalla</dt><dd data-k="stage">—</dd><dt>Horario</dt><dd data-k="block">—</dd><dt>Karaoke</dt><dd data-k="kar">—</dd><dt>Personas</dt><dd data-k="people">—</dd></dl>
        <a class="btn" data-k="go" href="#/control">Abrir panel</a></section>`).join('')}</div>`;
    // Las mini pantallas son la página real del GC, achicada al ancho del cuadro
    const fit = () => document.querySelectorAll('.cs-screen').forEach((box) => { const f = box.querySelector('iframe'); if (f) f.style.transform = `scale(${box.clientWidth / 1280})`; });
    const ro = new ResizeObserver(fit);
    document.querySelectorAll('.cs-screen').forEach((b) => ro.observe(b));
    const paint = async () => {
      const r = await api('GET', '/api/consola').catch(() => null);
      if (!r || !$('.cs-grid')) return;
      for (const l of r.locales) {
        const card = $(`#cs-${l.venue}`);
        const q = (k) => card.querySelector(`[data-k="${k}"]`);
        const src = l.light ? `#/light-gc/${l.venue}` : l.main ? '#/escena' : '';
        const frame = q('frame');
        if ((frame.dataset.src || '') !== src) { frame.dataset.src = src; frame.src = src ? `${location.pathname}?mudo=1${window.__mon || ''}${src}` : 'about:blank'; }
        frame.hidden = !src; q('off').hidden = !!src;
        q('badge').textContent = l.light && l.main ? 'Sala principal + light' : l.light ? 'Sala light' : l.main ? 'Sala principal' : 'Cerrado';
        q('badge').className = `cs-badge ${l.light || l.main ? 'on' : ''}`;
        q('stage').textContent = [l.main && `Principal: ${l.main.stageName}`, l.light && `Light: ${l.light.stageName}`].filter(Boolean).join(' · ') || '—';
        const b = l.block || {};
        q('block').textContent = [b.current && `Ahora ${b.current.time} ${b.current.label}`, b.next && `Sigue ${b.next.time} ${b.next.label}`, b.show && `Show: ${b.show}`].filter(Boolean).join(' · ') || 'Sin horario hoy';
        const k = l.karaoke || {};
        q('kar').textContent = k.at ? (k.now ? `Canta ${k.now.name} · ${k.now.song} · ${k.total} en la lista` : 'Lista vacía') : 'Sin lectura (karaoke no está en pantalla)';
        q('people').textContent = [l.main && `${l.main.players} en la sala principal`, l.light && `${l.light.players} en la sala light`].filter(Boolean).join(' · ') || '—';
        const go = q('go');
        go.href = l.light ? `#/karaokectl/${l.venue}` : l.main ? '#/control' : '#/light';
        go.textContent = l.light ? 'Abrir panel de la sala light' : l.main ? 'Abrir Centro de control' : 'Abrir una sala light';
      }
      fit();
    };
    await paint();
    const timer = setInterval(paint, 5000);
    return () => { clearInterval(timer); ro.disconnect(); };
  };

  // ---------- GC en vivo (aprobado por Cote, 14 dic; muestras en el artifact «GC en vivo») ----------
  // La franja del GC SHOW con la energía de los GC de redes: etiqueta del color del local con su logo blanco y la fecha de
  // la noche en dorado; «Tributo a / Doble de» arriba, el nombre grande y el artista en dorado; al lado, la foto del show
  // (la recorta Code 2 de los flyers de Rodrigo; el servidor la elige por fecha y local: `foto` en /api/light/cartelera).
  // Solo con el diseño nuevo; animaciones con transform y opacity (el PC de OBS es modesto).
  const GV_LOGO = { kennedy: '/logo-kennedy.png', frida: '/logo-frida-h.png', tobalaba: '/logo-tobalaba.png' };
  const GV_DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const GV_MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const cap = (t) => String(t || '').toLocaleLowerCase('es').replace(/(^|[\s:(«"-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('es')).replace(/ (Y|E|En|De|A|Con)(?= )/g, (m, w) => ` ${w.toLowerCase()}`).replace(/\bXl\b/g, 'XL'); // «y», «e», «en», «de», «a» y «con» en medio, en minúscula (diseñador, ronda 5); «XL» (Tobalaba)
  // «TRIBUTO A BEE GEES (BG'S FEVER)» → tipo «Tributo a», nombre «Bee Gees», por «por BG's Fever». El intérprete (el
  // artista entre comillas en la GLOSA) va en la misma línea del tipo, al lado contrario, con la misma letra y el mismo tamaño
  // (Cote por Code 2, 21 dic): «Tributo a ······ por Crazy», «Especial ······ por Matías Fajardo». Sin intérprete, nada.
  // by: la línea de abajo, solo para las noches sin show («con Gonzalo de Santa María», «Desde las 22:00»)
  const GV_TIPO = /^(BANDA TRIBUTO A|TRIBUTO A|DOBLE DE|ESPECIAL)\b/i;
  const gvParts = (t) => {
    let s = String(t || '').trim();
    const art = ((s.match(/\(([^()]+)\)\s*$/) || [])[1] || '').trim();
    if (art) s = s.slice(0, s.lastIndexOf('(')).trim();
    const por = art ? `por ${cap(art)}` : '';
    // «NOCHE + SHOW DEL BLOQUE» (cartelera oficial de enero 2027, Cote por Code 0, 22 dic): el nombre grande es el de la noche
    // y en la línea del tipo va el show del bloque: «KARAOKE NIGHT SHOW + ESPECIAL SALSA (MIGUEL ÁNGEL CABALLERO)» → tipo
    // «Especial Salsa», nombre «Karaoke Night Show», «por Miguel Ángel Caballero»
    const pl = s.split(/\s*\+\s*/);
    if (pl.length === 2 && pl[0] && !GV_TIPO.test(pl[0]) && GV_TIPO.test(pl[1])) return { kind: pl[1], name: pl[0], por, by: '' };
    const k = s.match(/^(BANDA TRIBUTO A|TRIBUTO A|DOBLE DE|ESPECIAL)\s+/i);
    return { kind: k ? k[1] : '', name: k ? s.slice(k[0].length) : s, por, by: '' };
  };
  // La línea del tipo arriba del nombre, sola («Tributo a», «Especial Salsa»), y «por <intérprete>» en su propia línea DEBAJO del
  // nombre, con la misma letra y el mismo dorado (Cote, 22 dic, sobre el GC de Aerosmith: «Por Crazy debe estar bajo Aerosmith…
  // esto aplica para todos los GC»; antes iba en la línea del tipo, al lado contrario). Sin tipo o sin intérprete, esa línea no va
  const gvFila = (p, cls) => (p.kind ? `<span class="${cls}"><small class="gv-kind">${esc(cap(p.kind))}</small></span>` : '');
  const gvPor = (p, cls) => (p.por ? `<span class="${cls} gv-porl"><small class="gv-kind gv-por">${esc(p.por)}</small></span>` : '');
  // El tipo arriba y el «por <intérprete>» abajo parten justo donde empieza la tinta de la primera letra del nombre (sin la
  // sangría del glifo) y quedan a la misma distancia de las mayúsculas del nombre (Cote, 22 dic: «Está bien la distancia que
  // está por Crazy abajo, pero Tributo A tiene que estar a esa misma distancia. Y pegadito a donde empieza la A superior»).
  // Mide con la letra real (rango del primer carácter y measureText); en un Chrome sin esas medidas deja el diseño como está
  function ejeNombre(txt) {
    var b = txt && txt.querySelector('b'); if (!b) return;
    // mientras las líneas entran con su animación (se mueven y cambian de tamaño) no se mide: se mide al terminar
    if (txt.getAnimations) {
      var an = txt.getAnimations({ subtree: true }).filter(function (a) { var t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {}; return a.playState === 'running' && t.iterations !== Infinity; });
      if (an.length) {
        var otra = function () { if (document.body.contains(txt)) ejeNombre(txt); };
        Promise.all(an.map(function (a) { return a.finished; })).then(otra, otra);
        return;
      }
    }
    var ls = []; var arr = null; var abj = null; var i;
    for (i = 0; i < txt.children.length; i++) if (/(^| )(gv-fila|lvg-fila)( |$)/.test(txt.children[i].className)) ls.push(txt.children[i]);
    for (i = 0; i < ls.length; i++) { ls[i].style.paddingLeft = ''; ls[i].style.marginBottom = ''; if (/(^| )gv-porl( |$)/.test(ls[i].className)) abj = ls[i]; else arr = ls[i]; }
    if (!ls.length || !document.createRange) return;
    var cv = ejeNombre.cv || (ejeNombre.cv = document.createElement('canvas').getContext('2d'));
    if (!cv) return;
    var med = function (el, t) { var cs = window.getComputedStyle(el); cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; return cv.measureText(cs.textTransform === 'uppercase' ? t.toUpperCase() : t); };
    var izq = function (el) {
      var n = el; while (n && n.nodeType !== 3) n = n.firstChild;
      if (!n || !n.data) return null;
      var k = n.data.search(/\S/); if (k < 0) return null;
      var r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + 1);
      var m = med(n.parentNode, n.data.charAt(k));
      return r.getBoundingClientRect().left - (typeof m.actualBoundingBoxLeft === 'number' ? m.actualBoundingBoxLeft : 0);
    };
    var base = function (el) { var s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.appendChild(s); var y = s.getBoundingClientRect().bottom; el.removeChild(s); return y; };
    // a lo ancho: cada línea corre hasta el inicio de la primera letra del nombre (si no cabe, lo que alcance sin salirse)
    var x0 = izq(b);
    for (i = 0; i < ls.length && x0 !== null; i++) {
      var sm = ls[i].firstElementChild || ls[i]; var x1 = izq(sm); if (x1 === null) continue;
      var d = x0 - x1; if (d <= 0.5) continue;
      ls[i].style.paddingLeft = d.toFixed(1) + 'px';
      var sobra = ls[i].scrollWidth - ls[i].clientWidth;
      if (sobra > 0) ls[i].style.paddingLeft = Math.max(0, d - sobra).toFixed(1) + 'px';
    }
    // a lo alto: la distancia de la línea de arriba a las mayúsculas del nombre igual a la del nombre al «por» de abajo
    if (!arr || !abj) return;
    var mH = med(b, 'H'); var sa = arr.firstElementChild || arr; var sb = abj.firstElementChild || abj; var pH = med(sb, 'H');
    if (typeof mH.actualBoundingBoxAscent !== 'number' || typeof pH.actualBoundingBoxAscent !== 'number') return;
    var yb = base(b);
    var arriba = (yb - mH.actualBoundingBoxAscent) - base(sa); // de la línea base del tipo al borde de arriba de las mayúsculas
    var abajo = (base(sb) - pH.actualBoundingBoxAscent) - yb; // de la línea base del nombre al borde de arriba del «por»
    var mb = parseFloat(window.getComputedStyle(arr).marginBottom) || 0;
    arr.style.marginBottom = (mb + abajo - arriba).toFixed(1) + 'px';
  }
  // El nombre del día en la semana cuando no hay show: la actividad principal de la noche, nunca «Música» ni lo que la rodea
  // (consejo, 22 dic): se saltan Música, Previa, Karaoke, Fiesta y Cierre («Especial», «Show», «Dobles», «Juegos y despecho»)
  const GV_RELLENO = /^\s*(m[uú]sica|previa|karaoke|fiesta|cierre)\b/i;
  const gvPrincipal = (hours) => {
    const hs = (hours || []).filter((b) => b && b.label);
    // nunca «Cierre» ni un bloque suelto («Show», «Especial», «Dobles»); el servidor pone el nombre de la noche si no queda nada
    const suelto = (b) => /^\s*(show|tributo|especial|dobles)\s*$/i.test(b.label);
    return hs.find((b) => !GV_RELLENO.test(b.label) && !suelto(b)) || hs.find((b) => !/^\s*(m[uú]sica|cierre)\b/i.test(b.label) && !suelto(b)) || hs.find((b) => !/^\s*(m[uú]sica|cierre)\b/i.test(b.label)) || { label: '' };
  };
  const gvHTML = (c, venue, cls = '') => {
    const p = gvParts(c && (c.showSolo || c.show));
    const h = (c && c.hoy) || null;
    const fecha = h ? `<b class="gv-fecha"><span>${esc(GV_DIAS[h.dow])} ${h.d}</span><span>${esc(GV_MESES[h.m - 1])}</span></b>` : '';
    const logo = GV_LOGO[venue] ? `<img class="gv-logo" src="${GV_LOGO[venue]}" alt="" onerror="this.remove()">` : '';
    const recorte = c && /\.(png|webp)(\?|$)/i.test(c.foto || ''); // foto recortada (con transparencia): lleva el haz de luz; una foto rectangular (jpg) no
    const foto = c && c.foto ? `<div class="gv-foto">${recorte ? `<img class="gv-haz" src="/gc-vivo/haz-${esc(venue)}.png" alt="" onerror="this.remove()">` : ''}<img class="gv-img" src="${esc(c.foto)}" alt="" onerror="this.parentNode.remove()"></div>` : '';
    // Noches sin show con la foto de Gonzalo o el micrófono, con los textos de los GC de Code 2 («Juegos interactivos ·
    // con Gonzalo de Santa María», «Desde las 22:00»)
    if (c && /\/foto\/juegos[._]/.test(c.foto || '') && !p.kind && !p.by) { p.kind = 'Juegos interactivos'; p.by = 'con Gonzalo de Santa María'; }
    if (c && /\/foto\/karaoke[._]/.test(c.foto || '') && !p.by) {
      const k = ((c.blocks || []).find((b) => /^\s*karaoke/i.test(b.label || '')) || {}).time;
      if (k) p.by = `Desde las ${k}`;
    }
    const name = p.name ? cap(p.name) : 'KRB Stage';
    return `<div class="lg-card lg-bottom lg-vivo ${cls}"><div class="lg-tag gv-tag">${logo}${fecha}</div>
      <div class="lg-main gv-main${foto ? ' gv-con-foto' : ''}"><div class="gv-txt">${gvFila(p, 'gv-fila')}<b class="gv-name" style="--n:${name.length}">${esc(name)}</b>${gvPor(p, 'gv-fila')}${p.by ? `<span class="gv-by">${esc(p.by)}</span>` : ''}</div>${foto}</div></div>`;
  };
  // El nombre va entero en una línea (nunca se corta): si no cabe junto a la foto, se achica la letra
  const gvFit = (root) => {
    const b = root && root.querySelector('.gv-name');
    const txt = root && root.querySelector('.gv-txt');
    if (!b || !txt) return;
    b.style.fontSize = '';
    b.style.letterSpacing = '';
    b.style.marginRight = '';
    // La línea del tipo y la del «por <intérprete>» (bajo el nombre) siempre en una sola línea cada una y con la misma letra
    // (consejo, 21 dic: nombres completos, nunca «…» ni dos líneas): si alguna no cabe, primero se junta el espaciado de las
    // letras (hasta .12em) y después se achica la letra de las dos
    const filas = [...root.querySelectorAll('.gv-fila')];
    filas.forEach((f) => { f.style.paddingLeft = ''; f.style.marginBottom = ''; }); // sin lo que puso ejeNombre: se mide de cero
    if (filas.length) {
      const ks = root.querySelectorAll('.gv-fila .gv-kind');
      ks.forEach((k) => { k.style.letterSpacing = ''; k.style.fontSize = ''; });
      const no = () => filas.some((f) => f.scrollWidth > f.clientWidth);
      if (no() && ks.length) {
        const fs0 = parseFloat(getComputedStyle(ks[0]).fontSize) || 20;
        const min = fs0 * (1.6 / 2.3); // la letra nunca baja de 1,6vh (consejo, 22 dic: el 60 % o más del original, 2,3vh)
        let ls = (parseFloat(getComputedStyle(ks[0]).letterSpacing) || 0) / fs0; // en em
        const pon = () => ks.forEach((k) => { k.style.letterSpacing = `${ls.toFixed(2)}em`; });
        while (no() && ls > 0.12) { ls = Math.max(0.12, ls - 0.02); pon(); }
        let fs = fs0;
        while (no() && fs > min) { fs = Math.max(min, fs - 0.5); ks.forEach((k) => { k.style.fontSize = `${fs}px`; }); }
        // con la letra en el mínimo, el espaciado de las letras hasta 0; cada línea sigue en una sola línea
        while (no() && ls > 0) { ls = Math.max(0, ls - 0.02); pon(); }
      }
    }
    let px = parseFloat(getComputedStyle(b).fontSize) || 40;
    while (txt.scrollWidth > txt.clientWidth + 1 && px > 10) { px -= 1; b.style.fontSize = `${px}px`; }
    // nombres cortos un poco más estirados (Cote, 14 dic: «Un poco. No mucho, pero para los que lo requieran. Por ejemplo,
    // Bee Gees»): hasta 10 letras se abren un poco; los largos quedan como están
    const largo = (b.textContent || '').trim().length;
    if (largo && largo <= 10) {
      b.style.letterSpacing = '.12em';
      b.style.marginRight = '-.12em'; // el espacio después de la última letra no cuenta: queda bien centrado
      if (txt.scrollWidth > txt.clientWidth + 1) { b.style.letterSpacing = ''; b.style.marginRight = ''; }
    }
    ejeNombre(txt);
  };
  // Reparte una lista en láminas de como mucho `per` filas, parejas (8 → 4 + 4; 9 con 7 → 5 + 4): «Próximos shows»
  // (Cote por Code 0, 22 dic: si no caben en una lámina, en varias, sin achicar la letra bajo el mínimo)
  const laminas = (list, per) => {
    const n = Math.ceil((list || []).length / per);
    if (!n) return [];
    const k = Math.ceil(list.length / n);
    const out = [];
    for (let i = 0; i < list.length; i += k) out.push(list.slice(i, i + k));
    return out;
  };
  window.gcVivo = { html: gvHTML, fit: gvFit, parts: gvParts, fila: gvFila, por: gvPor, eje: ejeNombre, principal: gvPrincipal, laminas };

  // Pantallas horizontales de los locales con «GC SHOW» (GC en vivo, 14 dic): la misma franja, de borde a borde, abajo, sobre
  // el fondo oscuro de la marca; la foto del artista grande al centro, parada sobre la franja «como que estuviera ahí», y el
  // logo de KRB Stage arriba a la derecha (Cote, 14 dic)
  // El haz de luz va a un costado de la persona: se centra la persona (lo opaco de la imagen), no la imagen con el haz
  const lhCentra = (img, box) => {
    try {
      const W = 120, H = 72, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      let tot = 0, sum = 0;
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 235) { tot++; sum += x; }
      if (!tot) return;
      const c = sum / tot / W;
      (box || img).style.transform = `translateX(${((0.5 - c) * img.clientWidth / ((box || img).clientWidth || 1) * 100).toFixed(1)}%)`;
    } catch (e) { /* sin lienzo: queda la imagen centrada */ }
  };
  views['light-h'] = async (local) => {
    const v = VENUES[local] ? local : 'kennedy';
    document.body.classList.add('full');
    app.innerHTML = `<div id="lh" class="th-${v}"><img class="lh-krb" src="/krb-stage.svg" alt=""><div class="lh-esc"></div><div id="lg" class="th-${v}"></div></div>`;
    let alive = true;
    let last = '';
    const tick = async () => {
      const c = await api('GET', `/api/light/cartelera?local=${v}`).catch(() => null);
      const box = $('#lh #lg');
      if (!alive || !c || !box) return;
      const sig = JSON.stringify([c.show, c.showSolo, c.hoy, c.foto, t2on()]);
      if (sig === last) return;
      last = sig;
      // con el diseño anterior (interruptor del Centro de control), la tarjeta del show de siempre
      box.innerHTML = t2on() ? gvHTML(c, v, 'lh-vivo') : `<div class="lg-card lg-bottom"><div class="lg-tag"><small>${esc(c.name)}</small><b>${c.show ? se('⭐ Show de hoy') : 'Esta noche'}</b></div><div class="lg-main"><b style="--n:${(c.show || 'KRB Stage').length}">${esc(c.show || 'KRB Stage')}</b></div></div>`;
      const esc2 = $('#lh .lh-esc');
      if (esc2) {
        const recorte = /\.(png|webp)(\?|$)/i.test(c.foto || '');
        esc2.innerHTML = t2on() && c.foto ? `<div class="lh-fig">${recorte ? `<img class="lh-haz" src="/gc-vivo/haz-${esc(v)}.png" alt="" onerror="this.remove()">` : ''}<img class="lh-art" src="${esc(c.foto)}" alt="" onerror="this.parentNode.remove()"></div>` : '';
        const art = esc2.querySelector('.lh-art');
        if (art) art.onload = () => lhCentra(art, art.parentNode);
      }
      gvFit(box);
      if (document.fonts) document.fonts.ready.then(() => gvFit(box));
    };
    await tick();
    const timer = setInterval(tick, 30000);
    const off = window.onAviso ? window.onAviso(tick) : () => {};
    return () => { alive = false; clearInterval(timer); off(); document.body.classList.remove('full'); };
  };

  // ---------- GC para OBS ----------
  const weekHTML = (c) => c.week.map((d) => `<div class="lg-day ${d.today ? 'today' : ''}"><b>${esc(dayName(d.day))} ${d.date}</b>
      ${d.show ? `<span class="lg-show">${se('⭐')} ${esc(d.show)}</span>` : ''}
      ${d.hours.length ? `<span class="lg-hours">${d.hours.map((h) => `${esc(h.time)} ${esc(h.label)}`).join(' · ')}</span>` : ''}</div>`).join('');
  // El fondo del local a pantalla completa, 1280×720 en OBS, llenando hasta los bordes (pedido de Cote, 27 nov). El tamaño va
  // escrito en el mismo video: aunque OBS se quede con una hoja de estilos anterior, el video no queda de su tamaño natural.
  // Además se agranda un 3 % (recorta un poco los bordes) y detrás va negro: en OBS quedaba una franja delgada arriba y
  // abajo por donde se veía la cámara (foto de Cote, 27 nov: «recortando si hace falta»).
  const FONDO_CSS = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100vw;height:100vh;min-width:100%;min-height:100%;margin:0;padding:0;border:0;object-fit:cover;background:#000;z-index:0;transform:scale(1.03);transform-origin:50% 50%';
  // Con sala de juegos abierta en el local, el QR es el de la sala de juegos toda la noche (Cote, 28 nov)
  const joinOf = (st) => (st && st.salaHoy ? `${window.pubBase()}#/jugar` : lightJoin(st.id));
  views['light-gc'] = async (venue) => {
    document.body.classList.add('obs', 'gc-screen');
    app.innerHTML = '<div id="lg"></div>';
    let shown = '';
    let sub = null; // la vista del karaoke, cuando está en pantalla
    let alive = true;
    const stopSub = () => { if (typeof sub === 'function') sub(); sub = null; };
    let seq = 0; // si dos lecturas se cruzan (la de cada 2,5 s y la del aviso inmediato), vale solo la última
    const tick = async () => {
      const n = ++seq;
      // Con local (#/light-gc/kennedy) muestra esa sala; sin local, la primera abierta
      const st = await api('GET', `/api/light${VENUES[venue] ? `?local=${venue}` : ''}`).catch(() => null);
      if (!alive || !st || n !== seq) return;
      // Día de juegos (pedido de Cote, 27 nov): con la sala de juegos de este local abierta, el GC Light muestra el GC de la
      // sala de juegos (#/escena: sus juegos, su karaoke y su QR) toda la noche; al cerrarse la sala vuelve al GC Light
      // Fondo horizontal fuera del horario del show (Kennedy, pedido de Cote, 27 nov): de 01:00 a 19:00 el GC Light muestra
      // el video de la pantalla horizontal del local; a las 19:00 vuelve solo al GC (el servidor decide la hora)
      if (st.fondo) {
        const k = `fondo:${st.fondo}`;
        if (shown !== k) { shown = k; stopSub(); document.body.classList.remove('gc-screen'); document.body.classList.add('lg-fondo-on'); document.documentElement.style.background = document.body.style.background = '#000'; app.innerHTML = `<video class="lg-fondo" src="${esc(st.fondo)}" style="${FONDO_CSS}" autoplay muted loop playsinline></video>`; }
        return;
      }
      if (shown.startsWith('fondo:')) { shown = ''; document.body.classList.remove('lg-fondo-on'); document.documentElement.style.background = document.body.style.background = ''; app.innerHTML = '<div id="lg"></div>'; }
      if (st.sala) {
        if (shown !== 'sala') { shown = 'sala'; stopSub(); document.body.classList.remove('gc-screen'); app.innerHTML = ''; sub = await views.escenaSala(); if (!alive) stopSub(); }
        return;
      }
      if (shown === 'sala') { shown = ''; stopSub(); app.innerHTML = '<div id="lg"></div>'; }
      const stage = st.open ? st.stage : 'none';
      let c = null;
      if (stage === 'show' || stage === 'cartelera' || stage === 'info') c = await api('GET', `/api/light/cartelera?local=${st.venue}`).catch(() => null);
      let k = null;
      if (stage === 'qr') k = await api('GET', `/api/karaoke?local=${st.venue}`).catch(() => null);
      // QR GRANDE según la instancia (Cote, 10 dic): con la sala de juegos del local y un juego en curso, invita al juego
      let j = null;
      if (stage === 'qr' && st.salaHoy) { j = await api('GET', '/api/carton').catch(() => null); if (!j || !j.juego || j.venue !== st.venue) j = null; }
      if (!alive || n !== seq) return;
      const sig = JSON.stringify([stage, st.id, st.venue, stage === 'custom' ? st.text : '', c && [c.show, c.current, c.next, c.week, c.blocks, c.month, c.foto, c.hoy], k && k.list.map((p) => [p.name, p.song]), stage === 'info' ? Math.floor(Date.now() / 9000) : 0, t2on(), stage === 'cartelera' ? st.fondoVideo || '' : '', st.salaHoy, j && [j.title, j.big, j.small]]); // t2on: al cambiar de diseño se vuelve a dibujar
      if (sig === shown) return;
      const wasKaraoke = shown.startsWith('["karaoke"') && shown.endsWith(`,${!!st.salaHoy}]`); // si cambia el QR (sala de juegos), se vuelve a armar
      shown = sig;
      if (stage === 'karaoke') {
        if (!wasKaraoke) { stopSub(); sub = await views.karaokeGC({ local: st.venue, join: joinOf(st), nextUp: '' }); }
        return;
      }
      stopSub();
      document.body.classList.add('obs', 'gc-screen'); // al salir del karaoke se quitan; el GC sigue transparente
      if (!$('#lg')) app.innerHTML = '<div id="lg"></div>';
      // Cartelera de la semana con el fondo del local detrás (pedido de Cote, 27 nov): el video horizontal del local
      const bgUrl = stage === 'cartelera' ? st.fondoVideo || '' : '';
      const bg = $('#lg-bg');
      if (bg && bg.getAttribute('src') !== bgUrl) bg.remove();
      if (bgUrl && !$('#lg-bg')) app.insertAdjacentHTML('afterbegin', `<video id="lg-bg" src="${esc(bgUrl)}" style="${FONDO_CSS}" autoplay muted loop playsinline></video>`);
      const box = $('#lg');
      box.className = `th-${st.venue || 'kennedy'}`;
      if (stage === 'custom') {
        // GC personalizable: el texto escrito en el panel, en la franja de abajo (corto: grande; largo: en líneas)
        const t = String(st.text || '');
        box.innerHTML = window.gcPer.card(st.venue, t); // lo que va entre comillas sale destacado (pedido de Cote, 22 nov)
      } else if (stage === 'show' && t2on()) {
        box.innerHTML = gvHTML(c, st.venue); // GC en vivo (14 dic)
        gvFit(box);
        if (document.fonts) document.fonts.ready.then(() => gvFit(box));
        const im = box.querySelector('.gv-img');
        if (im && !im.complete) im.addEventListener('load', () => gvFit(box), { once: true });
      } else if (stage === 'show') {
        box.innerHTML = `<div class="lg-card lg-bottom">
          <div class="lg-tag"><small>${esc(c ? c.name : '')}</small><b>${c && c.show ? se('⭐ Show de hoy') : 'Esta noche'}</b></div>
          <div class="lg-main">${c && c.show ? `<b style="--n:${c.show.length}">${esc(c.show)}</b>` : `<b style="--n:12">KRB Stage</b>`}
          ${c && c.next ? `<span>A continuación · <em>${esc(c.next.time)}</em> ${esc(c.next.fijo ? c.next.label : cap(c.next.label))}</span>` : ''}</div></div>`;
      } else if (stage === 'info') {
        // La información que va cambiando (pedido de Cote: lo que se ve por defecto en el GC), en una franja abajo para no
        // tapar la transmisión; cambia cada 9 segundos
        const cap = (t) => String(t || '').toLocaleLowerCase('es').replace(/(^|[\s:(«"-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('es')).replace(/ (Y|E|En|De|A|Con)(?= )/g, (m, w) => ` ${w.toLowerCase()}`).replace(/\bXl\b/g, 'XL'); // «y», «e», «en», «de», «a» y «con» en medio, en minúscula (diseñador, ronda 5); «XL» (Tobalaba)
        const slides = [];
        if (c && c.current) slides.push(['⏱️ Esta noche', `<b style="--n:${String(c.current.label).length}">${esc(c.current.fijo ? c.current.label : cap(c.current.label))}</b><span>Ahora · desde las <em>${esc(c.current.time)}</em></span>${c.next ? `<span>A continuación · <em>${esc(c.next.time)}</em> ${esc(c.next.fijo ? c.next.label : cap(c.next.label))}</span>` : ''}`]);
        else if (c && c.next) slides.push(['⏱️ Esta noche', `<b style="--n:${String(c.next.label).length}">${esc(c.next.fijo ? c.next.label : cap(c.next.label))}</b><span>Desde las <em>${esc(c.next.time)}</em></span>`]);
        if (c && c.show) slides.push(['⭐ Show de hoy', `<b style="--n:${String(c.show).length}">${esc(c.show)}</b>`]);
        if (c && c.blocks && c.blocks.length) slides.push(['🕗 Horarios de hoy', `<span class="lg-line">${c.blocks.map((b) => `<em>${esc(b.time)}</em> ${esc(b.fijo ? b.label : cap(b.label))}`).join(' · ')}</span>`]);
        // «Próximos shows» (Cote por Code 0, 22 dic; antes «Esta semana»): las próximas 2 semanas; de a 4 días por lámina
        const week = c && c.week ? c.week.filter((d) => d.show || (d.hours && d.hours.length)) : [];
        for (const w of laminas(week, 4)) slides.push(['📅 Próximos shows', `<span class="lg-line">${w.map((d) => `<em>${esc(dayName(d.day))} ${d.date}</em> ${esc(d.show ? cap(d.show) : gvPrincipal(d.hours).fijo ? gvPrincipal(d.hours).label : cap(gvPrincipal(d.hours).label))}`).join(' · ')}</span>`]);
        if (c && c.month && c.month.length) slides.push(['🗓️ Cartelera del mes', `<span class="lg-line">${c.month.slice(0, 4).map((d) => `<em>${esc(cap(d.day))}</em> ${esc(cap(d.show))}`).join(' · ')}</span>`]);
        if (!slides.length) slides.push(['🎶 Bienvenidos', '<b style="--n:10">KRB Stage</b><span>Música, shows y karaoke</span>']);
        const [title, main] = slides[Math.floor(Date.now() / 9000) % slides.length];
        if (title === '⭐ Show de hoy' && t2on()) {
          // El show de hoy, con el GC del show: el artista y su foto (Cote por Duet, 19 dic: «En la info general, cuando dice,
          // por ejemplo, el show de hoy, debería aparecer el GC con el artista, con la foto»), el mismo GC en vivo de «Show»
          box.innerHTML = gvHTML(c, st.venue);
          gvFit(box);
          if (document.fonts) document.fonts.ready.then(() => gvFit(box));
          const im = box.querySelector('.gv-img');
          if (im && !im.complete) im.addEventListener('load', () => gvFit(box), { once: true });
        } else {
          box.innerHTML = `<div class="lg-card lg-bottom lg-info">
          <div class="lg-tag"><small>${esc(c ? c.name : VENUES[st.venue] || '')}</small><b>${se(title)}</b></div>
          <div class="lg-main">${main}</div></div>`;
        }
      } else if (stage === 'cartelera') {
        box.innerHTML = `<div class="lg-card lg-week"><div class="lg-head"><small>${esc(c ? c.name : '')}</small><b>${se('📅 Cartelera de la semana')}</b></div>
          ${c && c.week.length ? weekHTML(c) : '<p class="lg-empty">Pronto la cartelera de la semana</p>'}</div>`;
      } else if (stage === 'qr' && j) {
        box.innerHTML = `<div class="lg-card lg-qr lg-qrjuego"><div class="lg-qrbox">${qr(joinOf(st))}<b>Escanea el código QR con tu celular</b><span>Pon tu nombre y apellido y participa</span></div>
          <div class="lg-list"><small>${se('🎮 Estamos jugando')}</small><div class="lg-juego"><b style="--n:${String(j.title || '').length}">${esc(j.title || '')}</b>${j.big ? `<p><span>${esc(j.small || '')}</span> <b>${esc(j.big)}</b></p>` : ''}</div></div></div>`;
      } else if (stage === 'qr') {
        const list = k ? k.list.slice(0, 6) : [];
        box.innerHTML = `<div class="lg-card lg-qr"><div class="lg-qrbox">${qr(joinOf(st))}<b>Escanea el código QR con tu celular</b><span>Pide tu canción de karaoke</span></div>
          <div class="lg-list"><small>${se('🎤 Próximos en cantar')}</small>${list.length ? list.map((p, i) => `<div><em>${i + 1}</em><p><b>${esc(p.name)}</b><span>${esc(p.song)}${p.artist ? ` · ${esc(p.artist)}` : ''}</span></p></div>`).join('') : '<p class="lg-empty">¡Sé el primero en pedir tu canción!</p>'}</div></div>`;
      } else box.innerHTML = '';
    };
    await tick();
    const timer = setInterval(tick, 2500);
    const offAviso = window.onAviso(tick); // el cambio de GC llega al instante
    return () => { alive = false; clearInterval(timer); offAviso(); stopSub(); document.body.classList.remove('obs', 'gc-screen', 'lg-fondo-on'); document.documentElement.style.background = document.body.style.background = ''; };
  };

  // ---------- Celular del público ----------
  views.l = async (id) => {
    const info = await api('GET', `/api/light/${encodeURIComponent(id || '')}`).catch(() => null);
    if (!info) { app.innerHTML = '<div class="panel"><h1>Esta sala ya terminó</h1><p class="muted">Pide al equipo el código QR de la sala de hoy.</p></div>'; return undefined; }
    // «Conectados» (pedido de Cote, 22 nov): mientras la sala light está abierta en el celular, avisa cada 45 s para
    // contarla (una marca al azar del navegador, sin datos personales; se corta sola al salir de esta pantalla)
    { const here = location.hash; const vid = window.vid();
      const ping = () => { if (location.hash !== here) return clearInterval(tPing); if (!document.hidden) fetch(`/api/web/viendo?que=light&local=${info.venue}&id=${vid}`).catch(() => {}); return undefined; };
      const tPing = setInterval(ping, 45000); setTimeout(ping, 1500); }
    const key = `light-${id}`;
    let me = null;
    try { me = JSON.parse(store.get(key) || 'null'); } catch { me = null; }
    if (me && me.token) me = await api('POST', `/api/light/${id}/join`, { token: me.token, vid: window.vid() }).catch(() => null);
    const priv = await window.privLine();
    const joinForm = () => {
      app.innerHTML = `<div class="panel"><h1 style="margin-top:0">${esc(info.title)}</h1><p class="muted">Entra con tu nombre para pedir canciones de karaoke y ver la cartelera.</p>
        <form id="lj" class="fields" style="grid-template-columns:1fr">
          <label class="f">Nombre<input type="text" name="name" maxlength="20" required autocomplete="given-name" autocapitalize="words"></label>
          <label class="f">Apellido<input type="text" name="surname" maxlength="25" required autocomplete="family-name" autocapitalize="words"></label>
          ${info.places.length ? `<label class="f">¿Dónde estás?<select name="place" required><option value="">Elige tu lugar</option>${info.places.map((x) => `<option>${esc(x)}</option>`).join('')}</select></label>` : ''}
          <button class="primary big">Entrar</button>${priv}</form></div><p class="lm-web">Ve los registros en vivo de esta y todas las noches en <a href="https://krbstage.cl" target="_blank" rel="noopener"><b>krbstage.cl</b></a></p>`;
      $('#lj').onsubmit = async (e) => {
        e.preventDefault();
        try { me = await api('POST', `/api/light/${id}/join`, { ...Object.fromEntries(new FormData(e.target)), vid: window.vid() }); store.set(key, JSON.stringify({ token: me.token })); main(); } catch (err) { fail(err); }
      };
    };
    let tab = 'karaoke';
    let timer = null;
    let shown = '';
    let sent = false;
    const main = () => {
      app.innerHTML = `<div class="panel lm"><h1 style="margin:0">${esc(info.title)}</h1><p class="muted small" style="margin:4px 0 0">Hola, <b>${esc(me.name)}</b></p>
        <div class="lm-tabs"><button data-tab="karaoke">🎤 Karaoke</button><button data-tab="cartelera">📅 Cartelera</button><button data-tab="redes">📸 Redes</button></div>
        <div id="lm-body"></div></div>
        ${window.krbKidsButton ? window.krbKidsButton() : '<a class="btn kids-entry" href="#/kids">🧸 <b>KRB Kids</b><span>Zona de niños</span></a>'}
        <p class="lm-web">Ve los registros en vivo de esta y todas las noches en <a href="https://krbstage.cl" target="_blank" rel="noopener"><b>krbstage.cl</b></a></p>`; // siempre al final (pedido de Cote, 21 nov)
      app.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; shown = ''; draw(); }; });
      draw();
      clearInterval(timer);
      timer = setInterval(draw, 4000);
    };
    const draw = async () => {
      app.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
      const body = $('#lm-body');
      if (!body) return;
      if (tab === 'redes') {
        if (shown === 'redes') return;
        shown = 'redes';
        body.innerHTML = info.insta ? `<div class="lm-insta"><p>Síguenos en Instagram</p><b>@${esc(info.insta)}</b>
          <a class="btn primary big" href="https://instagram.com/${encodeURIComponent(info.insta)}" target="_blank" rel="noopener">Abrir Instagram</a></div>` : '<p class="muted">Pronto.</p>';
        return;
      }
      if (tab === 'cartelera') {
        const c = await api('GET', `/api/light/cartelera?local=${info.venue}`).catch(() => null);
        if (!c || tab !== 'cartelera') return;
        const sig = JSON.stringify(['c', c.show, c.next, c.week]);
        if (sig === shown) return;
        shown = sig;
        body.innerHTML = `${c.show ? `<div class="lm-today"><small>⭐ Show de hoy</small><b>${esc(c.show)}</b></div>` : ''}
          ${c.next ? `<p class="lm-next">A continuación: <b>${esc(c.next.time)}</b> ${esc(c.next.fijo ? c.next.label : cap(c.next.label))}</p>` : ''}
          <h3>Próximos shows</h3>${c.week.length ? c.week.map((d) => `<div class="lm-day ${d.today ? 'today' : ''}"><b>${esc(dayName(d.day))} ${d.date}${d.today ? ' · hoy' : ''}</b>
            ${d.show ? `<span>⭐ ${esc(d.show)}</span>` : ''}${d.hours.map((h) => `<small>${esc(h.time)} ${esc(h.label)}</small>`).join('')}</div>`).join('') : '<p class="muted">Pronto los próximos shows.</p>'}`;
        return;
      }
      const k = await api('GET', `/api/karaoke?sid=${encodeURIComponent(id)}&token=${encodeURIComponent(me.token)}`).catch(() => null);
      if (!k || tab !== 'karaoke') return;
      const mine = k.me ? k.me.first : -1;
      const count = k.me ? k.me.count : 0;
      const max = k.me ? k.me.max : 2;
      if (sent && (count >= sent.until || Date.now() - sent.at > 25000)) sent = false;
      const sig = JSON.stringify(['k', k.list, mine, count, !!sent, k.phone, k.ask]);
      if (sig === shown) return;
      // Mientras la persona escribe su pedido no se redibuja (se perdería lo que está escribiendo)
      if (document.activeElement && body.contains(document.activeElement) && document.activeElement.form) return;
      shown = sig;
      const full = count >= max;
      const draft = $('#lm-body form') ? Object.fromEntries(new FormData($('#lm-body form'))) : {};
      body.innerHTML = `${mine === 0 ? '<div class="pkar-turn now">🎤 ¡Es tu turno! Te toca cantar</div>' : mine > 0 ? `<div class="pkar-turn">Estás en la lista: ${mine === 1 ? 'eres el siguiente' : `tienes ${mine} personas antes`}</div>` : ''}
        ${sent ? '<div class="pkar-turn">✔ Pedido enviado. Aparecerá en la lista en unos segundos.</div>' : ''}
        ${full ? `<p class="pkar-limit">Ya tienes ${max} canciones en la lista.<br><b>Priorizamos a quienes no han cantado:</b> cuando cantes una, podrás pedir otra.</p>` : ''}
        ${full || sent ? '' : !k.phone ? '<p class="pkar-qr">🎤 En este momento no se están recibiendo pedidos de karaoke.</p>' : `<form>
          <h3>${count ? 'Pide otra canción' : 'Inscribe tu canción'}</h3>
          <label class="f">Canción<input type="text" name="song" maxlength="80" required autocomplete="off" placeholder="Escribe y elige de la lista" value="${esc(draft.song || '')}"></label>
          <div class="sug" data-sug="song"></div>
          <label class="f">Artista<input type="text" name="artist" maxlength="60" required value="${esc(draft.artist || '')}"></label>
          <p class="muted small" style="margin:6px 0 0">Si alguien ya pidió tu canción, cantarás esta otra:</p>
          <label class="f">Canción de reemplazo<input type="text" name="altSong" maxlength="80" required autocomplete="off" placeholder="Escribe y elige de la lista" value="${esc(draft.altSong || '')}"></label>
          <div class="sug" data-sug="altSong"></div>
          <label class="f">Artista de reemplazo<input type="text" name="altArtist" maxlength="60" required value="${esc(draft.altArtist || '')}"></label>
          ${k.ask.choices.map((c) => `<label class="f">${esc(c.title)}<select name="ans-${c.id}" ${c.required ? 'required' : ''}><option value="">Elige una opción</option>${c.options.map((x) => `<option ${draft[`ans-${c.id}`] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`).join('')}
          <button class="primary big">🎤 Enviar mi pedido</button></form>`}
        <h3>Lista del karaoke</h3>${k.list.length ? k.list.map((p, i) => `<div class="kc-row ${i === 0 ? 'now' : ''}"><em>${i === 0 ? '🎤' : i + 1}</em><p><small>${i === 0 ? 'Ahora canta' : i === 1 ? 'Sigue' : ''}</small><b>${esc(p.name)}</b><span>${esc(p.song)}${p.artist ? ` · ${esc(p.artist)}` : ''}</span></p></div>`).join('') : '<p class="muted">Todavía no hay pedidos. ¡Sé el primero!</p>'}`;
      const form = $('#lm-body form');
      if (!form) return;
      if (typeof wireSongSearch === 'function') wireSongSearch(form);
      form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.disabled = true;
        const data = Object.fromEntries(new FormData(e.target));
        const answers = Object.fromEntries(Object.entries(data).filter(([x]) => x.startsWith('ans-')).map(([x, v]) => [x.slice(4), v]));
        try {
          await api('POST', '/api/karaoke/request', { sid: id, token: me.token, song: data.song, artist: data.artist, altSong: data.altSong, altArtist: data.altArtist, answers });
          sent = { at: Date.now(), until: count + 1 }; shown = ''; toast('¡Pedido enviado!'); draw();
        } catch (err) { fail(err); btn.disabled = false; }
      };
    };
    if (me && me.token) main(); else joinForm();
    return () => clearInterval(timer);
  };
})();

// Fondo vertical de la sala light (pedido de Cote), para las pantallas de pie de Kennedy y Frida cuando no hay juegos:
// arriba lo de esta noche; al medio, un recuadro que va cambiando solo (ahora y a continuación, horarios de hoy, la semana,
// la cartelera del mes y el karaoke cuando hay lista); abajo, grande, el QR para entrar a la sala light desde el celular.
(() => {
  const NAMES = { kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' };
  const DAYS = { LUNES: 'Lunes', MARTES: 'Martes', MIERCOLES: 'Miércoles', JUEVES: 'Jueves', VIERNES: 'Viernes', SABADO: 'Sábado', DOMINGO: 'Domingo' };
  const day = (d) => DAYS[String(d || '').toUpperCase()] || String(d || '');
  const cap = (t) => String(t || '').toLocaleLowerCase('es').replace(/(^|[\s:(«"-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('es')).replace(/ (Y|E|En|De|A|Con)(?= )/g, (m, w) => ` ${w.toLowerCase()}`).replace(/\bXl\b/g, 'XL'); // «y», «e», «en», «de», «a» y «con» en medio, en minúscula (diseñador, ronda 5); «XL» (Tobalaba)
  const SLIDE_MS = 9000;
  // Diseño nuevo (tema.js): los títulos de la pantalla van sin emojis; con el diseño anterior quedan como siempre
  const se = (s) => (window.sinEmoji ? window.sinEmoji(s) : s);
  // Shows con el artista entre paréntesis (ej. «ESPECIAL MÉXICO (VERÓNICA YAÑEZ)»): el título arriba y, abajo, «por» y el
  // nombre del artista en grande y en color (pedido de Cote)
  const showHtml = (t) => {
    const m = String(t || '').match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    return m ? `<span class="lv-sh">${esc(cap(m[1]))}</span><span class="lv-by"><small>por</small> ${esc(cap(m[2]))}</span>` : `<span class="lv-sh">${esc(cap(t))}</span>`;
  };
  // Pedido de Cote (21 nov): en la pantalla vertical de Kennedy el QR es solo para pedir canciones. Se ve solo con los botones
  // del karaoke de la sala light (Karaoke: #/light-v/<local>/karaoke, y QR grande y lista: /qr); con los demás botones
  // (Información que va cambiando, Show, Cartelera, Nada) no hay QR. (La frase de krbstage.cl va en el celular, no aquí.)
  const QR_ONLY_KAR = { kennedy: true };
  // Medidas de los GC chicos de «Próximos shows» (consejo, ronda 5: #/light-v y pv.html son la misma pieza; aquí y en FILA de
  // pv.html, con los mismos valores). En «vh» del alto de la pantalla: alto de fila entre el piso y max (pisoQr: de pie con el
  // QR abajo), espacio entre filas, ancho de la fecha y de la foto (v: de pie, h: horizontal) y margen interior; nombre, fecha y
  // etiqueta como fracción del alto de la fila, con su tope; etiqMin en % del lado corto (1,5 → 16 px a 1080)
  const FILA = { porLamina: 7, max: 15, piso: 8.6, pisoQr: 6.2, gap: 0.6, pad: 0.7, diaAncho: { v: 11, h: 14 }, fotoAncho: { v: 10.5, h: 13 }, nombre: 0.5, nombre3: 0.36, nombreMax: 5.6, dia: 0.4, diaMax: 2.7, etiq: 0.22, etiqMax: 2.2, etiqMin: 1.5 };
  // Un día como GC chico (Cote, 14 dic): la fecha en la etiqueta del color del local; «Tributo a / Doble de», el nombre y el
  // artista como en el GC en vivo; a la derecha la miniatura del show con su haz (la misma foto del GC; sin foto, sin panel)
  const lvGc = (d, fecha, on, ven) => {
    const p = window.gcVivo.parts(d.solo || d.show || '');
    const h0 = window.gcVivo.principal(d.hours); // sin show: la actividad principal, nunca «Música»
    const fijo = !p.name && !!h0.fijo; // etiqueta de la tabla de Cote: tal cual, sin cap()
    if (!p.name) p.name = h0.label || '';
    if (/\/foto\/juegos[._]/.test(d.foto || '') && !p.kind && !p.por) { p.kind = 'Juegos interactivos'; p.por = 'con Gonzalo de Santa María'; } // como las demás filas: el tipo arriba y «con Gonzalo…» bajo el nombre, en el lugar del «por» (Cote, 22 dic)
    const recorte = /\.(png|webp)(\?|$)/i.test(d.foto || '');
    const foto = d.foto ? `<span class="lvg-foto">${recorte ? `<img class="lvg-haz" src="/gc-vivo/haz-${esc(ven)}.png" alt="" onerror="this.remove()">` : ''}<img class="lvg-img" src="${esc(d.foto)}" alt="" onerror="this.parentNode.parentNode.classList.remove('lvg-con-foto');this.parentNode.remove()"></span>` : '';
    return `<li class="lvg${on ? ' on' : ''}${foto ? ' lvg-con-foto' : ''}"><em class="lvg-dia">${esc(fecha).replace(/ (\d+)$/, '<br>$1')}</em><span class="lvg-txt">${window.gcVivo.fila(p, 'lvg-fila')}<b>${esc(fijo ? p.name : cap(p.name))}</b>${window.gcVivo.por(p, 'lvg-fila')}${p.by ? `<i>${esc(p.by)}</i>` : ''}</span>${foto}</li>`;
  };
  views['light-v'] = async (local) => {
    const v = NAMES[local] ? local : 'kennedy';
    // #/light-v/<local>/qr: QR grande con los próximos en cantar · #/light-v/<local>/show: el show y lo de esta noche
    // · #/light-v/<local>/karaoke: la información que va cambiando, con el QR para pedir canciones
    const mine = location.hash; // si mientras carga se cambia de botón (otra dirección), esta vista ya no pinta nada
    const focus = (location.hash.split('/')[3] || '').replace(/[^a-z]/g, '');
    const karOnly = !!QR_ONLY_KAR[v];
    const withQr = !karOnly || focus === 'karaoke' || focus === 'qr';
    document.body.classList.add('full');
    app.innerHTML = `<div id="lv" class="th-${v}${focus === 'qr' ? ' lv-qrmode' : ''}${withQr ? '' : ' lv-noqr'}"><header class="lv-top"><small>Esta noche en</small><b>${esc(NAMES[v])}</b><span class="lv-show" hidden></span></header>
      <section class="lv-card"><div class="lv-slide"></div><div class="lv-dots"></div></section>
      <footer class="lv-qr"><div class="lv-qrbox"></div><div class="lv-qrtext"><b>Escanea el código QR con tu celular</b><span>Pide tu canción de karaoke y espera tu turno</span></div></footer></div>`;
    let alive = true;
    let cart = null;
    let kar = null;
    let idx = 0;
    let flyers = []; // flyers del Instagram del local (pedido de Cote, 21 nov): pasan en el mismo recuadro, solo en la pantalla vertical
    // El QR lleva a la sala light de este mismo local (en Tobalaba también: antes llevaba a la sala de juegos abierta,
    // que podía ser de otro local)
    let joinUrl = '';
    const light = await api('GET', `/api/light?local=${v}`).catch(() => null);
    if (location.hash !== mine) return () => {};
    if (light && light.id) { joinUrl = light.salaHoy ? `${window.pubBase()}#/jugar` : `${window.pubBase()}#/l/${light.id}`; $('.lv-qrbox').innerHTML = qr(joinUrl); } // con sala de juegos: su QR (Cote, 28 nov)
    // Qué recuadros hay para mostrar (solo los que tienen algo)
    const slides = () => {
      const out = [];
      if (focus === 'qr') {
        const list = (kar && kar.list) || [];
        return [`<h2>📱 Escanea el código QR con tu celular</h2><div class="lv-bigqr">${joinUrl ? qr(joinUrl) : ''}</div><p class="lv-bigqr-text">Pide tu canción de karaoke y espera tu turno</p>
          ${list.length ? `<h2>🎤 Próximos en cantar</h2><ol class="lv-list">${list.slice(0, 4).map((p) => `<li><b>${esc(p.name)}</b><span>${esc(p.song)}</span></li>`).join('')}</ol>` : ''}`];
      }
      if (kar && kar.list && kar.list.length) {
        const [a, ...rest] = kar.list;
        out.push(`<h2>🎤 Karaoke</h2><div class="lv-now"><small>Ahora canta</small><b>${esc(a.name)}</b><span>${esc(a.song)}${a.artist ? ` · ${esc(a.artist)}` : ''}</span></div>
          ${rest.length ? `<ol class="lv-list" start="2">${rest.slice(0, 2).map((p) => `<li><b>${esc(p.name)}</b><span>${esc(p.song)}</span></li>`).join('')}</ol>` : ''}`);
      }
      if (cart && (cart.current || cart.next)) {
        out.push(`<h2>⏱️ Esta noche</h2>${cart.current ? `<div class="lv-now"><small>Ahora</small><b>${esc(cart.current.fijo ? cart.current.label : cap(cart.current.label))}</b><span>desde las ${esc(cart.current.time)}</span></div>` : ''}
          ${cart.next ? `<div class="lv-now lv-next"><small>A continuación</small><b>${esc(cart.next.fijo ? cart.next.label : cap(cart.next.label))}</b><span>a las ${esc(cart.next.time)}</span></div>` : ''}`);
      }
      // Si hoy no hay actividades, los horarios del próximo día que tenga (ej. el viernes en Tobalaba)
      const nextDay = cart && !(cart.blocks || []).length && (cart.week || []).find((d) => !d.today && d.hours && d.hours.length);
      if (nextDay) out.push(`<h2>🕗 ${esc(day(nextDay.day))} ${nextDay.date}</h2>${nextDay.show ? `<div class="lv-now lv-next"><small>Show</small><b>${showHtml(nextDay.show)}</b></div>` : ''}<ul class="lv-hours">${nextDay.hours.map((b) => `<li><em>${esc(b.time)}</em><b>${esc(b.fijo ? b.label : cap(b.label))}</b></li>`).join('')}</ul>`);
      if (cart && cart.blocks && cart.blocks.length) out.push(`<h2>🕗 Horarios de hoy</h2><ul class="lv-hours">${cart.blocks.map((b) => `<li class="${cart.current && cart.current.time === b.time ? 'on' : ''}"><em>${esc(b.time)}</em><b>${esc(b.fijo ? b.label : cap(b.label))}</b></li>`).join('')}</ul>`);
      // Con el diseño nuevo, la semana y la cartelera del mes van como una suma de GC: cada día es un GC chico con su
      // miniatura y el color del local (Cote, 14 dic: «debería aparecer como el GC… con la miniatura, ponerle más color» y
      // «la cartelera del mes tiene que verse como una suma de GC»)
      const gcs = document.documentElement.classList.contains('t2') && window.gcVivo;
      // «Próximos shows» (Cote por Code 0, 22 dic; antes «Esta semana»): las próximas 2 semanas; si son más de FILA.porLamina
      // días, en varias láminas (con los puntitos), nunca con la letra bajo el mínimo
      for (const w of (cart && cart.week ? window.gcVivo.laminas(cart.week, FILA.porLamina) : [])) {
        out.push(gcs ? `<h2>📅 Próximos shows</h2><ul class="lvg-list">${w.map((d) => lvGc(d, `${day(d.day)} ${d.date}`, d.today, v)).join('')}</ul>`
          : `<h2>📅 Próximos shows</h2><ul class="lv-week">${w.map((d) => `<li class="${d.today ? 'on' : ''}"><em>${esc(day(d.day))} ${d.date}</em><b>${d.show ? showHtml(d.show) : esc(window.gcVivo.principal(d.hours).fijo ? window.gcVivo.principal(d.hours).label : cap(window.gcVivo.principal(d.hours).label))}</b></li>`).join('')}</ul>`);
      }
      if (cart && cart.month && cart.month.length) out.push(gcs ? `<h2>🗓️ Cartelera del mes</h2><ul class="lvg-list">${cart.month.slice(0, 6).map((d) => lvGc(d, cap(d.day), false, v)).join('')}</ul>`
        : `<h2>🗓️ Cartelera del mes</h2><ul class="lv-week">${cart.month.slice(0, 6).map((d) => `<li><em>${esc(cap(d.day))}</em><b>${showHtml(d.show)}</b></li>`).join('')}</ul>`);
      if (focus === 'show') {
        const keep = out.filter((x) => x.startsWith('<h2>⏱️') || x.startsWith('<h2>🕗'));
        if (cart && cart.show) keep.unshift(`<h2>⭐ El show de esta noche</h2><div class="lv-now"><b>${showHtml(cart.show)}</b></div>`);
        if (keep.length) return keep;
      }
      if (!out.length) out.push('<h2>🎶 Bienvenidos</h2><div class="lv-now"><b>KRB Stage</b><span>Música, shows y karaoke</span></div>');
      return out;
    };
    // Si el texto completo no cabe en el recuadro, se achica todo el recuadro (nunca se corta)
    // «Tipo ──── por <intérprete>» de cada GC chico en una sola línea (consejo, 21 dic) y con un solo tamaño en toda la lista
    // (consejo, 22 dic): si alguna no cabe, se junta el espaciado de las letras de todas (hasta .08em), después se achica la
    // letra de todas, nunca bajo el 60 % del original (1,4vh → ~16 px en la vertical), y al final el espaciado hasta 0
    // Consejo, ronda 5 (22 dic): la lista de «Próximos shows» llena el alto que queda entre la cabecera y el pie, sin huecos:
    // cada fila crece hasta FILA.max; FILA.pisoQr es solo el piso con el QR abajo (Frida). El nombre, la fecha y la etiqueta
    // siguen el alto real de la fila. Todas las medidas de los GC chicos están en FILA (las mismas de pv.html)
    const etiqMin = () => FILA.etiqMin * Math.min(innerWidth, innerHeight) / 100;
    const filas = () => {
      const slide = $('.lv-slide');
      const ul = slide && slide.querySelector('.lvg-list');
      if (slide) slide.classList.toggle('lv-lista', !!ul);
      if (!ul || !ul.children.length) return;
      const vh = innerHeight / 100;
      const o = innerHeight > innerWidth ? 'v' : 'h';
      const lis = [...ul.children];
      const h2 = slide.querySelector('h2');
      const gap = FILA.gap * vh;
      const piso = (o === 'v' && withQr ? FILA.pisoQr : FILA.piso) * vh;
      const avail = slide.clientHeight - (h2 ? h2.offsetHeight + (parseFloat(getComputedStyle(slide).rowGap) || 0) : 0);
      const alto = Math.min(FILA.max * vh, Math.max(piso, (avail - gap * (lis.length - 1)) / lis.length));
      ul.style.gap = `${gap}px`;
      const fotoW = FILA.fotoAncho[o] * vh;
      const pad = FILA.pad * vh;
      for (const li of lis) {
        li.style.minHeight = '0'; li.style.height = `${alto}px`;
        const dia = li.querySelector('.lvg-dia');
        if (dia) { dia.style.width = `${FILA.diaAncho[o] * vh}px`; dia.style.fontSize = `${Math.min(alto * FILA.dia, FILA.diaMax * vh)}px`; }
        const foto = li.querySelector('.lvg-foto');
        if (foto) foto.style.width = `${fotoW}px`;
        const txt = li.querySelector('.lvg-txt');
        if (txt) { txt.style.paddingLeft = `${pad}px`; txt.style.paddingRight = `${foto ? pad : pad + fotoW}px`; txt.style.paddingTop = `${pad}px`; txt.style.paddingBottom = `${pad}px`; }
        const b = li.querySelector('.lvg-txt b');
        const tercera = li.querySelector('.lvg-txt i'); // «con <animador>»: el nombre deja lugar a la tercera línea
        const etq = Math.max(etiqMin(), Math.min(alto * FILA.etiq, FILA.etiqMax * vh));
        const tres = tercera || li.querySelector('.gv-porl'); // con el «por» bajo el nombre la fila lleva tres líneas
        if (b) { b.style.fontSize = `${Math.min(alto * (tres ? FILA.nombre3 : FILA.nombre), FILA.nombreMax * vh)}px`; b.dataset.base = b.style.fontSize; }
        // la tercera línea va del mismo tamaño y espaciado que la etiqueta de arriba y dentro de la columna del texto, sin que la
        // tape la foto ni el recuadro del día (diseñador, consejo ronda 6; como en pv.html): fitFilas la achica junto con las etiquetas
        if (tercera) { tercera.style.fontSize = `${etq}px`; tercera.style.whiteSpace = 'nowrap'; tercera.style.letterSpacing = ''; tercera.style.display = 'block'; tercera.style.maxWidth = '100%'; }
        li.querySelectorAll('.lvg-fila small').forEach((k) => { k.style.letterSpacing = ''; k.style.fontSize = `${etq}px`; });
      }
    };
    // «Tipo ──── por <intérprete>» en una línea y con un solo tamaño en toda la lista: primero se junta el espaciado (hasta
    // .08em); si sigue sin caber, la letra va de una vez al tamaño que cabe (regla de tres con lo que sobra; investigador del
    // consejo, ronda 5) y luego uno o dos pasos finos; nunca bajo el mínimo; al final el espaciado hasta 0
    const fitFilas = () => {
      const fs = [...document.querySelectorAll('#lv .lvg-fila')];
      fs.forEach((f) => { f.classList.remove('dos'); f.style.paddingLeft = ''; f.style.marginBottom = ''; }); // sin lo que puso ejeNombre: se mide de cero
      const ks = [];
      fs.forEach((f) => ks.push(...f.querySelectorAll('small')));
      const ts = [...document.querySelectorAll('#lv .lvg-txt i')]; // «con <animador>»: mismo tamaño que las etiquetas
      ks.push(...ts);
      const no = () => fs.some((f) => f.scrollWidth > f.clientWidth) || ts.some((t) => t.scrollWidth > t.clientWidth + 1);
      if (!ks.length) return;
      const px0 = parseFloat(getComputedStyle(ks[0]).fontSize) || 14;
      const min = Math.min(px0, etiqMin());
      let px = px0;
      let ls = (parseFloat(getComputedStyle(ks[0]).letterSpacing) || 0) / px0;
      const pon = () => { ks.forEach((k) => { k.style.letterSpacing = `${ls.toFixed(2)}em`; k.style.fontSize = `${px.toFixed(2)}px`; }); };
      pon();
      if (!no()) return;
      if (ls > 0.08) { ls = 0.08; pon(); }
      if (no()) { px = Math.max(min, px * Math.min(...fs.map((f) => f.clientWidth / (f.scrollWidth || 1)))); pon(); }
      for (let i = 0; i < 2 && no() && px > min; i++) { px = Math.max(min, px - 0.5); pon(); }
      if (no()) { ls = 0; pon(); }
      // Con un intérprete muy largo que ni así cabe a la letra mínima, el «por» baja a una segunda línea, entero (nunca cortado;
      // consejero de sistemas, ronda 5) y el nombre de esa fila se achica para dejarle lugar
      // La fila de HOY nunca se parte (diseñador, consejo ronda 7: «lo de hoy es lo que más se ve»): su etiqueta queda en una
      // línea, achicando solo esa fila lo justo, y su nombre no se achica
      fs.filter((f) => f.scrollWidth > f.clientWidth && f.closest('.lvg.on')).forEach((f) => {
        // primero se cierra el espaciado de las letras; si no basta, se achica la letra (consejo ronda 8)
        const sm = [...f.querySelectorAll('small')];
        const pone = (x) => { sm.forEach((k) => { k.style.letterSpacing = '0em'; k.style.fontSize = `${x.toFixed(2)}px`; }); };
        let x = px; pone(x);
        if (f.scrollWidth > f.clientWidth) { x = Math.max(6, x * f.clientWidth / f.scrollWidth); pone(x); }
        for (let i = 0; i < 60 && f.scrollWidth > f.clientWidth && x > 6; i++) { x -= 0.25; pone(x); }
      });
      fs.filter((f) => f.scrollWidth > f.clientWidth).forEach((f) => {
        f.classList.add('dos');
        const b = f.parentNode.querySelector('b');
        if (b) b.style.fontSize = `${(parseFloat(getComputedStyle(b).fontSize) * 0.72).toFixed(1)}px`;
      });
    };
    // El nombre grande de cada GC chico en una sola línea (consejo, 22 dic): si no cabe, su letra va de una vez al tamaño que
    // cabe (regla de tres) y uno o dos pasos de 1 px
    const fitNombres = () => {
      for (const b of document.querySelectorAll('#lv .lvg-txt b')) {
        let px = parseFloat(getComputedStyle(b).fontSize) || 30;
        if (b.scrollWidth > b.clientWidth + 1) { px = Math.max(10, Math.floor(px * b.clientWidth / b.scrollWidth)); b.style.fontSize = `${px}px`; }
        for (let i = 0; i < 2 && b.scrollWidth > b.clientWidth + 1 && px > 10; i++) { px -= 1; b.style.fontSize = `${px}px`; }
      }
      // Todos los nombres de la lista con UN solo tamaño (diseñador, consejo ronda 8: iban de 60 a 87 px): el tope común es el
      // del nombre que menos cabe; ninguno crece por ser corto. Solo un nombre que ni a 0,55 del tamaño de la fila cabe queda
      // más chico que los demás; un «por» que bajó a dos líneas no fija el tope
      const bs = [...document.querySelectorAll('#lv .lvg-txt b')];
      if (!bs.length) return;
      const t = bs.map((b) => parseFloat(getComputedStyle(b).fontSize) || 0);
      const base = Math.max(...bs.map((b, i) => parseFloat(b.dataset.base || '') || t[i]));
      const cand = t.filter((v, i) => v >= base * 0.55 && !bs[i].parentNode.querySelector('.lvg-fila.dos'));
      if (!cand.length) return;
      const tope = Math.min(...cand);
      bs.forEach((b, i) => { if (t[i] > tope) b.style.fontSize = `${tope}px`; });
    };
    // Con la pantalla acostada, el recuadro del QR termina a la altura de la última fila de la lista (diseñador, consejo
    // ronda 7; como qrAlto en pv.html)
    const qrAlto = () => {
      const q = $('.lv-qr'); if (!q) return;
      q.style.height = ''; q.style.alignSelf = '';
      const lis = document.querySelectorAll('#lv .lvg-list > .lvg');
      if (innerHeight > innerWidth || !lis.length || !q.offsetHeight) return;
      const fin = lis[lis.length - 1].getBoundingClientRect().bottom; const r = q.getBoundingClientRect();
      if (fin > r.top + 40 && fin < r.bottom) { q.style.alignSelf = 'start'; q.style.height = `${(fin - r.top).toFixed(1)}px`; }
    };
    const fit = () => {
      const slide = $('.lv-slide');
      if (!slide) return;
      slide.style.zoom = 1;
      const q0 = $('.lv-qr'); if (q0) { q0.style.height = ''; q0.style.alignSelf = ''; }
      filas();
      fitFilas();
      fitNombres();
      document.querySelectorAll('#lv .lvg-txt').forEach(window.gcVivo.eje); // tipo y «por» desde la primera letra del nombre, a la misma distancia
      // la lista de GC chicos corta lo que sobra (overflow: hidden): también cuenta si no cabe (si no, la última fila quedaba cortada)
      const no = () => slide.scrollHeight > slide.clientHeight + 1 || [...slide.querySelectorAll('.lvg-list')].some((l) => l.scrollHeight > l.clientHeight + 1);
      for (let z = 0.95; z > 0.5 && no(); z -= 0.05) slide.style.zoom = z.toFixed(2);
      qrAlto();
    };
    // El nombre del local (ej. «Mercado Kennedy») va entero en una línea: si no cabe, se achica la letra
    const fitTop = () => {
      const b = $('.lv-top b');
      if (!b) return;
      b.style.fontSize = ''; b.style.whiteSpace = 'nowrap';
      let px = parseFloat(getComputedStyle(b).fontSize) || 40;
      while (b.scrollWidth > b.clientWidth + 1 && px > 12) { px -= 1; b.style.fontSize = `${px}px`; }
      // el show de hoy («⭐ Tributo a … por …») también en una sola línea (consejo, 21 dic): si no cabe, se achica la letra
      const s = $('.lv-show');
      if (!s || s.hidden) return;
      s.style.fontSize = '';
      let sx = parseFloat(getComputedStyle(s).fontSize) || 30;
      while (s.scrollWidth > s.clientWidth + 1 && sx > 8) { sx -= 0.5; s.style.fontSize = `${sx}px`; }
    };
    fitTop();
    const alCambiarTamano = () => { fitTop(); if (!$('#lv.lv-fly')) fit(); }; // también las filas y los nombres (investigador, ronda 5)
    window.addEventListener('resize', alCambiarTamano);
    if (document.fonts) document.fonts.ready.then(() => { fit(); fitTop(); });
    const paint = () => {
      if (!alive || !$('#lv') || location.hash !== mine) return;
      const all = slides();
      // Al final de cada vuelta pasan todos los flyers, uno tras otro (solo con la pantalla de pie; Cote, 14 dic: «debería
      // verse un flyer tras otro»; antes pasaba uno solo por vuelta)
      if (focus !== 'qr' && innerHeight > innerWidth) for (const f of flyers) all.push(`<div class="lv-flyer"><img alt="" src="${esc(f.url)}"></div>`);
      const at = idx % all.length;
      const slide = $('.lv-slide');
      slide.style.zoom = 1;
      slide.innerHTML = all[at].replace(/<h2>([^<]*)<\/h2>/g, (m, t) => `<h2>${se(t)}</h2>`);
      const fly = slide.querySelector('.lv-flyer img');
      // Flyer grande (pedido de Cote, 14 dic: «poner los flyers más grandes»): mientras pasa el flyer se quita el título de
      // arriba y los puntitos, y el flyer ocupa todo el ancho; si es una historia (alto, 9:16), va a pantalla completa con el
      // QR chico en la esquina (donde hay QR)
      const lv = $('#lv');
      lv.classList.toggle('lv-fly', !!fly);
      lv.classList.remove('lv-fly-alto'); document.body.classList.remove('lv-alto');
      if (fly) {
        { const q = $('.lv-qr'); if (q) { q.style.height = ''; q.style.alignSelf = ''; } } // el QR vuelve a su alto normal con el flyer
        fly.style.maxHeight = `${Math.floor(slide.clientHeight)}px`;
        const tall = () => { if (fly.naturalWidth && fly.naturalHeight / fly.naturalWidth >= 1.5 && fly.isConnected) { lv.classList.add('lv-fly-alto'); document.body.classList.add('lv-alto'); } };
        if (fly.complete) tall(); else fly.onload = tall;
        fly.onerror = () => { const bad = fly.getAttribute('src'); flyers = flyers.filter((f) => f.url !== bad); idx++; paint(); }; // un flyer que no carga se salta
      } else { fit(); setTimeout(fit, 400); } // otra vez cuando ya cargaron las letras
      $('.lv-dots').innerHTML = all.length > 1 ? all.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('') : '';
      const show = $('.lv-show');
      show.hidden = !(cart && cart.show);
      if (cart && cart.show) show.innerHTML = `${se('⭐')} ${showHtml(cart.show)}`;
      fitTop();
    };
    const loadCart = async () => { const c = await api('GET', `/api/light/cartelera?local=${v}`).catch(() => null); if (c) cart = c; };
    const loadKar = async () => { const k = await api('GET', `/api/karaoke?local=${v}`).catch(() => null); if (k) kar = k; };
    // Primero las historias de los shows de hoy y los próximos días (a pantalla completa; Cote, 14 dic); si no hay, los flyers del Instagram
    const loadFly = async () => {
      const h = await api('GET', `/api/historias?local=${v}`).catch(() => null);
      if (h && h.historias && h.historias.length) { flyers = h.historias; return; }
      const r = await api('GET', `/api/web/flyers?local=${v}`).catch(() => null); if (r && r.flyers) flyers = r.flyers;
    };
    loadFly(); // sin esperar: si Instagram demora, la pantalla parte igual
    const tFly = setInterval(loadFly, 10 * 60000);
    await Promise.all([loadCart(), loadKar()]);
    if (location.hash !== mine) { window.removeEventListener('resize', alCambiarTamano); clearInterval(tFly); return () => {}; }
    paint();
    const tSlide = setInterval(() => { idx++; paint(); }, SLIDE_MS);
    const tCart = setInterval(loadCart, 60000);
    // con el aviso del servidor (la GLOSA recién releída) la cartelera se pide al tiro (Cote, 13 dic)
    const offAv = window.onAviso ? window.onAviso(loadCart) : () => {};
    const tKar = setInterval(loadKar, 5000);
    return () => { alive = false; offAv(); clearInterval(tSlide); clearInterval(tCart); clearInterval(tKar); clearInterval(tFly); window.removeEventListener('resize', alCambiarTamano); document.body.classList.remove('full', 'lv-alto'); };
  };
})();
