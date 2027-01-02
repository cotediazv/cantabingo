# Bingo

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Lotería Enchilada: figuras, ganador a los 2 s y los dos celulares (orden de Cote, 2 ene) — VIGENTE (rama `claude/lx-logica`, sin publicar)

- Orden aprobada por Cote lámina por lámina (2 ene). Solo con la temática mexicana; el bingo normal no cambia.
- **Figuras** (cartón 4x4): cartón lleno, mitad superior, mitad inferior, mitad izquierda, mitad derecha y cualquier mitad (gana la
  primera mitad que se complete). `LOTERIA.ELEGIBLES`, `mitades()`, `elegible()` y `faltan()` en `public/loteria-cartas.js`;
  `cleanPatterns()` en `server.js` acepta solo esas seis (otra → cartón lleno). «Te faltan N» cuenta lo que pide la figura;
  completa: «¡Cartón lleno!» o «¡Figura completa!». Panel (`patternPicker`, seis en dos filas con la explicación abajo) y `/cc`
  (`figPicker`, también en la ronda siguiente).
- **Cada columna (T, A, C, O) de menor a mayor**, de arriba abajo (`makeCardMx`; los cartones ya repartidos en una sala abierta no cambian).
- **Ganador**: se detecta al salir la carta; el cartón se completa solo (también en el celular, al tiro: `mxCompletos`) y a los
  **2 s** aparece en todas las pantallas (`MX_WIN_MS`, 2000; en las pruebas, 0 salvo `loteria-figuras.test.js`). Con un ganador
  sin confirmar no salen más cartas (409) y no se confirma antes de que aparezca. Celular del animador: sin las cartas ni «Sacar
  carta»: solo «Confirmar ganador» (chaya) y «Seguir jugando» (`mx-gan`; en `/cc`, `mxGan`).
- **Sin «Anda al público»** en la Lotería (`needsPublico`).
- **Estado nuevo** (solo sala mexicana): `mxFigura {id, name}`, `mxFiguras` (las seis), `mxWinPending` (ganador detectado, en los 2 s),
  `mxWinAt` (cuándo aparece), `mxCompletos` (cartones ya completos en los 2 s) y `mxGanador {name, cardNo, place, figura, confirmed, tie}`
  (desde los 2 s). `results` y `celebrate` recién a los 2 s.
- **Celular del animador**: «Escoge la forma de poner el juego» sobre Manual / Por sorteo / Por votación; «Manual» lleva siempre al
  menú «Juegos» (los cinco juegos en colores; el karaoke queda chico abajo) y, desde otro panel (después de un ganador), va directo
  a `#/juegos` y las pantallas vuelven a la sala de juegos. «← Escoge la forma» vuelve a los tres botones.
- **Celular del público**: en la sala de juegos, QR chico arriba, «Agranda el QR» (ventana emergente con el QR grande, sin salir),
  «Inscribe a tu mesa» y los cinco juegos. En juego, la carta que tiene: su espacio con borde fucsia y «¡La tienes!»; se
  ARRASTRA la carta a su espacio (dedo y mouse, eventos `pointer`; tocar el espacio también marca). «Actualizar y marcar lo que
  falta» más chico. Ganador: «¡Felicidades! Completaste el cartón. Anda al escenario con tu celular».
- **Letra**: Anton en mayúsculas, blanco y amarillo #ffc21a en los títulos de los celulares mexicanos.
- CSS en `public/tema-mx-juego.css` (enlazada en `index.html`). Prueba: `test/api/loteria-figuras.test.js`.

## Lotería Enchilada: revisión 3 (3 ene) — VIGENTE (rama `claude/revision-3`, sin publicar)

- **Panel (animador 390x844 y plataforma)**: con un ganador nuevo, «¡HAY UN GANADOR!» y el nombre quedan enteros a la vista, justo
  bajo «⋯ Opciones» (antes subía de más y «Opciones» tapaba el nombre; `verGanador()` en `app.js`).
- **Tablero**: el aviso de KRB Kids ya no tapa el «VAN» de «Van 26 de 54» (texto puesto con CSS); al confirmar el ganador caen
  papelitos, como en La Corona (solo con la sala mexicana). Ver `docs/sala-mexicana.md` («Revisión 3»).

## Lotería Enchilada: revisión 2 (2 ene) — VIGENTE (rama `claude/revision-2`, sin publicar)

