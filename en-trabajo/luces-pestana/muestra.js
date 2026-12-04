const { chromium, devices } = require('playwright');
const CSS = `
.lm-bar{overflow:visible}
.lm-tab{position:absolute;left:50%;transform:translateX(-50%);top:-30px;height:30px;padding:0 18px;border:1px solid rgba(244,191,90,.6);border-bottom:0;border-radius:12px 12px 0 0;background:#1b1a26;color:#f4bf5a;font:800 .85rem Manrope,system-ui;letter-spacing:.04em;white-space:nowrap}
.lm-bar.lm-open{top:var(--lmtop)!important;display:flex;flex-direction:column;background:#14131c!important}
.lm-bar.lm-open .lm-tit,.lm-bar.lm-open .lm-i input,.lm-bar.lm-open .lm-i span,.lm-bar.lm-open .lm-i b{display:none}
.lm-bar.lm-open .lm-i{gap:8px} .lm-bar.lm-open .lm-g{display:none}
.lm-bar.lm-open .lm-i .est{flex:1;padding:6px;border-radius:10px;border:1px solid #e5413a;background:rgba(229,65,58,.25);color:#fff;font:800 .9rem Manrope}
.lm-x{flex:1;min-height:0;display:flex;gap:8px;margin:2px 0 8px}
.lm-sc{flex:1;min-width:0;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:1fr;gap:5px}
.lm-sc button{min-height:0;padding:2px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:#232232;color:#fff;font:700 .74rem/1.1 Manrope;border-left:4px solid var(--c,#555)}
.lm-sc button.on{outline:2px solid #f4bf5a;outline-offset:-2px;background:#2e2c40}
.lm-sc .cab small{display:block;font:800 .5rem Manrope;letter-spacing:.08em;color:#f4bf5a} .lm-sc .cab{border-left-color:#f4bf5a;background:#1d1c2a}
.lm-fd{flex:none;width:96px;display:flex;flex-direction:column;align-items:center;gap:4px}
.lm-fd b{font:800 1.3rem 'Big Shoulders Display',Manrope;color:#f4bf5a;line-height:1}
.lm-fd small{font:800 .55rem Manrope;color:#bdb8d0;letter-spacing:.06em}
.lm-tr{flex:1;width:100%;position:relative;display:flex;flex-direction:column-reverse;gap:3px}
.lm-tr i{flex:1;border-radius:5px;background:#232232;border:1px solid rgba(255,255,255,.12);position:relative}
.lm-tr i.f{background:linear-gradient(90deg,#f4bf5a,#ffd98a);border-color:#f4bf5a}
.lm-tr i::after{content:attr(data-n);position:absolute;left:6px;white-space:nowrap;top:50%;transform:translateY(-50%);font:800 .62rem Manrope;color:#9a95ad}
.lm-tr i.f::after{color:#14131c}
`;
const SC = [['🌙 Stand By', '#555'], ['🎹 Previa', '#f4bf5a'], ['Balada', '#7a5cff'], ['Ámbar cálido', '#ffb347'], ['Azul profundo', '#2f6bff'], ['Morado', '#9b59ff'], ['Rosa', '#ff6fb5'], ['Cian', '#3fd0e8'], ['Karaoke', '#47b8e6'], ['Foco al artista', '#ffffff'], ['Aplausos', '#f4bf5a'], ['Pop colores', '#e0338f'], ['Rojo intenso', '#e5413a'], ['🎤 Show', '#47b8e6'], ['Karaoke fiesta', '#e0338f'], ['Barrido cabezas', '#47b8e6'], ['Rock', '#e5413a'], ['Cumpleaños', '#ff7ac8'], ['Apagón + foco', '#888'], ['🎉 Fiesta', '#e0338f']];
(async () => {
  const b = await chromium.launch(); const out = process.argv[2];
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 }); const p = await c.newPage();
  const r = await (await fetch('http://localhost:3233/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'mod', pass: 'clave-prueba' }) })).json();
  await p.goto('http://localhost:3233/'); await p.evaluate((t) => localStorage.setItem('adminToken', t), r.token);
  await p.goto('http://localhost:3233/#/karaokectl/kennedy'); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: CSS });
  const fit = await p.evaluate((SC) => {
    const bar = document.querySelector('.lm-bar'); bar.querySelector('.lm-msg').hidden = true;
    const t = document.createElement('button'); t.className = 'lm-tab'; t.textContent = '▼ VOLVER AL KARAOKE'; bar.prepend(t);
    const tope = document.querySelector('.kc-fijo .kc-tv').getBoundingClientRect().top;
    bar.style.setProperty('--lmtop', `${Math.round(tope) + 30}px`); bar.classList.add('lm-open');
    const x = document.createElement('div'); x.className = 'lm-x';
    x.innerHTML = `<div class="lm-sc">${SC.map(([n, col], i) => `<button style="--c:${col}" class="${i === 4 ? 'on' : ''}">${n}</button>`).join('')}${['🎯 Escenario'].map((n) => `<button class="cab"><small>CABEZAS</small>${n}</button>`).join('')}</div>
      <div class="lm-fd"><small>INTENSIDAD</small><b>4</b><div class="lm-tr">${['Oscuro', 'Stand By', 'Previa', 'Show', 'Show', 'Show', 'Show fuerte', 'Fiesta'].map((t, n) => `<i data-n="${n} ${t}" class="${n <= 4 && n > 0 ? 'f' : ''}"></i>`).join('')}</div></div>`;
    bar.querySelector('.lm-tit').after(x);
    const est = document.createElement('button'); est.className = 'est'; est.textContent = '⚡ Estrobo (mantener)'; bar.querySelector('.lm-off').before(est);
    const H = window.innerHeight; return [...bar.querySelectorAll('button')].map((e) => { const q = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 14), Math.round(q.height), Math.round(q.bottom), e.scrollWidth > e.clientWidth + 1]; }).filter((a) => a[1] && (a[2] > H || a[1] < 36 || a[3]));
  }, SC);
  console.log('problemas:', JSON.stringify(fit));
  await p.screenshot({ path: `${out}/celular-3-desplegado.png` });
  await b.close();
})();
