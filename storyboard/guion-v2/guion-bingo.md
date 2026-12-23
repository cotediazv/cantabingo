# El Bingo: los conejos dentro del juego

Cada letra del bingo tiene su conejo (B Rojo, I Celeste, N Verde, G Amarillo, O Morado): el conejo de la letra trae cada bolita empujándola con su auto hasta «Último número», y al ganar el bingo derrapa hasta el nombre del ganador.

Por qué esta regla y no la tómbola de la idea de partida: el tablero real no tiene tómbola, y dibujarla quitaría espacio al número, que es lo único que el público mira. B-I-N-G-O son 5 letras y los conejos son 5, en el mismo orden fijo de asientos (1 Rojo a 5 Morado). Así, el conejo que trae cada bolita lo decide el número que salió, nunca el conejo ni el animador: el juego sigue siendo justo y cualquiera lo entiende a la tercera bolita sin explicarlo. La bolita no sale del escape ni cae del auto porque la bolita (360 px) es más grande que el auto (unos 200 px): para que salga del auto tendría que crecer, y mientras crece el número no se lee. Empujada, la bolita llega ya de su tamaño y con el número derecho desde el primer cuadro.

Imágenes que se usan: `gp-auto-<color>-lado.png` (240x238, 16 KB, auto de perfil mirando a la izquierda) para manejar, y `gp-auto-<color>-heroe.png` (362x480, de frente) para el festejo. Hoy están en la rama de trabajo del Gran Premio (`wt-esprap/public/img/`), todavía no en `main`.

---

## Viñeta 1 · «La parrilla de las letras»

- **Momento del juego:** el animador elige la figura (acción `patterns`). Primero va la figura grande 4 s (`figSplash`) y las instrucciones de 2 s en el celular (`phoneHowto`). Cuando se va la figura grande y todavía no hay números (`drawn.length === 0`, el tablero dice «¡Ya comienza el bingo!»), entran los conejos. Se repite en la pausa de «🚶 Anda al público» (después del número 8, `publico.due`), como «parada en pits», hasta que el animador toca el botón verde.
- **Pantalla:** tele/tablero 16:9 (y `pv.html` en los decos).
- **Captura base:** `bingo-vacio.png`.
- **Qué se ve:** los 5 autos pasan en fila de derecha a izquierda por la franja vacía de abajo (entre «VAN 0 DE 75» y el recuadro del QR). Al pasar cada uno, la letra que le toca en la columna B-I-N-G-O se enciende con una franja de su color y su número (B 1 Rojo, I 2 Celeste, N 3 Verde, G 4 Amarillo, O 5 Morado). Al final quedan estacionados en la franja, en orden, cada uno bajo su número. Así el público aprende, antes de la primera bolita, qué conejo trae qué letra.
- **Qué hacen los conejos:** los 5, porque es la presentación. Cada uno hace su gesto al estacionar, uno detrás del otro, 0,3 s cada uno: El Turbo acelera en el lugar, La Brisa gira, El Chasquilla derrapa, La Chispa rebota, El Conde frena en seco. Después quedan quietos (solo parpadean) y salen por la izquierda al tocar el animador «Sacar número» por primera vez. En la pausa de «Anda al público» vuelven a la franja sin gestos y salen con el botón verde.
- **Voz (opcional):** 🎙 HABLA EN VIVO La Chispa (Amarillo, la showman): «¡CINCO LETRAS, CINCO PILOTOS!». Solo en la parrilla del principio, nunca en los pits.
- **Luces (Code 4):** al encenderse cada letra, un golpe corto del color de ese conejo, de izquierda a derecha (propuesta: momento nuevo `bingo_parrilla`, 2 s, después de `juego_siguiente`).
- **Boceto para Code 2:**
  - Base `bingo-vacio.png` (1920x1080).
  - **Letras:** se decora cada letra de la columna B-I-N-G-O (rectángulos x 523-593, de y 155 a 817). Se agrega una franja vertical de 10 px del color del equipo en el borde derecho de cada letra (x 593-603) y, abajo a la derecha dentro del mismo cuadro, el número del conejo (1 a 5) en Big Shoulders, de 28 px, blanco. La letra sigue del color del local. Se tapan 10 px del espacio entre la letra y el primer número, nunca un número.
  - **Autos:** 5 autos `lado`, espejados para que miren a la derecha, de 110 px de alto, en fila en la franja libre x 770-1260, y 880-990, centros cada 98 px, sobre una placa noche #0c0b12 con una línea dorada #f4bf5a arriba de 2 px. Sobre cada auto, su número en blanco, de 26 px.
  - **Qué no se tapa:** «VAN 0 DE 75» (x 520-760), la figura (x 60-410), el recuadro del QR con «Escanea el código QR con tu celular y juega» (x 1280-1865), el logo de abajo (x 830-1090, y 1020-1070: la placa termina en y 1000) ni el aviso de KRB Kids.
  - Dibujar el momento con El Chasquilla en pleno derrape (auto 8° de lado) y los otros 4 ya estacionados.

