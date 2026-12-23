# Elegir el juego: los conejos dentro del juego

Idea central: en «Por votación», cada juego es un carril y los votos empujan su auto. La meta está pintada en el 50 %, que es la regla real para ganar, y la bandera solo baja cuando el reloj llega a 0:00. En «Por sorteo», la tómbola es una fila de autos estacionados con una luz que salta de uno en uno.

**Corrección del consejo (23 dic):** la etiqueta dorada del ganador va solo del ancho de su columna y no tapa a los juegos vecinos. Ese defecto también se está corrigiendo en el juego real.

Qué cambia respecto de la idea de Code 0 («gana el que llega primero»):
1. **La meta va en el 50 %, no al final del carril.** Así la regla de «más de la mitad de los votos» se ve sin leerla: si un auto cruza la línea, ese juego gana; si ninguno la cruza, hay segunda vuelta. Además, el carril va de 0 a 50 % y no de 0 a 100 %, así que con 6 juegos los autos no quedan amontonados en la salida. La distancia entre ellos se ve el doble de grande.
2. **La meta se cierra hasta 0:00.** El voto se puede cambiar mientras la votación está abierta, así que un auto puede pasar la línea y volver atrás. Si cruzar la línea fuera ganar, la pantalla estaría mintiendo. Por eso la línea es una barrera dorada y la bandera a cuadros baja solo cuando se decide el ganador (`phase: 'done'`). Eso da tensión de verdad: «¡El Objeto está pasado, pero todavía lo pueden bajar!».
3. **Hay 6 juegos y solo 5 conejos.** La votación incluye el Grand Prix (`optionsOf` en `gamevote-ui.js`: bingo, rosco, festival, objeto, desafio, carrera). Propuesta: los 5 conejos manejan los 5 juegos que no son de autos, y el carril del Grand Prix es «la pista de ellos»: va pintado a cuadros y sin piloto. Si gana el Grand Prix, salen los 5 juntos, porque la regla permite los 5 en el festejo final. **DECIDE COTE.**
4. **Quién maneja qué juego se sortea una vez por noche** (la «parrilla de la noche») y se mantiene en la votación, en el sorteo y en todas las rondas. Si el Rojo manejara siempre el Bingo y existen los equipos, los del equipo Rojo votarían por su conejo y no por el juego que quieren. El sorteo nocturno reduce ese sesgo y además hace que cada noche sea distinta.

---

## Viñeta 1 · LA PARRILLA DE SALIDA

