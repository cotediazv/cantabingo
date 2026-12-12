// «La carrera de caballos» — VERSIÓN DE PRUEBA (pedido de Cote, 12 dic; reglas en carrera.js).
// Aquí: el panel del animador (#/carreractl), el tablero y la pantalla de pie, el GC de OBS y el celular.
// El hipódromo (Cote, 12 dic): una pista casi rectangular, de esquinas redondeadas y delgada, pegada a los bordes de la
// pantalla; los caballos, cada uno con su color y su nombre, galopan alrededor; al centro, en el GC, queda libre para la
// cámara del escenario con los 5 jinetes tocando su celular, y abajo de cada uno su información (toques por segundo y la
// barra). La pista y los caballos se dibujan en un lienzo que solo se redibuja mientras algo se mueve.
(() => {
  const nf = (n) => Math.round(n || 0).toLocaleString('es-CL');
  const dec = (n) => String(Math.round((n || 0) * 10) / 10).replace('.', ',');
  const cuerpos = (n) => `${dec(n)} ${n === 1 ? 'cuerpo' : 'cuerpos'}`;
  const raceName = (st, n) => { const r = n || st.race; return r && r === st.races ? 'La final' : `Carrera ${r} de ${st.races}`; };
  const VCOLOR = { kennedy: '#47b8e6', frida: '#e0338f', tobalaba: '#e5413a' };
  const HOWTO = [
    'Cada persona que escanea el QR recibe <b>1.000 herraduras</b> para apostar (son fichas del juego, no plata).',
    'Subimos a <b>5 jinetes</b> al escenario: cada uno corre su caballo <b>tocando su celular lo más rápido que pueda</b>.',
    'Antes de cada carrera, el público <b>apuesta</b> las herraduras que quiera a un caballo.',
    'Gana <b>el primero que da la vuelta y llega a la meta</b>; <b>el último queda fuera</b>, hasta la final de 2.',
    '<b>La barra:</b> todos tocan su celular para alentar a su caballo y le dan <b>hasta un 25 % de potencia</b> a su jinete.',
    'Si tu caballo va último, con los toques de su barra puede recibir un <b>turbo</b>.',
    'El pozo: <b>10 % para el jinete ganador</b>, que se le vuelve <b>ventaja</b> en la carrera siguiente (1.000 herraduras = medio cuerpo), y el <b>90 % se reparte</b> entre los que le apostaron al ganador.',
    'Al final gana <b>el jinete campeón</b> y también <b>la persona del público con más herraduras</b>.',
  ];
  // La herradura (la moneda del juego), dibujada
  const SHOE = '<svg class="cr-shoe" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h3l-.6 9a4.6 4.6 0 0 0 9.2 0L16 3h3l.5 9.5a7.5 7.5 0 0 1-15 0z" fill="currentColor"/><circle cx="6.6" cy="7" r=".9" fill="#0c0b12"/><circle cx="17.4" cy="7" r=".9" fill="#0c0b12"/><circle cx="7.4" cy="13" r=".9" fill="#0c0b12"/><circle cx="16.6" cy="13" r=".9" fill="#0c0b12"/></svg>';

  // ---------- Colores ----------
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // Aclara (f > 0) u oscurece (f < 0) un color
  const shade = (hex, f) => { const c = rgb(hex).map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))); return `rgb(${c[0]},${c[1]},${c[2]})`; };
  const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

  // ---------- El hipódromo: medidas y recorrido ----------
  // La pista ocupa los bordes; `mode`: 'full' (tablero, horizontal o de pie), 'gc' (OBS) o 'phone'
  const geoFor = (W, H, mode) => {
    const portrait = H > W;
    let mx; let my; let T;
    if (mode === 'phone') { mx = 3; my = 3; T = Math.min(W, H) * 0.2; } else if (mode === 'gc') { mx = W * 0.012; my = H * 0.022; T = H * 0.12; } else if (portrait) { mx = W * 0.03; my = H * 0.012; T = W * 0.12; } else { mx = W * 0.014; my = H * 0.028; T = H * 0.13; }
    const R = Math.min(T * 1.7, (Math.min(W, H) - 2 * Math.max(mx, my)) / 2);
    return { W, H, mx, my, T, R, lw: T / 5, mode, portrait };
  };
  // El carril de cada caballo: Relámpago (1) va junto a la baranda de adentro
  const laneRect = (g, i) => {
    const inset = g.T - g.lw * (i + 0.5);
    return { x0: g.mx + inset, y0: g.my + inset, x1: g.W - g.mx - inset, y1: g.H - g.my - inset, r: Math.max(2, g.R - inset) };
  };
  const roundRect = (ctx, x0, y0, x1, y1, r) => {
    ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.arcTo(x1, y0, x1, y0 + r, r); ctx.lineTo(x1, y1 - r); ctx.arcTo(x1, y1, x1 - r, y1, r);
    ctx.lineTo(x0 + r, y1); ctx.arcTo(x0, y1, x0, y1 - r, r); ctx.lineTo(x0, y0 + r); ctx.arcTo(x0, y0, x0 + r, y0, r); ctx.closePath();
  };
  // Un punto del carril a la fracción f (0 a 1) de la vuelta: parte en la meta (abajo al medio) y corre hacia la derecha,
  // sube, va por arriba hacia la izquierda, baja y vuelve a la meta. Devuelve la posición y hacia dónde mira.
  const pointAt = (q, f) => {
    const { x0, y0, x1, y1, r } = q; const cx = (x0 + x1) / 2;
    const hs = x1 - x0 - 2 * r; const vs = y1 - y0 - 2 * r; const arc = (Math.PI / 2) * r;
    const seg = [hs / 2, arc, vs, arc, hs, arc, vs, arc, hs / 2];
    const total = seg.reduce((a, b) => a + b, 0);
    let d = (((f % 1) + 1) % 1) * total; let i = 0;
    while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const t = seg[i] ? d / seg[i] : 0;
    const corner = (ccx, ccy, a0) => { const a = a0 - t * (Math.PI / 2); return { x: ccx + r * Math.cos(a), y: ccy + r * Math.sin(a), h: a - Math.PI / 2 }; };
    switch (i) {
      case 0: return { x: cx + d, y: y1, h: 0 };
      case 1: return corner(x1 - r, y1 - r, Math.PI / 2);
      case 2: return { x: x1, y: y1 - r - d, h: -Math.PI / 2 };
      case 3: return corner(x1 - r, y0 + r, 0);
      case 4: return { x: x1 - r - d, y: y0, h: -Math.PI };
      case 5: return corner(x0 + r, y0 + r, -Math.PI / 2);
      case 6: return { x: x0, y: y0 + r + d, h: Math.PI / 2 };
      case 7: return corner(x0 + r, y1 - r, Math.PI);
      default: return { x: x0 + r + d, y: y1, h: 0 };
    }
  };

  // ---------- La pista dibujada (fija: solo al abrir y al cambiar el tamaño) ----------
  const drawTrack = (ctx, g, venue) => {
    const { W, H, mx, my, T, R } = g; const vc = VCOLOR[venue] || '#f4bf5a';
    ctx.clearRect(0, 0, W, H);
    // Sombra bajo la pista (le da volumen sobre el fondo)
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = T * 0.35; ctx.shadowOffsetY = T * 0.08;
    ctx.beginPath(); roundRect(ctx, mx, my, W - mx, H - my, R); roundRect(ctx, mx + T, my + T, W - mx - T, H - my - T, Math.max(2, R - T));
    const dirt = ctx.createLinearGradient(0, 0, 0, H); dirt.addColorStop(0, '#a76c3e'); dirt.addColorStop(0.5, '#8c552c'); dirt.addColorStop(1, '#6d3f1e');
    ctx.fillStyle = dirt; ctx.fill('evenodd'); ctx.restore();
    // Textura de la arena (puntitos fijos) y una luz suave de los focos
    ctx.save(); ctx.beginPath(); roundRect(ctx, mx, my, W - mx, H - my, R); roundRect(ctx, mx + T, my + T, W - mx - T, H - my - T, Math.max(2, R - T)); ctx.clip('evenodd');
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const n = Math.round((W * H) / 2600);
    for (let i = 0; i < n; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,225,180,.10)' : 'rgba(40,18,4,.16)'; ctx.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); }
    const glow = ctx.createRadialGradient(W / 2, H * 0.1, 0, W / 2, H * 0.1, Math.max(W, H) * 0.8); glow.addColorStop(0, 'rgba(255,220,160,.18)'); glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    // Las líneas de los carriles
    ctx.setLineDash([g.lw * 0.6, g.lw * 0.5]); ctx.lineWidth = Math.max(1, g.lw * 0.05); ctx.strokeStyle = 'rgba(255,240,220,.22)';
    for (let i = 1; i < 5; i++) { const inset = g.lw * i; ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.restore();
    // Las barandas blancas (con su sombra, para que tengan relieve)
    const rail = (inset, out) => {
      const w = Math.max(2, g.lw * 0.13);
      ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset));
      ctx.lineWidth = w * 1.8; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.save(); ctx.translate(0, w * 0.7); ctx.stroke(); ctx.restore();
      ctx.lineWidth = w; ctx.strokeStyle = '#f4f1ea'; ctx.stroke();
      ctx.lineWidth = Math.max(1, w * 0.3); ctx.strokeStyle = out ? 'rgba(255,255,255,.9)' : rgba(vc, 0.9); ctx.stroke();
    };
    rail(0, true); rail(T, false);
    // Los postes de distancia en la baranda de afuera
    const outer = { x0: mx, y0: my, x1: W - mx, y1: H - my, r: R };
    for (let i = 1; i < 8; i++) { const p = pointAt(outer, i / 8); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, g.lw * 0.16), 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.stroke(); }
    // La meta: franja a cuadros que cruza la pista abajo al medio, con su poste dorado
    const cx = W / 2; const sq = Math.max(3, g.lw / 3); const y0 = H - my - T; const cols = 2;
    for (let r = 0; r < Math.ceil(T / sq); r++) for (let c = 0; c < cols; c++) { ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'; ctx.fillRect(cx - sq + c * sq, y0 + r * sq, sq, Math.min(sq, H - my - (y0 + r * sq))); }
    ctx.fillStyle = '#f4bf5a'; ctx.fillRect(cx - sq * 1.4, y0 - g.lw * 0.9, sq * 0.5, g.lw * 0.9);
    ctx.font = `800 ${Math.round(g.lw * 0.62)}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = '#f4bf5a';
    ctx.fillText('META', cx - sq * 0.6, y0 - g.lw * 0.1);
  };

  // ---------- Un caballo con su jinete, de perfil, mirando hacia adelante ----------
  // Dibujado con trazos (sin imágenes), con luz arriba y sombra abajo. `ph` es el paso del galope.
  const P = (d) => (typeof Path2D === 'function' ? new Path2D(d) : null);
  const BODY = P('M-30,-4 C-31,-15 -18,-21 -2,-21 C12,-21 24,-19 29,-11 C33,-3 30,7 18,10 C6,12 -10,12 -22,9 C-29,7 -30,2 -30,-4 Z');
  const NECK = P('M17,-14 C22,-27 29,-37 37,-44 L46,-37 C40,-29 35,-19 30,-6 Z');
  const HEAD = P('M36,-45 C43,-50 51,-48 57,-40 C60,-36 60,-31 56,-30 C52,-29 48,-32 44,-33 C41,-34 38,-37 36,-41 Z');
  const EAR = P('M39,-46 L41,-54 L45,-47 Z');
  const MANE = P('M19,-15 C23,-28 30,-39 38,-46 L36,-41 C31,-34 26,-26 23,-13 Z');
  const TAIL = P('M-28,-9 C-39,-12 -47,-5 -52,7 C-45,2 -39,0 -29,-1 Z');
  const SILKS = P('M-5,-22 C-1,-31 7,-36 13,-36 L16,-31 C10,-29 4,-25 2,-18 Z');
  const sprites = new Map(); // los degradados de cada color, por lienzo
  const grads = (ctx, color) => {
    let m = sprites.get(ctx); if (!m) { m = {}; sprites.set(ctx, m); }
    if (!m[color]) { const gr = ctx.createLinearGradient(0, -48, 0, 14); gr.addColorStop(0, shade(color, 0.38)); gr.addColorStop(0.45, color); gr.addColorStop(1, shade(color, -0.45)); m[color] = gr; }
    return m[color];
  };
  const drawHorse = (ctx, x, y, h, k, o) => {
    const { color, n, ph, run } = o;
    const left = Math.cos(h) < -0.05; // por arriba corre hacia la izquierda: se da vuelta en vez de ir de cabeza
    ctx.save(); ctx.translate(x, y);
    if (left) { ctx.rotate(h + Math.PI); ctx.scale(-k, k); } else { ctx.rotate(h); ctx.scale(k, k); }
    // Sombra en el suelo y, con la barra, un brillo dorado debajo
    if (o.glow > 0.05) { ctx.beginPath(); ctx.ellipse(0, 22, 40, 9, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,196,64,${(0.55 * o.glow).toFixed(2)})`; ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(2, 24, 32, 5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fill();
    // El turbo: una llama detrás
    if (o.turbo) { const fl = 0.75 + 0.25 * Math.sin(ph * 3); const gr = ctx.createLinearGradient(-90, 0, -30, 0); gr.addColorStop(0, 'rgba(255,90,20,0)'); gr.addColorStop(0.6, '#ff8a1e'); gr.addColorStop(1, '#ffe07a'); ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-30 - 60 * fl, -2); ctx.lineTo(-30, 10); ctx.closePath(); ctx.fillStyle = gr; ctx.fill(); }
    const coat = grads(ctx, color); const dark = shade(color, -0.55);
    const bob = run ? -1.8 * Math.abs(Math.sin(ph)) : 0;
    // Las patas: las de atrás y las de adelante se cruzan en el galope (las del otro lado, más oscuras)
    const legs = (far) => {
      const L = far ? [[-17, 4, 0.55], [19, 4, Math.PI + 0.55]] : [[-22, 4, 0], [15, 4, Math.PI]];
      for (const [bx, by, off] of L) {
        const a = run ? Math.sin(ph + off) : 0; const front = bx > 0;
        const t1 = 0.6 * a; const kx = bx + 14 * Math.sin(t1); const ky = by + bob + 14 * Math.cos(t1);
        const bend = run ? 0.9 * Math.max(0, Math.sin(ph + off + 1.4)) : 0.05;
        const t2 = t1 + (front ? -bend : bend); const hx = kx + 13 * Math.sin(t2); const hy = ky + 13 * Math.cos(t2);
        ctx.strokeStyle = far ? shade(color, -0.6) : shade(color, -0.3); ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by + bob); ctx.lineTo(kx, ky); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.arc(hx, hy + 1, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    };
    legs(true);
    ctx.save(); ctx.translate(0, bob);
    if (TAIL) { ctx.save(); ctx.translate(-28, -6); ctx.rotate(run ? 0.18 * Math.sin(ph * 2) : 0); ctx.translate(28, 6); ctx.fillStyle = dark; ctx.fill(TAIL); ctx.restore(); }
    if (BODY) { ctx.fillStyle = coat; ctx.fill(NECK); ctx.fill(BODY); ctx.fill(HEAD); ctx.fill(EAR); ctx.fillStyle = dark; ctx.fill(MANE); }
    ctx.restore();
    legs(false);
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(50, -40, 1.6, 0, Math.PI * 2); ctx.fill(); // el ojo
    // La manta con el número y el jinete (casco del color del caballo)
    ctx.fillStyle = '#fff'; ctx.fillRect(-16, -21, 19, 13);
    ctx.fillStyle = '#0c0b12'; ctx.font = '800 11px Manrope, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (left) { ctx.save(); ctx.scale(-1, 1); ctx.fillText(String(n), 6.5, -14.2); ctx.restore(); } else ctx.fillText(String(n), -6.5, -14.2);
    if (SILKS) { ctx.fillStyle = '#fff'; ctx.fill(SILKS); ctx.fillStyle = color; ctx.fillRect(1, -31, 9, 3); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(11, -31); ctx.lineTo(31, -26); ctx.stroke();
    ctx.beginPath(); ctx.arc(17, -39, 5.6, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.restore();
    ctx.restore();
  };
  // El nombre de cada caballo, siempre derecho, del lado de adentro de la pista
  const drawTag = (ctx, x, y, text, color, px, o) => {
    ctx.font = `800 ${Math.round(px)}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`;
    const w = ctx.measureText(text).width + px * 0.8; const hh = px * 1.25;
    ctx.save(); ctx.translate(x - w / 2, y - hh / 2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(2, 2, w, hh);
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, hh);
    if (o.last) { ctx.lineWidth = Math.max(2, px * 0.14); ctx.strokeStyle = '#ff3b30'; ctx.strokeRect(0, 0, w, hh); }
    if (o.lead) { ctx.fillStyle = '#f4bf5a'; ctx.fillRect(0, hh - px * 0.18, w, px * 0.18); }
    ctx.fillStyle = rgb(color).reduce((a, v, i) => a + v * [0.299, 0.587, 0.114][i], 0) > 160 ? '#0c0b12' : '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, hh / 2 + px * 0.05);
    ctx.restore();
  };

  // ---------- Hora del servidor ----------
  let skew = 0; // diferencia entre la hora del servidor y la de este equipo
  const snow = () => Date.now() + skew;
  const sync = (st) => { if (st && st.now) skew = st.now - Date.now(); };

  // ---------- El hipódromo en una pantalla: dos lienzos (la pista fija y los caballos que se mueven) ----------
  // Los caballos van a su lugar de a poco y, entre una lectura y la siguiente, siguen a la velocidad que traían, así se
  // ven correr parejo. Fuera de la carrera se dibujan una vez y el lienzo queda quieto.
  const hippodrome = (host, mode, onGeo) => {
    host.insertAdjacentHTML('afterbegin', '<canvas class="cr-bg"></canvas><canvas class="cr-fx"></canvas>');
    const bg = host.querySelector('.cr-bg'); const fx = host.querySelector('.cr-fx');
    const bctx = bg.getContext('2d'); const fctx = fx.getContext('2d');
    let g = null; let st = null; let venue = ''; let raf = 0; let lastFrame = 0; const horses = {};
    const lite = document.documentElement.classList.contains('mon') || document.documentElement.classList.contains('lento');
    const size = () => {
      const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, mode === 'gc' ? 1 : 2);
      for (const c of [bg, fx]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
      g = geoFor(r.width, r.height, mode); g.dpr = dpr;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.setTransform(dpr, 0, 0, dpr, 0, 0); sprites.delete(fctx);
      drawTrack(bctx, g, venue);
      if (onGeo) onGeo(g);
      kick();
    };
    // Dónde tiene que estar cada caballo (fracción de la vuelta, 0 a 1)
    const goals = () => {
      const out = {}; if (!st) return out;
      const meta = st.meta || 400;
      if ((st.phase === 'result' || st.phase === 'done') && st.last) { for (const o of st.last.order) out[o.horse] = Math.min(1, o.d / meta); return out; }
      for (const h of st.horses) if (!h.out) out[h.horse] = Math.min(1, (st.phase === 'race' ? h.d : h.adv * ((st.cfg && st.cfg.cuerpoToques) || 10)) / meta);
      return out;
    };
    const live = () => st && st.phase === 'race' && st.run && !st.run.fin && snow() >= st.run.start;
    const frame = (t) => {
      raf = 0; if (!g || !st) return;
      // 30 cuadros por segundo bastan (lo mismo que transmite OBS); los monitores livianos, 15
      if (t - lastFrame < (lite ? 64 : 31)) { raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(0.1, (t - (lastFrame || t)) / 1000); lastFrame = t;
      const goal = goals(); const now = snow(); let moving = false;
      const run = live();
      for (const hk of Object.keys(goal)) {
        const s = horses[hk] || (horses[hk] = { f: goal[hk], v: 0, at: now, base: goal[hk], ph: Math.random() * 6 });
        let target = goal[hk];
        if (run) target = Math.min(1, s.base + s.v * Math.min(0.6, (now - s.at) / 1000));
        const nf2 = Math.abs(target - s.f) < 0.0004 ? target : s.f + (target - s.f) * Math.min(1, dt * 6);
        if (nf2 !== s.f) moving = true;
        s.f = nf2;
        const speed = run ? Math.max(0.4, Math.min(2, (s.v * (st.meta || 400)) / 6)) : 0;
        if (run) { s.ph += dt * (9 + 9 * speed); moving = true; }
      }
      paint(goal, run);
      if (moving || run || (st.phase === 'race' && !st.run.fin)) raf = requestAnimationFrame(frame);
    };
    const paint = (goal, run) => {
      fctx.clearRect(0, 0, g.W, g.H);
      const list = st.horses.filter((h) => goal[h.horse] != null);
      const leadH = st.phase === 'race' && list.length ? list.slice().sort((a, b) => b.d - a.d)[0].horse : null;
      const k = (g.lw * (mode === 'phone' ? 2.4 : 2.6)) / 70;
      const drawn = list.map((h) => { const s = horses[h.horse]; const p = pointAt(laneRect(g, h.horse), s.f); return { h, s, p }; });
      // primero los de afuera (los de adentro quedan delante)
      drawn.sort((a, b) => b.h.horse - a.h.horse);
      for (const { h, s, p } of drawn) drawHorse(fctx, p.x, p.y, p.h, k, { color: h.color, n: h.horse + 1, ph: s.ph, run, turbo: h.turbo, glow: run ? (h.barra || 0) / 25 : 0 });
      if (mode === 'phone') return;
      const px = Math.max(10, g.lw * 0.62);
      for (const { h, p } of drawn) {
        const nx = Math.sin(p.h); const ny = -Math.cos(p.h); // hacia adentro de la pista
        const off = g.lw * 1.25;
        drawTag(fctx, p.x + nx * off, p.y + ny * off, h.hname.toUpperCase(), h.color, px, { last: st.run && st.run.last === h.horse, lead: leadH === h.horse });
      }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => size()) : null;
    if (ro) ro.observe(host); else addEventListener('resize', size);
    if (document.fonts && document.fonts.load) document.fonts.load('800 20px "Big Shoulders Display"').then(() => { if (g) { drawTrack(bctx, g, venue); kick(); } }).catch(() => {});
    return {
      set(next) {
        const now = snow();
        if (next.venue !== venue) { venue = next.venue; if (g) drawTrack(bctx, g, venue); }
        const meta = next.meta || 400;
        // Al pasar a otra carrera (o a otro juego) los caballos vuelven de un salto a la partida, sin correr hacia atrás
        const cont = st && st.gen === next.gen && st.race === next.race && (next.phase === st.phase || (st.phase === 'race' && (next.phase === 'result' || next.phase === 'done')));
        if (!cont) for (const k of Object.keys(horses)) delete horses[k];
        if (next.phase === 'race' && next.run) {
          for (const h of next.horses) {
            if (h.out) continue;
            const f = Math.min(1, h.d / meta); const s = horses[h.horse];
            if (!s || !st || st.phase !== 'race' || (st.run && st.run.start !== next.run.start)) { horses[h.horse] = { f, v: 0, at: now, base: f, ph: s ? s.ph : Math.random() * 6 }; continue; }
            const dtv = (now - s.at) / 1000;
            if (dtv > 0.05) { const v = Math.max(0, (f - s.base) / dtv); s.v = s.v ? s.v * 0.5 + v * 0.5 : v; }
            s.base = f; s.at = now;
          }
        }
        st = next; if (!g) size(); kick();
      },
      geo: () => g,
      stop() { cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); else removeEventListener('resize', size); },
    };
  };
  // El centro libre de la pista, para lo que va adentro (tarjetas, títulos, la cámara en el GC)
  const setInfield = (el, g) => {
    if (!el || !g) return;
    const pad = g.lw * 1.9; // deja ver los nombres de los caballos que corren por dentro
    el.style.left = `${g.mx + g.T + pad}px`; el.style.right = `${g.mx + g.T + pad}px`; el.style.top = `${g.my + g.T + pad}px`; el.style.bottom = `${g.my + g.T + pad * 0.7}px`;
    // los logos del local, también adentro
    const b = document.body.style;
    b.setProperty('--cr-ib', `${g.my + g.T + pad * 0.7}px`); b.setProperty('--cr-il', `${g.mx + g.T + pad}px`); b.setProperty('--cr-it', `${g.my + g.T + pad}px`); b.setProperty('--cr-ir', `${g.mx + g.T + pad}px`);
    fitNames(el);
  };

  // ---------- Lee el juego: rápido mientras corre una carrera, tranquilo el resto del tiempo ----------
  const follow = (paint, url = '/api/carrera') => {
    let alive = true; let t = 0; let busy = false;
    const tick = async () => {
      if (busy) return; busy = true;
      const st = await api('GET', url).catch(() => null);
      busy = false;
      if (!alive) return;
      if (st) { sync(st); paint(st); }
      clearTimeout(t);
      t = setTimeout(tick, st && st.phase === 'race' ? 300 : 1500);
    };
    tick();
    const off = window.onAviso ? window.onAviso(tick) : () => {};
    return () => { alive = false; clearTimeout(t); off(); };
  };
  const potOf = (st) => ((st.phase === 'result' || st.phase === 'done') && st.last ? st.last.pot : st.pot);
  const secsLeft = (until) => Math.max(0, Math.ceil((until - snow()) / 1000));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const resultLines = (st) => {
    const l = st.last; if (!l) return [];
    const out = l.out != null ? l.order.find((o) => o.horse === l.out) : null;
    return [
      l.final ? 'Campeón de la carrera de caballos' : `Se lleva ${nf(l.jinete)} herraduras del pozo: +${cuerpos(l.cuerpos)} de ventaja en la próxima carrera`,
      out && !l.final ? `Queda fuera: ${out.hname} (${out.name})` : '',
      l.nWin ? `${l.nWin} ${l.nWin === 1 ? 'persona le apostó y se lleva' : 'personas le apostaron y se reparten'} ${nf(l.share)} herraduras` : l.pot ? (l.final ? 'Nadie le apostó al campeón' : `Nadie le apostó: ${nf(l.carry)} herraduras pasan al pozo de la carrera siguiente`) : '',
    ].filter(Boolean);
  };
  // En qué lugar va cada caballo ahora
  const ranks = (st) => {
    const r = {};
    if (st.phase === 'race') st.horses.filter((h) => !h.out).slice().sort((a, b) => b.d - a.d).forEach((h, i) => { r[h.horse] = i + 1; });
    else if ((st.phase === 'result' || st.phase === 'done') && st.last) st.last.order.forEach((o, i) => { r[o.horse] = i + 1; });
    return r;
  };

  // ---------- La tarjeta de cada jinete (al centro; en el GC, bajo cada persona) ----------
  // Con la carrera: toques por segundo en vivo y la barra; con las apuestas: lo apostado y la ventaja
  const TPS_MAX = 10; // la barrita de los toques por segundo se llena con 10
  const cardHTML = (st, h, rk, small) => {
    const run = st.phase === 'race';
    const won = (st.phase === 'result' || st.phase === 'done') && st.last && st.last.winner === h.horse;
    const last = run && st.run && st.run.last === h.horse;
    const tag = h.out ? '<i class="cr-tag out">Fuera</i>' : h.adv > 0 && st.phase !== 'result' && st.phase !== 'done' && !run ? `<i class="cr-tag adv">+${cuerpos(h.adv)}</i>` : '';
    let body = '';
    if (run && !h.out) {
      body = `<div class="cr-tps"><b data-tps="${h.horse}">${dec(h.tps)}</b><small>toques<br>por seg.</small></div>
        <span class="cr-meter"><i data-tpsbar="${h.horse}" style="width:${Math.min(100, (h.tps / TPS_MAX) * 100)}%"></i></span>
        <div class="cr-barra"><small>Barra</small><b data-barra="${h.horse}">+${h.barra} %</b>${small ? '' : `<em data-sup="${h.horse}">${h.sup} alentando</em>`}</div>
        <span class="cr-meter gold"><i data-barrabar="${h.horse}" style="width:${Math.min(100, (h.barra / 25) * 100)}%"></i></span>`;
    } else if (st.phase === 'bets' && !h.out) body = `<p class="cr-pool">${SHOE}<b>${nf(h.pool)}</b><span>${h.nb} ${h.nb === 1 ? 'apuesta' : 'apuestas'}</span></p>`;
    else if (rk && !h.out && (st.phase === 'result' || st.phase === 'done')) body = `<p class="cr-pool"><b>${won ? '¡Ganó!' : `${rk}.º lugar`}</b></p>`;
    return `<div class="cr-rc ${h.out ? 'out' : ''} ${last ? 'last' : ''} ${won ? 'won' : ''} ${h.turbo ? 'turbo' : ''}" style="--c:${h.color}" data-card="${h.horse}">
      <div class="cr-rc-top"><em>${h.horse + 1}</em><b>${esc(h.hname)}</b>${rk && !h.out && run ? `<i class="cr-pos" data-pos="${h.horse}">${rk}.º</i>` : ''}${tag}</div>
      <p class="cr-rc-name">${esc(h.name)}${small ? '' : window.placeTag(h.place, 'cr-place')}</p>${body}</div>`;
  };
  // Durante la carrera, solo se cambian los números y las barritas (sin rearmar las tarjetas)
  // El nombre del caballo va entero en una línea: si no cabe, se achica la letra (nunca se corta)
  const fitNames = (box) => {
    box.querySelectorAll('.cr-rc-top b').forEach((b) => {
      b.style.fontSize = '';
      if (b.clientWidth < 10) return;
      if (b.scrollWidth <= b.clientWidth + 1) return;
      const fs = parseFloat(getComputedStyle(b).fontSize);
      b.style.fontSize = `${Math.max(8, Math.floor(fs * (b.clientWidth / b.scrollWidth)))}px`;
    });
  };
  const patchCards = (box, st) => {
    const rk = ranks(st);
    for (const h of st.horses) {
      const set = (sel, v) => { const el = box.querySelector(sel); if (el && el.textContent !== v) el.textContent = v; };
      const w = (sel, v) => { const el = box.querySelector(sel); const s = `${Math.min(100, v).toFixed(1)}%`; if (el && el.style.width !== s) el.style.width = s; };
      set(`[data-tps="${h.horse}"]`, dec(h.tps)); w(`[data-tpsbar="${h.horse}"]`, (h.tps / TPS_MAX) * 100);
      set(`[data-barra="${h.horse}"]`, `+${h.barra} %`); w(`[data-barrabar="${h.horse}"]`, (h.barra / 25) * 100);
      set(`[data-sup="${h.horse}"]`, `${h.sup} alentando`);
      if (rk[h.horse]) set(`[data-pos="${h.horse}"]`, `${rk[h.horse]}.º`);
    }
    // el más rápido del momento, destacado
    const top = st.horses.filter((h) => !h.out && h.tps > 0).sort((a, b) => b.tps - a.tps)[0];
    for (const el of box.querySelectorAll('[data-card]')) el.classList.toggle('fast', !!top && Number(el.dataset.card) === top.horse);
  };

  // La cuenta regresiva 3, 2, 1, ¡YA! (con su sonido) y las patas que galopan
  const countdown = (getSt, el, sound) => {
    let last = null; let started = 0;
    const t = setInterval(() => {
      const st = getSt(); if (!st || !el.isConnected) return;
      let txt = '';
      if (st.phase === 'race' && st.run) {
        if (started !== st.run.start) { started = st.run.start; last = null; }
        const ms = st.run.start - snow();
        if (ms > 0) txt = String(Math.min(3, Math.ceil(ms / 1000))); else if (ms > -900) txt = '¡YA!';
        const n = txt === '¡YA!' ? 0 : Number(txt);
        if (sound && txt && n !== last) { last = n; sfx.play(n ? 'tick' : 'largada'); }
      }
      if (el.textContent !== txt) { el.textContent = txt; el.className = `cr-count ${txt ? 'on' : ''}`; }
    }, 100);
    return () => clearInterval(t);
  };
  // El QR para entrar a la sala, dentro de la pista
  const qrBox = () => `<div class="cr-qr">${qr(joinUrl())}<b><span>Escanea el código QR</span><span>con tu celular</span></b></div>`;
  const sayOf = (st) => (st.phase === 'race' && st.run ? (st.run.say ? st.run.say.text : '') : st.phase === 'bets' ? (st.betsOpen ? '¡Apuesta desde tu celular!' : '¡Ya largan!') : '');

  // ---------- Tablero del local y pantalla de pie ----------
  views.carreraFull = async () => {
    app.innerHTML = '<div id="cr"><div class="cr-in"></div><div class="cr-count" data-count></div></div>';
    document.body.classList.add('cr-on');
    const box = $('#cr'); const inf = box.querySelector('.cr-in');
    const hip = hippodrome(box, 'full', (g) => setInfield(inf, g));
    let shell = ''; let st0 = null; let saidAt = 0; let wonKey = '';
    const paint = (st) => {
      st0 = st; hip.set(st);
      box.className = `th-${st.venue} ph-${st.phase}`;
      const rk = ranks(st);
      const left = st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : null;
      const head = `<div class="cr-hd"><div class="cr-ttl"><b>La carrera de caballos</b><small>${st.race ? esc(raceName(st)) : 'Elegimos a los jinetes'}</small></div>
        <p class="cr-pot">${SHOE}<span><b data-pot>${nf(potOf(st))}</b> en el pozo</span></p>${left != null ? `<p class="cr-clock" data-crclock>${mmss(left)}</p>` : ''}</div>`;
      let over = '';
      if (st.phase === 'result' && st.last) { const w = st.last.order[0]; over = `<div class="cr-card win" style="--c:${w.color}"><small>${esc(raceName(st, st.last.race))} · gana</small><b>${esc(w.hname)}</b><span>${esc(w.name)}</span>${resultLines(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`; } else if (st.phase === 'done' && st.champion) {
        over = `<div class="cr-card champ" style="--c:${st.champion.color}"><small>Campeón de la carrera de caballos</small><b>${esc(st.champion.name)}</b>${window.placeTag(st.champion.place, 'cr-place')}<span>con ${esc(st.champion.hname)}</span>${st.best ? `<p class="cr-best">Más herraduras del público: <b>${esc(st.best.name)}</b> · ${nf(st.best.coins)}</p>` : ''}</div>`;
      }
      const cards = st.horses.length ? `<div class="cr-riders n${st.horses.length}">${st.horses.map((h) => cardHTML(st, h, rk[h.horse], false)).join('')}</div>` : '';
      const how = st.phase === 'lobby' ? `<div class="cr-how"><small>Así se juega</small><ul>${HOWTO.map((l) => `<li>${l}</li>`).join('')}</ul></div>` : '';
      const html = `${head}<div class="cr-mid">${how}${cards}${over}</div><div class="cr-ft"><p class="cr-say" data-say>${esc(sayOf(st))}</p>${qrBox()}</div>`;
      const key = `${st.phase}:${st.race}:${left != null}:${st.horses.map((h) => `${h.name}${h.out}${h.turbo}${h.adv}${st.run && st.run.last === h.horse}${st.phase === 'bets' ? h.pool + h.nb : ''}`).join()}:${over}`;
      if (key !== shell) { shell = key; inf.innerHTML = html; fitNames(inf); } else {
        patchCards(inf, st);
        const s = inf.querySelector('[data-say]'); const sv = sayOf(st); if (s && s.textContent !== sv) s.textContent = sv;
        const c = inf.querySelector('[data-crclock]'); if (c && left != null && c.textContent !== mmss(left)) c.textContent = mmss(left);
        const p = inf.querySelector('[data-pot]'); if (p && p.textContent !== nf(potOf(st))) p.textContent = nf(potOf(st));
      }
      if (st.phase === 'race' && st.run && st.run.say && st.run.say.at !== saidAt && snow() > st.run.start + 500) { saidAt = st.run.say.at; if (/Turbo|barra/.test(st.run.say.text)) sfx.play('chime'); }
      const wk = st.phase === 'result' || st.phase === 'done' ? `${st.gen}:${st.race}` : '';
      if (wk && wk !== wonKey) { if (wonKey !== '') sfx.play('win'); wonKey = wk; } else if (!wk && wonKey === '') wonKey = '-';
    };
    const stopCount = countdown(() => st0, box.querySelector('[data-count]'), true);
    const stop = follow(paint);
    return () => { stop(); stopCount(); hip.stop(); document.body.classList.remove('cr-on'); };
  };

  // ---------- GC de OBS: la pista alrededor y el centro libre para la cámara ----------
  views.carreraGC = async () => {
    document.body.classList.add('obs', 'gc-screen', 'cr-on');
    app.innerHTML = '<div id="crg"><div class="cr-in"></div><div class="cr-count" data-count></div></div>';
    const box = $('#crg'); const inf = box.querySelector('.cr-in');
    const hip = hippodrome(box, 'gc', (g) => setInfield(inf, g));
    let shell = ''; let st0 = null;
    const paint = (st) => {
      st0 = st; hip.set(st);
      box.className = `th-${st.venue} on ph-${st.phase}`;
      const rk = ranks(st);
      let banner = '';
      if (st.phase === 'result' && st.last) { const w = st.last.order[0]; banner = `<div class="crg-ban" style="--c:${w.color}"><small>${esc(raceName(st, st.last.race))} · gana</small><b>${esc(w.hname)} · ${esc(w.name)}</b><span>${esc(resultLines(st).slice(0, 2).join(' · '))}</span></div>`; } else if (st.phase === 'done' && st.champion) banner = `<div class="crg-ban" style="--c:${st.champion.color}"><small>Campeón de la carrera de caballos</small><b>${esc(st.champion.name)}${st.champion.place ? ` · ${esc(st.champion.place)}` : ''}</b><span>${st.best ? `Más herraduras del público: ${esc(st.best.name)} · ${nf(st.best.coins)}` : `con ${esc(st.champion.hname)}`}</span></div>`;
      else if (st.phase === 'lobby' && !st.horses.length) banner = '<div class="crg-ban"><small>Prepárate</small><b>Escanea el QR: recibes 1.000 herraduras para apostar</b><span>5 jinetes · gana el primero que llega a la meta · el último queda fuera</span></div>';
      const left = st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : null;
      const top = `<div class="crg-top"><div class="crg-tag"><b>La carrera de caballos</b><small>${st.race ? esc(raceName(st)) : 'Nuevo juego'}</small></div>
        <p class="crg-say" data-say>${esc(sayOf(st))}</p><p class="crg-pot">${SHOE}<b data-pot>${nf(potOf(st))}</b>${left != null ? ` · <span data-crclock>${mmss(left)}</span>` : ''}</p></div>`;
      const cards = st.horses.length ? `<div class="cr-riders n${st.horses.length}">${st.horses.map((h) => cardHTML(st, h, rk[h.horse], true)).join('')}</div>` : '';
      const html = `${top}${qrBox()}${banner}${cards}`;
      const key = `${st.phase}:${st.race}:${left != null}:${st.horses.map((h) => `${h.name}${h.out}${h.turbo}${h.adv}${st.run && st.run.last === h.horse}${st.phase === 'bets' ? h.pool + h.nb : ''}`).join()}:${banner}`;
      if (key !== shell) { shell = key; inf.innerHTML = html; fitNames(inf); } else {
        patchCards(inf, st);
        const s = inf.querySelector('[data-say]'); const sv = sayOf(st); if (s && s.textContent !== sv) s.textContent = sv;
        const c = inf.querySelector('[data-crclock]'); if (c && left != null && c.textContent !== mmss(left)) c.textContent = mmss(left);
        const p = inf.querySelector('[data-pot]'); if (p && p.textContent !== nf(potOf(st))) p.textContent = nf(potOf(st));
      }
    };
    const stopCount = countdown(() => st0, box.querySelector('[data-count]'), false);
    const stop = follow(paint);
    return () => { stop(); stopCount(); hip.stop(); document.body.classList.remove('obs', 'gc-screen', 'cr-on'); };
  };

  // ---------- Panel del animador ----------
  const CFG_LABELS = [
    ['apuestaSeg', 'Tiempo de apuestas (segundos; 0 = sin reloj)'], ['metaToques', 'Largo de la vuelta (toques; 400 ≈ un minuto)'], ['topeSeg', 'Tope de seguridad de cada carrera (segundos; 0 = sin tope)'],
    ['barraPct', 'La barra: potencia extra máxima (%)'], ['barraToques', 'La barra: toques por segundo de todos juntos para el máximo'],
    ['turboToques', 'Toques del público para el turbo'], ['turboCuerpos', 'Lo que avanza el turbo (cuerpos)'], ['turboSeg', 'En cuántos segundos avanza'], ['turbosPorCarrera', 'Turbos por caballo en cada carrera'],
    ['cuerposPorMil', 'Ventaja: cuerpos por cada 1.000 herraduras'], ['topeCuerpos', 'Tope de la ventaja (cuerpos)'], ['jinetePct', 'Parte del pozo para el jinete ganador (%)'],
    ['devolucionPct', 'Lo que recupera quien apostó a un perdedor (%)'], ['cuerpoToques', 'Un cuerpo de caballo (toques)'],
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
          ${st.horses.length ? `<h2>Jinetes · que suban al escenario con su celular, en este orden de izquierda a derecha</h2>${list((h) => `<button type="button" data-cr="swap" data-h="${h.horse}">↻ Cambiar</button>`)}<button type="button" data-cr="riders">🎲 Sortear de nuevo a los 5</button>` : ''}`;
      } else if (st.phase === 'bets') {
        const left = st.betsUntil ? secsLeft(st.betsUntil) : null;
        step = `<button class="primary big paso" data-cr="go">🏁 Cerrar apuestas y largar ${st.race === st.races ? 'la final' : `la carrera ${st.race}`}</button>`;
        body = `<div class="cr-now"><small>${esc(raceName(st))} · ${st.betsOpen ? `apuestas abiertas${left != null ? ` · <span data-crleft>${mmss(left)}</span>` : ''}` : 'apuestas cerradas: larga cuando quieras'}</small><b>${st.bettors} ${st.bettors === 1 ? 'persona apostó' : 'personas apostaron'} · pozo ${nf(st.pot)}</b>${st.carry ? `<span>Incluye ${nf(st.carry)} que vienen de la carrera anterior</span>` : ''}</div>
          ${list((h) => (h.out ? '<i>Fuera</i>' : `<i>${h.adv > 0 ? `+${cuerpos(h.adv)} · ` : ''}${nf(h.pool)} (${h.nb})</i>`))}`;
      } else if (st.phase === 'race' && st.run) {
        const order = alive.slice().sort((a, b) => b.d - a.d);
        const ms = st.run.start - snow();
        const pct = Math.round((st.run.lead / (st.meta || 400)) * 100);
        body = `<div class="cr-now"><small>${esc(raceName(st))} · ${ms > 0 ? `largan en <span data-crleft>${Math.ceil(ms / 1000)}</span> s` : `el primero lleva el ${pct} % de la vuelta`}</small><b>${esc(st.run.say ? st.run.say.text : '¡Corren!')}</b></div>
          <div class="cr-plist">${order.map((h, i) => `<p style="--c:${h.color}" class="${st.run.last === h.horse ? 'last' : ''}"><em>${i + 1}.º</em><b>${esc(h.hname)}</b><span>${esc(h.name)}</span><i>${dec(h.tps)} t/s · barra +${h.barra} %${h.turbo ? ' 🔥' : ''}</i>${st.run.last === h.horse ? `<small>Va último · toques del público para el turbo: ${h.tp} de ${st.cfg.turboToques}</small>` : ''}</p>`).join('')}</div>
          <button type="button" data-cr="stop">⏹ Terminar la carrera ahora (con el orden de este momento)</button>`;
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
      if (b.dataset.cr === 'stop' && !confirm('¿Terminar la carrera ahora? Gana el que va primero y queda fuera el último.')) return;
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
  // El jinete: un botón grande «¡CORRE!» con sus toques por segundo. El público: elige su caballo (si apostó, el suyo) y
  // toca para darle barra; si va último, los mismos toques juntan para el turbo.
  let pShown = ''; let busy = false; let amt = 0; let choice = null; let taps = 0; let sent = -1; let tapRace = ''; let tapTimer = 0; let pst = null; let fan = null;
  let hits = []; let phip = null; let fastT = 0;
  const myTps = () => { const now = Date.now(); hits = hits.filter((t) => now - t < 2000); return hits.length / 2; };
  const sendTaps = (sid, token) => {
    if (taps === sent && !(fan != null && sent < 0)) return;
    sent = taps;
    api('POST', '/api/carrera/tap', { sid, token, n: taps, horse: fan != null ? fan : undefined }).then((r) => {
      if (!r) return;
      const bb = $('#pcarrera [data-mybarra]'); if (bb && r.barra != null) bb.textContent = `+${r.barra} %`;
      const bar = $('#pcarrera .pcr-turbo i'); if (bar && r.tp != null) bar.style.width = `${Math.min(100, (r.tp / r.need) * 100)}%`;
    }).catch(() => {});
  };
  window.phoneCarrera = {
    reset() { pShown = ''; },
    stop() { clearInterval(tapTimer); tapTimer = 0; clearTimeout(fastT); fastT = 0; if (phip) { phip.stop(); phip = null; } },
    async draw(sid, token) {
      const box = $('#pcarrera');
      const st = await api('GET', `/api/carrera?token=${encodeURIComponent(token)}`).catch(() => null);
      if (!st || !box || box.hidden) return;
      sync(st); pst = st;
      const me = st.me || {};
      const rider = me.rider && !me.rider.out ? st.horses.find((h) => h.horse === me.rider.horse) : null;
      const raceKey = `${st.gen}:${st.race}`;
      if (raceKey !== tapRace) { tapRace = raceKey; taps = 0; sent = -1; hits = []; fan = null; }
      const wallet = `<p class="pcr-wallet">${SHOE}<b>${nf(me.coins)}</b><span>herraduras${me.pos ? ` · puesto ${me.pos} de ${me.of}` : ''}</span></p>`;
      const bet = me.bet; const mine = bet ? st.horses.find((h) => h.horse === bet.horse) : null;
      if (!bet && fan == null && me.sup != null) fan = me.sup;
      const cheer = mine || (fan != null ? st.horses.find((h) => h.horse === fan) : null);
      let body = ''; let track = false;
      if (st.phase === 'lobby') {
        body = me.rider ? `<div class="pvote-win">🏇 ¡Eres jinete!<small>Corres con ${esc(st.horses[me.rider.horse].hname)}. Sube a nuestro escenario con tu celular</small></div>`
          : `<p class="pvote-ask">¡Prepárate!<b>Recibes 1.000 herraduras para apostar</b></p><ul class="pep-how">${HOWTO.slice(1).map((l) => `<li>${l}</li>`).join('')}</ul>${st.horses.length ? '<p class="pvote-wait">Los jinetes ya están elegidos: ¡mira la pantalla!</p>' : `<button type="button" class="primary big pcr-vol ${me.vol ? 'on' : ''}" data-vol="${me.vol ? 0 : 1}">${me.vol ? '✔ Pediste ser jinete · tocar para quitar' : '🏇 Quiero ser jinete'}</button>`}`;
      } else if (st.phase === 'bets' && rider) {
        body = `<div class="pvote-win">🏇 Eres el jinete de ${esc(rider.hname)}<small>Cuando parta la carrera, toca tu botón lo más rápido que puedas hasta llegar a la meta</small></div>${rider.adv > 0 ? `<p class="pep-hint">Partes con +${cuerpos(rider.adv)} de ventaja</p>` : ''}`;
      } else if (st.phase === 'bets') {
        const opts = st.horses.filter((h) => !h.out);
        if (choice == null || !opts.some((h) => h.horse === choice)) choice = bet ? bet.horse : null;
        const have = me.coins + (bet ? bet.amt : 0);
        if (!amt || amt > have) amt = Math.min(have, bet ? bet.amt : Math.min(250, have));
        body = st.betsOpen ? `<p class="pvote-ask">${esc(raceName(st))}<b>¿A qué caballo le apuestas?</b></p>
          <div class="pcr-horses">${opts.map((h) => `<button type="button" data-horse="${h.horse}" class="${choice === h.horse ? 'on' : ''}" style="--c:${h.color}"><em>${h.horse + 1}</em><b>${esc(h.hname)}</b><span>${esc(h.name)}${h.adv > 0 ? ` · +${cuerpos(h.adv)}` : ''}</span></button>`).join('')}</div>
          <div class="pcr-amt"><p>Apuestas <b data-amt>${nf(amt)}</b> de ${nf(have)}</p><div>${[100, 250, 500].filter((x) => x < have).map((x) => `<button type="button" data-amt="${x}">${nf(x)}</button>`).join('')}<button type="button" data-amt="${have}">Todo</button></div>
            <input type="range" min="1" max="${Math.max(1, have)}" step="1" value="${amt}" data-range></div>
          <button type="button" class="primary big" data-bet ${choice == null || !have ? 'disabled' : ''}>${bet ? 'Cambiar mi apuesta' : 'Apostar'}</button>
          ${bet ? `<p class="pcr-mybet" style="--c:${st.horses[bet.horse].color}">Tu apuesta: <b>${nf(bet.amt)}</b> a <b>${esc(st.horses[bet.horse].hname)}</b> <button type="button" data-unbet>Quitar</button></p>` : ''}
          <p class="pep-hint">Durante la carrera, toca tu celular para darle barra a tu caballo: ¡hasta un 25 % más de potencia!</p>`
          : `<p class="pvote-ask">${esc(raceName(st))}<b>Apuestas cerradas: ¡ya largan!</b></p>${bet ? `<p class="pcr-mybet" style="--c:${st.horses[bet.horse].color}">Tu apuesta: <b>${nf(bet.amt)}</b> a <b>${esc(st.horses[bet.horse].hname)}</b></p>` : ''}`;
      } else if (st.phase === 'race' && rider) {
        body = `<div class="pcr-go" style="--c:${rider.color}"><p data-cd></p><button type="button" class="pcr-tap" data-tap><b>¡CORRE!</b><span>${esc(rider.hname)}</span><i><b data-mytps>0</b> toques por segundo</i></button><p class="pep-hint">Tu barra: <b data-mybarra>+${rider.barra} %</b> de potencia</p></div>`;
      } else if (st.phase === 'race') {
        track = true;
        const isLast = cheer && st.run && st.run.last === cheer.horse && cheer.turbos < (st.cfg.turbosPorCarrera || 0);
        body = `<p class="pvote-ask">${esc(raceName(st))}<b data-say>${esc(st.run && st.run.say ? st.run.say.text : '¡Mira la pantalla!')}</b></p><div class="pcr-track"></div>
          ${cheer ? `${mine ? `<p class="pcr-mybet" style="--c:${mine.color}">Le apostaste <b>${nf(bet.amt)}</b> a <b>${esc(mine.hname)}</b></p>` : ''}
            <button type="button" class="pcr-cheer ${isLast ? 'pcr-turbo' : ''}" data-cheer style="--c:${cheer.color}"><b>${isLast ? `🔥 ¡${esc(cheer.hname)} va último!` : `📣 ¡Dale, ${esc(cheer.hname)}!`}</b><span>${isLast ? 'Toca rápido con su barra para darle turbo' : 'Toca rápido: tu barra le da potencia a su jinete'}</span><em>Barra <b data-mybarra>+${cheer.barra} %</b></em>${isLast ? `<i style="width:${Math.min(100, (cheer.tp / st.cfg.turboToques) * 100)}%"></i>` : ''}</button>`
          : `<p class="pvote-ask"><b>¿A quién alientas?</b></p><div class="pcr-horses">${st.horses.filter((h) => !h.out).map((h) => `<button type="button" data-fan="${h.horse}" style="--c:${h.color}"><em>${h.horse + 1}</em><b>${esc(h.hname)}</b><span>${esc(h.name)}</span></button>`).join('')}</div>`}`;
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
      const key = st.phase === 'race' ? `race:${raceKey}:${!!rider}:${(cheer || {}).horse}:${st.run && st.run.last}:${st.horses.map((h) => `${h.turbos}`).join()}` : html;
      if (key !== pShown) {
        pShown = key; if (phip) { phip.stop(); phip = null; }
        box.innerHTML = html;
        const tr = box.querySelector('.pcr-track'); if (tr && track) phip = hippodrome(tr, 'phone');
      } else {
        const s = box.querySelector('[data-say]'); const t = st.run && st.run.say ? st.run.say.text : ''; if (s && t && s.textContent !== t) s.textContent = t;
        const mb = box.querySelector('[data-mybarra]'); const hb = rider || cheer; if (mb && hb && mb.textContent !== `+${hb.barra} %`) mb.textContent = `+${hb.barra} %`;
      }
      if (phip) phip.set(st);
      clearInterval(tapTimer); tapTimer = 0; clearTimeout(fastT); fastT = 0;
      // Durante la carrera el celular lee el juego más seguido (quién va último, el turbo, el relato)
      if (st.phase === 'race') fastT = setTimeout(() => { fastT = 0; window.phoneCarrera.draw(sid, token); }, rider ? 1500 : 700);
      // Mientras corre: los toques se mandan juntos cada cuarto de segundo; la cuenta regresiva en el botón del jinete
      if (st.phase === 'race') tapTimer = setInterval(() => {
        if (rider || cheer) sendTaps(sid, token);
        const cd = box.querySelector('[data-cd]'); if (cd && pst && pst.run) { const ms = pst.run.start - snow(); const t = ms > 0 ? `Largan en ${Math.ceil(ms / 1000)}` : pst.run.fin ? '¡Llegaron!' : '¡Hasta la meta!'; if (cd.textContent !== t) cd.textContent = t; }
        const mt = box.querySelector('[data-mytps]'); if (mt) { const v = dec(myTps()); if (mt.textContent !== v) mt.textContent = v; }
      }, 250);
      // Los toques: al apoyar el dedo (más rápido que el clic) y sin agrandar la pantalla
      box.onpointerdown = (e) => {
        const tap = e.target.closest('[data-tap],[data-cheer]');
        if (!tap) return;
        e.preventDefault();
        if (!pst || !pst.run || snow() < pst.run.start || pst.run.fin) return;
        taps++; hits.push(Date.now());
        tap.classList.remove('hit'); void tap.offsetWidth; tap.classList.add('hit');
      };
      box.oninput = (e) => { if (e.target.matches('[data-range]')) { amt = Number(e.target.value); const b = box.querySelector('b[data-amt]'); if (b) b.textContent = nf(amt); } };
      box.onclick = async (e) => {
        const fb = e.target.closest('[data-fan]'); if (fb) { fan = Number(fb.dataset.fan); taps = 0; sent = -1; sendTaps(sid, token); pShown = ''; window.phoneCarrera.draw(sid, token); return; }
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
