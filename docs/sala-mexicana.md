# Sala mexicana (sábados en Frida Kahlo): La Corona de Frida, Festival del Despecho y La Hora de la Verdad

> Pedido de Cote, 31 dic (sin publicar todavía). Arriba va lo vigente; lo reemplazado, en «Historia» al final.

## Lotería Enchilada: tablero y GC del video aprobado (Cote, 2 ene) — VIGENTE (rama `claude/lx-pantallas`, sin publicar)

Orden aprobada por Cote lámina por lámina (el video y las láminas son la referencia; «nada que no esté aquí»). Esta rama hace
solo el tablero (también `pv.html`) y el GC; la lógica (figuras, ganador a los 2 s, Manual → menú) y los dos celulares van en
`claude/lx-logica`. Todo con la clase `mx` (sala con «Temática mexicana»): hoja nueva `public/tema-mx-pantallas.css` (después de
`tema-mexicana.css`) y `public/mx-pantallas.js`; la sala normal queda igual (capturas antes y después).
- **Letra**: Anton en mayúsculas, blanco y amarillo `#ffc21a`, en vez de Rye / Alfa Slab en el tablero y el GC (variables
  `--mx-titulo`, `--mx-slab`, `--t-disp`); fucsia `#e6007e`. Sin flores, sin la red de puntos del fondo, sin monitos en la sala
  de juegos y en el tablero de la Lotería; luces de colores que se cruzan en el fondo del tablero; papel picado arriba y abajo en
  el tablero y solo arriba en el GC.
- **Sala de juegos** (lámina 1). GC (`#si.si-mx`, `bingo-gc.js`): QR sin texto con borde fucsia grueso, «Te invitamos a participar
  en la SALA DE JUEGOS» y los cinco juegos en dos líneas sin karaoke (`mxJuegosGC`), la hora real arriba a la izquierda y, 10 s de
  cada 20, «A continuación» (la programación del local; sin nada anunciado, «Karaoke · 22:00») (`mxReloj`). Tablero
  (`mxSalaTablero`, desde `views.qrFull`): «Escanea el código QR, pon tu nombre, apellido y participa», QR con borde fucsia, los
  cinco juegos parejos y abajo «N participantes conectados» (número real, cada 4 s y con cada aviso).
- **En juego** (láminas 4 a 7). GC (`#gc.mxg`): QR con borde fucsia arriba de la franja; cuadro de la figura en fucsia; antes de la
  primera carta «Escanea el código QR con tu celular y participa», con carta «Completa el cartón»; con carta la franja termina
  antes de la carta grande (nunca la tapa); las letras llenan la franja (`mxLlena`); «Lotería Enchilada» más ancha y menos alta.
  La carta entra con la animación original (espiral y estrella, `lot-in` / `lot-on`, sin cambios); bordes fucsia. Tablero
  (`#fb.mxl`, `board-full.js`): última carta grande hasta la fila de la O, las cuatro anteriores abajo junto a «Van N de 54».
- **QR en pantalla**: tablero grande, centrado; GC al 60 %, abajo al centro; título amarillo.
- **La figura**: «La figura de esta lotería», el 4x4 y el nombre, a pantalla completa en tablero y GC.
- **Ganador** (láminas 9 y 10): tablero «¡Lotería Enchilada!», nombre y cartón (sin rayos); GC en la misma franja: «Lotería
  Enchilada», el nombre y «¡Ganador! · Cartón #N · figura», con fuegos artificiales sobre la cámara y detrás del GC, a velocidad
  normal (segundos reales, `mxFuegos`). «Confirmar ganador» sigue con la chaya de siempre.
- Prueba: `test/api/lx-pantallas.test.js`.

## Elegir cómo sigue: las pantallas pasan al tiro (Cote, 1 ene) — VIGENTE (rama `claude/mx-elegir-pantalla`, sin publicar)

- Cote (llamada del 1 ene, 21:46): «si es manual, tiene que ir a la pantalla uno. Si es a sorteo, tiene que ir a la pantalla
  del sorteo. Si es a la votación, a la pantalla de la votación.» Es el momento en que termina un juego y el animador elige
  cómo sigue con «👆 Manual», «🎲 Por sorteo» o «🗳️ Por votación».
- Antes: solo cambiaba el celular del animador; el tablero, el celular del público y `pv.html` se quedaban en el ganador hasta
  el paso siguiente, y el GC pasaba solo a la sala de juegos unos 15 s después, sin relación con el botón.
- Ahora, en la sala mexicana, apenas se aprieta el botón (también si ya era la modalidad elegida) el tablero, el GC, el celular
  del público y `pv.html` pasan al tiro:
  - **Manual** → la pantalla uno: la sala de juegos con su QR para entrar (escenario `qr` con `invita`; en el GC, la franja «Te
    invitamos a jugar en la Sala de juegos»).
  - **Por sorteo** → la pantalla del sorteo de juegos antes de girar: «Sorteo del N.º juego» con los juegos que pueden salir
    (escenario `juego` con `db.gameDraw.vista`; el sorteo no se inicia: el panel sigue con «🎲 Iniciar sorteo del N.º juego» y
    después «🎰 Girar la tómbola», como siempre). El celular dice «Mira la pantalla: ya viene el sorteo del próximo juego.».
  - **Por votación** → la votación del juego, en cero, con los cinco juegos de la sala mexicana (escenario `votojuego`, fase
    `idle`); el celular dice «Cuando se abra la votación, aquí aparecerán los juegos.». Después, «📢 Iniciar instrucciones» (o
    «Iniciar votación sin instrucciones») sigue igual. En `/cc` la presentación parte sola, como siempre.
- Si esa pantalla ya está puesta (el sorteo iniciado o girando, una votación en pantalla), no se toca. Con una partida a medias
  (un juego sin terminar) el botón no saca el juego de pantalla: para eso está el aviso «¿Seguro que quieres salir del juego?»
  al elegir otro.
- Sin la temática mexicana, nada cambia (las pantallas siguen en el ganador hasta el paso siguiente).
- Dónde: `mxPantalla()` y `vistaOf()` en `/api/gamedraw/mode` (`server.js`); el panel y `/animador` avisan al servidor también
  con la misma modalidad (`data-draw-mode` en `app.js`; `A.drawMode` en `cc.html` para `/cc` y `/ca`); las pantallas leen
  `vista` en `views.juegoDraw` (`app.js`, tablero y GC) y en `sDraw` (`pv.html`). Sin cambios de diseño ni colores.
- Prueba: `test/api/mx-elegir-pantalla.test.js` (con navegador: los botones de la plataforma, `/animador` y `/cc`).

## Mínimo 2 participantes (Cote, 2 ene) — VIGENTE (rama `claude/minimo-dos`, sin publicar)

