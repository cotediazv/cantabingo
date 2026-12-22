# Limpia la textura de color de un auto del Grand Prix (la usa glb.js). La textura viene en muchos pedacitos (el atlas
# automático de la matriz) con negro entre ellos: al achicarla, ese negro se mete en los bordes y salen manchas. Primero se
# estira el color de cada pedazo sobre el negro de alrededor (relleno de bordes) y después se achica a 1024. Luego, por
# triángulo del modelo: en cada triángulo que es casi todo pintura del
# equipo, lo que no es pintura ni blanco (las manchas oscuras del capó del amarillo, del casco, las rayas sucias) se pinta
# con la pintura de ese mismo triángulo. Lo blanco (franjas del traje, focos) y los triángulos oscuros (goma, asiento, toma
# del capó) no se tocan. Uso: python3 limpia.py textura.png malla.json salida.png matiz [lado]
import json
import sys
import numpy as np
from PIL import Image

src, malla, dst, h0 = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
LADO = int(sys.argv[5]) if len(sys.argv) > 5 else 1024
m = json.load(open(malla)); uv = np.array(m['uv'], dtype=np.float64).reshape(-1, 2); I = np.array(m['i']).reshape(-1, 3)
FZL = m.get('f', [])  # triángulos del capó (con su área): ahí se limpia aunque el triángulo no sea casi todo pintura
FZ = {int(f[0]): k for k, f in enumerate(FZL)}
PE = set(m.get('pe', []))  # triángulos del pecho del conejo: los restos del logo borroso se pintan del blanco del traje


def triangulos(W, H, cada):
    # recorre los píxeles de cada triángulo en la textura (un poco más grande, medio píxel, por el filtrado)
    P = uv * [W, H]
    for k, t in enumerate(I):
        a, b2, c = P[t[0]], P[t[1]], P[t[2]]
        x0 = int(max(0, np.floor(min(a[0], b2[0], c[0]) - 1))); x1 = int(min(W - 1, np.ceil(max(a[0], b2[0], c[0]) + 1)))
        y0 = int(max(0, np.floor(min(a[1], b2[1], c[1]) - 1))); y1 = int(min(H - 1, np.ceil(max(a[1], b2[1], c[1]) + 1)))
        if x1 < x0 or y1 < y0:
            continue
        den = (b2[1] - c[1]) * (a[0] - c[0]) + (c[0] - b2[0]) * (a[1] - c[1])
        if abs(den) < 1.0:
            # triángulo diminuto o aplastado en la textura (pasa al simplificar): se toma el píxel de su centro y los de al lado
            cx = int((a[0] + b2[0] + c[0]) / 3); cy = int((a[1] + b2[1] + c[1]) / 3)
            ys0, ys1, xs0, xs1 = max(0, cy - 1), min(H - 1, cy + 1), max(0, cx - 1), min(W - 1, cx + 1)
            cada((slice(ys0, ys1 + 1), slice(xs0, xs1 + 1)), np.ones((ys1 - ys0 + 1, xs1 - xs0 + 1), bool), k)
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        l1 = ((b2[1] - c[1]) * (X - c[0]) + (c[0] - b2[0]) * (Y - c[1])) / den
        l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
        l3 = 1 - l1 - l2
        # medio píxel de margen, medido en cada lado del triángulo
        la = np.hypot(b2[0] - c[0], b2[1] - c[1]); lb = np.hypot(c[0] - a[0], c[1] - a[1]); lc = np.hypot(a[0] - b2[0], a[1] - b2[1])
        ar = abs(den) / 2
        dentro = (l1 * 2 * ar / max(la, 1e-9) >= -0.7) & (l2 * 2 * ar / max(lb, 1e-9) >= -0.7) & (l3 * 2 * ar / max(lc, 1e-9) >= -0.7)
        if dentro.any():
            cada((slice(y0, y1 + 1), slice(x0, x1 + 1)), dentro, k)


