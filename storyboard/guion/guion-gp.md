# Storyboard de los conejos · El Gran Premio (`carrera`) — PROPUESTA, solo texto

El Gran Premio es el juego natural de los conejos: tiene los mismos 5 equipos (Rojo, Celeste, Verde, Amarillo, Morado), la Sala ya asigna un equipo a cada persona y es la final de la noche. Momentos reales del juego en vivo: lámina «Así se juega» → «¿Quieres ser piloto?» → sorteo de los 5 y «¡Saliste sorteado para ser piloto!» → «▶ Abrir la carrera N» → semáforo y cuenta 3-2-1 → carrera de 3 vueltas («Vuelta N de 3») → final de cada carrera, fijo hasta el botón verde (marcador, GC por piloto, «🔋 Mostrar el ranking de baterías») → 5 → 4 → 3 autos → podio final con «🎆 Fuegos artificiales».

---

## Viñeta 1 · LOS CINCO A LA PISTA

- **Momento del juego:** presentación, lámina «EL GRAN PREMIO / ASÍ SE JUEGA» del tablero (al elegir el juego).
- **Pantalla:** tele/tablero 16:9 (y la misma entrada en el GC de OBS, tercio de abajo).
- **Conejos:** los 5 juntos (presentación, permitido), en el orden fijo de los asientos con su número 1 a 5. Habla solo el Rojo «El Turbo», porque es el impaciente y abre la carrera.
- **Qué hace:** entran en auto uno detrás de otro y se detienen en fila; pose «espera»; ojos «feliz». El Rojo hace su gesto (rebote hacia adelante, acelera en el lugar) y pasa a pose «habla». Sale cada uno en auto a los 4 s.
- **Dónde va:** franja de abajo de la esquina inferior derecha, en fila corta. No tapa el QR ni «Escanea el código QR con tu celular», el texto de la lámina, los logos ni el aviso de KRB Kids.
- **Voz:** Animador antes: «¡Llegó la final de la noche: El Gran Premio!». Luego 🎙 HABLA EN VIVO (Rojo): "¡ROJO, A LA PISTA!". Animador después lee la lámina.
- **Luces (Code 4):** `juego_siguiente` (existente). Más `conejo_entra` (nuevo, propuesta) con barrido de los 5 colores.
- **Celular del público:** primero los 2 s de instrucciones (sin conejo encima). Después, «Eres del Equipo <Color>» y arriba, chico, el PNG del conejo de su equipo en pose «espera».
- **Boceto:** captura real de la lámina «Así se juega» en 1920x1080; abajo a la derecha, los 5 autitos en fila con su número, sobre fondo noche #0c0b12 con línea dorada; el Rojo con la barra LED de la boca encendida.

---

## Viñeta 2 · CARGA LA BATERÍA

- **Momento del juego:** instrucciones, recuadro «📢 Instrucciones» del panel y la lámina, justo antes de «¿Quieres ser piloto?».
- **Pantalla:** tele/tablero 16:9; en el panel del animador solo la frase sugerida y el botón del Celeste.
- **Conejo:** Celeste «La Brisa», la calculadora tranquila: es la que cuenta la parte del público, que es pensar en equipo (tocar para cargar la batería del piloto).
- **Qué hace:** entra en auto, gira la cabeza (giro del auto, de la hoja de 32 ángulos) hacia la lámina; pose «piensa» con ojos «confiado» y después pose «habla». Sale en auto. 4 s en total.
- **Dónde va:** esquina inferior derecha, debajo del QR y sin tocar su frase; no tapa el texto de la lámina ni el aviso de KRB Kids.
- **Voz:** Animador antes explica los pilotos y el premio (el texto de «📢 Instrucciones»). Luego 🎙 HABLA EN VIVO (Celeste): "¡CELESTE: TODOS SUMAN!". Animador después: «¿Quién quiere ser piloto?».
- **Luces (Code 4):** `conejo_entra` (nuevo, propuesta) en celeste; no hay momento del Gran Premio para las reglas hoy, por eso se propone `gp_reglas` (nuevo, propuesta), base tranquila.
- **Celular del público:** «¿Quieres ser piloto?». Sin conejo (no está en espera ni sorteado). Al piloto sorteado: «¡Saliste sorteado para ser piloto!» con «✅ Sí, quiero» / «🙅 No, gracias» y arriba el conejo de su equipo en pose «acierta», 1,5 s, sin tapar los botones.
- **Boceto:** captura real de la lámina con el QR a la derecha; el Celeste de perfil, mirando hacia el texto, chico en la esquina inferior derecha; línea dorada abajo.

---

## Viñeta 3 · LUCES ROJAS (suspenso)

