# Historias con medio cuerpo en la misma proporción: cabeza en y=HY, cintura en y=WY (todas iguales)
import sys,numpy as np,cv2
sys.path.insert(0,'../foco'); from foco import haz,aplicar
from PIL import Image
import sys as _s
TIPO=_s.argv[1] if len(_s.argv)>1 else 'h'
HY,WY,HH,BOT,PL=((548,1248,1920,1607,(1248,1602,260,0.72)) if TIPO=='h' else (368,753,1350,1045,(753,1040,190,0.72)))
bg=cv2.resize(cv2.imread('../ken/bg6_h.png' if TIPO=='h' else '../ken/bg4_p.png')[:,:,:3],(1080,HH),interpolation=cv2.INTER_AREA)
I=haz(1920,1080,(1130,-60),(-80,1250),26,0.20,900,1220) if TIPO=='h' else haz(1350,1080,(1130,-60),(-80,880),24,0.20,620,820); FH=aplicar(bg,I,(150,108,236),0.66).astype(np.float32)
# (archivo, cintura en px de la fuente, corrimiento x, salida, capa de texto)
P=[('../fuente/aerosmith-alta.png',3069,0,'serie/2027-01-02_mercado-kennedy_tributo-a-aerosmith_historia.jpg','c_aerosmith_h.png'),
   ('../fuente/julieta-venegas-alta.png',2720,0,'serie/2027-01-09_mercado-kennedy_tributo-a-julieta-venegas_historia.jpg','c_julieta-venegas_h.png'),
   ('../fuente/creedence-alta.png',3743,0,'serie/2027-01-16_mercado-kennedy_tributo-a-creedence_historia.jpg','c_creedence_h.png'),
   ('../fuente/cranberries-alta.png',4324,0,'serie/2027-01-23_mercado-kennedy_tributo-a-cranberries_historia.jpg','c_cranberries_h.png'),
   ('../fuente/gipsy-kings.png',1700,0,'serie/2027-01-30_mercado-kennedy_tributo-a-gipsy-kings_historia.jpg','c_gipsy-kings_h.png'),
   ('salsa_fig_color.png',2400,40,'serie/vie_2027-01-15_salsa_historia.jpg','v_15_h.png'),
   ('../fuente/matias-fajardo-alta.png',2350,0,'serie/vie_2027-01-08_balada-italiana_historia.jpg','v_8_h.png'),
   ('../fuente/cristian-pincheira-alta.png',3750,0,'serie/vie_2027-01-29_70s-onda-disco_historia.jpg','v_29_h.png')]
import sys as _q
if len(_q.argv)>2: P=[p for p in P if any(k in p[3] for k in _q.argv[2].split(','))]
def placa(out,y_a,y_b,ramp,k):
  y=np.arange(out.shape[0],dtype=np.float32)[:,None]
  t=np.clip((y-(y_a-ramp))/ramp,0,1); t=t*t*(3-2*t); t=np.where(y>y_b,np.clip(1-(y-y_b)/40,0,1),t)
  return out*(1-k*t)[...,None]
rng=np.random.default_rng(7); info=[]
for f,wst,dx,dst,capa in P:
  if TIPO=='h' and 'balada' in dst: dx=-72
  if TIPO=='p': dst=dst.replace('_historia','_post'); capa=capa.replace('_h.png','_p.png')
  ca=np.asarray(Image.open(capa))[...,3]; rr=np.where((ca>100).sum(1)>3)[0]
  HY=int(rr[rr<ca.shape[0]*0.2].max()/2)+(40 if TIPO=='h' else 34)   # cabeza casi arriba, justo bajo la fecha y MERCADO
  WY=int(rr[rr>ca.shape[0]*0.5].min()/2)-3                            # cintura pegada a la línea chica del título
  HY=WY-int(round(0.95*(WY-HY)))   # Cote: «un pelito» más chicas (5 %), cintura fija en el título
  PL=(WY,1602 if TIPO=='h' else 1040,200 if TIPO=='h' else 150,0.72)
  im=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32); a=im[...,3]
  top=int(np.where((a>128).sum(1)>8)[0][0]); s=(WY-HY)/(wst-top)
  bot_src=int(np.where((a>128).sum(1)>8)[0][-1])
  if HY+(bot_src-top)*s<WY+6: s=(WY+6-HY)/(bot_src-top)   # foto corta: se agranda hasta tocar el título
  baja=0
  r=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
  rgb=r[...,:3]; al=np.clip(r[...,3]/255,0,1)
  if s>1:  # grano fino para que la ampliación no se vea lisa
    rgb=rgb+rng.normal(0,2.2+1.2*(s-1),rgb.shape[:2])[...,None]
  ys=slice(int(top*s),int(wst*s)); cols=al[ys].sum(0); cx=(cols*np.arange(cols.size)).sum()/cols.sum()
  X0=int(round(540-cx))+dx; Y0=int(round(HY-top*s))+baja
  h,w=al.shape
  fig=al[max(0,HY-Y0):WY-Y0]; colsum=(fig>0.5).sum(0); xs=np.where(colsum>2)[0]; L,R=X0+xs[0],X0+xs[-1]
  if R-L<1060 and (L<10 or R>1070): X0+=int(np.clip(540-(L+R)/2,10-L,1070-R)); L,R=X0+xs[0],X0+xs[-1]   # que nada quede cortado
  if TIPO=='h' and 'balada' in dst: X0+=1025-R; L,R=X0+xs[0],X0+xs[-1]   # dedos a 50 px o más del borde derecho (diseñador)
  corte=(max(0,-L),max(0,R-1079))
  out=FH.copy()
  y0=max(0,Y0); y1=min(HH,Y0+h,BOT); x0=max(0,X0); x1=min(1080,X0+w)
  yy=np.arange(y0,y1,dtype=np.float32)[:,None]; fe=min(Y0+h-2,WY+4); fade=np.clip((fe-yy)/10,0,1)   # corte en la cintura, borde suave de 10 px, nada bajo la línea
  A=al[y0-Y0:y1-Y0,x0-X0:x1-X0][...,None]*fade[...,None]
  out[y0:y1,x0:x1]=out[y0:y1,x0:x1]*(1-A)+rgb[y0-Y0:y1-Y0,x0-X0:x1-X0][:,:,::-1]*A
  out=placa(out,*PL)
  o=Image.fromarray(np.clip(out,0,255).astype(np.uint8)[:,:,::-1])
  c=Image.open(capa).resize((1080,HH),Image.LANCZOS); o.paste(c,(0,0),c); o.convert('RGB').save(dst,quality=95)
  info.append((dst.split('_')[-2] if 'vie' not in dst else 'salsa',round(s,3),X0,X0+w)); print(info[-1],'HY',HY,'WY',WY,'ancho fig',R-L,'cortado izq/der',corte)
