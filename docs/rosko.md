# El Rosko, la Trivia del Rosko y el sorteo de concursantes

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Mínimo 2 participantes en El Rosko y La Corona de Frida (Cote, 2 ene) — VIGENTE (rama `claude/minimo-dos-rosko`, sin publicar)

- Se le preguntó a Cote: «El Rosko y La Corona todavía parten con una persona. ¿Les ponemos el mismo mínimo de dos?». Respondió:
  **«Sí, a los dos»**. Es la misma regla de El Festival, el Despecho, El objeto y La Hora de la Verdad (Cote, 2 ene: «si es
  multijugador, no puede ser monojugador»; «No es que no se pueda jugar, sino que no se puede avanzar nomás»).
- **Servidor:** `POST /api/wheels` con menos de 2 concursantes responde **409** «Se necesitan al menos 2 participantes: falta al
  menos 1 persona más (hay 1)…» (antes, sin nadie, entraba «Concursante»); «Iniciar pregunta» (`start`) en un rosko guardado con
  1, lo mismo (`MIN_JUGADORES`, `minDos` en `wheel.js`). El sorteo no se borra: la persona elegida sigue elegida.
- **Panel** (plataforma, `/animador` y `/cc`), con 1 entre los elegidos y los inscritos que quedan, con la inscripción ya hecha:
  los tres botones con «⚠️ Falta al menos 1 persona más para empezar (hay 1)» y el verde «▶ Comenzar el juego con los que hay»
  **gris**, con «se necesitan al menos 2 participantes». Si no salen los tres botones (p. ej. entró 1 con el QR sin abrir la
  inscripción): el verde es **«📲 Reabrir inscripciones»** y debajo el recuadro con solo «📱 Inscribir a alguien con QR». Ya no
  aparece «✔ Cargar El Rosko con 1». Apenas hay 2, se carga como siempre.
- Con el rosko cargado nadie sale (los concursantes quedan fijos), así que no puede quedar 1 a mitad del juego. No hay «terminar
  sin ganador».
- Instrucciones de la inscripción: «Si se inscriben menos, jugamos con los que hay (mínimo 2).»
- Sala simulada: ya se inscriben siempre al menos 4 personas virtuales (`simInsc` en `raffle.js`).
- Prueba: `test/api/minimo-dos.test.js` (El Rosko y La Corona).

## El QR del animador con el juego ya cargado (3.ª revisión, 2 ene) — VIGENTE (rama `claude/minimo-dos`, sin publicar)

- La tercera revisión (Duet, sobre `main` 6325b94f) encontró en La Corona y El Rosko que, con el juego ya cargado y los 3 ya
  elegidos, quien entraba con el QR directo del panel veía «¡Estás dentro!» en el celular pero **no quedaba jugando** (la llave lo
  sumaba al sorteo, no al rosko ya cargado); en los primeros segundos, además, le decía «Este código QR ya no vale» (el código
  cambia al cargar el rosko y el panel seguía mostrando el anterior hasta 15 s).
- Ahora, con el rosko (o La Corona) **cargado después del sorteo, con concursantes que siguen y sin ganador** (`cargadoDesde` en
  `wheel.js`, `pickAt` en `raffle.js`, `llaveLlena.rosco` en `server.js`):
  - el panel (plataforma y `/animador`) **no muestra el QR**: en su lugar, «🔑 Llave de emergencia · El Rosko» y **«Ya están los 3
    elegidos: el QR vuelve en el próximo juego»** (`GET /api/llave` responde `vigente: false` y `lleno`); el código se pide cada
    5 s (antes 15) y al cambiar de pantalla del panel. `/cc` no tenía ese QR chico (sigue igual);
  - el celular de quien escanee el QR (el nuevo o el que quedó en pantalla) dice **«Ya están los 3 concursantes; espera el próximo
    juego»** (409), nunca «¡Estás dentro!» ni «ya no vale»; el QR grande de los tres botones tampoco se abre.
  - Con otra partida (sorteo nuevo), el QR vuelve. Antes de cargar el juego, el QR inscribe como siempre.
