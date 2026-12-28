# Arma los 5 conejos de color (k-<color>-*.png) desde las piezas rojas de public/conejo-pantalla/img/ (rama main):
# cuerpo-sin-brazos.png, cuerpo.png (para la sonrisa), brazo-der.png, brazo-izq.png, brazo-izq-abierta.png.
# Uso: copiar esas 5 piezas a esta carpeta y correr: python3 colorear.py
from PIL import Image;import numpy as np,cv2
T={'rojo':None,'amarillo':50,'morado':272,'celeste':205,'verde':128}
cu=np.asarray(Image.open('cuerpo.png').convert('RGBA'));sb=np.asarray(Image.open('cuerpo-sin-brazos.png').convert('RGBA')).copy()
d=np.abs(cu.astype(int)-sb.astype(int)).sum(-1);ys,xs=np.where(d[:450]>60)
sb[ys.min()-4:ys.max()+5,xs.min()-4:xs.max()+5]=cu[ys.min()-4:ys.max()+5,xs.min()-4:xs.max()+5]
Image.fromarray(sb).save('cuerpo-sonrie.png')
for f in ['cuerpo-sonrie','brazo-der','brazo-izq','brazo-izq-abierta']:
  im=np.asarray(Image.open(f+'.png').convert('RGBA')).astype(float)/255
  rgb=im[...,:3];mx=rgb.max(-1);mn=rgb.min(-1);s=np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0)
  r,g,b=rgb[...,0],rgb[...,1],rgb[...,2]
  red=(r>g+0.06)&(r>b+0.06)&(s>0.12)&(mx>0.12)
  hsv0=cv2.cvtColor((rgb*255).astype(np.uint8),cv2.COLOR_RGB2HSV).astype(int)
  for c,h in T.items():
    out=im.copy()
    if h is not None:
      hsv=hsv0.copy();hsv[...,0][red]=int(h/2)
      if c=='amarillo': v=hsv[...,2];v[red]=np.minimum(255,v[red]*1.12+25)
      nr=cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2RGB)/255
      out[...,:3]=np.where(red[...,None],nr,rgb)
    Image.fromarray((out*255).astype(np.uint8)).save(f'k-{c}-{f}.png')