---

## Viñeta 2 · «El conejo de la letra trae la bolita»

- **Momento del juego:** cada número (`draw`, manual o automático; momento de luces `bingo_numero`). Hoy la bolita entra con un salto de 0,8 s (`.fb-ballwrap.pop`, `t2b-bola`). Ese salto se reemplaza por la entrega del conejo, que dura lo mismo.
- **Pantalla:** tele/tablero 16:9 y GC de OBS (el mismo momento, en las dos).
- **Captura base:** `bingo-tablero.png` (tele) y `bingo-vacio-obs.png` (OBS, en el recuadro de la derecha donde va la bolita).
- **Qué se ve:** sale el 52, que es de la G: entra el auto Amarillo (4) desde fuera de la pantalla empujando la bolita blanca del 52 con la trompa. La bolita llega de su tamaño y con el número derecho desde el primer cuadro. El auto frena, la bolita sigue sola los últimos centímetros y se asienta en su lugar bajo «Último número». El auto retrocede y sale. Al mismo tiempo, la bolita anterior baja a la fila de anteriores, como hoy. El cuadro final es idéntico al tablero de hoy: el conejo nunca queda encima del número.
- **Qué hacen los conejos:** solo el de la letra del número. Lo elige el número, no el juego: G siempre trae Amarillo, aunque sea el mismo conejo dos veces seguidas. Animación de 0,9 s: entra de 0 a 0,45 s, frena con el rebote del auto de 0,45 a 0,6 s y sale en reversa de 0,6 a 0,9 s. Calla siempre: el número lo canta el animador.
- **Voz (opcional):** Sin voz.
- **Luces (Code 4):** sobre `bingo_numero` que ya existe, un acento de 0,5 s del color de la letra (propuesta: que el momento lleve el color en sus datos). Si cansa en el modo automático, solo en el número 1 y desde el 30.
- **Boceto para Code 2:**
  - **Tele (`bingo-tablero.png`).** La bolita del 52 (círculo centrado en x 270, y 465, de 360 px) se dibuja corrida 60 px a la izquierda, como si estuviera llegando. Pegado a su borde izquierdo, el auto Amarillo `lado` espejado (mirando a la derecha), de 200 px de alto, con la parte de atrás saliendo por el borde izquierdo de la pantalla (x -40 a 150, y 470-670). Detrás del auto, 3 líneas de velocidad amarillas de 4 px. El número 4 en el auto.
  - El auto va por debajo de la mitad de la bolita: no tapa el «52» (x 180-360, y 380-540) ni la letra «G» de la bolita, ni el cartel «Último número» (x 140-395, y 232-270), ni la fila de anteriores (y 660-740: el auto termina en y 670 y sale antes de que la fila se mueva).
  - **OBS (`bingo-vacio-obs.png`).** La bolita va en el recuadro de la derecha (hoy «¡Ya comienza el bingo!», x 1550-1865, y 662-810). El auto entra desde el borde derecho, sin espejar (mira a la izquierda), de 150 px, empujando la bolita hacia su lugar, y sale en reversa por la derecha. Va todo a la derecha de x 1550, lejos del QR (x 74-272) y sin tocar la franja de abajo (y 843-1015).
  - **Prueba de lectura:** el boceto debe mostrar también el cuadro final (sin auto), idéntico a `bingo-tablero.png`.

---

## Viñeta 3 · «Te falta 1: atento al Verde»