- Prueba: `test/api/llave.test.js` (última prueba).

## Si faltan jugadores: tres botones (Cote, 1 ene; rama `claude/tres-botones`, sin publicar) — VIGENTE

- Cote: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar el juego así nomás.» Para todos los juegos con inscripción («Para todos»). En El Rosko y La Corona de Frida: con menos de 3 entre los que salieron y los inscritos que quedan; el verde carga el juego con los que hay (y los inscritos que quedan). En ¿Quién quiere ser ganador?, ver `docs/desafio.md`. Texto completo, palabras de Cote y detalle en `docs/animador.md`.
## Tablero: un solo QR al volver la Sala de juegos (revisión 3, 3 ene) — VIGENTE (rama `claude/revision-3`, sin publicar)

- Al terminar El Rosko o La Corona, cuando el tablero vuelve a la Sala de juegos con su QR grande, el QR chico de la esquina
  (`#join-qr`) se esconde (`body.pw-sala`, `wheel-ui.js`; antes salían dos QR). La Corona, pregunta extra del empate en el GC: ver
  `docs/sala-mexicana.md` («Revisión 3»). El ganador grande al centro del GC en El Rosko normal no cambia.

## Solo con inscripción voluntaria: sin sorteo entre todos los conectados (Cote, 1 ene) — VIGENTE

- Palabras de Cote: «Ojo, que habíamos dejado que los roscos, que todos los juegos eran con inscripción voluntaria. No por sorteo así a cualquiera.» Se le preguntó: «Quedó un botón para sortear entre todos los conectados, y también aparece si nadie se inscribe. Lo mando a sacar del rosco y de ¿Quién quiere ser ganador?, que son los que lo tienen. Si nadie se inscribe, se reabre la inscripción. ¿Lo publico junto con lo demás, para todos los locales?» Respondió: «Sí.»
- Vale para El Rosko (también El Rosko de la sala mexicana, `roskofrida`) y para ¿Quién quiere ser ganador?, en todos los locales, en el panel de la plataforma, en el modo animador (`/animador`) y en `/cc` y `/ca`.
- **Sin el botón «🎲 Sortear entre todos los conectados (sin inscripciones)»** ni la opción de sortear entre todos cuando nadie se inscribió o ya salieron los inscritos.
- **Si nadie se inscribe (o ya salieron los inscritos), el botón verde de siempre (clase `paso`) reabre la inscripción**: «📲 Nadie se inscribió: reabrir inscripciones» o «📲 No quedan inscritos: reabrir inscripciones» (`raffle-ui.js`; `inscPaso()` en `cc.html`). Los que ya salieron se quedan, como con «📲 Reabrir inscripciones».
- **El servidor tampoco sortea a cualquiera**: `POST /api/raffle/draw` sin inscritos conectados por salir responde 400 «No hay inscritos: abre la inscripción» (o «No quedan inscritos por sortear: reabre la inscripción») y no elige a nadie (`raffle.js`).
- **El QR del teléfono del animador («la llave») sigue igual** (Cote: «Y si no, tengo la opción de inscribirlo a través del código QR que tengo directo, ¿o no?»: sí): quien lo escanea entra directo, confirmado (`docs/animador.md`).
- Instrucciones («📢 Instrucciones · … · Inscripciones» y los 2 s en los celulares, `INSC_HOWTO`): la última línea pasó de «Si nadie se inscribe, sorteo entre todos los conectados.» a «Si nadie se inscribe, reabrimos la inscripción.». En la presentación de los juegos (`gameintro.js`), «Sorteamos 3 concursantes entre los conectados» pasó a «Te inscribes desde el celular y sorteamos 3 concursantes» (como ya decía El Rosko de Frida).
- Sala simulada: de las personas virtuales se inscriben siempre al menos 4 (y más o menos 1 de cada 12), en los primeros segundos, para que se pueda jugar también con pocas (`simInsc()` en `raffle.js`).
- Pruebas: `test/api/sorteo.test.js`, `test/api/rosco.test.js`, `test/api/desafio.test.js`, `test/api/pantallas-encima.test.js`.

