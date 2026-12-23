# Karaoke: los conejos dentro del juego

La lista del karaoke es una fila de autos chocadores: cada canción pedida va en un auto conejo. «Ya cantó» hace avanzar la fila y el auto de quien cantó da la vuelta de honor y vuelve a boxes.

PROPUESTA PARA COTE. Solo storyboard: no cambia nada del karaoke ni de la sala light.

**Por qué esta idea y no «el conejo baterista o DJ».** En el bingo la pieza del juego es la bolita; en el karaoke la pieza es **el turno en la lista** (`st.list`: «Ahora canta», «Sigue», «Luego vienen»). Lo único que pasa de verdad en el juego es que alguien pide, espera, canta y la fila avanza con «Ya cantó». Si el conejo es el auto donde va tu turno, está dentro de la mecánica: la cola se ve como una parrilla y cada persona sabe cuál es «su» auto. El baterista que baila «al ritmo» tiene un problema real: ni el GC de OBS ni la tele ni `pv.html` reciben el audio ni el tempo de la pista, así que el baile iría desfasado de la canción, y desde 6 metros eso se ve barato y distrae a quien canta. Por eso **los conejos no bailan mientras alguien canta**: el baile se guarda para el aplauso, entre canciones (viñeta 4). Si Cote quiere el baile al ritmo, va como costo medio (botón «tap tempo» del DJ, ver Costo).

**Cómo se reparte el color (justo y sin trampa).** El auto lo pone el orden en que llegó el pedido, en rueda fija: Rojo 1, Celeste 2, Verde 3, Amarillo 4, Morado 5, y otra vez Rojo. El color queda pegado al pedido (por su ID de la planilla) hasta que se canta. El color nunca cambia el orden: el orden lo sigue poniendo la planilla y el DJ. Con la regla de equipos aprobada y en la sala de juegos (jueves en Kennedy), el auto es el del equipo de la persona; en la sala light no hay equipos y vale la rueda.

---

## Viñeta 1 · «Tu auto en la fila»

- **Momento del juego:** la persona toca «🎤 Enviar mi pedido» en la pestaña Karaoke de la sala light (`/api/karaoke/request`). Cuando su pedido aparece en la lista, el celular ya pinta el aviso de arriba (`.pkar-turn`): «Estás en la lista: tienes N personas antes», que cambia a «eres el siguiente» y después a «🎤 ¡Es tu turno! Te toca cantar» (`k.me.first` en `light-ui.js`).
- **Pantalla:** celular del público (sala light, `#/l/<local>`, pestaña Karaoke).
- **Captura base:** `test/e2e/pantallas.spec.js-snapshots/celular-karaoke-darwin.png` (390x844). Ojo: esa captura muestra el estado cerrado («En este momento no se están recibiendo pedidos»); el recuadro morado de arriba es el mismo lugar donde va `.pkar-turn`. Code 2 dibuja encima de ese recuadro, o saca la captura con la lista abierta y 4 pedidos (`test/e2e/fixture.json`).
- **Qué se ve:** el aviso de turno se vuelve un carril. A la izquierda, **tu auto** (PNG del conejo de tu color, con su número en el capó) y el texto «TU AUTO: CELESTE 2». Debajo, una fila de autos chicos de izquierda a derecha, **uno por cada persona antes que tú**, y el tuyo al final con borde dorado. Cada «Ya cantó» saca un auto de la punta y el tuyo avanza un lugar: la espera, que es lo más aburrido del karaoke, se vuelve algo que se mira. Con «eres el siguiente», tu auto queda primero y acelera en el lugar. Con «¡Es tu turno!», tu auto ocupa todo el ancho del aviso.
- **Qué hacen los conejos:** el tuyo, según tu color. Espera: quieto, parpadea. Avanza un lugar: se desliza 1 puesto (0,4 s), como un auto chocador. «Eres el siguiente»: rebote hacia adelante de El Turbo para todos los colores (es la señal de «prepárate», no el rasgo de un conejo). «¡Es tu turno!»: ojos felices + dos topones con orejas arriba (festejo común, 1,5 s), una sola vez.
- **Voz:** Sin voz. El celular no lleva sonido.
- **Luces (Code 4):** ninguna; es algo personal de cada celular.
- **Boceto para Code 2:** sobre `celular-karaoke-darwin.png`, reemplazar el texto del recuadro de arriba (x 12-378, y 30-180) por: auto de 72 px de alto a la izquierda (x 24), texto «TU AUTO: CELESTE 2» en Big Shoulders mayúsculas a su derecha; debajo, fila de autos de 36 px de alto con 6 px de separación (máximo 6 autos; si hay más, «+4» al inicio). El título «Karaoke Mercado Kennedy» y «Lista abierta» siguen arriba, sin tapar. No tocar el botón de KRB Kids (y 200-280) ni el formulario. Fondo noche #0c0b12 con línea dorada #f4bf5a arriba del recuadro.