- Cote: «no tiene sentido hacer una competencia con una sola persona cuando es una competencia de varias personas»; «O sea,
  si es multijugador, no puede ser monojugador»; «No es que no se pueda jugar, sino que no se puede avanzar nomás».
- **Festival del Despecho y El objeto más extraño**: con 1 inscrito no avanzan (ni suben al escenario ni pasan a los
  resultados); ya no gana solo. Ver `docs/festival-objeto.md` («Mínimo 2 participantes»).
- **La Hora de la Verdad**: con 1 inscrita no parte (no se borra: solo no avanza). Con la inscripción ya hecha, el panel (y
  `/animador` y `/cc`) muestra los tres botones con «⚠️ Falta al menos 1 persona más para empezar (hay 1)», «🎲 Nuevo sorteo»
  (reabre la inscripción), «📱 Inscribir a alguien con QR» (llave `verdad`) y el verde «▶ Comenzar el juego con los que hay»
  gris, con «se necesitan al menos 2 participantes». Si alguien entró con el QR sin abrir la inscripción: el verde «📲 Reabrir
  inscripciones» y el recuadro con el QR. El servidor responde 409 a `present`; los cupos van de 2 a 10 (antes de 1). Durante el juego nadie sale (solo se quita gente en
  la inscripción), así que no puede quedar 1 a medio juego.
- **La Corona de Frida** (Cote, 2 ene, a «El Rosko y La Corona todavía parten con una persona. ¿Les ponemos el mismo mínimo de
  dos?»: «Sí, a los dos»): con 1 no se carga (409) y el panel muestra los tres botones con «Comenzar» gris y «Falta al menos 1
  persona más para empezar (hay 1)», como El Rosko. Ver `docs/rosko.md` («Mínimo 2 participantes en El Rosko y La Corona»).
- Prueba: `test/api/minimo-dos.test.js` y `test/api/sala-mexicana.test.js`.
## Revisión 3 (3 ene) — VIGENTE (rama `claude/revision-3`, sin publicar)

Una tercera revisión jugó la sala mexicana sobre 6325b94f con celulares simulados (tablero, GC sobre la cámara, celular del
animador y plataforma) y encontró los puntos B a J. Sigue la regla de Cote para el GC (1 ene): «ya no más sobre las cabezas… si
tengo una cámara mostrando personas, no le podéis poner un nombre encima». Lo arreglado (prueba: `test/api/revision-3.test.js`;
capturas antes y después de cada punto):
- **B. La Corona, empate con «Pregunta extra»**: el GC mantiene la corona y el QR chico, con los tres nombres abajo en su fila de
  siempre (antes, sin la corona, la fila de nombres subía sobre la gente y quedaba bajo la pregunta). La pregunta extra va en el
  cuadro de la pregunta, a la izquierda (`crown` en `coronaHTML`, `wheel-ui.js`, cuenta también `st.extra`).
- **C. Lotería, panel del animador y plataforma**: con un ganador nuevo, el aviso «¡HAY UN GANADOR!» y el nombre quedan enteros a la
  vista, justo bajo «⋯ Opciones» (antes subía de más y «Opciones» tapaba el nombre). `verGanador()` en `app.js` se acomoda a los
  60 ms, 600 ms y 1,4 s, por si lo de arriba cambia de alto mientras la pantalla se termina de armar.
- **D. El aviso de KRB Kids nunca tapa**: ahora también cuentan los textos puestos con CSS (el «Van » de «Van 26 de 54» en el
  tablero de la Lotería, que tapaba) y el borde de los recuadros: el aviso puede ir sobre el fondo vacío de un recuadro solo si
  queda entero adentro. Si no hay lugar libre, esa vez no sale (como antes). Ver `docs/reglas-generales.md`.
- **E. GC Light (karaoke) con QR GRANDE y con CARTELERA**: ya no van en un cuadro negro al centro, sobre la gente y bajo los
  logos; van abajo, en la franja: el QR blanco abajo a la izquierda y, a su lado, los próximos en cantar (en dos columnas, nombres
  enteros) o el juego en curso; la cartelera de la semana, una banda abajo con los días en columnas (`tema-light.css`, al final).
  Vale para el GC Light de todos los locales (es el mismo GC).
- **F. QR grande de la Sala de juegos en el GC**: «KRB Stage» va chico arriba de «SALA DE JUEGOS» (antes «KRB Stage · Sala de
  juegos» se partía en «· SALA DE», con el punto suelto); en la sala mexicana, el cartel parte bajo los logos (ya no se montan
  sobre el papel picado), un poco más bajo, con los juegos a la izquierda (`bingo-gc.js` y el final de `styles.css`).
- **G. La Corona, tablero**: cuando vuelve la Sala de juegos con su QR grande, el QR chico de la esquina se esconde: queda uno solo
  (`body.pw-sala`, que pone `wheel-ui.js`; vale también para El Rosko).
- **H. Papelitos con el ganador en el tablero** de la Lotería, El objeto, el Festival del Despecho y La Hora de la Verdad, como en
  La Corona (el diseño nuevo los escondía en esas pantallas; en La Hora de la Verdad no había). Solo con la sala mexicana
  (`tema-mexicana.css`, al final; `verdad-ui.js`). El confeti del GC (`festejo()`) ya caía en todos.
- **I. Los monitos y conejos nunca tapan el nombre del ganador**: con monitos en pantalla, cada cambio se revisa antes de dibujarse
  (no 120 ms después), lo que entra con una animación (la tarjeta del ganador parte transparente y chica y crece) cuenta desde el
  primer cuadro con su tamaño entero, y si algo queda encima se van al tiro, sin desvanecerse (`conejos.js`; antes, al salir el
  ganador de La Corona, los monitos del tercer lugar tapaban un instante las puntas del nombre).
- **J. Las 500 Millas con menos de 5 pilotos**: en la primera carrera que se corre (con 2 o 3 pilotos es la final; con 4, la
  carrera 2) la franja ya no dice «¡Largan en el orden en que llegaron!» (no hay llegada anterior): dice «¡Cada uno ya tiene su
  equipo: mira tu celular!», como la 1.ª carrera con 5; y «quedó fuera» solo desde la segunda que se corre (`sayOf` en
  `carrera-ui.js` compara con `st.first`, como ya lo hacía el servidor).
- Sin cambios (a propósito): el ganador grande al centro del GC en El Rosko normal; el aviso de KRB Kids cuando no hay lugar libre
  (no sale); el empate del público y los sonidos de llegada y podio de Las 500 Millas; la llave y el QR del animador, el mínimo de
  dos, `vote.js` y `verdad.js` (los trabaja otra rama); ninguna regla de juego.

## Revisión 2, etapa por etapa (2 ene) — VIGENTE (rama `claude/revision-2`, sin publicar)

