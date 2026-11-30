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
