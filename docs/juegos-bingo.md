# Bingo

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Reglas

- **Cambiar de juego cierra el bingo sin ganador confirmado** (Cote, 26 dic: si el animador cambia de juego sin haber confirmado al ganador, el bingo se cierra solo; al volver al bingo no vuelve con la figura anterior a medio jugar, parte de cero, como un bingo nuevo): cuando la pantalla (`db.stage`) pasa a otro juego o actividad (El Rosko y su sorteo de concursantes, El Festival, El objeto más extraño, ¿Quién quiere ser ganador?, Grand Prix, El último en pie, el sorteo o la votación del juego siguiente, Karaoke, Show, Instagram) con un bingo empezado (figura elegida o números sacados) y sin ganador confirmado, esa ronda se descarta: ronda nueva sin números, sin ganadores y con el selector en «Línea (cualquiera)» (`bingoAbandon()` en `setStage`, `server.js`). Al volver al bingo se elige la figura (`#/figura`) y se juega desde cero; los celulares borran sus marcas (cambia la ronda).
  - No lo cierran: el desempate del bingo (su tómbola es parte del bingo), el «QR en pantalla completa» (una pausa dentro del bingo: el número siguiente vuelve al bingo) ni los botones «En pantalla» de la sala light (no cambian `db.stage`).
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