- **Momento del juego:** el animador toca el botón verde «🗳️ Iniciar votación (30 s)». En el servidor, `/api/gamevote` `start` pasa a `phase: 'voting'`, `round: 1` y `options` con los 6 juegos. Votos en 0, reloj en 0:30. En «Iniciar votación sin instrucciones» pasa lo mismo.
- **Pantalla:** tele/tablero 16:9 (`views.gameVote`, escenario `votojuego`) y `pv.html` en los decos.
- **Captura base:** `elegir-voto.png`.
- **Qué se ve:** los 6 círculos de porcentaje se cambian por 6 carriles verticales, uno sobre cada nombre de juego, que sigue en el mismo lugar. Abajo de cada carril va la línea de SALIDA y en cada salida espera un auto con su conejo, visto desde atrás y apuntando hacia arriba. Arriba cruza la META: una barrera dorada #f4bf5a con la marca «50 %». El carril del Grand Prix va pintado a cuadros y sin auto. Cada carril lleva un borde de 4 px con el color de su juego (el mismo de los círculos de hoy: bingo #ff2e93, rosco #9b6bff, festival #ffc400, objeto #19d6b0, desafío #ff7a1a, Grand Prix #e5413a). El público tiene que reconocer el juego por su color, igual que hoy, y no por el color del conejo.
- **Qué hacen los conejos:** los 5 quietos en la salida, en el orden de la parrilla de la noche. Solo hacen un rebote de 4 px al aparecer, con 0,1 s de diferencia entre uno y otro, de izquierda a derecha, para que se note que están todos. Después no se mueven hasta que llega el primer voto. El número del auto (1 a 5) va como círculo blanco con el número negro en Big Shoulders de 28 px, dibujado con CSS encima del auto, porque el número del render no se lee a ese tamaño.
- **Voz:** Sin voz. El animador dice «¡A votar! ¡Tienen 30 segundos!».
- **Luces (Code 4):** `juegovoto_abre` (nuevo, propuesta): un destello verde de partida, como el semáforo cuando cambia a verde. Va en el mismo instante del clic, sin cuenta regresiva previa: la votación ya está abierta y no hay que sumar segundos.
- **Boceto para Code 2:**
  - Sobre `elegir-voto.png`: se borran los 6 anillos y su número, que ocupan x 90-1545 e y 460-715.
  - Se dibujan 6 carriles de 200 px de ancho, centrados en x = 212, 454, 696, 938, 1180 y 1422 (los centros de los anillos de hoy). La salida va en y = 700 (línea blanca de 2 px y «SALIDA» en 14 px). La meta va en y = 470 (barrera dorada de 6 px de alto, que cruza los 6 carriles de x 110 a 1525, con «50 %» en 22 px a la izquierda, en x 110).
  - Cada auto es el cuadro «hacia arriba» de su `gp-auto-<color>-hoja.png` (cuadro 24 de la hoja de 8x4 de 320 px), recortado a 80 px de alto y apoyado con la trompa en y = 700.
  - El carril del Grand Prix (x 1322-1522) va con un patrón a cuadros negro y gris oscuro al 25 % de opacidad.
  - No se tocan: el título, «Quedan 0:14» (y 398), los nombres de los juegos (y 740-860), «55 VOTOS EN TOTAL» (y 890) ni el QR con «Escanea el código QR con tu celular» (x 1570-1805, y 400-690). El último carril termina en x 1525, con 45 px de aire antes del QR.
  - Variante «🎲 Por sorteo» (primer clic, «Iniciar sorteo»), sobre `elegir-tombola.png`: debajo de la tarjeta (y 800-960, fondo libre) van estacionados los autos de los juegos que pueden salir (`g.ready.pool`), en vista `-lado`, de 120 px de alto y separados 260 px, centrados entre x 420 y 1500. Bajo cada auto, el nombre del juego en 26 px. Se deja libre la esquina inferior izquierda (x 0-400, y 960-1080), donde aparece el aviso de KRB Kids (`#kids-ad`), y el logo de abajo (y 1015-1070).

## Viñeta 2 · LA CARRERA DE LOS VOTOS (META CERRADA)

- **Momento del juego:** la votación abierta (`phase: 'voting'`), quedan 0:13. La tele pide el estado cada 1 s (`pollT` de 1000 ms en `gamevote-ui.js`) y los votos llegan en vivo. También vale para la segunda vuelta («Iniciar segunda vuelta (30 s)»), que tiene solo 2 carriles.
- **Pantalla:** OBS/GC (franja baja `#gv.gv-gc`) y, con el mismo dibujo, la tele.
- **Captura base:** `elegir-voto-obs.png`.
- **Qué se ve:** cada auto sube a la altura exacta de su porcentaje. Detrás deja una estela en el color de su juego, que es la barra del gráfico: si la imagen no carga, la barra sigue diciendo lo mismo. El Objeto (53 %) ya está pasado de la meta, pero la barrera dorada sigue cerrada y la estela pasa por debajo de ella. El Bingo (19 %) va segundo, a un poco más de un tercio del camino a la meta. Al lado de cada auto, a la derecha, va su porcentaje en grande y, debajo, los votos. En la segunda vuelta, los 2 carriles van al doble de ancho y los autos al doble de tamaño: es el duelo.
- **Qué hacen los conejos:** solo se mueven lo que digan los datos. Cada segundo el auto se desliza a su nueva altura en 0,9 s, a velocidad pareja (`transition: transform 0.9s linear`, sin rebote ni sobrepaso, para que nunca se vea más arriba de lo que tiene). Cuando un auto pasa a otro no hay gesto ni voz: aquí vale la regla de que los conejos callan durante los votos, y el adelantamiento lo relata el animador. Si un auto baja porque le cambiaron votos, retrocede a la misma velocidad. Así se entiende que el voto se puede cambiar.
- **Voz:** Sin voz. El animador: «¡El Objeto pasó la mitad! ¡Pero la bandera baja en cero!».
- **Luces (Code 4):** `juegovoto_5s` (nuevo, propuesta): un pulso blanco por segundo en los últimos 5 segundos. Las luces nunca siguen el color del que va primero, para no adelantar el resultado.
- **Boceto para Code 2:**
  - Sobre `elegir-voto-obs.png` (franja x 77-1613, y 783-1037): se borran los 6 anillos (y 808-940).
  - Los carriles se centran en x = 727, 885, 1044, 1203, 1361 y 1520, de 120 px de ancho. La salida va en y = 940 y la meta en y = 835 (barrera dorada de 4 px, de x 660 a 1590).
  - Los autos (cuadro 24 de la hoja) van de 44 px de alto. Posición de la trompa: y = 940 - (porcentaje / 50) x 105, y por encima del 50 % se sube hasta y = 812 como máximo. Con los datos de la captura: Bingo 19 % en y ≈ 900, Rosko 5 % en y ≈ 930, Festival 9 % en y ≈ 921, Objeto 53 % en y ≈ 830 (pasado de la barrera), ¿Quién quiere ser ganador? 11 % en y ≈ 917. El Grand Prix, a cuadros, con su estela de 4 %.
  - El porcentaje va a la derecha del auto en 28 px y los votos debajo en 12 px.
  - No se tocan: «VOTACIÓN», «¿QUÉ JUEGO QUIEREN JUGAR?», «Quedan 0:13» ni «57 VOTOS EN TOTAL» (x 109-610), los nombres (y 955-1020) ni el QR de la esquina (x 1672-1882). Arriba de y 783 no se dibuja nada: ahí está el animador.

