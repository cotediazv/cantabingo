# Guion del storyboard: El Festival y El objeto más extraño

Juego en dos partes que usan la misma votación (`vote.js`): **El Festival de <local>** (karaoke, se vota mientras canta, sin reloj) y **El objeto más extraño** (votación de 8 s por objeto y gran final). 5 viñetas: presentación, instrucciones, jugada del Festival con su suspenso, jugada del objeto con su gran final, y ganador con puente.

Fondo del conejo siempre noche #0c0b12 con línea dorada #f4bf5a. Etiquetas en Big Shoulders, mayúsculas, sin emojis. PNG de menos de 150 KB en decos y `pv.html`.

---

## Viñeta 1. ARRANCA EL FESTIVAL

- **Momento del juego:** el juego se carga en pantalla con la presentación de «El Festival de <local>» (o «El objeto más extraño»), antes de que el animador toque «Abrir inscripciones». En la pantalla siguen el título y las instrucciones con los cupos.
- **Pantalla:** tele o tablero 16:9 (lo mismo en OBS/GC, en el tercio de abajo).
- **Conejo(s) protagonista(s):** los 5, en el orden fijo Rojo, Celeste, Verde, Amarillo, Morado. Es la presentación, la única viñeta del juego en que salen todos juntos. La voz la lleva **Amarillo «La Chispa»**, la showman: es la que mejor calza con un concurso de canto.
- **Qué hace:** los 5 entran en auto de derecha a izquierda y frenan en fila (Morado frena en seco y perfecto). Pose «espera» y ojos felices. Cuando habla, Amarillo pasa a la pose «habla», da un rebote saltarín y la barra LED del visor se mueve con el micrófono. Después salen todos en auto. Dura 4 s en total.
- **Dónde va:** en la franja de abajo, a lo ancho de la esquina inferior derecha. No tapa el título del juego, el QR con «Escanea el código QR con tu celular», las instrucciones con los cupos ni el aviso de KRB Kids.
- **Voz:**
  - Antes, el animador: «¡Llegó El Festival de Mercado Kennedy!».
  - 🎙 HABLA EN VIVO (Amarillo): **"¡AMARILLO DICE: A CANTAR!"**
  - Después, el animador lee el recuadro «📢 Instrucciones»: «Elegimos 3 personas para cantar. Las canciones serán cortas en pro del tiempo».
  - En El objeto más extraño, Amarillo dice: **"¡AMARILLO: SAQUEN SUS OBJETOS!"**
- **Luces (idea para Code 4):** `juego_siguiente`, con `conejo_entra` (nuevo, propuesta) mientras pasan los 5 autos: un barrido corto con los 5 colores en orden.
- **Celular del público:** «qué actividad hay y qué viene» (`syncAct()`), con el conejo de su equipo chico arriba (PNG, sin sonido), porque es un momento de espera. La transmisión sigue abajo.
- **Boceto:** captura real del tablero con la presentación del Festival. Los 5 autos van en fila en la esquina inferior derecha, sobre su franja noche con línea dorada. Amarillo va un poco más alto (en el rebote), con la barra LED encendida.

---

## Viñeta 2. ANÓTATE CON TU CANCIÓN

- **Momento del juego:** «Abrir inscripciones» (90 s). En el celular, la inscripción con canción y artista y la ayuda de iTunes (`wireSongSearch`). En El objeto más extraño, la inscripción del objeto.
- **Pantalla:** tele o tablero 16:9, y también la vertical 9:16 del local (franja de abajo).
- **Conejo(s) protagonista(s):** **Celeste «La Brisa»**, la calculadora tranquila. Dice la regla en una línea con calma, sin apurar a nadie. El reloj de 90 s ya está en pantalla y el conejo no lo repite.
- **Qué hace:** entra en auto y gira la cabeza (giro del auto) hacia el QR. Pose «habla» con ojos «confiado» entrecerrados y la barra LED moviéndose con la voz. Después vuelve a la pose «espera» y sale en auto. Se ve 4 s como máximo, solo al abrir las inscripciones, no los 90 s completos.
- **Dónde va:** en el tablero, esquina inferior derecha. En la vertical, la franja de abajo. No tapa el QR, la frase «Escanea el código QR con tu celular», el reloj de las inscripciones ni la lista de inscritos.
- **Voz:**
  - Antes, el animador: «Escanea el código QR con tu celular, pon tu nombre y tu canción. Tienen 90 segundos».
  - 🎙 HABLA EN VIVO (Celeste): **"¡CELESTE: ANÓTATE YA!"**
  - Después, el animador sigue animando a inscribirse. Si se inscriben más que los cupos, llega «Inscripciones cerradas · Sorteamos a los N que participan» y la tómbola («Sortear los N que participan»). En la tómbola, el conejo **calla y no aparece**: el redoble y los nombres son del animador.
