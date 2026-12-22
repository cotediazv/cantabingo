import sys,numpy as np,cv2
from PIL import Image
Y=np.array([244,191,90],np.float32); C=np.array([243,238,230],np.float32)
def yel(p): R,G,B=p[...,0],p[...,1],p[...,2]; return (R>170)&(G>120)&(B<150)&(R-B>70)&(G-B>40)
def bandas(m,th=8):
  r=m.sum(1)>th; out=[];s=None
  for i,v in enumerate(list(r)+[False]):
    if v and s is None: s=i
    if not v and s is not None: out.append((s,i)); s=None
  return out
def run(f,o,recolor,quita_por):
  p=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); H=p.shape[0]
  m=yel(p); m[:int(H*0.25)]=False   # fuera la fecha de arriba
  tab_y=[b for b in bandas(m,200)]   # línea amarilla de la tabla (borde de DOBLES)
  bs=[b for b in bandas(m) if b[1]-b[0]>=10]
  t=max(bs,key=lambda b:b[1]-b[0])          # título (si está en amarillo)
  print(f.split('/')[-1],'bandas',bs)
  if recolor:
    y0,y1=t[0]-4,t[1]+4
    # tilde u otra parte amarilla justo arriba del título, bajo la línea del intérprete
    lin=[b for b in bs if b[1]<=t[0] and b[1]-b[0]<30]; ya=(lin[-1][1]+3) if lin else y0
    reg=p[ya:y1]; r,g,b=reg[...,0],reg[...,1],reg[...,2]
    a=np.clip((r-b-10)/(154-10),0,1)*((r>=g)&(g>=b-5))
    if ya<y0: a[:y0-ya]*= (yel(reg[:y0-ya])|(cv2.dilate(yel(reg[:y0-ya]).astype(np.uint8),np.ones((5,5)))>0))
    p[ya:y1]=np.clip(reg+a[...,None]*(C-Y),0,255)
    lin_y=lin[-1] if lin else None
  else:
    lin=[b for b in bs if b[1]<=t[0]+400 and b[1]-b[0]<30]
  if quita_por:
    # línea del intérprete: banda angosta más cercana arriba del título
    q=np.asarray(p); mm=yel(q)
    cand=[b for b in bandas(mm) if 10<=b[1]-b[0]<30 and b[0]>H*0.25]
    tit=max(bandas(cv2.inRange(q.astype(np.uint8),(220,215,200),(255,250,245))>0,300),key=lambda b:b[1]-b[0])
    L=[b for b in cand if b[1]<=tit[0]][-1]
    rows=mm[L[0]-2:L[1]+2]; cols=np.where(rows.any(0))[0]
    right=cols[cols>q.shape[1]//2]
    # palabras: grupos separados por huecos >9 px
    g=[[right[0],right[0]]]
    for c in right[1:]:
      if c-g[-1][1]>9: g.append([c,c])
      else: g[-1][1]=c
    g=[w for w in g if w[1]-w[0]>=20]; x0,x1=g[0]; print(' intérprete y',L,'palabras',g,'quito',(x0,x1))
    mask=np.zeros(q.shape[:2],np.uint8); mask[L[0]-4:L[1]+4,x0-6:x1+8]=255
    out=cv2.inpaint(q.astype(np.uint8)[:,:,::-1],mask,9,cv2.INPAINT_TELEA)[:,:,::-1]
    p=out.astype(np.float32)
  Image.fromarray((p+.5).astype(np.uint8)).save(o,quality=95)
R='/home/user/cantabingo/en-trabajo/gc-frida-enero/'
for n in ['2027-01-08_frida-kahlo_doble-de-marc-anthony','2027-01-15_frida-kahlo_doble-de-celia-cruz','2027-01-22_frida-kahlo_doble-de-thalia','2027-01-29_frida-kahlo_doble-de-selena']:
  rc='celia' not in n
  run(R+'serie-enero/'+n+'_post.jpg',n+'_post.jpg',rc,True)
  run(R+'historias-1080/'+n+'_historia.jpg',n+'_historia.jpg',rc,True)
