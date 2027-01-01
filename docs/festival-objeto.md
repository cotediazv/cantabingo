# El Festival y El objeto más extraño

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Mínimo 2 participantes (Cote, 2 ene) — VIGENTE (rama `claude/minimo-dos`, sin publicar)

- Palabras de Cote: «no tiene sentido hacer una competencia con una sola persona cuando es una competencia de varias
  personas»; «O sea, si es multijugador, no puede ser monojugador»; «Para eso tenemos las instancias de volver a abrir las
  inscripciones, o inscribir con el QR directo del animador para que entre. Una persona. Pero si el juego está con una sola
  persona y es multijugador, falta personas. No es que no se pueda jugar, sino que no se puede avanzar nomás.»
- **El Festival, el Festival del Despecho y El objeto más extraño** con menos de 2 participantes **no avanzan**: el juego no
  se borra ni se cancela; solo no avanza. Apenas hay 2, se sigue. En el panel, `/animador` y `/cc`:
  - **Con la inscripción ya hecha y antes del primer participante** salen los tres botones de «Si faltan jugadores» (abajo):
    arriba «⚠️ Falta al menos 1 persona más para empezar (hay 1)»; «🎲 Nuevo sorteo (solo entre los inscritos)», que aquí
    reabre las inscripciones (no quedan inscritos por sortear); «📱 Inscribir a alguien con QR»; y el verde «▶ Comenzar el juego
    con los que hay», **gris**, con el motivo debajo («se necesitan al menos 2 participantes»).
  - **En los demás casos** (durante el juego queda 1, o alguien entró con el QR sin haber abierto la inscripción): el verde
    (`paso`) es **«📲 Reabrir inscripciones»** y, debajo, el recuadro «⚠️ Falta al menos 1 persona más para seguir (hay 1)»
    («para empezar» si nadie participó) con solo «📱 Inscribir a alguien con QR» (sin «Nuevo sorteo», que haría lo mismo que
    el verde) y «Se necesitan al menos 2 participantes…». No aparecen «Iniciar participante» ni «Pasar a los resultados».
  - El QR del animador vale en los tres juegos (El Festival, El objeto y, desde los tres botones, el Despecho: llave `despecho`).
- El servidor responde **409** «Se necesitan al menos 2 participantes: falta al menos 1 persona más (hay 1)…» a `present`,
  `open` (salvo la votación ya abierta) y `results` (`faltan()` en `vote.js`); el repaso tampoco sube solo al siguiente.
- **Si durante el juego queda 1** (el otro salió antes de su turno): no gana solo; el panel muestra lo mismo y, con otra persona
  inscrita, el concurso sigue donde iba.
- Sala simulada: de las personas virtuales se inscriben siempre al menos 2 (`simulador.js`, `simulador-mx.js`).
- Prueba: `test/api/minimo-dos.test.js` (y el punto 12 de `test/api/revision-2.test.js`).

## Números del sorteo fijos (revisión 2, 2 ene) — VIGENTE

- **El número de cada participante es el de la tómbola y no cambia**: al sortear, los participantes quedan en el orden en que
  salieron (primero los de la llave del animador) con su número fijo (`p.no` en `vote.js`); ese es también el orden en que pasan
  al escenario. Si sale alguien, los demás conservan su número. Sin sorteo, el número sigue siendo el orden de inscripción.
- (Con 1 inscrito: ver «Mínimo 2 participantes», arriba; lo de la revisión 2 quedó en «Historia».)
- En la sala mexicana el ganador va en la franja del GC (no la tarjeta grande); las notas del público, con «Notas en pantalla ⏱
  0:08»; sonidos «abre», «entrada» y «resultados». Detalle en `docs/sala-mexicana.md` («Revisión 2»).

## Un tequilazo para el público (Cote, 1 ene; rama `claude/trago-votantes`, sin publicar) — VIGENTE

