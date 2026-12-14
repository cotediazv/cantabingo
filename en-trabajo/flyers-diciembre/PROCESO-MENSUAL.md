# Flyers del mes: cómo repetirlo cada mes

Pedido de Cote por Code 0 (1 dic): «Este proceso lo haremos todos los meses». Receta corta y en orden, hecha con lo que funcionó en diciembre 2026. Todo se trabaja en una rama aparte, y nada se publica hasta que Cote apruebe todo.

## 1. De dónde salen los datos

- **Cartelera del mes**: la GLOSA, o Programación (`programacion.js` de Code 3). De ahí sale cada show con su fecha, local, tipo («Doble de», «Tributo a»…) y horas. Se copia tal cual: nada inventado.
- **Fotos de los artistas**: el Drive de Rodrigo, carpeta del año → una carpeta por local (en 2026: «01 Kennedy 2026», «02 Frida Kahlo 2026», «03 Tobalaba 2026»). Son recortes PNG con fondo transparente.
  - Para listar una carpeta: `https://drive.google.com/embeddedfolderview?id=<id>`.
  - Para bajar un archivo: `https://drive.usercontent.google.com/download?id=<id>&export=download`.
- **Foto de Gonzalo** (animador): `fotos-trabajo/gonzalo.png` y su recorte `fotos-trabajo/gonzalo-recorte.png`. La del GC de redes (apuntando) falta en alta.
- **Pantallas de los juegos**: las capturas de la Sala con la marca de cada local (`noche-de-juegos/capturas-<local>/`, `tarde-de-juegos/cuatro-domingos/fuente/`), recortadas sin el QR.
  - Code 1 tiene además un banco en su rama (`en-trabajo/imagenes-juegos/`), pero son de Mercado Kennedy y traen QR reales: sirven solo para Kennedy y con el QR recortado.
- **Fotos de bandas sin recorte** (por ejemplo Rock a la carta): las manda Cote.
- **Regla**: las fotos de Rodrigo y la de Gonzalo NO van sueltas al repositorio. Viven en `fotos-trabajo/`, que está ignorada por git, y solo entran dentro de los flyers terminados.

## 2. Piezas del mes (todas en publicación e historia, AL DOBLE: 2160×2700 y 2160×3840)

**Regla nueva (Cote, 1 dic: «Todos se vean en alta definición, desde hoy empezamos con una nueva imagen y sistema»)**: desde diciembre las piezas se entregan al doble de resolución, 2160 de ancho (publicación 2160×2700, historia 2160×3840), JPG calidad 92. El diseño se arma igual que siempre en 1080 y se saca la imagen con `deviceScaleFactor: 2` (`DSF=2` en los render). Las fotos de los artistas tienen que venir grandes: si una foto queda agrandada más de 1,5 veces, se pide una mejor a Rodrigo o a Cote (no se agranda con filtros). Las miniaturas de la página siguen chicas.

1. **Un flyer por show**. Si un show se repite (como Piano Man), va UN solo flyer con todas sus fechas: «Viernes 04 · 11 · 18 · Diciembre».
2. **Un flyer general de juegos por local**, con todas sus fechas:
   - Kennedy y Tobalaba: «Noche de juegos». Frida: «Tarde de juegos».
   - Arriba van los 5 juegos: el bingo (bolitas y celular con el cartón) y pantallas chicas de El Rosko, El Festival, El objeto más extraño y ¿Quién quiere ser ganador?.
   - Abajo, las 5 fichas.
   - Gonzalo grande y apoyado hasta las fichas, sin que flote.
3. **Una cartelera por local en mosaico**: una tarjeta por fecha con la foto del artista.
   - Fondo con manchas de luces de colores. Frida con fondo magenta y morado, más claro.
   - Ninguna imagen repetida: cada Tarde de juegos lleva un juego distinto.

## 3. Reglas de Cote (detalle en `LO-QUE-APRUEBA-COTE.md`)

- **Artistas, «onda revista»**: el orden de arriba abajo es
  1. fecha con el número en dorado;
  2. logo del local arriba a la izquierda;
  3. la persona grande;
  4. «Doble de / Tributo a»;
  5. nombre gigante;
  6. «+ Karaoke / + Noche de juegos»;
  7. fila de horas;
  8. lugar;
  9. solo el logo de KRB Stage abajo.
- **Sin recuadros, círculos ni marcos** en la persona. La parte de abajo se funde con el fondo justo debajo del nombre: nada de la foto detrás de las horas ni del lugar.
- **No cortar a los artistas.** La cara siempre con aire, y nunca tapar el logo, la fecha ni el nombre.
- **Posición**: los artistas van centrados o apenas a la izquierda, nunca cargados a la derecha. Tobalaba, siempre al centro.
- **Títulos de margen a margen** (60 a 1020 px, como la fila de horas). Los nombres cortos (INXS, YURI) quedan como están y la persona usa el espacio al lado del nombre.
- **Todos los textos sobre el show en amarillo dorado** `#f4bf5a`: «DOBLE DE», «TRIBUTO A», «KARAOKE NIGHT SHOW» y, en Tobalaba, «VIERNES ENTRETENIDOS · NOCHE DE JUEGOS» de margen a margen.
- **Logos**:
  - Mercado Kennedy y Frida Kahlo: arriba a la izquierda, en blanco.
  - Tobalaba: el bloque «Espacio Gastronómico» arriba a la derecha.
  - Abajo, solo KRB Stage.