- Panel: «📢 Instrucciones · Lotería Enchilada» desde el principio; botón verde **«🃏 Sacar carta»** (plataforma, `/animador` y
  `/cc`); con un ganador, «¡HAY UN GANADOR!» sube a la vista.
- GC: el ganador directo al cartel de abajo (nunca la tarjeta grande sobre la gente); «ta-dá» al confirmarlo (tablero y GC).
- Tablero: «¡LOTERÍA!» al centro; el QR grande dice «Canta y Gana» en la sala mexicana de Frida, como el GC.
- Celular: la lotería entera en un celular de 360x740, sin bajar. Detalle en `docs/sala-mexicana.md` («Revisión 2»).

## Bingo con temática mexicana: «Lotería Enchilada» (31 dic, sin publicar)

### Segunda vuelta (Cote, 31 dic, 8 puntos) — lo vigente

Todo vale **solo en la sala mexicana** (`s.tematica === 'mexicana'`); la sala normal (Kennedy, Tobalaba, Frida sin temática) queda exactamente igual (5x5 B I N G O, sus figuras, sus juegos y su aspecto).

1. **Juegos de la sala mexicana**: cinco en Manual, sorteo, votación y `/cc` (Lotería Enchilada, El objeto más extraño, El Rosko de Frida, Festival del Despecho y La Hora de la Verdad; Cote, 31 dic: «Sí, suma los tres»), sin El Rosko, El Festival de Frida, ¿Quién quiere ser ganador? ni Las 500 Millas. Detalle: `docs/sala-mexicana.md`.
2. **«Lotería Enchilada» / «¡Lotería!»** en todo lo que se ve: botones y pestañas de los paneles, `/cc`, celular, tablero, GC, `pv.html`, «A continuación», 📢 Instrucciones, festejos y textos del celular (`window.bx()` y `window.marcaMx()` en `app.js`; `mxSet()` en `pv.html`; `gameName()` en `cc.html`). Ícono 🌶️.
3. **Estética mexicana** en una hoja aparte: `public/tema-mexicana.css`, activa solo con la clase `mx` en `<html>` (la ponen `marcaMx()`, `/api/tema → mx` y el estado de la sala). Magenta, turquesa, amarillo cempasúchil, rojo chile y verde agave sobre noche morada; papel picado (SVG dentro de la hoja, sin pedir nada a internet) y letras de lotería de Google Fonts: Rye (títulos) y Alfa Slab One (números y nombres), con respaldo Georgia. En `pv.html` y `cc.html`, el mismo aspecto dentro de su `<style>` (sin variables de CSS).
4. **La carta del panel del animador y del moderador, 4 veces más grande** en el mismo espacio: la lámina completa, tal cual, de 245x335 (antes la carta de 120x168), con la anterior y el botón del QR al lado (`.draws-mx`) y el anuncio debajo («📣 T9 · La Michelada», `.dm-ann`); cabe en 390x844 sin empujar los botones. En `/cc`, `lc-big` y el anuncio (`.ccann`).
5. **«Mostrar QR en pantalla», botón chico** en el panel de la sala mexicana (`qr-chico`: «📱 QR en pantalla» / «📱 Quitar QR»).
6. **Las 54 láminas finales, tal cual** (cambio aprobado por Cote, 31 dic: «Aprobado. Dale nomás, con todo.»): cada lámina (`public/img/loteria/NN.webp`, 01 a 54, 450x615, versión liviana de las de 900x1230) ya trae el dibujo, el número con su letra en el círculo de arriba a la izquierda y el nombre abajo. Se muestra completa, sin nada encima, en el tablero, el GC, el panel, `/cc`, `pv.html` y cada casilla del cartón (`LOTERIA.html()` → `.lc-lamina`; `LAMINA: true`). Una carta sin lámina se ve como marco con su número y su nombre.
   - **Las anteriores, también con su lámina** (Cote, 31 dic: «si las cartas aprobadas están aprobadas, esas son las que tienen que publicar»): en el tablero (`fbprev`), el GC (`gcprev`), `pv.html` y «Valor actual · anteriores» del celular, cada carta anterior es su lámina en chico, completa, sin recortar y sin nada encima (antes, un cuadrito con el número). El panel del animador y `/cc` ya la mostraban.
   - **Tablero: las casillas de las cartas que salieron, con su lámina** (Cote, 31 dic: «cuando sale O51, el gusano, tiene que llenarse con el gusano»): en la grilla T A C O del tablero (`board-full.js`, `span.lam`) cada carta que ya salió llena su casilla con su lámina completa (`object-fit: contain`, sin texto encima); las que no han salido quedan con su número chico, como antes. La última, con un brillo blanco.
   - **GC mexicano sin números sueltos** (Cote, 31 dic: «No tienen que aparecer los números como tal, tienen que aparecer las cartas. Tiene que cambiar la estética a mexicano»): la carta que sale y las anteriores son láminas; el cartel del QR grande (GC y tablero) lleva papel picado, noche morada y borde magenta (`tema-mexicana.css`).
   - Las láminas 02, 07 (El Guacamole rehecho, en fuente de talavera), 29, 33, 36, 40, 45, 46, 47, 48 y 54 son las nuevas de la lista final (31 dic); para cambiar una lámina basta con reemplazar `public/img/loteria/NN.webp` (450x615, webp), no se toca código.
