# Tarde de juegos de Frida · diseño nuevo (Code 2, 30 nov) · SIN PUBLICAR, PARA REVISIÓN DE CODE 0

Cote: «Ninguna tarde de juegos está aprobada, ese diseño corre por tu cuenta, debe ser interactivo moderno, que represente el
espíritu de lo que estamos haciendo». Flyer del domingo 6 (publicación 1080×1350 e historia 1080×1920).

De la serie se mantiene solo lo que la identifica: franja de fecha, etiqueta FRIDA KAHLO, horas (Música 13:30 · Tarde de juegos
14:00), «QINTO · CENCO COSTANERA» y el pie con los logos. El resto usa capturas REALES de la Sala con el local Frida
(`capturas/`): tablero del bingo, El Rosko en juego con la pregunta, ganador de El Rosko con confeti, El objeto más extraño,
¿Quién quiere ser ganador?, cartón del bingo y Trivia del Rosko en el celular. Los nombres que salen (Ana Pérez, Luis González,
Diego) son los de los datos de prueba, no personas reales. Los QR de las capturas van pixelados (no se pueden escanear).

- `propuesta-A-*`: «El celular es el control» (la recomendada).
- `propuesta-C-*`: «Los juegos» (mosaico de pantallas).
- `propuesta-B-post`: «El salón juega», descartada por Code 2 (a tamaño de celular los teléfonos quedan chicos y no se lee nada).
Se rehacen con `capturar-sala.js` / `capturar-rosko.js` (Sala local con los datos de test/e2e) y `node render.js A:post A:historia …`.

## Cuatro domingos distintos, con los 5 juegos (Cote, 30 nov: «Todas las tardes de juegos deben ser diferentes» · «Que muestre los 5 juegos siempre»)
`cuatro-domingos/`: un diseño por domingo, de la misma familia, cada uno con un juego adelante y los 5 nombres siempre
en 5 fichas con cortes en diagonal, cada una con la miniatura de su pantalla real y su nombre exacto (Bingo · El Rosko · El Festival ·
El objeto más extraño · ¿Quién quiere ser ganador?), la del protagonista en dorado. Cambian de lugar el título (izquierda, derecha, centro)
y las fichas (fila, fila inclinada, columna) para que en el feed no parezcan el mismo:
dom 6 Bingo («el celular es el control»: cartón real y las pantallas de los otros juegos en abanico), dom 13 El Rosko (la rueda
real grande y el teléfono con la Trivia), dom 20 El Festival («el salón juega»: la pantalla del Festival con la votación abierta
y tres teléfonos adelante) y dom 27 ¿Quién quiere ser ganador? (la pregunta real, el teléfono con las 4 alternativas y el
ganador de El Rosko con confeti). Publicación e historia; `vista-360-publicacion.jpg` los muestra al tamaño del feed.
Plantilla: `cuatro-domingos/plantilla.html?p=bingo|rosko|festival|desafio&f=post|historia`.

## Versión 30 nov (revisión de Code 0, 6 puntos)

`cuatro-domingos/`: cada domingo con su propia composición (6 Bingo con el título a la derecha, 13 El Rosko con la rueda enorme y el título al centro, 20 El Festival con el título arriba, 27 ¿Quién quiere ser ganador? con el título a la izquierda). Los 5 juegos van como 5 fichas iguales con corte en diagonal; la del protagonista en dorado. Los QR de las capturas van tapados con un cuadro magenta. Capturas reales de la Sala al doble de resolución.
Para volver a armarlos: `cd cuatro-domingos/fuente && node render.js bingo:post rosko:post ...` (Playwright); deja los PNG en `cuatro-domingos/`.
Sin publicar.
