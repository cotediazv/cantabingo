# Cartelera de diciembre por local (Code 2, 1 dic, pedido de Cote por Code 0: «necesito una cartelera por local»).
# Lee jobs-final.json (los mismos datos de los flyers, sacados de la cartelera de Programación) y arma datos.js
# y las miniaturas redondas (cabeza y hombros de la imagen de Rodrigo; ícono para Tarde de juegos y Tobalaba).
import json, os, re
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(A, '..')
J = json.load(open(os.path.join(R, 'jobs-final.json')))
DIAS = {'Lunes': 'Lun', 'Martes': 'Mar', 'Miércoles': 'Mié', 'Jueves': 'Jue', 'Viernes': 'Vie', 'Sábado': 'Sáb', 'Domingo': 'Dom'}
def mini(src, out):
    im = Image.open(src).convert('RGBA'); a = im.split()[3]
    x0, y0, x1, y1 = a.getbbox(); h = y1 - y0
    lado = int(h * .62)
    top = a.crop((x0, y0, x1, y0 + int(h * .22)))
    px = top.load(); xs = [x for x in range(top.width) for y in range(0, top.height, 4) if px[x, y] > 128]
    cx = x0 + (sum(xs) / len(xs) if xs else (x1 - x0) / 2)
    c = im.crop((int(cx - lado / 2), max(0, y0 - int(lado * .06)), int(cx + lado / 2), max(0, y0 - int(lado * .06)) + lado))
    c.resize((240, 240), Image.LANCZOS).save(out)
D = {}
for j in sorted(J, key=lambda j: j['name']):
    q = j['q']; m = re.match(r'(\w+) <b>(\d+)</b>', q['fecha'])
    f = q['foto']; n = j['name']
    if os.path.exists(os.path.join(A, 'circ', n + '.png')):   # imagen entera dentro del círculo (circulos.py)
        img = f'circ/{n}.png'; tipo = 'circ'
    else:
        img = '../' + f; tipo = 'icono'
    D.setdefault(q['l'], []).append({'dia': DIAS[m.group(1)], 'num': m.group(2), 'antes': q.get('antes', ''), 'titulo': q['titulo'], 'mas': q.get('mas', ''), 'img': img, 'tipo': tipo})
open(os.path.join(A, 'datos.js'), 'w').write('const DATOS=' + json.dumps(D, ensure_ascii=False, indent=1) + ';\n')
print({k: len(v) for k, v in D.items()})
