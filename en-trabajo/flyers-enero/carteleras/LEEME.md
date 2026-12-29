# Carteleras de enero 2027, una por local (Code 2, 28 dic)

Pedido de Cote (por voz, vía Duet, 28 dic): «Que hagan la cartelera de los locales». Sin publicar.

- Molde: el MOSAICO de diciembre (`cartelera-fotos/mosaico.html`, el que eligió Cote el 1 dic). Una tarjeta por fecha con
  la foto de su flyer de enero, manchas de luces de colores, Frida con fondo magenta y morado más claro.
- Post 1080×1350 e historia 1080×1920. Sin versión al doble: los flyers de origen están en 1080 y al doble las fotos quedarían agrandadas más de 1,5 veces (regla de diciembre).
- Cabezas más arriba en Kennedy y en Frida (Cote por Duet, 28 dic: los artistas se veían «asomados»): cada foto se ubica por lo más alto de la cabeza (o de las manos levantadas), guardado en `F` como fracción del recorte, con un aire del 6 % del alto de la tarjeta (`ay`). Antes se centraba la cara al 30 %. Tobalaba y la tarjeta del domingo de Frida no cambian.
- Fotos: recorte de la parte de la foto de cada flyer de enero (Kennedy y Tobalaba, los de la página «Cartelera de enero»;
  Frida, los v5 aprobados el 22 dic, `../frida-v5/`). En Kennedy y en Frida se borró la cabecera del flyer (fecha, raya y logo) para dejar aire sobre las cabezas; la tarjeta de Selena lleva el fundido oscuro más alto para que se lea el texto; el 29 de Tobalaba usa el flyer nuevo de Hits 2000 (`../tobalaba-29/`).
- Textos: los de cada flyer («90s» y «70s» con la s minúscula, como en los flyers). Horarios: los de los flyers de enero (el domingo de Frida dice «Tarde de juegos», como su flyer; `cartelera-2027.js` dice «Juegos de Frida» y en Kennedy agrega «Fiesta 00:30», que los flyers no muestran: el GC en vivo y el «A continuación» sí la muestran).
## Cambios del 28-29 dic (Cote por Duet)

Pedido, punto por punto:
1. «la cartelera de Kennedy debe ser más completa las miniaturas, o sea, el cuerpo un poquito más completo»: la foto se achica al 80 % (`zb`) para mostrar más cuerpo y sus lados se funden con la tarjeta.
2. «En Frida Kahlo también un poquito más de cuerpo»: lo mismo, al 65 %. Marc Anthony y Thalía se ubican por la cabeza, no por las manos levantadas.
3. «el domingo en Frida Kahlo tienen que ir los bonitos [conejos]»: la tarjeta del domingo usa el flyer nuevo de los conejos (`../tarde-de-juegos-conejos/`).
4. «¿Y qué pasa con los sábados? En Frida»: se suman los 5 sábados de Canta y Gana (2, 9, 16, 23 y 30), cada uno con un recorte distinto de la foto de Canta y Gana A v3 (2: las tres cantantes; 9: mesa de la derecha cantando; 16: mesa del centro; 23: mesa de la izquierda; 30: la cantante de dorado de cerca), con el texto sobre un fundido oscuro a la izquierda, y la fila del horario del sábado (19:30 Previa · 20:00 Juegos y despecho · 22:00 Karaoke interactivo · 00:00 Cierre).
5. «dos columnas, una de viernes con cuatro hacia abajo, otra de sábado con cuatro, cinco hacia abajo y el domingo abajo»: Frida queda con los viernes a la izquierda, los sábados a la derecha y el domingo abajo, a todo el ancho.
6. Tobalaba, «con el artista» (un solo artista por viernes): cada tarjeta muestra un solo artista, recortado del centro del collage de su flyer, con los lados fundidos para que no asomen los otros; los textos de cada fila van a la misma altura. **Decide Cote** qué artista va en cada viernes.

7. Consejo (29 dic): historias con todo el texto entre y 282 y 1650 (zona segura); orejas de los conejos con aire; conejo rojo fuera del fundido; Celia Cruz y Selena con más cuerpo en el post.

