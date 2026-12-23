# El Festival y El objeto más extraño: los conejos dentro del juego

Los 5 conejos son **el jurado que levanta las 5 notas del público** y, en los resultados, **los autos de cada participante en una pista de puntaje del 1 al 10**. Ya no son una cortina que entra y sale: son el marcador del juego.

**Corrección del consejo (23 dic):** los 5 conejos son **solo el jurado**. Para que ningún conejo parezca votarse a sí mismo, en la pista de puntaje y en el ganador cada participante es una **ficha dorada con su número**, no un auto de color; los 5 conejos miran la pista desde abajo y festejan juntos al ganador. Donde abajo dice «el auto del participante», léase «la ficha dorada».

Por qué calza con lo que ya existe:
- El juego ya muestra **exactamente 5 notas al azar** al cerrar cada votación (`s.sample` en la acción `close` de `vote.js`, 8 s, `SAMPLE_MS`). Hay 5 conejos. Cada nota se vuelve la paleta de un conejo.
- El objeto más extraño tiene **5 cupos** (`O_MAX`) y El Festival tiene 3 (`K_MAX`). Cada participante ya tiene su número (1 a 5, el cuadro amarillo junto al nombre). Ese número es el número del auto: el 1 maneja Rojo, el 2 Celeste, el 3 Verde, el 4 Amarillo y el 5 Morado, que es el orden fijo del GC.
- Los resultados ya se revelan **desde el último lugar** (`results`, `place1`, `place2`...) y terminan con los finalistas y el redoble. Eso es una carrera contada al revés: cada lugar revelado es un auto que llega a su nota.

Mejora sobre la idea de Code 0: **el auto no avanza mientras se vota.** Si avanzara con cada nota, mostraría el promedio, y Cote pidió las notas «sin el promedio» para cuidar el suspenso. La pista aparece recién en los resultados, cuando el puntaje ya es público.

Imágenes de base de los conejos: `gp-auto-<color>-heroe.png` (382x480, vista de tres cuartos). Hoy están en la rama de trabajo `/tmp/claude-0/s/801022382187/scratchpad/wt-esprap/public/img/`. No están en `main`.

---

## Viñeta 1 · La mesa del jurado levanta las notas

- **Momento del juego:** acción `close`. En El Festival es «🏁 Terminó la canción · Terminar votación» y en El objeto, el fin de los 8 s. El servidor arma `s.sample` (5 notas al azar con el nombre de quien la puso) y el tablero muestra «NOTAS DEL PÚBLICO» por 8 s. Cuando `sample.gone`, sube solo el siguiente participante.
- **Pantalla:** tele o tablero 16:9 (y la pantalla liviana `pv.html` con la misma composición).
- **Captura base:** `festival-notas.png`.
- **Qué se ve:** las 5 tarjetas amarillas de las notas (5, 8, 6, 7, 5) ya no flotan solas. Cada tarjeta es **la paleta de un conejo**, montada en la varilla del auto chocador (la antena de los autos de feria). Debajo de cada paleta está el conejo en su auto, en el orden fijo Rojo, Celeste, Verde, Amarillo y Morado. El nombre de quien puso la nota sigue bajo la paleta («JUAN PABLO», «MAXIMILIANO»...). Así se entiende al tiro: **el conejo levanta tu nota, no la suya.**
- **Qué hacen los conejos:** las paletas suben **de a una, de izquierda a derecha, cada 0,35 s** (1,75 s en total). Cada conejo da un topón hacia arriba al levantar la suya, con las orejas arriba. Después quedan quietos hasta el final de los 8 s, solo parpadean, y las paletas bajan juntas cuando `sample.gone`. **Todos tienen la misma cara (ojos felices) sea cual sea la nota:** el conejo nunca opina sobre el que canta, y una nota baja no lleva ojos tristes, porque eso sería burlarse del participante. Si hay menos de 5 notas, solo levantan paleta los primeros N conejos y los demás quedan en pose «espera».
- **Voz (opcional):** Sin voz. El animador lee las notas, o no las lee, y el ritmo sigue igual.
- **Luces (Code 4):** momento nuevo `jurado_paletas`: 5 golpes cortos de luz, uno por paleta, cada uno en el color del conejo que la levanta y al mismo ritmo de 0,35 s. Después, el `festival_termina` o el `objeto_votacion_fin` de hoy.
- **Boceto para Code 2:**
  - Se decoran las 5 tarjetas reales. No se mueven: siguen en y=615 a 745, con sus centros en x≈268, 447, 619, 777 y 935.
  - Bajo cada tarjeta, el PNG del conejo correspondiente, escalado a 150 px de alto (119x150), centrado en la misma x, con la base en y=975 y el tope de las orejas en y≈825. Todo queda dentro del recuadro principal, que termina en y=996.
  - La varilla es una línea vertical de 6 px, dorada #f4bf5a. Va del borde de abajo de la tarjeta (y=745) hasta detrás del respaldo del auto (y≈860) y pasa **por detrás** del nombre de quien votó (y≈765), que se mantiene legible.
  - En la viñeta, mostrar la secuencia con 3 cuadros chicos: la paleta 1 arriba, las 3 primeras arriba y las 5 arriba.
  - No se tocan el nombre del participante con su número, la canción, el QR con su frase ni la lista de PARTICIPANTES de la derecha.
  - En El objeto más extraño es la misma composición, con el objeto en vez de la canción.

