# Sala mexicana (sábados en Frida Kahlo): El Rosko de Frida, Festival del Despecho y La Hora de la Verdad

> Pedido de Cote, 31 dic (sin publicar todavía). Arriba va lo vigente; lo reemplazado, en «Historia» al final.

## Regla principal

- **Copias aparte; los otros juegos no cambian** (Cote, 31 dic: «es tomar la estructura de los juegos que ya hay y es
  modificarlo o sea, hacer una copia, no me vayan a cambiar los otros juegos»). El Rosko, El Festival, El objeto más extraño y
  los demás quedan exactamente igual, y sus pruebas no cambian.
- **«Tienen que ser dos juegos distintos»** (Cote, 31 dic): El Rosko de Frida y La Hora de la Verdad son juegos separados.

## Juegos de la sala mexicana (Cote, 31 dic, segunda vuelta) — vigente

- **Cinco juegos en Manual, sorteo y votación** (Cote, 31 dic: «Sí, suma los tres»): la Lotería Enchilada (el bingo), El
  objeto más extraño, El Rosko de Frida, el Festival del Despecho y La Hora de la Verdad (`drawGames()` en `server.js`: sin
  `MX_FUERA` y con `MX_GAMES`; `startGame()` prepara los tres de la sala mexicana también cuando salen en el sorteo o la
  votación). El panel (`.g-mx`), `/cc`, `pv.html` y la presentación antes de votar los muestran.
- **Fuera**: El Rosko, El Festival de Frida, ¿Quién quiere ser ganador? y Las 500 Millas no aparecen en Manual, sorteo,
  votación ni `/cc` de la sala mexicana (`MX_FUERA`). El último en pie sigue como «Juego en prueba».
- La presentación antes de votar tiene 7 láminas: reglas, los cinco juegos y «¡A votar!» (`introLast()` = 6;
  `GAME_INTRO.slides(local, true)`).
- Bingo → «Lotería Enchilada» en todo lo que se ve, estética mexicana (`public/tema-mexicana.css`), carta grande en el panel,
  QR chico, las 54 láminas, cartón 4x4 T A C O como álbum (se gira y aparece la lámina), siempre a cartón lleno y lista única de cartas:
  `docs/juegos-bingo.md` («Segunda vuelta»).
- Sin la sala mexicana, todo sigue igual (probado con capturas antes y después y con `npm test`).

## Cómo se eligen en la sala

- Al **crear la sala** se marca **«Temática mexicana»** (la misma casilla de la Lotería Enchilada: `s.tematica = 'mexicana'`).
  Sin la temática, la sala es la de siempre y estos juegos no aparecen.
- Con la temática, la pestaña **«👆 Manual»** del menú de juegos suma tres botones: **🌺 El Rosko de Frida**, **💔 Festival del
  Despecho** y **🔥 La Hora de la Verdad** (también en `/cc`). **No entran al sorteo ni a la votación del juego** (que en la
  sala mexicana son solo entre la Lotería Enchilada y El objeto más extraño; ver arriba).
- Servidor: `MX_GAMES` y `salaMx()` en `server.js`; `/api/gamedraw` entrega `mexicana: true, mx: [...]`; `/api/gamedraw/free`
  los acepta solo con la temática. En el panel: clase `g-mx` (ocultos fuera de «Manual»).
- «¿Seguro que quieres salir del juego?» los reconoce (`enCurso`: `roskofrida`, `despecho`, `verdad`).

## El Rosko de Frida

- **Las letras F-R-I-D-A** (Cote: «un rosco de 5 palabras que en el rosco se viera la palabra Frida») con su banco propio
  sobre la vida y obra de Frida Kahlo: `questions-frida.js` (una pregunta por línea: `LETRA|e/c|definición|respuesta|alt|alt`;
  `e` = empieza con, `c` = contiene). Al menos 4 por letra; solo datos verificables.