## GC abajo cuando la rueda no está en pantalla (Cote, 1 ene) — VIGENTE (rama `claude/corona-de-frida`, sin publicar)

- Cote, 1 ene: «Entre medio del rosco, tanto del rosco de Frida como la corona de Frida, cuando no esté el rosco en pantalla,
  que en ese caso habría que poner corona en pantalla, tiene que ir siempre el GC. Abajo. Con lo que estamos jugando.»
- En el GC de OBS, cuando la rueda no está en pantalla (antes de «📺 Poner rosko en pantalla», entre turnos, después de
  «Incorrecta» o «Pasa»), va abajo el zócalo de los juegos con «Estamos jugando · El Rosko», «Turno de <nombre>», la letra,
  ✔/✘ y el reloj (`barHTML` en `wheel-ui.js`; el mismo zócalo `#vg .vg-bar` de los otros juegos, clase `rk-bar`). El marcador
  de arriba a la izquierda sigue. En El Rosko el zócalo empieza a la derecha del QR de abajo a la izquierda (`tema-rosco.css`).
  No sale con el ranking desplegado, con la pregunta extra ni con el ganador. El tablero no cambia.
- En la sala mexicana el juego es «La Corona de Frida», con su diseño y su botón «📺 Poner corona en pantalla»:
  `docs/sala-mexicana.md`.

## GC de El Rosko: la pregunta a la izquierda y el QR chico abajo a la izquierda (Cote, 1 ene) — VIGENTE (rama `claude/rosko-pregunta-izquierda`, sin publicar)

- Cote aprobó para La Corona de Frida un diseño nuevo del GC y pidió que El Rosko también lleve sus puntos 2 y 3: «Pregunta a la
  izquierda… el lado derecho libre para el animador» y «QR más chico, abajo a la izquierda».
- En el GC de OBS (`#/escena`) la tarjeta de la pregunta (y debajo la respuesta acertada) va a la izquierda, justo bajo el
  marcador; el lado derecho queda libre. Si no cabe entre el marcador y el QR, se achica la letra de la pregunta (`wheel-ui.js`).
  El ranking de la Trivia sigue saliendo a la derecha un momento. El QR de la sala, más chico (11 vh), abajo a la izquierda
  (`tema-rosco.css`, al final). El tablero del local no cambia.

## «Es el turno de»: el nombre sin partir (revisión de Code 2, 28 dic) — VIGENTE

- El nombre del turno arriba a la derecha (panel, `/animador`, `/cc`) pasa de línea solo entre palabras; si una palabra no cabe, se achica la letra (`window.fitRankList` en `wheel-ui.js`, `fitRankList` en `cc.html`), hasta unos 14 px. Antes se partía a mitad de palabra («MAXIMILIAN / O SOTO JARA»). Prueba: `test/api/revision-code2-t2.test.js`.

## Inscripción desde el celular (26 dic)

