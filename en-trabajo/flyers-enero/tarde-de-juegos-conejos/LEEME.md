# Tarde de juegos (domingos de Frida) · propuesta con los conejos · Code 2, 28 dic · SIN PUBLICAR

Pedido de Cote (28 dic, por Duet): «Necesito una propuesta para el domingo. Tarde de juegos. Pero tiene que ser mucho más
interactiva, donde se vean los juegos, los monitos. Todo lo que hacemos». Antes (26 dic): «no todo tiene que ser relacionado
a las carreras. Los conejos tienen que estar jugando bingo, cantando» y que junto a una propuesta se vea siempre la versión actual.

- `tarde-de-juegos-conejos_post.jpg` (1080×1350) y `_historia.jpg` (1080×1920).
- `hoja-actual-vs-propuesta.jpg`: a la izquierda lo actual (post del domingo 27 dic e historia de enero), a la derecha la propuesta.

Qué se ve: la pantalla real de El Rosko (captura de la Sala con datos de prueba; el QR se borró) y, delante, los 5 conejos
de KRB jugando, cada uno agarrando lo suyo: el rojo con el cartón del BINGO en el celular, el amarillo con la bola 47 entre las
manos, el morado cantando en el pie de micrófono con el cartel EL FESTIVAL, el celeste con ¿QUIÉN QUIERE SER GANADOR? (A B C D)
y el verde saludando con EL OBJETO MÁS EXTRAÑO (tu nota 10). Las pantallas de los celulares son dibujos simples de la Sala con
letra grande (no capturas), para que se lean en el celular.
Textos iguales a la historia actual de enero: domingos 3, 10, 17, 24 y 31 de enero, «Con Gonzalo de Santa María», Música 13:30 ·
Tarde de juegos 14:00, «Qinto · Cenco Costanera» y los nombres de los 5 juegos. En la historia todo va entre y 270 y y 1670.

Para que decida Cote:
1. Hora: el material de los domingos dice «Tarde de juegos 14:00», pero la programación (`programacion.js`) y la cartelera dicen
   13:30 Música · 14:15 Juegos de Frida · 16:15 Cierre. ¿Cuál vale?
2. Los conejos siguen con traje de piloto (es el único dibujo de cuerpo entero que hay). Cote, 26 dic: «no todo tiene que ser
   relacionado a las carreras». Opciones: a) dejarlo así por ahora; b) dibujar conejos sin traje (necesita Nano Banana u otro gasto).
3. Gonzalo va solo en texto («Con Gonzalo de Santa María»), sin su foto. ¿Lo quiere con foto?
4. «Interactiva» se entendió como mostrar los juegos y a los conejos jugando, en imagen fija. ¿Quiere también una versión en video?

Conejos: los de `public/conejo-pantalla/img/` (rojo), pintados en los 5 colores con `fuente/colorear.py`, con los brazos girados
en su hombro. Siguen con el traje de piloto (es el único dibujo de cuerpo entero que hay). Sin Nano Banana.
Para armar: en `fuente/`, correr `colorear.py` (ver su primera línea) y luego `node render.js post,historia` (Playwright): deja `tarde-de-juegos-conejos_post.jpg` y `_historia.jpg`.

## Cambios del 28 dic (Cote por Duet)

Pedido: «hay uno que el micrófono le tapa la boca, el micrófono debería estar más abajo, mirando hacia arriba, y la boca como cantando. Gestos distintos de los monos. No todos riéndose, uno hablando, uno cerrando el ojo» y «hay unos que levantan un teléfono y tapan al otro».

1. Morado: el micrófono baja bajo la boca, mirando hacia arriba, y la boca está abierta cantando.
2. Gestos: rojo cierra un ojo, amarillo habla, morado canta, celeste sonríe y verde tiene los ojos cerrados de felicidad. Los gestos se dibujan en la pantalla del casco (sin Nano Banana).
3. Celulares: el rojo, el celeste y el verde sostienen el celular delante de su propio cuerpo, tomado por el marco de abajo, y ya no tapan al vecino ni lo que muestra la pantalla.

## Cambio del 29 dic (Cote por Duet, 21:11)

«Con Gonzalo de Santa María … ¿Por qué está tan pegado? … mantengan la relación de distancia entre las palabras»: la línea tiene más espacio entre palabras (word-spacing) y queda más separada del título (post: 847; historia: 1168, con los conejos 16 px más arriba). Hay unos 24 px entre la línea y el título en el post y unos 36 px en la historia. Además, ya no cae confeti sobre los textos.

## Cambios del 29 dic, 21:15–21:19 (Cote por Duet)

1. «Y tarde de juegos, como es un título de ir de lado a lado»: el título ocupa el ancho completo (960 px, con los mismos márgenes que la tabla).
2. «El bingo, el rosco, el festival, el objeto más extraño, quién quiere ser ganador en una sola línea»: los cinco juegos van en una línea.
3. «Con Gonzalo de Santa María tiene que ir en la línea superior. A la misma distancia de tarde de juegos… tienen que siempre tener la misma distancia»: la línea de Gonzalo va arriba del título, y entre ella y el título hay la misma distancia que entre el título y los juegos (medido en la letra: 22 px en el post y 26 px en la historia).
