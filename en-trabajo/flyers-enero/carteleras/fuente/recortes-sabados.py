# Recortes de los sábados de Frida (Canta y Gana) para la cartelera de enero.
# Fuente: foto de Canta y Gana A v3 (../../canta-y-gana-A-v3/foto.jpg, 1752x2336).
# Uso: python3 recortes-sabados.py <foto.jpg> <carpeta ene/>
import sys
from PIL import Image
n=Image.open(sys.argv[1]).convert('RGB');out_dir=sys.argv[2]
def mk(d,cx,cy,h,fx=.72):
  w=int(h*3.4);L=int(cx-fx*w);T=int(cy-h/2)
  out=Image.new('RGB',(w,h),(14,6,18));src=n.crop((max(0,L),max(0,T),min(n.width,L+w),min(n.height,T+h)));out.paste(src,(max(0,-L),max(0,-T)))
  out.resize((1080,int(1080*h/w)),Image.LANCZOS).save('%s/2027-01-%s_frida-kahlo_canta-y-gana.jpg'%(out_dir,d),quality=90)
mk('02',890,1040,480)          # las tres cantantes
mk('09',1490,1470,420,.84)     # mesa de la derecha
mk('16',765,1485,335,.74)      # mesa del centro
mk('23',215,1430,302,.74)      # mesa de la izquierda
mk('30',1100,1015,300,.75)     # la cantante de dorado, de cerca