- **Momento del juego:** en el celular, cuando a un cartón le falta un solo número para la figura (`Te falta 1 número`, en `app.js`). Es el momento de más tensión del bingo, y hoy el celular lo dice solo con texto.
- **Pantalla:** celular del público.
- **Captura base:** `bingo-celular.png`.
- **Qué se ve:** el texto «TE FALTAN 4 NÚMEROS» pasa a «TE FALTA 1 NÚMERO» (como hoy), y al lado de «CARTÓN #1» aparece chico el auto del conejo de la letra que le falta. Si le falta el 38, que es de la N, aparece el Verde (3). La persona ya sabe qué conejo tiene que ver entrar en la tele: cada vez que el Verde trae una bolita, todos los que esperan una N se paran. Así, la tele y el celular juegan juntos.
- **Qué hacen los conejos:** solo el de la letra que falta. Al aparecer acelera en el lugar una vez (0,4 s) y queda quieto, sin sonido. No marca ni tapa la casilla que falta: la persona la busca en su cartón como siempre. Si el número no sale, sigue ahí. Si sale y la figura se completa, ese mismo auto hace el festejo común (dos topones) 1,5 s. Si el cartón tiene varias figuras posibles con distintas letras faltantes, se muestra el auto de la primera, sin avisar las demás.
- **Voz (opcional):** Sin voz (es el celular de cada persona).
- **Luces (Code 4):** ninguna (es individual).
- **Boceto para Code 2:**
  - Base `bingo-celular.png` (390 de ancho).
  - El auto `lado` del Verde, de 34 px de alto, en x 112-150, y 136-170, entre «CARTÓN #1» (termina en x 100) y el texto de la derecha (empieza en x 175). Con un número 3 blanco de 10 px sobre el auto.
  - El texto de la derecha cambia a «TE FALTA 1 NÚMERO» en el mismo amarillo.
  - No se tapa la bolita del valor actual ni los anteriores (arriba), los encabezados B-I-N-G-O (y 168-202), ninguna casilla, ni el botón «Actualizar y marcar lo que falta». La transmisión sigue abajo, sin cambios.

---

## Viñeta 4 · «¡Bingo! El conejo derrapa hasta el cartón ganador»

- **Momento del juego:** el animador revisa y valida el cartón: sale la pantalla «¡BINGO!» con el nombre completo, «Cartón #N · lugar» y «¡Felicitaciones!» (`winScreenHTML`, solo con cartones `validated`; luces `bingo_ganador_confirmado`). El auto entra 3 s después de que aparece esa pantalla: el nombre ya está arriba y el destello de luz de la persona ya pasó. Así el conejo nunca anuncia antes que el animador.
- **Pantalla:** tele/tablero 16:9 y GC de OBS.
- **Captura base:** `bingo-ganador.png` (tele) y `bingo-ganador-obs.png` (OBS).
- **Qué se ve:** entra desde la derecha el auto que corresponde, derrapa de lado dejando dos marcas de neumático y queda con la trompa apuntando a «CARTÓN #1», como si llegara a buscar el cartón. Cambia a la vista de frente (`heroe`) y festeja. El nombre queda intacto y solo.
- **Qué hacen los conejos:** con la regla de equipos, el conejo del equipo del ganador. Sin ella, recomiendo el conejo de la letra de la bolita ganadora (la última que salió): es automático, no necesita que el animador elija nada y cierra la historia de la noche, porque «el que trajo tu bolita viene a celebrar contigo». Para el boceto, la bolita ganadora es el 69 (O): El Conde (Morado, 5). Hace el derrape (0,5 s), el festejo común (dos topones del auto, con las orejas arriba) y su variante, la reverencia: inclina el auto hacia adelante. Sale a los 4 s. Si hay varios ganadores con autos distintos, llegan todos en fila sin festejo propio y solo con los dos topones juntos.
- **Voz (opcional):** 🎙 HABLA EN VIVO, solo después de que el animador anunció con «📣 Para anunciar»: «¡MORADO, CON CLASE!». Nunca dice el nombre.
- **Luces (Code 4):** `bingo_ganador_confirmado` sigue siendo de la persona. Al derrape, `conejo_entra` (propuesta) con un barrido corto del color del conejo, 1 s, sin tapar el blanco sobre el ganador.
- **Boceto para Code 2:**
  - **Tele (`bingo-ganador.png`).** El Conde `heroe` (de frente), de 260 px de alto, en x 1200-1400, y 640-900, a la derecha de «CARTÓN #1» (x 865-1050, y 668-695) y de «¡Felicitaciones!» (termina en x 1125), con el auto girado unos 15° hacia el cartón. Detrás, dos marcas de neumático gris oscuro (#2a2633, 30 % de opacidad) en curva desde el borde derecho (x 1920, y 860) hasta el auto. Las orejas, dibujadas arriba (ver costo). Debajo del auto, una placa noche #0c0b12 de 40 px de alto con línea dorada, y dentro «5 · MORADO · EL CONDE» en Big Shoulders de 24 px.
  - No tapa: «¡BINGO!» (y 270-535), el nombre completo (x 380-1540, y 565-650), «CARTÓN #1», «¡Felicitaciones!» ni el logo de abajo (y 1020-1070).
  - **OBS (`bingo-ganador-obs.png`).** El auto `lado`, sin espejar, de 170 px, en x 1715-1890, y 840-1010, justo a la derecha de la franja del ganador (que termina en x 1700). Entra desde el borde derecho con el derrape. No tapa el nombre ni «Cartón #1 · Línea (cualquiera)».

