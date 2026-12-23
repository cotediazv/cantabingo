# ¿Quién quiere ser ganador?: los conejos dentro del juego

La escalera de premios es la pista: el auto del concursante sube un escalón con cada acierto, deja una bandera de su color en cada premio que gana y, si pierde, el que lo reemplaza toma el volante en ese mismo escalón (carrera de relevos).

**Corrección del consejo (23 dic):** el boceto de la viñeta 4 muestra el caso **sin relevo**: Camila (Rojo) gana los 3 premios y festeja El Turbo. El relevo sigue igual en la regla, pero no se dibuja en esa viñeta.

Reglas de la mecánica (valen en todas las viñetas):
- **Qué conejo es de cada concursante:** el de su equipo (regla de equipos). Sin esa regla, por orden de relevo, en el orden fijo de asientos: el 1.º concursante Rojo, el 1.º reemplazo Celeste, el 2.º Verde y el 3.º Amarillo (hasta 4, `MAX_TEAM`). Morado queda libre para el ganador de la Trivia del público.
- **El auto solo se mueve con el estado del servidor**, nunca antes: sube al revelar una correcta (`reveal`), se queda quieto en `question` y `locked`, y nunca se acerca a una alternativa. Así nadie puede leer en el conejo la respuesta.
- **Carril fijo:** en el tablero, el borde derecho de la escalera (x 1765 a 1860, adentro del panel); en OBS, por fuera del panel, a su izquierda (x 1315 a 1400, sobre la cámara). El nombre del premio nunca entra al carril: si no cabe, se achica la letra (regla de nombres completos).

## Viñeta 1 · La parrilla de partida

- **Momento del juego:** presentación del concursante y los 3 premios, fase `intro` (o `subintro` cuando sube un reemplazo); momento de luces `desafio_presenta`. Suena la música del comienzo (`desafio-intro.mp3`).
- **Pantalla:** tele/tablero 16:9.
- **Captura base:** `desafio-presenta.png`.
- **Qué se ve:** la escalera ya es pista. En los escalones 4, 8 y 12 (los premios) aparece una línea a cuadros blanca y negra, delgada, como meta parcial. El auto del concursante entra desde abajo del panel y se estaciona en el escalón 1: es la parrilla. Los 3 premios de la lista grande de la izquierda quedan igual.
- **Qué hacen los conejos:** solo el del concursante (en el boceto, Rojo «El Turbo», 1.º del relevo). Entra subiendo en 0,6 s, frena y hace su gesto: acelera en el lugar dos veces (rebote hacia adelante). Después queda quieto y solo parpadea hasta la primera pregunta. En `subintro` el reemplazo (Celeste) entra igual, pero directo al escalón donde quedó el anterior.
- **Voz (opcional):** Sin voz (suena la música del comienzo y el animador presenta).
- **Luces (Code 4):** sobre `desafio_presenta`, un barrido corto del color del equipo del concursante (`conejo_entra`, propuesta), sin pisar la fiesta de `desafio_inicio`.
- **Boceto para Code 2:**
  - Base `desafio-presenta.png` (1920x1080).
  - Líneas a cuadros: 3 franjas de 6 px de alto, de x 1284 a 1852, justo encima de los escalones 12 (y 292), 8 (y 436) y 4 (y 581). No tapan números ni nombres de premios.
  - Auto: `gp-auto-rojo-heroe.png` reducido a 96 px de alto (76 px de ancho), con su base en y 725 (escalón 1) y centrado en x 1812. No tapa el número «1» ni el QR (el QR parte en y 758).
  - Marca de entrada: 3 rayas horizontales cortas rojas bajo el auto (movimiento), sin desenfoque.
  - No se toca: el nombre arriba a la derecha, la lista de premios, los comodines ni el QR con su texto.

## Viñeta 2 · Acierta y sube (comodines como ítems)