Decide Cote: la hora del domingo (la cartelera dice 14:15 y el flyer de los conejos dice 14:00).

- Qué va:
  - Mercado Kennedy: sábados 2, 9, 16, 23 y 30 (tributos) y viernes 8, 15, 22 y 29 (especiales). Los jueves están cerrados en enero.
  - Frida Kahlo: domingos 3 · 10 · 17 · 24 · 31 (Tarde de juegos, una tarjeta) y viernes 8, 15, 22 y 29 (dobles).
    Sábados 2, 9, 16, 23 y 30: Canta y Gana (desde el 28 dic).
  - Tobalaba: viernes 8, 15, 22 y 29 (Noche de juegos XL). El 29 es Especial KRB Hits 2000 (Robbie Williams, Juanes y Coldplay en historieta, sin nombres), en `../tobalaba-29/`.
- Se rehacen con `fuente/render-mosaico-enero.js` dentro de `en-trabajo/flyers-diciembre/cartelera-fotos/`, con los
  recortes en `ene/` (`DSF=2 OUT=ene-out node render-mosaico-enero.js kennedy:post kennedy:historia frida:post …`).

## Cambios del 29 dic (Code 0, siguiendo a Cote: «tienen que ocupar todo el flyer, todo el espacio»)

1. Las 3 historias ocupan todo el alto. Todo el texto sigue dentro de la zona segura (y 282 a 1650). Arriba y abajo, donde Instagram pone su barra, van franjas con las fotos de las mismas fechas, más oscuras y fundidas hacia el centro.
2. En las historias, el logo, «Cartelera · Enero», los horarios, el lugar y KRB son más grandes, y las tarjetas más altas.
3. En la cartelera de Frida (post e historia), igual que en los flyers: «Canta y Gana» va en rosado, «La Lotería del Despecho» en blanco y «Con Gonzalo de Santa María» separada del título.

## Cambios del 29 dic, 21:43–21:47 (Cote por Duet)