- **Inscripción desde el celular, como en El Festival** (Cote, 26 dic, en llamada: «Sí, porque de la otra manera perdemos mucho tiempo llamando gente que no quiere participar»): el sorteo de concursantes (`#/sorteoctl`) parte con el botón verde «📲 Abrir inscripciones» (**60 s**; Cote, 26 dic: «Debe durar 60 segundos»; El Festival sigue en 90; `SIGNUP_MS` en `raffle.js`; antes 90 s).
  - **Solo salen los inscritos que siguen conectados** (Cote, 26 dic): quien se inscribió y cerró el celular sigue en la lista, marcado «⚪ Se desconectó: no entra», y no entra a la tómbola (`pending()` usa `connectedNames()`; `away` en `/api/raffle`).
  - En el celular (textos de Cote, 26 dic: «Quítale, ¿quieres participar? Deja, sube a jugar… ¿Quieres participar en nuestro escenario?» y «Inscribirse»): «¡Sube a jugar El Rosko!», debajo «¿Quieres participar en nuestro escenario?» y el botón «Inscribirse», con el reloj; quien se inscribe ve «✔ Estás inscrito». **Los textos del celular están en un solo lugar: `window.INSC_TXT` en `public/app.js`**; `window.inscAsk(<nombre del juego>)` arma la invitación para cualquier juego (también El Grand Prix: `window.inscAsk('El Grand Prix')`). Antes (26 dic, primera versión): «¿Quieres participar? · ¡Sube a jugar El Rosko!» con «Inscribirme».
  - En el panel, la lista «📲 Inscritos (N)» con su lugar. Mientras están abiertas, el botón verde (clase `paso`, en su lugar de siempre) es «⏹ Cerrar inscripciones · 1:14 · 3 inscritos» (consejo KRB, 26 dic; antes una franja gris desactivada con el reloj y «Cerrar» aparte); también se cierran solas al terminar el tiempo.
  - **Más inscritos que cupos (3):** «🎲 Sortear entre N inscritos» (consejo KRB, 26 dic; antes «🎲 Sortear los 3 que participan (se inscribieron N)») con **la tómbola de El Festival** (uno cada 1,3 s; `drawRoll`; `window.drawRollShow` de `vote-ui.js`); antes, en pantalla «Inscripciones cerradas · Sorteamos a los 3 que participan»; después, «¡Ellos participan!» y «📣 Para anunciar» con los 3.
  - **Menos inscritos que cupos:** «✔ Seguir con los N inscritos» (con uno solo, «✔ Seguir con <nombre>»): entran todos sin tómbola y el botón verde pasa a «✔ Cargar El Rosko con N» (el animador sigue con los que hay); queda abajo «📲 Reabrir inscripciones».
  - **Nadie se inscribió:** el botón verde reabre la inscripción; nunca se sortea entre todos los conectados (Cote, 1 ene; ver arriba). *(Antes: el sorteo de siempre entre todos los conectados; ver «Historia».)*
  - **Quien sale de los inscritos queda confirmado al tiro, sin «¿Quieres jugar?»** (Cote por Duet, 27 dic: «Sacar el botón "Sí, quiero jugar": quien se inscribió ya lo hizo voluntariamente»). Si no sube, el animador lo quita y reabre la inscripción. *(Antes, 26 dic: a todos los que salían se les preguntaba «¿Quieres jugar?».)*
  - Recuadro «📢 Instrucciones · El Rosko · Inscripciones» en el panel (antes de abrir) y 2 s en los celulares al abrir (`INSC_HOWTO`, `inscGen` en el estado de la sala); las pantallas (tablero, GC, pantalla liviana `pv.html`) muestran «Inscripciones abiertas · ¿Quieres jugar El Rosko?» con el reloj y cuántos van (el QR sigue en su esquina; en `pv.html` la segunda franja dice solo «N inscritos», alineada con la primera, y debajo «Inscríbete desde tu celular», con el bloque al medio sin hueco antes del QR; consejo KRB, 26 dic). En la tómbola, la fila que gira nunca muestra un nombre que ya salió en otra fila (consejo KRB, 26 dic); `aviso()` en cada cambio. Las personas virtuales de la sala simulada también se inscriben (más o menos 1 de cada 12 y, desde el 1 ene, al menos 4; `simInsc()` en `raffle.js`, porque `simulador.js` es del Grand Prix en vivo y tiene resumen fijo).
  - Elegir El Rosko otra vez en el menú deja el sorteo en blanco si los sorteados ya se cargaron en un rosko (`fresh()` en `raffle.js`).
  - Igual en el modo animador (`/animador`) y en `/cc` (`inscPaso()` en `cc.html`). API: `/api/raffle/signup` (abrir o cerrar), `/api/raffle/join` (celular); `signup`, `signups`, `pending`, `need`, `overflow`, `drawRoll`, `batch` en `/api/raffle`. Prueba en `test/api/rosco.test.js`.
  - La frase de las pantallas antes de empezar pasó de «Elegimos 3 participantes al azar entre todos los conectados» a «Elegimos 3 participantes al azar entre los inscritos» (`wheel-ui.js`).
