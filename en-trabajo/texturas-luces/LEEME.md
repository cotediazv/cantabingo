# Texturas para la vista 3D de las luces de Mercado Kennedy (Code 2, 29 nov)

Pedido de Code 0 (por definición de Cote: la vista previa será la vista 3D de Code 4, mejorada). Fieles a
`code0/referencia-escenario` (commit d5db94f: `color-azul.jpg`, `color-rosado.jpg` y su LEEME). Versión «materiales»:
luz blanca pareja, sin el lavado de color de la toma (el motor pone la luz). Se arman con `python3 generar.py`;
la hoja de muestra con `python3 hoja.py`.

| Archivo | Tamaño | Qué es | Dónde va |
|---|---|---|---|
| `pared.png` | 512×224 | pared del fondo ENTERA: carbón muy oscuro, juntas verticales, dos postes a la izquierda, tres equis grandes de listones dobles y el panel de listones verticales, en sus posiciones de la toma | plano de la pared, de x 290 a 1230 y de y 40 a 450 de la toma (proporción 2,29:1) |
| `pared-baldosa.png` | 256×256 | una equis de listones, repetible | si la pared se arma con baldosas |
| `columna.png` | 128×256 | listones verticales azules tipo cajón, con rendijas oscuras y travesaños; repite en vertical | caras de las dos columnas |

`pared-contra-toma.png`: la toma (arriba, recortada a la pared) y la textura (abajo) al mismo tamaño, para comparar.