7. **La lista de cartas es una sola**: `CARTAS` en `public/loteria-cartas.js` (número = lugar en la lista). Lista de Cote del 31 dic: 54 cartas; 2 El Pozole (en vez de El Chile), 7 El Guacamole, 29 Los Cuates (en vez de El Cactus), 33 El Escuincle (en vez de El Gallo), 36 La Pirámide Maya (en vez de El Diablito), 40 El Molcajete (en vez de La Paleta), 45 El Popocatépetl (en vez de La Rosa), 46 La Mariposa Monarca (en vez de El Beso), 47 El Trompo del Pastor (en vez de La Guitarra), 48 El Elote (en vez de El Trompetista), 54 El Jarabe Tapatío (en vez de La Chilindrina). La tómbola de la sala mexicana sortea del 1 al total de la lista; el cartón, el reparto T A C O, el tablero («Van N de 54»), el GC y las pruebas salen de ahí (`activas()`, `reparto()`, `etiqueta()`). Para cambiar una carta se cambia solo la lista (y su lámina). Probado también con otra lista de 40 de prueba (`test/loteria-otra-lista.js`). La sala normal sigue con sus 75 números.
8. **Cartón del celular de 4x4 (16 cartas) con columnas T, A, C, O** (arriba dice TACO): reparto por tramos seguidos de la lista, en una sola función (`reparto()`; las primeras columnas llevan una más si no da parejo; con 54: T 1-14, A 15-28, C 29-41, O 42-54, como dicen las láminas). El anuncio dice «T9 · La Michelada» (`etiqueta()`; `/api/carton` → `big: 'T9'`). El servidor guarda los cartones de la sala (`s.mxCards`, casilla r*4+c).
   - **El cartón es un álbum** (Cote, 31 dic: «quiero que los cartones de las personas se vean como un álbum que no tiene láminas. O sea, solamente con su número en grande y abajo el nombre… cuando sale la carta, presiona y se gira y aparece la lámina»; «tiene que verse la carta tal, de la misma manera»): cada casilla, sin marcar, es el espacio vacío del álbum (papel liso, borde punteado, la letra y el número grandes, «T9», y el nombre abajo; sin dibujo). Al tocarla, si su carta ya salió, se gira (volteo rotateY de 0,5 s) y queda la lámina completa, tal cual la imagen (proporción 900:1230, sin recortar, sin nada encima). Si la carta no ha salido, no se gira («Ese valor todavía no ha salido»). «Actualizar y marcar lo que falta» gira las que correspondan. Lo marcado se mantiene al recargar (las marcas son del servidor, como siempre). Sin animación (Chrome antiguo o «reducir movimiento»), la lámina aparece de una. Código: `LOTERIA.album()`, `cardHTML()` (clases `lalb`, `vuelta`, `girando`) y `giros` en la vista del celular de `app.js`; CSS al final de `styles.css` y de `tema-mexicana.css` (sin `transform-style`).
   - **El celular en una sola pantalla** (Cote, 31 dic, aprobó la muestra: «Sí, dale nomás»): «Tiene que quedar solamente en una sola página»: la carta que salió, el cartón 4x4 y «Actualizar y marcar lo que falta» caben sin bajar en 390x844 y en 360x740 (las casillas se ajustan al alto de la pantalla; con «¡Lotería!» arriba, un poco más chicas). Sin el cuadro de abajo («La parte de abajo que sale cartón lleno y el nombre del jugador. No importa, sácalo.») ni la línea «Marca por ti…». La carta que salió, «un poquito más grande» (105 px de ancho; 90 en pantallas bajas; antes 85). Arriba del cartón dice «Te faltan N cartas» y, completo, «¡Cartón lleno!». Detrás de cada casilla vacía, un motivo mexicano «muy suavecito» (flor, sol, calavera, nopal, guitarra, maracas: `public/img/loteria/motivos/*.png`, siluetas blancas de la muestra de Cote, pintadas del color de su columna con `-webkit-mask` y opacidad 0,16). Clase `mx-uno` (y `mx-gana`) en `<body>`; CSS al final de `styles.css`. La transmisión en vivo sigue debajo, como siempre.
   - **Siempre a cartón lleno** (Cote, 31 dic: «Como ahora son 16 cartas nomás, siempre es a cartón lleno.»): la Lotería se gana solo con las 16 casillas. El panel y `/cc` muestran fija «Cartón lleno» (no hay figura que elegir); el servidor guarda y valida solo el cartón lleno, se pida la figura que se pida (`cleanPatterns()` con `LOTERIA.FIGURA = 'lleno'`). Tablero, GC y celular dicen «Cartón lleno». Las otras figuras de 4x4 (`figuras()`) quedan en el archivo sin usarse. Las salas normales siguen con sus figuras.

