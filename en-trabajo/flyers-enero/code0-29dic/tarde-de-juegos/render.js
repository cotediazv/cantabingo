const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const srv=http.createServer((q,r)=>{const p=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.html')?'text/html':''});r.end(d)})}).listen(3491,async()=>{
 const b=await chromium.launch();
 for(const f of (process.argv[2]||'post,historia').split(',')){const H=f=='post'?1350:1920;const pg=await b.newPage({viewport:{width:1080,height:H}});
  await pg.goto('http://localhost:3491/flyer.html?f='+f);await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(1500);
  await pg.screenshot({path:'dom-'+f+'.png'});await pg.screenshot({path:'tarde-de-juegos-conejos_'+f+'.jpg',type:'jpeg',quality:92});console.log(f)}
 await b.close();srv.close()});
