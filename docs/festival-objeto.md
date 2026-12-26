# El Festival y El objeto más extraño

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Inscripción compartida y QR del animador (26 dic)

- **La misma inscripción en El Rosko y ¿Quién quiere ser ganador?** (Cote, 26 dic): esos dos juegos ahora se inscriben como El Festival (abrir inscripciones de 60 s —Cote, 26 dic; El Festival sigue en 90—, «Inscribirse» en el celular, lista en el panel y, si hay más inscritos que cupos, sorteo con **esta misma tómbola**). La tómbola quedó como `window.drawRollShow(drawRoll, { now, venue, head, ask })` en `vote-ui.js` (El Festival la llama igual que antes con `voteRoll`). Detalle en `docs/rosko.md`. El Festival y El objeto más extraño no cambian (tampoco sus textos del celular). En la tómbola, la fila que gira ya no muestra un nombre que salió en otra fila (consejo KRB, 26 dic; vale también para El Festival).
- **QR de la sala en el teléfono del animador** (Cote, 26 dic): también en El Festival y El objeto más extraño (ver `docs/animador.md`).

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

- **Redoble de tambores en El Festival** (pedido de Cote, 23 nov: «cuando se va a revelar el ganador… tiene que haber un redoble de tambores que suene»): con los dos finalistas en pantalla el redoble suena en el tablero y en el GC **sin parar hasta que se revela al ganador** (tope 45 s), cada vez más rápido y fuerte, y termina con un platillo y la fanfarria. Está hecho con golpes de caja de ruido para que se oiga en cualquier parlante (el anterior, de tonos graves y 3 s, casi no se oía): `sfx.roll()` en `app.js`. En el tablero suena solo si se tocó «Activar sonido»; en el GC Master los monitores van en silencio salvo que se elija «Sonido» en la pantalla 2.
- **Empate en la gran final del objeto** (pedido de Cote, 22 nov: «deberíamos transparentar eso en pantalla… hay empate, gana porque sacó 7,8 versus 6,7 del otro participante, para que siempre haya claridad»): en la gran final gana quien recibe más votos; si empatan, gana quien tuvo **mejor nota promedio en la primera votación**; si la nota es la misma, quien recibió más notas del público; y si siguen iguales, sorteo.
  - Cuando hay empate, se dice en pantalla por qué ganó: «Empate en la gran final: N votos cada uno» y «Gana por su nota de la primera votación: 7,8 contra 6,8 de <el otro>» (o el motivo que corresponda), con los decimales necesarios para ver la diferencia.
  - Sale en el tablero, el GC y la pantalla de pie (en la celebración y después), en «Para anunciar» del panel y del iPad, en el celular y en la pantalla liviana.
  - `s.tie` (`title`, `why`) en la acción `winner` de `vote.js`; `.vwin-tie`, `.vk-tie` y `.vf-tie` en `vote-ui.js`.
  - El Festival no tiene votación final (gana el mejor promedio y ya se muestran los puntajes).

## Archivos y reglas del concurso

- **Actividad:** Votación "El objeto más extraño" y **El Festival de <local>** (concurso de karaoke: modo `karaoke` de la votación, se elige en el panel antes de anotar; instrucciones en pantalla «Elegimos X personas para cantar. Las canciones serán cortas en pro del tiempo»; inscripción desde el celular de 1 minuto con canción y artista; si se inscriben más que los cupos, se sortean; nota del 1 al 10 durante 8 s tras cada canción; 5 notas al azar juntas, con el nombre (sin apellido) de quien la puso, 8 s en pantalla, sin el promedio; lugares desde el último; los 2 finalistas con redoble de tambores y se muestran el puntaje del 2.º y del ganador; el resultado es la nota promedio con un decimal y, si dos empatan a un decimal, con dos decimales; listas de participantes con un nombre por línea)
  - Servidor: `vote.js`
  - Interfaz: `public/vote-ui.js`
