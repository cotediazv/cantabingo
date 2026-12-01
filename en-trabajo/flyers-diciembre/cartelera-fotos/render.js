// Uso: node render.js 1 2   (opciones de la cartelera con fotos, Mercado Kennedy, publicación 1080x1350). P='[...]' fija el collage de la 2.
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..');
const T={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(3481);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  for(const o of process.argv.slice(2)){const p=await b.newPage({viewport:{width:1080,height:1350}});
    const qs=new URLSearchParams({o});if(process.env.P)qs.set('p',process.env.P);
    await p.goto('http://localhost:3481/cartelera-fotos/cartelera.html?'+qs);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(300);
    const out=path.join(__dirname,(process.env.OUT||'.'),`cartelera-kennedy-opcion-${o}.png`);await p.screenshot({path:out});console.log('saved',out);await p.close()}
  await b.close();srv.close()})();
