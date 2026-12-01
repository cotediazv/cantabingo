// Uso: node render.js kennedy:post frida:historia ... (deja cartelera-<local>-<formato>.png aquí)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..');
const T={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(3472);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
for(const a of process.argv.slice(2)){const [l,f]=a.split(':');const p=await b.newPage({viewport:{width:1080,height:f==='historia'?1920:1350}});
await p.goto(`http://localhost:3472/cartelera/${process.env.T||'cartelera.html'}?l=${l}&f=${f}&v=${process.env.V||''}`);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(600);
await p.screenshot({path:path.join(__dirname,`cartelera${process.env.V?'-'+process.env.V:''}-${l}-${f}.png`)});console.log('ok',l,f);await p.close()}
await b.close();srv.close()})();
