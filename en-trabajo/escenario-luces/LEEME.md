# Escenario base de Mercado Kennedy para la suite de luces (Code 2, 29 nov)

`escenario.svg` (35 KB, 1472×632, sin fuentes ni imágenes externas) es el escenario **a plena luz**: colores y volumen reales.
El motor de Code 4 pone la penumbra y el color multiplicándolo por su mapa de luz.
Proporciones de `en-trabajo/referencia-escenario/LEEME.md` (rama `code0/referencia-escenario`, commit 0135f15),
revisadas parte por parte contra `trazo.png` y `volumen.jpg` (segunda pasada, 29 nov, por pedido de Cote: «Ojo con las proporciones. Se debe ver igual al escenario») (ver `captura-contra-trazo.png`: bordes de la referencia en rojo encima del dibujo).

Se arma con `python3 generar.py > escenario.svg`: las cuerdas y el público usan variación fija (semilla 7), así sale siempre igual.

## Grupos (id), de atrás hacia adelante

| id | qué es | x | y |
|---|---|---|---|
| `fondo` | muro del local detrás de todo | 0 – 1472 | 0 – 632 |
| `pared` | fondo de la pared de listones, entre las dos columnas | 292 – 1356 | 40 – 502 |
| `listones` | listones de madera en diagonal (rombos) | 292 – 1356 | 40 – 502 |
| `linea-techo` | línea rosada fija bajo el techo (luz del local) con su halo | 470 – 1030 | 0 – 60 |
| `cuerdas` | cuerdas claras con nudos colgando del techo | 290 – 1180 | 0 – 210 |
| `pantalla` | pantalla LED apaisada, con contenido propio leve (fuente de luz) | 555 – 870 | 240 – 420 |
| `columna-izq` | poste de listones verticales celestes (en la toma es angosto: x 236–292) | 236 – 292 | 90 – 502 |
| `columna-der` | poste de listones verticales celestes, a la derecha de su pantalla | 1356 – 1416 | 90 – 502 |
| `pantalla-v-izq` | pantalla vertical izquierda, en el muro junto a la columna (fuente de luz) | 122 – 230 | 178 – 338 |
| `pantalla-v-der` | pantalla vertical derecha (fuente de luz) | 1235 – 1352 | 155 – 330 |
| `tv-izq` | televisor apaisado izquierdo (fuente de luz) | 105 – 245 | 385 – 470 |
| `tv-der` | televisor apaisado derecho (fuente de luz) | 1190 – 1410 | 377 – 490 |
| `piso` | piso del escenario y su borde | 0 – 1472 | 470 – 512 |
| `parlante` | parlante en pedestal, a la izquierda de los teclados | 352 – 386 | 335 – 500 |
| `teclados` | teclado en atril en X | 390 – 570 | 384 – 500 |
| `guitarra` | guitarra en su atril, junto a la batería | 878 – 948 | 300 – 500 |
| `bateria` | batería (bombo, toms, platillos), atrás al centro, a la derecha de quien canta | 814 – 1008 | 372 – 500 |
| `dj` | persona de pie con audífonos (silueta genérica) tras cajones negros | 1004 – 1178 | 296 – 500 |
| `cantante` | silueta genérica clara, de pie con micrófono en la mano (aparte, va encima); cabeza en y≈295 como en la toma | 672 – 794 | 295 – 632 |
| `publico` | dos filas de siluetas sentadas (aparte, encima de todo) | 0 – 1472 | 527 – 632 |

Notas: nadie es reconocible (siluetas genéricas). No dibujé las cabezas móviles: las pone el motor de Code 4
(dato de Cote: desde la vista, una a la izquierda y dos a la derecha). El letrero «E» y el «KRB | MERCADO» de la toma
quedaron fuera porque no son del escenario; si Code 4 los quiere, se agregan como grupos aparte.

Cambios de la segunda pasada: las columnas son postes angostos (en la toma, la de la izquierda va de x 236 a 292; la pantalla vertical
y el televisor de la izquierda están en el muro, a su lado); la pared de listones va de columna a columna; pantallas y televisores
con las medidas exactas de la toma; batería 30 px a la derecha; DJ más alto, con los cajones hasta x 1175; quien canta un poco
más grande; se agregaron el parlante en pedestal y la guitarra en su atril, que se ven en la toma.
Por confirmar con Code 4: la columna derecha (en la toma se ve oscura entre x 1356 y 1416) y las cuerdas, cuya cantidad es aproximada.
