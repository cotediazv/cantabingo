# Cartelera de diciembre por local

Pedido de Cote por Code 0 (1 dic): «necesito una cartelera por local». Una cartelera por local (Mercado Kennedy, Frida Kahlo y Tobalaba), en publicación (1080×1350) y en historia (1080×1920), de la misma familia que los flyers de diciembre.

Los datos salen de `../jobs-final.json`, que son los mismos de los flyers, sacados de la cartelera de Programación. Las miniaturas son la cabeza y los hombros de la imagen de Rodrigo de cada show; Tarde de juegos y Tobalaba llevan su ícono.

Para rehacerla:
1. `python3 datos.py` arma `datos.js` y `mini/`.
2. `node render.js kennedy:post frida:post tobalaba:post kennedy:historia frida:historia tobalaba:historia` saca las imágenes (con Playwright).

Sin publicar.
