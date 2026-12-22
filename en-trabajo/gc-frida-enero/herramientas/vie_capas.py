import json,subprocess,numpy as np
from PIL import Image
V={"acc":"#A68CF0","fecha":"#f4bf5a","kl":"#f3ece0","kla":"#f4bf5a","tit":"#A68CF0","ls":"3px","onbg":"#2f2846","onln":"#A68CF0"}
N='<span style="text-transform:none">s</span>'
D0={8:("Balada Italiana","Matías Fajardo","balada-italiana"),15:("Salsa","Miguel Ángel Caballero","salsa"),22:("90"+N,"Carlos Cleaver","90s"),29:("70"+N+" & Onda Disco","Cristian Pincheira","70s-onda-disco")}
D={k:v for k,v in D0.items() if k!=15}
jobs=[]
for d,(e,c,s) in D.items():
  base=dict(dia=f"Viernes <b>{d:02d}</b> · Enero",por=None,nom="Especial "+e,lin=f'<span style="color:#f3ece0">por {c}</span>',lab="Especial",lnEnd=740)
  sh=sp=""
  if False:
    sh=f'<div class=slot style="left:240px;top:170px;width:600px;height:1000px">FOTO DE<br>{c.upper()}</div>'
    sp=f'<div class=slot style="left:330px;top:150px;width:420px;height:540px">FOTO DE<br>{c.upper()}</div>'
  jobs.append(dict(base,H=1920,out=f"v_{d}_h.png",dt=69,kt=1247,ht=1295,hb=1501,pk=1513,tt=1592,pt=1749,fmax=232,extra=sh,v=dict(V,ps="64px")))
  jobs.append(dict(base,H=1350,out=f"v_{d}_p.png",dt=62,kt=752,ht=792,hb=948,pk=968,tt=1030,pt=1191,fmax=176,extra=sp,v=dict(V,ps="50px")))
from centro import medir
for it in range(3):
  json.dump(jobs,open('jobs_v3.json','w'),ensure_ascii=False)
  subprocess.run(['node','render.js','jobs_v3.json'],check=True,stdout=subprocess.DEVNULL)
  for j in jobs:
    kl1,t0,t1,p0=medir(j['out']); a_=t0-kl1-1; b_=p0-t1-1; j['kdy']=j.get('kdy',0)+(a_-b_); j['_m']=(a_,b_)
for j in jobs: print('centrado',j['out'],j['_m'])
