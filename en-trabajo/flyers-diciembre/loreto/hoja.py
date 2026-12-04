import sys
from PIL import Image
d=sys.argv[1]; n='2026-12-04_mercado-kennedy_especial-divas'
a=Image.open(f'{d}/{n}_historia.png').convert('RGB').resize((540,960)); b=Image.open(f'{d}/{n}_post.png').convert('RGB').resize((540,675))
c=Image.new('RGB',(1100,960),(255,255,255)); c.paste(a,(0,0)); c.paste(b,(560,0))
import os
q=f'{d}/{n}_cuadrado.png'
if os.path.exists(q): c.paste(Image.open(q).convert('RGB').resize((270,270)),(560,690))
c.save(f'{d}/../hoja-{os.path.basename(d)}.jpg',quality=85)
