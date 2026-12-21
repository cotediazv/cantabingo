# Grand Prix: lista de Cote para el miércoles (20 dic, prueba de la noche)

Estado 21 dic: Cote recuperó el plan («luz verde para hacer todo lo necesario»). El punto 9 (acelerador a la mitad del rango) YA está publicado (b56aa6c). La imagen aprobada está en docs/entregas/gp-21dic/afiche-aprobado.jpg y su escena 3D (three.js + gp-auto3d.js, pilotos conejo con visor) en docs/entregas/gp-21dic/afiche-3d/ (copiar ahí public/vendor/three.min.js y public/gp-auto3d.js para abrirla).

Cote: «no lo mandes a hacer todavía; anda acumulando y después lo das ordenado».

1. Grilla: animación de los autos llegando a su casilla, didáctica (HECHA por Code 1, sin publicar: f57dfe4).
2. Cierre de la clasificación: cuando se sabe la pole, cambiar de escena con más color, celebrar al que gana la pole; no seguir con la pantalla de los toques.
3. Pantalla completa: si el piloto se sale y vuelve, no debe quedar en negro.
4. Sonido de la pantalla: suena como computador pegado.
5. Repetición al terminar la carrera: 30 s con lo mejor, tomas onboard y desde afuera.
6. QR: está sobre el 5.º lugar; ubicarlo mejor, sin fondo blanco (mientras se lea), integrado a la paleta con borde fucsia como la línea.
7. Junto al título «Grand Prix», un auto enchulado (el mismo diseño de los autos de carrera, tipo ganador).
8. Video animado de 1 minuto o menos, didáctico, que muestre el circuito y los autos antes de invitar a jugar («primero la miel, después el llamado»).
9. Acelerador: el mismo esquema en la mitad del rango; 100 % apenas pasados los 45°, para que no se echen hacia adelante y se les vea la cara. Freno a 90° igual.
10. Choques: mantener el aviso de color contra el muro y sumar rebote elástico suave (como pelotas de goma) contra la barrera y entre autos.
11. Hubo mucha ventaja del primero (revisar equilibrio).

Ya publicado esta noche (81663f3): 3-2-1 en la clasificación; nombre y apellido en el GC y tablas (solo nombre en los autos); aviso de bloquear la rotación.
12. QR de emergencia: pestaña minimizada abajo con un QR para meter a una persona directo al juego en curso (con su nombre), sin pasar por el concurso; también si el celular perdió la entrada (navegación privada o página cerrada) y al reescanear entra como otra persona.
13. Grilla con cámaras: primero mostrar los autitos «con cariño», de cerca (cámara en la meta mirando cómo llegan, cámara desde adentro hacia el público), autos enchulados y pilotos vestidos de su color; un clip de entrada gloriosa con cambios de ángulo, pilotos como héroes; después la vista de arriba con las posiciones.
14. Más espíritu de juego (tipo juego de karts / película de autos): cada auto con su personaje y personalidad, diseños propios (no de Nintendo ni de Pixar).
15. Logo: junto al título «Grand Prix», un auto (igual al de carrera).
16. Tabla de resultados (foto de Cote): el auto de cada equipo al lado izquierdo de su color, mirando hacia el borde de la tele (no hacia adentro). El QR otra vez queda encima de la fila del 5.º lugar.
17. Onboard: el auto de adelante (verde) va tiritando cuando lo sigues de cerca.
18. Tele: se ve como una sombra alrededor de los autos, poco natural (revisar después de recargar; los PNG ya no tienen la sombra difusa).
19. Volante incómodo tan acostado (mirando hacia arriba); ver punto 9 (acelerador en la mitad del rango).
20. Fluidez: un poco más fluido; se nota lento como por segundo (cuadros por segundo del onboard).
21. Se cerró la pantalla del piloto en plena final (pantalla completa / página).
22. En el podio y las animaciones, el auto de cada equipo (ej. el auto rojo sobre «Equipo Rojo»).
23. Pantalla «Eres el piloto del Equipo Rojo»: el autito chico cambiarlo por un auto increíble, casi realista (diseñador).
24. Esa misma pantalla: nada de instrucciones internas; letras grandes y simples de lo que viene, p. ej. «Ahora tu pantalla se vuelve un botón: tócala lo más rápido posible durante 60 segundos».
25. Pantalla del tap: que aparezca antes y se explique sola desde que se despliega; las instrucciones iniciales ya en esa misma pantalla.
26. Onboard: la batería de un color distinto al del acelerador (se confunden); el acelerador al centro de la pantalla.
27. Clasificación: cada tap con un efecto visual (rayos o destello que sale del dedo).
28. FALLA: la carrera partió con el volante del piloto apagado (vol=0) y en la carrera no le apareció el botón para activarlo; tocar la pantalla no bastó. El volante tiene que activarse antes de largar y la largada no debe partir sin él (o mostrar el botón grande en carrera).
29. FALLA: con el volante encendido y la carrera corriendo, no apareció el video (onboard) en el celular del piloto.
30. Pantalla del piloto antes de largar, «menos es más» (nadie lee arriba de un escenario):
   - Arriba solo «Largas 1.º» (sin «Así quedaste en la clasificación»); abajo «Tu escudería es el Equipo Rojo».
   - Sacar «Acostado acelera / A 45° neutro / Parado frena / Gíralo para doblar».
   - Sacar el texto verde («Volante encendido · Activa el bloqueo de rotación…») y el amarillo («toma el celular con las dos manos en 45»).
   - Un solo botón grande, siempre en el mismo lugar, que guía paso a paso: «Toca aquí» → permiso → «Toca aquí» → pantalla completa → listo. Si se sale, el mismo botón para volver.
   - El permiso del volante parece que quedó escondido (iPhone).
   - El aviso del bloqueo de rotación debe servir para iPhone y Android (no discriminar).
