# El último en pie: los conejos dentro del juego

Las personas siguen siendo los monitos de palitos de Cote; **los autos de los conejos son los equipos y, en la final, cada finalista**: el último en pie es el último auto que sigue andando.

> Por qué no «un auto por persona» (idea de partida de Code 0): con 60 a 150 jugadores, cada auto mediría unos 10 px en la tele (ilegible a 6 m) y además borraría los monitos, que son el dibujo de Cote. La idea se conserva cambiando la escala: **5 autos = 5 equipos** mientras juega el salón, y **3 autos = 3 finalistas** en el escenario. Ahí sí, cada eliminación es un auto que se detiene.
>
> Imágenes que se usan (ya existen, hoy en la rama de trabajo `wt-esprap`, no en `main`): `gp-auto-<color>-heroe.png` (362x480, 170 KB), `gp-auto-<color>-lado.png` (240x238, 16 KB), `gp-auto-<color>.png` (vista de arriba, 256x256, 27 KB) y `gp-auto-<color>-hoja.png` (32 ángulos). Coordenadas sobre capturas de 1920x1080 (celular: 390x844).
>
> Supuesto: la regla de equipos de la síntesis (cada persona tiene su color toda la noche). Cada viñeta dice qué pasa si Cote no la aprueba.

## Viñeta 1 · «La parrilla de respuestas»

- **Momento del juego:** fase `question`, desde «▶ Iniciar pregunta» hasta «⏹ Cerrar la pregunta y mostrar la respuesta». Hoy el animador cierra a ojo con el número de respondidos de su panel.
- **Pantalla:** tele/tablero 16:9 (también la pantalla de pie).
- **Captura base:** `enpie-pregunta.png`.
- **Qué se ve:** el recuadro de la derecha, que hoy está vacío salvo «CONTESTA EN TU CELULAR», pasa a ser una pista de 5 carriles verticales. En cada carril el auto de un equipo (vista de arriba, mirando hacia arriba) sube a medida que **su equipo responde**: abajo = nadie respondió, en la línea dorada de arriba = respondió el 100 % de los que están en pie de ese equipo. Es una carrera de quién responde, no de quién acierta: nunca muestra respuestas ni aciertos. Cuando los 5 autos tocan la línea, el animador sabe que puede cerrar.
- **Qué hacen los conejos:** los 5, en el orden fijo 1 Rojo, 2 Celeste, 3 Verde, 4 Amarillo, 5 Morado. Avanzan con un deslizamiento suave (0,3 s por paso) cada vez que el servidor manda el conteo; al llegar a la línea, un solo rebote (el «acelera en el lugar»). Sin expresiones ni voz: es suspenso del animador.
- **Voz (opcional):** Sin voz. (El animador ya tiene qué decir: «¡Falta el Morado!»).
- **Luces (Code 4):** sin cambio durante la pregunta; un pulso blanco corto cuando los 5 llegan a la línea (`enpie_todos_respondieron`, propuesta), que también le avisa al animador.
- **Boceto para Code 2:**
  - Se decora el recuadro real `ep-side wait` (x 978-1600, y 148-980). Su texto «PREGUNTA ABIERTA / CONTESTA EN TU CELULAR» sube y queda arriba, en y 180-330, mismo tamaño.
  - Debajo, una placa #0c0b12 de x 1010-1570, y 360-960, con 5 carriles de 112 px de ancho separados por líneas finas #2a2735; línea dorada #f4bf5a de meta en y 400.
  - En cada carril, `gp-auto-<color>.png` girado para que mire hacia arriba, a 96x96 px, centrado en su carril. Dibujar 3 alturas distintas para que se lea la carrera: Rojo y Celeste casi en la meta (y 410), Verde a la mitad (y 640), Amarillo y Morado abajo (y 840).
  - Bajo cada carril, en y 920, el número del equipo (1 a 5) en Big Shoulders 40 px blanco, para quien no distingue colores.
  - No se toca: la pregunta y las 3 alternativas (izquierda), los contadores de arriba, el QR (x 1672-1882, y 706-960) ni el logo.
  - Sin la regla de equipos: el recuadro queda como hoy.