- Palabras de Cote: «siempre que hayan juegos con votación del público y que requieran varias votaciones, entre todas las personas que participen de todas las votaciones, al final hacemos un sorteo entre todo el público y le regalamos un trago. un tequilazo, no sé.»
- **Dónde:** por ahora **solo en la sala mexicana** (`tematica: 'mexicana'`), en los juegos de `vote.js` con varias votaciones del público: el **Festival del Despecho** (una nota por participante) y **El objeto más extraño** (una nota por participante y la gran final). Premio: **«un tequilazo»**.
- **Paso del animador al final:** con el ganador del concurso ya anunciado, el botón verde (clase `paso`) **«🍹 Sortear un tequilazo entre los que votaron en todas»** (panel, modo animador y `/cc`; en el panel y en `/animador` va en el bloque del ganador). Debajo, en chico, entre cuántas personas se sortea («4 personas votaron en las 2 votaciones. Los participantes no entran.»).
- **Pantallas:** la tómbola de siempre (`drawRollShow`, con `sfx.tombola(true)` mientras gira en el tablero y el GC), «¿Quién se gana un tequilazo?», unos 5 s; después, unos 20 s, el nombre de quien ganó, grande, con su lugar y «Votó en las N votaciones», con confeti (`tragoShow` en `vote-ui.js`, `#vtrago` al final de `styles.css`). **En el GC de OBS** la tómbola y el nombre van abajo, en el lugar de la franja del GC (que no se ve mientras tanto; `franja()` la mide), sin tapar el QR ni los logos y con la parte alta y media libre para la cámara (Cote, 1 ene: «ya no más sobre las cabezas… si tengo una cámara mostrando personas, no le podéis poner un nombre encima»); el confeti cae por toda la pantalla. El tablero queda con la tarjeta al centro. En la pantalla liviana (`pv.html`), los nombres pasando y después el nombre.
- **«📣 Para anunciar»** en el panel, `/animador` y `/cc`: «🍹 Un tequilazo para el público», el nombre, su lugar, «Votó en las N votaciones» y «Que se acerque a nuestro escenario».
- **Celular:** mientras gira, «🍹 Sorteamos un tequilazo entre los que votaron en todas. ¡Mira la pantalla!»; al ganador, «🍹 ¡Ganaste un tequilazo!» con «Votaste en todas las votaciones. Acércate a nuestro escenario»; a los demás, «🍹 Un tequilazo para <nombre>».
- **Lo que Cote no definió, resuelto de la forma más simple (Code 0, 1 ene):** (a) los participantes del concurso no entran al sorteo (no pueden votar en su propia votación); (b) si nadie votó en todas, el sorteo es entre quienes votaron en la mayor cantidad de votaciones (el panel y la pantalla lo dicen: «Votó en N de M votaciones»); si nadie votó, no aparece el botón. Se sortea una sola vez por concurso.
- Servidor: acción `trago` de `/api/vote/host` (`vote.js`: `tragoPool`, `s.trago`); `/api/vote` trae `trago` (sin el código de nadie) y `tragoPuede`; con `sid` y `token`, `tragoMe`. Prueba: `test/api/trago.test.js`.
- Otros juegos con varias votaciones del público: La Hora de la Verdad («Le creo» / «No le creo», una por participante y otra si hay empate) no tiene el tequilazo todavía. Las trivias del público (El Rosko, ¿Quién quiere ser ganador?, Las 500 Millas, El último en pie) son preguntas, no votaciones.

## Si faltan jugadores: tres botones (Cote, 1 ene; rama `claude/tres-botones`, sin publicar) — VIGENTE

- Cote: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar el juego así nomás.» Para todos los juegos con inscripción («Para todos»). En El Festival y El objeto más extraño: antes del primer participante, con la inscripción cerrada y menos inscritos que los cupos. «Nuevo sorteo» reabre la inscripción (no quedan inscritos por sortear); el verde sube al primero y necesita al menos 2 participantes. Texto completo, palabras de Cote y detalle en `docs/animador.md`.

## Inscripción compartida y QR del animador (26 dic)

