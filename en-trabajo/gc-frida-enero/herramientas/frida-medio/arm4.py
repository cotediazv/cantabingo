import os
HYT=int(os.environ.get('HYT','290')); WYT=int(os.environ.get('WYT','1480'))
SF=float(os.environ.get('SF','0.7'))
# Frida: Celia y Thalía de medio cuerpo, título en sus proporciones reales de lado a lado.
# Post 2160x2700 y historia 2160x3840 armada en su propio formato (fecha arriba, pie hasta abajo).
import sys,json,subprocess,numpy as np,cv2
sys.path.insert(0,'../foco'); from foco import haz,aplicar
from PIL import Image
tab=Image.open('../tabfri/tab.png')
# clave: fondo, fuente, cintura px fuente, corrimiento x, texto, día, por, nf(1x), alto de cabeza/manos (1x, post / historia)
C={'f2':('../celia/bg_p.png','../celia/celia2.png',1500,0,'Celia Cruz','15','../foco/por_f2.png',300,145,200),
   'f3':('../tha/bg_p.png','../tha/thalia.png',1700,-40,'Thalía','22','../foco/por_f3.png',423,160,215)}
def capa(k,H,dt,nt,lm,nf,out):
  _,_,_,_,n,d,_,_,_,_=C[k]
  j=[{"H":H,"out":out,"sy":nt-42,"sh":340,"dt":dt,"dr":284,"nt":nt,"ls":26,"lm":lm,"nf":nf,"d":d,"n":n}]
  json.dump(j,open('_j.json','w')); r=subprocess.run(['node','capa.js','_j.json'],capture_output=True,text=True).stdout
  return json.loads(r.split(' ',1)[1])
def fondo_h(bgf):
  bg=cv2.imread(bgf)[:,:,:3]; H=np.zeros((3840,2160,3),np.uint8); d=80
  H[d:d+400]=bg[0:400]; H[d+400:3152]=cv2.resize(bg[400:1900],(2160,3152-d-400),interpolation=cv2.INTER_CUBIC)
  row=cv2.GaussianBlur(bg[0:12].astype(np.float32).mean(0,keepdims=True),(0,0),sigmaX=60,sigmaY=0.1)
  t=np.linspace(0,1,d,dtype=np.float32)[:,None,None]; H[:d]=np.clip(row*(0.9+0.1*t),0,255).astype(np.uint8)
  H[3152:]=bg[1899:1900]; return H
def figura(fh,src,wst,HY,WY,dx,S=None,evita=None):
  im=np.asarray(Image.open(src).convert('RGBA')).astype(np.float32); a=im[...,3]
  top=int(np.where((a>128).sum(1)>8)[0][0]); s=(WY-HY)/(wst-top)
  xs=np.where((a[top:wst]>128).sum(0)>2)[0]; s=min(s,(fh.shape[1]-80)/(xs[-1]-xs[0]))
  if S: s=S; top=int(round(wst-(WY-HY)/s))   # que no se corte a los lados
  r=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
  rgb=r[...,:3]; al=np.clip(r[...,3]/255,0,1); W=fh.shape[1]; Hh=fh.shape[0]
  ys=slice(int((top+0.45*(wst-top))*s),int(wst*s)); cols=al[ys].sum(0); cx=(cols*np.arange(cols.size)).sum()/cols.sum()
  X0=int(round(W/2-cx))+dx; Y0=int(round(HY-top*s)); h,w=al.shape
  y0=max(0,Y0); y1=min(Hh,Y0+h); x0=max(0,X0); x1=min(W,X0+w)
  yy=np.arange(y0,y1,dtype=np.float32)[:,None]; fade=np.clip((WY+8-yy)/20,0,1)
  Al=al[y0-Y0:y1-Y0,x0-X0:x1-X0][...,None]*fade[...,None]
  if evita is not None: Al=Al*(1-evita[y0:y1,x0:x1])[...,None]
  fh[y0:y1,x0:x1]=fh[y0:y1,x0:x1]*(1-Al)+rgb[y0-Y0:y1-Y0,x0-X0:x1-X0][:,:,::-1]*Al
