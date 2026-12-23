# Guion del storyboard: El Rosko y la Trivia del Rosko

Base: `docs/rosko.md`, `docs/luces.md`, `docs/reglas-generales.md` (origin/main) y la síntesis del consejo. Propuesta solo en storyboard: no cambia nada del juego.
Regla usada para elegir conejo: sin la regla de equipos, sale el conejo del equipo que le tocó al concursante del turno. En los ejemplos: Verde para el turno y Rojo para el ganador.

---

## Viñeta 1. Llega El Rosko

- **Momento del juego:** presentación del juego (`gameintro.js`), después de elegir el juego y antes del sorteo de concursantes.
- **Pantalla:** tele o tablero 16:9 (y la misma entrada en la franja de abajo de la vertical 9:16).
- **Conejos:** los 5 juntos, porque es una presentación. Habla la Amarilla, «La Chispa», porque es la showman y abre el juego.
- **Qué hace:** los 5 entran en auto de izquierda a derecha, en el orden fijo (Rojo, Celeste, Verde, Amarillo, Morado), y frenan en fila. Pose «espera» y ojos «feliz». La Amarilla pasa a la pose «habla», con la barra LED del visor encendida, y da un rebote saltarín. Después salen todos en auto por la derecha. En total, 4 s como máximo.
- **Dónde va:** en la esquina inferior derecha del tablero, en fila chica. No tapa el título del juego, el QR con «Escanea el código QR con tu celular» ni el aviso de KRB Kids.
- **Voz:** 🎙 HABLA EN VIVO: "¡AMARILLO, SE VIENE EL ROSKO!"
  - Antes, el animador (con su voz normal): «Ahora sí, llegó el momento de El Rosko».
  - Después, el animador: «Dos minutos por participante, ¡atentos!».
- **Luces (idea para Code 4):** `juego_siguiente`, y encima `conejo_entra` (nuevo, propuesta: un barrido con los 5 colores en el orden de los asientos) y `conejo_sale` (nuevo, propuesta).
- **Celular del público:** el nombre del juego y lo que viene (`syncAct()`). Sin conejo, porque no es espera ni sorteo.
- **Boceto:** una captura real del tablero con la presentación de El Rosko. Abajo a la derecha van los 5 autos en fila, con un número del 1 al 5 en cada uno, y la Amarilla un poco más alta, en pleno rebote.

## Viñeta 2. La regla en una línea

- **Momento del juego:** el sorteo de concursantes ya terminó, con los 3 confirmados. El animador aprieta «Rosko en pantalla» por primera vez, antes de «Iniciar pregunta» (hay 6 s antes de que se salga solo).
- **Pantalla:** OBS/GC, con la rueda en pantalla.
- **Conejo:** la Celeste, «La Brisa». Es la calculadora y la tranquila, y le toca explicar cómo se avanza.
- **Qué hace:** entra en auto y gira la cabeza (giro del auto, de la hoja de 32 ángulos). Pose «habla» y ojos «confiado» (entrecerrados). Sale en auto antes de «Iniciar pregunta». Dura 3 s.
- **Dónde va:** en el tercio de abajo del GC, en la esquina contraria a la rueda y al marcador. No tapa la rueda, el nombre del concursante ni su lugar, ni la cara del animador al centro arriba.
- **Voz:** 🎙 HABLA EN VIVO: "¡CELESTE: LETRA POR LETRA!"
  - Antes, el animador presenta al primer concursante por su nombre completo.
  - Después, el animador: «Tu tiempo corre desde ya». Y aprieta «Iniciar pregunta».
- **Luces (idea para Code 4):** `rosko_pantalla`, y encima `conejo_entra` con un barrido celeste (nuevo, propuesta).
- **Celular del público:** antes, durante el sorteo, quien sale sorteado ve «¡Saliste sorteado!» con el conejo de su equipo arriba (PNG chico, sin sonido, 1,5 s), sobre «¿Quieres jugar?». Nunca encima de los 2 s de instrucciones de El Rosko (`phoneHowto`).
- **Boceto:** una captura real del GC de OBS, con la rueda y el marcador. La Celeste va chica en el tercio de abajo, en el lado libre, con el auto en giro y los ojos entrecerrados.

## Viñeta 3. Quedan 10 segundos

- **Momento del juego:** el turno en juego después de «Iniciar pregunta», cuando el reloj llega a 10 s.
- **Pantalla:** tele o tablero 16:9.
- **Conejo:** el Verde, «El Chasquilla», porque es el equipo del concursante que está jugando el turno.
- **Qué hace:** está quieto y solo parpadea. Pose «piensa» y ojos «sorpresa». No hay movimiento del auto. Aparece con los 10 s y se va a los 4 s. Si después llega «Incorrecta», «Pasa» o se acaba el tiempo, pasa a la pose «falla» con ojos «triste» por 1 s y sale. Los ojos tristes son del conejo, nunca de la persona.
- **Dónde va:** en la esquina inferior derecha. No tapa la rueda, la pregunta, el reloj, «Es el turno de» ni el nombre con el lugar del concursante.
- **Voz:** Calla. El animador lee la pregunta y lleva el suspenso. En el cambio de turno, el animador dice: «¡Casi! Ahora le toca a…», con el nombre completo.
- **Luces (idea para Code 4):** `rosko_10s` (parpadeo, ya existe). El conejo no agrega luz. En el cambio de turno van `rosko_incorrecta`, `rosko_pasa` o `rosko_tiempo`, como hoy.
- **Celular del público:** su juego de la Trivia del Rosko (3 alternativas), sin conejo.
- **Boceto:** una captura real del tablero con la rueda a medio jugar y el reloj en 10. El Verde va chico abajo a la derecha, quieto, con la mano en el mentón y los ojos redondos.

