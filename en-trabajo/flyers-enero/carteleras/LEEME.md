# Carteleras de enero 2027, una por local (Code 2, 28 dic)

Pedido de Cote (por voz, vía Duet, 28 dic): «Que hagan la cartelera de los locales». Sin publicar.

- Molde: el MOSAICO de diciembre (`cartelera-fotos/mosaico.html`, el que eligió Cote el 1 dic). Una tarjeta por fecha con
  la foto de su flyer de enero, manchas de luces de colores, Frida con fondo magenta y morado más claro.
- Post 1080×1350 e historia 1080×1920. Sin versión al doble: los flyers de origen están en 1080 y al doble las fotos quedarían agrandadas más de 1,5 veces (regla de diciembre).
- Cabezas más arriba en Kennedy y en Frida (Cote por Duet, 28 dic: los artistas se veían «asomados»): cada foto se ubica por lo más alto de la cabeza (o de las manos levantadas), guardado en `F` como fracción del recorte, con un aire del 6 % del alto de la tarjeta (`ay`). Antes se centraba la cara al 30 %. Tobalaba y la tarjeta del domingo de Frida no cambian.
- Fotos: recorte de la parte de la foto de cada flyer de enero (Kennedy y Tobalaba, los de la página «Cartelera de enero»;
  Frida, los v5 aprobados el 22 dic, `../frida-v5/`). En Kennedy y en Frida se borró la cabecera del flyer (fecha, raya y logo) para dejar aire sobre las cabezas; la tarjeta de Selena lleva el fundido oscuro más alto para que se lea el texto; el 29 de Tobalaba usa el flyer nuevo de Hits 2000 (`../tobalaba-29/`).
- Textos: los de cada flyer («90s» y «70s» con la s minúscula, como en los flyers). Horarios: los de los flyers de enero (el domingo de Frida dice «Tarde de juegos», como su flyer; `cartelera-2027.js` dice «Juegos de Frida» y en Kennedy agrega «Fiesta 00:30», que los flyers no muestran: el GC en vivo y el «A continuación» sí la muestran).
- Qué va:
  - Mercado Kennedy: sábados 2, 9, 16, 23 y 30 (tributos) y viernes 8, 15, 22 y 29 (especiales). Los jueves están cerrados en enero.
  - Frida Kahlo: domingos 3 · 10 · 17 · 24 · 31 (Tarde de juegos, una tarjeta) y viernes 8, 15, 22 y 29 (dobles).
    Los sábados (Canta y Gana) no van: siguen en pausa y están en consulta con Cote.
  - Tobalaba: viernes 8, 15, 22 y 29 (Noche de juegos XL). El 29 es Especial KRB Hits 2000 (Robbie Williams, Juanes y Coldplay en historieta, sin nombres), en `../tobalaba-29/`.
- Se rehacen con `fuente/render-mosaico-enero.js` dentro de `en-trabajo/flyers-diciembre/cartelera-fotos/`, con los
  recortes en `ene/` (`DSF=2 OUT=ene-out node render-mosaico-enero.js kennedy:post kennedy:historia frida:post …`).
