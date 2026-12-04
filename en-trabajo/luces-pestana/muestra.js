const { chromium, devices } = require('playwright');
const CSS = `
.lm-bar{overflow:visible}
.lm-tab{position:absolute;left:50%;transform:translateX(-50%);top:-30px;height:30px;padding:0 18px;border:1px solid rgba(244,191,90,.6);border-bottom:0;border-radius:12px 12px 0 0;background:#1b1a26;color:#f4bf5a;font:800 .85rem Manrope,system-ui;letter-spacing:.04em;white-space:nowrap}
.lm-bar.lm-open{top:var(--lmtop)!important;display:flex;flex-direction:column;background:#14131c!important}
.lm-x{flex:1;min-height:0;margin:2px 0 8px;border:2px dashed rgba(244,191,90,.55);border-radius:12px;padding:10px;overflow:auto;position:relative}
.lm-x .et{position:absolute;right:8px;top:6px;font:700 .7rem Manrope;color:#f4bf5a;opacity:.85}
.lm-x h4{margin:6px 0 6px;font:800 .78rem Manrope;letter-spacing:.06em;color:#bdb8d0}
.lm-x .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.lm-x .g button,.lm-x .n button{padding:10px 4px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#232232;color:#fff;font:700 .85rem Manrope}
.lm-x .n{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.lm-x .est{width:100%;margin-top:4px;padding:12px;border-radius:10px;border:1px solid #e5413a;background:rgba(229,65,58,.18);color:#fff;font:800 .9rem Manrope}
`;
(async () => {
  const b = await chromium.launch(); const out = process.argv[2];
  for (const [nom, ctxo] of [['iphone', devices['iPhone 13']], ['ipad', { viewport: { width: 820, height: 1180 } }]]) {
    const c = await b.newContext({ ...ctxo, deviceScaleFactor: 2 }); const p = await c.newPage();
    const r = await (await fetch('http://localhost:3233/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'mod', pass: 'clave-prueba' }) })).json();
    await p.goto('http://localhost:3233/'); await p.evaluate((t) => localStorage.setItem('adminToken', t), r.token);
    await p.goto('http://localhost:3233/#/karaokectl/kennedy'); await p.waitForTimeout(2500);
    await p.addStyleTag({ content: CSS });
    await p.evaluate(() => { const bar = document.querySelector('.lm-bar'); bar.querySelector('.lm-msg').hidden = true; const t = document.createElement('button'); t.className = 'lm-tab'; t.textContent = '▲ MÁS LUCES'; bar.prepend(t); });
    await p.screenshot({ path: `${out}/${nom}-1-recogido.png` });
    await p.evaluate(() => {
      const bar = document.querySelector('.lm-bar'); const f = document.querySelector('.kc-fijo'); const d = f.querySelector('.kc-tv'); const tope = d ? d.getBoundingClientRect().top : f.getBoundingClientRect().bottom;
      bar.style.setProperty('--lmtop', `${Math.round(tope) + 30}px`); bar.classList.add('lm-open');
      bar.querySelector('.lm-tab').textContent = '▼ VOLVER AL KARAOKE';
      const x = document.createElement('div'); x.className = 'lm-x';
      x.innerHTML = `<span class="et">PANEL DE CODE 4 · ejemplo</span><h4>ESCENAS</h4><div class="g">${['Previa suave', 'Show', 'Karaoke', 'Lento', 'Cumpleaños', 'Baile'].map((s) => `<button>${s}</button>`).join('')}</div>
      <h4>INTENSIDAD</h4><div class="n">${[1, 2, 3, 4, 5, 6, 7].map((s) => `<button>${s}</button>`).join('')}</div>
      <h4>CABEZAS MÓVILES</h4><div class="g">${['Escenario', 'Público', 'DJ'].map((s) => `<button>${s}</button>`).join('')}</div>
      <button class="est">⚡ ESTROBO (mantener apretado)</button>`;
      bar.querySelector('.lm-tit').after(x);
    });
    await p.screenshot({ path: `${out}/${nom}-2-desplegado.png` });
    await c.close();
  }
  await b.close();
})();
