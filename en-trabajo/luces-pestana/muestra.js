const { chromium, devices } = require('playwright');
const CSS = `
.lm-bar{overflow:visible}
.lm-tab{position:absolute;left:50%;transform:translateX(-50%);top:-30px;height:30px;padding:0 18px;border:1px solid rgba(244,191,90,.6);border-bottom:0;border-radius:12px 12px 0 0;background:#1b1a26;color:#f4bf5a;font:800 .85rem Manrope,system-ui;letter-spacing:.04em;white-space:nowrap}
.lm-bar.lm-open{top:var(--lmtop)!important;display:flex;flex-direction:column;background:#14131c!important}
.lm-bar.lm-open .lm-tit,.lm-bar.lm-open .lm-i input,.lm-bar.lm-open .lm-i span,.lm-bar.lm-open .lm-i b{display:none}
.lm-bar.lm-open .lm-i{justify-content:flex-end}
.lm-x{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between;gap:8px;margin:4px 0 10px}
.lm-x .r{display:grid;gap:6px;flex:1;min-height:0}
.lm-x .r3{grid-template-columns:repeat(3,1fr);flex:2} .lm-x .r7{grid-template-columns:auto repeat(7,1fr);align-items:stretch} .lm-x .r4{grid-template-columns:auto repeat(3,1fr);align-items:stretch} .lm-x .r4 span{align-self:center;font:800 .7rem Manrope;color:#bdb8d0;padding-right:2px}
.lm-bar.lm-open .lm-i{gap:8px} .lm-bar.lm-open .lm-i .est{flex:1;padding:6px;border-radius:10px;border:1px solid #e5413a;background:rgba(229,65,58,.25);color:#fff;font:800 .9rem Manrope}
.lm-x button{min-height:0;padding:4px 2px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#232232;color:#fff;font:700 .85rem Manrope}
.lm-x .r7 span{align-self:center;font:800 .7rem Manrope;color:#bdb8d0;padding-right:2px}
.lm-x .on{background:#f4bf5a;color:#14131c}
.lm-x .est{border-color:#e5413a;background:rgba(229,65,58,.25)}
`;
(async () => {
  const b = await chromium.launch(); const out = process.argv[2];
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 }); const p = await c.newPage();
  const r = await (await fetch('http://localhost:3233/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'mod', pass: 'clave-prueba' }) })).json();
  await p.goto('http://localhost:3233/'); await p.evaluate((t) => localStorage.setItem('adminToken', t), r.token);
  await p.goto('http://localhost:3233/#/karaokectl/kennedy'); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: CSS });
  await p.evaluate(() => { const bar = document.querySelector('.lm-bar'); bar.querySelector('.lm-msg').hidden = true; const t = document.createElement('button'); t.className = 'lm-tab'; t.textContent = '▲ MÁS LUCES'; bar.prepend(t); });
  await p.screenshot({ path: `${out}/celular-1-recogido.png` });
  const fit = await p.evaluate(() => {
    const bar = document.querySelector('.lm-bar'); const f = document.querySelector('.kc-fijo'); const tope = f.querySelector('.kc-tv').getBoundingClientRect().top;
    bar.style.setProperty('--lmtop', `${Math.round(tope) + 30}px`); bar.classList.add('lm-open');
    bar.querySelector('.lm-tab').textContent = '▼ VOLVER AL KARAOKE';
    const x = document.createElement('div'); x.className = 'lm-x';
    x.innerHTML = `<div class="r r3">${['Previa suave', 'Show', 'Karaoke', 'Lento', 'Cumpleaños', 'Baile'].map((s, i) => `<button class="${i === 1 ? 'on' : ''}">${s}</button>`).join('')}</div>
      <div class="r r7"><span>INTENSIDAD</span>${[1, 2, 3, 4, 5, 6, 7].map((s) => `<button class="${s === 5 ? 'on' : ''}">${s}</button>`).join('')}</div>
      <div class="r r4"><span>CABEZAS&nbsp;&nbsp;&nbsp;</span>${['Escenario', 'Público', 'DJ'].map((s) => `<button>${s}</button>`).join('')}</div>`;
    const est = document.createElement('button'); est.className = 'est'; est.textContent = '⚡ Estrobo (mantener)'; bar.querySelector('.lm-off').before(est);
    bar.querySelector('.lm-tit').after(x);
    const H = window.innerHeight; return [...bar.querySelectorAll('button')].filter((e) => e.offsetParent).map((e) => { const q = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 12), Math.round(q.top), Math.round(q.bottom), Math.round(q.height)]; }).filter((a) => a[2] > H || a[3] < 34);
  });
  console.log('cortados o chicos:', JSON.stringify(fit));
  await p.screenshot({ path: `${out}/celular-2-desplegado.png` });
  await b.close();
})();
