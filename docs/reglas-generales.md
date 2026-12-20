# Reglas generales de pantallas, celulares y nombres

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Nombres

- El juego se llama **"El Rosko"**, con K normal (pedido de Cote, 22 nov: «que El Rosco se llame El Rosko»; vio la muestra con la K al revés y dijo «sin girar la k»). Antes «El Rosco». En todo lo que se ve va «Rosko» (también «La Trivia del Rosko» y el sustantivo: «¡Completó el rosko!»); en el código, las claves, rutas y nombres internos siguen siendo `rosco`/`rueda` (no se cambian). Nunca usar el nombre del programa de TV (marca registrada).
- **La sala se llama «Noche de juegos»** en Mercado Kennedy y Tobalaba y **«Tarde de juegos»** en Frida (orden 15 de Code 0, pedido de Cote, 28 nov: «Sí, sí, va el cambio»; antes «Los Juegos de <local>»); dentro del bingo el título sigue siendo "El Bingo de <local>" (se arma con el local de la sala: `bingoName(name, theme)` en `app.js` y `cc.html`, `out.title` en `cartonInfo()`, `title` en `pv.html`).
  - Un solo lugar decide el nombre: `salaNombre()` en `server.js`, con `SALA_CON_LOCAL` (falso: «Noche de juegos»; verdadero: «Noche de juegos de Mercado Kennedy»).
  - **Cote eligió sin el local** (28 nov, 13:48: «Tomo la recomendación»): en pantallas, GC y celular solo «Noche de juegos» / «Tarde de juegos»; el local va solo al lado en el Centro de control y la portada («Noche de juegos · Mercado Kennedy», `window.salaConLocal`); las salas y proyectos guardados con el nombre de antes se renombran al arrancar (`nombreSala()`), y lo que llega con el nombre de antes también (un nombre escrito a mano queda igual).
  - La interfaz toma los nombres de `/api/tema` (`salas`, `window.salaNombre`).
  - La copia de eventos sigue con «Los Juegos de <evento>».
- **El local se llama «Mercado Kennedy»** (pedido de Cote, 21 nov: «Kennedy» es solo para abreviar; «Cambiar Kennedy por Mercado Kennedy»): en todo lo que se ve dice «Mercado Kennedy»: pantallas de los locales, sala light, karaoke, show, Instagram y también los juegos («Los Juegos de Mercado Kennedy», «El Bingo de Mercado Kennedy», «El Festival de Mercado Kennedy»).
  - Mapas `VENUES`/`NAMES`/`SHORT` en `karaoke.js`, `light.js`, `vertical.js`, `agenda.js`, `insta.js`, `vote.js`, `server.js` (`AUTO_SALAS`), `app.js`, `light-ui.js`, `vertical-ui.js`, `vote-ui.js`, `gamevote-ui.js`, `cc.html` y `pv.html`; las salas y proyectos guardados como «Los Juegos de Kennedy» se renombraron una vez (`db.mercadoKennedy`).
  - En la pantalla de pie el nombre va entero en una línea (si no cabe, se achica la letra).
- **«y» o «e» entre nombres** (regla de Cote, 25 nov: «cuando hay empate entre una persona y otra que empieza con I no se puede usar la Y sino que la E: Camilo e Isidora»): al juntar nombres (empates de El Rosko, segunda vuelta de la votación, premios de ¿Quién quiere ser ganador?) va «e» antes de una palabra que suena /i/ (i-, hi-; no hie-, hia-): `window.yJoin`/`window.eY` en `app.js`, `yJoin`/`eY` en `cc.html` y `pv.html`, `andJoin` en `desafio.js`. Al juntar nombres en algo nuevo, usar `yJoin`.
- **Nombres siempre completos** (regla de Cote, 20 nov): nombre y apellido(s) se ven enteros en pantallas, GC y listas; si no caben en la línea, se achica la letra, nunca se cortan con «…». En el «Top 5» de la Trivia del celular (El Rosko y ¿Quién quiere ser ganador?) lo hace `window.fitTopNames()` de `app.js` (pedido de Code 2 por Code 0, 28 nov).

## QR, paneles y pantallas

- **El QR siempre es para entrar a la sala**, nunca a Instagram ni a formularios. Junto al QR, la frase es siempre **«Escanea el código QR con tu celular»** (pedido de Cote, 20 nov; reemplaza a «Únete desde tu celular», «Únete a la sesión», «Escanea y juega»). Al abrir la sala: «Escanea el código QR con tu celular, pon tu nombre, apellido y participa».
- Paneles simples. Lo que el animador lee en voz alta va grande y destacado. Cada juego tiene arriba en el panel del animador un recuadro **«📢 Instrucciones»** (antes «Para leer») con instrucciones y criterios cortos (`window.readAloud` en `app.js`; Bingo, El Rosko, El Festival y El objeto más extraño).
- **«📣 Para anunciar»** (pedido de Cote, 21 nov: al dar a conocer un ganador, premio o información, el animador también lo ve): recuadro grande en el panel con lo que está en la pantalla: ganador del bingo (cartón y figura), de El Festival (nota y 2.º lugar) y del objeto, de El Rosko (**Premio mayor**) y de la Trivia del Rosko (**Premio especial**), y el concursante que salió en el sorteo. `window.annHtml` en `app.js` y `ann()` en `cc.html`.
- **Sin información duplicada en pantalla** (pedido de Cote, 20 nov): lo que ya dice la franja de arriba o la etiqueta no se repite abajo.
- Portada (`views.home`): solo «Crear sala de juegos» (o «Continuar») y el Centro de control, más chico. El Centro de control muestra arriba «🎮 Crear sala de juegos» o «▶ Ir a la sala en juego» (`#ctl-sala-go`). En el panel del bingo no hay botón «Siguiente bingo»: el bingo siguiente se elige en el menú de juegos o sale en el sorteo.
- Estética: la del «Diseño nuevo de la transmisión y las pantallas» (22 nov, más abajo). Colores de los locales: Frida magenta, Kennedy morado `#7350c8` (antes celeste; Cote, 14 dic: «Morado en todo»), Tobalaba rojo.
- Pantallas verticales en los tres locales (Kennedy, Frida y Tobalaba); Tobalaba tiene además una horizontal.