31. Tele: los autos no calzan con la pista (la pista está espectacular); parecen fantasmas de Pac-Man, se ve como Atari; sombras blancas sin sentido. El auto es lo más importante: que lo trabajen expertos.
32. Sonido de la tele: horrible.
33. Lo que SÍ queda igual: las letras, los GC y el diseño general («me encanta, está perfecto»).
34. Pantalla de la autorización del volante: sacar toda la cantidad de textos; solo el paso que toca (ver punto 30).
35. Paso a paso del volante, como lo dictó Cote: «Activa» → tac, se despliega el permiso → «Dale permiso» → después una animación que muestra con el dedo dónde bloquear la rotación. Ideal: detectar la marca del celular (iPhone, Samsung, etc.) y mostrar cómo se hace en esa marca; si es muy complejo, una explicación universal simple (buscar si existe una forma más universal).
36. FALLA repetida: entre la carrera 1 y la 2 el volante del piloto quedó apagado de nuevo (vol=0) y la carrera 2 no pudo largar.
37. Desde que el piloto activa el volante y entra a pantalla completa, NO se le tiene que salir la pantalla completa en todo el juego (entre carreras incluido). El volante (joystick) se mantiene siempre; si hay que mostrarle algo (resultado, puesto, eliminado), que sea dentro del video.
38. Siempre que se nombre un equipo, el nombre va en el color de su equipo (ej. «Equipo Celeste ganó 400 puntos» con letras celestes; «Equipo Rojo» en rojo). En todas las pantallas.
39. Eliminados en las tablas: en vez de escribir «eliminado» en la celda, la fila de otro color y tachada (con una línea encima).
40. Ojo: grabar la pantalla del celular mientras se juega ocupa la tarjeta de video del teléfono; puede ser la causa de que se cerrara el video del volante. Probar sin grabar.
41. Onboard: todavía se ve muy básico; pulir lo que hay para que se vea más realista (pista, autos, luces, entorno). Dentro de las posibilidades (que siga fluido en el celular).
42. Para el miércoles, el especialista en sim racing al frente: mejorar gráficos, vistas e interacciones para que sea espectacular. Cote: «ya funciona súper bien».
43. Cote: «Es manejable… Mucho más interesante que el Gran Premio. Este es el camino. Pero ahora gráficamente tenemos que pegarnos un upgrade». Investigar herramientas que mejoren la experiencia sin forzar el celular (lista inicial de Code 0 abajo, para que la revise el especialista en sim racing).
   - Autos 3D de verdad en formato glTF, comprimidos con Draco/Meshopt; texturas KTX2.
   - Cielo y reflejos con un mapa de entorno HDRI (una sola imagen) en vez de luces calculadas.
   - Luces y sombras de la pista «horneadas» en las texturas (se ven caras, cuestan casi nada).
   - Postproceso liviano (pmndrs/postprocessing: brillo de luces, un poco de desenfoque de velocidad) solo si el celular aguanta.
   - Instancing y nivel de detalle (LOD) para público, gradas y árboles.
   - Rebote de los autitos chocadores: física simple propia o Rapier (wasm), solo si hace falta.
