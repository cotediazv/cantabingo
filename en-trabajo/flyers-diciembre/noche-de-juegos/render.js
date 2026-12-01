// Uso: node render.js k03:post t04:historia ...  (deja noche-<k>-<f>.png aquí)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..');
const T={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(3475);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
for(const a of process.argv.slice(2)){const [k,f]=a.split(':');const p=await b.newPage({viewport:{width:1080,height:f==='historia'?1920:1350},deviceScaleFactor:+(process.env.DSF||1)});
await p.goto(`http://localhost:3475/noche-de-juegos/plantilla.html?k=${k}&f=${f}&color=${process.env.COLOR||''}&fcel=${process.env.FCEL||''}&cels=${process.env.CELS||''}&dias=${encodeURIComponent(process.env.DIAS||'')}&loc=${process.env.LOC||''}`);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(700);
await p.screenshot({path:path.join(__dirname,`noche${process.env.COLOR?'-color':''}-${k}-${f}.png`)});console.log('ok',k,f);await p.close()}
await b.close();srv.close()})();
