# Canta y Gana · La Lotería del Despecho · sábados en Frida Kahlo

Pedido de Cote (28 dic, por Duet): «Estoy entre la uno y la 3. ¿Me puedes hacer un flyer de cada uno con la información correcta para ver cómo se ve?» Son las propuestas A y C de la página «Canta y Gana · La Lotería del Despecho». Son solo para ver cómo se ven: no se publican.

- `canta-y-gana-propuesta-A_{post,historia}.jpg`: la reina en el escenario.
- `canta-y-gana-propuesta-C_{post,historia}.jpg`: la reina y sus amigas en la mesa.
- `hoja.jpg`: las cuatro juntas.
- Formato de los flyers v5 de Frida (aprobados el 22 dic): fecha arriba con raya dorada, logo de Frida, título grande, tabla de horarios, «Qinto · Cenco Costanera» (JetBrains Mono 30 px negrita, «Cenco Costanera» en #ff8cc6) y logo KRB.
- Información, tal como la dijo Cote: Canta y Gana, La Lotería del Despecho, sábados desde enero 2027; 19:30 Previa, 20:00 Juegos y despecho, 22:00 Karaoke interactivo, 00:00 Cierre.
- Las imágenes son las mismas de las propuestas (creadas con IA); no se gastó Nano Banana en estos flyers.
- Fuente: en `fuente/` están `flyer.html`, `render.js`, `frida-logo.png`, `krb.png`, `a.jpg` (propuesta A, foto original) y `c.jpg`. Para armar: `node render.js '[{"id":"A","foto":"a.jpg","fyp":"280","fyh":"60"},{"id":"C","foto":"c.jpg","fyp":"170"}]'`, que saca PNG; los JPG se guardan con calidad 92.

Para que decida Cote (no está en estos flyers):
1. `cartelera-2027.js` (22 dic) dice para los sábados de Frida: Música 19:00 · Previa en vivo 19:30 · Juegos y despecho 20:00 · Karaoke interactivo 22:00, sin cierre. Hoy Cote dijo: 19:30 previa, 20:00 juegos y despecho, 22:00 karaoke interactivo, 00:00 cierre. Si vale lo de hoy, hay que cambiarlo en toda la cadena.
2. Los sábados de Frida siguen en pausa en `cartelera-2027.js`; elegir A o C no la levanta.
3. Fallas de la IA que hay que limpiar antes de publicar la que se elija: en A y en C, las bandas de la reina tienen letras inventadas; en A, además, los micrófonos rosado y verde tienen dos mangos (el rosado pegado a un pie) y la reina tiene un cilindro dorado grande en la cintura. En A, además, el letrero de neón tiene al lado de la cabeza de la reina una firma falsa («Nehuea»); se probó borrarla y el relleno dejaba manchas y le cambiaba el pelo a la cantante de la derecha, así que se dejó la foto original: se limpia a mano (Photoshop) si se elige A.

Diferencia con el v5: la fecha de arriba va en 50 px (en el v5, 58 px) para que la raya dorada mida al menos 150 px, porque «Sábados · desde enero 2027» es más largo que «Viernes 29 · Enero».