- **«📲 Reabrir inscripciones»** (Cote, 26 dic: «Reabrir inscripción… mantienes a los que ya están, para agregar a los que falten»): después de cerrar (y después del sorteo, si faltan participantes), el botón de abajo reabre las inscripciones: los inscritos y los que ya salieron se quedan y se suman los nuevos (antes «Abrir inscripciones otra vez», que tampoco borraba). Prueba en `test/api/llave.test.js`.
- **QR de la sala en el teléfono del animador** (Cote, 26 dic): es una llave; quien lo escanea queda como sorteado y confirmado. Ver `docs/animador.md`.

## El Rosko

- **El Rosko: 2 minutos por participante** (pedido de Cote, 21 nov: «Que el rosko dure 2 minutos»; antes 90 s; valor por defecto en `wheel.js` y en el formulario, y en la presentación de los juegos de `gameintro.js`).
- **Instrucciones de El Rosko** antes de empezar (pantalla horizontal bajo el título y vertical): «Elegimos 3 participantes al azar entre los inscritos» (desde el 26 dic; antes «…entre todos los conectados»).
- **Salir de El Rosko sin que se trabe** (Cote, 27 dic, tras El Rosko trabado en Frida: se cargó un rosko nuevo encima del que estaba en juego; el panel partió desde la A y la pantalla quedó pegada en el viejo hasta cerrar la sala). Palabras de Cote: «Hay que quitar esos botones, no son necesarios ni reiniciar el rosco, ni, ni este botón. Porque si yo quiero salir del rosco, simplemente voy y elijo otro juego y en teoría se cierra, ¿no?»; «Al momento de que quiera el sistema salir del juego, cuando hay una partida, tiene que haber un pop-up que advierta, seguro que quiere salir del juego, esto va a borrar el juego.»; «Pero la idea es que no se vuelva a trabar.»
  - **Sin «Reiniciar»**: ni en el panel de la plataforma (ni en el modo animador) ni en `/cc` y `/ca`.
  - **No se carga un rosko nuevo encima de uno en juego**: `POST /api/wheels` responde 409 «El Rosko ya está en juego: termina esa partida o elige otro juego para cerrarla»; el sorteo de concursantes no ofrece «✔ Cargar El Rosko» y su botón dice «Volver a El Rosko en juego», que lleva al rosko en curso (consejo KRB, 27 dic: el panel nunca queda sin salida) (`roscoEnJuego` en `/api/raffle`; `raffle-ui.js` y `cc.html`). («Este botón» = «Cargar El Rosko con los 3», según la lectura de Duet que se le dijo a Cote.)
  - **Elegir otro juego en el menú cierra El Rosko**, después del aviso: el rosko a medias se borra y la pantalla pasa al juego elegido (`/api/juego/salir` y `salirDe()` en `server.js`). Ningún otro botón lo borra: el GC Master, «Siguiente ronda» del bingo, abrir otro panel, QR o Karaoke siguen sin sacarlo de pantalla (`roscoLock()`, 409), como desde el 20 nov (consejo KRB, 27 dic: si no, se borraba sin aviso).
  - Un solo rosko a la vez: al cargar uno nuevo, los anteriores (sin empezar o terminados) se borran, y el botón «Cargar El Rosko» no responde a un segundo toque mientras se envía (consejo KRB, 27 dic: con mala señal, un doble toque dejaba la pantalla en un rosko y el panel en otro). Sin conexión, el panel no sigue al elegir otro juego («Sin conexión, prueba de nuevo»).
  - El aviso «¿Seguro que quieres salir del juego? Esto va a borrar el juego en curso: …» vale para todos los juegos: ver `docs/elegir-juego.md`.
  - Pruebas en `test/api/salir-juego.test.js`.
