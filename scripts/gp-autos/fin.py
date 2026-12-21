from PIL import Image
import os, sys
import os.path as _p
R=_p.join(_p.dirname(_p.abspath(__file__)),'../../public/img/')
for n in ['rojo','celeste','verde','amarillo','morado']:
    for v,(mode,val) in {'hoja':(None,0),'frente':('h',400),'heroe':('h',480),'lado':('w',240)}.items():
        im=Image.open(_p.join(sys.argv[1],'') + f'gp-auto-{n}-{v}.png').convert('RGBA')
        if mode:
            a=im.split()[3].point(lambda x:255 if x>10 else 0); bb=a.getbbox()
            im=im.crop((max(0,bb[0]-4),max(0,bb[1]-4),min(im.width,bb[2]+4),min(im.height,bb[3]+4)))
            if mode=='h': im=im.resize((round(im.width*val/im.height),val),Image.LANCZOS)
            else: im=im.resize((val,round(im.height*val/im.width)),Image.LANCZOS)
        q=im.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE) if v in ('hoja','lado') else im  # los grandes, a todo color (sin bandas)
        q.save(R+f'gp-auto-{n}-{v}.png',optimize=True)
        print(n,v,im.size,os.path.getsize(R+f'gp-auto-{n}-{v}.png'))