## Viñeta 2 · «La fila de autos en la tele»

- **Momento del juego:** karaoke con lista. Tablero del DJ y tele del local (`views.karaokeFull`: «Ahora canta» grande a la izquierda, QR y «Luego vienen» 2, 3 y 4 a la derecha). Pasa mientras alguien canta.
- **Pantalla:** tele o tablero 16:9.
- **Captura base:** `karaoke-tablero.png` (está sin lista; Code 2 compone con 4 pedidos de nombres largos, o usa `test/e2e/pantallas.spec.js-snapshots/tablero-karaoke-darwin.png` si trae lista).
- **Qué se ve:** el espacio vacío bajo el QR (x 1172-1866, y 540-1000) es **la fila**: «Luego vienen» con un auto por persona, en vez del número 2, 3, 4 en el cuadrito. Cada fila: auto a la izquierda, nombre completo y canción a la derecha. Quien cantará se reconoce desde 6 m por el color de su auto, aunque no lea el nombre. En el bloque «Ahora canta», el auto del que canta queda estacionado abajo a la derecha, quieto.
- **Qué hacen los conejos:** todos quietos y callados (regla: nada se mueve mientras alguien canta, solo parpadean cada 4 a 6 s, desfasados entre sí para que no parpadeen juntos). El de «Ahora canta» tiene la barra LED del visor encendida suave y fija (no al ritmo: no hay audio en la tele).
- **Voz:** Sin voz. Nunca encima de una canción.
- **Luces (Code 4):** ninguna nueva durante la canción. Opcional: un tono suave del color del auto de «Ahora canta» en las luces de ambiente de Kennedy, fijo toda la canción (`karaoke_canta_<color>`, propuesta).
- **Boceto para Code 2:** sobre `karaoke-tablero.png` con lista: en `.kf-next` (debajo del QR) quitar el cuadrito con el número (`em`) y poner el auto de 140 px de alto, alineado a la izquierda de cada fila; nombre y canción corren a la derecha y se achican solos si no caben (nunca «…»). Máximo 3 filas (las que ya muestra hoy), 150 px por fila. En «Ahora canta», auto de 260 px de alto en la esquina inferior derecha del bloque (x 840-1100, y 730-990), por debajo del nombre: si un nombre largo baja hasta ahí, el auto se achica a 180 px o se esconde (gana el nombre). No tapar el QR ni «Escanea el código QR con tu celular» (x 1172-1866, y 221-502), ni el logo KRB | Mercado de abajo.

## Viñeta 3 · «Ya cantó: avanza la fila»

