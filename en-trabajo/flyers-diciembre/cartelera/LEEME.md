# Cartelera de diciembre por local

Pedido de Cote por Code 0 (1 dic): «necesito una cartelera por local». Una cartelera por local (Mercado Kennedy, Frida Kahlo y Tobalaba), en publicación (1080×1350) y en historia (1080×1920), de la misma familia que los flyers de diciembre.

Los datos salen de `../jobs-final.json`, que son los mismos de los flyers, sacados de la cartelera de Programación. Las miniaturas son la cabeza y los hombros de la imagen de Rodrigo de cada show; Tarde de juegos y Tobalaba llevan su ícono.

Para rehacerla:
1. `python3 datos.py` arma `datos.js` y `mini/`.
2. `node render.js kennedy:post frida:post tobalaba:post kennedy:historia frida:historia tobalaba:historia` saca las imágenes (con Playwright).

Sin publicar.

## En columnas (Cote, 1 dic: «Cartelera en 2 o 3 columnas»)

`columnas.html?l=kennedy|frida|tobalaba&v=A|B&f=post|historia`:
- Versión A: 3 columnas por día de la semana. El encabezado de cada columna lleva lo fijo de ese día y su hora. Tobalaba va con una columna por fecha y la fila de horas abajo.
- Versión B: 2 columnas en orden de fecha, leyendo por filas, con la fila de horas abajo.

Para sacarlas: `T=columnas.html V=A node render.js kennedy:post ...`. Hojas en `columnas/`.

**REGLA DE COTE (1 dic, vale para todo lo que lleve círculo, este mes y los que vienen):** «Las imagenes se deben verse sin cortar dentro de el circulo». La imagen va ENTERA dentro del círculo: encajada, centrada, con aire y sobre el foco del color del local, sin agrandarla para llenarlo. El círculo no corta cabeza, brazos, instrumentos ni a nadie de un grupo. Solo se funde el corte recto que ya trae el recorte de Rodrigo por abajo. Lo hace `circulos.py`, que deja las imágenes en `circ/`.

Las Tarde de juegos usan imágenes de los flyers nuevos de cada domingo: 06 la bolita del bingo, 13 la rueda de El Rosko, 20 El Festival y 27 ¿Quién quiere ser ganador?. Ya no usan la bolita con el dado.