## Viñeta 2 · «Los pits: el auto que se queda sin equipo»

- **Momento del juego:** fase `cut` (fin de la ronda 1, 2 y 3), cuando el lienzo de las personas ya quedó quieto (unos 6 s después de entrar, al final del `rumble`). Se repite en la recta final (`reveal` con `direct`, las personas caen al vacío).
- **Pantalla:** tele/tablero 16:9 y pantalla de pie. En la pantalla liviana `sEnpie()` va la versión fija, sin movimiento.
- **Captura base:** `enpie-cut.png` (y `enpie-cut-recta-final.png` para la recta final).
- **Qué se ve:** un marcador de 5 autos de lado, uno por equipo, con cuántas personas de ese equipo siguen de pie. Los monitos son los mismos de hoy, sin colores: los autos no tocan el lienzo ni empujan a nadie (el temblor es del piso, no de un conejo). Cuando un equipo llega a 0 en pie, su auto **se detiene**: queda gris, inclinado y con humo, y su número pasa a «FUERA». El último auto con color es el equipo que va ganando la noche en este juego.
- **Qué hacen los conejos:** entran al marcador solo cuando el lienzo termina (no compiten con la caída). El que más subió en la ronda (más vueltos de la banca) hace su gesto característico 1 vez (por ejemplo El Chasquilla derrapa de lado). El que se detiene: gris, sin rebote, ojos «X» (si se pagan los ojos; ver costo). Nadie festeja encima del que se detuvo.
- **Voz (opcional):** solo en el corte de la ronda 3 («se cierra la puerta»), después de que el animador dice los números, el conejo que va primero: 🎙 HABLA EN VIVO «¡CON CLASE, HASTA EL FINAL!» (si es El Conde) o la frase típica de su equipo. En las rondas 1 y 2, Sin voz.
- **Luces (Code 4):** al quedar un auto «FUERA», un barrido de 1 s del color de ese equipo que se apaga a gris (`enpie_equipo_fuera`, propuesta). Nunca encima del temblor.
- **Boceto para Code 2:**
  - Zona libre real del corte: arriba a la derecha, x 1150-1840, y 175-395 (entre la línea morada de los contadores, y 145, y la parte de arriba del lienzo). Ahí va una placa #0c0b12 con borde dorado de 2 px.
  - Dentro, 5 `gp-auto-<color>-lado.png` a 120x119 px, en fila con 12 px entre ellos, en el orden fijo. Bajo cada uno, el número de en pie de su equipo en Big Shoulders 44 px (ej.: 9, 8, 7, 6, 5 que suman los 35 de la captura) y, más chico, el número del equipo.
  - En `enpie-cut-recta-final.png`, pintar el Amarillo detenido: escala de grises, girado -8°, 12 px más abajo, 3 círculos grises semitransparentes de humo sobre el capó y «FUERA» en lugar del número.
  - No se toca: el título, los contadores, «FIN DE LA RONDA», el número grande y «PERSONAS DE PIE», el lienzo (base dorada y banca), las líneas de abajo («24 EN LA BANCA», «CAYERON 17…») ni el QR.
  - Si con muchos jugadores las filas de monitos suben más allá de y 400, el marcador baja a 0,8 de su tamaño y no se dibuja encima del lienzo.
  - Sin la regla de equipos: no hay marcador; el corte queda como hoy.

## Viñeta 3 · «Tu auto en el celular»