---

## Viñeta 2 · En el celular: «tu nota la levantó El Conde»

- **Momento del juego:** el mismo `close`, en el celular del público (`phoneVote.draw`). Antes, mientras canta, el celular muestra los botones del 1 al 10 y «✔ Tu nota: N».
- **Pantalla:** celular del público.
- **Captura base:** `festival-celular.png`.
- **Qué se ve:**
  - Mientras vota, **no hay conejo** (la persona está eligiendo).
  - Al cerrarse la votación: si **la nota de esa persona salió entre las 5 de la pantalla**, en el espacio vacío bajo la tarjeta de votación aparece por 8 s, lo mismo que dura en la tele, un recuadro noche con línea dorada. Lleva el conejo que levantó su nota (PNG chico) y el texto «¡TU NOTA ESTÁ EN PANTALLA!» con «La levanta el 5 · EL CONDE», en el color del conejo.
  - A los demás les sale «Tu nota quedó guardada», sin conejo.
- Este es el gancho personal: **mirar la tele para buscar tu paleta.** Eso es lo que convierte las 5 notas en algo que se juega y no solo se mira.
- **Qué hacen los conejos:** solo el conejo de esa persona, en su pose «festeja» quieta (PNG). Rebota una vez al aparecer (0,3 s) y nada más. Es uno de los 5 según la posición que le tocó a esa nota al azar, no la elige el conejo.
- **Voz (opcional):** Sin voz (el celular no suena).
- **Luces (Code 4):** ninguna (es personal).
- **Boceto para Code 2:**
  - Base `festival-celular.png` (390x844). La tarjeta de votación (y≈30 a 470) se mantiene igual, con los botones del 1 al 10.
  - Debajo, en y=490 a 640, con 12 px de margen a cada lado, va el recuadro nuevo: fondo #0c0b12 y borde superior dorado de 3 px.
  - A la izquierda, el conejo Morado a 120 px de alto. A la derecha, «¡TU NOTA ESTÁ EN PANTALLA!» en Big Shoulders de 26 px, y abajo «LA LEVANTA EL 5 · EL CONDE» en 18 px, en morado de equipo.
  - Encima de los botones, «✔ Tu nota: 9» (el texto que ya existe).
  - No tapa la tarjeta de votación ni el logo KRB de abajo. **La transmisión, cuando está, sigue abajo**: si la hay, el recuadro se achica a una línea de 48 px sin conejo.
- **Regla que se toca:** la síntesis deja el conejo del celular solo para la espera, «¡Saliste sorteado!» y el festejo del equipo. Esta viñeta suma un cuarto momento («tu nota salió»), de 8 s. Lo tiene que aprobar el consejo.

---

## Viñeta 3 · La pista de puntaje: los autos llegan desde el último lugar

