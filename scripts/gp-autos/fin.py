# Recorta, achica y deja en public/img/ los PNG que dibujó gen.js. Uso: python3 scripts/gp-autos/fin.py /tmp/autos [hoja,frente,...]
# La hoja de la pista queda en 2560 x 1280 (cuadros de 320; gen.js ya la dibuja al cuádruple y la achica; si llega más grande, se achica con Lanczos
# sobre el color premultiplicado (los bordes sin halo oscuro), a todo color con transparencia real (RGBA).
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
            # (Cote, 22 dic: «archivos bien recortados»): se achica sobre el color premultiplicado, para que el borde no tome el
            # negro del fondo transparente (sin halo ni borde oscuro)
            if mode=='h': im=im.convert('RGBa').resize((round(im.width*val/im.height),val),Image.LANCZOS).convert('RGBA')
            else: im=im.convert('RGBa').resize((val,round(im.height*val/im.width)),Image.LANCZOS).convert('RGBA')
            # sin restos de fondo: lo casi transparente (menos de 3 de 255) queda transparente del todo
            a2=im.split()[3].point(lambda x:0 if x<3 else x); im.putalpha(a2)
        # todas a todo color con su transparencia real (Cote, 22 dic): la paleta de 256 colores mezclaba la transparencia del
        # borde con la del cuerpo y dejaba el auto un poco transparente (se veía el fondo a través)
        q=im
        if v in ('hoja','lado'):
            # las chicas y la hoja, en 256 colores para que pesen poco, con la transparencia en 4 niveles (0, 85, 170 y 255): así la
            # paleta no mezcla el borde con el cuerpo y el cuerpo queda opaco del todo
            a3=im.split()[3].point(lambda x:0 if x<43 else 85 if x<128 else 170 if x<213 else 255); i2=im.copy(); i2.putalpha(a3)
            q=i2.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.FLOYDSTEINBERG if v=='hoja' else Image.Dither.NONE)
        q.save(R+f'gp-auto-{n}-{v}.png',optimize=True)
        print(n,v,im.size,os.path.getsize(R+f'gp-auto-{n}-{v}.png'))