- **La misma inscripción en El Rosko y ¿Quién quiere ser ganador?** (Cote, 26 dic): esos dos juegos ahora se inscriben como El Festival (abrir inscripciones de 60 s —Cote, 26 dic; El Festival sigue en 90—, «Inscribirse» en el celular, lista en el panel y, si hay más inscritos que cupos, sorteo con **esta misma tómbola**). La tómbola quedó como `window.drawRollShow(drawRoll, { now, venue, head, ask })` en `vote-ui.js` (El Festival la llama igual que antes con `voteRoll`). Detalle en `docs/rosko.md`. El Festival y El objeto más extraño no cambian (tampoco sus textos del celular). En la tómbola, la fila que gira ya no muestra un nombre que salió en otra fila (consejo KRB, 26 dic; vale también para El Festival).
- **QR de la sala en el teléfono del animador** (Cote, 26 dic): también en El Festival y El objeto más extraño. Es una llave: quien lo escanea queda inscrito y dentro de los participantes, sin pasar por el sorteo (si ya no cabe, se suma un cupo). Ver `docs/animador.md`.

## Panel y pasos

- **El Festival y El objeto más extraño, panel paso a paso** (pedido de Cote, 20 nov): un solo botón grande que avanza: «Abrir inscripciones» (90 s en los dos) → «Iniciar participante» (acción `present`, `onstage`: en pantalla su nombre y su canción u objeto) → «Iniciar votación» → (al cerrar) «Ya viene el siguiente participante» / «Iniciar participante»… → «Pasar a los resultados». Instrucciones y cupos se ven solo antes de abrir las inscripciones. El Festival parte con 3 participantes (`K_MAX`). En el celular, la canción del Festival tiene la ayuda de iTunes (`wireSongSearch`).
- **El Festival: un solo botón por participante** (pedido de Cote, 23 nov: «que inicie la participación el participante y a la vez se inicia la votación durante su show. No tiene tiempo porque simplemente se para al momento de terminar el show»): en El Festival, «🎤 Iniciar participante» sube al participante **y abre la votación a la vez**; se vota durante la canción, **sin reloj** (`openUntil = 0` en la acción `open` de `vote.js`, solo modo `karaoke`), y se cierra con «🏁 Terminó la canción · Terminar votación».
  - Después salen las 5 notas (8 s) y sube solo el siguiente, que parte con el mismo botón.
  - En las pantallas, «Votación abierta» con «Vota del 1 al 10» en lugar del reloj; en el celular, «Vota mientras canta: la votación se cierra al terminar la canción».
  - Ya no hay botón «Iniciar votación» en El Festival. El objeto más extraño no cambia (presentar → «Iniciar votación» de 8 s).
  - Igual en `/cc`.
- **El objeto más extraño, más rápido** (pedido de Cote, 23 nov): parte con **5 cupos** por defecto (`O_MAX`; se cambia en el panel); **si se inscriben más que los cupos, se sortean** igual que en El Festival (botón «Sortear los 5 que participan»; en pantalla «¡Ellos participan!» con los sorteados; `overflow`, `drawn` y acción `draw` de `vote.js`); la evaluación de cada objeto dura **8 segundos** (antes 18; `OPEN_MS` en `vote.js`; la gran final también en 8, `FINAL_MS`: «la final en 8») y, **al cerrarse la votación, sube solo el siguiente participante** a mostrar su objeto (acción `close`); el animador llama al primero y después solo toca «Iniciar votación»; con todos listos queda «Pasar a los resultados».
  - **Las 5 notas al azar durante 8 s** (con el nombre de quien la puso, sin el promedio) salen también en El objeto más extraño (pedido de Cote, 23 nov) y el siguiente participante sube cuando salen de pantalla.
  - **El Festival, igual** (pedido de Cote, 23 nov: «que pase directamente al siguiente participante, sin un botón intermedio»): al cerrarse la votación se ven las 5 notas durante 8 s y, cuando salen, sube solo el siguiente participante (en el repaso de `vote.js`, al marcar `sample.gone`).
- **Más inscritos que cupos** (Cote, 26 nov, respuesta 35.1): entre el cierre de las inscripciones y el sorteo, el tablero, el GC y la pantalla liviana dicen «Inscripciones cerradas · Sorteamos a los N que participan» (antes «Prepárate para votar»; `overflow` en `sceneRaw` de `vote-ui.js`).
- **Tómbola al sortear a los participantes de El Festival y El objeto** (pedido de Cote, 24 nov: «tiene que haber un sorteo en pantalla, con el redoble de tambores… que vaya sacando a los sorteados de a uno, pero rápido»): al tocar «Sortear los N que participan», el tablero, la pantalla de pie y el GC muestran una tómbola que saca un nombre cada 1,3 s (`drawRoll` en `vote.js`, `voteRoll()` en `vote-ui.js`, `#vroll`); mientras gira, la lista final queda oculta y el panel y el iPad dicen «Sorteando en pantalla…»; luces: `tombola_gira` y `tombola_resultado`.

