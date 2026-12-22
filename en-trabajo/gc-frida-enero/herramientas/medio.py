# Historias con medio cuerpo en la misma proporción: cabeza en y=HY, cintura en y=WY (todas iguales)
import sys,numpy as np,cv2
sys.path.insert(0,'../foco'); from foco import haz,aplicar
from PIL import Image
HY,WY=165,1240
bg=cv2.resize(cv2.imread('../ken/bg6_h.png')[:,:,:3],(1080,1920),interpolation=cv2.INTER_AREA)
I=haz(1920,1080,(1130,-60),(-80,1250),26,0.20,900,1220); FH=aplicar(bg,I,(208,194,255),0.50).astype(np.float32)
# (archivo, cintura en px de la fuente, corrimiento x, salida, capa de texto)
P=[('../fuente/aerosmith.png',700,0,'serie/2027-01-02_mercado-kennedy_tributo-a-aerosmith_historia.jpg','c_aerosmith_h.png'),
   ('../fuente/julieta-venegas.png',680,0,'serie/2027-01-09_mercado-kennedy_tributo-a-julieta-venegas_historia.jpg','c_julieta-venegas_h.png'),
   ('../fuente/creedence.png',700,0,'serie/2027-01-16_mercado-kennedy_tributo-a-creedence_historia.jpg','c_creedence_h.png'),
   ('../fuente/cranberries.png',1340,0,'serie/2027-01-23_mercado-kennedy_tributo-a-cranberries_historia.jpg','c_cranberries_h.png'),
   ('../fuente/gipsy-kings.png',1700,0,'serie/2027-01-30_mercado-kennedy_tributo-a-gipsy-kings_historia.jpg','c_gipsy-kings_h.png'),
   ('salsa_fig.png',2400,0,'serie/vie_2027-01-15_salsa_historia.jpg','v_15_h.png')]
def placa(out,y_a,y_b,ramp,k):
  y=np.arange(out.shape[0],dtype=np.float32)[:,None]
  t=np.clip((y-(y_a-ramp))/ramp,0,1); t=t*t*(3-2*t); t=np.where(y>y_b,np.clip(1-(y-y_b)/40,0,1),t)
  return out*(1-k*t)[...,None]
rng=np.random.default_rng(7); info=[]
for f,wst,dx,dst,capa in P:
  im=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32); a=im[...,3]
  top=int(np.where((a>128).sum(1)>8)[0][0]); s=(WY-HY)/(wst-top)
  r=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
  rgb=r[...,:3]; al=np.clip(r[...,3]/255,0,1)
  if s>1:  # grano fino para que la ampliación no se vea lisa
    rgb=rgb+rng.normal(0,2.2+1.2*(s-1),rgb.shape[:2])[...,None]
  ys=slice(int(top*s),int(wst*s)); cols=al[ys].sum(0); cx=(cols*np.arange(cols.size)).sum()/cols.sum()
  X0=int(round(540-cx))+dx; Y0=int(round(HY-top*s))
  out=FH.copy(); h,w=al.shape
  y0=max(0,Y0); y1=min(1920,Y0+h,1607); x0=max(0,X0); x1=min(1080,X0+w)
  yy=np.arange(y0,y1,dtype=np.float32)[:,None]; fade=np.clip((1607-yy)/20,0,1)
  A=al[y0-Y0:y1-Y0,x0-X0:x1-X0][...,None]*fade[...,None]
  out[y0:y1,x0:x1]=out[y0:y1,x0:x1]*(1-A)+rgb[y0-Y0:y1-Y0,x0-X0:x1-X0][:,:,::-1]*A
  out=placa(out,1232,1602,220,0.72)
  o=Image.fromarray(np.clip(out,0,255).astype(np.uint8)[:,:,::-1])
  c=Image.open(capa).resize((1080,1920),Image.LANCZOS); o.paste(c,(0,0),c); o.convert('RGB').save(dst,quality=95)
  info.append((dst.split('_')[-2] if 'vie' not in dst else 'salsa',round(s,3),X0,X0+w)); print(info[-1])
