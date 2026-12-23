# El Rosko: los conejos dentro del juego

Cada rueda es una pista y cada concursante maneja un conejo: el auto es el cursor que avanza letra por letra, deja una estela de su color y cruza la meta cuando se completa el Rosko.

**Corrección del consejo (23 dic):** la estela es **dorada y neutra** (punteada en los «pasa»), no del color del conejo, porque en la rueda el rojo significa «error». El color del equipo va solo en el auto.

**Qué cambia respecto de la idea de Code 0 y por qué:**
- **El conejo no pinta la letra de su color.** Hoy el verde, el rojo y el amarillo de las letras significan acierto, error y «pasa», y eso es lo que el público lee desde lejos. Si el Rojo pintara de rojo una letra acertada, desde 6 m se leería como error, y lo mismo pasaría con el Amarillo y un «pasa». Por eso la letra mantiene su color y lo que va del color del equipo es la **estela** que deja el auto por el carril de adentro.
- **El auto corre por el carril de adentro de la rueda, no por fuera.** En el tablero hay 3 ruedas juntas y la de afuera choca con la rueda del lado y con el logo. En OBS, por fuera, chocaría con la tarjeta de la pregunta, que está pegada a la G. Adentro hay espacio libre entre las letras y el reloj con el nombre (lo medí en las capturas).
- **El semáforo va en el color del reloj** y no en una luz de largada. Una cuenta regresiva roja, roja y verde al apretar «Iniciar pregunta» le agrega 1 a 2 s a cada turno, y son unos 12 turnos por partida. El reloj ya cruza dos momentos que existen en el código (`rosko_30s` y `rosko_10s`): se pone blanco, después amarillo y después rojo, sin agregar espera.

**Qué conejo le toca a cada concursante:** el color se fija en el sorteo y no cambia en toda la partida.
- **Sin la regla de equipos:** el 1.º sorteado lleva el primer color libre del orden fijo (Rojo, Celeste, Verde, Amarillo, Morado), y la partida siguiente sigue desde el color donde se quedó, para que los 5 salgan durante la noche.
- **Con la regla de equipos:** cada uno lleva el color de su equipo. Si dos concursantes son del mismo equipo, el segundo toma el primer color libre (ver Riesgos).
- En los ejemplos: Felipe con el Rojo (1), Nicolás con el Celeste (2) y Pablo con el Verde (3).

---

## Viñeta 1 · La parrilla de largada

- **Momento del juego:** sorteo de concursantes (`raffle.js`). Cada vez que alguien aprieta «✅ Sí, quiero jugar» (`/api/raffle/answer`) o el animador usa «✔ Confirmar a mano», ese nombre queda confirmado. Cuando están los 3, El Rosko se carga solo.
- **Pantalla:** tele o tablero 16:9 y el celular del sorteado.
- **Captura base:** `rosko-sorteo.png`
- **Qué se ve:** la lista 1, 2 y 3 de abajo es la parrilla de largada. Con cada confirmación llega un auto y se estaciona en el número de ese concursante, y el cuadrito dorado del número se pinta del color del auto. Mientras un sorteado no contesta, su número queda dorado y vacío, sin auto: el público ve quién falta confirmar sin que nadie lo diga.
- **Qué hacen los conejos:**
  - Cada auto entra desde la derecha con su gesto: el Rojo acelera en el lugar, el Celeste gira la cabeza y el Verde derrapa de lado. Dura 0,5 s y después queda en la pose «espera».
  - Si alguien elige «🙅 No, gracias», su auto no llega nunca (no hay auto que se vaya ni que quede triste): el número se libera y el próximo sorteado trae el auto.
  - En el celular de quien confirma: el auto de su color aparece arriba 1,5 s, junto a «Tu auto: ROJO 1». Así se entera de cuál es el suyo.
