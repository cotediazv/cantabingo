# Guion del storyboard: Elegir el juego (Manual, Por sorteo, Por votación)

Juego sin ganador persona: lo que «gana» es un juego. El conejo hace la cortina de la elección y el puente al juego que salió; calla en la tómbola y en los votos.
En «👆 Manual» no aparece conejo: el animador toca el juego y empieza de una (no hay momento que cubrir).

---

## Viñeta 1. LOS CINCO EN LA PARRILLA

- **Momento del juego:** «Por votación», primera lámina de la presentación (fase `intro` de `db.gameVote`), al tocar el botón verde «📢 Iniciar instrucciones». En «🎲 Por sorteo», el mismo momento es el 1.er clic «Iniciar sorteo» (las pantallas muestran los juegos que pueden salir).
- **Pantalla:** tele/tablero 16:9 (`views.gameVote` / `views.juegoDraw`). En la vertical 9:16, la misma entrada en la franja de abajo.
- **Conejo(s):** los 5 juntos (es presentación), en el orden fijo Rojo, Celeste, Verde, Amarillo, Morado, con su número en el auto.
- **Qué hace:** entran en fila en auto desde la derecha y frenan en su lugar; pose «espera», ojos «feliz». Al frenar, cada uno hace su gesto de 1 tiempo (Rojo acelera en el lugar, Celeste gira la cabeza, Verde derrapa de lado, Amarillo rebote saltarín, Morado frena en seco). Salen en auto a los 4 s.
- **Dónde va:** tele, esquina inferior derecha, en fila chica; no tapa el título de la lámina, el dibujo del juego, el QR ni el aviso de KRB Kids. Vertical: franja de abajo.
- **Voz:** 🎙 HABLA EN VIVO: "¡AMARILLO: A ELEGIR EL JUEGO!" (habla el Amarillo, «La Chispa», la showman; boca LED del visor encendida).
  Animador antes, con su voz: «Ahora ustedes eligen qué jugamos». Animador después: lee las reglas de la lámina para el público.
- **Luces (Code 4):** `juego_siguiente` (existe). Encima, `conejo_entra` (nuevo, propuesta): barrido de los 5 colores en orden.
- **Celular del público:** la lámina de la presentación (sale también en los celulares). Sin conejo en el celular.
- **Boceto (Code 2):** captura real de la primera lámina de la presentación en el tablero; los 5 autos en fila chica en la esquina inferior derecha, sobre fondo noche #0c0b12 con línea dorada, el Amarillo con la barra LED encendida.

---

## Viñeta 2. LA REGLA EN UNA LÍNEA

- **Momento del juego:** última lámina de la presentación, «¡A votar!», justo antes de que el animador toque «🗳️ Iniciar votación (30 s)».
- **Pantalla:** tele/tablero 16:9. En OBS/GC la presentación va en la franja baja (`#gv.gv-gc`): ahí el conejo NO aparece, para no apilarse con la franja ni con el QR de la esquina.
- **Conejo protagonista:** el Celeste, «La Brisa», la calculadora: le calza la regla de «más de la mitad de los votos».
- **Qué hace:** entra en auto, frena; pose «habla», ojos «confiado» (entrecerrados). Gira la cabeza hacia el centro de la pantalla y sale en auto. 3 s.
- **Dónde va:** tele, esquina inferior derecha; no tapa «¡A votar!», el QR dentro del cuadro ni el botón de los juegos de la lámina.
- **Voz:** 🎙 HABLA EN VIVO: "¡CELESTE: UN VOTO POR CELULAR!"
  Animador antes: «Tienen 30 segundos». Animador después: toca «🗳️ Iniciar votación (30 s)» y dice «¡A votar!». Desde ahí el conejo calla.
- **Luces (Code 4):** hoy Elegir el juego no tiene momento de votación. Propuesta: `juegovoto_abre` (nuevo, propuesta) al iniciar la votación y `juegovoto_cierra` (nuevo, propuesta) al cerrar la vuelta; la entrada del conejo con `conejo_entra` (nuevo, propuesta) en celeste.
- **Celular del público:** la lámina «¡A votar!»; al abrirse la votación, los 5 juegos para votar. Sin conejo (está votando).
- **Boceto (Code 2):** captura real de la lámina «¡A votar!» en el tablero, con el Celeste chico en la esquina inferior derecha, ojos entrecerrados y la barra LED encendida.

---

## Viñeta 3. LA TÓMBOLA GIRA (SUSPENSO)

