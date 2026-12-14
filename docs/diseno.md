# Diseño nuevo de la transmisión y las pantallas

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Diseño

- **Diseño nuevo de la transmisión y las pantallas** (pedido de Cote, 22 nov: «más profesional y moderno, menos infantil, colores menos planos y pasteles, que tenga que ver con nuestra marca… que se vea una transmisión increíble»; vio la propuesta `public/propuesta.html` y dijo «Me gusta, aplícalo a todo»).
  - Línea gráfica de krbstage.cl (la marca): fondo «noche» `#0c0b12`, «foco» dorado `#f4bf5a`, colores de los locales de la web (Kennedy `#7350c8`, morado desde el 14 dic; antes celeste `#47b8e6`, Frida `#e0338f`, Tobalaba `#e5413a`), letras Big Shoulders Display (títulos y nombres, mayúsculas), Manrope (textos) y JetBrains Mono (horas y etiquetas); formas rectas con cortes en diagonal, sin esquinas redondeadas ni emojis en las etiquetas (`window.sinEmoji`), franjas que entran con movimiento.
  - **Aplicado** al GC de OBS, los tableros y las pantallas de pie de todo: bingo, QR, El Rosko y sorteo de concursantes, Festival y objeto, sorteo y votación del juego, Instagram, sala light, karaoke y show, y también al **GC Master** (Cote, 22 nov: «ese sí debería estar»; `tema-master.css`: solo colores, letras y formas, sin mover nada).
  - **Celulares del público: aplicado** (misión de Cote, 24 nov: «la vista del celular del público (no la del iPad) tiene que verse con la estética nueva… Hay que unificar todo»): `tema-celular.css`, solo colores, letras y formas, en el celular de la sala de juegos (`#/jugar`) y en el de la sala light (`#/l/…`); redefine las variables de color de la interfaz (`--bg`, `--surface`, `--primary`…) solo en esas vistas (`<body data-view>`, que pone `route()`), y pasa el cartón, El Rosko, las votaciones y lo que viene a la línea de la marca.
  - **No aplicado**: paneles del animador (Cote, 22 nov: «aún no los rediseñemos»; la botonera del animador se rediseña después de la prueba en vivo, pedido de Cote del 24 nov), KRB Kids y `cc.html`.
  - **Pantalla liviana** (`pv.html`): **publicada con el diseño nuevo** (pedido de Cote, 23 nov: «en la pantalla vertical light de Kennedy, que la estética sea la misma que estamos usando ahora»); vale para todas las pantallas que usan la liviana; sigue el interruptor del Centro de control y `?tema=0` la deja con el diseño anterior; no se probó en el decodificador ni en el iPad viejo (lo comprueba Cote).
  - `en-trabajo/pv-diseno-nuevo.html` quedó igual a la publicada y ya no hace falta mantenerla.
  - **Cómo está hecho**: todo bajo la clase `html.t2`, en hojas aparte que van después de `styles.css`: `tema.css` (base: variables `--t-*`, fondo de las pantallas, animaciones) y una por familia, `tema-bingo.css`, `tema-light.css` (sala light, karaoke, show), `tema-rosco.css` (El Rosko y sorteo de concursantes), `tema-juegos.css` (Festival, objeto, sorteo y votación del juego, Instagram, aviso KRB Kids), `tema-desafio.css` (¿Quién quiere ser ganador?: tablero, GC y alternativas del celular; pedido de Gabriel, 25 nov), `tema-master.css` (GC Master) y `tema-celular.css` (celulares del público).
  - **Regla**: los cambios de aspecto de esas pantallas se hacen en la hoja `tema-*` de su familia, con cada selector empezando por `html.t2 `; el diseño anterior (`styles.css`) no se toca y debe seguir viéndose igual.
  - **Interruptor** (por si algo falla al aire): Centro de control → «Diseño de las pantallas» (Diseño nuevo / Diseño anterior; `/api/tema`, `db.tema`, `public/tema.js`); las pantallas abiertas cambian solas en unos 10 s sin recargar; `?tema=0` o `?tema=1` en la dirección lo deja fijo en esa página.
  - Los navegadores antiguos (sin `color-mix` ni `:has`, antes de Chrome 111) se quedan siempre con el diseño anterior.
  - En los GC de OBS el fondo de la página sigue transparente (el fondo oscuro es solo de `body.full`).
  - Sin `blur` ni 3D con CSS (el computador de OBS es modesto): solo `transform` y `opacity`.
  - La capa gráfica (cortina, texto 3D) usa los colores nuevos cuando está puesto.
  - Decisiones del diseño nuevo: en los GC el QR va a la izquierda sobre la franja; las «neuronas» del fondo no salen en los GC del bingo, sala light, karaoke y show (se saldrían de los cortes en diagonal); el papel picado de El Rosko no sale en el GC.
  - El QR del Festival y del objeto dice «Escanea el código QR con tu celular» (Cote, 22 nov; antes «Si no has participado… únete a la sesión»).

## Kennedy en morado (14 dic)

- **Mercado Kennedy pasa de celeste `#47b8e6` a morado `#7350c8`** (orden de Code 0, pedido de Cote, 14 dic: «Morado en todo»; es el morado de los GC de redes aprobados). Va en todo lo de la Sala: diseño nuevo (`--t-c` en `tema.css`), pantalla liviana (`pv.html`), diseño anterior (`styles.css`: los azules y celestes de Kennedy pasaron a variantes del morado: `#6240b8`, `#4a2d9e`, `#1a0f3d`, `#2a1a66`, `#9b7cf0`, `#c4b1f7`), neuronas y fondo (`PALETTES`, `VENUE_BG` en `app.js`), capa gráfica (`capa-ui.js`), El Gran Premio (`carrera-ui.js`) y el selector de colores («Morado (como Mercado Kennedy)»).
- **Contraste**: sobre el morado la letra va blanca (`--t-onc: #fff`; con el celeste era oscura). El morado como color de letra sobre el fondo oscuro no se lee (3,5:1): para letras se usa `--t-ct`, que en Kennedy es el morado claro `#a58bf0` (7:1) y en Frida y Tobalaba es su mismo color. El morado `#7350c8` va solo en rellenos, líneas y bordes.
- No se cambiaron: las gamas de las luces de Code 4 («Neón Kennedy»), el equipo celeste del Gran Premio, los avisos celestes de los paneles (no son de Kennedy) ni `tv.html` (la tele de planificación, de Claude Tele).