- **Momento del juego:** «Pasar a los resultados» (`phase: 'results'`). La pantalla dice «VAMOS DESDE EL ÚLTIMO LUGAR · hasta la gran final · 3 PARTICIPANTES» y después cada toque del animador revela un lugar (`place1`, `place2`...; luces `festival_lugar_suspenso` y `festival_lugar_revela`). Al final quedan los 2 finalistas con el redoble (`final.drum`).
- **Pantalla:** tele o tablero 16:9 y OBS/GC.
- **Captura base:** `festival-antes.png` (el comienzo de los resultados) y `festival-redoble.png` (los finalistas). En OBS, `festival-redoble-obs.png`.
- **Qué se ve:**
  - En el recuadro principal, bajo «VAMOS DESDE EL ÚLTIMO LUGAR», aparece una **pista horizontal con una regla del 1 al 10** y un carril por participante (3 en El Festival y hasta 5 en El objeto). Al empezar, todos los autos esperan en la partida, cada uno con su número grande y el nombre completo del participante al lado.
  - Cada vez que el animador revela un lugar, **ese auto sale y frena exactamente en su nota** (por ejemplo, Verde, auto 3, frena en 7,6). La nota queda escrita en grande sobre el auto.
  - La lista RESULTADOS de la derecha sigue igual: la pista no la reemplaza, la hace visible.
  - Con los 2 finalistas, **los dos autos quedan en la partida, uno al lado del otro**, acelerando en el lugar mientras dura el redoble.
- **Qué hacen los conejos:**
  - Cada conejo maneja el auto del participante con su número. El conejo no compite: lleva el nombre de la persona.
  - Al llegar a su nota, cada uno hace **su gesto propio** (derrape de Verde, frenada en seco de Morado, giro de Celeste), sin festejo y con ojos felices. Llegar 3.º no es perder, es llegar.
  - En el redoble, los dos finalistas hacen **la misma animación, con la misma fase y la misma fuerza**: el rebote del Turbo, cada vez más rápido al ritmo de `sfx.roll()`. Ninguno se adelanta ni un píxel antes de que se revele el ganador.
- **Voz (opcional):** Sin voz. Es el momento más largo del animador; los autos hacen el suspenso sin hablar.
- **Luces (Code 4):** al llegar cada auto, `festival_lugar_revela` de hoy, con un barrido de 1 s en el color del auto, que es el del participante. En el redoble, `festival_redoble` tal cual, sin colores de conejo, para no dar ninguna pista.
- **Boceto para Code 2:**
  - **Tablero, sobre `festival-antes.png`:** el texto «VAMOS DESDE EL ÚLTIMO LUGAR» sube a y≈300 (hoy está en y≈525), y «hasta la gran final» y «3 PARTICIPANTES» se juntan en una línea en y≈370. La pista ocupa de x=100 a x=1100 y de y=470 a y=960.
  - La regla va arriba, en y=470: números del 1 al 10 en Big Shoulders de 36 px, en #f4bf5a.
  - Cada carril mide 150 px de alto, con una separación de 2 px en dorado al 30 %.
  - A la izquierda de cada carril, el número del participante en el cuadro amarillo real, a 60 px, y el nombre completo a 40 px, que se achica si no cabe y nunca se corta con «…».
  - El auto va a 130 px de alto (103x130), parado en la partida, x≈180.
  - En la viñeta, dibujar el estado tras revelar el 3.er lugar: Verde, auto 3, frenado sobre la marca 7,6, con «7,6» en 56 px encima. Rojo y Celeste siguen en la partida.
  - **Tablero, sobre `festival-redoble.png`:** «NICOLÁS MARTÍNEZ FLORES vs GONZALO CONTRERAS ÁLVAREZ» sigue arriba (y≈470 a 600). Debajo, de y=760 a 960, van solo los 2 carriles de los finalistas, con 2 fichas doradas iguales (1 y 2) en la partida y líneas de movimiento iguales detrás de las dos. «¡Redoble de tambores!» y «¿QUIÉN GANARÁ?» suben a y≈650 y 700.
  - **OBS, sobre `festival-redoble-obs.png`:** en el espacio vacío de la franja, de x=1110 a 1490 y de y=850 a 1005, los 2 autos a 140 px de alto, de frente, en paralelo. No se toca el QR de la derecha (x=1680 a 1850) ni los nombres.
  - Nada tapa el QR, su frase, la lista RESULTADOS ni el logo KRB.