- **También cultura general de México** (Cote, 1 ene: «también quisiera que le incorporaras preguntas de cultura general de
  lo más conocido de México»): las de Frida se quedan todas y se suman preguntas de lo más conocido de México (comida,
  geografía, historia, música, tradiciones), en `RAW_MX` de `questions-frida.js` (`cat: 'mx'`; las de Frida, `cat: 'f'`), al
  menos 2 por letra (hoy 4). **Cada rueda mezcla los dos grupos**: por concursante, una y una (`pickQuestions` en `wheel.js`),
  así nadie tiene solo de Frida. La pregunta extra del desempate y la Trivia del público usan el mismo banco. Reglas de
  siempre: respuesta que de verdad empiece con o contenga la letra, única, dato cierto y conocido en Chile; sin marcas ni
  programas de TV. Prueba: `test/api/sala-mexicana.test.js`.
- **Mismo flujo que El Rosko** (Cote: «la gente se tiene que inscribir. Luego… elegimos tres participantes… También está la
  trivia»): inscripción, sorteo de 3 concursantes (el sorteo dice «El Rosko de Frida»), el juego y la Trivia para las mesas.
- **Completar las 5 no gana al tiro** (Cote, 31 dic: «la persona que responde las cinco respuestas no gana inmediatamente. Le
  da paso a la siguiente»): juegan los 3 su turno completo.
- **Gana quien tiene más correctas** (Cote: «el que hace más respuestas correctas gana»).
- **Empate: pregunta extra para cada empatado** (Cote: «si las tres personas empatan, se hace otra pregunta para cada uno»; si
  empatan dos, «Pregunta extra»), y se repite hasta que quede uno. Siguen empatados los que acertaron (si nadie acierta o
  aciertan todos, siguen todos). Sin tómbola. En el panel, la pregunta y la respuesta grandes; se responde con «✔ Correcta» y
  «✘ Incorrecta» de abajo (`xhit` / `xmiss`). En el tablero y el GC sale «Pregunta extra» con el nombre.
- Código: `w.frida` en `wheel.js` (`fridaTied`, `extraNow`, `extraPub`); `db.roskoFrida` marca el sorteo de concursantes.

## Festival del Despecho

- El Festival de siempre con la variante `despecho` (`vote.js`): se llama **«Festival del Despecho»** en todo lo que se ve.
- **Siempre «Festival del Despecho» en la sala mexicana** (Cote, 31 dic: «ES FESTIVAL DEL DESPECHO»): con la sala mexicana abierta, todo concurso de karaoke pasa a la variante `despecho` (`mxDespecho()` en `vote.js`, con `salaMx` que le pasa `server.js`), entre por donde entre (Manual, «Nuevo concurso», el panel de siempre o un enlace viejo). El cartón del GC (`cartonInfo()`) también dice «Festival del Despecho», y el de El Rosko de Frida, «El Rosko de Frida». Nunca «El Festival de Frida». Prueba: `test/api/sala-mexicana-simulada.test.js`.
- **30 canciones sugeridas, y cada persona puede escribir la suya** (Cote, 31 dic: «no borres la lista de 30 canciones.
  Queda como lista de sugerencias y se agrega que cada persona pueda escribir alguna canción»). En el celular: arriba
  «Sugerencias de despecho» (al elegir una, llena canción y artista) y abajo canción y artista para escribir, como en El
  Festival de Frida. La lista está en un solo archivo fácil de editar: `public/despecho-canciones.js` (`Canción | Artista`).
  (Historia, 31 dic: primero lista fija de 30; luego, por un rato, sin lista.)
- Lo demás, igual que El Festival (cupos, sorteo, notas del 1 al 10, resultados, ganador).

## La Hora de la Verdad

- Cote, 31 dic: «El juego de escrúpulos que se llame La Hora De La Verdad»; «la gente dice si le cree o no le cree»; «En el
  celular»; «tiene que ser con inscripción y sorteo posterior entre las personas que estén inscritas».
