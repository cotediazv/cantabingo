# Frida enero: Celia y Thalía de medio cuerpo (Cote, 22 dic). Post 2160x2700; cintura pegada a «DOBLE DE».
import sys,numpy as np,cv2
sys.path.insert(0,'../foco'); from foco import haz,aplicar
from PIL import Image
H,W=2700,2160
A,B=(2*1260,2*170),(2*180,2*1010)
I=haz(H,W,A,B,2*18,0.17,2*600,2*900)
tab=Image.open('../tabfri/tab.png')
# (clave, fondo, fuente, cintura en px de la fuente, alto de la cabeza/manos en el post, corrimiento x, capa, por, salida)
P={'celia':('../celia/bg_p.png','../celia/celia2.png',1500,290,0,'c_celia.png','../foco/por_f2.png','f2_pz.jpg'),
   'thalia':('../tha/bg_p.png','../tha/thalia.png',1700,320,-40,'c_thalia.png','../foco/por_f3.png','f3_pz.jpg')}
WY=1474
sel=sys.argv[1:] or list(P)
for k in sel:
  bgf,src,wst,HY,dx,capa,porf,out=P[k]
  bg=cv2.imread(bgf)[:,:,:3]; fh=aplicar(bg,I,(255,214,236),0.42).astype(np.float32)
  im=np.asarray(Image.open(src).convert('RGBA')).astype(np.float32); a=im[...,3]
  top=int(np.where((a>128).sum(1)>8)[0][0]); s=(WY-HY)/(wst-top)
  r=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
  rgb=r[...,:3]; al=np.clip(r[...,3]/255,0,1)
  ys=slice(int((top+0.45*(wst-top))*s),int(wst*s)); cols=al[ys].sum(0); cx=(cols*np.arange(cols.size)).sum()/cols.sum()
  X0=int(round(W/2-cx))+dx; Y0=int(round(HY-top*s)); h,w=al.shape
  y0=max(0,Y0); y1=min(H,Y0+h); x0=max(0,X0); x1=min(W,X0+w)
  yy=np.arange(y0,y1,dtype=np.float32)[:,None]; fade=np.clip((WY+8-yy)/20,0,1)
  Al=al[y0-Y0:y1-Y0,x0-X0:x1-X0][...,None]*fade[...,None]
  fh[y0:y1,x0:x1]=fh[y0:y1,x0:x1]*(1-Al)+rgb[y0-Y0:y1-Y0,x0-X0:x1-X0][:,:,::-1]*Al
  o=Image.fromarray(np.clip(fh,0,255).astype(np.uint8)[:,:,::-1]).convert('RGBA')
  c=Image.open(capa); o.alpha_composite(c); o.alpha_composite(tab)
  por=Image.open(porf); arr=np.asarray(o.convert('RGB')).astype(np.float32)
  t=(np.asarray(por)[...,3]>40).astype(np.uint8); t=cv2.dilate(t,np.ones((9,9),np.uint8)).astype(np.float32); mm=np.clip(cv2.GaussianBlur(t,(0,0),13)*1.6,0,1)
  arr=np.clip(arr*(1-0.6*mm[...,None]),0,255).astype(np.uint8); o=Image.fromarray(arr).convert('RGBA'); o.alpha_composite(por)
  o.convert('RGB').save(out,quality=92)
  m=al[:,:]; xs=np.where((m[max(0,HY-Y0):WY-Y0]>0.5).sum(0)>2)[0]
  print(k,'s',round(s,3),'fig x',X0+xs[0],X0+xs[-1],'top',Y0+top*s)
