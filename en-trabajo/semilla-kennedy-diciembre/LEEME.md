# Video semilla de la pantalla vertical de Mercado Kennedy: cartelera de diciembre

Orden de Cote por Code 0 (1 dic): «Una vez aprobados empezar a pasar la cartelera vertical por las pantallas de kennedy». **No publicar** hasta que Code 0 avise que Cote aprobó todo (regla «Mientras no este todo aprobado no se sube nada»).

- `semillas/vertical-kennedy-c20261201.mp4`: la historia 1080×1920 de la cartelera mosaico de Kennedy de Code 2 (rama claude/gallant-hopper-3bnslm, 69bf8d3, `public/flyers/2026-12/2026-12_mercado-kennedy_cartelera_historia.jpg`), con un zoom muy lento (hasta 4 % y de vuelta, con curva suave) para que el bucle no tenga salto.
- Regla de videos de Cote: 720×1280, 30 cps, sin audio, H.264 Main 3.1, CRF 27, tope 0,9 Mbps. Son 24 s, ~0,5 Mbps y 1,5 MB.
- Se borró la semilla anterior (`vertical-kennedy-c20261129.mp4`): una sola semilla por pantalla.
- `captura-inicio-y-zoom.jpg`: el primer cuadro y el del segundo 12 (zoom máximo).
- Para rehacerlo con el JPG final: `ffmpeg -loop 1 -framerate 30 -i cart.jpg -vf "scale=2160:3840:flags=lanczos,zoompan=z='1+0.04*(1-cos(2*PI*on/720))/2':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=30,format=yuv420p" -frames:v 720 -an -c:v libx264 -profile:v main -level 3.1 -preset slow -crf 27 -maxrate 900k -bufsize 1800k -movflags +faststart vertical-kennedy-c<fecha>.mp4`

## Versión ANIMADA (Cote: «Ojala algo animado»), muestra para revisar

- `muestra-animada-kennedy.mp4`: 36 s en bucle, 720×1280, 30 cps, sin audio, H.264 Main 3.1, CRF 27, tope 0,9 Mbps (sale a ~0,3 Mbps, 1,3 MB).
- Qué pasa: las manchas de luz de colores del fondo se mueven despacio todo el tiempo (vuelven a su lugar al final del bucle); a los 0,6 s baja el logo de MERCADO KENNEDY con «Cartelera · Diciembre»; desde los 2,4 s las 8 tarjetas aparecen una a una (suben y se encienden con un destello); a los 10,4 s entra el pie (horarios, lugar, KRB Stage); de 12 a 33 s queda la cartelera completa, con un acercamiento muy lento de cada foto y un barrido de luz por las tarjetas cada tanto; de 33,4 a 35 s todo se apaga y el bucle vuelve a empezar.
- Las tarjetas son recortes exactos de la cartelera aprobada (2026-12_mercado-kennedy_cartelera_historia.jpg de d06953c); el logo, los horarios y el pie se dibujan con la misma letra y medidas de la cartelera (mosaico.html de Code 2). Con todo a la vista se ve igual a la aprobada.
- `muestra-animada-cuadros.jpg`: cuadros en 0, 1,5, 3, 5, 8, 11,5, 20, 33, 35 y 35,9 s.
- `animacion/anim.html` + `animacion/grabar.js`: se graba cuadro a cuadro con Playwright y se arma con ffmpeg (necesitan junto a anim.html: aprobada.jpg, logo-kennedy.png y krb-stage.svg).
- Si Cote la aprueba, reemplaza a `semillas/vertical-kennedy-c20261201.mp4` (la del zoom).

## Cartelera animada + historias (Cote: «Luego que vayan pasando los flyers de historias uno por uno despues de la transmision»), muestra

- `muestra-cartelera-e-historias.mp4`: 81,5 s en bucle, 720×1280, 30 cps, sin audio, H.264 Main 3.1, CRF 27, tope 0,9 Mbps (~0,46 Mbps, 4,7 MB).
- Orden: la cartelera animada (36 s) y después las historias de los flyers de Mercado Kennedy de main, una por una, 5,5 s cada una con un acercamiento muy lento (3,5 %) y fundido de 0,5 s: Noche de juegos (jue 3 · 10 · 17), George Michael, Piano Man, INXS, Miguel Bosé, Jesse y Joy, Bee Gees, Chayanne y Luis Miguel. Al final funde al primer cuadro de la cartelera, así el bucle no salta.
- Se arma con ffmpeg (zoompan por historia y una cadena de xfade); ver el commit.

## Versión más clara (Cote: «La siento un poco oscura»; «El resto aprobado»)

- `muestra-cartelera-e-historias-clara.mp4`: igual en orden, tiempos y transiciones (81,5 s, 4,8 MB, ~0,47 Mbps), pero más clara.
  - En la cartelera animada, el fondo es menos negro (la esquina de abajo pasa de 3 a 20 de luz, en una escala de 0 a 255), las manchas de luz son un 50 % más intensas y un 12 % más grandes, y las tarjetas van un 12 % más claras.
  - En las historias, una curva que levanta las sombras y los medios sin tocar los blancos (los píxeles quemados quedan iguales: 0,86 % contra 0,80 % del original; con un brillo parejo habrían subido a 4,5 %) y un poco más de color.
- `muestra-clara-antes-y-despues.jpg`: arriba la anterior y abajo la nueva, en los mismos segundos.
- `animacion/anim.html` quedó con los valores nuevos.
- Falta el render final con George Michael corregido (Code 2) antes de publicarla como semilla `c20261201b`.

## Render final, listo para publicar cuando Cote apruebe

- `final-c20261201b.mp4`: igual a la muestra clara (mismos ajustes de luz, orden, tiempos y transiciones) pero con las imágenes de Code 2 en 98109bf: la cartelera de Kennedy y la historia de George Michael, con el recorte corregido, y la historia de Bee Gees de 6e98a65, más grande, al tamaño de Chayanne (Cote: «Todo bien pero bee gees tienen que estar al porte de chayanne»). Son 81,5 s, 720×1280, 30 cps, sin audio, H.264 Main 3.1, CRF 27, tope 0,9 Mbps (~0,47 Mbps), 4.645.719 bytes. La historia de Bee Gees va sin acercamiento, quieta, porque con el 3,5 % el codo derecho de Robin quedaba cortado (regla de Cote: no cortar a los artistas); así conserva el margen del flyer (unos 10 px a 720 de ancho). `final-c20261201b-bee-gees-cuadro.jpg` es su cuadro.
- Al publicar: `semillas/vertical-kennedy-c20261201b.mp4` = este archivo, borrar `semillas/vertical-kennedy-c20261201.mp4` (una sola semilla) y subir junto con 6e98a65 de Code 2 (contiene 98109bf).

### Orden final (Cote: «Quiero que termine con la noche de juegos»)

- Cartelera animada → George Michael → Piano Man → INXS → Miguel Bosé → Jesse y Joy → Bee Gees → Chayanne → Luis Miguel → **Noche de juegos** → funde a la cartelera. Tiempos, luces y transiciones igual.
- La Noche de juegos también va sin acercamiento: con el 3,5 % se cortaba la bolita «47» del borde izquierdo (igual que el codo de Robin en Bee Gees).
- `final-c20261201b.mp4`: 81,5 s, 4.389.951 bytes (~0,43 Mbps). `final-c20261201b-cierre.jpg`: cuadros en 39 s (primera historia, George Michael), 75 s (Luis Miguel), 78 s (Noche de juegos), 80,8 s (fundiendo a la cartelera) y 81,4 s (vuelve al primer cuadro de la cartelera).