Una segunda revisión jugó todo con `main` 34c916f2 (la sala mexicana, El Rosko y Las 500 Millas, en el tablero, el GC sobre la
cámara, el celular del animador y el del público) y encontró 20 puntos. Regla de Cote para el GC (1 ene): «ya no más sobre las
cabezas… si tengo una cámara mostrando personas, no le podéis poner un nombre encima»: en el GC, nombres y ganadores van abajo,
en la franja; arriba y al medio, libre. Lo arreglado (prueba: `test/api/revision-2.test.js`; capturas antes y después):
- **Ganadores en la franja del GC**, nunca la tarjeta grande al centro: la Lotería (directo al cartel de abajo, «¡Lotería! ·
  Ganador», con el nombre entero; `bingo-gc.js`), El objeto y el Festival del Despecho (la franja «Ganó» con el 1.º; `vote-ui.js`,
  solo con `html.mx`) y La Corona (el cartel de abajo con la corona junto al nombre; `wheel-ui.js`). El confeti del GC cae igual
  por toda la pantalla; el tablero sigue con el ganador en grande. El Rosko normal no cambia (no se pidió).
- **Nombres enteros en el GC**: los inscritos en columnas ya no pisan el número de la columna de al lado (cada columna con su
  parte del ancho y el nombre que no cabe se achica; `tema-juegos.css`, `fitGC`); la tómbola de pilotos de Las 500 Millas, ver
  `docs/gran-premio.md`. La gran final de El objeto con dos nombres largos (votación abierta y cerrada) se midió entera a 1920x1080
  y 1280x720; el ganador largo, ahora en la franja, se achica hasta caber.
- **«Canta y Gana» también en el QR grande del tablero** (antes «Tarde de juegos» en el tablero y «Canta y Gana» en el GC;
  `window.salaLot` en `bingo-gc.js`, lo usa `board-full.js`). `pv.html` no muestra el nombre en ese cartel.
- **La Hora de la Verdad: el QR en el GC** durante la inscripción (y en la pregunta y el ganador), como en El objeto y el
  Festival; no mientras la fila de nombres de la votación va sobre la franja.
- **«Por votación» con los dibujos propios**: la Lotería con su cartón T A C O, las fichas y una lámina que cae («¡Lotería!»);
  La Corona con su corona de flores y F R I D A en pantallitas fucsia (antes un bingo de 5x5 con «N 42» y un rosko de la A a la
  M). `art` en las láminas de `gameintro.js` (tablero, GC, celular y `pv.html`).
- **Panel de la Lotería**: «📢 Instrucciones · Lotería Enchilada» desde el primer momento (antes, hasta que llegaba el estado,
  «Instrucciones · Bingo», y el aviso del animador alcanzaba a tomarlo así); el botón verde dice **«🃏 Sacar carta»** (antes
  «Generar un número»; también en `/cc`); con un ganador nuevo, «¡HAY UN GANADOR!» sube a la vista (quedaba bajo el botón fijo).
- **Números del sorteo fijos** (El objeto y el Despecho): cada uno queda con el número con que salió en la tómbola, que es también
  el orden en que pasa al escenario, y ya no cambia (antes salía 1, 2, 3 en la tómbola y después cada uno tenía el número de su
  inscripción entre los que quedaron). Ver `docs/festival-objeto.md`.
- *(El punto 12, «con 1 inscrito gana», se cambió: ver «Mínimo 2 participantes», arriba, y «Historia».)*
- **KRB Kids nunca tapa**: si en ninguna parte cabe sin tapar textos, imágenes o QR, esa vez no sale (prueba de nuevo en 30 s); si
  mientras está a la vista algo queda debajo (la pantalla cambió), se va al tiro; en la sala mexicana, bajo el papel picado.
- **Nada bajo el QR de la esquina** (tablero de La Corona): el cuadro del ganador deja libre el ancho del QR a los dos lados (el
  nombre se achica si hace falta) y la tabla final de la Trivia se corre a la izquierda del QR, entre el papel picado y los logos
  de abajo, con el título en una línea (antes el QR se montaba sobre la esquina del cuadro). En el QR grande de la Lotería los logos no tocaban el cuadro
  (medido a 1920x1080 y 1280x720); con la cartelera sin show no hay cuadro.
- **Motivos mexicanos donde seguía negro**: el ganador de El objeto, el Despecho y La Hora de la Verdad en el tablero, las
  tarjetas del GC sobre la franja (los elegidos del sorteo, las 5 notas, el empate), la cortina al cargar un juego (franjas en
  noche morada y fucsia, con la misma transparencia), el karaoke del tablero, la tabla de la Trivia de La Corona y el recuadro
  del dibujo antes de votar.
- **«¡LOTERÍA!» al centro en el tablero** (con la letra de lotería no cabía y se corría a la derecha; `min(30vh, 13.6vw)`).
- **Las notas del público en el GC**: «Notas en pantalla ⏱ 0:08» que baja hasta 0 (antes «NOTAS 8 S», que parecía una nota);
  el servidor manda `sampleUntil`.
- **La Lotería en un celular de 360x740 entera**, sin bajar (las casillas se medían sin contar los 48 px de abajo).
- **Sonidos nuevos** (hechos con `sfx`, en el tablero y en el GC una vez cada uno, nada con `?mudo=1`): «abre» al abrir las
  inscripciones (El objeto, el Despecho, La Corona, El Rosko, La Hora de la Verdad y Las 500 Millas); en La Corona y El Rosko el
  reloj suave de la inscripción, las bocinas al agotarse y «cierra» si el animador la cierra antes (Las 500 Millas, «cierra» al
  cerrarla); «entrada» al «Iniciar participante»; «resultados» (timbales) con «Ya vienen los resultados» y al desplegar el ranking
  de la Trivia; el tic-tac de los 30 s de la votación del juego con la campanita al final; «ta-dá» al confirmar el ganador de la
  Lotería. No se tocó el sonido de la llegada ni del podio de Las 500 Millas.
- **Preguntas para Cote** (se eligió lo mínimo): con el número fijo del sorteo, el orden del escenario pasa a ser el de la
  tómbola; con 1 inscrito, no avanza (mínimo 2, Cote, 2 ene; en la revisión 2 ganaba sin otra votación); el aviso de KRB Kids se salta cuando no hay lugar libre.

## Revisión de la noche, etapa por etapa (Cote, 2 ene) — VIGENTE (rama `claude/revision-noche`, sin publicar)