- **Lugares**:
  - Kennedy: «4.º PISO · PARQUE ARAUCO · EDIFICIO ORIENTE».
  - Frida: «QINTO · CENCO COSTANERA» (Qinto, con Q).
  - Tobalaba: «ESPACIO GASTRONÓMICO · MALLPLAZA TOBALABA».
- **Luz**: un solo foco suave del color del local detrás de la persona. Si Cote pide luz extra, es un haz de foco, nunca una mancha ni un brillo pegado al pelo.
- **Juegos**: colores de luces como en vivo; todos los juegos de la Sala siempre (desde el 13 dic son 6: se suma El Gran Premio); Gonzalo en todos; se tiene que ver que se juega con el celular. Nunca un QR que se pueda escanear.
- **Contenido**: nada inventado. Se escribe «El Rosko» con K, nunca el nombre del programa de TV. No se usan fotos de personas reales fuera de las entregadas.

## 4. Cómo se arma (desde `en-trabajo/flyers-diciembre/`; copiar la carpeta para el mes nuevo)

- **Flyers de shows**: plantilla `flyer.html`, con la lista de trabajos en `jobs-final.json` / `jobs-op2.json`.
  - Parámetros: `op=2 lay=2 ajuste=recorte foto=… fotoH=…`.
  - `full=1` deja el título de margen a margen; no se usa en nombres cortos.
  - `cx` y `dx` corren a la persona (dx = px a la izquierda); `pz` y `pzH` agrandan.
  - `fit=1` deja la imagen entera dentro del ancho (grupos y Piano Man).
  - `fade` y `fadeH` mueven el fundido; `fechaPagina` pone varias fechas en la página.
  - Armar al doble: `render-hd.js` (`J=<trabajos>.json O=<carpeta> DSF=2 node render-hd.js`; cada trabajo puede llevar su plantilla en `tpl` y sus formatos en `fmt`). Antes: `sed "s/await p.waitForTimeout(400);/&  await p.evaluate(()=>window.__guard\&\&window.__guard()); await p.waitForTimeout(150);/" fotos-trabajo/render-f.js > render-f.js` y luego `J=<jobs>.json O=<carpeta> node render-f.js`. Después se pasa a JPG calidad 92 en `salida/`.
- **Flyers de juegos**:
  - Noche de juegos: `cd noche-de-juegos && DSF=2 COLOR=1 FCEL=1 DIAS='03 · 10 · 17' node render.js k03:post k03:historia`; para Tobalaba se agrega `LOC=tobalaba` con sus días.
  - Tarde de juegos: `cd tarde-de-juegos/cuatro-domingos/fuente && DSF=2 COLOR=1 FCEL=1 DIAS='06 · 13 · 20 · 27' node render.js bingo:post bingo:historia`.
- **Carteleras**: `cd cartelera-fotos && DSF=2 node render-mosaico.js kennedy:post kennedy:historia frida:post frida:historia tobalaba:post tobalaba:historia`. Los datos de cada local están en `mosaico.html` (LOC).
- **Página para la media manager**: `python3 pagina.py` arma `public/flyers/AAAA-MM/`.
  - Contiene `index.html`, los JPG, las miniaturas en `mini/` y un ZIP por local.
  - Arriba de cada local va su cartelera. «Descargar todo» trae solo las publicaciones, con la cartelera primero.
  - Antes de entregar: unir main (`git fetch origin main && git merge FETCH_HEAD`), probar en local que no haya enlaces rotos y que compartir en el iPhone funcione, y correr `node --test test/compat.test.js`.
- (No hay `armar.py`: cada tipo de pieza tiene su plantilla y su `render`, como se indica arriba.)

## 5. Cada show con todo su material (regla de Cote, 14 dic; detalle en `docs/material-show.md`)

Cuando un show se suma, o Cote pide cambiar algo de uno, se hace o se rehace toda su cadena de una vez, sin esperar que pida pieza por pieza:

1. **Flyer**: publicación e historia (al doble, como arriba).
2. **GC de redes para los editores**: GIF 1080×1920 transparente en krbstage.cl/flyers/gc/, en la página de Meni o Vero según el turno, ordenado por fecha y con el local marcado.
3. **Historia para la pantalla vertical**: la misma historia en 1080×1920 (`entrega/historias-1080/`); la pone Code 1.
4. **GC en vivo y «A continuación»**: la foto del show (la misma del flyer) como miniatura; los pone Code 1.
5. **Miniaturas** de la página de flyers (`mini/`) y el ZIP del local.

Colores: Mercado Kennedy morado `#7350c8` en todo; Frida `#e0338f`; Tobalaba `#e5413a`. Las horas siempre de la GLOSA. Antes de entregar, revisar la tabla de faltantes del mes (en diciembre, `FALTANTES-DICIEMBRE.md`).

## 6. Flujo de aprobación

1. Code 2 arma todo en su rama y anota cada paso en el Registro del documento «Página web».
2. Code 0 revisa a tamaño real (enlaces raw del commit) y devuelve lo que falte.
3. Code 0 sube las piezas a la página de aprobación de Cote. Cote marca y comenta; los comentarios vuelven por Code 0 o directo en el chat.
4. **Nada se publica hasta que todo esté aprobado** (regla de Cote: «Mientras no este todo aprobado no se sube nada»). Lo aprobado no se rehace: si hay que cambiar algo, se cambia solo eso.
5. Con todo aprobado, Code 1 (o Code 0) publica en main. La media manager descarga desde `public/flyers/AAAA-MM/`.
