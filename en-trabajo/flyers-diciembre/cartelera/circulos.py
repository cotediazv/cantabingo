# Imágenes redondas para la cartelera. REGLA DE COTE (1 dic): «Las imagenes se deben verse sin cortar dentro de el circulo».
# La imagen va ENTERA dentro del círculo (encajada, centrada, con aire), sobre un foco del color del local; el círculo no
# corta cabeza, brazos, instrumentos ni a nadie de un grupo. Solo el corte recto que ya trae el recorte de Rodrigo por
# abajo se funde. Las de Tarde de juegos salen de las capturas reales de cada domingo (no de la bolita con dado).
import json, os, re, math
from PIL import Image, ImageDraw, ImageFilter
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(A, '..')
TJ = os.path.join(R, 'tarde-de-juegos', 'cuatro-domingos', 'fuente')
COL = {'kennedy': (71, 184, 230), 'frida': (224, 51, 143), 'tobalaba': (229, 65, 58)}
N = 480; AIRE = .43  # radio útil (de 0,5): deja aire dentro del borde
def fondo(c):
    im = Image.new('RGBA', (N, N), (21, 19, 30, 255)); px = im.load()
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - N / 2, y - N * .62) / (N * .62); k = max(0, 1 - d) ** 1.4 * .75
            px[x, y] = tuple(int(21 * (1 - k) + c[i] * k) for i in range(3)) + (255,)
    return im
def redondo(im):
    m = Image.new('L', (N * 4, N * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, N * 4 - 1, N * 4 - 1), 255)
    im.putalpha(m.resize((N, N), Image.LANCZOS)); return im
def persona(src, c, out):
    im = Image.open(src).convert('RGBA'); im = im.crop(im.split()[3].getbbox())
    w, h = im.size; a = im.split()[3]
    sm = a.resize((max(1, w // 6), max(1, h // 6))); spx = sm.load()
    pts = [(x / sm.width, y / sm.height) for y in range(sm.height) for x in range(sm.width) if spx[x, y] > 100 and y / sm.height < .86]
    cx = sum(p[0] for p in pts) / len(pts)
    best = None
    for yb in [i / 100 for i in range(70, 101)]:
        lo, hi = .05, 2.0
        for _ in range(30):
            s = (lo + hi) / 2; sh = s; sw = s * w / h
            ok = all(math.hypot((px_ - cx) * sw, yb - (1 - py) * sh - .5) <= AIRE for px_, py in pts)
            lo, hi = (s, hi) if ok else (lo, s)
        if not best or lo > best[0]: best = (lo, yb)
    s, yb = best; H = int(s * N); W = int(H * w / h)
    fig = im.resize((W, H), Image.LANCZOS)
    g = Image.new('L', (1, H), 255); gp = g.load()
    for y in range(H):
        t = y / H; gp[0, y] = 255 if t < .82 else int(255 * max(0, 1 - (t - .82) / .16))
    fa = Image.composite(fig.split()[3], Image.new('L', fig.size, 0), g.resize(fig.size))
    fig.putalpha(fa)
    bg = fondo(c); bg.alpha_composite(fig, (int(N * (.5 - cx * W / N)), int(N * yb) - H))
    redondo(bg).save(out)
def rect(src, box, c, out, circ=False):
    im = Image.open(src).convert('RGBA').crop(box); w, h = im.size
    if circ:  # el elemento ya es redondo (bolita, rueda): ocupa el círculo con aire
        d = int(N * 2 * AIRE); im = im.resize((d, d), Image.LANCZOS)
        m = Image.new('L', (d * 4, d * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, d * 4 - 1, d * 4 - 1), 255); im.putalpha(m.resize((d, d), Image.LANCZOS))
    else:     # rectángulo entero dentro del círculo: la media diagonal mide el radio útil
        k = (2 * AIRE * N) / math.hypot(w, h); im = im.resize((int(w * k), int(h * k)), Image.LANCZOS)
    bg = fondo(c); bg.alpha_composite(im, ((N - im.width) // 2, (N - im.height) // 2)); redondo(bg).save(out)
J = json.load(open(os.path.join(R, 'jobs-final.json')))
# en la cartelera, la opción de Rodrigo más compacta de esos shows (llena mejor el círculo sin cortarla; pedido de Code 0, 1 dic)
ALT = {'george-michael': 'fotos-trabajo/K01-George-Michael-2-historia.png', 'miguel-bose': 'fotos-trabajo/K04-Miguel-Bose-2-post.png', 'yuri': 'fotos-trabajo/F07-Yuri-2-post.png'}
# Tobalaba: el círculo de los flyers de Rodrigo, completo y con su aro (fotos-trabajo/tob/, no va al repositorio)
TOB = {'rock-90': 'fotos-trabajo/tob/2026-12-04_rock-90s_flyer-rodrigo-1-circulo.png', 'divas': 'fotos-trabajo/tob/2026-12-11_divas-latinas_flyer-rodrigo-circulo.png', 'rock-a-la-carta': 'fotos-trabajo/tob/rock-a-la-carta-oct-circulo.png'}
for j in J:
    q = j['q']; n = j['name']; c = COL[q['l']]
    alt = next((v for k, v in ALT.items() if k in n), None)
    tob = next((v for k, v in TOB.items() if k in n), None)
    if tob:
        Image.open(os.path.join(R, tob)).resize((N, N), Image.LANCZOS).save(os.path.join(A, 'circ', n + '.png'))
    elif q.get('ajuste') == 'recorte': persona(os.path.join(R, alt or q['foto']), c, os.path.join(A, 'circ', n + '.png'))
    elif 'tarde-de-juegos' in n:
        d = n[8:10]; o = os.path.join(A, 'circ', n + '.png'); f = lambda x: os.path.join(TJ, x)
        if d == '06': rect(f('tablero-bingo.jpg'), (540 - 370, 912 - 370, 540 + 370, 912 + 370), c, o, True)
        if d == '13': rect(f('rosko-tablero.jpg'), (980 - 680, 1340 - 680, 980 + 680, 1340 + 680), c, o, True)
        if d == '20': rect(f('festival-tablero-voto.jpg'), (470, 830, 1930, 1550), c, o)   # «3 FERNANDA · LA BAMBA»
        if d == '27': rect(f('desafio-tablero-desafio.jpg'), (2550, 560, 3750, 1470), c, o)  # la escalera de premios
    else:
        im = Image.open(os.path.join(R, q['foto'].replace('.svg', '.png'))) if False else None
print('ok')