def rellena(im, C, veces):
    # estira el color de lo cubierto (C) sobre lo que no lo está, de a un píxel por vuelta
    im = im.copy(); C = C.copy()
    for _ in range(veces):
        S = np.zeros_like(im); N = np.zeros(C.shape, np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            cs = np.roll(np.roll(C, dy, 0), dx, 1); S += np.roll(np.roll(im, dy, 0), dx, 1) * cs[..., None]; N += cs
        nuevo = ~C & (N > 0)
        if not nuevo.any():
            break
        im[nuevo] = S[nuevo] / N[nuevo][..., None]; C = C | nuevo
    return im, C


img0 = Image.open(src).convert('RGB')
big = np.asarray(img0).astype(np.float32) / 255
BH, BW = big.shape[:2]
C = np.zeros((BH, BW), bool)


def marca(sub, dentro, k):
    c = C[sub]; c |= dentro; C[sub] = c


triangulos(BW, BH, marca)
big, _ = rellena(big, C, 12)
im = np.asarray(Image.fromarray((np.clip(big, 0, 1) * 255).astype(np.uint8)).resize((LADO, LADO), Image.LANCZOS)).astype(np.float32) / 255
c2 = np.asarray(Image.fromarray(C.astype(np.uint8) * 255).resize((LADO, LADO), Image.BOX)) > 128
im, _ = rellena(im, c2, 6)
H, W = im.shape[:2]
mx = im.max(2); mn = im.min(2); d = mx - mn + 1e-6
r, g, b = im[..., 0], im[..., 1], im[..., 2]
h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
s = d / (mx + 1e-6)
dh = np.abs((h - h0 + 180) % 360 - 180)
M = (dh < 30) & (s > 0.3) & (mx > 0.18)
blanco = (s < 0.3) & (mx > 0.62)
med = np.median(im[M & (mx >= np.median(mx[M]))], axis=0)  # la pintura sin sombras (la mitad más clara)
out = im.copy(); n = [0]
# en el capó, los triángulos diminutos (pedacitos que tomaron la textura del borde negro del atlas: las manchas negras del
# amarillo) se pintan enteros; la toma negra del capó queda, porque sus triángulos son grandes
pintar = {int(f[0]) for f in FZL if f[1] < 2e-4}


bl = []


def blancos(sub, dentro, k):
    if k in PE:
        bl.append(im[sub][dentro & blanco[sub]])


triangulos(W, H, blancos)
traje = np.median(np.concatenate(bl), axis=0) if bl and sum(len(b) for b in bl) else np.array([0.93, 0.93, 0.95])


def limpia(sub, dentro, k):
    Mi = M[sub][dentro]
    if k in PE:
        cambia = dentro & ~(blanco[sub] & (s[sub] < 0.12)) & (mx[sub] > 0.2)
        o = out[sub]; o[cambia] = traje; out[sub] = o; n[0] += int(cambia.sum()); return
    if k in pintar:
        col = med; cambia = dentro
        o = out[sub]; o[cambia] = col; out[sub] = o; n[0] += int(cambia.sum()); return
    if k in FZ and Mi.mean() > 0.2:  # el capó parejo: todo lo que no es blanco, de la pintura
        col = np.median(im[sub][dentro][Mi], axis=0) if Mi.sum() >= 3 else med; cambia = dentro & ~blanco[sub] & (M[sub] | (mx[sub] < 0.35))
        o = out[sub]; o[cambia] = col; out[sub] = o; n[0] += int(cambia.sum()); return
    elif Mi.mean() < 0.6:
        return
    else:
        col = np.median(im[sub][dentro][Mi], axis=0) if Mi.sum() >= 3 else med
    cambia = dentro & ~blanco[sub] & (~M[sub] | (mx[sub] < col.max() * 0.8))
    o = out[sub]; o[cambia] = col; out[sub] = o; n[0] += int(cambia.sum())


triangulos(W, H, limpia)
print('pintados', n)
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(dst)
# la rugosidad nueva (textura de metal/rugosidad, sin metal): la pintura y lo blanco lisos y brillantes como la imagen
# aprobada, lo oscuro (goma, asiento) mate. La de la matriz traía las mismas manchas del borde del atlas (puntos negros)
o2 = np.clip(out, 0, 1); mx2 = o2.max(2); s2 = (mx2 - o2.min(2)) / (mx2 + 1e-6)
rug = np.where((mx2 < 0.3) & (s2 < 0.4), 0.72, 0.28)
# (el rojo, que glTF no usa, guarda el brillo para la vista del juego: specularMap de Phong en gp3d.js)
mr = np.stack([np.where(rug > 0.5, 0.15, 1.0), rug, np.zeros_like(rug)], 2)
Image.fromarray((mr * 255).astype(np.uint8)).resize((LADO // 2, LADO // 2), Image.BOX).save(dst[:-4] + '-mr.png')