- **El Rosko en juego tiene prioridad** (pedido de Cote, 20 nov; desde el 27 dic, elegir otro juego en el menú lo cierra después del aviso): mientras un rosko está en juego (empezó, alguien sigue jugando y no hay ganador), la pantalla queda en El Rosko aunque se apriete otra cosa (botones del bingo, GC Master, escenario a mano, karaoke automático): `roscoLock()` en `server.js` y `inPlay()` en `wheel.js`.
- **El Rosko en el GC de OBS** (pedido de Cote, 20 nov): el rosko y la pregunta se ven solo desde «Iniciar pregunta» o con el botón «Rosko en pantalla» (`onScreen` en `wheel.js`; si se aprieta «Rosko en pantalla» y en 6 s no se inicia la pregunta, sale solo; desde el 11 dic «Iniciar pregunta» sigue disponible después de eso (Cote, P3: «Sí, claro»; `ready` en el estado del rosko) y volver a ponerlo en pantalla queda como opcional, en azul en el modo animador); con «Incorrecta», «Pasa», reloj agotado o cambio de turno salen al instante y queda solo el marcador. **Vuelve a salir al pasar** (Cote, 13 dic, Tarde de juegos en Frida: «Hoy el rosco no dejaba de estar en pantalla… después de pasar, el rosco desaparece de pantalla»): entre el 11 y el 13 dic el rosko quedaba fijo en el GC toda la partida (`onGC` con `enJuego`, por el pedido del 10 dic «el rosco parpadeaba… se iba, volvía»); desde el 14 dic `onGC` es otra vez solo «Iniciar pregunta» o «Rosko en pantalla». El GC Light sigue enganchado a la sala mientras la partida está en juego. Prueba en `test/api/rosco.test.js`.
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

- **Ganador del público como en El Festival: 3.º, 2.º y el gran ganador, con papelitos** (Cote, 27 dic: «Que mostráramos primero, como es en el festival, casi similar, a mostrar el tercer lugar, luego el segundo y luego el gran ganador. Con papelitos.»): el botón verde «🏅 Resultados del público: lugares y ganador» revela el **3.er lugar**; el siguiente toque, «🥈 Revelar el 2.º lugar»; el último, «🏆 Revelar al gran ganador», con confeti en el GC (`festejo()`), «Premio especial» y luces (`trivia_ganador`). Si sumaron solo dos, parte en el 2.º; si sumó uno, el primer toque ya es el ganador. **Con empate arriba**, el ganador sale de la tómbola entre los empatados (5,5 s, `tombola_gira`; el otro empatado queda 2.º); sin empate, sin tómbola. Cada lugar sale en el tablero, el GC, la pantalla liviana y los celulares, y en el panel («📣 Para anunciar» con los lugares y sus puntos). **La tabla de posiciones entra después**, sola, 4 s después de que sale el ganador (`RANK_AFTER_MS`). Lógica común en `podio.js` (`crowdStep`, `podiumView`, `crowdPodium` en el estado). Igual en El Rosko y en ¿Quién quiere ser ganador?, en el panel, `/cc` y la sesión del animador. Reemplaza la tómbola entre los 8 mejores (abajo) y el «ranking 8 s y después el ganador».
- **Ranking de la Trivia del Rosko** (pedido de Cote, 20 nov): botón al final del panel de El Rosko «Desplegar ranking» (`rankShow`, acción `rank`): el top 10 con puntaje se ve en el panel, en grande en la pantalla del local y a la derecha del GC; se recoge con el mismo botón o al apretar «Iniciar pregunta». En la **pantalla vertical** (tablero de pie) El Rosko muestra siempre el ranking completo de la Trivia: «Resultados · La Trivia del Rosko» con el QR, los 5 primeros grandes y el resto en 2 o 3 columnas por páginas que cambian cada 8 s; se actualiza cada 5 s (`/api/wheels/:id/ranking`, `rankV` en `wheel-ui.js`).
- **Ganador de la Trivia del Rosko: 6 s y sale solo** (pedido de Cote por Claude 1, 27 nov: «cuando se muestran los resultados del ganador, tienen que quedar en pantalla 6 segundos y luego salir solos»): al dar a conocer al ganador (acción `crowdwin`) el ranking se recoge (antes el ranking desplegado tapaba la tómbola y el ganador en el tablero y el GC); la tómbola gira 5,5 s y el ganador queda **6 s** (`CROWD_HOLD_MS`, `holdMs` en `crowdWinner`; antes 15 s contando la tómbola) y después el tablero vuelve al QR de la sala y el GC queda limpio. El panel y el celular siguen mostrando quién ganó.