- Copia aparte de la estructura de El Festival: `verdad.js` (servidor), `public/verdad-ui.js` (panel, celular, tablero y GC),
  banco `questions-verdad.js` (una pregunta por línea; más de 30 dilemas picantes, para adultos y sin ser groseros).
- Pasos: 1) **inscripción** desde el celular (90 s); 2) si hay más inscritos que cupos (1 por omisión), **sorteo** con la
  tómbola en pantalla; 3) sube la persona y el animador le hace **2 o 3 preguntas** (se ven grandes en el panel, en las
  pantallas y en los celulares; «↻ Cambiar esta pregunta» toma otra del banco); 4) **votación en el celular: «Le creo» o «No
  le creo»**, sin reloj (la cierra el animador; la persona en el escenario no vota); 5) si gana «Le creo», **gana el premio**:
  confeti en el GC (`festejo`) y «📣 Para anunciar» en el panel. Si gana «No le creo», no hay premio.
- **Empate**: se vota de nuevo («🗳️ Votar de nuevo»). (Duda para Cote: otra regla de empate.)
- Escenario `verdad` (`db.verdad`; `verdadRev`/`verdadGen` en el estado de la sala; `/api/verdad`, `/api/verdad/host`,
  `/api/verdad/join`, `/api/verdad/vote`). También en `/cc` (`#/verdad`), `pv.html`, la sala simulada (`simulador-mx.js`, aparte: `simulador.js` no se toca porque es el mismo archivo del motor de `/gps`, con resumen fijo; también inscribe en el Despecho con canciones escritas) y
  los conejos de las pantallas.

## Temática en los GC y tableros de los seis juegos (31 dic)

Cote: «REVISEN TODOS LOS GC Y TABLERO DE LOS JUEGOS, QUE TENGAN TODOS LA TEMATICA». Con la clase `mx` (`tema-mexicana.css`, al final):
- **Tablero** (El objeto más extraño, Festival del Despecho y La Hora de la Verdad en `#vf`; El Rosko de Frida en `#pw`; Karaoke en `#kf`): el contenido baja para no quedar bajo el papel picado de arriba; títulos en letra de lotería en cempasúchil; el QR de arriba a la derecha (`.join-qr.tr`) también baja.
- **GC de OBS** (`#vg`, `#kg`): el zócalo en noche morada con el papel picado colgando sobre él, como en la Lotería Enchilada; lo que va encima (QR, lista, notas) sube para no quedar tapado. El Rosko de Frida en OBS: la tarjeta de la pregunta con papel picado arriba.
- **Nombres enteros** con las letras mexicanas, más anchas: La Hora de la Verdad vuelve a ajustar los nombres cuando cargan las letras; el GC del karaoke, en la sala mexicana, los achica hasta caber (`fitOneLine`).
- **Monitos de relleno** también en la pantalla del karaoke (tablero y `pv.html`), solo en la sala mexicana.

## GC de la Lotería Enchilada: igual al boceto aprobado (Cote, 1 ene) — vigente

Cote, 1 ene, sobre el boceto animado que aprobó: «Que quede igual como el que está en la pantalla.» Se rehízo con HTML y CSS
reales sobre el GC transparente de OBS (no es una imagen; el video del boceto era solo de referencia). Solo el GC de la
Lotería de la sala mexicana (clase `gc-lot` en `#gc`, `bingo-gc.js`; CSS al final de `tema-mexicana.css`); el GC del bingo
normal queda igual (capturas antes y después sin diferencias, salvo la dirección del QR de prueba).
- **La carta grande y entera** (la lámina de la última carta que salió) sobre el panel de participantes, a la derecha, con su
  borde de abajo alineado con el borde de abajo del GC (la franja).
- **Las dos láminas anteriores chiquititas**, a la izquierda de la grande, encima de la franja, en vez de los números.
- **Un destello en vez del salto a negro**: la lámina nueva se carga antes de animar y las cartas se quedan entre un aviso y
  otro (`lotKeep`), así no se recargan ni se cortan.
