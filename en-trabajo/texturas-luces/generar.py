# Texturas livianas para la vista 3D de las luces de Mercado Kennedy (Code 2, 29 nov, pedido de Code 0).
# Fieles a code0/referencia-escenario (d5db94f): color-azul.jpg y color-rosado.jpg. Versión «materiales»: luz blanca pareja,
# sin el lavado de color de la toma (el motor de Code 4 pone la luz). Uso: python3 generar.py (escribe los PNG aquí).
import random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = random.Random(11)
NP = np.random.default_rng(11)

def grano(img, fuerza=2, desenfoque=0.8):
    a = np.asarray(img.convert('RGB')).astype(np.int16)
    a = a + NP.normal(0, fuerza, a.shape[:2])[..., None].astype(np.int16)
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return out.filter(ImageFilter.GaussianBlur(desenfoque)) if desenfoque else out

def guardar(img, nombre, colores=64):
    img.convert('RGB').quantize(colors=colores, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(nombre, optimize=True)

def listón(d, x0, y0, x1, y1, ancho, base, luz, sombra):
    # listón en diagonal con canto iluminado arriba y sombra abajo (volumen)
    ang = math.atan2(y1 - y0, x1 - x0); nx, ny = -math.sin(ang), math.cos(ang); h = ancho / 2
    pts = [(x0 + nx*h, y0 + ny*h), (x1 + nx*h, y1 + ny*h), (x1 - nx*h, y1 - ny*h), (x0 - nx*h, y0 - ny*h)]
    d.polygon(pts, fill=base)
    d.line([pts[3], pts[2]], fill=luz, width=2)
    d.line([pts[0], pts[1]], fill=sombra, width=2)

# 1) PARED DEL FONDO: carbón muy oscuro con pocas equis grandes de listones dobles. Cubre la pared entera:
#    en la toma va de x 290 a 1230 y de y 40 a 450 (940x410); aquí 1024x448 (escala 1,09) y se guarda a 512x224.
W, H = 1024, 448
k = 1024 / 940
def T(x, y): return ((x - 290) * k, (y - 40) * k)
img = Image.new('RGB', (W, H), (40, 39, 43))
d = ImageDraw.Draw(img)
for x in range(0, W, 128):  # juntas verticales del muro, apenas marcadas
    d.line([(x, 0), (x, H)], fill=(33, 32, 36), width=3)
# equis grandes de listones dobles (medidas en la toma): junto a la pantalla LED, a su derecha y la de la derecha
for (cx, cy, s) in [(565, 150, 100), (813, 150, 68), (1115, 150, 70)]:
    X, Y = T(cx, cy); S = s * k
    for sx in (-1, 1):
        for off in (-9, 9):
            listón(d, X - S*sx + off, Y - S, X + S*sx + off, Y + S, 10, (66, 61, 60), (86, 80, 78), (30, 29, 32))
# postes verticales a la izquierda de la pared (en la toma: x ~327 y ~382)
for xr in (327, 382):
    xp, _ = T(xr, 0); d.rectangle([xp - 6, 0, xp + 6, H], fill=(48, 47, 52)); d.line([(xp - 6, 0), (xp - 6, H)], fill=(60, 59, 64))
# panel de listones verticales (en la toma: x 965-1050, y 110-300)
x0, y0 = T(965, 110); x1, y1 = T(1050, 300)
for i in range(6):
    x = x0 + i * (x1 - x0) / 6
    d.rectangle([x, y0, x + 9, y1], fill=(56, 54, 60)); d.line([(x, y0), (x, y1)], fill=(72, 70, 76))
a = np.asarray(img).astype(np.float32)
yy = np.linspace(1.0, 0.72, H)[:, None, None]; xx = (1 - 0.25 * (np.linspace(-1, 1, W) ** 2))[None, :, None]
img = Image.fromarray(np.clip(a * yy * xx, 0, 255).astype(np.uint8)).resize((512, 224), Image.LANCZOS)
guardar(grano(img, 2, 0), 'pared.png', 24)

# 1b) la misma pared en baldosa repetible de 256x256 (una equis por baldosa)
t = Image.new('RGB', (256, 256), (40, 39, 43)); dt = ImageDraw.Draw(t)
for sx in (-1, 1):
    listón(dt, 128 - 140*sx, -12, 128 + 140*sx, 268, 14, (62, 57, 56), (78, 72, 70), (30, 29, 32))
guardar(grano(t, 2), 'pared-baldosa.png', 16)

# 2) COLUMNA: listones verticales azules tipo cajón, con rendijas oscuras (256x512, se repite en vertical)
W, H = 256, 512
img = Image.new('RGB', (W, H), (12, 20, 32))  # rendijas
d = ImageDraw.Draw(img)
n, gap = 6, 7
w = (W - gap * (n + 1)) / n
for i in range(n):
    x0 = gap + i * (w + gap); x1 = x0 + w
    tono = R.uniform(.92, 1.06)
    base = tuple(int(c * tono) for c in (58, 132, 192))
    d.rectangle([x0, 0, x1, H], fill=base)
    d.rectangle([x0, 0, x0 + 3, H], fill=tuple(min(255, int(c * 1.3)) for c in base))   # canto con luz
    d.rectangle([x1 - 4, 0, x1, H], fill=tuple(int(c * .6) for c in base))              # canto en sombra
    for _ in range(5):  # vetas y desgaste de la pintura
        y = R.uniform(0, H); d.line([(x0 + R.uniform(4, w - 6), y), (x0 + R.uniform(4, w - 6), y + R.uniform(30, 90))], fill=tuple(int(c * .85) for c in base), width=1)
# travesaño (como el cajón), arriba y abajo, para que repita sin costura
for y in (0, H - 18):
    d.rectangle([0, y, W, y + 18], fill=(44, 104, 156)); d.line([(0, y), (W, y)], fill=(80, 150, 205), width=2)
guardar(grano(img, 2, 0.5).resize((128, 256), Image.LANCZOS), 'columna.png', 24)
print('listo')