- **Luces (idea para Code 4):** `festival_inscripcion` (nuevo, propuesta): luz de espera suave mientras corren los 90 s. Después, `tombola_gira` y `tombola_resultado`, que ya existen y quedan sin conejo.
- **Celular del público:** primero las instrucciones 2 s (`phoneHowto`, sin conejo encima). Después, el formulario de inscripción, también sin conejo, porque la persona está escribiendo.
- **Boceto:** captura real del tablero con el QR grande y el reloj de 90 s. Celeste va chico en la esquina inferior derecha, girado hacia el QR, con ojos entrecerrados. Debe quedar un margen limpio entre el conejo y el QR.

---

## Viñeta 3. ESCENARIO Y SUSPENSO DEL FESTIVAL

- **Momento del juego:** «🎤 Iniciar participante». En pantalla, «Votación abierta» con «Vota del 1 al 10», sin reloj. Siguen «🏁 Terminó la canción · Terminar votación», las 5 notas al azar durante 8 s y el siguiente participante, que sube solo. Al final, «Pasar a los resultados»: los lugares desde el último, los 2 finalistas y el redoble hasta que se revela al ganador.
- **Pantalla:** OBS/GC (transmisión) y tele o tablero 16:9.
- **Conejo(s) protagonista(s):** **Morado «El Conde»**, el elegante: frena en seco, perfecto, y se queda quieto. Es el que mejor muestra la regla «calla y queda quieto» en el momento más largo del animador.
- **Qué hace:**
  - Mientras alguien canta, **no está en pantalla** (regla del karaoke: nunca durante una canción).
  - Entra solo al tocar «Pasar a los resultados», en pose «piensa» con ojos «confiado». Desde ahí queda quieto y solo parpadea durante todo el suspenso.
  - Con el redoble, los ojos pasan a «sorpresa», sin moverse. No se mueve con los lugares ni con los finalistas.
  - Sale en auto, sin festejar, justo antes de que se revele al ganador.
- **Dónde va:** en OBS, la esquina del tercio de abajo, fuera de la franja del QR. En el tablero, la esquina inferior derecha. No tapa el nombre del participante con su lugar (`placeTag`), su canción, las 5 notas con sus nombres, los lugares ni los puntajes de los finalistas.
- **Voz:** **Calla.** Todo es del animador.
  - Durante la canción, el animador: «¡Voten del 1 al 10 mientras canta!».
  - En los resultados, el animador revela cada lugar y, con el redoble, «Y el ganador de El Festival es…».
- **Luces (idea para Code 4):** `festival_canta` y `festival_termina` sin conejo. Con el conejo quieto: `festival_lugar_suspenso`, `festival_lugar_revela` y `festival_redoble`. El conejo no cambia ninguna luz en esta viñeta.
- **Celular del público:** «Vota mientras canta: la votación se cierra al terminar la canción», con los botones del 1 al 10, sin conejo. En los resultados, lo que diga `syncAct()`, también sin conejo.
- **Boceto:** captura real del GC con los 2 finalistas y sus puntajes. Morado va quieto y chico en la esquina, con ojos de sorpresa y el auto bien derecho. Debe notarse que espera, sin dar ninguna pista.

---

## Viñeta 4. EL OBJETO MÁS EXTRAÑO: 8 SEGUNDOS Y LA GRAN FINAL

- **Momento del juego:** el participante muestra su objeto (presentar) y el animador toca «Iniciar votación»: se vota 8 s, después salen las 5 notas 8 s y sube solo el siguiente. Al final, la gran final de 8 s. Si hay empate, sale en pantalla «Empate en la gran final: N votos cada uno» y «Gana por su nota de la primera votación: 7,8 contra 6,8 de <el otro>».
- **Pantalla:** tele o tablero 16:9, y la vertical 9:16 del local.
- **Conejo(s) protagonista(s):** **Verde «El Chasquilla»**, el despistado simpático. Con el objeto en pantalla hace la cara de curiosidad del público, sin decir nada del objeto.
- **Qué hace:**
  - Mientras se presenta y se vota cada objeto, no aparece: es la parte en vivo del animador y no hay tiempo libre (8 s y 8 s).
  - Entra al empezar la gran final: derrapa de lado al llegar y queda en pose «piensa» con ojos «sorpresa».
  - Durante los 8 s de la final, y si sale el empate, queda quieto y solo parpadea. Sale en auto antes del ganador.
