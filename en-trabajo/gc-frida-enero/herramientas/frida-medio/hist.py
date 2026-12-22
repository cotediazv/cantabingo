# Historia = post con 560 px más de fondo arriba (igual que igbar/armar.py, para las barras de Instagram)
import cv2,numpy as np,sys
O=280
for n in sys.argv[1:]:
  p=cv2.imread(n+'_pz.jpg'); o=2*O
  out=np.empty((3840,2160,3),np.uint8); out[o:o+2700]=p; out[o+2700:]=p[-1:]
  row=cv2.GaussianBlur(p[0:12].astype(np.float32).mean(0,keepdims=True),(0,0),sigmaX=60,sigmaY=0.1)
  t=np.linspace(0,1,o,dtype=np.float32)[:,None,None]; ext=row*(0.80+0.20*t**1.5)
  rng=np.random.default_rng(7); ext=ext+rng.normal(0,0.9,ext.shape).astype(np.float32)
  out[:o]=np.clip(ext+0.5,0,255).astype(np.uint8)
  k=36; w=np.linspace(1,0,k,dtype=np.float32)[:,None,None]
  out[o:o+k]=np.clip(row*w+p[:k].astype(np.float32)*(1-w)+0.5,0,255).astype(np.uint8)
  cv2.imwrite(n+'_h.jpg',cv2.resize(out,(1080,1920),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,92])
  cv2.imwrite(n+'_p.jpg',cv2.resize(p,(1080,1350),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,92])