---

## Viñeta 4 · El ganador cruza su nota

- **Momento del juego:** el animador revela al ganador (`phase: 'winner'`, `festival_ganador`/`objeto_ganador`, `festejo()`). En El objeto, antes viene la gran final de 8 s (`FINAL_MS`) y, si hay empate, `s.tie`.
- **Pantalla:** tele o tablero 16:9 (y OBS en su franja, igual que en la viñeta 3).
- **Captura base:** `festival-ganador.png` (El Festival) y `objeto-final.png` + `objeto-ganador.png` (El objeto).
- **Qué se ve:**
  - **El Festival:** la pantalla de celebración de hoy, sin cambios arriba: «1.º NICOLÁS MARTÍNEZ FLORES», «Tren al sur · Los Prisioneros», «PUNTAJE 8,1» y «¡FELICITACIONES!». Abajo, la pista se vuelve una franja fina. El auto del ganador (Rojo, auto 1) sale de la partida y **pasa al lado del auto del 2.º lugar**, que ya está frenado en su nota, hasta frenar en 8,1. Es el único adelantamiento del juego y llega justo cuando se sabe el puntaje.
  - **El objeto, gran final:** en `objeto-final.png`, bajo el reloj 0:05, los 2 autos finalistas están frente a frente en el centro, acelerando en el lugar mientras corre el reloj. **No se mueven con los votos**, porque eso daría pistas y arrastraría a los indecisos. Al revelarse al ganador, su auto da **dos topones a la meta** (el festejo común) y el otro queda quieto con ojos felices, sin choque ni empujón al que perdió.
  - Si hay empate, las 2 líneas de `s.tie` se leen tal cual y los autos no hacen nada distinto.
- **Qué hacen los conejos:**
  - El conejo del ganador hace **su festejo propio de 2 s** (Rojo choca contra el borde y rebota; Morado hace su reverencia) recién 1,5 s después de que aparece el nombre, para que el primer golpe de vista y el destello de luz sean de la persona.
  - Los demás conejos, en su lugar de la pista, hacen el festejo común en chico, **dos topones con las orejas arriba**, mirando al ganador: aplauden, no lloran.
- **Voz (opcional):** 🎙 HABLA EN VIVO, solo después del «📣 Para anunciar» del animador. Habla el conejo del ganador, con su frase típica y sin nombres: Rojo «¡ROJO, ARRIBA!» y Morado «¡CON CLASE!». Si el animador no aprieta «🎙 Hablar», el festejo se ve igual sin voz.
- **Luces (Code 4):** `festival_ganador`/`objeto_ganador` de hoy para la persona. Después de 1,5 s, `conejo_grito` corto (1 s) en el color del auto ganador, nunca encima del destello del ganador.
- **Boceto para Code 2:**
  - **Sobre `festival-ganador.png`:** no se toca nada de y=290 a 730. La franja de la pista va de x=200 a 1720 y de y=820 a 990, con fondo #0c0b12 al 85 % y línea dorada arriba. La regla del 1 al 10 va en 28 px; las marcas 1 y 10 en los extremos.
  - Autos a 140 px de alto. Celeste (auto 2, 2.º lugar) frenado en su nota. Rojo (auto 1) dibujado en la marca 8,1, con 3 «fantasmas» al 25 % detrás que muestran que pasó a Celeste. Verde (auto 3) en su nota.
  - Debajo de cada auto, solo su número en 40 px. El nombre grande ya está arriba y no se duplica.
  - No se tapa el logo KRB | MERCADO de abajo (y≈1015 a 1070): la franja termina en y=990.
  - **Sobre `objeto-final.png`:** de x=330 a 870 y de y=820 a 980, dentro del recuadro principal, bajo el reloj y sin tocarlo, los 2 autos de frente a 150 px de alto: auto 2 a la izquierda y auto 4 a la derecha, con el número del participante en 48 px bajo cada uno. «PABLO TORRES FLORES vs SOFÍA RIVERA VÁSQUEZ» sigue arriba, sin tocarlo, y la lista RESULTADOS de la derecha sigue igual.

