# Guion del storyboard: ¿Quién quiere ser ganador? (`desafio`)

Dos partes que corren juntas: la partida del concursante (12 preguntas, 3 etapas) y la Trivia del Ganador del público (con su tómbola al final). Por eso van 5 viñetas.

## Viñeta 1. Se enciende la escalera

- **Momento del juego:** el juego se carga en pantalla, cortina negra y música del comienzo (`desafio-intro.mp3`, 24 s); fase `setup`.
- **Pantalla:** tele/tablero 16:9.
- **Conejo(s):** los 5 juntos (es presentación), en el orden fijo Rojo, Celeste, Verde, Amarillo, Morado.
- **Qué hace:** entran en auto en fila, cada uno con su gesto (Rojo rebota adelante, Celeste gira la cabeza, Verde derrapa, Amarillo rebota saltarín, Morado frena en seco). Pose «espera», ojos felices. Salen a los 4 s.
- **Dónde va:** esquina inferior derecha, en fila chica. No tapa el QR bajo la escalera, la escalera de premios ni el aviso de KRB Kids.
- **Voz:** Calla (suena la música del comienzo; el conejo nunca habla encima de una canción). El animador, al bajar la música: «¡Llegó ¿Quién quiere ser ganador?!».
- **Luces (Code 4):** `desafio_inicio` (15 s de fiesta y luego `desafio_base`). Opcional `conejo_entra` (nuevo, propuesta) solo si no pisa la fiesta.
- **Celular del público:** nombre de la actividad y lo que viene (`syncAct()`); conejo chico arriba en la espera, sin sonido.
- **Boceto:** captura real del tablero con la cortina abriéndose y la escalera de 12 escalones; los 5 autos chicos entrando por la esquina inferior derecha, sobre fondo noche con línea dorada.

## Viñeta 2. Calma y a subir

- **Momento del juego:** presentación del concursante y de los 3 premios por etapa; fase `intro` (o `subintro` cuando sube un reemplazo).
- **Pantalla:** OBS/GC.
- **Conejo(s):** Celeste «La Brisa». Es la calculadora tranquila: calza con un juego de ir pregunta a pregunta y saber retirarse.
- **Qué hace:** entra en auto, giro de cabeza, pose «habla», ojos «confiado»; la boca LED se mueve con la voz. Sale a los 4 s.
- **Dónde va:** tercio de abajo, lado derecho. No tapa el QR de arriba a la izquierda, la escalera con los comodines, el nombre del concursante ni su lugar bajo el nombre.
- **Voz:** 🎙 HABLA EN VIVO: "¡CELESTE: CALMA Y A SUBIR!". Antes, el animador presenta al concursante con su lugar y explica las 3 etapas y los premios; después dice «¡Vamos con la primera pregunta!». Solo cuando ya terminó la música del comienzo.
- **Luces (Code 4):** sobre `desafio_presenta` y luego `desafio_base`; con `conejo_entra` (nuevo, propuesta) en celeste.
- **Celular del público:** la presentación con los premios; las instrucciones de 2 s de la Trivia del Ganador van sin conejo encima.
- **Boceto:** captura real del GC de OBS con el concursante presentado y la escalera; Celeste en el tercio inferior derecho, ojos entrecerrados y barra LED encendida.

## Viñeta 3. Respuesta definitiva

- **Momento del juego:** el concursante da su respuesta definitiva y suena el suspenso (`desafio-revela.mp3`) hasta «✨ Revelar»; fase `locked`.
- **Pantalla:** vertical 9:16 (pantalla de pie).
- **Conejo(s):** Morado «El Conde». Frena en seco y queda perfecto: es el único que sabe quedarse quieto con elegancia en el suspenso.
- **Qué hace:** ya estacionado, sin entrar ni salir. Pose «piensa», ojos normales que solo parpadean. Nada de movimiento hasta que el animador revela.
- **Dónde va:** franja de abajo, siempre el mismo lugar. No tapa la pregunta, las 4 alternativas, la marcada ni el reloj.
- **Voz:** Calla (la definitiva es del animador). El animador: «¿Es tu respuesta definitiva?… Vamos a ver». Después de revelar: si es correcta, el animador lo celebra; si es incorrecta, el conejo no dice nada.
- **Luces (Code 4):** `desafio_definitiva` (el conejo quieto). Al revelar, `desafio_correcta` o `desafio_incorrecta`, que son de la persona.
- **Celular del público:** su respuesta A/B/C/D de la Trivia ya cerrada (`lock`); sin conejo.
- **Boceto:** captura real de la pantalla de pie con la pregunta y la alternativa marcada; Morado chico en la franja de abajo, de perfil, quieto y con ojos parpadeando.