Pruebas: `test/api/bingo-mexicano.test.js` (lista única de 54 y sus láminas, reparto TACO, la lámina sin texto encima, figuras 4x4, cartón TACO, siempre cartón lleno (15 de 16 no gana), tómbola solo con la lista, sala normal igual, otra lista de 40) y `test/api/sala-mexicana.test.js` (juegos fuera en Manual, sorteo, votación y presentación).

### Primera vuelta (31 dic) — lo que sigue valiendo, salvo lo cambiado arriba

- Pedido de Cote (31 dic, llamada): «quisiera que pudieras avanzar en una nueva sala que es con temática mexicana… primero quiero que desarrolles el juego del bingo con los 75 números, pero con la propuesta que habíamos hecho, que tiene que ver con el mezcalito, el gusano, eh, el chilaquil, puros monos animados que tengan que ver con México. Un bingo normal, pero que tenga sus números sean como una carta, por decirlo así.» Para los sábados en Frida Kahlo (Canta y Gana). Decisiones de Cote del mismo día: el nombre es **«Lotería Enchilada»**; cartas 2 «El Chile», 48 «El Cantarito», 55 «El Chilaquil» y 62 «El Mariachi Loco», 67 «El Ajolote» y 75 «La Chilindrina» (el pan dulce).
- **Dónde se elige**: al crear la sala, casilla «Temática mexicana» en `#/nuevo` (plataforma) y en `/cc#/nuevo` (iPad viejo); queda en la sala (`s.tematica = 'mexicana'`) para todas sus rondas. Sin marcarla, la sala y el bingo quedan exactamente igual que siempre (el estado no cambia en nada). Las salas automáticas no la ponen.
- **Mismas reglas** (antes; ahora cartón 4x4 y figuras de 4x4, punto 8): 75 números, figuras, «Anda al público», ganador, desempate, festejo. Solo cambia cómo se ve cada número: **una carta de lotería** (antes: número grande arriba, el dibujo al medio, el nombre abajo; ahora, punto 6 de arriba) en el tablero, el GC de OBS, la pantalla liviana (`pv.html`), el celular del público, el panel del animador y `/cc`. Las anteriores del tablero, del GC y de `pv.html` van como cartas chicas con el número; el tablero de los 75 números y el «Orden de salida» siguen con números.
- **Cartón del público**: cada casilla con el número y el nombre de la carta (propuesta). `CARTON` en `public/loteria-cartas.js` lo cambia: `'ambos'`, `'numero'` (solo el número) o `'carta'` (solo la carta). Lo decide Cote.
- **Un solo archivo**: `public/loteria-cartas.js` (ES5; lo usan `server.js`, `app.js`, `pv.html` y `cc.html`) tiene el nombre en pantalla (`NOMBRE`), las 75 cartas (`CARTAS`, número = carta) y la carta en HTML (`html()`); `ajusta()` achica la letra de un nombre que no cabe (nunca se corta).
- **Dibujos** (31 dic; reemplazados por las 54 láminas, punto 6): los 75, aprobados por Cote, en `public/img/loteria/NN.webp` (400x400). Los originales están en el Drive de krbstage, carpeta «Lotería Enchilada - dibujos». Cada carta muestra el marco vacío (espacio punteado neutro). Al poner `public/img/loteria/NN.webp` (01 a 75), esa carta lo muestra sola: el servidor mira la carpeta cada minuto y manda la lista en el estado (`loteriaImgs`).
- Estado del bingo con la temática: `tematica`, `cartas` (la carta de cada número de `drawn`, en el mismo orden) y `loteriaImgs`; `/api/carton` lleva `carta` y el título. CSS: al final de `styles.css` (`.lc`), de `tema-bingo.css` (letras del diseño nuevo) y en `pv.html` y `cc.html` (sin variables de CSS).
- QR, «Escanea el código QR con tu celular», `sfx.tombola`, la figura en grande y los conejos: igual que en el bingo de siempre.
- Prueba: `test/api/bingo-mexicano.test.js`.