- **Momento del juego:** el DJ toca «Ya cantó» (`kc-done`, `/api/karaoke/accion` con `accion: 'cantado'`). Hoy el GC KARAOKE baja la franja, cambia el contenido y la sube de nuevo (`swap` de 650 ms en `views.karaokeGC`). Esa transición es la que se reemplaza.
- **Pantalla:** OBS/GC (GC Light en GC KARAOKE, `#/light-gc/<local>`).
- **Captura base:** `karaoke-gc.png`.
- **Qué se ve:** encima del borde de la franja, sobre la línea dorada, va estacionado el auto de «Ahora canta» (arriba del bloque central, a la derecha) y el de «Sigue» (arriba del bloque de la derecha). Al tocar «Ya cantó», en vez de bajar y subir la franja: el auto de «Ahora canta» sale derrapando por la derecha, el auto de «Sigue» avanza a su lugar y entra uno nuevo por la derecha al lugar de «Sigue». Los textos cambian mientras los autos pasan por encima. Es la misma jugada de siempre, pero ahora se entiende sin leer: el auto que estaba esperando pasó adelante.
- **Qué hacen los conejos:** los dos o tres de la fila, según sus colores. El que sale hace el festejo de su conejo de camino (El Turbo choca el borde y rebota, La Brisa trompo, El Chasquilla derrapa de lado, La Chispa salta, El Conde frena y hace la reverencia), dentro de 1,2 s. El que avanza acelera en el lugar al llegar. El nuevo entra quieto.
- **Voz:** Sin voz (la aplaude el animador o el DJ; la voz va en la viñeta 4 y solo si la pista no empezó).
- **Luces (Code 4):** `karaoke_avanza` (propuesta): barrido corto del color del auto que pasa a «Ahora canta», 1 s.
- **Boceto para Code 2:** sobre `karaoke-gc.png`. Auto de «Ahora canta»: 150 px de alto, apoyado en la línea dorada (base en y 821), en x 1200-1320 (lado derecho del bloque central, lejos de «¡PIDE TU CANCIÓN!», que termina en x 960). Auto de «Sigue»: 110 px de alto, base en y 821, en x 1720-1810. Dibujar en tres cuadros: (a) estacionados; (b) el rojo saliendo por x 1920 con rastro de derrape, el celeste a medio camino entre x 1720 y x 1200; (c) celeste en «Ahora canta», verde nuevo entrando en «Sigue». No tapar el QR chico ni «Escanea el código QR con tu celular» (x 88-236, y 597-790), ni «MERCADO KENNEDY / KARAOKE» de la etiqueta morada, ni ningún texto de la franja. La parte de arriba es la cámara: los autos ocupan menos del 15 % del alto y nunca suben de y 670.

## Viñeta 4 · «Vuelta de honor» (el que cantó)

- **Momento del juego:** el mismo «Ya cantó», en la pantalla vertical del local (`#/light-v/<local>/karaoke`, con lista: karaoke a pantalla completa). Es el «ganador» del karaoke: quien acaba de cantar. Dura lo que queda antes de que el DJ ponga la pista siguiente.
- **Pantalla:** vertical 9:16 del local (más el celular de quien cantó).
- **Captura base:** `karaoke-vertical.png`.
- **Qué se ve:** el espacio vacío del medio (y 620-1440) es la pista: los autos de la fila suben en diagonal desde abajo hacia «Ahora canta». Al «Ya cantó», el auto de quien cantó hace una vuelta de honor (cruza la pantalla de izquierda a derecha, 1,5 s) y los cinco conejos aparecen un instante en la línea de boxes, abajo, haciendo dos topones con orejas arriba: el aplauso de la marca, que la gente puede imitar en la mesa. Después la fila avanza un lugar. En el celular de quien cantó: «¡CANTASTE! Tu auto volvió a boxes» y, si ya tenía 2 canciones, se abre el formulario «Pide otra canción» (es la regla real del límite de 2, `k.me.max`: el auto que vuelve a boxes libera su lugar).
- **Qué hacen los conejos:** el de quien cantó, vuelta de honor con su festejo propio. Los 5 juntos, festejo común 2 s (única vez que salen los cinco, como pide la regla 7: es el festejo). Nunca reaccionan a si la canción salió bien o mal: el aplauso es el mismo para todos.
- **Voz (opcional):** 🎙 HABLA EN VIVO, el conejo del auto que dio la vuelta, solo si la pista siguiente no empezó: «¡ESO, ESO!» (La Chispa) o la frase del conejo que toque. Nunca el nombre de quien cantó.
- **Luces (Code 4):** `karaoke_aplauso` (propuesta de la v1): destello de 2 s del color del auto que dio la vuelta, y vuelve solo al estado del karaoke.
- **Boceto para Code 2:** sobre `karaoke-vertical.png`. Fila: hasta 4 autos de 200 px de alto en diagonal de abajo a la izquierda (x 120, y 1280) hacia arriba a la derecha (x 760, y 680), cada uno con nombre completo debajo en Big Shoulders (se achica si no cabe). Vuelta de honor: el auto que cantó a 320 px de alto, cruzando a la altura y 1000, con estela de su color. Boxes: los 5 autos de 120 px en fila en y 1300-1420 (Rojo, Celeste, Verde, Amarillo, Morado), encima del recuadro del QR y sin tocarlo. No tapar el bloque «¡PIDE TU CANCIÓN!» / «Ahora canta» (y 250-590), el recuadro del QR con «Escanea el código QR con tu celular» (y 1465-1815) ni los logos de abajo.