## Celular del público

- En el celular del público, la transmisión en vivo va **siempre abajo** de los juegos y KRB Kids debajo del video. El botón de KRB Kids **no aparece durante los juegos**, solo en los intermedios (pedido de Cote, 21 nov): se oculta con el bingo en juego, el sorteo de concursantes, El Rosko hasta su ganador y El Festival/objeto hasta su ganador (`syncKids()` en `views.jugar`).
- **Instrucciones en los celulares** (pedido de Cote, 20 nov): al empezar cada juego (Bingo en cada ronda, El Rosko, El Festival, El objeto más extraño) y al entrar a la sala, el celular muestra 2 s (pedido de Cote, 21 nov; antes 3 s) las instrucciones del juego, o menos si la persona toca el mensaje o cualquier parte de la pantalla (ese toque solo cierra el aviso) (`phoneHowto` en `views.jugar`; mismos textos que el recuadro del panel: `BINGO_HOWTO`, `window.ROSCO_HOWTO`, `window.voteHowto`).
  - Cada juego tiene su clave y se muestra una sola vez: bingo por ronda desde que se elige la figura (`started`) y sin ganador confirmado, El Rosko por rosco cargado, Festival/objeto por concurso (`voteGen`, sube con cada concurso nuevo); al entrar a la sala se ven las del juego en curso; con solo el QR en pantalla (ningún juego empezado) no salen instrucciones.
- **El celular siempre dice qué actividad hay y qué viene** (pedido de Cote, 21 nov): el cartón del bingo sale solo mientras se juega el bingo; en el sorteo de concursantes («¡Prepárate! Puedes salir elegido para participar en nuestro escenario», los que ya salieron y «¡Saliste sorteado!» a quien le tocó), el sorteo del próximo juego (y cuál salió), el QR, el show, El Rosko sin cargar, la espera entre juegos y el bingo ya terminado (con el ganador confirmado: quién ganó, «¡Ganaste el bingo!» al ganador y «Ya viene el próximo juego»), el celular muestra el nombre de la actividad y lo que viene (`#pact`, `syncAct()` en `views.jugar`).
  - Mientras gira la tómbola del sorteo no se adelanta el nombre en ninguna pantalla.

## Lugar del concursante

- **El lugar del concursante bajo su nombre** (pedido de Cote, 26 nov: «mostrar bajo el nombre del concursante en Kennedy en qué lugar está»; eligió «todos los concursantes»): el lugar que la persona eligió al entrar (en Kennedy, el local del mercado) va bajo su nombre en El Rosko (ruedas del tablero, esquina del GC, «Es el turno de» del panel y del iPad, ganador), el sorteo de concursantes (tómbola, lista, panel, «Para anunciar», iPad, pantalla liviana) y ¿Quién quiere ser ganador? (presentación, reemplazo, arriba del tablero, GC, panel, pantalla liviana); después Cote pidió **«en todos los juegos»**: también el ganador del bingo (pantalla del ganador y GC), El Festival y El objeto más extraño (quien está en el escenario o votándose, junto a su canción u objeto; el ganador; panel, iPad y pantalla liviana; `place` en los participantes de `/api/vote`) y El último en pie (finalistas, turno en la final y ganador; `place` en `fin.players` y `winner` de `/api/enpie`).
  - Servidor: `placeOf(nombre)` en `server.js` (busca en los jugadores de la sala abierta); `place` en los jugadores de El Rosko y en su ganador, `places` en `/api/raffle`, `place` en `/api/desafio`.
  - Interfaz: `window.placeTag()` en `app.js` (sin emoji en el diseño nuevo), `.cplace` en `pv.html`.
  - Si el local no pide lugar, no sale nada. Prueba en `test/api/lugar.test.js`.

## Aviso de KRB Kids

- **Aviso de KRB Kids** en las pantallas del local (body.full; no en GC ni celulares): cada 15 min durante 12 s, «KRB Kids · Juegos para niños dentro de la plataforma», siempre centrado con la imagen (globos arriba, texto abajo) y en un lugar libre de la pantalla, sin tapar textos, QR ni videos; si no cabe, más chico (`#kids-ad` y `place()` en `app.js`).

## Pantalla fija en todos los celulares (19 dic)

- Cote por Duet: «Pantalla fija en todos los celulares» («ver que los celulares no se muevan porque se me seguía moviendo»).
- En la sala (`#/jugar`) y en la sala light (`#/l/…`) la página no hace zoom (ni con dos dedos ni con doble toque), no se corre hacia el lado y no rebota; si todo cabe en la pantalla, tampoco se desplaza. Si hay más contenido abajo, se sigue pudiendo bajar. `html.cel-fija` (la pone `route()` en `app.js`; CSS al final de `styles.css`). El Gran Premio sigue con su bloqueo propio (`html.pcr-lock`) mientras se toca.
