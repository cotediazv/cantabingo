# Encuadre de los recortes de Rodrigo (diciembre: personas sobre fondo transparente, «NN Nombre N.png») para el recuadro
# del flyer. Regla de Cote: nunca cortar caras ni cabezas. La cabeza queda arriba con aire (6 % del alto) y a la misma
# altura en los 3 locales; si la persona es alta, se ve de la cabeza a la cintura (publicación) o a las rodillas (historia);
# si la imagen es apaisada (por ejemplo el piano), entra entera. Sale PNG transparente del tamaño exacto del recuadro:
# publicación 1290x600 e historia 1290x1021 (proporción de 960x446 y 960x760); el foco del color del local lo pone flyer.html.
# Uso: python3 foto-encuadrar.py <recorte.png> <salida-base>  ->  <salida-base>-post.png y <salida-base>-historia.png
# Las fotos y sus encuadres NO van al repositorio (es público): solo el flyer terminado.
import sys
from PIL import Image

def encuadrar(src, W, H, cuerpo):
    im = Image.open(src).convert('RGBA')
    bb = im.split()[-1].point(lambda a: 255 if a > 24 else 0).getbbox()
    im = im.crop(bb); bw, bh = im.size
    alto = bh if bh / bw < 1.3 else bh * cuerpo          # qué parte de la persona se ve
    s = H * 0.94 / alto
    if bw * s > W * 0.94: s = W * 0.94 / bw
    im = im.resize((max(1, int(bw * s)), max(1, int(bh * s))), Image.LANCZOS)
    lienzo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    y = int(H * 0.06) if bh / bw >= 1.3 else (H - im.height) // 2 + int(H * 0.03)
    lienzo.alpha_composite(im, ((W - im.width) // 2, y)) if y >= 0 else lienzo.alpha_composite(im.crop((0, -y, im.width, im.height)), ((W - im.width) // 2, 0))
    return lienzo

if __name__ == '__main__':
    src, base = sys.argv[1], sys.argv[2]
    encuadrar(src, 1290, 600, 0.52).save(base + '-post.png', optimize=True)
    encuadrar(src, 1290, 1021, 0.78).save(base + '-historia.png', optimize=True)
    print('ok', base)
