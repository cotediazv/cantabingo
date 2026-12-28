const {chromium}=require('playwright');const path=require('path');
const J=JSON.parse(process.argv[2]);
(async()=>{const b=await chromium.launch();
for(const j of J)for(const f of ['post','historia']){const H=f==='historia'?1920:1350;
const p=await b.newPage({viewport:{width:1080,height:H}});
await p.goto('file://'+path.resolve('flyer.html')+'?'+new URLSearchParams({...j,...(j[f]||{}),f}));
await p.waitForSelector('body[data-listo]');await p.waitForTimeout(300);
const r=await p.evaluate(()=>{const g=s=>{const e=document.querySelector(s).getBoundingClientRect();return [Math.round(e.top),Math.round(e.bottom)]};return {nom:g('.nom h1'),tab:g('.tab'),lugar:g('.lugar'),krb:g('.krb'),top:g('.top h2'),logo:g('.logo')}});
const out=`canta-y-gana-${j.id}_${f}.png`;await p.screenshot({path:out});console.log(out,JSON.stringify(r));await p.close()}
await b.close()})();