44. Idea de Cote: los celulares aguantan video 1080 si hay buen internet; el tema es cómo se genera sin cargar el celular. Opción a evaluar: dibujar el onboard en un servidor y mandarlo como video a cada piloto (como juego en la nube). A revisar el miércoles: costo de un servidor con tarjeta gráfica (Render Starter no tiene), el retraso volante→imagen (en carrera importa) y el wifi del local. Alternativa: dibujarlo en el celular, más pulido.
45. Onboard: todo se ve muy pixelado y poco realista, «como los videojuegos de los 80». Revisar la resolución con que se dibuja (hoy baja a menos detalle para que sea fluido) y los bordes (suavizado).
46. Opción de Cote para el punto 44: usar su computador de la casa (siempre conectado, buen internet) como servidor que dibuja el onboard y lo manda como video. Revisar: qué tarjeta gráfica tiene, la subida de su internet (5 videos a la vez), el retraso casa→local y que quede encendido en cada show.
47. Idea de Cote: aplicarle al video en vivo un mejorador tipo IA. Nano Banana no sirve en vivo (tarda segundos por imagen). Lo que sí existe en vivo: los mejoradores de las tarjetas NVIDIA (DLSS, RTX Video Super Resolution) si el onboard se dibuja en un computador con NVIDIA (punto 46).
48. DECIDIDO por Cote: usar IA (tipo Nano Banana) ANTES, no en vivo: pasar por ahí todas las imágenes de las vistas (desde adentro, desde afuera, desde el público, la pista, los autos, el entorno) para darles más carácter y realismo; el juego solo las muestra, así queda liviano. Complemento: mejorador en vivo (DLSS de NVIDIA / FSR de AMD) solo si se dibuja en el computador de Cote.
49. Afiche/gigantografía estilo película: prueba hecha con los autos 3D aprobados (render propio). Falta: personajes con personalidad, colores más fuertes, entorno con público y luces; Cote recuerda que hay Adobe Photoshop (conector Adobe) para pulirlo; con créditos de imágenes, pasarlo por IA.
50. Pilotos: parecen Playmobil; tienen que verse como pilotos de verdad (o personajes con personalidad) y mirar hacia adelante (en el modelo 3D la visera del casco mira hacia atrás).
51. Cote sobre el afiche: «lo único que quiero que mejore es que cada piloto sea un personaje» (personajes propios con personalidad, en vez de la figura de casco; mirando hacia adelante).
52. Personajes de los pilotos (para el diseñador): conejos medio robóticos, con el mismo casco y orejas (prueba en el afiche: orejas metálicas del color del equipo, visera mirando hacia adelante). Cote: «me gustan».
53. Traje de los pilotos: como los de carrera con auspiciadores, pero los auspiciadores son los juegos de la sala (Bingo, El Rosko, Karaoke…) o KRB. La prueba de un parche en el pecho no gustó: que lo diseñe el diseñador.
54. Afiche (versión que le gustó a Cote, en la página de enlaces): gran angular, autos más cerca, conejos robóticos. Falta decidir: antiparras o visor (no los dos).
55. APROBADA por Cote («Esta es», 21 dic): la imagen final del video de llegada — pilotos conejo con VISOR (no antiparras), autos de frente, el rojo al medio y adelante, gran angular, público, confeti, «GRAND PRIX · La carrera por el Gran Premio». Archivo: gv/aprobada.jpg y gv/llegada.mp4 en la página de enlaces.
