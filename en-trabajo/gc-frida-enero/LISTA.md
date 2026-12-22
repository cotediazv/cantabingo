# GC e historias de Frida y GC de los viernes de Kennedy, enero 2027 (GLOSA real)

Lo armó Code 2 por pedido de Code 0. Lo aprobó el consejo por unanimidad (diseñador, abogado, marketing y público) el 22 dic, en la segunda vuelta.
Lo aplica Code 1 en la rama `claude/cartelera-enero-2027`. Las carpetas de aquí siguen las mismas rutas de esa rama.

## Copiar (agregar o reemplazar)

- `krbstage-web/flyers/gc/g/` y `t/`: 9 GC nuevos:
  - 2701-f08-marc-anthony, 2701-f15-celia-cruz, 2701-f22-thalia y 2701-f29-selena (este reemplaza al anterior).
  - 2701-f02, f09, f16, f23 y f30-canta-y-gana.
- 4 GC nuevos de los viernes de Kennedy, como Karaoke Night Show con su especial (pedido de Code 0, regla de toda la cadena). Los aprobó el consejo por unanimidad el 22 dic:
  - 2701-k08-karaoke-night-show-balada-italiana, 2701-k15-karaoke-night-show-salsa, 2701-k22-karaoke-night-show-90s y 2701-k29-karaoke-night-show-70s-onda-disco.
  - Solo Salsa lleva foto; los otros 3 van sin foto, como pidió Code 0.
- Las miniaturas `t/` de los 13 GC nuevos son la franja completa, con el logo KRB.
- `krbstage-web/flyers/gc/meni.html` (32 GC, con los viernes de Kennedy como «Karaoke Night Show · <especial>»), `vero.html` (11 GC) e `index.html` (con los conteos al día).
- `historias-1080/` → `en-trabajo/flyers-enero/entrega/historias-1080/`: 6 historias de Frida:
  - 01-02 Canta y Gana; 01-03 Tarde de juegos (reemplaza); 01-08 Marc Anthony; 01-15 Celia Cruz; 01-22 Thalía; 01-29 Selena (reemplaza).
- `historias-1080/2027-01-15_mercado-kennedy_karaoke-night-show-salsa_historia.jpg`: historia de Salsa (aprobada). Las de los viernes 8, 22 y 29 esperan las fotos de sus cantantes, porque sus flyers todavía tienen el recuadro vacío. Canta y Gana tiene una sola historia para los 5 sábados («SÁBADOS 2 · 9 · 16 · 23 · 30»).
- `public/gc-vivo/circ/`: círculos de «A continuación» del 15 de enero: `2027-01-15_frida_doble-de-celia-cruz.png` y `2027-01-15_kennedy_karaoke-night-show-salsa.png`.
- `krbstage-web/index.html` viene de mi rama, no de esta carpeta: arregla la hora y la fecha de la escena fija de OBS con los GC de enero (commit indicado en el mensaje).
- `public/gc-vivo/foto/2027-01-15_frida_doble-de-celia-cruz.png`: recorte limpio de Nurys, sin el letrero de neón. Reemplaza al actual.

## Segunda entrega (22 dic). La aprobó el consejo por unanimidad, salvo Thalía.

**Thalía (foto y círculo de 2027-01-22) NO se copia todavía:** está en arreglo y Code 2 avisará cuando la apruebe el consejo.


- Viernes de Kennedy con «ESPECIAL …» (pedido de Cote por Code 0): los 4 GC `2701-k08/k15/k22/k29-karaoke-night-show-*` ahora dicen «ESPECIAL BALADA ITALIANA», «ESPECIAL SALSA», «ESPECIAL 90s» y «ESPECIAL 70s & ONDA DISCO». Reemplazan a los de la primera entrega. `meni.html` dice «Karaoke Night Show · Especial …».
- Historia de Salsa con «ESPECIAL SALSA» (reemplaza).
- Tributos de los sábados de Kennedy: 5 GC nuevos `2701-k02-tributo-a-aerosmith`, `k09-tributo-a-julieta-venegas`, `k16-tributo-a-creedence`, `k23-tributo-a-cranberries` y `k30-tributo-a-gipsy-kings` (nombre en amarillo, «TRIBUTO A … POR <intérprete>»; los 4 viernes de Kennedy, sin «Fiesta 00:30»), y sus 5 historias (reemplazan; tabla con «Tributo 21:00», sin Fiesta).
- `public/gc-vivo/foto/2027-01-22_frida_doble-de-thalia.png` y `public/gc-vivo/circ/2027-01-22_frida_doble-de-thalia.png`: Thalía original (pedido de Code 1).