def por_halo(o,por):
  arr=np.asarray(o.convert('RGB')).astype(np.float32)
  t=(np.asarray(por)[...,3]>40).astype(np.uint8); t=cv2.dilate(t,np.ones((9,9),np.uint8)).astype(np.float32); mm=np.clip(cv2.GaussianBlur(t,(0,0),13)*1.6,0,1)
  o=Image.fromarray(np.clip(arr*(1-0.6*mm[...,None]),0,255).astype(np.uint8)).convert('RGBA'); o.alpha_composite(por); return o
def mover(im,dy,H):
  o=Image.new('RGBA',(2160,H),(0,0,0,0)); o.paste(im,(0,dy)); return o
for k in (sys.argv[1:] or list(C)):
  bgf,src,wst,dx,n,d,porf,nf,hp,hh=C[k]; por0=Image.open(porf)
  # POST: nombre con su borde de abajo pegado a la tabla (1x 1022)
  capb=1022; top_h1=capb-round(0.824*nf); lm=10 if k=='f2' else 73; nt=top_h1-35-lm
  r=capa(k,1350,62,nt,lm,nf,'_cp.png')
  bg=cv2.imread(bgf)[:,:,:3]; I=haz(2700,2160,(2520,340),(360,2020),36,0.17,1200,1800)
  fh=aplicar(bg,I,(255,214,236),0.42).astype(np.float32)
  if k=='f3':
    yy=np.arange(2700,dtype=np.float32)[:,None]; xx=np.arange(2160,dtype=np.float32)[None,:]; corte=272-20*np.clip((xx-1080)/40,0,1)+(420-252)*np.clip((xx-1400)/60,0,1); m=np.clip((corte-yy)/20+1,0,1)   # bajo la fecha y, junto al logo, bajo el logo   # borde de arriba de la foto bajo la fecha, fundido corto
    figura(fh,src,wst,HYT,WYT,dx)   # manos completas bajo la fecha; cintura detrás del título
  else: figura(fh,src,wst,2*hp,2*(nt-5),dx)
  o=Image.fromarray(np.clip(fh,0,255).astype(np.uint8)[:,:,::-1]).convert('RGBA'); o.alpha_composite(Image.open('_cp.png')); o.alpha_composite(tab)
  o=por_halo(o,mover(por0,2*(nt-742),2700)); o.convert('RGB').save(k+'_pz.jpg',quality=92)
  post=o.convert('RGB'); post.resize((1080,1350),Image.LANCZOS).save(k+'_p.jpg',quality=92)
  print(k,'post nt',nt,'h1',r['.nom h1'])
  # HISTORIA: tabla en 1x 1581, KRB termina en 1860
  capb=1567; top_h1=capb-round(0.824*nf); nt=top_h1-35-lm
  r=capa(k,1920,102,nt,lm,nf,'_ch.png')
  hb=fondo_h(bgf); I=haz(3840,2160,(2520,420),(360,2900),36,0.17,1200,1800)
  fh=aplicar(hb,I,(255,214,236),0.42).astype(np.float32); figura(fh,src,wst,2*hh,2*(nt-5),dx)
  o=Image.fromarray(np.clip(fh,0,255).astype(np.uint8)[:,:,::-1]).convert('RGBA'); o.alpha_composite(Image.open('_ch.png'))
  o=por_halo(o,mover(por0,2*(nt-742),3840))
  strip=post.crop((0,2052,2160,2700)); o=o.convert('RGB'); o.paste(strip,(0,3152))
  a=np.asarray(o).copy(); a[3800:]=a[3799]; o=Image.fromarray(a)
  o.resize((1080,1920),Image.LANCZOS).save(k+'_h.jpg',quality=92); o.save(k+'_hz.jpg',quality=92)
  print(k,'hist nt',nt,'h1',r['.nom h1'])