- **Momento del juego:** «▶ Abrir la carrera N» y la parrilla con el semáforo y la cuenta 3-2-1 (el acelerador está trabado hasta que se apagan las luces).
- **Pantalla:** celular del piloto (a bordo). En la tele/tablero y el GC, sin conejo: es suspenso.
- **Conejo:** Rojo «El Turbo» en el celular del piloto Rojo (cada piloto ve el suyo; el boceto muestra el Rojo). Es el impaciente: el acelerador trabado es su momento.
- **Qué hace:** en la pantalla de la parrilla, antes del semáforo, su gesto de acelerar en el lugar (rebote hacia adelante), pose «espera», ojos «sorpresa». Con el semáforo encendido queda quieto y solo parpadea. Al apagarse las luces desaparece.
- **Dónde va:** en el celular del piloto, en la parrilla («Largas N.º»), arriba y chico. Nunca en el espejo ni sobre la vista a bordo, el semáforo, «👆 Toca aquí», los km/h ni el acelerador.
- **Voz:** Calla. Animador en vivo: «¡Pilotos listos… luces… y se apagan!».
- **Luces (Code 4):** `gp_semaforo` (nuevo, propuesta: rojo que se enciende con cada luz) y `gp_largada` (nuevo, propuesta: destello al apagarse). El conejo no lleva luz propia aquí.
- **Celular del público:** «Eres del Equipo <Color> · lo apoyan N» y la batería del público para tocar. Sin conejo (no tapa el botón).
- **Boceto:** captura real del celular del piloto acostado en la parrilla, con «Largas N.º»; el conejo Rojo arriba, chico, con ojos de sorpresa y el auto inclinado hacia adelante; todo lo demás libre.

---

## Viñeta 4 · ¡VAMOS, VERDE! (ganador de la carrera)

- **Momento del juego:** final de cada carrera, fijo hasta el botón verde: marcador del tablero («1.º lugar · Equipo <Color> · 400 puntos») y en el GC de OBS el GC por piloto con el rectángulo del ganador; después de «📣 Para anunciar».
- **Pantalla:** tele/tablero 16:9 y OBS/GC.
- **Conejo:** el del equipo ganador. El boceto usa a Verde «El Chasquilla», porque en la captura real ganó el Equipo Verde. En el podio final (5 → 4 → 3 y «🎆 Fuegos artificiales») salen los 5 juntos con el festejo común.
- **Qué hace:** entra en auto después de que el animador anuncia; pose «festeja», ojos «feliz»; festejo propio (doble topón de costado), luego pose «habla». Sale en auto. 4 s. En el podio final: los 5 con dos topones del auto y orejas arriba, 2 s.
- **Dónde va:** tele, esquina inferior derecha, fuera del QR y del marcador. GC, esquina inferior derecha, igual que en la tele, fuera de los GC de los pilotos y del rectángulo del ganador. No tapa nombres, puntos, escalones ni el botón verde.
- **Voz:** Animador primero, con «📣 Para anunciar»: «¡Gana el Equipo Verde!». Luego 🎙 HABLA EN VIVO (Verde): "¡VAMOS, VERDE!". Si gana el Amarillo, La Chispa dice su "¡SE PICÓ!". El conejo nunca dice nombres ni puntos.
- **Luces (Code 4):** el destello del ganador es de la persona, no del conejo. Se propone `gp_ganador` (nuevo, propuesta) para el anuncio y, 9 s después, `premio_entrega` (existente; hoy el Gran Premio en vivo no lo manda), y recién ahí el conejo con `conejo_grito` (nuevo, propuesta: el local del color del ganador 3 s). Para los fuegos del podio final, `gp_fuegos` (nuevo, propuesta).
- **Celular del público:** el equipo ganador ve 1,5 s arriba su conejo festejando sobre su color; los demás, su lugar y puntos sin conejo.
- **Boceto:** captura real del GC de OBS con los GC de los pilotos en orden de asientos y el rectángulo verde del ganador; el Verde con su doble topón en la esquina inferior derecha, lejos del QR y del confeti, con la boca LED encendida.

---

## Notas del juego

- Lugar en la tele: el tablero del Gran Premio usa torre · transmisión · QR; hay que comprobar con la captura que la esquina inferior derecha queda libre bajo el QR (si no, el conejo va en la franja de abajo, siempre la misma).
- Para Cote: ¿el conejo del equipo eliminado sale con «¡LA PRÓXIMA!» y ojos tristes, o el eliminado queda sin conejo? La recomendación es que no salga, para no restar al ganador.
- El Gran Premio en vivo no manda momentos de luces propios (solo `juego_siguiente`): todo lo marcado «nuevo, propuesta» se acuerda con Code 4. La vista `/gps` (PARRILLA, CLASIFICACIÓN, PODIO) sigue en prueba: el guion usa las fases del juego en vivo.
