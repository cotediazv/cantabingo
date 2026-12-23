# Storyboard de los conejos: Karaoke y salas light (guion)

PROPUESTA PARA COTE. Solo storyboard: no cambia nada del karaoke ni de la sala light.
Regla del karaoke (síntesis): el conejo sale **solo entre canciones**, sobre la entrada del DJ. Nunca sobre la letra, nunca mientras alguien canta, nunca habla encima de una canción.
Pantallas reales: GC Light de OBS (`#/light-gc/<local>`) con sus botones **GC KARAOKE** (franja «Ahora canta» / «Sigue» con el QR chico a la izquierda) y **QR GRANDE**; vertical del local (`#/light-v/<local>/karaoke`); celular de la sala light (pedir canción). El panel del DJ (sala light) no lleva conejo.

---

## Viñeta 1. «Se abre el micrófono»

- **Momento del juego:** paso a Karaoke. El jueves en Mercado Kennedy, a las 21:45 la sala pasa sola a Karaoke (`AUTO_KARAOKE`); los otros días, el DJ toca **GC KARAOKE** en el panel de la sala light. Primera vez de la noche, todavía sin nadie cantando (la franja dice «¡Pide tu canción!» / «¿Te animas?»).
- **Pantalla:** OBS/GC (GC Light en GC KARAOKE) y vertical 9:16 del local.
- **Conejo(s):** los 5 juntos (es la presentación del karaoke), en el orden fijo Rojo, Celeste, Verde, Amarillo, Morado, con su número en el auto.
- **Qué hace:** entran en fila en auto desde la derecha y frenan en seco; pose «espera», ojos felices; dos topones del auto + orejas arriba (festejo común). Salen en auto antes de 4 s.
- **Dónde va:** OBS: tercio de abajo, a la derecha, justo encima de la franja del GC KARAOKE; no tapa el QR chico de la izquierda con «Escanea el código QR con tu celular», ni «Ahora canta» ni «Sigue». Vertical: franja de abajo, sin tapar el QR para pedir canciones.
- **Voz:** antes, el animador o el DJ: «¡Arrancó el karaoke en Mercado Kennedy!». Después: 🎙 HABLA EN VIVO (El Conde, Morado): "¡CON CLASE, A CANTAR!". El conejo nunca dice el nombre del local ni la regla.
- **Luces (idea para Code 4):** `karaoke_abre` (nuevo, propuesta), con `conejo_entra` (nuevo, propuesta) como barrido corto. Solo en Kennedy, donde hay luces.
- **Celular del público:** sala light con el formulario para pedir canción; arriba, PNG chico de los 5 conejos 1,5 s, sin sonido.
- **Boceto:** captura real del GC KARAOKE vacío en OBS (1920x1080); los 5 autos en fila sobre la franja, a la derecha, con la línea dorada #f4bf5a y fondo noche; el QR chico de la izquierda limpio.

## Viñeta 2. «Escanea y pide»

- **Momento del juego:** el DJ toca **QR GRANDE** (QR grande y lista) para invitar a pedir canciones. Con sala de juegos abierta en el local, es el QR de la sala de juegos (`joinOf()`, un solo QR toda la noche).
- **Pantalla:** OBS/GC (QR GRANDE) y vertical 9:16.
- **Conejo(s):** La Brisa (Celeste, n.º 2), porque es la tranquila: la que muestra el camino sin apuro.
- **Qué hace:** entra en auto, gira la cabeza (giro del auto) hacia el QR, sin tocarlo; pose «habla», ojos «confiado»; barra LED de la boca con el volumen. Sale a los 4 s.
- **Dónde va:** OBS: esquina inferior derecha, lejos del QR grande y de la lista; no tapa el QR, «Escanea el código QR con tu celular» ni los nombres de la lista. Vertical: franja de abajo, bajo el QR.
- **Voz:** antes, el animador: «Escanea el código QR con tu celular y pide tu canción». Después: 🎙 HABLA EN VIVO (La Brisa): "¡LIMPIECITO, PIDE LA TUYA!". No repite lo que dice la pantalla.
- **Luces (idea para Code 4):** `karaoke_qr` (nuevo, propuesta): luz pareja y tranquila, sin cambio fuerte.
- **Celular del público:** el formulario para pedir canción (canción, artista y reemplazo). Sin conejo encima del formulario; si acaso, el PNG chico arriba solo en la espera.
- **Boceto:** captura real de QR GRANDE con lista de 4 o 5 nombres completos; La Brisa abajo a la derecha, la cabeza girada hacia el QR, a un costado y sin taparlo.