- **Voz (opcional):** Sin voz. El sorteo lo cuenta el animador, nombre por nombre.
- **Luces (Code 4):** cuando llega cada auto, un barrido corto del color de ese auto (momento nuevo, `rosko_parrilla`, con el color en el aviso).
- **Boceto para Code 2:**
  - Sobre `rosko-sorteo.png`, decorar los 3 cuadritos de los números:
    - cuadrito «1» (x 304 a 374, y 846 a 916): de dorado a rojo de equipo;
    - cuadrito «2» (x 970 a 1040): de dorado a celeste;
    - cuadrito «3» (x 694 a 764, y 928 a 998): de dorado a verde, o dejarlo dorado y vacío para mostrar «falta confirmar».
  - Cada auto (PNG de frente, 110 px de alto) va pegado a la izquierda de su cuadrito, apoyado en la misma línea de abajo:
    - Rojo en x 190 a 290;
    - Celeste en x 860 a 960. Ojo: pisa la cola del nombre del 1.º, así que hay que correr la fila 1 o 2 unos 100 px, o dejar los autos de 90 px.
  - No tapar: el nombre grande del centro, los nombres de la lista, el QR (x 1672 a 1882, y 32 a 287) ni el logo de abajo.
  - Agregar al lado un recorte del celular con «Tu auto: ROJO 1» arriba.

## Viñeta 2 · El auto es el cursor: acierta, pasa, falla, y el reloj es un semáforo

- **Momento del juego:** el turno en juego, después de «Iniciar pregunta» (`runningSince`), con «Correcta», «Pasa» e «Incorrecta» (`hit`, `pass`, `miss` en `wheel-ui.js`) y el reloj llegando a 10 s (`rosko_10s`).
- **Pantalla:** tele o tablero 16:9. En OBS, la misma escena (ver el boceto).
- **Captura base:** `rosko-10s.png` (y `rosko-10s-obs.png` para OBS)
- **Qué se ve:**
  - **El auto del turno va en el carril de adentro de su rueda**, a la altura de la letra que toca (G). Mira hacia el centro de la rueda y está inclinado según la curva.
  - **La estela:** desde la meta (entre la Z y la A) hasta el auto, el carril de adentro queda pintado con una línea de 6 px del color del conejo, encima de las letras verdes A a F. Así se ve cuánta pista lleva cada uno.
  - **Las letras mantienen su significado:** verde para acierto, rojo para error y amarillo para «pasa».
  - **La meta:** una franja a cuadros de 40 x 8 px, en el carril de adentro, arriba, entre la Z y la A.
  - **Las otras dos ruedas** tienen su auto estacionado en su propia meta, con 70 % de opacidad, ojos cerrados y pose «espera». Hoy, que la rueda esté apagada solo se nota porque el nombre se ve gris. Con el auto quieto se entiende mejor que esperan su turno.
  - **El semáforo es el número del reloj:** blanco de 2:00 a 0:31, amarillo de 0:30 a 0:11 (`rosko_30s`) y rojo desde 0:10 (`rosko_10s`). Hoy el reloj está siempre dorado: el cambio de color sirve para el suspenso y se lee desde cualquier distancia.
- **Qué hacen los conejos (solo el del turno, el Rojo de Felipe):**
  - **Correcta:** el auto avanza por el arco a la letra siguiente en 0,35 s y la estela crece detrás. El gesto del Rojo (acelerar en el lugar) dura 0,2 s, al llegar.
  - **Pasa:** el auto da un saltito hasta la siguiente letra pendiente, en 0,35 s. Bajo la letra amarilla la estela queda punteada.
  - **Al empezar la segunda vuelta:** el auto recorre seguido las letras ya hechas, con el mismo tiempo máximo de 0,5 s. Nunca da la vuelta entera lento.
  - **Incorrecta o se acabó el tiempo:** el auto frena en seco sobre la letra, pone ojos «espiral» 0,8 s y se apaga (pasa a 70 %). No hace trompo ni choca: se apaga y listo. La que se equivocó es la persona, no el conejo, y no se burla nadie.
  - **Cambio de turno («Es el turno de»):** el auto de la rueda que sigue da un rebote de 0,3 s en su meta y se enciende. Eso lleva la mirada de la sala a la rueda correcta antes de que el animador diga el nombre.
  - **«⬅️ Un paso atrás»** (`undo`): el auto vuelve en reversa a la letra anterior y la estela se acorta. Lo que se ve dice exactamente lo que se corrigió.
  - **A los 10 s:** el auto no hace nada nuevo; tiembla 1 px, como un motor en ralentí. El suspenso lo llevan el reloj rojo y el animador.