---

## Costo de hacerlo

**Costo total: medio.** La versión barata es baja.

- **Bajo (PNG actuales y CSS):**
  - Las paletas en varilla (viñeta 1): las tarjetas ya existen y solo se les suma una línea y el PNG debajo, con la subida escalonada por `transition-delay`.
  - La pista de resultados (viñetas 3 y 4): es una regla, unos carriles y el PNG que se desplaza con `transform: translateX` hasta la posición de la nota. Los datos ya llegan (`places`, `score`, `final`).
  - El rebote del redoble y los topones del festejo son animaciones CSS de 2 cuadros sobre el mismo PNG. Funcionan en el Chrome antiguo de los decos sin WebGL.
  - El celular de la viñeta 2 necesita un cambio chico en el servidor: marcar en `s.sample` el token de quien votó, que hoy ya se usa para armarlo, y mandar al teléfono solo «tu nota es la paleta N». No se manda la lista de tokens.
- **Medio (sprites o vistas nuevas):**
  - La vista actual es de tres cuartos y de frente. Un auto que **avanza de izquierda a derecha** por una pista se ve raro si va de frente: necesita **una vista de perfil de cada auto** (5 renders) o un giro de la hoja de 32 ángulos que ya existe para el Gran Premio, si se puede exportar como PNG chicos.
  - Los gestos propios (derrape, trompo, reverencia) se ven bien solo con 3 o 4 cuadros por conejo.
  - Las caras (feliz, «X», etc.) van como capa sobre el visor, igual que en la síntesis.
- **Alto (3D o física):** nada de lo propuesto lo necesita. Un adelantamiento con cámara o choques reales entre autos sería 3D y no se hace.
- **Versión barata que conserva la idea:**
  - Viñeta 1 completa con los PNG de hoy.
  - Pista con los autos **de frente, deslizándose de lado** (como fichas de un tablero, sin girar), con un rebote al frenar.
  - Festejo común (dos topones) para todos en vez de los 5 propios.
  - Celular con el texto y el PNG chico.
  - Con eso se ve la integración completa sin un solo render nuevo.

## Riesgos de juego

1. **Legibilidad a 6 m:** el número que pinta el auto en el render no se lee a 6 m (en la versión heroe mide unos 20 px). La identidad la cargan el color, el cuadro amarillo con el número del participante a 60 px y el nombre en el carril; el auto es apoyo, no dato. La nota de cada paleta se mantiene al tamaño de hoy (130 px) y el conejo no se agranda a costa de la tarjeta.
2. **Ritmo del animador:** nada agrega un botón ni alarga los tiempos. La subida de las paletas cabe en los 8 s que ya existen, cada auto sale en el mismo toque que hoy revela el lugar y el viaje dura 1,2 s como máximo, para que el animador no espere al auto para leer. Si el animador toca rápido, el auto salta directo a su nota.
3. **Justicia (que el conejo no parezca hacer trampa):** el orden de las paletas es el azar de `s.sample` y no se reordena de menor a mayor, aunque daría más crescendo, porque Morado quedaría siempre con la nota más alta y parecería que «Morado puntea alto». La cara del conejo no cambia con la nota. Mientras se vota no hay pista, para no mostrar el promedio. En la gran final del objeto los autos no se mueven con los votos y, en el redoble, los dos finalistas hacen una animación idéntica.
4. **Equipos de color:** aquí el color sale del **número del participante**, no de un equipo. Si Cote aprueba los equipos de la noche, habrá choques: dos finalistas del mismo equipo, o un participante del equipo Verde que maneja el auto Rojo porque es el número 1. Propuesta: con equipos activos, cada participante maneja el auto de su equipo y, si se repite el color, el carril lleva el número grande para distinguirlos. Sin equipos, rige el número. Además, con más de 5 cupos (`K_MAX`/`O_MAX` cambiados en el panel) no alcanzan los autos: en ese caso la pista se apaga y queda la lista de hoy.
