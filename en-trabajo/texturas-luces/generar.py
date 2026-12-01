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

# 3) PANTALLA VERTICAL DE LA CARTELERA: negra, líneas claras (sin texto legible) y una franja amarilla (128x232, proporción de la toma)
W, H = 256, 464
img = Image.new('RGB', (W, H), (10, 12, 20)); d = ImageDraw.Draw(img)
d.rectangle([0, 0, W, 150], fill=(16, 28, 52))                                  # cabecera azul noche
d.rectangle([96, 18, 160, 24], fill=(200, 205, 215))                             # línea chica arriba
d.rectangle([40, 44, 216, 66], fill=(235, 232, 220))                             # título grande
d.rectangle([60, 74, 196, 82], fill=(170, 178, 192))                             # subtítulo
d.rectangle([70, 90, 186, 96], fill=(130, 140, 160))
d.rectangle([20, 176, 140, 196], fill=(244, 191, 90))                            # franja amarilla
for i, y in enumerate((216, 270, 324)):                                          # filas: hora, nombre y detalle
    d.rectangle([20, y, 34, y + 14], fill=(244, 191, 90) if i == 0 else (90, 100, 120))
    d.rectangle([44, y, 44 + R.randint(70, 120), y + 14], fill=(225, 225, 230))
    d.rectangle([44, y + 22, 44 + R.randint(90, 160), y + 28], fill=(110, 118, 136))
d.rectangle([20, 380, 110, 404], fill=(225, 225, 230)); d.rectangle([20, 412, 150, 418], fill=(110, 118, 136))
guardar(img.filter(ImageFilter.GaussianBlur(1.2)).resize((128, 232), Image.LANCZOS), 'cartelera.png', 24)

# 4) TELEVISOR: una transmisión genérica del escenario (sin personas reconocibles) con franja de GC abajo (256x144)
W, H = 512, 288
img = Image.new('RGB', (W, H), (18, 14, 48)); d = ImageDraw.Draw(img)
a = np.zeros((H, W, 3), np.float32) + np.array([18, 14, 48], np.float32)
yy, xx = np.mgrid[0:H, 0:W]
for cx, cy, r, col in [(150, 90, 160, (110, 50, 220)), (380, 80, 150, (60, 70, 230)), (256, 200, 200, (90, 30, 140))]:
    m = np.clip(1 - ((xx - cx) ** 2 + (yy - cy) ** 2) / r ** 2, 0, 1)[..., None]; a += m * np.array(col, np.float32) * .7
img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
for x in range(120, 400, 16): d.line([(x, 0), (x + R.randint(-4, 4), R.randint(40, 70))], fill=(150, 130, 160), width=3)  # cuerdas
d.rectangle([196, 92, 330, 168], fill=(50, 230, 240))                           # pantalla LED del escenario
d.rectangle([60, 70, 92, 200], fill=(50, 110, 170)); d.rectangle([430, 60, 462, 200], fill=(50, 110, 170))  # columnas
for i in range(9):                                                               # cabezas del público, oscuras y desenfocadas
    cx = 20 + i * 60 + R.randint(-10, 10); d.ellipse([cx - 22, 190, cx + 22, 238], fill=(8, 8, 14)); d.rectangle([cx - 40, 222, cx + 40, 240], fill=(8, 8, 14))
img = img.filter(ImageFilter.GaussianBlur(2)); d = ImageDraw.Draw(img)
d.rectangle([0, 240, W, H], fill=(14, 13, 22))                                   # franja de GC
d.rectangle([0, 240, 120, H], fill=(71, 184, 230)); d.rectangle([14, 252, 100, 260], fill=(6, 19, 26)); d.rectangle([14, 268, 80, 276], fill=(6, 19, 26))
d.rectangle([136, 250, 400, 266], fill=(235, 232, 220)); d.rectangle([136, 274, 300, 280], fill=(244, 191, 90))
guardar(img.resize((256, 144), Image.LANCZOS), 'tv.png', 48)

# 5) PANTALLA LED: celeste liso brillante con líneas amarillas como un karaoke (256x146, proporción 315x180)
W, H = 512, 292
a = np.zeros((H, W, 3), np.float32) + np.array([42, 236, 244], np.float32)
a *= (1 - 0.08 * ((np.mgrid[0:H, 0:W][1] / W - .5) ** 2) * 4)[..., None]
img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
for y, w in [(70, 150), (128, 290), (186, 220)]:
    x0 = (W - w) // 2
    d.rounded_rectangle([x0 - 3, y - 3, x0 + w + 3, y + 29], 8, fill=(20, 60, 70))   # contorno oscuro de las letras
    d.rounded_rectangle([x0, y, x0 + w, y + 26], 7, fill=(250, 226, 70))
guardar(img.filter(ImageFilter.GaussianBlur(0.8)).resize((256, 146), Image.LANCZOS), 'led.png', 24)

# 6) LETRERO «E»: círculo dorado con una E sobre muro negro (256x256)
W = 512
img = Image.new('RGB', (W, W), (22, 24, 30)); d = ImageDraw.Draw(img)
oro = (196, 170, 104)
d.ellipse([46, 46, W - 46, W - 46], outline=oro, width=22)
d.rectangle([186, 140, 216, 372], fill=oro)                                      # trazo vertical de la E
for y, w in [(140, 140), (241, 118), (342, 140)]: d.rectangle([186, y, 186 + w, y + 30], fill=oro)
guardar(grano(img, 2, 1.0).resize((256, 256), Image.LANCZOS), 'letrero.png', 16)
print('listo 3-6')
