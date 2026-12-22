const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const jobs=JSON.parse(fs.readFileSync(process.argv[2]));
for(const j of jobs){const p=await b.newPage({viewport:{width:1080,height:j.H},deviceScaleFactor:2});
await p.goto('file://'+path.resolve('capa.html')+'?j='+encodeURIComponent(JSON.stringify(j)));
await p.waitForSelector('body[data-listo]');await p.waitForTimeout(300);
await p.screenshot({path:j.out,omitBackground:true});
const r={};for(const s of ['.tit h2','.nom h1','.nom small','#foto']){const bb=await p.$(s);if(bb)r[s]=await bb.boundingBox();}
console.log(j.out,JSON.stringify(r));await p.close()}
await b.close()})();
