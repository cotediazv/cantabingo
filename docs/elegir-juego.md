# Elegir el juego: manual, sorteo y votación

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Sala mexicana: los tres botones pasan las pantallas al tiro (Cote, 1 ene) — VIGENTE (rama `claude/mx-elegir-pantalla`, sin publicar)

- Cote: «si es manual, tiene que ir a la pantalla uno. Si es a sorteo, tiene que ir a la pantalla del sorteo. Si es a la
  votación, a la pantalla de la votación.» Solo en la sala mexicana: Manual → la sala de juegos (QR), Por sorteo → la pantalla
  del sorteo antes de iniciarlo, Por votación → la votación en cero. Detalle en `docs/sala-mexicana.md`. Las salas normales no
  cambian.

## Votación en la sala mexicana: dibujos propios (revisión 2, 2 ene) — VIGENTE (rama `claude/revision-2`, sin publicar)

- En la presentación antes de votar, la Lotería Enchilada tiene su dibujo (cartón T A C O con fichas y una lámina que cae,
  «¡Lotería!») y La Corona de Frida el suyo (la corona de flores con F R I D A y «quedan 1:00»); antes salían el cartón de bingo
  con «N 42» y el rosko de la A a la M. `art: 'loteria'` en la lámina y `art(sl.art || sl.key)` en el tablero, el GC, el
  celular y `pv.html`. El Rosko y el bingo de las salas normales no cambian.
- Los 30 s de la votación con su reloj sonoro (tic-tac suave que se acelera y campanita al final), en el tablero y el GC.

## Salir de un juego con una partida en curso (27 dic, vigente)

- Cote, 27 dic (tras El Rosko trabado en Frida): «Al momento de que quiera el sistema salir del juego, cuando hay una partida, tiene que haber un pop-up que advierta, seguro que quiere salir del juego, esto va a borrar el juego.» y «la idea es que no se vuelva a trabar». Vale para todos los juegos (lectura de Duet que se le dijo a Cote).
- Antes de pasar a otro juego (tocar otro juego en el menú de juegos, «Iniciar sorteo de juegos», la presentación de la votación o «Iniciar votación»), si otro juego tiene una partida a medias, el panel pregunta: «¿Seguro que quieres salir del juego? Esto va a borrar el juego en curso: <juego>.». Si dice que no, no pasa nada; si dice que sí, esa partida se borra. Tocar el mismo juego que está en curso no pregunta ni borra (vuelve a su panel).
- Partida a medias (`enCurso()` en `server.js`, en `/api/gamedraw`): bingo empezado sin ganador, El Rosko en juego, El Festival o El objeto con concursantes y sin ganador, ¿Quién quiere ser ganador? fuera de `setup`/`end`, Las 500 Millas fuera de `lobby`/`done` y El último en pie fuera de `lobby`/`done`.
- Se borra con `POST /api/juego/salir` (el panel, después del «sí») y, por seguridad, también al elegir el juego en el servidor (`salirDe()` en `/api/gamedraw/free`, `/pick`, `/ready`, `/api/gamevote/intro` y `/start`), así ninguna partida a medias deja la pantalla trabada.
- En la plataforma y el modo animador (`window.salirDelJuego` en `app.js`, usado en `gamevote-ui.js`) y en `/cc` y `/ca` (`salirJuego()` en `cc.html`). Pruebas en `test/api/salir-juego.test.js`.

## Correcciones de Cote del 26 dic (vigente)

- **Sorteo de uno en uno** (Cote, 26 dic, en la página de aprobación de pantallas del animador: «Que el sorteo sea de una vez por vez»; en la llamada: «¿Cuántos juegos vamos a jugar? Creo que eso no es necesario. Si yo aplico sorteo, es la vez que aprieto sorteo. Después, si quiero hacer otro sorteo, hago otro sorteo. Pero no poner una limitancia»): se quitó «¿Cuántos juegos vamos a sortear?» (y sus casilleros con candado) del panel, del modo animador y de `/cc`. Cada vez que se aprieta «🎲 Iniciar sorteo del N.º juego» → «🎰 Girar la tómbola» sale **un** juego; para otro, se aprieta de nuevo, sin límite.
  - La noche sigue numerada (1.º, 2.º… sorteados, `list`); en el tablero, el GC y la pantalla liviana se ven solo los juegos que ya salieron y el que se está sorteando (sin casilleros con candado para los que vendrían).
  - Servidor: ya no existe `/api/gamedraw/total` ni se guarda `total`; `/api/gamedraw` (y las respuestas de sus pasos) traen `total` = los que ya salieron + 1, solo por compatibilidad. El resto del sorteo (dos pasos, elegir directo, «Un paso atrás», el que salió queda fuera del siguiente) no cambia.
