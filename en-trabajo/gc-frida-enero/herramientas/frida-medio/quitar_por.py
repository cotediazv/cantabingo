import sys,os,numpy as np,cv2
from PIL import Image
F='/tmp/claude-0/s/538359005236/scratchpad/foco/'
def cortar(por):
  a=np.asarray(por).copy(); al=a[...,3]; ys,xs=np.where(al>40)
  cols=np.unique(xs); g=[[cols[0],cols[0]]]
  for c in cols[1:]:
    if c-g[-1][1]>18: g.append([c,c])
    else: g[-1][1]=c
  g=[w for w in g if w[1]-w[0]>30]
  right=[w for w in g if w[0]>1080]; cut=(right[0][1]+right[1][0])//2
  a[:, :cut]=0; return Image.fromarray(a),cut,right
def caja(por):
  a=(np.asarray(por)[...,3]>40).astype(np.uint8); ys,xs=np.where(a); m=np.zeros(a.shape,np.float32)
  m[ys.min()-14:ys.max()+14, xs.min()-40:xs.max()+30]=1
  return np.clip(cv2.GaussianBlur(m,(0,0),22)*1.25,0,1)
def glifo(por):
  t=(np.asarray(por)[...,3]>40).astype(np.uint8); t=cv2.dilate(t,np.ones((9,9),np.uint8)).astype(np.float32)
  return np.clip(cv2.GaussianBlur(t,(0,0),13)*1.6,0,1)
def ajuste(fin,por):
  p=fin.astype(np.float32); R,G,B=p[...,0],p[...,1],p[...,2]
  ym=(R>170)&(G>120)&(B<150)&(R-B>70)&(G-B>40)
  q=np.asarray(por); ys,xs=np.where((q[...,3]>128)&(q[...,0]>150)); py0,py1,px1=ys.min(),ys.max(),xs.max()
  # banda del intérprete: filas con amarillo en la mitad derecha, alto <30
  H=p.shape[0]; rows=ym[:,540:].sum(1)>8; best=None
  bands=[];st=None
  for i,v in enumerate(list(rows)+[False]):
    if v and st is None: st=i
    if not v and st is not None: bands.append((st,i)); st=None
  bands=[b for b in bands if 10<=b[1]-b[0]<30 and b[0]>H*0.25]
  import os
  if os.environ.get('BAND'): bands=[tuple(map(int,os.environ['BAND'].split(',')))]
  for (by0,by1) in bands:
    cols=np.where(ym[by0:by1,600:].any(0))[0]+600; bx0,bx1=cols.min(),cols.max()
    for sc in np.arange(0.95,1.12,0.0025):
      gx0=xs.min()*sc/2; gx1=px1*sc/2
      if abs((bx1-bx0)-(gx1-gx0))>6: continue
      e=abs((bx1-bx0)-(gx1-gx0))
      if best is None or e<best[0]: best=(e,sc,bx1-gx1,by0-py0*sc/2,(by0,by1))
  return best
def run(fin,porf,modelo,k,out):
  por=Image.open(porf); H2=fin.shape[0]*2
  e,sc,ox,oy,band=ajuste(fin,por); oy+=float(os.environ.get('DOY','0')); ox+=float(os.environ.get('DOX','0')); print(' ajuste escala %.4f ox %.1f oy %.1f banda %s'%(sc,ox,oy,band))
  def ub(im):
    im=im.resize((round(2160*sc),round(2700*sc)),Image.LANCZOS)
    o=Image.new('RGBA',(2160,H2),(0,0,0,0)); o.paste(im,(round(2*ox),round(2*oy))); return o
  pn,cut,right=cortar(por); P=ub(por); PN=ub(pn)
  if modelo=='caja': m0,m1=caja(P),caja(PN)
  else: m0,m1=glifo(P),glifo(PN)
  def a1(im):  # premultiplicado a 1x
    a=np.asarray(im).astype(np.float32)/255; pm=a[...,:3]*a[...,3:]
    s=lambda x: cv2.resize(x,(1080,H2//2),interpolation=cv2.INTER_AREA)
    return s(pm)*255,s(a[...,3])
  C0,A0=a1(P); C1,A1=a1(PN)
  m0=cv2.resize(m0,(1080,H2//2),interpolation=cv2.INTER_AREA); m1=cv2.resize(m1,(1080,H2//2),interpolation=cv2.INTER_AREA)
  f=fin.astype(np.float32)
  bgd=(f-C0[...,:])/np.maximum(1-A0,0.05)[...,None]
  bg=bgd/(1-k*m0)[...,None]
  hole=(A0>0.06).astype(np.uint8)
  hole=cv2.dilate(hole,np.ones((5,5),np.uint8))
  bg8=np.clip(bg,0,255).astype(np.uint8)
  # sólo rehacer la zona afectada
  zona=(np.abs(m0-m1)>0.002)|((A0-A1)>0.01)
  ys,xs=np.where(zona); y0,y1,x0,x1=ys.min()-2,ys.max()+3,xs.min()-2,xs.max()+3
  sub=bg8[y0:y1,x0:x1].copy(); hs=hole[y0:y1,x0:x1]*((A0-A1)[y0:y1,x0:x1]>0.005)
  hs=hs.astype(np.uint8); ring=cv2.dilate(hs,np.ones((9,9),np.uint8))-hs
  Y,X=np.where(hs>0); best=None
  for dy in range(-40,41,2):
    for dx in range(-120,121,3):
      if abs(dy)<22 and abs(dx)<60: continue
      try:
        sh=bg8[y0+dy:y1+dy,x0+dx:x1+dx].astype(np.float32)
        if sh.shape!=sub.shape: continue
        if (hole[y0+dy:y1+dy,x0+dx:x1+dx]*hs).any(): continue
        e=(((sh-sub.astype(np.float32))**2).sum(-1)*ring).sum()
        if best is None or e<best[0]: best=(e,dx,dy,sh)
      except Exception: pass
  print(' parche',best[1],best[2])
  if os.environ.get('INP'): best=(0,0,0,cv2.inpaint(sub.astype(np.uint8),hs,6,cv2.INPAINT_TELEA).astype(np.float32))
  w=cv2.GaussianBlur(cv2.dilate(hs,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1.5)[...,None]
  sub=sub.astype(np.float32)*(1-w)+best[3]*w
  new=sub*(1-k*m1[y0:y1,x0:x1])[...,None]
  new=new*(1-A1[y0:y1,x0:x1])[...,None]+C1[y0:y1,x0:x1]
  g=f.copy(); g[y0:y1,x0:x1]=new
  Image.fromarray(np.clip(g+.5,0,255).astype(np.uint8)).save(out,quality=95); print(out,'zona',(y0,y1,x0,x1))
if __name__=='__main__':
  fin=np.asarray(Image.open(sys.argv[1]).convert('RGB')); run(fin,F+sys.argv[2],sys.argv[3],float(sys.argv[4]),sys.argv[5])