## Resultados

- **Sin textos internos en el panel** (revisión de Code 2 por Code 1, 28 dic): «Lo que viene» en los resultados decía «(el nombre sale en pantalla y aquí al revelarlo, pedido de Cote)» y el panel lo mostraba en mayúsculas («…PEDIDO DE COTE»). Ahora dice «Lo que viene (el nombre sale en pantalla y aquí al revelarlo)» (`vote-ui.js`). Quién pidió algo va en los comentarios del código, nunca en un texto que se ve. Prueba en `test/api/textos-internos.test.js`.
- **Redoble de tambores en El Festival** (pedido de Cote, 23 nov: «cuando se va a revelar el ganador… tiene que haber un redoble de tambores que suene»): con los dos finalistas en pantalla el redoble suena en el tablero y en el GC **sin parar hasta que se revela al ganador** (tope 45 s), cada vez más rápido y fuerte, y termina con un platillo y la fanfarria. Está hecho con golpes de caja de ruido para que se oiga en cualquier parlante (el anterior, de tonos graves y 3 s, casi no se oía): `sfx.roll()` en `app.js`. En el tablero suena solo si se tocó «Activar sonido»; en el GC Master los monitores van en silencio salvo que se elija «Sonido» en la pantalla 2. En el GC suena con el sonido del GC (en OBS solo; ver `docs/gc-y-obs.md`, «Sonido del GC», 1 ene).
- **Empate en la gran final del objeto** (pedido de Cote, 22 nov: «deberíamos transparentar eso en pantalla… hay empate, gana porque sacó 7,8 versus 6,7 del otro participante, para que siempre haya claridad»): en la gran final gana quien recibe más votos; si empatan, gana quien tuvo **mejor nota promedio en la primera votación**; si la nota es la misma, quien recibió más notas del público; y si siguen iguales, sorteo.
  - Cuando hay empate, se dice en pantalla por qué ganó: «Empate en la gran final: N votos cada uno» y «Gana por su nota de la primera votación: 7,8 contra 6,8 de <el otro>» (o el motivo que corresponda), con los decimales necesarios para ver la diferencia.
  - Sale en el tablero, el GC y la pantalla de pie (en la celebración y después), en «Para anunciar» del panel y del iPad, en el celular y en la pantalla liviana.
  - `s.tie` (`title`, `why`) en la acción `winner` de `vote.js`; `.vwin-tie`, `.vk-tie` y `.vf-tie` en `vote-ui.js`.
  - El Festival no tiene votación final (gana el mejor promedio y ya se muestran los puntajes).

## Archivos y reglas del concurso

- **Actividad:** Votación "El objeto más extraño" y **El Festival de <local>** (concurso de karaoke: modo `karaoke` de la votación, se elige en el panel antes de anotar; instrucciones en pantalla «Elegimos X personas para cantar. Las canciones serán cortas en pro del tiempo»; inscripción desde el celular de 1 minuto con canción y artista; si se inscriben más que los cupos, se sortean; nota del 1 al 10 durante 8 s tras cada canción; 5 notas al azar juntas, con el nombre (sin apellido) de quien la puso, 8 s en pantalla, sin el promedio; lugares desde el último; los 2 finalistas con redoble de tambores y se muestran el puntaje del 2.º y del ganador; el resultado es la nota promedio con un decimal y, si dos empatan a un decimal, con dos decimales; listas de participantes con un nombre por línea)
  - Servidor: `vote.js`
  - Interfaz: `public/vote-ui.js`

## Historia

- Revisión 2 (2 ene, reemplazado el mismo día por «Mínimo 2 participantes», arriba): **con 1 inscrito el concurso
  terminaba**: cuando ya participó, el panel (y `/cc`) mostraba «Participó solo 1: gana el concurso.» y «🏆 Dar a conocer al
  ganador»; `results` lo dejaba de ganador (fase `winner`, con festejo y luces), sin lugares ni gran final. Cote dijo que no:
  «si es multijugador, no puede ser monojugador».