## Viñeta 4. Subió la escalera

- **Momento del juego:** fin de la partida (`end`, ganó la pregunta 12 o se retiró con premio), después del «📣 Para anunciar» y del destello del ganador. Suena una vez la música del cierre (`desafio-intro.mp3`).
- **Pantalla:** tele/tablero 16:9.
- **Conejo(s):** el conejo del equipo del concursante (con la regla de equipos) o el que le tocó al concursante. En el boceto: Amarillo «La Chispa», la showman, porque es el festejo más grande.
- **Qué hace:** entra en auto, pose «festeja», ojos felices: festejo común (dos topones y orejas arriba) más su variante (salta tres veces). 4 s y sale.
- **Dónde va:** esquina inferior derecha. No tapa los 3 premios con su ganador (`prizeWinners`), el nombre del ganador ni el QR.
- **Voz:** Calla mientras suena la música del cierre. Si la música ya terminó: 🎙 HABLA EN VIVO: "¡AMARILLO: QUÉ NIVEL!". Antes, el animador anuncia al ganador y cada premio con quien lo pasó; el conejo solo remata después.
- **Luces (Code 4):** el remate va después de `premio_entrega` (9 s), nunca encima de `desafio_ganador`; luego `conejo_sale` (nuevo, propuesta). Si se retiró: después de `desafio_retiro`. Si perdió el cuarto: no hay festejo; Morado o el del equipo con ojos tristes y "¡LA PRÓXIMA!".
- **Celular del público:** cada premio con su ganador; el conejo del equipo del ganador 1,5 s arriba en los celulares de ese equipo.
- **Boceto:** captura real del tablero con la pantalla final de premios y ganadores; Amarillo en el aire en la esquina inferior derecha, orejas arriba, con confeti real del `festejo()` detrás.

## Viñeta 5. Ganador de la Trivia y puente

- **Momento del juego:** «Mostrar ganador de la Trivia del Ganador» con la tómbola de 5,5 s, y luego el paso al juego siguiente.
- **Pantalla:** tele/tablero 16:9 y celular del público.
- **Conejo(s):** Verde «El Chasquilla». El simpático que llega derrapando: cierra la noche del juego y lleva al público al siguiente.
- **Qué hace:** después del «📣 Premio especial», entra derrapando de lado, pose «habla», ojos felices, boca LED con la voz. Sale en auto hacia afuera de la pantalla. 4 s.
- **Dónde va:** esquina inferior derecha. No tapa la tómbola, el nombre del ganador de la Trivia, el ranking ni el aviso de KRB Kids.
- **Voz:** Calla durante la tómbola. Después: 🎙 HABLA EN VIVO: "¡VERDE: VAMOS AL SIGUIENTE!". Antes, el animador anuncia al ganador de la Trivia y su premio especial; después presenta el juego que sigue.
- **Luces (Code 4):** `tombola_gira` y `trivia_ganador` sin conejo; el puente después de `premio_entrega`, con `conejo_sale` (nuevo, propuesta) y luego `juego_siguiente`.
- **Celular del público:** el ganador de la Trivia y «Ya viene el próximo juego» (`syncAct()`); conejo chico arriba en la espera.
- **Boceto:** captura real del tablero con el ganador de la Trivia del Ganador; Verde derrapando en la esquina inferior derecha, con una huella de giro corta, sin blur.

## Notas del juego

- La música del comienzo (24 s) y la del cierre suenan justo en la presentación y en el final: el conejo calla mientras suenan; Cote decide si su voz espera a que terminen o si el DJ baja la música.
- Reemplazos (fase `swap`, «Sorteamos un reemplazo»): no lleva viñeta propia; se propone que el conejo del que perdió diga solo "¡LA PRÓXIMA!" con ojos tristes y que Celeste repita la viñeta 2 en `subintro`.
- Comodines (50:50, público, llamada con su reloj de 30 s y su música): el conejo no aparece; todo lo hace el animador.