Cote: «Una vez que se publique todo, debes hacer una revision, etapa por etapa tanto en el tablero, como en el gc, celular del
animador y celular del publico…. Todo debe tener coherencia… ponle sonidos a lo que creas que falte» y «Corrije errores de diseño,
porte de palabras». Recorrido con la sala simulada (temática mexicana, Frida) y las cuatro pantallas a la vez (más `/cc`): los seis
juegos de la sala mexicana, El Rosko y Las 500 Millas. Solo arreglos, coherencia y sonidos; nada de diseño nuevo.
- **Tómbola de los inscritos en el GC, abajo** (como el tequilazo y los concursantes: «ya no más sobre las cabezas»): La Corona,
  El Rosko, El objeto, el Festival, La Hora de la Verdad y Las 500 Millas. En el GC va en el lugar de la franja (`window.vrAbajo`
  en `vote-ui.js`), con el título arriba y los nombres en una fila, enteros (se achican). El tablero sigue con la tarjeta al centro.
- **Inscritos en el GC en dos columnas desde 5** (solo los nombres), para que la lista quede baja, sobre la franja.
- **Al terminar, el GC pasa a la sala de juegos** también en El objeto, el Festival y La Hora de la Verdad (15 s después del
  ganador; si hay tequilazo, cuando termina de mostrarse).
- **La Corona en el celular del animador**: las cuatro alternativas a la vista sobre los botones de abajo (nombre y pregunta más
  compactos, sin repetir la respuesta: la correcta ya va con borde verde). Arriba de la pregunta decía «undefined · Fácil»: ahora
  «Vida y obra de Frida Kahlo» o «Cultura de México».
- **Letras**: el aviso «Se le acabó el tiempo a…» del tablero de El Rosko, más grande; la pregunta de La Hora de la Verdad en el GC,
  en hasta dos líneas a 3 vh (antes unos 20 px); la gran final del tablero (El objeto y el Festival) con los dos nombres enteros
  (antes cortados a los lados); la gran final del GC medida contra la franja; el ganador del tequilazo en el GC con «Votó en las N
  votaciones» entero; el título del juego en el celular del animador ya no queda bajo «⋯ Opciones».
- **La figura de la Lotería no tapa el juego**: si sale una carta mientras se ve «La figura de esta lotería», la figura se va (en
  el GC esperaba a la cortina y tapaba la carta que caía).
- **El ganador grande de El Rosko y La Corona en el GC** (6 s): sin los logos de arriba encima de la tarjeta.
- **Las 500 Millas**: la tarjeta del ganador del público en el GC iba fija abajo, debajo de la pista (nombre cortado); ahora va
  abajo y al centro del recuadro de la cámara, como las otras franjas.
- **Sonidos nuevos** (sistema `sfx`, en el tablero y en el GC, una vez por pantalla, nada con `?mudo=1`): La Corona, el fallo y el
  «pasa» también en el GC y un «ta-dá» al completar las cinco letras; la Lotería, la moneda con cada carta en el tablero (el GC ya
  tiene la suya) y la fanfarria al salir «¡Lotería!»; El objeto y el Festival, la campanita al cerrar antes la inscripción o la
  votación y al terminar la canción; La Hora de la Verdad, el reloj suave de la inscripción, la campanita de cada pregunta y un golpe
  al abrir la votación y en el empate.
- Prueba: `test/api/revision-noche.test.js` (con navegador: la tómbola del GC abajo y la del tablero al centro).

## Revisión en vivo sobre la cámara (Cote, 2 ene) — VIGENTE (rama `claude/mx-inicio-corona`)

1. **Inicio del GC con la sala mexicana** (Cote: «¿Y no debería ya estar así?»; «Sí, pues se supone que eso es lo que te había
   pedido hace rato»): la franja «Te invitamos a jugar en la Sala de juegos» (`views.salaInvita`, `bingo-gc.js`) muestra los seis
   juegos de la sala mexicana (Lotería Enchilada, El objeto más extraño, La Corona de Frida, Festival del Despecho, La Hora de la
   Verdad, Karaoke), con papel picado, noche morada y letra de lotería, y el título entero (se achica si no cabe). Causa: la lista se
   dibujaba una sola vez y el aviso de la sala mexicana llegaba después. Ahora `marcaMx()` avisa a las pantallas ya dibujadas (evento
   `mx`), la invitación mira la sala abierta al dibujarse y con cada aviso, y vuelve a ajustar el título cuando cargan las letras.
2. **Motivos en todas las pantallas**: también el sorteo y la votación del próximo juego (GC y tablero: noche morada con papel
   picado, antes en negro) y las tarjetas del celular (noche morada, antes casi negras).
3. **La corona en la inscripción** (Cote: «Donde dice, ¿quieres jugar la corona de Frida? Tiene que aparecer una corona de Frida,
   pues.» «Hablo del GC, hablo de la pantalla, hablo del celular.»): la corona de flores con F R I D A en pantallitas fucsia
   (`window.coronaMini()` en `app.js`) a la izquierda de la tarjeta de inscripción en el GC y el tablero, y arriba en el celular.
4. **Concursantes abajo, nunca sobre las cabezas** (Cote: «Los concursantes tienen que aparecer sobre el GC.» «Ya no más sobre las
   cabezas, pues.» «ponéis los tres, uno al lado del otro, y se van achicando a medida que son muy largos.» «Ordenado, siempre
   ordenado.»): en el sorteo de concursantes del GC, los tres sorteados en una fila justo encima del papel picado de la tarjeta de
   abajo (`filaFrida` en `raffle-ui.js`); en el juego, los tres en una fila abajo, a la derecha del QR chico, y con la corona fuera
   de pantalla, justo sobre las banderitas del GC de abajo. El nombre se achica si es largo, nunca «…». (El Rosko normal sigue con
   el marcador arriba a la izquierda: Cote no lo pidió.)
5. **La corona mucho más grande** (Cote: «La corona de Frida tiene que ser mucho más grande. En el juego me refiero.»): 1,2 veces
   (937×943 en el lienzo de 1920×1080, casi todo el alto); el título pasa arriba a la izquierda, la pregunta debajo y las
   alternativas (y «PASA») a la derecha, una bajo la otra. Igual en el tablero.
6. **Aviso al acabarse el tiempo**, en La Corona y en El Rosko (Cote: «no tiene que decir turno de Macarena Hernández
   inmediatamente. Tiene que decir, se le acabó el tiempo a Juanito, completó tantas positivas, tantas negativas.» «Felicitaciones.
   Y cambia a los 3 segundos»; «Eso mismo tiene que pasar en el rosco real.»): 3 s con «Se le acabó el tiempo a <nombre>», correctas,
   incorrectas y «¡Felicitaciones!» (GC: en el GC de abajo; tablero: a la derecha de la corona o en lugar de la pregunta); mientras
   tanto «Iniciar pregunta» espera (`w.aviso`, `AVISO_MS` en `wheel.js`). Si era el último, después sigue lo de siempre.
7. **Completar las cinco** (Cote: «tienes que hacer una celebración, tirar papelitos… Completó la corona de Frida.» «Y luego,
   felicitaciones… El turno de María José López.»): 4 s con papelitos y «¡<nombre> completó La Corona de Frida!» (no gana al tiro).