## Reglas

- **El cartón no desaparece con el bingo en juego** (Frida, 27 dic: una persona con Android contó que el cartón «se le desaparecía… y volvía a aparecer»; Code 0 vio en Twitch que a las 15:14:53 la pantalla pasó unos 30 s a «Último número» con el QR, y Cote confirmó que lo hizo él desde el panel): si ya salieron números y no hay ganador confirmado, el cartón sigue en el celular aunque la pantalla pase a QR, Show o Nada (`actOf()` en `app.js`). Al elegir otro juego el bingo se cierra como antes. Prueba en `test/api/bingo.test.js`.
- **Cambiar a otro juego cierra el bingo sin ganador confirmado** (Cote, 26 dic: si el animador cambia de juego sin haber confirmado al ganador, el bingo se cierra solo; al volver al bingo no vuelve con la figura anterior a medio jugar, parte de cero, como un bingo nuevo; ajustado el mismo día tras el consejo KRB): cuando se pone **a propósito otro juego** en pantalla (`familyOf(show)` distinto de null y del bingo: El Rosko y su sorteo de concursantes, El Festival, El objeto más extraño, ¿Quién quiere ser ganador?, Grand Prix, El último en pie) con un bingo empezado (figura elegida o números sacados) y sin ganador confirmado, esa ronda se descarta: ronda nueva sin números, sin ganadores y con el selector en «Línea (cualquiera)» (`bingoAbandon()` y `bingoBusy()` en `setStage`, `server.js`). Al volver al bingo se elige la figura (`#/figura`) y se juega desde cero; los celulares borran sus marcas (cambia la ronda).
  - **No lo cierran** las pantallas que no son juego: QR a pantalla completa, Karaoke, Show, Instagram (también «📸 Redes sociales» del GC light), Nada (GC Master u OBS), ni el sorteo o la votación del juego siguiente; tampoco el desempate del bingo ni los botones «En pantalla» de la sala light (no cambian `db.stage`).
  - **Abrir el panel de un juego no lo cierra** aunque ponga su pantalla (`abrir`: `/api/stage` con `{ show: 'voto', abrir: true }` al abrir El Festival / El objeto en `vote-ui.js` y `cc.html`; `/api/raffle/open` del sorteo de concursantes; la partida nueva que El último en pie parte sola al abrir su panel, `enpie-ui.js`; en el Grand Prix, la acción «new» que su panel manda al abrirse, sin tocar `carrera.js` ni `carrera-ui.js`, que tienen resumen fijo: el cierre lo hace un paso previo a `/api/carrera/host` en `server.js`). Lo cierra el primer paso hecho a propósito en ese juego (sortear un concursante, un paso del concurso, de El último en pie o del Grand Prix, empezar ¿Quién quiere ser ganador?, crear el rosko) o elegir ese juego en el GC Master.
  - **El karaoke automático del jueves (21:45) espera** si el bingo está en pantalla, empezado y sin ganador confirmado, hasta que lo tenga o quede cerrado, igual que espera a El Rosko en juego (hasta las 22:00; `familyOf(db.stage) === 'bingo' && bingoBusy` junto a `roscoLock` en `AUTO_KARAOKE`). Un bingo a medias que quedó detrás de otra pantalla (Show, Nada, Instagram) no lo detiene (consejo, 26 dic).
  - Con el ganador confirmado no cambia nada: al volver se pasa a la ronda siguiente (`#/ronda`), como antes.
  - Antes, el bingo quedaba guardado a medio jugar y al volver seguía con la misma figura y los mismos números.
  - Prueba en `test/api/bingo.test.js`.
