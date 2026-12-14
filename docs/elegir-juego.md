# Elegir el juego: manual, sorteo y votación

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Lobby y modalidades

- **Lobby con 3 formas de elegir el juego** (pedido de Cote, 21 nov: «tres botones y nada más; al entrar en cualquiera de estas modalidades, que se desplieguen los menús correspondientes en su momento»): el lobby (`#/juegos`) muestra solo tres botones grandes, «👆 Manual», «🎲 Por sorteo» y «🗳️ Por votación» (más «Volver al juego en curso» si hay uno).
  - El menú de juegos de cada panel es igual (tres botones y, debajo, las otras actividades).
  - Al tocar uno se despliega lo suyo: Manual → los juegos para tocar; Por sorteo → cuántos juegos y «Iniciar sorteo», y los juegos solo después del primer clic (para elegir directo); Por votación → la votación.
  - Tocar el desplegado lo pliega. Al entrar a una vista no hay nada desplegado, salvo un sorteo iniciado o una votación abierta o con segunda vuelta pendiente, que se despliegan solos (`navOpen`/`applyNavOpen` en `app.js`, `S.navMode` en `/cc`).
  - La modalidad queda guardada en el servidor (`db.gameDraw.how`: `manual`/`sorteo`/`votacion`; `free` = manual, se mantiene por compatibilidad; `/api/gamedraw/mode` con `{how}`).
  - Cada pestaña permite solo lo suyo (el servidor responde 409): en «Manual» tocar un juego lo empieza sin número de la noche (`/api/gamedraw/free`; Festival/objeto pasan la pantalla a la votación y empiezan un concurso nuevo, salvo que haya uno del mismo tipo en curso, que no se borra); «Por sorteo» es el sorteo de dos pasos de siempre.
  - Al cambiar de pestaña, un sorteo o una votación a medio hacer se cancela y la pantalla vuelve a la sala.
- **Sortear juego** (pedido de Cote, 20 nov): el karaoke no es un juego.
  - Abajo del panel de todos los juegos va el mismo menú (`activitiesNav` en `app.js`): «🎲 Sortear juego», los juegos con su ícono (Bingo, El Rosko, El Festival, El objeto más extraño) y las demás actividades.
  - El sorteo elige entre todos los juegos (Bingo, El Rosko, El Festival, El objeto más extraño y, desde el 26 nov, ¿Quién quiere ser ganador?), el bingo incluido desde el primer sorteo; el que sale queda bloqueado solo para el sorteo siguiente y después se desbloquea (`/api/gamedraw` y `db.gameDraw` en `server.js`, escenario `juego`); en el tablero y el GC se ve una tómbola y luego el juego que salió (`views.juegoDraw`); el panel pasa solo a ese juego.
  - **Dos pasos** (pedido de Cote, 20 nov): 1.er clic «Iniciar sorteo» (`/api/gamedraw/ready`, `db.gameDraw.ready`): las pantallas muestran los juegos que pueden salir; 2.º clic «Girar la tómbola».
  - Entre los dos, tocar un juego del menú lo elige directo, sin tómbola (`/api/gamedraw/pick`), y ocupa el número siguiente.
  - Botón **«↩️ Deshacer»** debajo del de sortear: vuelve al paso anterior (`/api/gamedraw/undo`, pila `db.gameDraw.undo`).
  - En la pantalla del sorteo todo va centrado, dentro del cuadro y con márgenes; si un texto llega al borde, se achica (`fitJd()` en `views.juegoDraw`).
  - Antes de sortear se fija **cuántos juegos se sortean** esa noche (`total`, `/api/gamedraw/total`); la noche queda numerada: 1.º, 2.º… sorteados (`list`), que se ven como casilleros bloqueados en la pantalla del sorteo y en el menú.
  - **El sorteo nunca se bloquea** (pedido de Cote, 24 nov: «el sorteo debe estar siempre disponible»): al completar los juegos fijados, la noche suma uno más (`total` sube solo; `drawPub()` siempre deja disponible el siguiente).
  - El Festival y El objeto más extraño son juegos separados: `#/votoctl/festival` y `#/votoctl/objeto`.

## Votación del público

- **Presentación antes de votar** (pedido de Cote, 21 nov): al tocar «Por votación», primero sale en las pantallas, en los celulares y en la pantalla liviana una presentación: las reglas para el público y después cada juego (Bingo, El Rosko, El Festival, El objeto más extraño, ¿Quién quiere ser ganador?; 7 láminas en total) con un dibujo simple de cómo funciona, y al final «¡A votar!»; **paso a paso** (pedido de Cote, 24 nov: «que las maneje el animador, para que sea fluido»): tocar «Por votación» ya no la parte sola; el botón verde dice «📢 Iniciar instrucciones», después «▶ Siguiente: Bingo / El Rosko / El Festival / El objeto…» y, en la última lámina, «🗳️ Iniciar votación (30 s)» (hay «Saltar a la votación» e «Iniciar votación sin instrucciones» como botones chicos); ya no avanza sola (`introStep` usa solo `step`; `stepOf` de `gameintro.js` usa `current`).
  - En el GC de OBS la presentación y la votación van en una franja baja (texto a la izquierda, el dibujo o los círculos al lado, sin tapar el QR de la esquina) para no tapar al animador (`#gv.gv-gc` al final de `styles.css` y `tema-juegos.css`).
  - Textos y dibujos SVG en `public/gameintro.js` (ES5, lo usan la plataforma, `/cc` y `pv.html`); fase `intro` de `db.gameVote` (`/api/gamevote/intro` y `/next`); «📢 Presentar los juegos en pantalla» la repite.
  - No parte sola si hay una votación abierta o una segunda vuelta pendiente.
- **Elegir el juego por votación** (pedido de Cote, 21 nov): «🗳️ Iniciar votación (30 s)»: los celulares de la sala votan entre los 5 juegos (un voto por celular, se puede cambiar mientras está abierta); gana el que tiene **más de la mitad de los votos (50 % + 1)**; si ninguno lo logra, «Iniciar segunda vuelta (30 s)» entre los 2 primeros; los empates (para pasar a la segunda vuelta o en ella) se deciden por sorteo; si nadie vota, «Repetir votación».
  - En el tablero y en el GC (escenario `votojuego`, `views.gameVote` en `public/gamevote-ui.js`) un gráfico en círculo por juego con su porcentaje y sus votos, en vivo; en el tablero el QR va dentro del cuadro (en el GC, el QR de la esquina); en la pantalla de pie, los círculos de a dos y el cuadro se achica si no cabe.
  - Al ganar, Festival/objeto quedan con un concurso nuevo y el panel pasa solo al juego a los 8 s (o con «▶ Ir a…»).
  - Los juegos votados no ocupan número de la noche. Servidor: `/api/gamevote` (`start`, `vote`, `reset`) y `db.gameVote` en `server.js`; los celulares solo reciben aviso al abrir y cerrar cada vuelta (`gameVoteRev`), no con cada voto.
  - Lo mismo en `/cc`.

## Archivos

- **Actividad:** Elegir el juego: sorteo (tómbola) y votación del público
  - Servidor: `server.js` (`/api/gamedraw`, `/api/gamevote`)
  - Interfaz: `public/app.js` (`activitiesNav`, `views.juegoDraw`), `public/gamevote-ui.js`