8. **Tercero y luego el ganador** (Cote: «No, tercero y luego el ganador.»): al terminar, primero el tercer lugar 6 s (correctas,
   incorrectas y tiempo guardado) y después el ganador con festejo, solos por tiempo (el ganador de La Corona nunca tuvo botón).
9. **Control del animador, ranking corto** (Cote: «Haz una lista más simple.» «El nombre en una línea, que se vean los botones para
   seguir en la misma pantalla.» «Que salgan los tres primeros y listo nomás.»): solo en La Corona, los 3 primeros, cada nombre en
   una línea, sin el aviso que tapa en `/animador`; el GC y el tablero no cambian.
10. **Corona en el ganador** (Cote: «Cuando salga el ganador de la corona, haya una corona en el GC»): sobre el nombre en la tarjeta
    grande y a su izquierda en el cartel de abajo.
11. **Sin «Premio mayor» al final** (Cote: «ya no es necesario que salga para anunciar premio mayor, porque ya a esa altura ya dimos
    los ganadores»): en La Corona, el cuadro se va al pasar a los resultados del público y al ranking (El Rosko igual).
12. **Lotería: QR fucsia** (Cote: «el QR debería ser color fucsia, man»): el recuadro del QR del GC en #e4007c (se lee: jsQR).
13. **Lotería: sonido de la carta que cae** (Cote: «como va girando, como algo girando»; «cuando cae, que suena como una moneda de
    Mario Bros»): un remolino mientras cae y una moneda (988 y 1319 Hz, onda cuadrada) al aterrizar, hechos con `sfx`; solo en el GC.
14. **«(tirar chaya)»** (Cote: «debajo del botón, por entre paréntesis, tirar chaya. Tanto en el rosco como en la corona de Frida.»):
    bajo «✔ Confirmar ganador» de la Lotería y bajo «🏆 Revelar al gran ganador» (el premio del público) de El Rosko y La Corona;
    el ganador del juego sale solo, sin botón.
15. **Lotería sin «cartón completo» al final** y 20. **sin la cortina de KRB Stage antes del ganador** (Cote: «Sin cartón completo
    al final»; «que no aparezca KRB Stage encima, por favor. Nunca.»): ver `docs/gc-y-obs.md`.
16. **Al terminar un juego, el GC pasa a la sala de juegos** (Cote: «Y al terminar un juego, tiene que mantenerse el GC y cambiar a
    la sala de juegos.»): Lotería/bingo (15 s después de confirmar) y El Rosko/La Corona (después del ganador del público) ponen la
    franja de la invitación en vez de dejar el GC en blanco (`window.gcSalaFin`).
18. **Gran final de El objeto más extraño y del Festival** (Cote: «Ojo en el GC al momento de hacer el desempate entre el primero y
    segundo»): cada nombre en una línea y la letra se achica hasta que los dos nombres y la frase quepan en la franja (`fitDuel`).
19. **«Festival del Despecho» grande** en la pestaña fucsia del GC (Cote: «tiene que ser más grande en el GC»); el estado, más chico.
17. **El objeto más extraño, tablero con los sorteados** (Cote: «Y ya los participantes están al lado derecho. Entonces, a este lado
    tiene que salir el objeto más extraño o algo. No sé, po, una compilación de imágenes locas.»; aprobado para publicar: «Publica las
    dos»): a la izquierda, un collage animado de objetos locos (láminas de la Lotería Enchilada que son objetos: la chancla, la piñata,
    la máscara, el molcajete, el cántaro, el trompo del pastor, la calavera y la torta, y dos monitos de relleno), cada uno inclinado,
    entra con un salto y después flota; arriba «¡Ellos participan!» y abajo «Prepárense para mostrar su objeto», enteros. La lista y el
    QR de la derecha quedan igual. Solo en la sala mexicana (`collageHTML` en `vote-ui.js`).
- Pruebas: `test/api/corona-frida.test.js` (avisos, 3 s, tercer lugar, paneles) y `test/api/sala-mexicana-2ene.test.js`.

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

- Cote: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar el juego así nomás.» Para todos los juegos con inscripción («Para todos»). En la sala mexicana: La Corona de Frida (como El Rosko), el Festival del Despecho (como El Festival, con su propia llave `despecho`) y La Hora de la Verdad (nueva llave `verdad`: quien entra con el QR queda inscrito y dentro, sin sorteo; el verde sube al primero). Texto completo, palabras de Cote y detalle en `docs/animador.md`.

## La Corona de Frida (Cote, 1 ene) — VIGENTE (rama `claude/corona-de-frida`, sin publicar)

- **Nombre** (Cote, 1 ene: «Ojo que me metí al rosco y todavía se llama el rosco, po. Se llama la corona de Frida.»): el juego
  que era «El Rosko de Frida» se llama **«La Corona de Frida»** (en mayúsculas donde el diseño pone mayúsculas: «LA CORONA DE
  FRIDA») en todo lo que se ve de la sala mexicana: menú de juegos del panel y de `/cc`, tablero, GC, `pv.html`, celular,
  sorteo y votación del juego, «📢 Instrucciones», «📣 Para anunciar», `gameintro.js`, el ganador y los textos del sorteo
  («¿Quién jugará La Corona de Frida?», «¡A jugar La Corona de Frida!», «¿Quieres jugar La Corona de Frida?»). Su Trivia del
  público es la **«Trivia de la Corona»**. El botón del panel y de `/cc` es **«📺 Poner corona en pantalla»**. En las salas
  normales nada cambia: sigue «El Rosko». El id interno sigue `roskofrida` (y `w.frida` en `wheel.js`). Nombre: `FRIDA.NAME`
  en `questions-frida.js`; en las pantallas, `nm(st)` en `wheel-ui.js` (`window.roskoNm`).
