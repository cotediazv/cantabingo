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

**Kennedy, enero 2027, en morado** (Cote por Code 0, 22 dic: «En todos los flyers de Kennedy»; «Sí, me gusta. Se imprime así los flyers»): las 9 fechas de Code 2 (GC `krbstage-web/flyers/gc/t/` y `g/` de af784473, con solo el número de la fecha en amarillo; historias y posts de 8cc6984d, en `en-trabajo/flyers-enero/entrega/`). Los viernes 8, 22 y 29 todavía llevan el recuadro «FOTO DE …» sin foto en la historia y el post: esas dos piezas no van a ninguna pantalla (las pantallas usan la foto de `public/gc-vivo/foto/`, y esas fechas no tienen, así que su fila sale sin foto; `meni.html` usa los GC, que no tienen recuadro). **El post y la historia de los viernes 8, 22 y 29 NO se imprimen ni se suben a redes hasta que tengan la foto** (abogado, consejo ronda 8): el «Se imprime así» de Cote vale para las piezas completas, no para las que tienen el recuadro vacío. Antes de pasar las historias de enero a `public/flyers/2027-01/` (pantallas verticales), cambiar esas tres por la versión con foto. **Los días cerrados no tienen historia** (abogado, consejo ronda 8): `historias.js` se salta los días sin actividades en la tabla de Cote (`sinActividad`, como los jueves 7, 14, 21 y 28 de Kennedy) y los cerrados en Programación (`progCerrado`), con `sinShowHoy()` de `server.js`, aunque alguien copie la carpeta entera del mes. Prueba: `test/api/historias.test.js`.

Colores: Mercado Kennedy morado `#7350c8` en todo (Cote, 14 dic); Frida `#e0338f`; Tobalaba `#e5413a`. Guía de la marca: https://claude.ai/artifact/SEUpY6EH8tGqopKCv2zbcS

## Aviso

Code 0 revisa todos los días a las 16:23 (hora de Chile) los shows de hoy y de los próximos 7 días contra este material. Si algo falta, se lo pide al Code que corresponde y le avisa a Cote en el chat (no en el Centro de control).