- Tobalaba (revisión contra la cartelera): los 4 GC `2701-t08/t15/t22/t29-noche-de-juegos` ahora dicen «NOCHE DE JUEGOS XL», «CON GONZALO DE SANTA MARÍA» y el especial de cada viernes («ESPECIAL KRB ROCK LATINO», «ESPECIAL KRB 90s», «ESPECIAL KRB POP LATINO» y «ESPECIAL KRB HITS 2000») + FULL PREMIOS. Reemplazan; `vero.html` al día.
- Historia de Tarde de juegos de Frida (01-03) con «Cierre 16:15» (reemplaza).

Sobran además: los GC de Piano Man de los viernes de Kennedy en `krbstage-web/flyers/gc/g/` y `t/` (ya no hay piano), y los GC de tributo anteriores que no tengan el nombre `2701-kNN-tributo-a-*`.

## Sobran (borrar en la rama de Code 1)

GC de `krbstage-web/flyers/gc/g/*.gif` y `t/*.png`:
- 2701-f02-marc-anthony, 2701-f08-julieta-venegas, 2701-f09-david-bisbal, 2701-f15-natalia-jimenez, 2701-f23-luis-fonsi, 2701-f30-alejandra-guzman.
- Viernes de Kennedy viejos: 2701-k08-karaoke-night, 2701-k15-karaoke-night, 2701-k22-karaoke-night, 2701-k29-karaoke-night.
- Jueves de Kennedy: 2701-k07-marc-anthony, 2701-k07-noche-de-juegos, 2701-k14-dua-lipa, 2701-k14-noche-de-juegos, 2701-k21-ricardo-arjona, 2701-k21-noche-de-juegos, 2701-k28-michael-jackson, 2701-k28-noche-de-juegos. Ya no salen en las listas.

Historias de `en-trabajo/flyers-enero/entrega/historias-1080/`:
- Jueves de Kennedy y Piano Man: 2027-01-07_mercado-kennedy_doble-de-marc-anthony, 2027-01-08_mercado-kennedy_piano-man, 2027-01-14_mercado-kennedy_doble-de-dua-lipa, 2027-01-21_mercado-kennedy_doble-de-ricardo-arjona, 2027-01-28_mercado-kennedy_doble-de-michael-jackson.
- 2027-01-02_frida-kahlo_doble-de-marc-anthony, 2027-01-08_frida-kahlo_doble-de-julieta-venegas, 2027-01-09_frida-kahlo_doble-de-david-bisbal, 2027-01-15_frida-kahlo_doble-de-natalia-jimenez, 2027-01-23_frida-kahlo_doble-de-luis-fonsi, 2027-01-30_frida-kahlo_doble-de-alejandra-guzman.

Círculos de `public/gc-vivo/circ/`:
- 2027-01-02_frida_doble-de-marc-anthony, 2027-01-08_frida_doble-de-julieta-venegas, 2027-01-09_frida_doble-de-david-bisbal, 2027-01-15_frida_doble-de-natalia-jimenez, 2027-01-23_frida_doble-de-luis-fonsi, 2027-01-30_frida_doble-de-alejandra-guzman.
- Jueves de Kennedy: 2027-01-07_kennedy_doble-de-marc-anthony, 2027-01-14_kennedy_doble-de-dua-lipa, 2027-01-21_kennedy_doble-de-ricardo-arjona, 2027-01-28_kennedy_doble-de-michael-jackson.

## Sin tocar

- Los domingos de Tarde de juegos de los GC (f03, f10, f17, f24 y f31) ya calzaban.

## Pendiente (fuera de este pedido)

- Marc Anthony, Thalía y Selena llevan la foto del artista famoso, igual que sus flyers. Code 0 le va a preguntar a Cote qué foto va.
- En Meni, los sábados de Kennedy (tributos) siguen con el GC viejo: sin «por» y con el nombre en crema. Lo decide Code 0.
- Faltan las fotos de los cantantes del 8, 22 y 29 de Kennedy. Cuando lleguen, se cambian en el GC y en el flyer al mismo tiempo.
- Al publicar, comprobar que cada «Descargar» baja el GIF nuevo.