---

## Costo de hacerlo

**Medio en total; la versión barata es bajo.**

- **Bajo (PNG actuales y CSS):** autos como imágenes que se deslizan con `transform` y `transition` (sirve en el Chrome antiguo de los decos). Las viñetas 1, 2 y 3 completas y la fila de la viñeta 4. El número en el capó va como etiqueta encima del PNG. El color por pedido es un dato chico en el servidor (ID del pedido → color, en `karaoke.js`, se manda en `/api/karaoke`). Ojo: los renders `gp-auto-*-heroe.png` pesan 170-181 KB y la regla de los decos es menos de 150 KB: hay que sacar copias chicas (240 px de alto, unos 30-40 KB). Eso es trabajo, no créditos.
- **Medio (sprites o vistas nuevas):** la boca LED y los ojos (feliz, «X», etc.) como capa aparte sobre el visor; el auto visto de lado para que «salga por la derecha» de verdad (con el render de frente se ve deslizándose, que en un auto chocador igual se acepta); el trompo de La Brisa necesita la hoja de 32 ángulos; el baile «al ritmo» necesita un botón «tap tempo» en el panel del DJ (toca 4 veces y los conejos siguen ese pulso), sin eso no hay ritmo que seguir.
- **Alto (3D o física):** autos en 3D (GLB) moviéndose en la tele o choques con física. No hace falta para esta idea y no corre bien en los decos.
- **Versión barata que conserva la idea:** la fila de autos con PNG chicos en la tele, en la vertical y en el celular («tu auto» y cuántos autos antes), y en el GC el auto de «Ahora canta» y «Sigue» que se desliza al «Ya cantó». Sin expresiones, sin voz y sin baile. Ya es la mecánica completa: el turno es un auto.

## Riesgos de juego

1. **Legibilidad desde 6 m:** a 140 px de alto en una tele de 55" el auto mide unos 9 cm: se lee el color, no el número del capó. El color manda, y en la rueda dos pedidos seguidos nunca tienen el mismo color. Los nombres siguen siendo lo principal y nunca se achican por el auto: si no caben los dos, se esconde el auto.
2. **Ritmo del DJ:** la animación de «Ya cantó» tiene que durar lo mismo o menos que hoy (1,2 s contra 0,65 s + subida) y no espera a nadie: si el DJ toca «Ya cantó» dos veces seguidas, los autos saltan directo a su lugar final. El panel del DJ no recibe ningún botón nuevo (la versión barata no tiene voz).
3. **Justicia:** el color nunca da prioridad y el conejo nunca mueve la fila. Cuando el DJ usa Subir o Bajar, los autos cambian de lugar **sin animación**: si se ve un auto adelantando a otro, la mesa que pidió primero va a reclamar que «alguien se coló». Tampoco hay reacción distinta si se cantó bien o mal: mismo aplauso para todos, nunca burla.
4. **Equipos de color:** en la sala light no hay equipos, así que «tu auto» es solo un distintivo de turno y no suma puntos (el karaoke no es competencia y no debe serlo). En la sala de juegos, si Cote aprueba los equipos, el auto toma el color del equipo; si en una fila salen tres del mismo equipo seguidos, se pierde la lectura por color y queda solo el orden (aceptable).