## Viñeta 3. «¡Aplausos!» (entre canciones)

- **Momento del juego:** el DJ toca «Ya cantó» en el panel del karaoke: termina una canción y la franja del GC KARAOKE pasa al siguiente («Ahora canta» / «Sigue»). Es el único hueco entre canciones; la pista siguiente no empieza todavía.
- **Pantalla:** OBS/GC (GC KARAOKE) y vertical 9:16.
- **Conejo(s):** La Chispa (Amarillo, n.º 4), porque es la showman: pide el aplauso para quien cantó.
- **Qué hace:** entra en auto, rebote saltarín; pose «festeja», ojos felices; salta tres veces con orejas arriba (su festejo, 2 s). Sale antes de que empiece la pista.
- **Dónde va:** OBS: tercio de abajo a la derecha, encima de la franja, sin tapar «Ahora canta», «Sigue» (nombre, canción y artista completos) ni el QR chico. Vertical: franja de abajo.
- **Voz:** antes, el animador: «¡Un aplauso para quien acaba de cantar!». Después: 🎙 HABLA EN VIVO (La Chispa): "¡ESO, ESO!". Si la canción no salió bien, igual sin burla: "¡BIEN AHÍ!". Nunca dice el nombre de quien cantó ni del que sigue. Calla si la pista ya empezó.
- **Luces (idea para Code 4):** `karaoke_aplauso` (nuevo, propuesta): destello corto de 2 s, que vuelve solo al estado del karaoke antes de la canción siguiente.
- **Celular del público:** a quien le toca (el «Sigue»), nada nuevo del conejo; el resto, sin cambios. Sin equipos en la sala light, no hay festejo de equipo en el celular.
- **Boceto:** captura real del GC KARAOKE con «Ahora canta» y «Sigue» con nombres largos; La Chispa en el aire (tercer salto) arriba de la franja, a la derecha.

## Viñeta 4. «Hasta el próximo jueves» (puente o cierre)

- **Momento del juego:** se cierra el pedido de canciones por horario (Kennedy 00:30, Frida 00:00, Tobalaba 22:10; `HOURS` en `karaoke.js`) y el DJ deja la última canción. Después viene **FONDO <LOCAL>** (se aprieta solo a la 01:00) o el GC de la sala light que elija el DJ.
- **Pantalla:** OBS/GC (GC KARAOKE, después de la última canción) y vertical 9:16.
- **Conejo(s):** El Conde (Morado, n.º 5), porque es el elegante: cierra con una reverencia. (Si la noche cierra con los 5, va como final; propuesta abierta para Cote.)
- **Qué hace:** entra en auto, frena en seco, pose «festeja», ojos felices; reverencia (inclina el auto hacia adelante). Sale en auto hacia la derecha antes de 4 s.
- **Dónde va:** OBS: esquina inferior derecha; no tapa la franja ni el QR. Nunca encima de FONDO <LOCAL> (ahí el GC queda limpio, sin logos). Vertical: franja de abajo.
- **Voz:** antes, el animador o el DJ: «Gracias por cantar con nosotros, nos vemos la próxima». Después: 🎙 HABLA EN VIVO (El Conde): "¡CON CLASE, HASTA PRONTO!". Sin la canción sonando.
- **Luces (idea para Code 4):** `karaoke_cierra` (nuevo, propuesta) con `conejo_sale` (nuevo, propuesta).
- **Celular del público:** la sala light ya no deja pedir canciones (karaoke cerrado) y al final «Ve los registros en vivo de esta y todas las noches en krbstage.cl»; arriba, PNG chico de El Conde 1,5 s.
- **Boceto:** captura real del GC KARAOKE sin «Ahora canta»; El Conde inclinado en la esquina inferior derecha, sobre fondo noche con línea dorada.

---

## Notas del juego

1. La voz del conejo sale por el tablero hacia los parlantes del local, y en el karaoke el que manda es el DJ. Hay que decidir si el disparador va en el panel de la sala light, que hoy no tiene conejo, o solo en el del animador. Con «Silenciar», el DJ y el animador siempre pueden cortarla.
2. En la sala light no hay equipos (no se reparte color al entrar): aquí el conejo es solo personaje, sin barra de 5 colores ni «Momento grito». Decide Cote si se suman.
3. El karaoke no tiene hoy ningún momento de luces: los cuatro (`karaoke_abre`, `karaoke_qr`, `karaoke_aplauso`, `karaoke_cierra`) son propuestas nuevas para acordar con Code 4, y solo valen en Mercado Kennedy.
