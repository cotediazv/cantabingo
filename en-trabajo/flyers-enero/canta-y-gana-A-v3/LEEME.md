# Canta y Gana: propuesta A, versión 3 (sábados en Frida) — SIN PUBLICAR

Lo que pidió Cote (por Duet, 28 dic), punto por punto:

| # | Pedido (palabras de Cote) | Estado | Prueba |
|---|---|---|---|
| 1 | Nano Banana para arreglar la firma falsa del neón, los micrófonos con dos mangos y el cilindro dorado. «Sí, úsala para arreglarla…» | Hecho | `fuente/foto.jpg`: sin firma, un mango por micrófono, sin cilindro, banda sin letras |
| 2 | «el fondo del escenario tiene que ser igual al que hay» / «Igual al de la al original de Frida» | Hecho; en el post, decide Cote (ver abajo) | Neón de la cara de Frida con rosas, letrero chico dorado «Frida Kahlo» abajo a la izquierda (como el real), murales de flores, tarima de madera con luz ámbar |
| 3 | «Se vean muchas mesas participando, cantando con micrófonos en las mesas.» | Hecho | Mesas con micrófono a la izquierda, al centro y a la derecha; cada micrófono en una mano |
| 4 | Título más abajo y foto con más zoom (pedido anterior) | Título igual que en la v2; zoom: decide Cote | Post zoom 1,3 (la v2 tenía 1,6); historia 1,0 |

## Decide Cote

- **Cara del neón de Frida en el post:** con el zoom grande (1,3) la cara queda fuera del cuadro y se ven las rosas y el letrero. Para que se vea la cara habría que bajar el zoom a 1,0 y las cantantes quedarían bajo el título. En la historia sí se ve la cara completa, pero las cantantes se ven más chicas.
- **Zoom:** la foto nueva es más abierta (más mesas), así que hay menos zoom que en la v2. Más zoom = menos mesas y sin la cara de Frida.

- **Historia de borde a borde:** hoy la foto deja franjas oscuras arriba (0–270) y abajo (1650–1920). Se puede hacer que la foto llene todo el alto, pero entonces la cara de Frida queda detrás de la fecha. Decide Cote.

## Otros cambios

- Historia: todo el texto queda dentro de la zona que no tapa Instagram (y 270 a 1660): la fecha y el logo bajan, el título se achica de 300 a 244 px (la letra termina en y 1350 y la tabla empieza en 1372) y el bloque de abajo sube. La foto sube para que las mesas que cantan queden sobre el subtítulo. (Reemplazado el 29 dic: ver abajo.)
- Textos y horario sin cambios: 19:30 previa, 20:00 juegos y despecho, 22:00 karaoke interactivo, 00:00 cierre.

Fuente: `fuente/foto.jpg`, `fuente/flyer.html`, `fuente/render.js`.
Comando: (dentro de `fuente/`) `python3 extender.py foto.jpg foto-9x16.jpg 330` y luego `node render.js '[{"id":"A4","foto":"foto.jpg","cx":"0.5","post":{"z":"1.3","fyp":"540"},"historia":{"foto":"foto-9x16.jpg","z":"1.0","fyh":"220"}}]'`

## Cambios del 29 dic (Cote por Duet, 21:12–21:14)

1. «Canta y Gana debería estar en Rosado»: el título va entero en rosado.
2. «la Lotería del Despecho debería estar en blanco»: blanco, más grande (54 px), con más espacio entre palabras y más separado del título.
3. «que no diga desde enero, sino que enero 2027 y todo más grande»: la fecha dice «Sábados · enero 2027», con «enero 2027» en rosado y la letra de 50 a 66 px.
4. «tienen que ocupar todo el flyer, todo el espacio» (historia): la foto llena la historia de arriba abajo. Sin IA, la foto se extiende a 9:16 con `fuente/extender.py`: arriba se agrega pared oscura con las flores de los lados en espejo, y abajo el público en espejo, difuminado. Los fundidos son suaves: oscuros solo detrás de la fecha y el logo, y detrás del bloque de abajo.
   - Primero se probó con zoom 1,34 (igual al post), pero la fecha tapaba la cara de Frida en neón y el título tapaba la mesa que canta a la derecha. Con la foto extendida y zoom 1,0, la cara queda bajo la fecha y las mesas sobre el subtítulo.
   - En la historia, la fecha va sin la línea dorada y con un oscurecido suave detrás, para que «2027» no quede sobre la corona del neón.
   - **Decide Cote:** en la historia las personas se ven algo más chicas que en el post. Es la única forma de que no queden tapadas por la fecha y el título.
