// Uso: DSF=1 node render.js a:post a:historia b:post b:historia  (deja k17-<o>-<f>.png aquí)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'../..');
const T={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(3476);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
for(const a of process.argv.slice(2)){const [o,f]=a.split(':');const p=await b.newPage({viewport:{width:1080,height:f==='historia'?1920:1350},deviceScaleFactor:+(process.env.DSF||1)});
await p.goto(`http://localhost:3476/noche-de-juegos/k17-nuevo/plantilla.html?o=${o}&f=${f}`);await p.waitForSelector('body[data-listo]',{timeout:20000});await p.waitForTimeout(500);
await p.screenshot({path:path.join(process.env.OUT||__dirname,`k17-${o}-${f}.png`)});console.log('ok',o,f);await p.close()}
await b.close();srv.close()})();
