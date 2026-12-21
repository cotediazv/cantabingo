# Recorta, achica y deja en public/img/ los PNG que dibujó gen.js. Uso: python3 scripts/gp-autos/fin.py /tmp/autos [hoja,frente,...]
# La hoja de la pista queda en 2560 x 1280 (cuadros de 320; gen.js ya la dibuja al cuádruple y la achica; si llega más grande, se achica con Lanczos
# sobre el color premultiplicado (los bordes sin halo oscuro) y en 256 colores con tramado suave (sin bandas).
from PIL import Image
import os, sys
import os.path as _p
R=_p.join(_p.dirname(_p.abspath(__file__)),'../../public/img/')
VIS={'hoja':(None,0),'frente':('h',400),'heroe':('h',480),'lado':('w',240)}
only=sys.argv[2].split(',') if len(sys.argv)>2 else list(VIS)
for n in ['rojo','celeste','verde','amarillo','morado']:
    for v,(mode,val) in VIS.items():
        if v not in only: continue
        src=_p.join(sys.argv[1],f'gp-auto-{n}-{v}.png')
        if not _p.exists(src): continue
        im=Image.open(src).convert('RGBA')
        if v=='hoja' and im.width>2560:  # una hoja dibujada al doble: a cuadros de 320
            im=im.convert('RGBa').resize((im.width//2,im.height//2),Image.LANCZOS).convert('RGBA')
        if mode:
            a=im.split()[3].point(lambda x:255 if x>10 else 0); bb=a.getbbox()
            im=im.crop((max(0,bb[0]-4),max(0,bb[1]-4),min(im.width,bb[2]+4),min(im.height,bb[3]+4)))
            if mode=='h': im=im.resize((round(im.width*val/im.height),val),Image.LANCZOS)
            else: im=im.resize((val,round(im.height*val/im.width)),Image.LANCZOS)
        if v=='hoja': q=im.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.FLOYDSTEINBERG)
        elif v=='lado': q=im.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE)
        else: q=im  # los grandes, a todo color (sin bandas)
        q.save(R+f'gp-auto-{n}-{v}.png',optimize=True)
        print(n,v,im.size,os.path.getsize(R+f'gp-auto-{n}-{v}.png'))