- **Diseño nuevo del GC y del tablero, aprobado por Cote** (boceto de 1920×1080, medidas exactas; `#corona` en `wheel-ui.js`,
  CSS al final de `tema-mexicana.css`):
  1. Círculo de flores reales (`public/img/corona-frida.webp`, el recorte de la corona, 900 px, liviano) con las letras
     F-R-I-D-A en pantallitas redondas: fucsia con letra amarilla; verde si es correcta, roja si es incorrecta; la letra en turno,
     más grande y con borde amarillo.
  2. La pregunta a la izquierda (caja con papel picado arriba, la letra grande y «EMPIEZA CON I» o «CONTIENE LA I»); el lado
     derecho queda libre para el animador. Si la pregunta es larga, se achica la letra.
  3. QR chico abajo a la izquierda, con «Escanea el código QR con tu celular».
  4. Abajo, las cuatro alternativas en una línea, con «ALTERNATIVAS» encima (A, B, C, D). Los celulares (Trivia de la Corona)
     también tienen cuatro.
  5. Toda alternativa calza con la letra: si la pregunta dice «empieza», las cuatro empiezan con la letra; si dice «contiene»,
     las cuatro la contienen. Falsas creíbles pero claramente incorrectas (`questions-frida.js`: 46 preguntas, 3 falsas cada una).
  6. **Un minuto por participante** (`CORONA_SECONDS`; El Rosko sigue con 2). Los últimos 30 s (no 60) ya no dejan desplegar
     el ranking: la misma proporción que en El Rosko (`late()`).
  7. **Empate en correctas: gana quien guardó más tiempo** (en segundos enteros, como se ve en el marcador; `winner.byTime`).
     Si empatan también en tiempo, Cote no lo ha decidido: queda la pregunta extra de antes.
  8. Los participantes con los colores de la bandera de México, el rojo cambiado por fucsia: verde, crema y fucsia. El del turno,
     más grande y con borde amarillo.
  9. **La respuesta no se muestra**: la alternativa elegida se pone verde con ✔ o roja con ✘. En el panel (plataforma y `/cc`)
     están las cuatro alternativas (la correcta con borde verde): el animador toca la que eligió el concursante. «✔ Correcta» y
     «✘ Incorrecta» siguen abajo (con «Incorrecta» sin tocar alternativa, solo la letra se pone roja). Con «Correcta» el reloj se
     detiene 3 s mientras se ve la alternativa en verde y sigue solo con la letra siguiente (así el concursante no pierde tiempo);
     «Iniciar pregunta» lo adelanta (`w.result`, `CORONA_RESULT_MS`).
  10. Con «Pasa»: siguen las alternativas un momento y luego «PASA» grande en fucsia; después quedan solo el marcador y los logos
      (y abajo el GC con lo que estamos jugando, ver abajo).
  11. Título arriba «LA CORONA DE FRIDA», amarillo con sombra.
  12. Márgenes en espejo: 48 px desde todos los bordes, logos incluidos.
  - En OBS el fondo es transparente; en el tablero, el del tablero mexicano (la corona queda siempre a la vista, con el QR).
  - **Créditos de las fotos de las flores**: `public/creditos-corona.txt` (en el sitio: `/creditos-corona.txt`), con el enlace y
    la licencia de cada foto; ninguna es CC BY-SA. No van en el GC.
- **GC abajo cuando la corona no está en pantalla** (Cote, 1 ene: «Entre medio del rosco, tanto del rosco de Frida como la
  corona de Frida, cuando no esté el rosco en pantalla, que en ese caso habría que poner corona en pantalla, tiene que ir siempre
  el GC. Abajo. Con lo que estamos jugando.»): el zócalo de abajo con «Estamos jugando · La Corona de Frida», el turno, la letra y
  el reloj (`barHTML` en `wheel-ui.js`). Igual en El Rosko normal (`docs/rosko.md`).
- **Los motivos todo el tiempo** (Cote, 1 ene: «Y tiene que tener los motivos todo el tiempo. Todos los GC. Se supone que eso ya
  lo habían revisado, ¿no?»): el sorteo de concursantes en el GC y el tablero (título con letra de lotería, tarjeta en noche
  morada con papel picado, etiquetas magenta; en el tablero el título ya no queda cortado bajo el papel picado), la tómbola entre
  los inscritos (`#vroll`), el ganador, el ranking y la Trivia de la Corona, y en los otros juegos el recuadro grande del
  tablero (`#vf .vf-main`) y la etiqueta del zócalo del GC (que cortaba «INSCRIPCIONES ABIERTAS»). Los monitos de relleno ya no
  montan sobre la tarjeta del sorteo (`conejos.js` cuenta los recuadros pintados con `::before`). En el GC del sorteo, los
  sorteados de la derecha bajan para no quedar sobre los logos, y la frase grande se achica si no cabe a la izquierda del QR.
- Pruebas: `test/api/corona-frida.test.js` (nombre, botón, cuatro alternativas con la letra, un minuto, alternativa verde o roja
  sin mostrar la respuesta, «Pasa», reloj que sigue solo, empate por tiempo, GC abajo) y `test/api/sala-mexicana*.test.js`.

## Decoración de flores de Frida (Cote, 1 ene) — rama `claude/decoracion-frida`, sin publicar (Cote la ve primero)

- Pedido de Cote: «agrega decoración frida… usar flores». Se le preguntó si publicar o mostrar antes: «Muéstramela antes».
- **Solo en la sala mexicana** (clase `mx`); los juegos y salas normales no cambian. **Material**: las mismas fotos reales de la
  corona aprobada, sin fotos nuevas (créditos en `public/creditos-corona.txt`). Cada pieza es un **esquinero**: el trozo del anillo
  de la corona que queda en una esquina cuando dos bordes de la pantalla lo cortan, así no se ve ningún corte (o, en el animador,
  el casquete de abajo del anillo, que cuelga del borde de arriba). Cuatro imágenes webp de 3 a 12 KB en `public/img/flores/`,
  una distinta por pantalla; en cada pantalla, dos iguales en espejo o una al centro. Quietas (sin animación).
- **Dónde va** (elemento `#mx-flores` en `index.html`; CSS al final de `tema-mexicana.css`):
  - **Tablero**: arriba a la izquierda y a la derecha, en las puntas del papel picado (los títulos empiezan más abajo).
  - **GC de OBS**: abajo a la izquierda y a la derecha, **detrás** de la franja: asoman por los márgenes, a los lados y abajo; la
    parte alta y media queda libre para la cámara, y la franja, el QR y los logos van encima (nunca tapa nada).
  - **Celular del público**: arriba, en las dos puntas del papel picado (se van con la página al bajar).
  - **Celular del animador**: una guirnalda corta al centro, arriba, en una franja propia de 24 px (el panel baja eso), entre
    «← Juegos» y «⋯ Opciones».
  - **Con La Corona en pantalla** (GC y tablero) no van: la corona ya es de flores.
- Prueba: `test/api/decoracion-frida.test.js`.

## Regla principal

- **Copias aparte; los otros juegos no cambian** (Cote, 31 dic: «es tomar la estructura de los juegos que ya hay y es
  modificarlo o sea, hacer una copia, no me vayan a cambiar los otros juegos»). El Rosko, El Festival, El objeto más extraño y
  los demás quedan exactamente igual, y sus pruebas no cambian.
- **«Tienen que ser dos juegos distintos»** (Cote, 31 dic): La Corona de Frida y La Hora de la Verdad son juegos separados.

## Juegos de la sala mexicana (Cote, 31 dic, segunda vuelta) — vigente