## Viñeta 3 · TU VOTO EMPUJA ESE AUTO (CELULAR)

- **Momento del juego:** la votación abierta, justo después de que la persona toca un juego en su celular (`vote`; el celular sabe su voto por `g.mine`). Los celulares no reciben los votos de los demás mientras la votación está abierta (`gameVoteRev` solo avisa al abrir y al cerrar), y así se queda.
- **Pantalla:** celular del público.
- **Captura base:** `elegir-voto-celular.png`.
- **Qué se ve:** el celular no muestra la carrera (no tiene los datos y no debe tenerlos). Le dice a la persona cuál es su auto en la tele, para que mire la pantalla grande y lo vea subir. El texto «Toca el juego que quieres jugar.» se cambia por una fila con el auto chico del conejo que maneja ese juego y la frase «TU VOTO EMPUJA A EL ROSKO». Si cambia el voto, cambian el auto y el nombre. Si eligió el Grand Prix, en lugar del auto va una banderita a cuadros: «TU VOTO EMPUJA AL GRAND PRIX».
- **Qué hacen los conejos:** el conejo del juego elegido entra al costado de la frase con un rebote de 0,3 s y queda quieto. Es uno solo, el de ese carril, con su número. Sin sonido. Al cerrar la vuelta, si ganó su juego, hace su festejo propio de 1,5 s (por ejemplo, el Celeste un trompo de 360). Si perdió, el auto queda quieto con los ojos tristes (PNG de expresión) y la frase «¡LA PRÓXIMA!», nunca algo sobre la persona.
- **Voz:** Sin voz.
- **Luces (Code 4):** ninguna (es el celular de cada persona).
- **Boceto para Code 2:**
  - Sobre `elegir-voto-celular.png` (390 x 844): se marca «🎡 El Rosko» como el botón elegido (x 200-361, y 155-222), con el borde violeta de 3 px como lo pinta hoy el voto propio.
  - El renglón «Toca el juego que quieres jugar.» (y 541-558) se cambia por una franja de x 28 a 362 e y 532-576: a la izquierda, el auto del conejo que maneja El Rosko en esa parrilla, en vista `-lado` de 40 px de alto (x 36-80); a la derecha, «TU VOTO EMPUJA A EL ROSKO» en Big Shoulders de 20 px, en mayúsculas.
  - No se tocan: los 6 botones, «Quedan 0:13» (y 510-530) ni el botón de KRB Kids (y 607-688). La transmisión sigue abajo, como siempre.
  - Nunca va encima de los 2 s de instrucciones del juego (`phoneHowto`).

## Viñeta 4 · BAJA LA BANDERA

