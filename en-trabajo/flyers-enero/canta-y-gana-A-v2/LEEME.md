# Canta y Gana · sábados en Frida · propuesta A, versión 2 · Code 2, 28 dic · SIN PUBLICAR

Cote eligió la uno (la A, la reina en el escenario) y pidió (por Duet): «El título de la uno está súper arriba. Y la foto
debería ser más grande, por ende debería verse todo mucho más con un zoom más grande.»

Cambios respecto de `../canta-y-gana-AC/` (A):
1. Foto más grande: zoom 1,6 en el post y 2,0 en la historia, centrada en las tres cantantes.
2. Título más abajo: «La Lotería del Despecho» + «CANTA Y GANA» y la tabla bajan unos 26 px en el post (lo que deja el pie igual al v5) y 40 en la historia.
3. Limpieza (Code 0): se borraron a mano las letras inventadas de la banda de la reina.

Fallas de IA que NO se pudieron limpiar a mano (necesitan relleno generativo, Photoshop o similar):
- la firma falsa del letrero de neón, junto a la cabeza de la reina (el neón brilla parejo alrededor; todo relleno deja mancha);
- el micrófono rosado con dos mangos y pegado a un pie, y el verde con dos mangos;
- el cilindro dorado grande en la cintura de la reina.

Textos y horario iguales a la A: sábados desde enero 2027; previa 19:30, juegos y despecho 20:00, karaoke interactivo 22:00,
cierre 00:00; Qinto · Cenco Costanera. La foto con zoom se ve un poco más blanda (la original es de 864×1152).
Para armar: en `fuente/`, `node render.js '[{"id":"A2","foto":"a2.jpg","cx":"0.49","post":{"z":"1.6","fyp":"780"},"historia":{"z":"2.0","fyh":"840"}}]'`.