1. Kennedy: «Viernes y sábado y ponen los mismos horarios y en vez de especial o tributo pones show»: una sola línea, «Viernes y sábado: 19:00 Música · 20:30 Previa · 21:00 Show · 22:00 Karaoke». «Especial» y «Tributo a» van en un morado más claro (#c9b6ff). «Cartelera · Enero» es más grande (30 px en el post y 38 px en la historia).
2. Domingo de Frida: «A las 14. Y no ponga música 13:30»: dice «14:00 Tarde de juegos · 16:15 Cierre».
3. Historias (los 3 locales): «sacar toda la mierda que le pusieron al flyer. Y ocupar el largo del flyer como corresponde. Agrandar las cajas y dejar de dejar a los cantantes como un asomado»: se quitaron las franjas de fotos de arriba y abajo. El contenido va de y 110 a y 1820 y las cajas son más altas, así que los cantantes muestran más cuerpo. En Frida, la caja del domingo es más baja para que las de los dobles crezcan.
   - Por eso la zona segura de 282–1645 ya no se cumple en las historias: el logo de arriba y el KRB de abajo quedan donde Instagram pone su barra. Es lo que pidió Cote.

## Orden de Frida (Cote por Duet, 29 dic, 21:48)

«Al lado izquierdo… el primer viernes, segundo viernes, tercer viernes y cuarto viernes. Al lado derecho, donde está el primer y segundo viernes, se ve la información del día sábado. Y donde está el tercer y cuarto viernes… la información del domingo… tiene que ocupar el espacio completo»:
- A la izquierda van los 4 viernes. A la derecha, una caja de los sábados («Sábados 2 · 9 · 16 · 23 · 30», La Lotería del Despecho, Canta y Gana, con la foto del flyer de Canta y Gana) a la altura de los 2 primeros viernes, y una caja de los domingos («Domingos 3 · 10 · 17 · 24 · 31», Con Gonzalo de Santa María, Tarde de juegos, con los 5 conejos) a la altura de los 2 últimos.
- Las letras de los títulos no se achicaron.
- Recortes nuevos: `ene/2027-01-sab_frida-kahlo_canta-y-gana.jpg` (de la foto de Canta y Gana A v3, de 300,700 a 1500,2200) y `ene/2027-01-dom_frida-kahlo_tarde-de-juegos.jpg` (del flyer de los conejos, sin sus textos, de 0,150 a 1080,832).

## Correcciones de Cote a Frida (29 dic, por Duet)

1. «el fondo es completo, no tiene que ser así»: detrás de cada caja va la misma foto, a todo el ancho y difuminada, así que ya no quedan franjas ni bordes rectos a los lados. Se aplica en los 3 locales, porque Kennedy y Tobalaba tenían las mismas líneas.
2. Domingo en la historia: los 5 conejos se ven enteros y centrados, sobre su propio fondo difuminado, sin franja lisa arriba ni corte con vacío abajo.
3. Viernes de Frida: cada doble se ve con todo el alto de su recorte (más cuerpo que antes). El orden de las cajas y el tamaño de los títulos no cambiaron.
4. Selena ya no usa el recorte angosto: sale con el mismo recorte entero del flyer que los otros dobles.

## Días completos (Cote por Duet, 29 dic, 21:58)

«En vez que diga sab, vier, tiene que decir sábado. Dos. Viernes 8. Sábado 9»: en las cajas de los 3 locales, publicación e historia, dice «SÁBADO 2», «VIERNES 8», etc.

## Con los archivos originales (Cote por Duet, 29 dic, 21:59: «Háganme esta weá con los archivos originales», «No quiero que corten el flyer»)

- Frida, viernes: cada doble usa su foto original recortada, la misma que se usó para armar su flyer (`fuente/recortes/2027-01-cut_*.png`), entera, al alto de la caja y a la derecha. El texto queda a la izquierda, sin tapar caras. Donde la foto original termina con un corte (el brazo de Marc Anthony), el borde se difumina, así que no queda una línea.
- Frida, domingos: se usa la escena original de los conejos, sin los textos del flyer, en el formato de cada pieza (post e historia). No quedan franjas ni vacíos.
- Tobalaba: cada viernes usa la ilustración original completa (los 3 artistas), no un recorte de la cara. El texto queda abajo, sobre los cuerpos.
- Kennedy: no se tocó (Cote: le gustó la historia). Sus cajas ya usan la foto del artista, sin texto de flyer.

## Cambios de Cote del 29 dic, 22:00–22:02 (por Duet)

1. «sin efecto de oscurecimiento en los bordes. No, nada de eso»: se quitaron todos los degradados oscuros de las cajas, en los 3 locales, post e historia. El texto se lee gracias a su propia sombra. En Tobalaba, como la ilustración tiene mucho color, el texto va sobre una placa oscura solo del tamaño del texto.
2. Tobalaba: la ilustración original llena la caja completa. En la historia se usa la versión vertical original de cada ilustración, sin su parte negra de abajo.
3. Kennedy: «los colores de los viernes deberían ser distintos de los sábados» / «Un rojizo, algunos amarillos, otros morados»: los sábados quedan morados; los viernes 8 y 22 en rojizo y los viernes 15 y 29 en amarillo. Solo cambia el color de fondo de la foto (`fuente/recortes/*-v.jpg`). La disposición es la misma.
4. Frida: «Todos los sábados» y «Todos los domingos», sin las fechas («así debería ser siempre»: vale también para las próximas carteleras).

## Cambios de Cote del 29 dic, 22:06 (por Duet y Code 0)

1. «tiene que salir quien hace los tributos, el doble… en el costado opuesto»: en la línea de «Doble de / Tributo a / Especial» va, al lado contrario, el nombre de quien lo hace, sin «por», tal como aparece en los flyers aprobados (lista que entregó Code 0).
2. Tobalaba, «no me gusta cómo se ve con tanta gente»: un solo artista por viernes (el del centro de cada ilustración), sacado de la ilustración original, entero, sin zoom y con su fondo. Para que quepa entero, las cajas van en 4 columnas verticales en vez de 2 filas de 2. El viernes 8 usa el dibujo corregido de Jorge González (pelo blanco) en las dos piezas. Ya no hay marco crema.
3. Sin año en ninguna parte (revisado).

## Correcciones del 29 dic, 22:14 (Cote por Duet)

1. Frida: el nombre de quien hace el doble va arriba a la izquierda de la caja, en el espacio libre y al costado opuesto al artista. Se lee bien y no lo tapa.
2. Kennedy: todos los nombres de quienes hacen el tributo o el especial van del mismo tamaño. Cuando un nombre es largo («Danna Sánchez & Kararock Band») pasa a una segunda línea en vez de achicarse.
3. Tobalaba: vuelve a 2×2 y sin placa detrás del texto. Por ahora muestra la ilustración original completa (3 artistas), hasta que Cote decida cómo se deja un solo artista: sin que se asome nadie, eso exige borrar a los de al lado y rehacer el fondo con IA, y eso necesita su autorización.

## Cambios de Cote del 29 dic, 22:52–22:57 (por Duet)

1. Nombres de quienes hacen los dobles y tributos: arriba a la derecha y ordenados en todas las cajas de Kennedy y Frida. En Kennedy las fotos bajan para que el nombre no quede encima de la cabeza; el borde de arriba se funde con la misma foto difuminada, sin oscurecer.
2. Frida, sábados y domingos: los textos al margen derecho.
3. Frida: los cuatro dobles a medio cuerpo y del mismo alto. Marc Anthony usa la misma figura de su flyer y su GC, con los brazos (`fuente/recortes/2027-01-cut_marc-anthony.png`, sacada de la figura del GC).
4. «Canta y Gana» y «Tarde de juegos» 1,75 veces más grandes; los conejos más arriba.
5. La línea del medio a la misma distancia de la fecha y del título en todas las cajas. Se calcula sobre las letras y se corrige con lo medido en la imagen final (diferencia de 0 a 2 px).

## Tobalaba con fotos reales (Cote, 29 dic)

6. Una foto real de show por viernes, sacada de la web (Flickr), de la cintura para arriba y del mismo tamaño las cuatro: 8 Jorge González (en vivo, al teclado), 15 Kurt Cobain (en vivo, con la guitarra completa), 22 Luis Miguel (en vivo, con micrófono) y 29 Juanes (en vivo, con la guitarra completa). Recortes en `fuente/recortes/2027-01-tobfoto_*.jpg`. A la de Juanes se le extendió el fondo oscuro a los lados (difuminado de su propio borde) para que la guitarra no quede cortada.
   - El recorte no se pudo hacer con Adobe: la red de este entorno bloquea el servidor de carga de Adobe (acp-aep-cs-blobstore-prod-va6-data.adobe.io). Se encuadró aquí.
   - «Noche de juegos XL + Full premios»: más grande, en blanco y con sombra fuerte en las letras, sin placa ni oscurecer bordes.
   - Las fotos son de fotógrafos de Flickr; antes de publicar en redes conviene confirmar el permiso de uso.
   - Nano Banana: solo alcanzó a generarse una imagen (viernes 8 de Tobalaba); no se usa.

## Revisión de Cote del 29 dic, 23:14 (por Duet)

- Kennedy: las personas van arriba y se ven. La foto parte bajo el nombre de quien hace el show y se desvanece en la misma foto difuminada antes de las letras, así que no quedan letras encima de nadie.
- Frida: Selena del mismo tamaño que los demás dobles, con el brazo pegado al borde derecho, sin corte a la vista (su foto original llega solo al pecho). La distancia de la línea del medio se mide hasta las letras, sin el tilde (Thalía). En el post, «Todos los domingos» ya no toca los pies de los conejos.
- Tobalaba: sin cambios, salvo la franja gris del borde derecho de la foto de Juanes, que se quitó.
- Medido en las imágenes finales: la línea del medio queda a 0–2 px de la misma distancia en todas las cajas.

## Kennedy con los recortes del GC (Cote, 29 dic, 23:17–23:19, por Duet)

- No se usan más los recortes de los flyers. Cada caja lleva el mismo recorte transparente del artista que usa el GC (`fuente/recortes/2027-01-kc_*.png`; sábados desde `public/gc-vivo/foto/`, viernes desde las figuras del GC) y el fondo se recrea como en el GC: oscuro, con la luz del color del día arriba a la derecha (sábados morado, viernes 8 y 22 rojizo, viernes 15 y 29 amarillo). Sin difuminados ni desvanecidos.
- Una sola línea sobre el título: la fecha al comienzo y «Especial» / «Tributo a» al final, alineado con el final del título. Mismos portes y colores.
- Títulos completos: «Especial Salsa», «Especial 90s», «Especial 70s & Onda Disco» (en dos líneas para que quepa grande).
- La persona parte bajo el nombre de quien hace el show y llega al borde de abajo, como en el GC. La historia también va en 3 × 3.

## Correcciones de las 23:22–23:25 (Duet y Code 0)

- Kennedy: la cabeza parte justo bajo el nombre de quien hace el show (también en la historia: Salsa, 90s, Cranberries y 70s suben). Si el recorte no alcanza el borde de abajo, se alarga su última fila (la ropa). En Cranberries la cara queda sobre las letras. «Especial» / «Tributo a» van al margen derecho de la caja (Creedence incluido).
- Frida: los cuatro dobles con el recorte del GC (`fuente/recortes/2027-01-gcf_*.png`), con la misma altura de cabeza y la cabeza bajo el nombre de quien hace el show. Selena usa la foto completa de su flyer aprobado (la original de la web, a medio cuerpo, `gcf_selena2.png`), porque la del GC llega solo al pecho.

## Correcciones de las 23:31–23:34 (Cote por Duet)

- Kennedy: el título llega de lado a lado de la caja en todas (Aerosmith, Especial 90s, Creedence, Gipsy Kings y las demás). «Tributo a» / «Especial» vuelven a su porte de antes (la letra chica), a la derecha de la fecha. «Especial 70s & Onda Disco» en una línea de lado a lado.
- Kennedy, fotos: sin estirar, sin acercar y sin cortar a los lados. Julieta Venegas, Cranberries, Aerosmith y Creedence usan el mismo recorte del GC con su cuerpo completo (`fuente/recortes/2027-01-kf_*.png`, de cintura para arriba). Gipsy Kings, Especial Salsa y Especial 90s no tienen más cuerpo en su recorte: van enteros, sin inventar.
- Frida: nada cortado arriba, la persona apoyada en el borde de abajo y ninguna letra encima (se mide con la imagen). Celia con las mangas sólidas (solo se quitó la transparencia del recorte).

## Correcciones de las 23:39 (Code 0)

- Kennedy: «Especial 70s & Onda Disco» vuelve a 2 líneas grandes de lado a lado; la foto de Pincheira sube y se achica para que la guitarra quede sobre el título. En Aerosmith la foto también sube para que la guitarra no quede bajo el título.
- «Tributo a» / «Especial» con el mismo porte en el post y en la historia (proporcional al ancho de la caja, como en 025901d).
- Frida, historia: si el título choca con la persona, se achica primero el título de esa caja (hasta 62 %), no la persona; el nombre de quien hace el show puede quedar sobre un brazo.

## Correcciones de las 23:49 (Cote: «Sí, corrígelo», por Duet)

- Kennedy: Gipsy Kings con el recorte original de su foto (`fuente/gipsy-kings.png` → `kf_30.png`), de la cintura para arriba, con las dos manos enteras. «Tributo a» / «Especial» con el mismo porte, sobre una franja oscura para que se lean. Pincheira más grande: su cabeza puede subir al lado del nombre (que va a la derecha) y la guitarra queda sobre el título.
- Frida: Celia recortada de nuevo desde la foto original (`rev_cons/nurys.png`, BiRefNet), con las mangas limpias y de la cintura para arriba. El nombre de quien hace el show tampoco va sobre la persona (la foto se corre a la izquierda antes de achicarse). Los cuatro títulos de los dobles tienen el mismo porte.

## Historia de Frida, 23:56 (Code 0)

- Los cuatro títulos de los dobles vuelven a su porte (ya no se achican para dar espacio a la persona). En la historia el nombre de quien hace el show puede quedar sobre un brazo levantado.
- Consecuencia: Marc Anthony, cuya foto es muy ancha (brazo extendido), queda chico a la derecha del título, porque no hay espacio sin que el título lo tape. Decide Cote.