## Viñeta 4. El ranking de la Trivia

- **Momento del juego:** «Desplegar ranking» de la Trivia del Rosko (paso obligatorio cada 2 rondas, `rankDue`). No pasa en los últimos 60 s.
- **Pantalla:** tele o tablero 16:9, con el top 10 en grande.
- **Conejo:** la Amarilla, «La Chispa», porque es la showman y el ranking es del público.
- **Qué hace:** entra en auto y da un rebote saltarín. Pose «acierta» y ojos «feliz». Sale en auto a los 3 s.
- **Dónde va:** en la esquina inferior derecha, debajo del ranking. No tapa los nombres completos, los puntajes ni el QR.
- **Voz:** 🎙 HABLA EN VIVO: "¡AMARILLO: SE PICÓ!"
  - Antes, el animador lee los primeros lugares del ranking.
  - Después, el animador: «Sigue respondiendo en tu celular, que todavía se puede dar vuelta».
- **Luces (idea para Code 4):** `rosko_ranking`, con `rosko_ranking_fin` al recogerlo. El conejo no agrega luz.
- **Celular del público:** el ranking desplegado, como hoy. Sin conejo.
- **Boceto:** una captura real del tablero con el ranking de la Trivia y nombres largos. La Amarilla va abajo a la derecha, en el aire del rebote, sin tocar la última fila.

## Viñeta 5. Ganador, Trivia y paso al juego siguiente

- **Momento del juego:** el ganador de El Rosko (`crown()`, cortina y confeti con `festejo('final')`), después el ganador de la Trivia del Rosko (tómbola de 5,5 s y 6 s en pantalla) y, al final, la vuelta al QR de la sala.
- **Pantalla:** OBS/GC y tele o tablero 16:9. En la vertical 9:16, en la franja de abajo.
- **Conejos:** el Rojo, «El Turbo», porque es el equipo del ganador de El Rosko. Los 5 juntos en el festejo, porque es el final.
- **Qué hace:**
  - Durante la cortina, el confeti y la felicitación: no hay conejo. El momento es de la persona.
  - Después del «📣 Para anunciar» y de `premio_entrega`: el Rojo choca de frente contra el borde y rebota (su festejo, 2 s). Pose «festeja» y ojos «feliz». Después entran los otros 4 y hacen el festejo común: dos topones y orejas arriba.
  - En la tómbola de la Trivia: no hay conejo.
  - Cuando el tablero vuelve al QR: un auto cruza y sale (puente, 2 s).
- **Dónde va:** en el tablero, en la esquina inferior derecha. En el GC, en el tercio de abajo. No tapa el nombre completo del ganador, su lugar, el cartel del GC ni el QR.
- **Voz:** 🎙 HABLA EN VIVO: "¡ROJO, ARRIBA!"
  - Antes, el animador anuncia el «Premio mayor» con el nombre completo (lo dice él, nunca el conejo).
  - Después, el animador da a conocer el ganador de la Trivia del Rosko (Premio especial). En la tómbola, el conejo calla.
  - En el puente, el animador: «¡Ya viene el próximo juego!». El conejo calla.
- **Luces (idea para Code 4):** `rosko_ganador` (con la canción de Code 4, sin conejo encima) y el remate después de `premio_entrega`. En la Trivia: `tombola_gira` y `trivia_ganador`, sin conejo. En el puente: `conejo_sale` (nuevo, propuesta).
- **Celular del público:** quien ganó y lo que viene. A las personas del equipo Rojo les sale su conejo festejando arriba (1,5 s, sin sonido). Al resto, sin conejo.
- **Boceto:** una captura real del GC con el cartel del ganador ya abajo, cuando termina el confeti. En el tercio de abajo va el Rojo rebotando contra el borde y los otros 4 detrás con las orejas arriba.

---

## Notas del juego

1. El turno dura 2 min y el conejo aparece 4 s como máximo: propongo que en el turno salga solo con los 10 s finales. Cote decide si sale también en `rosko_30s` o en ninguno.
2. Con `rosko_ganador` suena la canción de Code 4, y la voz del conejo nunca va encima de una canción. El «¡ROJO, ARRIBA!» espera a `premio_entrega` y a que el DJ baje la música.
3. Sin la regla de equipos, cada concursante tiene un conejo distinto, y el ranking de la Trivia es de todo el público. Por eso ahí habla la Amarilla, como showman, y no el conejo de un equipo. Si se aprueban los equipos, el que habla en el ranking es el del equipo que va primero.
