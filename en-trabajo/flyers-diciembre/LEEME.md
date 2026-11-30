# Flyers de diciembre (Code 2, 30 nov) · SIN PUBLICAR

Orden de Cote (30 nov, por Code 0): «Empezar con los flyers». Los 3 locales, con la cartelera de diciembre de Programación
(`/api/prog/cartelera?m=2026-12`), con la plantilla de noviembre (`flyer.html`). Publicación 1080×1350 y historia 1080×1920.

- `salida/`: 24 flyers × 2 formatos = 48 JPG, nombrados `fecha_local_show_formato.jpg`, como los de noviembre.
- `vista-previa/`: una hoja por local y formato.
- Se rehacen con `python3 armar.py <cartelera.json>` (arma `jobs.json`) y `T=flyer.html node render.js`.

Sin fotos: Cote no mandó el enlace de la carpeta de Rodrigo. El lugar de la foto lleva el ícono del tipo de show
(el mismo de la cartelera vertical de Kennedy): micrófono = doble; batería y guitarras = tributo y especiales de rock;
teclado = Piano Man; bolita y dado = Noche o Tarde de juegos. Con las fotos, se cambia `foto` en `jobs.json` y se vuelve a generar.

Textos: el nombre del show tal como sale en la cartelera, sin lo que va entre paréntesis; «Doble de» / «Tributo a» arriba
del nombre. Horas y nombres de cada tramo: los de la cartelera de cada local. Lugar: el mismo de los flyers de noviembre.

Para revisar con Code 0 o Cote:
1. Jueves de Kennedy: la cartelera dice «20:15 Los Juegos de Kennedy» (en el flyer, «Noche de juegos 20:15»). Cote dijo
   «20 horas» para la cartelera vertical. ¿Se deja 20:15 o se corrige la cartelera?
2. Se dejaron fuera «00:30 fiesta» (Kennedy) y «Cierre» (Tobalaba y Frida), como en noviembre.
3. Piano Man va con un flyer por viernes (4, 11 y 18), porque el viernes 25 no hay actividad; en noviembre era uno solo,
   «Todos los viernes».
