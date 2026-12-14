# El Rosko, la Trivia del Rosko y el sorteo de concursantes

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## El Rosko

- **El Rosko: 2 minutos por participante** (pedido de Cote, 21 nov: «Que el rosko dure 2 minutos»; antes 90 s; valor por defecto en `wheel.js` y en el formulario, y en la presentación de los juegos de `gameintro.js`).
- **Instrucciones de El Rosko** antes de empezar (pantalla horizontal bajo el título y vertical): «Elegimos 3 participantes al azar entre todos los conectados».
- **El Rosko en juego tiene prioridad** (pedido de Cote, 20 nov): mientras un rosko está en juego (empezó, alguien sigue jugando y no hay ganador), la pantalla queda en El Rosko aunque se apriete otra cosa (botones del bingo, escenario a mano, karaoke automático): `roscoLock()` en `server.js` y `inPlay()` en `wheel.js`.
- **El Rosko en el GC de OBS** (pedido de Cote, 20 nov): el rosko y la pregunta se ven solo desde «Iniciar pregunta» o con el botón «Rosko en pantalla» (`onScreen` en `wheel.js`; si se aprieta «Rosko en pantalla» y en 6 s no se inicia la pregunta, sale solo; desde el 11 dic «Iniciar pregunta» sigue disponible después de eso (Cote, P3: «Sí, claro»; `ready` en el estado del rosko) y volver a ponerlo en pantalla queda como opcional, en azul en el modo animador); con «Incorrecta», «Pasa», reloj agotado o cambio de turno salen al instante y queda solo el marcador.
  - El tablero del local no cambia. Panel: «Rosko en pantalla» (morado claro), «Iniciar pregunta» y Correcta / Incorrecta / Pasa, grandes y **paso a paso** (`stepOf()` en `wheel-ui.js`): solo se puede apretar el del paso que toca, los demás bloqueados en blanco y negro (también el teclado); no hay botón de pausa.
- **El Rosko sin «Aceptar ganador»** (pedido de Cote por Claude 1, 27 nov: «al animador se le olvida apretar el botón para aceptar al ganador… quitar aceptar el ganador; el ganador no hay que aceptarlo, ya es un hecho. En ese momento parte la celebración»): apenas hay ganador (rosko completo, todos terminaron, se acabó el último reloj o se detuvo la tómbola del desempate) queda aceptado solo (`crown()` en `wheel.js`, `winAccepted` sigue en el estado por compatibilidad; la acción `acceptwin` ya no tiene botón) y parte la celebración: cortina y confeti en el GC (`festejo('final')`) y los momentos `rosko_ganador` y `premio_entrega` (9 s después) para las luces; la canción (Luis Miguel) y el movimiento de las luces al ritmo los pone la suite de Code 4 con `rosko_ganador` (pedido anotado en su registro).
  - Tras un desempate, la pantalla vuelve sola al rosko 4 s después de detenerse la tómbola.
  - En el GC la felicitación queda 6 s en grande, baja al cartel y a los 15 s se retira.
  - Si fue un error, «⬅️ Un paso atrás» sigue a la vista hasta mostrar el ganador de la Trivia (plataforma e iPad; en el modo animador, en «⋯ Opciones»).
  - Prueba en `test/api/rosco.test.js`.
- **El Rosko: «⬅️ Un paso atrás» a la vista** (pedido de Cote, 27 nov: «necesito un paso atrás con una flecha hacia la izquierda, a veces se marcan por error correcta o incorrecta… a la vista… vuelve 1 paso atrás con el tiempo pausado»): botón con la flecha a la izquierda de «Poner rosko en pantalla» / «Iniciar pregunta» (`#w-back` en `.w-flow` de `wheel-ui.js`; en el teléfono del animador, en la fila de abajo junto a esos dos, ya no en «⋯ Opciones»; en el iPad, `.wback` encima de los botones del paso, también en modo animador).
  - La acción `undo` de siempre: vuelve a la letra y al turno de antes, con el tiempo que quedaba en ese momento, y **el reloj queda pausado** (para seguir: «Iniciar pregunta»).
  - Con el ganador en pantalla queda el de la fila de abajo. Prueba en `test/api/rosco.test.js`.
- **El Rosko: sin elegir la letra tocando la rueda** (Cote, 12 dic, tras la noche del 11: un toque sin querer en la rueda del panel saltó las letras hasta la Q y quedaron sin responder; «no debería existir esa opción»): las ruedas del panel del animador ya no se pueden tocar y el servidor rechaza la acción `select` (también la de paneles abiertos de antes); para corregir, «⬅️ Un paso atrás». Prueba en `test/api/rosko-pantalla.test.js`.
- **El Rosko: ranking obligatorio cada 2 rondas** (pedido de Cote, 21 nov): cuando cada concursante que sigue jugando ya jugó 2 turnos desde el último ranking (`plays` y `rankDue()` en `wheel.js`; un turno cuenta si alcanzó a iniciar la pregunta; «Cambiar turno» no lo salta y, si el ranking ya está en pantalla en ese momento, cuenta como mostrado), el servidor no deja iniciar la pregunta ni poner el rosko en pantalla hasta desplegar el ranking de la Trivia (`rankDue`); el panel lo muestra como paso obligatorio.
  - Después, otras 2 rondas, y así. **Al final**, con el ganador, el menú no aparece hasta mostrar el ganador de la Trivia (si nadie sumó puntos, queda «Nadie sumó puntos» y se puede seguir).
  - El ranking desplegado y el ganador de la Trivia salen también en todos los celulares, y el ranking también arriba y grande en el panel del iPad y de la plataforma («📣 En pantalla ahora», `rankAnnHtml` en `app.js`, `rankAnn()` en `cc.html`).
