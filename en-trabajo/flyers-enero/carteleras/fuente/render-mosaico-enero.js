// Uso: node render-mosaico.js kennedy:post kennedy:historia frida:post ...  → cartelera-<local>-<formato>.png (mosaico con luces de colores)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..');
const T={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(3483);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  for(const a of process.argv.slice(2)){const [l,f]=a.split(':');const H=f==='historia'?1920:1350;const p=await b.newPage({viewport:{width:1080,height:H},deviceScaleFactor:+(process.env.DSF||1)});
    await p.goto(`http://localhost:3483/cartelera-fotos/mosaico-enero.html?l=${l}&f=${f}`);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(300);
    const out=path.join(__dirname,process.env.OUT||'.',`cartelera-enero-${l}-${f}.png`);await p.screenshot({path:out});console.log('saved',out);await p.close()}
  await b.close();srv.close()})();
