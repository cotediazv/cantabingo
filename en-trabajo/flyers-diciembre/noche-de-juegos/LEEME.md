# Noche de juegos (Kennedy y Tobalaba)

Pedido de Cote por Code 0 (1 dic): «Necesito flyer de noche de juegos el viernes en tobalaba y el jueves en kennedy». Y después: «Meter la foto de gonzalo en todas».

Son 6 flyers: Mercado Kennedy los jueves 3, 10 y 17, y Tobalaba los viernes 4, 11 y 18. Van en publicación (1080×1350) e historia (1080×1920).

Son de la misma familia que la Tarde de juegos de Frida, con pantallas reales de la Sala capturadas con el local (`capturar.js`; los QR van tapados con un cuadro del color del local). Cada flyer tiene su propia composición y su juego protagonista:
- Kennedy: 3 Bingo, 10 ¿Quién quiere ser ganador?, 17 El Rosko.
- Tobalaba: 4 El Festival, 11 El objeto más extraño, 18 Bingo.

Todos llevan las 5 fichas de los juegos, con la del protagonista en dorado, y a Gonzalo, cada vez en un lugar distinto. La foto de Gonzalo no está en el repositorio: vive en `../fotos-trabajo/gonzalo.png`, una carpeta ignorada.

Las horas son las del flyer del show de ese día, con «Noche de juegos» en dorado: Kennedy 20:15 y Tobalaba 19:30.

Para rehacerlos: `node render.js k03:post k03:historia ...`. Sin publicar.