- **Momento del juego:** el reloj llega a 0:00 y el servidor decide (`phase: 'done'` con `winner`, `decidedAt`). La tele muestra hoy «¡GANÓ EL OBJETO MÁS EXTRAÑO!» y el panel pasa solo al juego a los 8 s (`gameDrawGo`). El conejo habla solo después de que el animador lo dice en voz alta («📣 Para anunciar»).
- **Pantalla:** tele/tablero 16:9 (y la misma lógica en la franja de OBS).
- **Captura base:** `elegir-voto-resultado.png`.
- **Qué se ve:**
  - (0 s) La barrera dorada se vuelve bandera a cuadros y se abre solo en el carril ganador. El auto del Objeto la cruza de un tirón hasta el borde de arriba del carril.
  - Los otros 5 autos se apagan, con el mismo `dim` que hoy tienen los anillos perdedores.
  - (0,4 s) El auto ganador gira hacia el público: pasa por los cuadros 24 → 0 → 8 de la hoja, en 0,4 s, sin 3D.
  - (0,8 s) En ese lugar aparece el render de frente (`-heroe`) del conejo, con el visor y los ojos felices.
  - Si nadie pasó el 50 % (`phase: 'result'` con `runoff`), la bandera no baja: los 2 autos de la segunda vuelta quedan encendidos (`sel`) y los otros 4 vuelven a la salida apagados.
  - Si la segunda vuelta termina en empate (`tie`), los 2 autos quedan parejos en la línea. El ganador cruza solo cuando aparece el texto que ya existe, «Empate en la segunda vuelta: se decidió por sorteo», para que nunca parezca que lo ganó en la pista.
- **Qué hacen los conejos:**
  - El que manejaba el juego ganador hace su festejo propio de 2 s (si es el Celeste, «La Brisa», un trompo limpio de 360), después de que el animador nombra el juego.
  - Los otros 4 no festejan ni se ponen tristes en la tele: solo quedan apagados. La derrota es de un juego, no de nadie.
  - Si gana el Grand Prix, los 5 autos cruzan juntos la meta de su carril a cuadros, en fila india, con el festejo común: dos topones y orejas arriba.
