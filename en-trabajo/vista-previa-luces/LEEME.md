# Vista previa de las luces · muestra de Code 1 para Code 4

Pedido de Cote por Code 0 (29 nov): la vista previa de triángulos y muñeco no sirve («¿Es una broma cierto?»).
Esta muestra dibuja el escenario de Mercado Kennedy **de frente, como la cámara de la transmisión**, con las
proporciones de la referencia de Code 0 (`code0/referencia-escenario`, 0135f15): pared de listones en diagonal,
cuerdas con nudos, línea rosada del techo, pantalla LED, columnas con su pantalla y su televisor, teclados,
batería, puesto del DJ, quien canta a contraluz y el público sentado. Sin personas reales; nada se pinta «del color de la luz»
salvo lo que la recibe.

- Abrir: `index.html` (botones de banco y escena para probar; `?banco=morados&escena=vayvuelve` lo deja fijo).
- Usar en el panel: `<script src="vista-previa.js">` y `const v = VistaLuces(canvas); v.set({ banco, escena, intensidad })`.
  - `banco`: azules, morados, rojos, dorados, rosados, blancos, fiesta.
  - `escena`: agua, vayvuelve, respira, ritmo, estrobo, seguidor, quieto.
  - `intensidad`: 0 a 1.
  - Para dibujar las posiciones reales de las cabezas, cambiar `pose()` por lo que manda el Dell (pan/tilt → punto en la pared o el piso).

## Cómo es liviana
1. Las superficies (albedo) se pintan UNA vez en un lienzo aparte.
2. Por cuadro: mapa de luz con `lighter` (lavado de la pared, línea rosada, óvalos donde pegan los haces) y el albedo encima
   con `multiply` → la pared toma el color de la luz.
3. Luz propia con `lighter`: pantalla LED, pantallas de las columnas, haces con niebla doble (ancha y tenue + angosta).
4. Al frente, a contraluz: público, instrumentos, DJ y quien canta (lienzo fijo).
- Sin `shadowBlur` ni `filter`. Resolución tope 736 de ancho, estirada con CSS. 30 cps solo mientras algo se mueve
  (15 si el equipo no da; sin la niebla ancha si sigue lento). Escena quieta: se dibuja una vez y para. Pestaña oculta: nada.
- Medido (Chrome, teléfono emulado 390×844 a 3x): con «Agua» andando, cerca de 8-10 % del procesador; con «Quieto», 0 %.