- **Dónde va:** en el tablero, la esquina inferior derecha. En la vertical, la franja de abajo. No tapa la foto ni el nombre del objeto, el nombre del participante con su lugar, el reloj de 8 s, las 5 notas ni las 2 líneas del empate.
- **Voz:** **Calla.**
  - Antes, el animador: «¡Gran final! Tienen 8 segundos para votar».
  - Si hay empate, el animador lee las 2 líneas de la pantalla. El conejo no repite nada.
- **Luces (idea para Code 4):** `objeto_presenta`, `objeto_votacion` y `objeto_votacion_fin` sin conejo. `objeto_final` con Verde quieto. Opcional: `conejo_entra` (nuevo, propuesta) solo al empezar la final, en verde, antes de que corra el reloj.
- **Celular del público:** los botones de la votación (8 s), sin conejo.
- **Boceto:** captura real del tablero en la gran final, con los 2 objetos y el reloj. Verde va en la esquina inferior derecha, recién derrapado (auto un poco de lado), con ojos redondos de sorpresa mirando hacia los objetos.

---

## Viñeta 5. FESTEJO DEL GANADOR Y PUENTE

- **Momento del juego:** el ganador ya revelado («festival_ganador» u «objeto_ganador»), con la nota del ganador y del 2.º lugar. El animador lo dice con el recuadro «📣 Para anunciar». 9 s después llega `premio_entrega`. Después, la espera del próximo juego.
- **Pantalla:** tele o tablero 16:9 y OBS/GC. Más un cierre en vertical 720x1280 para redes, con el conejo en la mitad de arriba.
- **Conejo(s) protagonista(s):** **el conejo del equipo del ganador** (en el boceto, Rojo «El Turbo»). Si no se aprueba la regla de equipos, sale el conejo del equipo que le tocó al concursante. Para el puente pueden volver los 5 solo si se muestra la barra de 5 colores (festejo final de la noche).
- **Qué hace:**
  - Entra **después** de `premio_entrega`, nunca encima del destello del ganador, que es de la persona.
  - Hace el festejo común de la marca: dos topones del auto con orejas arriba, en pose «festeja» y ojos felices. Le suma el festejo de su equipo (Rojo choca de frente contra el borde y rebota).
  - En el puente, pose «habla» con la barra LED y salida en auto. 4 s en total.
- **Dónde va:** en el tablero, la esquina inferior derecha. En OBS, el tercio de abajo, fuera de la franja del QR. No tapa el nombre completo del ganador, su lugar, su nota, la del 2.º lugar ni el aviso de KRB Kids.
- **Voz:**
  - Antes, el animador lee «📣 Para anunciar»: «¡El ganador de El Festival es <nombre>, con 8,7!».
  - 🎙 HABLA EN VIVO (Rojo, en el remate): **"¡ROJO, ARRIBA!"**
  - Para quien quedó 2.º, si el animador lo quiere: **"¡CASI, LA PRÓXIMA!"**, con ojos tristes del conejo, nunca de la persona.
  - En el puente, el animador: «Ya viene el próximo juego». El conejo calla y sale.
- **Luces (idea para Code 4):** `festival_ganador` u `objeto_ganador` solo para la persona, sin conejo encima. El conejo entra con `premio_entrega`. Después, `conejo_grito` (nuevo, propuesta): el local se pinta del color del equipo ganador 3 s, si se aprueba el «Momento grito».
- **Celular del público:** quién ganó y «Ya viene el próximo juego» (`syncAct()`). Las personas del equipo ganador ven 1,5 s el festejo de su conejo arriba. Vuelve el botón de KRB Kids, porque ya es intermedio.
- **Boceto:** captura real del tablero con la pantalla del ganador (nombre completo, lugar y nota). Rojo va en la esquina inferior derecha, en el rebote de su choque contra el borde, con las orejas arriba y la barra LED encendida. Va lejos del nombre.

---

## Notas del juego

1. En El Festival el conejo nunca sale mientras alguien canta, y entre participantes no hay pausa (sube solo el siguiente). Por eso solo aparece en la presentación, la inscripción, los resultados y el ganador. Cote decide si está bien que no aparezca entre una canción y la otra.
2. En El objeto más extraño, el conejo no reacciona a cada objeto (ni sorpresa ni frase) para que nunca parezca una burla del objeto de una persona. Si Cote quiere una reacción por objeto, tendría que ser solo «feliz» y sin voz.
3. Con la regla de equipos sin aprobar, el conejo del ganador sale del equipo que le tocó al concursante. Falta decidir qué conejo sale cuando el ganador no tiene equipo, por ejemplo si se inscribió antes de que existieran los equipos.