- **Voz (opcional):** Sin voz. Durante el turno el animador lee cada pregunta y nadie le pisa la voz.
- **Luces (Code 4):** `rosko_correcta` con un golpe de luz del color del conejo del turno en vez de uno fijo (el aviso lleva el color). `rosko_30s` en ámbar y `rosko_10s` en rojo, que es el mismo semáforo del reloj llevado a la sala.
- **Boceto para Code 2:**
  - **Tablero, sobre `rosko-10s.png`:**
    - Rueda izquierda: centro en (335, 655) y radio de las letras unos 280 px. El carril de adentro va a 215 px del centro, en un arco de 6 px de ancho, color rojo de equipo, desde las 12 en punto (meta) hasta el ángulo de la G (unas 3 en punto), por encima de A a F.
    - El auto Rojo, de 60 px de alto (unos 48 x 60), centrado en el carril a la altura de la G: en (548, 655), mirando al centro y girado unos 90° para seguir la curva. Como el render es de frente, en el boceto basta un giro de 15° a 20° hacia la curva: no se acuesta.
    - Meta a cuadros en (335, 440).
    - Autos Celeste y Verde de 60 px, al 70 %, en (962, 440) y (1590, 440).
    - El número «11» se repinta en rojo.
    - No tapar: el nombre «FELIPE RODRÍGUEZ CASTILLO» (termina en x 493: el auto queda a 30 px), «✔ 6 ✘ 0», las letras, la barra de la pregunta (y 172 a 262), el QR ni el logo.
  - **OBS, sobre `rosko-10s-obs.png`:**
    - Rueda única con centro en (960, 540) y letras a unos 430 px. El carril de adentro va a 330 px, porque el centro está vacío.
    - Auto de 110 px en (1290, 515), a la altura de la G.
    - No tapar la tarjeta de la pregunta (x 1478 en adelante), el marcador de arriba a la izquierda ni el QR de abajo a la izquierda.
    - En el marcador, a la izquierda de cada «10 / 2:00», va un cuadrito de 8 px del color del conejo de cada concursante.

## Viñeta 3 · El celular sigue la carrera

- **Momento del juego:** el mismo turno de la viñeta 2, en el celular del público que juega la Trivia del Rosko (3 alternativas, con el top 5).
- **Pantalla:** celular.
- **Captura base:** `rosko-celular.png`
- **Qué se ve:**
  - El círculo morado de la «G» se reemplaza por el auto del concursante del turno, de 44 px de alto, con la letra G en una placa sobre el capó (donde hoy va el número). Es la misma letra de la tele.
  - Debajo de «Juega tú también…» va una tira de 26 puntos de 6 px, que es la rueda de Felipe desenrollada: verdes, rojos, amarillos y pendientes. Sobre el punto de la G, el mismo auto chiquito de 18 px.
  - Quien está en la mesa y mira el celular ve cómo va el concursante sin levantar la vista, y la Trivia queda unida a la carrera: la pregunta del celular es literalmente «la letra en la que está el auto».
  - El reloj de arriba a la derecha («0:10») usa el mismo semáforo que la tele: blanco, amarillo y rojo.
- **Qué hacen los conejos:**
  - Al «Correcta» de la tele, el auto chico avanza un punto en 0,3 s.
  - Al cambio de turno, cambia al auto del concursante que sigue.
  - Sin sonido y sin festejo. Si la persona del celular acierta su Trivia, su fila sube en el top 5 como hoy: el conejo no se mete en sus puntos.
- **Voz (opcional):** Sin voz.
- **Luces (Code 4):** ninguna propia, siguen a la tele.
- **Boceto para Code 2:**
  - Sobre `rosko-celular.png`: el círculo de la G (centro en 54, 120 y 52 px de diámetro) pasa a ser el auto Rojo de 44 px de alto con una placa blanca «G» de 18 px sobre el capó.
  - La tira de 26 puntos va en y 200 a 212, de x 28 a x 362, entre «Más rápido, más puntos» y la alternativa «Georgia». Hay que bajar las alternativas 16 px.
  - El auto de 18 px va sobre el punto 7 (G).
  - No tapar la pregunta, las 3 alternativas ni los nombres completos del top 5.
  - La transmisión sigue abajo, como hoy.
  - **Nota:** esto cambia la regla de la síntesis («conejo en el celular solo en la espera, en el sorteo y en el festejo»). Aquí el auto no es un personaje que aparece, es la ficha del juego, pero lo tiene que aprobar el consejo y Cote.

