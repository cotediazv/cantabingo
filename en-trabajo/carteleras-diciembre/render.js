// Saca las carteleras (publicación 1080x1350 e historia 1080x1920) de cartelera.html con Playwright.
// Uso, desde la raíz del repositorio: node en-trabajo/carteleras-diciembre/render.js kennedy frida tobalaba
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
const OUT = path.join(__dirname, 'salida'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const port = srv.address().port;
  const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  for (const l of process.argv.slice(2)) {
    for (const f of ['post', 'historia']) {
      const p = await b.newPage({ viewport: { width: 1080, height: f === 'historia' ? 1920 : 1350 }, deviceScaleFactor: 1 });
      await p.goto(`http://localhost:${port}/en-trabajo/carteleras-diciembre/${process.env.T || 'cartelera.html'}?l=${l}&f=${f}`);
      await p.waitForSelector('body[data-listo]'); await p.waitForTimeout(300);
      const sobra = await p.evaluate(() => document.body.dataset.sobra);
      const out = path.join(OUT, `${process.env.P || 'cartelera-diciembre'}-${l}_${f}.png`);
      await p.screenshot({ path: out });
      console.log(out, 'sobra/falta', sobra);
      await p.close();
    }
  }
  await b.close(); srv.close();
})();