- **El Rosko: los últimos 60 segundos sin ranking** (pedido de Cote, 24 nov: «cuando ya vayan quedando los últimos 60 segundos (la suma), ya no desplegar más el ranking… para que podamos revelarlo al final»): si la suma del tiempo que les queda a los que siguen jugando es 60 s o menos, no hay ranking obligatorio y «Desplegar ranking» queda bloqueado (`late()` y `rankLate` en `wheel.js`); con el ganador se puede de nuevo.
  - **El ganador de la Trivia con tómbola** (pedido de Cote, 24 nov): al darlo a conocer, las pantallas muestran 5,5 s una «tómbola» con redoble que pasa por los mejores (hasta 8) y se detiene en el ganador (`roll`, `rollMs` en `crowd.winner`; `.cw-roll` en `wheel-ui.js`); el panel, el iPad y los celulares esperan a que se detenga para mostrar el nombre; las luces reciben `tombola_gira` y, al detenerse, `trivia_ganador`; el confeti sale al detenerse.
- **El Rosko: «Es el turno de» y el nombre grande** (pedido de Cote, 21 nov): arriba a la derecha del panel (iPad y plataforma), en celeste; al cambiar el turno (Pasa, Incorrecta o se acabó el tiempo) se destaca unos segundos. En el iPad la pregunta va grande y en amarillo fuerte, con la respuesta en verde.
- **El Rosko en el iPad, sin desfase** (pedido de Cote, 21 nov): «Iniciar pregunta» muestra la pregunta y el reloj al instante con lo que el panel ya tiene, y cada acción redibuja con su propia respuesta (`/api/wheels/:id/act` devuelve el estado completo; `renderRosco()` y `wheelAct()` en `cc.html`).

## Trivia del Rosko

- **Ranking de la Trivia del Rosko** (pedido de Cote, 20 nov): botón al final del panel de El Rosko «Desplegar ranking» (`rankShow`, acción `rank`): el top 10 con puntaje se ve en el panel, en grande en la pantalla del local y a la derecha del GC; se recoge con el mismo botón o al apretar «Iniciar pregunta». En la **pantalla vertical** (tablero de pie) El Rosko muestra siempre el ranking completo de la Trivia: «Resultados · La Trivia del Rosko» con el QR, los 5 primeros grandes y el resto en 2 o 3 columnas por páginas que cambian cada 8 s; se actualiza cada 5 s (`/api/wheels/:id/ranking`, `rankV` en `wheel-ui.js`).
- **Ganador de la Trivia del Rosko: 6 s y sale solo** (pedido de Cote por Claude 1, 27 nov: «cuando se muestran los resultados del ganador, tienen que quedar en pantalla 6 segundos y luego salir solos»): al dar a conocer al ganador (acción `crowdwin`) el ranking se recoge (antes el ranking desplegado tapaba la tómbola y el ganador en el tablero y el GC); la tómbola gira 5,5 s y el ganador queda **6 s** (`CROWD_HOLD_MS`, `holdMs` en `crowdWinner`; antes 15 s contando la tómbola) y después el tablero vuelve al QR de la sala y el GC queda limpio. El panel y el celular siguen mostrando quién ganó.

## Sorteo de concursantes

- **Sorteo de concursantes con confirmación** (pedido de Cote, 21 nov): a quien sale sorteado le aparece en el celular «¿Quieres jugar?» con «✅ Sí, quiero jugar» y «🙅 No, gracias, prefiero jugar online» (`/api/raffle/answer`).
  - Si no quiere, sale de los elegidos y no vuelve a entrar al sorteo de este rosco (`db.raffle.declined`, se limpia con «Empezar de nuevo»); se sortea otro.
  - El panel muestra «⏳ Esperando que confirme» o «✅ Confirmó», con «✔ Confirmar a mano» (si ya está en el escenario y no contestó, `/api/raffle/confirm`), y El Rosko se carga solo con todos confirmados.
  - Igual en `/cc`. **En el GC de OBS los elegidos van a los costados** (Cote por Duet, 13 dic, con foto de Tobalaba: «a los costados vayan apareciendo los concursantes, cosa que en el centro arriba no me tapen, porque normalmente es la cara del animador»): el título «Sorteo de concursantes» sigue arriba al centro y la lista de los que salieron va bajo su altura, el 1.º y el 3.º a la izquierda y el 2.º (y 4.º) a la derecha (final de `styles.css`, `body.obs:not(.full) #rf .rf-picked`); en el tablero del local la lista sigue abajo.
  - Prueba en `test/api/pantallas-encima.test.js` (con navegador; en GitHub se salta).

## Archivos

- **Actividad:** El Rosko y Trivia del Rosko (antes «Rosko en Línea»; público, 3 alternativas, puntaje por rapidez, top 5)
  - Servidor: `wheel.js`, `questions-bank.js`, `questions-alternatives.js`
  - Interfaz: `public/wheel-ui.js`, `app.js`
- **Actividad:** Sorteo de concursantes
  - Servidor: `raffle.js`
  - Interfaz: `public/raffle-ui.js`
