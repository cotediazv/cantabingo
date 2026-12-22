# Viernes sin foto (8, 22, 29) con el mismo fondo, haz morado y placa que la serie aprobada (medio.py)
import sys,numpy as np,cv2
sys.path.insert(0,'../foco'); from foco import haz,aplicar
from PIL import Image
D={8:'balada-italiana',22:'90s',29:'70s-onda-disco'}
NM={8:'MATÍAS FAJARDO',22:'CARLOS CLEAVER',29:'CRISTIAN PINCHEIRA'}
from PIL import ImageDraw,ImageFont
FN=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',22)
def placa(out,y_a,y_b,ramp,k):
  y=np.arange(out.shape[0],dtype=np.float32)[:,None]
  t=np.clip((y-(y_a-ramp))/ramp,0,1); t=t*t*(3-2*t); t=np.where(y>y_b,np.clip(1-(y-y_b)/40,0,1),t)
  return out*(1-k*t)[...,None]
for TIPO in 'hp':
  HH=1920 if TIPO=='h' else 1350
  bg=cv2.resize(cv2.imread('../ken/bg6_h.png' if TIPO=='h' else '../ken/bg4_p.png')[:,:,:3],(1080,HH),interpolation=cv2.INTER_AREA)
  I=haz(1920,1080,(1130,-60),(-80,1250),26,0.20,900,1220) if TIPO=='h' else haz(1350,1080,(1130,-60),(-80,880),24,0.20,620,820)
  FH=aplicar(bg,I,(150,108,236),0.66).astype(np.float32)
  for d,slug in D.items():
    capa=f'v_{d}_{TIPO}.png'; ca=np.asarray(Image.open(capa))[...,3]; rr=np.where((ca>100).sum(1)>3)[0]
    WY=int(rr[rr>ca.shape[0]*0.5].min()/2)-3
    out=placa(FH.copy(),WY,1602 if TIPO=='h' else 1040,200 if TIPO=='h' else 150,0.72)
    o=Image.fromarray(np.clip(out,0,255).astype(np.uint8)[:,:,::-1])
    x0,x1,y0=(240,840,220) if TIPO=='h' else (330,750,182); y1=WY-24
    L=Image.new('RGBA',o.size,(0,0,0,0)); dr=ImageDraw.Draw(L); col=(205,195,245,150)
    for x in range(x0,x1,14): dr.line((x,y0,min(x+7,x1),y0),fill=col); dr.line((x,y1,min(x+7,x1),y1),fill=col)
    for y in range(y0,y1,14): dr.line((x0,y,x0,min(y+7,y1)),fill=col); dr.line((x1,y,x1,min(y+7,y1)),fill=col)
    for i,t in enumerate(('F O T O   D E',' '.join(NM[d]).replace('   ','  '))):
      w=dr.textlength(t,font=FN); dr.text(((x0+x1-w)/2,(y0+y1)/2-26+i*34),t,fill=col,font=FN)
    o=o.convert('RGBA'); o.alpha_composite(L)
    c=Image.open(capa).resize((1080,HH),Image.LANCZOS); o.paste(c,(0,0),c)
    o.convert('RGB').save(f'serie/vie_2027-01-{d:02d}_{slug}_{"historia" if TIPO=="h" else "post"}.jpg',quality=95); print(d,TIPO,'WY',WY)