- **Voz (opcional):** 🎙 HABLA EN VIVO, el conejo del juego ganador, con su frase típica. Por ejemplo, el Celeste: «¡LIMPIECITO!». Va después de que el animador diga «¡Ganó El objeto más extraño!» y antes de que el panel pase solo al juego (a los 8 s). Si no alcanza a decirlo, no habla: el ritmo manda.
- **Luces (Code 4):** `juegovoto_ganador` (nuevo, propuesta), en el **color del juego** ganador (#19d6b0 para el Objeto) y no en el del conejo, porque gana el juego. Después, `juego_siguiente` (existe), al cargar el juego.
- **Boceto para Code 2:**
  - Sobre `elegir-voto-resultado.png`: la barrera de y 470 se vuelve una franja a cuadros blanca y negra de 12 px, abierta solo en el carril del Objeto (x 838-1038).
  - El render `gp-auto-celeste-heroe.png` (si el Celeste maneja el Objeto esa noche) se achica a 240 px de alto (190 de ancho) y se centra en x = 938, entre y 450 y 690, donde estaba el anillo de 52 %. «52 %» y «31 VOTOS» suben a una ficha sobre la meta, en y 410-445: 44 px en dorado y 14 px.
  - Los otros 5 carriles se dibujan como la viñeta 1, apagados al 35 %, con su porcentaje gris.
  - No se tocan: «RESULTADO DE LA VOTACIÓN», «¡GANÓ EL OBJETO MÁS EXTRAÑO!» (y 280-390), la etiqueta dorada del ganador (x 804-1070, y 708-797), «60 VOTOS EN TOTAL» ni el QR (x 1570-1805, y 400-690). El render no puede pasar de y 690: si pisa la etiqueta, se achica.
- **En «🎲 Por sorteo» (la misma pieza, distinto momento):** segundo clic, «Girar la tómbola» (`views.juegoDraw`, `ROLL_MS = 4500`).
  - **Captura base:** `elegir-tombola.png` durante el giro y `elegir-tombola-resultado.png` al final.
  - **Qué se ve:**
    - Mientras el nombre gira en grande (sigue siendo lo que se lee de lejos), una luz dorada salta por los autos estacionados de la viñeta 1, sincronizada con cada cambio de nombre (el mismo `spin`, que va cada vez más lento).
    - Cuando para, el auto que salió avanza 60 px, hace un topón y se va manejando hasta su casillero, «1.º juego» (x 502-917, y 641-727). Ahí queda un auto chico de 48 px a la izquierda del nombre del juego, y la fila de casilleros se lee como los boxes de la noche.
    - Los casilleros que faltan siguen con su candado.
  - **Justicia:** hoy la tómbola puede terminar en un nombre que no es el ganador y saltar al ganador después (`paintWin`). Con texto casi no se nota. Con una luz que se detiene en un auto, se vería como trampa. La secuencia del giro se arma hacia atrás desde `g.last.game`, para que el último salto caiga siempre en el auto que salió.
  - **Voz:** calla mientras gira. El conejo que salió dice su frase después de que el animador nombra el juego.
  - **Luces:** `tombola_gira` y `tombola_resultado` (existen).

---

## Costo de hacerlo

**En general: bajo.** No hace falta dibujar conejos nuevos: las 4 vistas que se usan ya existen en el repositorio (`public/img/gp-auto-<color>-{hoja,lado,frente,heroe}.png`), y la hoja trae 32 rumbos ya dibujados.

- **Bajo (PNG actuales y CSS):**
  - Recortar de cada hoja los cuadros 24 (hacia arriba), 0 y 8 (el giro) y guardarlos como PNG chicos. El héroe de hoy pesa 161 KB y pasa el tope de 150 KB, así que se achica a 240 px de alto (menos de 60 KB).
  - Carriles, estela del color del juego, barrera, bandera a cuadros (`repeating-linear-gradient`), número con CSS y movimiento con `transform: translateY` y `transition` lineal. Todo eso funciona en el Chrome antiguo, sin variables CSS.
  - El texto del celular con `g.mine`.
  - La secuencia de la tómbola armada hacia atrás.
  - El trabajo real es pintar lo mismo en tres lugares: `gamevote-ui.js` (tele y GC), `pv.html` (ES5) y la vista del celular. Más la parrilla de la noche en el servidor: un sorteo al abrir la sala, guardado en `db.gameDraw`.
- **Medio (sprites nuevos):**
  - Los ojos de expresión (triste, feliz) y la boca LED encima del héroe, como capas PNG aparte por conejo.
  - El festejo propio de cada uno en la tele (trompo, derrape, topón, reverencia) armado con cuadros de la hoja. El trompo de 360 sale gratis de los 32 rumbos; los saltos y la reverencia necesitan cuadros nuevos.
- **Alto (3D o física):**
  - Usar el auto 3D en vivo (`gp3d.js`, WebGL). No sirve para los decos ni para `pv.html`, y no se propone.

**Versión barata que conserva la idea:** solo la tele y el GC (`gamevote-ui.js`). Carriles con estela, auto del cuadro 24, meta cerrada en el 50 % y bandera al final. El ganador no gira: queda arriba encendido y los demás apagados. Sin celular, sin voz y sin festejos propios. Los decos con `pv.html` siguen con los anillos de hoy hasta una segunda etapa.

## Riesgos de juego

1. **Legibilidad a 6 m:**
   - En la tele, el porcentaje baja de unos 90 px (dentro del anillo) a unos 56 px (al lado del auto). La lectura de lejos la tiene que hacer la altura del auto y la estela del color del juego, no el número. Por eso la estela no es opcional.
   - El auto visto desde atrás no muestra la cara: es la vista correcta para correr callado, y la cara aparece recién al ganar.
   - Los nombres largos («EL FESTIVAL DE MERCADO KENNEDY») siguen debajo, en su lugar de hoy y completos.
   - En OBS los autos quedan de 44 px: sirven para la transmisión, no para el local.
2. **Justicia:**
   - El auto se mueve lineal y queda exactamente en su porcentaje, sin rebote ni sobrepaso.
   - La meta no se abre antes de 0:00.
   - En un empate gana el sorteo, y la pantalla lo dice.
   - La tómbola termina siempre en el auto que salió.
   - Riesgo abierto: el carril del Grand Prix sin conejo puede atraer menos votos, o más, porque se ve distinto. Conviene mirarlo en las primeras noches.
3. **Equipos de color:**
   - El color del conejo no es el color del juego (el Rojo puede manejar el Bingo, que es magenta). Para que nadie lea «gana el equipo Rojo», el borde, la estela y las luces van siempre en el color del juego. El color del conejo queda solo en el auto.
   - Si se activan los equipos, el sorteo de la parrilla de cada noche evita que un equipo vote siempre por el mismo juego, pero no elimina que vote por su conejo. Si eso molesta, en la votación el celular no muestra al conejo antes de votar, solo después (como en la viñeta 3).
4. **Ritmo y decos:**
   - No suma ni un segundo: la parrilla aparece con el mismo clic de «Iniciar votación». La bandera, el giro y la voz caben dentro de los 8 s que hoy espera el panel antes de pasar al juego.
   - En los decos son 6 imágenes que se mueven una vez por segundo con `transform`. Sin WebGL, sin video y sin sombras.
   - Si un PNG no carga, queda la estela, que ya es un gráfico de barras completo.