- **Cinco juegos en Manual, sorteo y votación** (Cote, 31 dic: «Sí, suma los tres»): la Lotería Enchilada (el bingo), El
  objeto más extraño, La Corona de Frida, el Festival del Despecho y La Hora de la Verdad (`drawGames()` en `server.js`: sin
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
- Con la temática, la pestaña **«👆 Manual»** del menú de juegos suma tres botones: **🌺 La Corona de Frida**, **💔 Festival del
  Despecho** y **🔥 La Hora de la Verdad** (también en `/cc`). **No entran al sorteo ni a la votación del juego** (que en la
  sala mexicana son solo entre la Lotería Enchilada y El objeto más extraño; ver arriba).
- Servidor: `MX_GAMES` y `salaMx()` en `server.js`; `/api/gamedraw` entrega `mexicana: true, mx: [...]`; `/api/gamedraw/free`
  los acepta solo con la temática. En el panel: clase `g-mx` (ocultos fuera de «Manual»).
- «¿Seguro que quieres salir del juego?» los reconoce (`enCurso`: `roskofrida`, `despecho`, `verdad`).

## La Corona de Frida (antes «El Rosko de Frida»): reglas de juego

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
  trivia»): inscripción, sorteo de 3 concursantes (el sorteo dice «La Corona de Frida»), el juego y la Trivia para las mesas.
- **Completar las 5 no gana al tiro** (Cote, 31 dic: «la persona que responde las cinco respuestas no gana inmediatamente. Le
  da paso a la siguiente»): juegan los 3 su turno completo.
- **Gana quien tiene más correctas** (Cote: «el que hace más respuestas correctas gana»).
- **Empate: pregunta extra para cada empatado** (desde el 1 ene, solo si empatan también en tiempo: ver arriba; Cote: «si las tres personas empatan, se hace otra pregunta para cada uno»; si
  empatan dos, «Pregunta extra»), y se repite hasta que quede uno. Siguen empatados los que acertaron (si nadie acierta o
  aciertan todos, siguen todos). Sin tómbola. En el panel, la pregunta y la respuesta grandes; se responde con «✔ Correcta» y
  «✘ Incorrecta» de abajo (`xhit` / `xmiss`). En el tablero y el GC sale «Pregunta extra» con el nombre.
- Código: `w.frida` en `wheel.js` (`fridaTied`, `extraNow`, `extraPub`); `db.roskoFrida` marca el sorteo de concursantes.

## Festival del Despecho

- El Festival de siempre con la variante `despecho` (`vote.js`): se llama **«Festival del Despecho»** en todo lo que se ve.
- **Siempre «Festival del Despecho» en la sala mexicana** (Cote, 31 dic: «ES FESTIVAL DEL DESPECHO»): con la sala mexicana abierta, todo concurso de karaoke pasa a la variante `despecho` (`mxDespecho()` en `vote.js`, con `salaMx` que le pasa `server.js`), entre por donde entre (Manual, «Nuevo concurso», el panel de siempre o un enlace viejo). El cartón del GC (`cartonInfo()`) también dice «Festival del Despecho», y el de La Corona de Frida, «La Corona de Frida». Nunca «El Festival de Frida». Prueba: `test/api/sala-mexicana-simulada.test.js`.
- **30 canciones sugeridas, y cada persona puede escribir la suya** (Cote, 31 dic: «no borres la lista de 30 canciones.
  Queda como lista de sugerencias y se agrega que cada persona pueda escribir alguna canción»). En el celular: arriba
  «Sugerencias de despecho» (al elegir una, llena canción y artista) y abajo canción y artista para escribir, como en El
  Festival de Frida. La lista está en un solo archivo fácil de editar: `public/despecho-canciones.js` (`Canción | Artista`).
  (Historia, 31 dic: primero lista fija de 30; luego, por un rato, sin lista.)
- Lo demás, igual que El Festival (cupos, sorteo, notas del 1 al 10, resultados, ganador).

## La Hora de la Verdad

### Una pregunta por persona y, al final, una sola votación (Cote, 1 ene) — VIGENTE (rama `claude/verdad-tres`, sin publicar)

- Cote, 1 ene, probando el juego: «estoy viendo el tema de la hora de la verdad. Si son tres personas, y son tres preguntas, hay
  que hacer una pregunta por persona. Y al final, las personas tienen que votar por el que le creen.»
- Pasos: 1) **inscripción** desde el celular (90 s), como antes; 2) si hay más inscritos que cupos (**3 por omisión**; antes 1),
  **sorteo** con la tómbola en pantalla; el orden en que salen es el orden de las preguntas; 3) el animador le hace **una
  pregunta picante a cada persona** (del banco `questions-verdad.js`; «↻ Cambiar esta pregunta» toma otra): el botón verde
  pasa de «🎤 Primera pregunta: <nombre>» a «❓ Pregunta para <nombre> (2 de 3)» y así; la pregunta se ve grande en el panel,
  el tablero, el GC, la pantalla liviana y los celulares; 4) **recién al final, una sola votación** en el celular con los
  nombres de todas («🗳️ Abrir votación: ¿a quién le creen más?»): cada uno toca a la persona a la que más le cree; se puede
  cambiar el voto mientras está abierta; sin reloj (la cierra el animador con «🏁 Cerrar votación»); las personas del
  escenario no votan; el conteo lo ve solo el animador; 5) **la más votada gana el premio**: `festejo('final')` como los otros
  juegos, la fanfarria, «📣 Para anunciar» en el panel con los votos de cada una, y el juego queda terminado.
- **Empate arriba**: el animador vuelve a abrir la votación, como antes, pero **solo entre los empatados**
  («🗳️ Votar de nuevo entre <nombres>»; si nadie votó, entre todos). Se repite hasta que haya una más votada.
- **Menos inscritos que cupos**: se juega con los que hay, una pregunta por persona (el panel avisa «Se inscribieron 2 de 3» y
  el botón dice «🎤 Seguir con los 2: pregunta para <nombre>»; queda «📲 Reabrir inscripciones»). **Con una sola persona no
  parte** (mínimo 2; ver «Mínimo 2 participantes», arriba). Nadie inscrito: no parte.
- Pantallas: en el **tablero** la pregunta grande con el nombre; en la votación, «¿A quién le crees más?» y los nombres uno bajo
  otro con su lugar; al final, 6 s el ganador a pantalla completa y después «¡Gana el premio!» con los votos de cada una. En el
  **GC de OBS** todo va abajo: la franja con el nombre y la pregunta; en la votación, los nombres en fila **justo sobre la
  franja** (Cote: «ya no más sobre las cabezas»), y el ganador en la franja (no al centro). Los nombres siempre enteros, en una
  línea: si no caben, se achica la letra. La estética mexicana sigue igual.
- Instrucciones («📢 Instrucciones» y los 2 s en los celulares, `VERDAD_HOWTO`): «Inscripción desde el celular. Si se inscriben
  más, sorteo: suben 3 personas.» · «El animador le hace una pregunta picante a cada una.» · «Al final, el público vota en el
  celular: ¿a quién le cree más?» · «La persona más votada gana el premio.» En la presentación de los juegos
  (`gameintro.js`): «Te inscribes desde el celular y sorteamos 3 que suben» · «El animador le hace una pregunta picante a cada
  uno» · «Al final votas en el celular a quién le crees más: el más votado gana el premio».
