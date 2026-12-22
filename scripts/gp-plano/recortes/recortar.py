# Recorta los renders del GLB para el plano (fondo transparente real): baja la resolución con alfa premultiplicado
# (bordes limpios, sin halos). La pintura limpia y el color de cada equipo ya vienen del render (render.js).
# uso: python3 -I recortar.py <carpeta con raw-<vista>-<equipo>.png> <carpeta de salida>
import sys, glob, os, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
ANCHO = {'lado': 1000, 'frente': 520, 'arriba': 360}  # px de los recortes finales
def bajar(a, w):
    al = a[..., 3:4]; pm = np.concatenate([a[..., :3] * al, al], 2); h = round(a.shape[0] * w / a.shape[1])
    ch = [np.asarray(Image.fromarray(pm[..., k].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for k in range(4)]
    pm = np.clip(np.stack(ch, 2), 0, 1); al = pm[..., 3:4]
    rgb = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0)
    al = np.where(al < 0.02, 0, al)  # nada de polvo casi invisible alrededor
    return np.concatenate([np.clip(rgb, 0, 1), al], 2)
for p in sorted(glob.glob(os.path.join(src, 'raw-*-*.png'))):
    _, vista, eq = os.path.basename(p)[:-4].split('-')
    a = bajar(np.asarray(Image.open(p).convert('RGBA')).astype(np.float64) / 255, ANCHO[vista])
    n = f'auto-{vista}-{eq}'; Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(dst, n + '.png'), optimize=True); print(n, a.shape)