- **Momento del juego:** el animador toca «✨ Revelar» después de la respuesta definitiva (`locked` → `reveal`) y la respuesta es correcta; suena `desafio-correcta.mp3` (o `desafio-intro.mp3` si es la pregunta 4, 8 o 12); momento `desafio_correcta`.
- **Pantalla:** tele/tablero 16:9 (lo mismo en OBS, en su carril de afuera).
- **Captura base:** `desafio-correcta.png`.
- **Qué se ve:**
  - En `locked` (suspenso) el auto está quieto en el escalón 6, con el motor «en espera»: solo parpadea.
  - Al revelar la correcta (D Saturno en verde), el auto salta un escalón: del 6 al 7, en 0,5 s, con un rebote al caer. La barra amarilla se queda en el 6 hasta la pregunta siguiente, como hoy: el auto va adelante y la barra lo alcanza.
  - Si el escalón es de premio (4, 8 o 12), el auto cruza la línea a cuadros y deja ahí una bandera chica de su color con su número. Esa bandera queda toda la partida: es `stageBy` dibujado.
  - Si es incorrecta: el auto no se mueve, sus ojos se ponen tristes y queda estacionado en ese escalón. Si viene un reemplazo (`swap`), el auto se corre a un lado del carril, sigue visible y opaco, y el del reemplazo entra al mismo escalón. Nadie retrocede.
  - **Comodines como ítems de carrera**, sin cambiar los íconos de hoy:
    - **50:50, «el topón»:** el auto da un doble topón en su lugar y las 2 alternativas que quitó el servidor tiemblan 0,3 s y se apagan.
    - **Llamada, «la radio»:** las orejas del conejo quedan arriba, quietas, mientras corre el reloj de 30 s.
    - **Cambiar pregunta, «el desvío»:** un derrape de lado en el mismo escalón.
    - **Pregunta al público:** sin conejo; ese momento es del público.
  - **Retirarse:** el auto sale del carril hacia la derecha («entra a boxes») y sus banderas se quedan.
- **Qué hacen los conejos:** el del concursante (en el boceto, Rojo). Es el único que se mueve. Por qué funciona: la subida es la cuenta de la partida que el público ya mira, ahora con un personaje que la empuja.
- **Voz (opcional):** Sin voz (habla el animador; suena la música de la correcta).
- **Luces (Code 4):** `desafio_correcta` es de la persona; si es escalón de premio, el destello lleva el color del equipo del auto 1 s al plantar la bandera (propuesta).
- **Boceto para Code 2:**
  - Base `desafio-correcta.png`.
  - Auto rojo de 96 px de alto, con su base en y 508 (escalón 7) y centrado en x 1812. Su silueta anterior, al 30 % de opacidad, en el escalón 6 (base en y 545), con una flecha corta hacia arriba entre los dos: es el movimiento.
  - Bandera ya plantada en el escalón 4: triángulo rojo de 28x20 px con un «1» blanco, en x 1795, y 581, sobre la línea a cuadros. No tapa «PREMIO 1: UNA PIZZA FAMILIAR», que termina en x 1668.
  - No se toca: la alternativa verde, la pregunta, los comodines ni el QR.

## Viñeta 3 · El celular sigue la carrera

- **Momento del juego:** pregunta abierta (`question`); el público responde la Trivia del Ganador (A/B/C/D) hasta la respuesta definitiva.
- **Pantalla:** celular del público.
- **Captura base:** `desafio-celular.png`.
- **Qué se ve:**
  - Una pista chica de 12 segmentos de lado a lado, entre el título «¿QUIÉN QUIERE SER GANADOR?» y «Pregunta 6 de 12».
  - Los segmentos 4, 8 y 12 tienen una línea a cuadros. El auto del concursante (ícono de 28 px) está en el 6. Las banderas ya ganadas se ven en sus segmentos.
  - Al tocar su respuesta, el borde izquierdo del botón se pinta del color del equipo de quien juega: es «mi auto en la carrera del público».
  - Al revelar, si acertó, aparece 1,5 s su conejo arriba, en el festejo común, con «+91» (los puntos reales que suma).
- **Qué hacen los conejos:** el del concursante avanza en la pista chica al mismo tiempo que en la tele (lo manda el mismo estado). El del equipo de cada persona solo aparece en su propio celular, 1,5 s, cuando acierta. Nunca encima de los 2 s de instrucciones ni de las alternativas.
- **Voz (opcional):** Sin voz (el celular no suena).
- **Luces (Code 4):** ninguna propia; el local sigue en `desafio_pregunta`.
- **Boceto para Code 2:**
  - Base `desafio-celular.png` (390x844).
  - Pista: franja de 12 px de alto, de x 28 a 362, en y 78. Ocupa el aire entre el título (y 60) y «Pregunta 6 de 12» (y 100); si no cabe, bajar todo 14 px. Debajo de la pista no se tapa nada.
  - Ícono: el auto rojo recortado a 28 px de alto, sobre el segmento 6. Bandera roja de 10 px en el segmento 4.
  - Botón «D Saturno» elegido, con un borde izquierdo de 6 px del color del equipo. No tapa la letra D.
  - No se toca: el texto «Responde antes de la respuesta definitiva…» ni el top 5.

## Viñeta 4 · Cruza la meta

