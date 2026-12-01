// Graba anim.html cuadro a cuadro (30 cps) y arma el video con ffmpeg. Uso: node grabar.js <segundos-muestra opcional>
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const {execSync}=require('child_process');
const R=path.join(__dirname,'fd');const T={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const srv=http.createServer((q,r)=>{const f=path.join(R,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0);
const FR=path.join(__dirname,'frames');fs.rmSync(FR,{recursive:true,force:true});fs.mkdirSync(FR);
const SOLO=process.argv[2]?process.argv[2].split(',').map(Number):null;
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto(`http://localhost:${srv.address().port}/anim.html`);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(800);
const D=36,F=30;const ts=SOLO||[...Array(D*F).keys()].map(i=>i/F);
for(let i=0;i<ts.length;i++){await p.evaluate((t)=>window.ir(t),ts[i]);await p.screenshot({path:path.join(FR,`f${String(i).padStart(5,'0')}.jpg`),type:'jpeg',quality:95});}
await b.close();srv.close();
if(!SOLO){execSync(`ffmpeg -v error -y -framerate 30 -i ${FR}/f%05d.jpg -vf "scale=720:1280:flags=lanczos,format=yuv420p" -an -c:v libx264 -profile:v main -level 3.1 -preset slow -crf 27 -maxrate 900k -bufsize 1800k -movflags +faststart ${path.join(__dirname,'kennedy-animada.mp4')}`);console.log('video listo');}
else console.log('cuadros', ts.length);
})();