- **Momento del juego:** en `question` y `reveal`, la línea de estado del jugador (`pep-me`: vidas, «En pie», «En la banca»). En el momento en que alguien queda finalista (`me.finalist`, «¡Eres finalista! Acércate a nuestro escenario»), antes de la fase `final`.
- **Pantalla:** celular del público.
- **Captura base:** `enpie-celular.png`.
- **Qué se ve:** cada persona maneja su auto: el de su equipo. Junto a sus corazones va su auto chico; al perder la última vida y pasar a la banca, el auto queda gris (la banca son los pits, pero el texto sigue diciendo «En la banca»); al volver con 3 de 4, recupera su color. Cuando queda finalista, el celular le muestra **su auto para la final**: con equipos es el de su equipo; sin equipos, elige uno de los 5 con un toque mientras camina al escenario (si no elige en 15 s, se le asigna el primero libre). Ese auto es el que la tele pone sobre su nombre en la final (viñeta 4).
- **Qué hacen los conejos:** un solo auto, el de la persona. Sin sonido. Al perder una vida, un topón de 0,3 s (sacudida corta); al volver de la banca, 2 topones y orejas arriba (el festejo común, 1,5 s). Nunca encima de los 2 s de instrucciones ni sobre las alternativas.
- **Voz (opcional):** Sin voz.
- **Luces (Code 4):** ninguna propia (es individual).
- **Boceto para Code 2:**
  - La línea morada de arriba de la tarjeta (y 30, de lado a lado) se pinta del color del equipo de la persona.
  - Entre los contadores (y 100) y «Ronda 1 de 3» (y 140), agregar la línea de estado real con el auto: `gp-auto-<color>-lado.png` a 56x56 px a la izquierda (x 30-86), y a su derecha «❤❤❤ En pie · Puesto 12 de 38» en 16 px. Correr hacia abajo 64 px todo lo que sigue; las 3 alternativas siguen enteras en pantalla.
  - Segunda versión (finalista), sobre la misma tarjeta: «¡ERES FINALISTA!» arriba y debajo una grilla de 5 autos `-lado` a 120 px (3 arriba, 2 abajo), con el número del equipo; los ya tomados, en gris y sin toque. Debajo, «Acércate a nuestro escenario».
  - No se toca: la pregunta, los botones A, B y C, «Responde antes de que se cierre la pregunta» ni la transmisión de abajo.

## Viñeta 4 · «Tres autos en el escenario, uno sigue andando»

- **Momento del juego:** fase `final` (por turnos, botones del animador «✔ Correcta» y «✘ Incorrecta») y fase `done` después del «📣 Para anunciar».
- **Pantalla:** tele/tablero 16:9 y OBS/GC.
- **Captura base:** `enpie-final.png`, `enpie-final-obs.png` y `enpie-done.png`.
- **Qué se ve:** cada finalista tiene su auto parado sobre su tarjeta, como en una parrilla de salida. «✘ Incorrecta» **detiene ese auto** en el mismo instante en que su tarjeta pasa a «Eliminado»: gris, se hunde un poco, humo. Ganar es ser el último auto con color. En `done`, el auto del ganador entra junto a su nombre y hace su festejo; los autos detenidos ya no aparecen (no hay burla).
- **Qué hacen los conejos:** los de los 3 finalistas. Durante el turno, quietos (solo parpadean): el suspenso es del animador. El auto del turno tiene un brillo dorado bajo las ruedas. «✔ Correcta»: un rebote de 0,3 s, nada más, para no frenar el ritmo. «✘ Incorrecta»: el auto se detiene en 0,6 s con ojos «X» (si se pagan) y queda así. En `done`: el auto del ganador entra con derrape y hace el festejo propio de su equipo (2 s), por ejemplo La Chispa salta tres veces; luego queda quieto.
- **Voz (opcional):** solo en `done`, después del «📣 Para anunciar» y del confeti, el conejo del auto ganador: 🎙 HABLA EN VIVO con la frase típica de su equipo («¡VAMOS, VERDE!»). Nunca dice el nombre: lo dijo el animador.
- **Luces (Code 4):** «✘ Incorrecta» = `enpie_eliminado` (propuesta), apagón corto del color de ese auto. Ganador: el destello es de la persona (`enpie_ganador`, propuesta); el color del equipo ganador entra recién con el festejo del auto, después del `premio_entrega`.
- **Boceto para Code 2:**
  - `enpie-final.png`: subir «LA FINAL · EN EL ESCENARIO» de y 420 a y 180. Sobre cada tarjeta (x 78-558, 600-1080, 1122-1600; arriba en y 482) va su `gp-auto-<color>-heroe.png` a 165x220 px, centrado en la tarjeta, con las ruedas apoyadas en el borde de arriba (y 262-482). Ej.: Fernanda = Verde con brillo dorado (su turno), Pablo = Rojo, Antonia = Morado.
  - Segunda versión de `enpie-final.png` después de un «✘ Incorrecta»: el auto de Pablo en gris, girado -8°, 14 px más abajo, 3 círculos de humo; su tarjeta dice «Eliminado» como hoy.
  - `enpie-final-obs.png`: en la franja de abajo, antes de cada nombre, `gp-auto-<color>-lado.png` a 44x44 px; correr cada nombre 52 px a la derecha. El eliminado: auto gris. No se toca «EL ÚLTIMO EN PIE», «EN PIE 3» ni el QR (x 1653-1862, y 533-788).
  - `enpie-done.png`: el auto `-heroe` del ganador a 226x300 px en x 1410-1636, y 340-640, a la derecha del nombre y por encima del QR (que empieza en y 706); entra desde la derecha a esa altura, sin cruzar el QR. No tapa «EL ÚLTIMO EN PIE», el nombre completo, «¡Felicitaciones!» ni los contadores.
  - Nada encima de los nombres ni de «Su turno».

