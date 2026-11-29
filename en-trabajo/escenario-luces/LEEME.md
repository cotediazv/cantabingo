# Escenario base de Mercado Kennedy para la suite de luces (Code 2, 29 nov)

`escenario.svg` (34 KB, 1472×632, sin fuentes ni imágenes externas) es el escenario **a plena luz**: colores y volumen reales.
El motor de Code 4 pone la penumbra y el color multiplicándolo por su mapa de luz.
Proporciones de `en-trabajo/referencia-escenario/LEEME.md` (rama `code0/referencia-escenario`, commit 0135f15),
revisadas contra `trazo.png` (ver `captura-contra-trazo.png`: bordes de la referencia en rojo encima del dibujo).

Se arma con `python3 generar.py > escenario.svg`: las cuerdas y el público usan variación fija (semilla 7), así sale siempre igual.

## Grupos (id), de atrás hacia adelante

| id | qué es | x | y |
|---|---|---|---|
| `fondo` | muro del local detrás de todo | 0 – 1472 | 0 – 632 |
| `pared` | fondo de la pared de listones | 330 – 1250 | 50 – 502 |
| `listones` | listones de madera en diagonal (rombos) | 330 – 1250 | 50 – 502 |
| `linea-techo` | línea rosada fija bajo el techo (luz del local) con su halo | 470 – 1030 | 0 – 60 |
| `cuerdas` | cuerdas claras con nudos colgando del techo | 290 – 1180 | 0 – 210 |
| `pantalla` | pantalla LED apaisada, con contenido propio leve (fuente de luz) | 555 – 870 | 240 – 420 |
| `columna-izq` | columna de listones verticales celestes | 130 – 290 | 100 – 502 |
| `columna-der` | columna de listones verticales celestes | 1230 – 1410 | 100 – 502 |
| `pantalla-v-izq` | pantalla vertical de la columna izquierda (fuente de luz) | 120 – 230 | 170 – 380 |
| `pantalla-v-der` | pantalla vertical de la columna derecha (fuente de luz) | 1235 – 1355 | 155 – 370 |
| `tv-izq` | televisor apaisado izquierdo (fuente de luz) | 105 – 245 | 385 – 470 |
| `tv-der` | televisor apaisado derecho (fuente de luz) | 1190 – 1410 | 380 – 470 |
| `piso` | piso del escenario y su borde | 0 – 1472 | 470 – 512 |
| `teclados` | teclado en atril en X | 390 – 570 | 384 – 500 |
| `bateria` | batería (bombo, toms, platillos), atrás al centro, a la derecha de quien canta | 784 – 978 | 372 – 500 |
| `dj` | persona de pie con audífonos (silueta genérica) tras cajones negros | 990 – 1106 | 306 – 500 |
| `cantante` | silueta genérica clara, de pie con micrófono en la mano (aparte, va encima) | 684 – 782 | 308 – 632 |
| `publico` | dos filas de siluetas sentadas (aparte, encima de todo) | 0 – 1472 | 527 – 632 |

Notas: nadie es reconocible (siluetas genéricas). No dibujé las cabezas móviles: las pone el motor de Code 4
(dato de Cote: desde la vista, una a la izquierda y dos a la derecha). El letrero «E» y el «KRB | MERCADO» de la toma
quedaron fuera porque no son del escenario; si Code 4 los quiere, se agregan como grupos aparte.