- **Karaoke en «Manual»** (Cote, 26 dic: «Agregar karaoke, lo lleva a la sesion de gc light del local en que se encuentre, una vez ahi un boton volver al juego»): en la lista de «Manual» aparece «🎤 Karaoke» (solo en Manual: no entra al sorteo ni a la votación; no en la copia de eventos). Al tocarlo, el panel pasa a la **sala light del local de la sala abierta** (`#/karaokectl/<local>`: los botones del GC Light, la lista del karaoke y, en Kennedy, las luces). Ahí, arriba y en verde, **«🎮 Volver al juego»** lleva de vuelta a la sala de juegos (`#/juegos`).
  - No cambia la pantalla de la sala de juegos ni el GC: el animador pone el GC que quiera con los botones del GC Light (por ejemplo, GC KARAOKE). Como siempre, cuando la sala de juegos carga otro juego el GC vuelve solo a la sala (`docs/sala-light-karaoke.md`).
  - «Volver al juego» se ve solo con la sesión del moderador o del animador y con la sala de juegos abierta en ese local (el equipo del local no lo ve). No va abajo (donde el modo animador pone el botón verde) porque en Kennedy ahí está el control de luces.
  - El «Karaoke» de «Otras actividades» (el karaoke en la pantalla de la sala de juegos, `#/karaokectl`) sigue igual.
  - `/cc` (iPad viejo): «🎤 Karaoke» en Manual abre `#/luz`: los botones del GC Light del local, la lista del karaoke («Ya cantó») y «🎮 Volver al juego».
  - `data-kar-light` y «Volver al juego» (`.kc-volver`) en `app.js`; `views.luz`, `A.goLuz`, `A.backJuego`, `A.karLuz` en `cc.html`.
- Prueba: `test/api/elegir-juego.test.js` (y `test/api/core.test.js`).

## Lobby y modalidades

- **Lobby con 3 formas de elegir el juego** (pedido de Cote, 21 nov: «tres botones y nada más; al entrar en cualquiera de estas modalidades, que se desplieguen los menús correspondientes en su momento»): el lobby (`#/juegos`) muestra solo tres botones grandes, «👆 Manual», «🎲 Por sorteo» y «🗳️ Por votación» (más «Volver al juego en curso» si hay uno).
  - El menú de juegos de cada panel es igual (tres botones y, debajo, las otras actividades).
  - Al tocar uno se despliega lo suyo: Manual → los juegos para tocar (y el Karaoke, desde el 26 dic); Por sorteo → «Iniciar sorteo» (de uno en uno desde el 26 dic), y los juegos solo después del primer clic (para elegir directo); Por votación → la votación.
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
  - La noche queda numerada: 1.º, 2.º… sorteados (`list`). **El sorteo nunca se bloquea** (pedido de Cote, 24 nov: «el sorteo debe estar siempre disponible»); desde el 26 dic va de uno en uno, sin fijar antes cuántos (ver arriba).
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

## Historia

- **Hasta el 26 dic: cuántos juegos se sortean.** Antes de sortear se fijaba **cuántos juegos se sortean** esa noche («¿Cuántos juegos vamos a sortear?», `total`, `/api/gamedraw/total`, de 1 a 10, 3 por omisión); los números de la noche se veían como casilleros bloqueados (🔒) en la pantalla del sorteo y en el menú, y el botón decía «Iniciar sorteo del 2.º juego (de 3)». Desde el 24 nov, al completar los juegos fijados, la noche sumaba uno más solo. Cote lo quitó el 26 dic («Que el sorteo sea de una vez por vez»).