- **Momento del juego:** fin de la partida (`end`, ganó la 12), después del «📣 Para anunciar» y del destello del ganador; suena una vez `desafio-intro.mp3`; momentos `desafio_ganador` y `premio_entrega`.
- **Pantalla:** tele/tablero 16:9.
- **Captura base:** `desafio-ganador.png`.
- **Qué se ve:**
  - En la escalera, el auto en el escalón 12, pasado la línea a cuadros de la meta, con las 3 banderas plantadas en 4, 8 y 12.
  - Si hubo relevo, las banderas son de colores distintos: se cuenta sola la historia de quién ganó cada premio, igual que `prizeWinners` en el centro.
  - Los autos de los concursantes anteriores quedan estacionados y opacos en el escalón donde perdieron.
  - El centro (nombre, premios con su ganador y confeti) queda igual que hoy.
- **Qué hacen los conejos:** el del ganador del premio 3 (en el boceto, Celeste «La Brisa», que tomó el relevo en la 7 y ganó). Hace en su carril el festejo común (dos topones y orejas arriba) más su trompo de 360, 2 s, y queda quieto. Los demás no se mueven: un protagonista por viñeta.
- **Voz (opcional):** Sin voz mientras suena la música del cierre; si ya terminó, 🎙 HABLA EN VIVO: «¡LIMPIECITO!». Nunca antes de que el animador anuncie.
- **Luces (Code 4):** el festejo del conejo va después de `premio_entrega` (9 s), nunca encima de `desafio_ganador`.
- **Boceto para Code 2:**
  - Base `desafio-ganador.png`.
  - Auto celeste de 96 px de alto, con su base en y 300 (escalón 12) y centrado en x 1812, con 3 rayas curvas cortas alrededor (trompo).
  - Banderas de 28x20 px en x 1795: roja con «1» en y 581 (premio 1), celeste con «2» en y 436 y celeste con «2» en y 292.
  - Auto rojo opaco al 40 %, de 72 px, en el escalón 7 (base y 508), corrido a x 1770.
  - No se toca: «¡GANÓ EL JUEGO!», el nombre, la lista de premios con ganadores, los nombres de los premios en la escalera ni el QR.
  - Este boceto muestra el caso con relevo. En el ejemplo de la captura gana la misma persona los 3 premios: ahí las 3 banderas son de su color.

## Costo de hacerlo

**Bajo**, si se hace la versión barata.
- **Bajo (PNG actuales y CSS):**
  - El auto como imagen sobre la escalera, movido con `transform: translateY` por escalón (anda en el Chrome antiguo y en `pv.html`).
  - Las líneas a cuadros, las banderas (triángulo CSS con número), el temblor de las alternativas del 50:50, la opacidad del auto del relevo, la salida a boxes y la pista chica del celular.
  - Una copia del PNG a 120 px de alto por color, de menos de 20 KB.
  - Ojo: hoy los `gp-auto-*-heroe.png` están en las ramas de trabajo (`wt-lam/public/img/`), no en `public/img/` de main.
- **Medio (sprites o vistas nuevas):**
  - Los ojos tristes y los de festejo, como capa aparte sobre el visor (5 colores x 3 expresiones).
  - El trompo, que necesita la hoja de ángulos del Gran Premio en 2D; si no está a mano, se cambia por el festejo común.
  - Una vista de perfil para «subir» se ve mejor que de frente, pero no es necesaria.
- **Alto (3D o física):** no hace falta. Una pista 3D de la escalera (como `gp3d.js`) no aporta y no corre en los decos.
- **Versión barata que conserva la idea:** el auto de frente sube por el carril con un rebote, más banderas CSS en los premios y relevo con el auto anterior opaco. Sin ojos nuevos (la tristeza se dice con la opacidad y quedándose quieto) y sin trompo (festejo común). Así se cuenta la carrera completa sin un solo sprite nuevo.

## Riesgos de juego

1. **Lectura a 6 m:** a 96 px, en una tele de 55", el auto mide unos 6 cm: se lee el color, no el número. Por eso el color manda y la bandera lleva el número grande en blanco. Menos de 80 px no sirve; el carril se reserva y el nombre del premio se achica antes que el auto.
2. **Justicia:** el auto nunca se mueve en `question` ni en `locked`, nunca va hacia una alternativa y el 50:50 solo hace temblar lo que el servidor ya quitó. Si el auto se moviera antes de revelar, la gente lo leería como pista de la respuesta.
3. **Ritmo:** cada animación dura menos de 0,6 s y corre sola con el estado; el animador no toca ningún botón nuevo. El festejo de 2 s va después de `premio_entrega`, cuando ya no hay nada que leer.
4. **Equipos de color:** sin la regla de equipos, el orden de relevo (Rojo, Celeste, Verde, Amarillo) le da un color a cada concursante, y el juego se entiende igual. Con la regla, si el reemplazo es del mismo equipo, dos banderas quedan del mismo color; el nombre de quién ganó cada premio ya está en `prizeWinners` al final. Conviene que Cote decida si en este juego manda el equipo o el orden de relevo.