- Sala simulada (`simulador-mx.js`): de las personas virtuales se inscriben al menos 3 (y más o menos 1 de cada 16) y, en la
  votación del final, cada una vota por una de las personas del escenario.
- Archivos: `verdad.js` (servidor; `forma: 2` en los datos: una partida guardada con la forma de antes parte en blanco),
  `public/verdad-ui.js` (panel, `/animador`, celular, tablero y GC), `public/cc.html` (`/cc` y `/ca`), `public/pv.html`
  (`sVerdad`). API: `/api/verdad/vote` recibe el `id` de la persona (antes `si`/`no`); `/api/verdad/host` con las acciones
  `present` (primera pregunta), `ask` (la pregunta para la que sigue), `other`, `open` (la votación; tras un empate, entre los
  empatados) y `close`. Estado: `cur` (la persona con la pregunta, `num` de `of`), `next` (a quién le toca), `vote`
  (`among`, `tie`, `result`; el conteo `rows`/`total` solo en el panel).
- Pruebas: `test/api/sala-mexicana.test.js` (suben 3 con sorteo, una pregunta por persona y en orden, no hay cuarta, una sola
  votación con los tres nombres, los del escenario no votan, gana la más votada; empate entre dos y entre tres; con dos y con
  una persona, que no parte hasta que haya 2).

### Lo de siempre

- Cote, 31 dic: «El juego de escrúpulos que se llame La Hora De La Verdad»; «En el celular»; «tiene que ser con inscripción y
  sorteo posterior entre las personas que estén inscritas».
- Copia aparte de la estructura de El Festival: `verdad.js` (servidor), `public/verdad-ui.js` (panel, celular, tablero y GC),
  banco `questions-verdad.js` (una pregunta por línea; más de 30 dilemas picantes, para adultos y sin ser groseros).
- Escenario `verdad` (`db.verdad`; `verdadRev`/`verdadGen` en el estado de la sala; `/api/verdad`, `/api/verdad/host`,
  `/api/verdad/join`, `/api/verdad/vote`). También en `/cc` (`#/verdad`), `pv.html`, la sala simulada (`simulador-mx.js`, aparte: `simulador.js` no se toca porque es el mismo archivo del motor de `/gps`, con resumen fijo; también inscribe en el Despecho con canciones escritas) y
  los conejos de las pantallas.

## Temática en los GC y tableros de los seis juegos (31 dic)

Cote: «REVISEN TODOS LOS GC Y TABLERO DE LOS JUEGOS, QUE TENGAN TODOS LA TEMATICA». Con la clase `mx` (`tema-mexicana.css`, al final):
- **Tablero** (El objeto más extraño, Festival del Despecho y La Hora de la Verdad en `#vf`; La Corona de Frida en `#pw`; Karaoke en `#kf`): el contenido baja para no quedar bajo el papel picado de arriba; títulos en letra de lotería en cempasúchil; el QR de arriba a la derecha (`.join-qr.tr`) también baja.
- **GC de OBS** (`#vg`, `#kg`): el zócalo en noche morada con el papel picado colgando sobre él, como en la Lotería Enchilada; lo que va encima (QR, lista, notas) sube para no quedar tapado. La Corona de Frida en OBS: la tarjeta de la pregunta con papel picado arriba.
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

- `test/api/sala-mexicana.test.js`: banco de Frida, La Corona de Frida (completar no gana, más correctas, empate a tres con
  preguntas extra repetidas), El Rosko normal igual, los juegos solo en Manual y con la temática, el Festival del Despecho
  (nombre, canción escrita por cada uno) y La Hora de la Verdad (inscripción, sorteo, una pregunta por persona, una sola
  votación al final, premio para la más votada, empates, menos inscritos);
  la sala mexicana sin El Rosko, El Festival, ¿Quién quiere ser ganador? ni Las 500 Millas (Manual, sorteo, votación y
  presentación de 4 láminas), y la sala normal con todos.

## Juntar con la Lotería Enchilada (rama `claude/sala-mexicana`)

- Las dos ramas usan la misma marca `s.tematica === 'mexicana'` y la misma casilla al crear la sala, con las mismas líneas en
  `server.js` (`startSession`) y en `views.nuevo` de `public/app.js`: al juntarlas, git las toma como un solo cambio.
- Lo único que choca es el final de `public/styles.css` (las dos ramas agregan CSS al final): se dejan los dos bloques.

## Historia

- Revisión 2 (2 ene; reemplazado el mismo día por «Mínimo 2 participantes», arriba): el Festival del Despecho (y El objeto)
  con 1 inscrito terminaba con esa persona de ganadora («Participó solo 1: gana el concurso» y «🏆 Dar a conocer al ganador»;
  antes de eso quedaba trabado pidiendo 2). Y en La Hora de la Verdad, con una sola persona, la votación tenía un solo nombre y
  ganaba al cerrarla (los cupos iban de 1 a 10). Cote: «si es multijugador, no puede ser monojugador».

- Hasta el 1 ene, La Hora de la Verdad (31 dic; reemplazado por «Una pregunta por persona y, al final, una sola votación»,
  arriba): subía 1 persona por omisión; el animador le hacía **2 o 3 preguntas** y el público votaba «**Le creo**» o «**No le
  creo**» por esa persona (Cote, 31 dic: «la gente dice si le cree o no le cree»). Si ganaba «Le creo», ganaba el premio; si
  ganaba «No le creo», no había premio. Empate: «🗳️ Votar de nuevo». Con más cupos, pasaba una persona tras otra, cada una con
  su votación. Las personas virtuales se inscribían más o menos 1 de cada 16 y votaban «Le creo» o «No le creo».

- Hasta el 1 ene: el juego se llamaba «El Rosko de Frida», con 2 minutos por participante, tres alternativas en los celulares, la respuesta correcta en pantalla al acertar o fallar, el GC de El Rosko (rueda con el centro libre y la pregunta a la derecha) y, si empataban en correctas, pregunta extra de inmediato. Reemplazado por La Corona de Frida (arriba).

- 31 dic: el sorteo y la votación de la sala mexicana eran solo entre la Lotería Enchilada y El objeto más extraño (presentación de 4 láminas); El Rosko de Frida, el Festival del Despecho y La Hora de la Verdad, solo en Manual. Cambiado el mismo día: los cinco en todas partes.

- 31 dic (primera vuelta): en la sala mexicana seguían todos los juegos de siempre (El Rosko, El Festival, ¿Quién quiere
  ser ganador?, Las 500 Millas) en Manual, sorteo y votación. Reemplazado el mismo día (arriba).
