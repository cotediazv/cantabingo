# Material de cada show: la cadena completa

Reglas de Cote (14 dic, a Code 0):
- «Cada vez que un show se sume tiene que estar todo. Su pantalla, lista, todo listo.»
- «Lo normal es que yo te voy a pedir que hagas un cambio de algo y ahí tú tienes que saber que tienes que hacer la rama completa de la variedad de cosas, pues desde el flyer, vertical, publicación, historia, meterlo en los GC, cambiarlo en los que viene, cambiar las miniaturas, etcétera.»
- «No en el centro de control, tú me tienes que avisar.»

## Orden de cada mes

Cote (14 dic): «cuando hagamos los diseños, por ejemplo, para enero, se hacen los flyers, y una vez que está todo aprobado, se elaboran los GC y todo lo que tenga que ver asociado».

1. Con la cartelera del mes (Programación / GLOSA), primero se hacen los **flyers** (post e historia) y se le muestran a Cote.
2. Cuando Cote los **aprueba**, se elabora de una todo lo asociado a cada show: GC de redes para los editores, GC en vivo con su miniatura, aviso «A continuación», historias en las pantallas verticales y la cartelera.
3. Se publica y Code 0 le avisa a Cote. Si después cambia algo de un show, se rehace la cadena completa de ese show (abajo).

## Qué tiene cada show

Cuando un show se suma, o Cote pide cambiar algo de uno (nombre, artista, fecha, foto o color), se hace o se rehace **todo** lo que lleva ese show, sin que Cote tenga que pedir pieza por pieza:

| Pieza | Formato | Dónde va | Quién |
|---|---|---|---|
| Publicación (post) | 1080×1350 | Instagram del local, krbstage.cl/flyers | Code 2 |
| Historia | 1080×1920 | Instagram del local y **pantallas verticales** (historia a pantalla completa; aprobada por Cote el 14 dic) | Code 2 (archivo) y Code 1 (pantalla) |
| GC de redes para los editores | GIF 1080×1920 transparente, 7 s | krbstage.cl/flyers/gc/ (Meni y Vero, por fecha) | Code 2 |
| GC en vivo (GC SHOW) | franja del GC de siempre con miniatura | `#/light-gc/<local>` (OBS) y pantallas horizontales de lado a lado | Code 1 (con el diseño de Code 2) |
| Aviso «A continuación» | pastilla sobre el GC del bingo y del karaoke, con miniatura | sala de juegos | Code 1 |
| Miniatura / foto | la misma foto en todo | no va en el repositorio público suelta: solo dentro de las piezas terminadas | Code 2 |
| Cartelera (vertical y web) | el texto sale de la GLOSA | pantallas y krbstage.cl | Code 3 (GLOSA) |

Colores: Mercado Kennedy morado `#7350c8` en todo (Cote, 14 dic); Frida `#e0338f`; Tobalaba `#e5413a`. Guía de la marca: https://claude.ai/artifact/SEUpY6EH8tGqopKCv2zbcS

## Enero 2027 (vigente)

- **Flyers en historia para «Poner cartelera»** (Cote por Duet, 1 ene: «subir al sitio los flyers de enero»): `public/flyers/2027-01/2027-01-DD_<mercado-kennedy|frida-kahlo>_<show>_historia.jpg`, las historias finales (1080×1920) de la página «Aprobación de flyers» (artifact PmZuh2na21UDruuncrryWP), sin retoque. Kennedy: las 9 fechas de la página (sábados 2, 9, 16, 23 y 30; viernes 8, 15, 22 y 29). Frida: los 4 viernes (Marc Anthony, Celia Cruz, Thalía y Selena, versión v6), Canta y Gana en los 5 sábados y Tarde de juegos en los 5 domingos (un mismo flyer por fecha). Tobalaba: las 4 historias finales que Cote cerró el 1 ene («Dale. Súbelas.»; artifact YTuBPLwusV5LSoiFwMYQ1V, `f/2027-01-DD_tobalaba_<show>_historia.jpg`, unos 650 KB, tal cual vienen), no las de la página de aprobación (antiguas). Las pantallas verticales toman las copias livianas de `public/historias/2027-01/` (`scripts/historias-livianas.sh 2027-01`). Los jueves de Kennedy (dobles) no están en la página como finales: no se subieron. Prueba: `test/api/enero-flyers-gc.test.js`.
- **GC en vivo de enero** con los diseños aprobados (planilla «Pantalla Cote», pestañas «GC Kennedy enero (aprobado)» y «GC Frida enero (aprobado)», celda B2; Tobalaba con los títulos y fotos de `gc-tobalaba-texto-centrado.png` del artifact YTuBPLwusV5LSoiFwMYQ1V y «MUCHOS PREMIOS»): las tres líneas de cada fecha están en `GC_ENE27` de `light.js` (van en `gc` de `/api/light/cartelera` solo si el show de ese día sigue siendo ese); `gvAprobado` en `light-ui.js` las dibuja con el nombre del color del local (Kennedy `#b794ff`, Frida `#ff6eb4`, Tobalaba `#ff7168`), el panel de la foto con el escenario y el haz (`public/gc-vivo/panel-<local>[-c|-m].jpg`, ya armados: confeti en Canta y Gana, conejos de KRB sin foto en Tarde de juegos), el logo de KRB Stage arriba a la derecha (`krb-gc.png`) y, en Tobalaba, el logo con «Gastronómico» en `#f4bf5a` (`public/gc-vivo/logo-tobalaba.png`, solo en el GC). Fotos nuevas: Thalía (`2027-01-22_frida_doble-de-thalia.png`) y las 4 de Tobalaba (recortes finales del 1 ene, colores igualados). En Tobalaba, la foto al 92 % del alto con el destello naranjo detrás de los artistas: tres capas del contorno difuminado hechas con CSS (`filter: drop-shadow`, de la más pegada rgb(255,143,31) a la más ancha rgb(255,41,5)); la línea de abajo dice «Muchos premios». CSS al final de `tema-light.css` (`.gv-ok`).
- **Texto centrado** (Cote, 1 ene, GC de Tobalaba; Kennedy y Frida igual, «Siempre espejo»): el texto de los GC de enero va a la misma distancia del borde de arriba (bajo la línea de color) que del de abajo del área negra (medido en las capturas: 21 y 21 px).

## Aviso

Code 0 revisa todos los días a las 16:23 (hora de Chile) los shows de hoy y de los próximos 7 días contra este material. Si algo falta, se lo pide al Code que corresponde y le avisa a Cote en el chat (no en el Centro de control).
