const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const br=await chromium.launch();const pg=await br.newPage({viewport:{width:807,height:140},deviceScaleFactor:1});
for(const j of JSON.parse(fs.readFileSync(process.argv[2]))){
 await pg.goto('about:blank');await pg.goto('file://'+__dirname+'/bar_dic15.html#'+encodeURIComponent(JSON.stringify(j)));await pg.waitForLoadState('networkidle');await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(300);
 // ajustar nombre al ancho
 await pg.evaluate(()=>Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>i.onload=r))));const w=await pg.evaluate(()=>JSON.stringify(window.lay()));
 await pg.screenshot({path:j.out,omitBackground:true,clip:{x:0,y:0,width:807,height:140}});console.log(j.out,w);}
await br.close();})();
