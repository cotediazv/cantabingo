// Uso: J=trabajos.json O=carpeta DSF=2 node render-hd.js  — cada trabajo puede llevar "tpl" (plantilla) y "fmt" (post/historia/ambos)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');const D=__dirname;
const srv=http.createServer((q,r)=>{const f=path.join(D,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(b)})}).listen(3461);
const JOBS=JSON.parse(fs.readFileSync(path.join(D,process.env.J),'utf8'));const DSF=+(process.env.DSF||1);
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
 for(const j of JOBS){for(const f of (j.fmt||'post,historia').split(',')){const H=f==='historia'?1920:f==='cuadrado'?1080:1350;
  const p=await b.newPage({viewport:{width:1080,height:H},deviceScaleFactor:DSF});
  await p.goto(`http://localhost:3461/${j.tpl||'flyer.html'}?${new URLSearchParams({...j.q,f})}`);
  await p.waitForLoadState('networkidle');await p.evaluate(()=>document.fonts.ready);await p.waitForSelector('body[data-listo]');await p.waitForTimeout(400);
  await p.evaluate(()=>window.__guard&&window.__guard());await p.waitForTimeout(250);
  const out=path.join(D,process.env.O,`${j.name}_${f}.png`);await p.screenshot({path:out});
  if(process.env.MEDIR){const m=await p.evaluate(()=>{const im=document.getElementById('foto');if(!im||!im.naturalWidth)return null;const t=im.style.transform;im.style.transform='';const tr=im.style.translate,sc0=im.style.scale;im.style.translate='';im.style.scale='';const bx=im.getBoundingClientRect();im.style.transform=t;im.style.translate=tr;im.style.scale=sc0;const mm=(t||'').match(/scale\(([-\d.]+)\)/);const sc=(mm?+mm[1]:1)*(+sc0||1);const k=Math.min(bx.width/im.naturalWidth,bx.height/im.naturalHeight);return {src:im.getAttribute('src'),nw:im.naturalWidth,nh:im.naturalHeight,factor:+(k*sc).toFixed(3)}});console.log('MEDIDA',j.name,f,JSON.stringify(m))}
  await p.close()}}
 await b.close();srv.close()})();
