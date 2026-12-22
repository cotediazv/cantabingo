# Recorta los renders del GLB (fondo transparente real): baja la resolución con alfa premultiplicado (bordes limpios, sin halos),
# y pinta el modelo rojo aprobado del color de cada equipo (solo la pintura roja; blancos, negros y la cara quedan igual).
import sys, json, colorsys, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
EQ = {'rojo': '#e5413a', 'celeste': '#3fb8ea', 'verde': '#2fb35a', 'amarillo': '#f2c12e', 'morado': '#9b5de5'}
def hx(c): return [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
def bajar(im, w):
    a = np.asarray(im).astype(np.float64) / 255; al = a[..., 3:4]; pm = np.concatenate([a[..., :3] * al, al], 2)
    h = round(im.height * w / im.width)
    ch = [np.asarray(Image.fromarray(pm[..., k].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for k in range(4)]
    pm = np.clip(np.stack(ch, 2), 0, 1); al = pm[..., 3:4]
    rgb = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    al = np.where(al < 0.02, 0, al)  # nada de polvo casi invisible alrededor
    return np.concatenate([np.clip(rgb, 0, 1), al], 2)
def pintar(a, col):
    if col == 'rojo': return a
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a[..., :3].max(2); mn = a[..., :3].min(2); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    h = np.zeros_like(mx); m = d > 1e-6
    hr = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) * 60
    h = np.where(m, hr, 0); dist = np.minimum(np.abs(h), 360 - np.abs(h))
    def paso(x, a0, a1): t = np.clip((x - a0) / (a1 - a0), 0, 1); return t * t * (3 - 2 * t)
    w = paso(s, 0.22, 0.42) * (1 - paso(dist, 22, 34))
    R0 = colorsys.rgb_to_hsv(*hx(EQ['rojo'])); T = colorsys.rgb_to_hsv(*hx(EQ[col]))
    s2 = np.clip(s * T[1] / R0[1], 0, 1); v2 = np.clip(mx * T[2] / R0[2], 0, 1)
    hh = T[0] * 6; i = np.floor(hh); f = hh - i; p = v2 * (1 - s2); q = v2 * (1 - s2 * f); tt = v2 * (1 - s2 * (1 - f)); i = int(i) % 6
    nr, ng, nb = [(v2, tt, p), (q, v2, p), (p, v2, tt), (p, q, v2), (tt, p, v2), (v2, p, q)][i]
    out = a.copy(); out[..., 0] = r * (1 - w) + nr * w; out[..., 1] = g * (1 - w) + ng * w; out[..., 2] = b * (1 - w) + nb * w
    return out
def limpiar(im):
    # motas rojas sueltas en el parachoques negro (textura del GLB): se cambian por el negro que las rodea
    from PIL import ImageFilter
    a = np.asarray(im).astype(np.float64) / 255; rgb = a[..., :3]
    med = np.asarray(im.convert('RGB').filter(ImageFilter.MedianFilter(15))).astype(np.float64) / 255
    mx = rgb.max(2); mn = rgb.min(2); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    rojo = (sat > 0.3) & (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 0] >= rgb[..., 2])
    oscuro = med.max(2) < 0.36
    m = rojo & oscuro & (a[..., 3] > 0.5)
    out = a.copy(); out[..., :3][m] = med[m]
    print('motas limpiadas:', int(m.sum()))
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')
def guardar(a, path): Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA').save(path, optimize=True)
trabajos = [('lado-raw', 'auto-lado-rojo', 1000, ['rojo']), ('frente-rojo-raw', 'auto-frente', 520, ['rojo', 'celeste']), ('arriba-rojo-raw', 'auto-arriba', 360, list(EQ))]
for raw, nom, w, cols in trabajos:
    a = bajar(limpiar(Image.open(f'{src}/{raw}.png').convert('RGBA')), w)
    for c in cols:
        n = nom if nom.endswith('rojo') else f'{nom}-{c}'; guardar(pintar(a, c), f'{dst}/{n}.png'); print(n, a.shape)