## Sorteo de concursantes

- **Sorteo de concursantes con confirmación** (pedido de Cote, 21 nov; desde el 1 ene ya no se usa: era para el sorteo entre todos los conectados, que se sacó; los inscritos y los que entran con la llave quedan confirmados al salir): a quien sale sorteado le aparece en el celular «¿Quieres jugar?» con «✅ Sí, quiero jugar» y «🙅 No, gracias, prefiero jugar online» (`/api/raffle/answer`).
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

## Historia

- **Hasta el 1 ene: el sorteo entre todos los conectados** (reemplazado por «Solo con inscripción voluntaria», arriba). Texto de entonces (26 dic): «**Menos inscritos que cupos:** … queda opcional «🎲 Sortear uno más entre todos los conectados». **Nadie se inscribió:** el sorteo de siempre entre todos los conectados, con «¿Quieres jugar?» en el celular (el botón dice «Nadie se inscribió: sortear entre todos los conectados»). También se puede saltar la inscripción con «🎲 Sortear entre todos los conectados (sin inscripciones)» y volver a abrirla con «📲 Abrir inscripciones otra vez».» Las instrucciones decían «Si nadie se inscribe, sorteo entre todos los conectados.» y la presentación «Sorteamos 3 concursantes entre los conectados».
- **Hasta el 27 dic: «Reiniciar» y el bloqueo de los otros juegos.** **«Reiniciar» pregunta antes** (Cote, 26 dic: el botón «Reiniciar» tiene que preguntar «¿Estás seguro que quieres cerrar el rosco?»; si dice que no, no pasa nada): «¿Estás seguro que quieres cerrar el rosko?» (con K, como todo lo que se ve) en el panel de la plataforma (`RESET_Q` en `wheel-ui.js`), en el modo animador (el mismo botón, en «⋯ Opciones») y en `/cc` y `/ca` (`ROSKO_RESET_Q`, `A.roscoReset` en `cc.html`). Es el mismo `confirm()` que ya usaba el proyecto (por ejemplo, «¿Seguro que confirmas a este ganador?» del bingo); antes decía «¿Reiniciar el rosko? Se borran aciertos, fallos y relojes.». Prueba en `test/api/rosco.test.js`. Además, con un rosko en juego, los otros juegos, el sorteo y la votación respondían 409 «El Rosko está en juego…» (`roscoBusy` en `desafio.js`, `enpie.js`, `carrera.js`). **El Rosko en juego tiene prioridad** (pedido de Cote, 20 nov): mientras un rosko está en juego (empezó, alguien sigue jugando y no hay ganador), la pantalla queda en El Rosko aunque se apriete otra cosa (botones del bingo, escenario a mano, karaoke automático): `roscoLock()` en `server.js` y `inPlay()` en `wheel.js`.
