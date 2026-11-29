# Hoja de muestra de las texturas (Code 2). Uso: python3 hoja.py
from PIL import Image, ImageDraw
import os
items = [f for f in ['pared.png', 'pared-baldosa.png', 'columna.png', 'cartelera.png', 'tv.png', 'led.png', 'letrero.png'] if os.path.exists(f)]
ims = [Image.open(f).convert('RGB') for f in items]
alto = 300
esc = [im.resize((max(1, int(im.width * alto / im.height)), alto)) for im in ims]
W = sum(i.width for i in esc) + 24 * (len(esc) + 1)
hoja = Image.new('RGB', (W, alto + 70), (12, 11, 18))
d = ImageDraw.Draw(hoja); x = 24
for f, im in zip(items, esc):
    hoja.paste(im, (x, 24)); d.text((x, alto + 36), f'{f}  {os.path.getsize(f)//1024} KB  {Image.open(f).size[0]}x{Image.open(f).size[1]}', fill=(244, 191, 90)); x += im.width + 24
hoja.save('hoja.png', optimize=True)