- **La figura del bingo en grande** (pedido de Cote, 24 nov: «desde el momento en que se elige la figura, debería aparecer en pantalla completa por unos 3 o 4 segundos, en todos los dispositivos»): al elegir la figura (acción `patterns`, `s.figAt` en el estado) el GC, el tablero, la pantalla de pie, los celulares y la pantalla liviana muestran unos 4 s la figura en una grilla grande con su nombre (si tiene varias formas, como «Línea (cualquiera)», van pasando); una vez por figura; no en el panel del animador (`window.figSplash` en `app.js`, llamado desde `subscribe()`; `#figsplash` en `styles.css` y `tema.css`; en `pv.html`, `figSplash()` con `FIGMASK`).
  - Para que se vea en las pantallas del local, el bingo cuenta como «en juego» desde que se elige la figura (`activityOf` en `vertical.js`).
  - En la pantalla de pie, la figura del tablero va un poco más grande (Cote, 25 nov; al final de `tema-bingo.css`).
- **«Anda al público» en el bingo** (pedido de Cote, 24 nov, para las luces): después de los primeros 8 números (`PUBLICO_AT`), el botón verde del bingo dice «🚶 Anda al público» (con la indicación debajo) y el servidor no deja sacar el noveno número (409; el modo automático se detiene) hasta que el animador lo toca (acción `publico` del anfitrión, `s.publicoRound`, momento `bingo_al_publico`); una vez por ronda. `publico` en el estado del bingo. Igual en `/cc`.
- **El QR grande del bingo** (pregunta 19 y corrección de Cote, 24 nov: «por defecto… tiene que estar desmarcada y se parte con el GC del bingo puesto. Pero cuando uno aprieta el botón, sí tiene que desplegarse el cartón grande completo… porque tiene que ser un elemento importante»): la sala parte con `bigQr` apagado (el bingo empieza con su GC); los botones «📱 Mostrar QR grande en pantalla» (bingo) y «QR en pantalla completa» (escenario `qr`) muestran el cartel grande al centro, también en el GC de OBS. Se probó una versión GC del QR y se retiró.

## Archivos

- **Actividad:** Bingo, salas, escenario
  - Servidor: `server.js`
  - Interfaz: `public/app.js`, `bingo-gc.js`, `board-full.js`, `patterns.js`

## El QR no se va a blanco con cada bolita (19 dic)

- Cote por Duet: «en el bingo de Kennedy el día jueves, cada vez que aparecía una bolita, el código QR se iba a blanco y volvía».
- Causa: el tablero, el GC de OBS y la pantalla liviana (`pv.html`) se dibujan enteros con cada bolita, y el QR (una imagen de `/api/qr`) se volvía a cargar.
- Arreglo: la misma imagen del QR pasa al dibujo nuevo (`setKeepQr` en `app.js`, usado en `board-full.js` y `bingo-gc.js`; `putKeepQr` en `pv.html`), y el servidor deja guardar el QR un día (`Cache-Control` en `/api/qr`). Prueba: `test/api/qr-celular-fijo.test.js`.

## Historia

- 31 dic (segunda vuelta, antes de las láminas): 75 cartas con dibujos de 400x400, carta armada con el número chico en la esquina y el nombre abajo encima del dibujo; cartón 4x4 con columnas G, A, N, A (G 1-19, A 20-38, N 39-57, A 58-75) y anuncio «G9 · La Michelada»; lista de 54 solo de prueba. Reemplazado el mismo día por las 54 láminas finales, la lista de 54 de Cote y el cartón TACO.

- 31 dic, primera vuelta de la Lotería Enchilada: cartón de 5x5 B I N G O con cartas, número grande arriba en la carta, figuras del bingo de siempre, todos los juegos en la sala mexicana. Reemplazado el mismo día por la segunda vuelta (arriba).