## Viñeta 4 · Cruza la meta y el ganador

- **Momento del juego:** la última «Correcta» que completa la rueda, o el último reloj agotado (`crown()` en `wheel.js`). Siguen la cortina y el confeti (`festejo('final')`, `rosko_ganador`) y, 9 s después, `premio_entrega`.
- **Pantalla:** tele o tablero 16:9 y OBS/GC.
- **Captura base:** `rosko-ganador.png` (tablero) y `rosko-ganador-obs.png` (OBS)
- **Qué se ve:**
  - **Antes de la cortina, en la rueda:**
    - Si se completa el Rosko, el auto recorre el último arco y cruza la franja a cuadros en 0,6 s como máximo. El cruce de la meta es la llegada.
    - Si se gana por tiempo, en vez del cruce, el auto del ganador se adelanta 20 px desde su lugar.
    - Nunca se demora `crown()`: la animación corre a la vez que el servidor avisa y la cortina tapa lo que quede.
  - **En la tarjeta del ganador:** el auto del ganador se estaciona centrado bajo la tarjeta. La línea dorada de arriba de la tarjeta toma el color de su conejo, que es el «color del campeón». El nombre completo y «¡Completaste el Rosko!» quedan iguales.
- **Qué hacen los conejos:**
  - **Durante la cortina, el confeti y los 6 s de felicitación:** el auto queda quieto con ojos «feliz». El momento es de la persona.
  - **Después de `premio_entrega`:** el festejo propio del conejo ganador, 2 s. Por ejemplo, el Celeste de Nicolás hace un trompo limpio de 360°. Después, el festejo común: dos topones y orejas arriba.
  - **Los otros dos autos** entran detrás, más chicos, y hacen solo el festejo común. Nunca con ojos tristes: los que no ganaron aplauden.
  - **En la tómbola de la Trivia:** no hay conejos, porque ese premio es del público.
- **Voz (opcional):** 🎙 HABLA EN VIVO, solo después de `premio_entrega` y con la música baja: "¡LIMPIECITO!" (la frase del Celeste). El nombre y el premio los dice el animador antes.
- **Luces (Code 4):** `rosko_ganador` como hoy, con la canción. Momento nuevo `rosko_meta` justo antes, en el cruce (0,6 s, un destello a cuadros blanco y negro). En `premio_entrega`, un barrido del color del conejo ganador.
- **Boceto para Code 2:**
  - **Tablero, sobre `rosko-ganador.png`:**
    - Repintar la línea de arriba de la tarjeta (y 292 a 298) de celeste de equipo.
    - Auto Celeste de 200 px de alto centrado en x 960, de y 760 a 960, con una sombra elíptica bajo las ruedas.
    - Los otros dos (Rojo y Verde), de 140 px, en x 760 y x 1160, un poco más atrás (de y 800 a 940).
    - No tapar: la tarjeta (y 295 a 718), el QR (arriba a la derecha) ni el logo (y 1020 en adelante).
  - **OBS, sobre `rosko-ganador-obs.png`:**
    - El QR está abajo a la izquierda (x 54 a 264, y 760 a 1015), así que el auto va abajo a la derecha: Celeste de 180 px en x 1560 a 1700, y 780 a 960.
    - Los otros dos, de 120 px, a su izquierda (x 1300 a 1520).
    - Nada en el centro de abajo, porque ahí puede estar el animador en cámara.
  - Agregar un cuadro chico con el instante del cruce: la rueda con la estela completa y el auto sobre la franja a cuadros.

## Costo de hacerlo

**Medio en total, con una versión barata de costo bajo que conserva la idea completa.**

