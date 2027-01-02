/* global app, $, esc, api, qr, joinUrl, agendaState */
// Lotería Enchilada, sala mexicana (orden aprobada por Cote el 2 ene, lámina por lámina, y el video aprobado): piezas del
// tablero y del GC que solo se usan con «Temática mexicana». Sin la sala mexicana nada de esto se llama.
// - mxReloj(): la hora real arriba a la izquierda del GC y, cada cierto rato, «A continuación» (la programación del local; si no
//   hay nada anunciado, «Karaoke · 22:00», como dice la orden).
// - mxJuegosGC(): los cinco juegos en dos líneas (Lotería, Corona, Hora de la Verdad / Objeto, Festival), sin karaoke.
// - mxSalaTablero(): la sala de juegos del tablero: «Escanea el código QR, pon tu nombre, apellido y participa», el QR con borde
//   fucsia, los cinco juegos parejos y abajo «N participantes conectados» con el número real.
// - mxLlena(el): las letras llenan todo el ancho de su caja (se separan; si no caben, se achican; nunca se cortan).
// - mxFuegos(canvas): fuegos artificiales a velocidad normal (segundos reales, no cuadros), detrás del GC.
(() => {
  const hora = () => { try { return new Date().toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } };
  const sigue = () => {
    const a = typeof agendaState !== 'undefined' ? agendaState : null;
    if (a && a.next && a.next.label) return { t: a.next.time || '', l: a.next.label };
    return { t: '22:00', l: 'Karaoke' };
  };
  window.mxReloj = () => { const n = sigue(); return `<div class="mx-reloj"><b class="mx-hora">${hora()}</b><span class="mx-ac"><small>A continuación</small> <em>${esc(n.l)}</em> <i>${esc(n.t)}</i></span></div>`; };
  setInterval(() => {
    const els = document.querySelectorAll('.mx-reloj');
    if (!els.length) return;
    const h = hora(); const n = sigue();
    Array.prototype.forEach.call(els, (el) => {
      const b = el.querySelector('.mx-hora'); if (b && b.textContent !== h) b.textContent = h;
      const em = el.querySelector('.mx-ac em'); const i = el.querySelector('.mx-ac i');
      if (em && em.textContent !== n.l) em.textContent = n.l;
      if (i && i.textContent !== n.t) i.textContent = n.t;
    });
  }, 5000);

  const sinKaraoke = () => (window.SALA_JUEGOS_MX || []).filter((j) => !/karaoke/i.test(j));
  const color = (j) => (/loter/i.test(j) ? 'fu' : /objeto/i.test(j) ? 've' : /corona/i.test(j) ? 'am' : /festival/i.test(j) ? 'fu' : 'tu');
  const span = (j) => `<span class="mxj-${color(j)}">${esc(j)}</span>`;
  window.mxJuegosGC = () => {
    const js = sinKaraoke();
    const uno = js.filter((j) => /loter|corona|verdad/i.test(j));
    const dos = js.filter((j) => !/loter|corona|verdad/i.test(j));
    return `<div class="si-games si-g1">${uno.map(span).join('')}</div><div class="si-games si-g2">${dos.map(span).join('')}</div>`;
  };

  window.mxSalaTablero = async () => {
    app.innerHTML = `<div id="fb" class="mxs"><div class="mxs-l"><p class="mxs-kick">Escanea el código QR<br><em class="mxs-big">pon tu nombre,</em><br>apellido y <em>participa</em></p><div class="mxs-qr">${qr(joinUrl())}</div></div>
      <div class="mxs-r"><p class="mxs-inv">Te invitamos a participar en la</p><b class="mxs-t">Sala de juegos</b><div class="mxs-games">${sinKaraoke().map(span).join('')}</div></div>
      <div class="mxs-n"><b class="mxs-nn">0</b> <span>participantes conectados</span></div></div>`;
    let vivo = true;
    const cuenta = async () => {
      const s = ((await api('GET', '/api/current').catch(() => ({}))).sessions || [])[0];
      if (!vivo || !s) return;
      const st = await api('GET', `/api/sessions/${s.id}/state`).catch(() => null);
      const b = $('#fb.mxs .mxs-nn');
      if (!vivo || !st || !b) return;
      const n = st.players || 0;
      b.textContent = String(n);
      const t = $('#fb.mxs .mxs-n span'); if (t) t.textContent = n === 1 ? 'participante conectado' : 'participantes conectados';
    };
    cuenta();
    const t = setInterval(cuenta, 4000);
    const off = window.onAviso ? window.onAviso(cuenta) : null;
    return () => { vivo = false; clearInterval(t); if (off) off(); };
  };

  window.mxLlena = (el, soloAchica) => {
    if (!el) return;
    el.style.letterSpacing = '0px'; el.style.fontSize = '';
    const box = el.clientWidth; if (!box) return;
    let f = parseFloat(getComputedStyle(el).fontSize);
    const ancho = () => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
    for (let i = 0; i < 40 && (ancho() > box || el.scrollWidth > el.clientWidth + 1); i++) { f *= 0.96; el.style.fontSize = `${f.toFixed(1)}px`; }
    if (soloAchica) return;
    const n = (el.textContent || '').length;
    const sobra = box - ancho() - 2;
    if (n > 1 && sobra > 0) el.style.letterSpacing = `${Math.min(sobra / n, f * 0.3).toFixed(2)}px`;
    for (let i = 0; i < 20 && el.scrollWidth > el.clientWidth + 1; i++) el.style.letterSpacing = `${(parseFloat(el.style.letterSpacing) || 0) * 0.8}px`; // nunca cortada
  };

  // Fuegos artificiales: cohetes que suben y estallan en chispas de colores que caen y se apagan. El tiempo se mide en segundos
  // reales (velocidad normal, aunque el computador de OBS dibuje menos cuadros). Se apagan solos cuando el lienzo sale del GC.
  const COL = ['#ffc21a', '#e6007e', '#00a6a6', '#2ea04f', '#ff5cad', '#ffffff', '#ff7a1a'];
  window.mxFuegos = (cv) => {
    if (!cv || cv.dataset.on) return;
    cv.dataset.on = '1';
    const g = cv.getContext('2d'); if (!g) return;
    let W = 0; let H = 0;
    const tam = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    tam();
    const parts = []; const cohetes = [];
    let t0 = performance.now(); let prox = 0; let reloj = 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const lanza = () => cohetes.push({ x: rnd(W * 0.1, W * 0.9), y: H * 0.78, vy: -rnd(H * 0.75, H * 1.05), alto: rnd(H * 0.12, H * 0.45), c: COL[Math.floor(Math.random() * COL.length)] });
    const estalla = (x, y, c) => { const n = 60 + Math.floor(Math.random() * 30); const v = rnd(H * 0.18, H * 0.3); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; const s = v * rnd(0.55, 1); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vida: rnd(1.1, 1.8), t: 0, c: Math.random() < 0.25 ? '#fff' : c }); } };
    const paso = (now) => {
      if (!cv.isConnected) return;
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; reloj += dt;
      if (reloj >= prox) { lanza(); prox = reloj + rnd(0.35, 0.8); }
      g.clearRect(0, 0, W, H);
      for (let i = cohetes.length - 1; i >= 0; i--) {
        const r = cohetes[i]; r.y += r.vy * dt; r.vy += H * 0.5 * dt;
        g.fillStyle = r.c; g.fillRect(r.x - 1.5, r.y - 6, 3, 12);
        if (r.y <= r.alto || r.vy >= 0) { estalla(r.x, r.y, r.c); cohetes.splice(i, 1); }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += dt;
        if (p.t >= p.vida) { parts.splice(i, 1); continue; }
        p.vx *= Math.pow(0.35, dt); p.vy = p.vy * Math.pow(0.35, dt) + H * 0.12 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = Math.max(0, 1 - p.t / p.vida); g.fillStyle = p.c;
        g.fillRect(p.x - 1.6, p.y - 1.6, 3.2, 3.2);
      }
      g.globalAlpha = 1;
      requestAnimationFrame(paso);
    };
    addEventListener('resize', tam);
    requestAnimationFrame(paso);
  };
})();
