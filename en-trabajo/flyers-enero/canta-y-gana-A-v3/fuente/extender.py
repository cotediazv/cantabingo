# Extiende la foto a 9:16 sin IA: arriba pared oscura con las flores de los lados en espejo; abajo el público en espejo, difuminado.
import sys
from PIL import Image, ImageFilter, ImageDraw
src,out,T=sys.argv[1],sys.argv[2],int(sys.argv[3])  # T: px de la foto original que se agregan arriba
n=Image.open(src).convert('RGB');W,H=n.size;HT=round(W*16/9);B=HT-T-H
import numpy as np
fill=tuple(int(v) for v in np.asarray(n.crop((int(W*.3),0,int(W*.7),12))).reshape(-1,3).mean(0))
e=Image.new('RGB',(W,HT),fill);e.paste(n,(0,T))
top=n.crop((0,0,W,T)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(6))
m=Image.new('L',(W,T),0);d=ImageDraw.Draw(m)  # deja solo los lados (flores); el centro, pared negra
for x in range(W):
  c=abs(x-W/2)/(W/2);a=0 if c<.62 else min(255,int((c-.62)/.12*255))
  d.line([(x,0),(x,T)],fill=a)
e.paste(top,(0,0),m)
seam=e.crop((0,T-40,W,T+40)).filter(ImageFilter.GaussianBlur(14));g=Image.linear_gradient('L').resize((W,80));g=Image.eval(g,lambda v:255-abs(v-128)*2);e.paste(seam,(0,T-40),g)
bot=n.crop((0,H-B,W,H)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(10))
e.paste(bot,(0,T+H))
e.save(out,quality=94);print(e.size,B)