## Costo de hacerlo

**Medio.** La parte visible es barata; lo que cuesta es la regla de equipos en el servidor.

- **Bajo (PNG actuales + CSS):** viñeta 4 completa sin ojos «X» (auto con color, auto gris, giro, hundirse, humo con 3 círculos CSS, entrada con derrape usando `-lado` y `-heroe`); la elección de auto del finalista en el celular (viñeta 3, segunda parte) con un dato nuevo `fin.players[i].car`; el auto chico en la línea de estado del celular. Para los decos y `pv.html`, guardar una copia gris ya hecha de cada `-lado` (16 KB) en vez de usar `filter`, y nunca usar `-heroe` (170 KB, pasa el tope de 150 KB).
- **Medio (sprites o datos nuevos):** la regla de equipos en `enpie.js` (equipo de cada persona, en pie y respondidos por equipo en el estado) para las viñetas 1 y 2 y para el auto del celular; los ojos «X» y la boca LED como capa 2D encima del visor, que hay que ajustar a mano a cada vista (`-heroe`, `-lado`, vista de arriba). La vista de arriba mirando hacia arriba sale de la `-hoja` (32 ángulos) sin modelo nuevo.
- **Alto (3D o física):** choques reales entre autos, autos que empujan monitos, humo con partículas. No hace falta y se descarta.
- **Versión barata que conserva la idea:** solo la final con autos (viñeta 4) y la elección del auto en el celular del finalista (viñeta 3, segunda parte). No necesita equipos, se hace con los PNG de hoy y ya cumple «el último en pie es el último auto andando». Las viñetas 1 y 2 entran cuando Cote apruebe los equipos.

## Riesgos de juego

1. **Legibilidad a 6 m:** el morado del equipo se pierde sobre el fondo morado de Kennedy; por eso todos los autos van sobre placa #0c0b12 y con número de equipo. En la captura `enpie-cut-recta-final.png` ya hay dos cifras que no calzan en la misma pantalla («8 EN PIE / 52 EN LA BANCA» arriba y «14 PERSONAS DE PIE / 46 EN LA BANCA» al centro): el marcador de autos debe sacar sus números de la misma fuente que el número grande, o la gente va a ver tres cifras distintas. Revisar eso antes de sumar el marcador.
2. **Ritmo del animador:** la viñeta 1 lo acelera (cierra cuando los 5 autos llegan). El marcador entra después del lienzo, sin alargar el corte. La elección de auto del finalista dura lo que tarda en caminar al escenario y nunca bloquea el botón verde (si no eligió, se asigna).
3. **Chrome antiguo de los decos:** solo `<img>` que se mueven, giran o cambian de PNG; sin WebGL, sin video y sin variables CSS. El lienzo de las personas no se toca, así que no suma carga a lo que ya corre.
4. **Justicia y equipos:** los autos reaccionan solo al estado del servidor después del botón del animador, nunca antes; la carrera de la viñeta 1 mide porcentaje respondido, no aciertos ni cantidad (así un equipo grande no parece más fuerte), y ningún conejo empuja ni hace caer a una persona. Si dos finalistas son del mismo equipo, los dos autos son del mismo color: se distinguen por el nombre de la tarjeta, y en ese caso conviene la elección de auto también con equipos.