- **Transición entretenida**: la carta nueva cae girando, rebota y salta papel picado (34 papelitos); la anterior se achica y
  se va a quedar con las chiquititas; la más vieja se va. Mismas curvas y tiempos del boceto (clases `lot-in`, `lot-ou`,
  `lot-mv`, `lot-by`, `lot-on`, `lot-ss`; destello y papel picado a los 600 ms). También la primera carta cae así. Al abrir el
  GC a mitad de juego, después de la celebración o con una ronda nueva, las cartas quedan puestas sin animación.
- **El QR verde, más chico**, a la izquierda, arriba de las banderitas del papel picado, sin superponerse. «Escanea el código
  QR con tu celular y participa» sigue en la franja. Probado que se lee (jsQR sobre la captura).
- **El bloque de la izquierda («FIGURA · CARTÓN LLENO») cambia de color recién donde termina «Cartón lleno»**, para que
  «LOTERÍA ENCHILADA» no quede apretada; el título y la frase, del tamaño y en el lugar del boceto.
- **Participantes**: la carta tapa el panel de participantes, como en el boceto; el número de participantes queda a la vista en
  una pestaña chica pegada arriba del QR. El texto libre de abajo del GC (`gc.bottom`) no se ve en la Lotería (queda bajo la
  carta, como en el boceto).
- **«Canta y Gana» en Frida** (Cote, 1 ene: la franja debe decir «Canta y Gana», no «Tarde de juegos»): el nombre de la sala
  sale de la sala creada; el servidor le pone a la sala de Frida el nombre automático «Tarde de juegos» (`nombreSala()` en
  `server.js`, aunque se escriba «Tarde de juegos» o «Los Juegos de Frida»); un nombre escrito a mano se respeta. En el GC de
  la Lotería, ese nombre sale en el cartel del QR grande: en la sala mexicana de Frida, con el nombre automático, dice «Canta
  y Gana» (`salaLot()`). La franja de siempre dice «Lotería Enchilada».
- **El ganador**: «¡Lotería!» a pantalla completa y el cartel de abajo, igual que antes; el nombre del cartel ahora se achica
  hasta caber entero con la letra mexicana (antes, un nombre largo como «María José González» quedaba cortado).
- Prueba: `test/api/bingo-mexicano.test.js` (medidas, animaciones y tiempos del boceto, solo con `gc-lot`, y de dónde sale el
  nombre de la sala).

## Pruebas

- `test/api/sala-mexicana.test.js`: banco de Frida, el Rosko de Frida (completar no gana, más correctas, empate a tres con
  preguntas extra repetidas), El Rosko normal igual, los juegos solo en Manual y con la temática, el Festival del Despecho
  (nombre, canción escrita por cada uno) y La Hora de la Verdad (inscripción, sorteo, preguntas, votos, premio, empate);
  la sala mexicana sin El Rosko, El Festival, ¿Quién quiere ser ganador? ni Las 500 Millas (Manual, sorteo, votación y
  presentación de 4 láminas), y la sala normal con todos.

## Juntar con la Lotería Enchilada (rama `claude/sala-mexicana`)

- Las dos ramas usan la misma marca `s.tematica === 'mexicana'` y la misma casilla al crear la sala, con las mismas líneas en
  `server.js` (`startSession`) y en `views.nuevo` de `public/app.js`: al juntarlas, git las toma como un solo cambio.
- Lo único que choca es el final de `public/styles.css` (las dos ramas agregan CSS al final): se dejan los dos bloques.

## Historia

- 31 dic: el sorteo y la votación de la sala mexicana eran solo entre la Lotería Enchilada y El objeto más extraño (presentación de 4 láminas); El Rosko de Frida, el Festival del Despecho y La Hora de la Verdad, solo en Manual. Cambiado el mismo día: los cinco en todas partes.

- 31 dic (primera vuelta): en la sala mexicana seguían todos los juegos de siempre (El Rosko, El Festival, ¿Quién quiere
  ser ganador?, Las 500 Millas) en Manual, sorteo y votación. Reemplazado el mismo día (arriba).