- **Bajo, con los PNG actuales y CSS o SVG:**
  - El auto como cursor en el carril, posicionado por ángulo en la misma rueda SVG que ya dibuja `wheelSVG()` (un `<image>` más y una transformación).
  - La estela, como un arco SVG del color del conejo.
  - La meta a cuadros.
  - El reloj semáforo (solo color).
  - Los autos opacos de las ruedas en espera.
  - El rebote, el saltito y la reversa del `undo`, con transiciones de transformación.
  - El auto en la parrilla del sorteo y la tira del celular.
  - El auto bajo la tarjeta del ganador, con rebote, trompo (una rotación en 2D del PNG; se ve como giro sobre sí mismo, no como trompo en 3D) y topones.
  - Hay que achicar los PNG: hoy pesan unos 180 KB cada uno, por encima del tope de 150 KB. A 120 px de alto quedan en unos 25 KB. Un juego a 64 px y otro a 200 px.
- **Medio, con sprites o vistas nuevas:**
  - Los ojos «espiral», «feliz» y «cerrados» como capa del visor (hay que recortar el visor en cada color: 5 x 4 sprites).
  - Un auto visto desde arriba o de perfil, para que de verdad «mire» hacia donde avanza en la curva. Con el render de frente, el auto avanza de frente a la cámara: se acepta en un juego de fiesta, pero en la parte de abajo de la rueda va a parecer que retrocede.
- **Alto:** un trompo de verdad o un derrape con la carrocería girando necesita el GLB en 3D, que no corre bien en los decos. No lo propongo.
- **Versión barata:**
  - Solo PNG de frente.
  - El auto no gira con la curva: queda siempre derecho, se desliza por el carril y da un rebote al llegar.
  - Los ojos no cambian: se apaga con opacidad y se enciende con un rebote.
  - La estela, la meta y el semáforo, completos.
  - Es todo SVG en la rueda que ya existe, más un elemento en el sorteo, el ganador y el celular. Funciona igual en `pv.html`.

## Riesgos de juego

1. **Legibilidad a 6 m:** un auto de 60 px en una tele de 55" mide unos 3,5 cm. Se lee como una mancha de color con orejas y no se ve su número. Por eso la información no depende del auto: el estado lo dan la letra (verde, rojo o amarillo), el reloj semáforo y la estela de 6 px. El auto da el movimiento y la identidad. El Morado sobre las letras pendientes azul violeta del tablero se pierde: todos los autos llevan un halo de 3 px noche (#0c0b12) con una línea dorada, como pide la síntesis.
2. **Ritmo y justicia:**
   - El auto solo se mueve después de que el servidor cambia el estado: nunca se adelanta a lo que aprieta el animador y nunca decide nada solo.
   - Cada movimiento dura 0,5 s como máximo y no bloquea «Iniciar pregunta» ni los botones paso a paso (`stepOf()`).
   - El reloj se pausa y corre igual que hoy: la animación no consume tiempo del concursante.
   - Si un aviso llega mientras el auto se mueve, el auto salta a la posición nueva (no hace fila).
   - El «undo» en reversa deja claro que fue una corrección y no un castigo.
3. **Chrome antiguo de los decos:** es todo `<image>` y transformaciones en el SVG que ya existe, sin WebGL, sin filtros nuevos y sin variables CSS. Si el PNG no carga, la rueda queda igual que hoy. Hay que revisar el costo de mover un `<image>` dentro de un SVG con filtros (`wg-glow`) en los decos. Si se pone lento, el auto va en una capa HTML encima de la rueda.
4. **Equipos de color:**
   - Con la regla de equipos, dos concursantes del mismo equipo chocan de color. La regla propuesta (el segundo toma el primer color libre) rompe un poco la identidad del equipo: Cote decide entre eso y aceptar dos autos del mismo color con número distinto (se leen mal a 6 m).
   - El rojo de equipo y el rojo de «Incorrecta» son primos: el rojo del equipo tiene que ir más anaranjado (como dice la síntesis) y nunca va como relleno de una letra.
   - El reloj rojo de los 10 s no es el del equipo Rojo: es la única cosa roja grande que no es de un equipo, y está bien que se lea como alarma.