- **Momento del juego:** «Por sorteo», 2.º clic «Girar la tómbola» (`views.juegoDraw`, escenario `juego`). Vale igual para los 30 s de la votación abierta y la segunda vuelta («Iniciar segunda vuelta (30 s)»), con los círculos de porcentaje en vivo.
- **Pantalla:** tele/tablero 16:9 y OBS/GC.
- **Conejo protagonista:** el Rojo, «El Turbo», el impaciente: el chiste es que él, que nunca para, se queda quieto esperando.
- **Qué hace:** ya está quieto en su lugar antes del giro. Pose «espera», ojos «sorpresa»; solo parpadea. Nada de rebote ni de auto mientras gira (regla de suspenso). Se va en auto apenas la tómbola para, sin mostrar nada.
- **Dónde va:** tele, esquina inferior derecha, chico; no tapa la tómbola, los casilleros 1.º, 2.º… de la noche ni los círculos de la votación. OBS: esquina contraria al QR, fuera del tercio donde sale el juego.
- **Voz:** Calla.
  El animador hace el suspenso: «¿Qué juego nos toca?… ¡Gira la tómbola!».
- **Luces (Code 4):** `tombola_gira` (existe). En la votación: `juegovoto_abre` (nuevo, propuesta). Sin momento del conejo encima.
- **Celular del público:** «el sorteo del próximo juego», sin adelantar cuál sale mientras gira (regla vigente). Sin conejo.
- **Boceto (Code 2):** captura real de la tómbola girando en el tablero; el Rojo quieto en la esquina inferior derecha con ojos de sorpresa, sin líneas de movimiento.

---

## Viñeta 4. ¡SE VIENE ESE JUEGO! (REMATE Y PUENTE)

- **Momento del juego:** después de que sale el juego (tómbola detenida, o ganador de la votación) y DESPUÉS de que el animador lo dice en voz alta. Antes de que el panel pase solo al juego (a los 8 s en la votación, o con «▶ Ir a…»).
- **Pantalla:** tele/tablero 16:9, vertical 9:16 y OBS/GC.
- **Conejo protagonista:** el Amarillo, «La Chispa», la showman: es la que contagia ganas de jugar. (Si se usan los equipos, el conejo del equipo que va primero en la barra de 5 colores.)
- **Qué hace:** entra en auto, rebote saltarín; pose «festeja», ojos «feliz». Hace el festejo común: dos topones del auto + orejas arriba (2 s). Sale en auto hacia el lado del juego, como si se fuera a jugarlo. 4 s en total.
- **Dónde va:** tele, esquina inferior derecha; no tapa el nombre del juego que salió, su ícono, los casilleros de la noche ni el QR. Vertical: franja de abajo. OBS: tercio de abajo, fuera de la franja del QR.
- **Voz:** 🎙 HABLA EN VIVO: "¡AMARILLO: SE PICÓ!" (no dice el nombre del juego: ya lo dijo el animador y lo muestra la pantalla).
  Animador antes: «¡Salió El Rosko!» (o el juego que sea, nombre completo). Animador después: «¡Vamos con El Rosko!» y pasa al juego.
- **Luces (Code 4):** `tombola_resultado` (existe) con el nombre del juego; el conejo entra 1 s después, con `conejo_entra` (nuevo, propuesta) en amarillo y `conejo_sale` (nuevo, propuesta). En la votación: `juegovoto_ganador` (nuevo, propuesta). Luego `juego_siguiente` (existe) al cargar el juego.
- **Celular del público:** cuál juego salió y «qué viene» (`syncAct()`). Si se usan los equipos, el PNG chico del conejo de su equipo arriba, 1,5 s, solo si su equipo va primero. Nunca encima de los 2 s de instrucciones del juego que empieza.
- **Boceto (Code 2):** captura real de la pantalla del juego que salió (por ejemplo El Rosko) en el tablero; el Amarillo con las orejas arriba en la esquina inferior derecha, en el aire del segundo topón.

---

## Notas del juego

1. Decisión para Cote: en el GC de OBS la presentación y la votación ya ocupan la franja baja; se propone que el conejo no salga en el GC en las viñetas 1 a 3 y solo entre en la 4.
2. Riesgo: la tómbola no puede adelantar el juego, así que el conejo de la viñeta 4 espera a que el animador lo diga; el disparador del panel se habilita solo después de `tombola_resultado`.
3. Para Code 4: Elegir el juego hoy solo tiene `juego_siguiente` y `tombola_gira`/`tombola_resultado`; la votación no tiene momentos (`juegovoto_abre`, `juegovoto_cierra`, `juegovoto_ganador` son propuesta).
