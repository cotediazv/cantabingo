# Copia de la herramienta de noviembre (Code 2). Toma la foto redonda del flyer de Rodrigo (centro cx, cy y radio r, medidos a mano
# en su imagen) y la deja del tamaño exacto del recuadro: publicación 1290x600 e historia 1290x1021 (proporción de 960x446 y 960x760).
# Uso: python3 foto-extender.py fotos.json  ->  ext-<nombre>-post.jpg y ext-<nombre>-historia.jpg (fuera del repositorio: son fotos).
# Regla de Cote: nunca cortar caras ni cabezas. Se usa la foto redonda completa del flyer original (ocupa todo el
# alto del recuadro) y se continúa hacia los lados con la misma foto agrandada y desenfocada, con una unión suave.
# Sale en el tamaño exacto del recuadro de la publicación y de la historia, así el diseño no recorta nada.
import sys, json
import numpy as np
from PIL import Image, ImageFilter

def suave(im, f):
    w, h = im.size
    return im.resize((max(1, w // f), max(1, h // f)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2)).resize((w, h), Image.BICUBIC)

def extender(src, cx, cy, r, W, H, out, color=(244, 191, 90), aire=1.0):
    im = Image.open(src).convert('RGB')
    sq = Image.new('RGB', (2 * r, 2 * r))
    sq.paste(im.crop((cx - r, cy - r, cx + r, cy + r)), (0, 0))
    # lo de adentro del círculo, sin el aro: el resto se rellena con lo más cercano del borde antes de desenfocar
    d = int(H * (0.80 if W / H > 1.5 else 0.84))  # aire arriba y abajo: la cabeza nunca toca el borde del recuadro
    sq = sq.resize((d, d), Image.LANCZOS)
    yy, xx = np.mgrid[0:d, 0:d]
    dist = np.sqrt((xx - d / 2 + .5) ** 2 + (yy - d / 2 + .5) ** 2)
    R = d / 2 - 3
    # fondo: la foto agrandada para cubrir todo el recuadro, muy desenfocada y un poco más oscura
    inner = sq.crop((int(d * .15), int(d * .15), int(d * .85), int(d * .85)))
    bg = inner.resize((W, int(W * inner.height / inner.width)), Image.LANCZOS)
    top = (bg.height - H) // 2
    bg = bg.crop((0, top, W, top + H))
    bg = suave(bg, 28)
    bg = Image.fromarray((np.asarray(bg, float) * .62).astype('uint8'))
    # la foto redonda encima, con el borde que se funde en el fondo (unos 40 px)
    a = np.clip((R - dist) / 2.5, 0, 1)
    alpha = Image.fromarray((a * 255).astype('uint8'))
    canvas = bg.copy()
    px, py = (W - d) // 2, (H - d) // 2
    if aire < 1:
        base = suave(sq, 18)
        e = int(d * aire)
        small = sq.resize((e, e), Image.LANCZOS)
        mk = Image.new('L', (e, e), 0)
        from PIL import ImageDraw as _D
        _D.Draw(mk).ellipse((0, 0, e, e), fill=255)
        mk = mk.filter(ImageFilter.GaussianBlur(10))
        base.paste(small, ((d - e) // 2, d - e), mk)
        sq = base
    canvas.paste(sq, (px, py), alpha)
    # aro fino del color del local, a propósito: enmarca la foto redonda (sin costura con el fondo)
    from PIL import ImageDraw
    glow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(glow).ellipse((px - 6, py - 6, px + d + 6, py + d + 6), outline=255, width=10)
    glow = glow.filter(ImageFilter.GaussianBlur(9))
    g = np.asarray(glow, float)[:, :, None] / 255 * .55
    c = np.asarray(canvas, float)
    c = c * (1 - g) + np.array(color, float) * g
    canvas = Image.fromarray(c.clip(0, 255).astype('uint8'))
    ImageDraw.Draw(canvas).ellipse((px - 3, py - 3, px + d + 3, py + d + 3), outline=tuple(color), width=6)
    canvas.save(out, quality=92)

if __name__ == '__main__':
    jobs = json.load(open(sys.argv[1]))
    for j in jobs:
        for fmt, (W, H) in (('post', (1290, 600)), ('historia', (1290, 1021))):
            extender(j['src'], j['cx'], j['cy'], j['r'], W, H, f"ext-{j['name']}-{fmt}.jpg", tuple(j.get('color', (244, 191, 90))), j.get('aire', 1.0))
        print('ok', j['name'])
