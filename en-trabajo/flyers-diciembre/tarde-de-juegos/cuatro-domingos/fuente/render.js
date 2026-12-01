const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=__dirname;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=u.startsWith('/fotos-trabajo/')?path.join(D,'../../..',u):path.join(D,u);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.jpg')?'image/jpeg':'image/png'});r.end(b)})}).listen(3471);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
for(const arg of process.argv.slice(2)){const [v,f]=arg.split(':');const H=f==='historia'?1920:1350;const p=await b.newPage({viewport:{width:1080,height:H},deviceScaleFactor:+(process.env.DSF||1)});
await p.goto(`http://localhost:3471/plantilla.html?p=${v}&f=${f}&color=${process.env.COLOR||''}&fcel=${process.env.FCEL||''}&dias=${encodeURIComponent(process.env.DIAS||'')}&loc=${process.env.LOC||''}`);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(700);
await p.screenshot({path:path.join(D,'..',`dom${process.env.COLOR?'-color':''}-${v}-${f}.png`)});console.log('ok',v,f);await p.close()}
await b.close();srv.close()})();