---

## Costo de hacerlo

**Costo general: medio** (la versión barata es baja).

- **Bajo (PNG actuales y CSS):**
  - Viñeta 2 completa: el auto `lado` (16 KB) con `transform` (entra, frena, reversa) y la bolita que llega empujada. Es la que más integra y la más barata.
  - Las franjas de color y los números en las letras B-I-N-G-O (viñeta 1).
  - El auto chico en el celular (viñeta 3).
  - El derrape como un giro de 8° a 15° del PNG con las marcas de neumático en CSS.
  - Espejar el `lado` para que mire a la derecha (el KRB del pecho no se ve en esa vista).
- **Medio (sprites o vistas nuevas):**
  - Las orejas arriba del festejo y los ojos de expresión: necesitan capas nuevas sobre el `heroe`.
  - Un derrape de verdad (el auto girando de lado) sale de la hoja de 32 ángulos (2.560x1.280, 310 KB, demasiado para los decos): hay que recortar 3 o 4 cuadros a un PNG chico.
  - El `heroe` pesa 170 KB y hay que bajarlo de 150 KB para `pv.html`.
  - Pasar las imágenes de la rama de trabajo a `main`.
- **Alto (3D o física):** una tómbola 3D con el auto adentro, o la bolita rodando con física. No lo propongo: no suma lectura y no corre en los decos.
- **Versión barata que conserva la idea:** solo la viñeta 2 (el conejo de la letra trae cada bolita) más las franjas de color en B-I-N-G-O. Para el ganador, el mismo auto `lado` entra y frena junto al cartón, con los dos topones como saltos del PNG, sin orejas ni vista de frente. Con eso, el conejo está en cada jugada del bingo con imágenes que ya existen.

## Riesgos de juego

1. **Que el número se lea desde 6 metros:** la bolita llega de su tamaño y con el número derecho desde el primer cuadro. Nunca gira el número (si se quiere que «ruede», gira solo un brillo), y el auto va siempre debajo de la mitad de la bolita. Cuadro final idéntico al de hoy. Para quien no distingue colores, el número del auto (1 a 5) y la letra de la bolita.
2. **El ritmo del animador:** la entrega dura 0,9 s, lo mismo que el salto de hoy, y no atrasa el `draw` ni el modo automático (mínimo 5 s). Si salen dos números en menos de 2 s (doble toque), el segundo entra sin auto. Con «Conejos no», o si el PNG no carga, se ve el salto de hoy.
3. **Los decos (Chrome antiguo, `pv.html`):** solo `transform` y `opacity` sobre PNG de menos de 150 KB, sin WebGL, sin video y sin variables CSS. Con `prefers-reduced-motion`, la bolita aparece sin auto, como hoy.
4. **Justicia y equipos:** el conejo lo decide la letra del número, nunca el animador ni el equipo de nadie, y en el celular el auto solo dice la letra que falta, no el número. Riesgo: con la regla de equipos, alguien puede creer que «las bolitas verdes son del equipo Verde». Hay que decirlo una vez en «📢 Instrucciones»: «El conejo solo trae la bolita; el bingo lo gana el cartón». Los puntos de equipo salen solo del ganador.
