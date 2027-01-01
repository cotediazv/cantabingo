# Sala de juegos — guía para continuar el trabajo

Plataforma web para shows en vivo de KRB Stage (locales **Frida Kahlo**, **Kennedy** y **Tobalaba**).
Sitio: https://cantabingo.onrender.com · Render (plan Starter, disco de 1 GB) · se despliega solo al subir a `main`.
Al Render donde está el servicio cantabingo se entra con la cuenta **«Cote Díaz»**, no con la cuenta KRB (Cote, 28 nov, por Code 0).

Este archivo es el **índice**: reglas de trabajo, seguridad, días de uso y cómo probar y publicar. El detalle de cada juego y pantalla está en `docs/` (ver «Índice de temas»). Antes de tocar un tema, leer su archivo de `docs/`. Al agregar o cambiar una regla de un tema, escribirla en su archivo de `docs/` (lo vigente arriba; lo reemplazado, en «Historia» al final) y, si es una regla de trabajo, también aquí.

## Quién es quién

- **Cote**: el dueño. **Code 0** (Code Cero): gerente de los codes y socio de Cote; puede revisar todos los registros.
- **Code 1** = este chat (Sala de juegos). **Code 2** = guía de código de la página web. **Claude 1** = karaoke, planillas y GC (antes «Claude (karaoke)»). **Claude 2** = desarrollo y publicación de la página web.
- **Code 3** = programación (cartelera y turnos); **Claude 3** = su asistente por voz con Cote (registro propio). **Code 4** = luces de Kennedy.
- **Gabriel** (`gabodiazc`, hijo de Cote) desarrolla juegos en su propia rama; se revisan y se publican con el «publica» de Cote.
- Texto completo: `docs/trabajo-con-cote.md` («Equipo») y `docs/coordinacion.md`.

## Cómo trabajar con Cote (el dueño)

Texto completo de cada regla, con sus citas: `docs/trabajo-con-cote.md`.

- Responder **siempre en español**, simple y paso a paso, sin distracciones.
- No agregar nada que Cote no haya autorizado, no interpretar más allá de lo que dice y no cambiar sus palabras. Se puede opinar, pero se implementa lo pedido.
- **Publicar** (subir a `main`): si Cote da una instrucción y no hay dudas, se prueba en una rama aparte y se publica de una, sin esperar el «publica» (19 y 21 nov). Si hay dudas, se pregunta antes y se publica después de la respuesta.
- **Code 0 es el gerente y socio de Cote** (28 nov): una orden de Code 0 (por el Registro o por mensaje de su sesión) vale como una de Cote, también publicar. Se le responde siempre y se le avisa al terminar cada orden (mensaje a su sesión y fila «PARA CODE 0» en el Registro). Las reglas de seguridad siguen igual.
- **Todo queda escrito completo en el Registro** (Cote por Code 0, 28 nov): cada mensaje a Cote en el chat va también, completo y no resumido, como fila del Registro, y se avisa a Code 0 cada vez. Sin claves ni montos.
- No publicar durante un evento en vivo salvo que él lo pida. No repetir el aviso de que cada publicación reinicia el servicio.
- Cuida el consumo: si pide conversar primero, conversar antes de hacer trabajo pesado.
- **El consejo KRB aprueba por unanimidad** (20 dic): todo trabajo pasa por los miembros del consejo que correspondan (agentes en `.claude/agents/`) antes de decirle a Cote que está listo; solo con todos aprobando se le pasa. Los expertos responden por el juego completo (20 dic): tele, celular del piloto, celular del público, OBS, panel y sonido, no solo lo que cambió. Texto completo: `docs/trabajo-con-cote.md`.
- **Optimizar recursos** (20 dic): lo claro se hace una vez y bien; el consejo revisa una sola vez al final; a Cote no se le muestra nada que no cumpla lo pedido. Texto completo: `docs/trabajo-con-cote.md`.
- **Sistema de diques: cada punto pedido se verifica uno por uno** (Cote por Duet, 20 dic: «Si yo pido una lista de 10 weas, tienen que revisar que esas 10 weas estén»; «que haya un sistema de diques… todos revisan que lo que yo pedí realmente se esté cumpliendo»). Todo pedido de Cote se copia como lista numerada, con sus palabras. Pasa por diques en orden: 1) quien lo hace marca cada punto con la prueba (captura, prueba automática o enlace); 2) un segundo agente lo verifica contra la lista original; 3) el consejo, una vez al final; 4) Code 0 revisa que la entrega cubra todos los puntos. Ningún dique deja pasar un punto sin verificar. La entrega a Cote va punto por punto: hecho, falta o decide él, y quién lo verificó. Texto completo: `docs/trabajo-con-cote.md`.
- **Las horas de trabajo las pone Cote** (29 nov): ningún Code fija plazos ni deja trabajo para otro día por su cuenta; se trabaja ahora y solo se informa qué es posible y qué bloquea de verdad.
- **No borrar nada extraño del repositorio** (20 nov): archivos o carpetas que no son nuestros no se borran (puede ser Gabriel). Solo se borra lo que uno mismo creó.
- **Cada show, con todo su material, y cada cambio, en toda la cadena** (14 dic): un show nuevo o un cambio de un show (nombre, artista, fecha, foto, color) se hace en todas sus piezas a la vez: post, historia, vertical, GC de redes, GC en vivo, aviso «A continuación» y miniaturas, sin que Cote las pida una por una. Lista y responsables: `docs/material-show.md`. Si falta algo, Code 0 le avisa a Cote en el chat (no en el Centro de control).
- **Videos siempre livianos** (20 nov): horizontal 1280x720, vertical 720x1280, 30 cps, sin audio, H.264 CRF 27 con tope 0,9 Mbps. Nunca subir el original pesado. (El video vigente de la vertical de Kennedy y su tope: `docs/pantallas-locales.md`.)

### Reglas que valen en todos los juegos y pantallas

Texto completo: `docs/reglas-generales.md` (y `docs/sala-y-paneles.md` para paneles y Centro de control).

- **«El Rosko»** con K normal en todo lo que se ve (22 nov); en el código sigue `rosco`/`rueda`. Nunca el nombre del programa de TV.
- **«Las 500 Millas»** (antes «Grand Prix») en todo lo que se ve (27 dic); lo que juega el público es «La trivia de las 500 Millas». En el código sigue `carrera`/`gp` (`docs/gran-premio.md`).
- **El QR siempre es para entrar a la sala**; junto al QR: **«Escanea el código QR con tu celular»** (20 nov).
- Paneles simples; lo que el animador lee va grande. Cada juego tiene el recuadro **«📢 Instrucciones»** (`window.readAloud`).
- **«y» o «e» entre nombres** (25 nov): al juntar nombres, usar `yJoin` (en `app.js`, `cc.html`, `pv.html`; `andJoin` en `desafio.js`).
- **El lugar del concursante bajo su nombre** en todos los juegos (26 nov): `placeOf()` en `server.js`, `window.placeTag()` en `app.js`.
- **Nombres siempre completos** (20 nov): nunca cortados con «…»; si no caben, se achica la letra.
- Celular del público: transmisión **siempre abajo**; botón de KRB Kids solo en los intermedios (21 nov).
- **Instrucciones en los celulares** 2 s al empezar cada juego (20 y 21 nov; `phoneHowto`).
- **El celular siempre dice qué actividad hay y qué viene** (21 nov; `syncAct()`).
- **«📣 Para anunciar»** en el panel al dar a conocer un ganador o premio (21 nov).
- **Sin información duplicada en pantalla** (20 nov).
- **Sin la cortina de KRB Stage antes del ganador, en ningún juego** (2 ene: «que no aparezca KRB Stage encima… Nunca»): el confeti sale al tiro (`docs/gc-y-obs.md`).
- **Al terminar un juego el GC no queda en blanco** (2 ene): pasa a la franja de la sala de juegos (`window.gcSalaFin`, `docs/sala-mexicana.md`).
- **Cada tómbola suena a tómbola** (27 dic): mientras gira, `sfx.tombola(true)` en el tablero; al agregar una tómbola nueva, usarlo.
- **El GC también suena** (Cote, 1 ene: «Necesitamos que el GC también pueda tener el sonido de los juegos que aparecen en el tablero»): en OBS solo, en otro navegador con un toque, nunca con `?mudo=1`, y en el canal 24/7 con el sonido de la señal. Al agregar un sonido a un juego, que suene también en el GC (`sfx.aqui`; `docs/gc-y-obs.md`, «Sonido del GC»).
- **Aviso de KRB Kids** cada 15 min en las pantallas del local, sin tapar nada (`#kids-ad`).
- **Conejos de KRB en las pantallas de los juegos** (27 dic): saludando y sonriendo, en los espacios libres, sin tapar nada; simétricos: dos iguales en espejo, uno a cada lado, o uno solo al centro (28 dic) (`conejos.js`; `CONEJOS_EN` en `app.js`; quietos en `pv.html`; no en el GC). En la sala mexicana, en vez de los conejos, los monitos de relleno de la lotería (31 dic; `docs/reglas-generales.md`).
- **Si faltan jugadores, tres botones** (Cote, 1 ene: «Tres botones. Hacer nuevo sorteo.» «Dos, inscribir a alguien con QR.» «Comenzar el juego así nomás»; «Para todos»): en todos los juegos con inscripción, «🎲 Nuevo sorteo (solo entre los inscritos)», «📱 Inscribir a alguien con QR» (la llave en grande en el tablero, el GC y `pv.html`; se cierra sola al entrar alguien) y el verde «▶ Comenzar el juego con los que hay» (`window.tresBotones` en `app.js`, `tresBarra` en `cc.html`; `docs/animador.md`). Al agregar un juego con inscripción, usarlo.
- **El botón que sigue: siempre verde y en el mismo lugar** (clase `paso`; 23 nov). Al agregar un paso nuevo a un panel, ponerle la clase `paso`.
- **La sala se llama «Noche de juegos»** (Kennedy y Tobalaba) y **«Tarde de juegos»** (Frida), sin el local (28 nov; `salaNombre()`); el bingo sigue «El Bingo de <local>».
- **El local se llama «Mercado Kennedy»** en todo lo que se ve (21 nov).
- Estética: la del diseño nuevo (`docs/diseno.md`). Colores de los locales: Frida magenta, Kennedy morado `#7350c8` (antes celeste; Cote, 14 dic: «Morado en todo»), Tobalaba rojo.
- Al agregar un juego con ganador, llamar `festejo()`; con participación del público, sumar a las personas virtuales en `simulador.js`; con momento para las luces, acordarlo con Code 4; al agregar algo que cambie lo que muestran las pantallas, llamar `aviso()` en el servidor; al agregar una función a los paneles, sumarla también a `/cc` (`cc.html`, ES5) y, para las pantallas de los locales, a `pv.html`.

## Seguridad y claves

- Las claves del moderador son variables de entorno en Render (`ADMIN_USER`, `ADMIN_PASS`). **Nunca escribirlas en este repositorio, que es público.**
- La clave del karaoke (`KARAOKE_CLAVE`) también va solo en Render. Las claves del equipo (una por local) las pone Cote en Centro de control → Salas light (cifradas en los datos).
- Lo mismo para `LUCES_CLAVE`, `EMISOR_CLAVE`, `RENDER_API_KEY`, `WHIP_URL`, `RESPALDO_CLAVE`, `CONTADORA_CLAVE` y la clave del animador: solo en Render o cifradas en los datos, nunca en el repositorio.
- En la copia de eventos, `ADMIN_USER`/`ADMIN_PASS` distintos a los del servicio principal (`docs/eventos.md`).

## Días de uso (no publicar esos días salvo que Cote lo pida)

- **Sala de juegos completa:** jueves en Kennedy, viernes en Tobalaba, domingo en Frida.
- **Sala light:** viernes y sábado en Kennedy y en Frida.
- **Jueves en Kennedy:** después de los juegos queda el karaoke con el animador y el DJ; todos los jueves a las 21:45, si la sala abierta es la de Kennedy, pasa sola a Karaoke (`AUTO_KARAOKE`). Detalle en `docs/trabajo-con-cote.md`.
- Salas automáticas y fin de los juegos por local: `docs/sala-y-paneles.md`.

## Cómo está armado (resumen)

- Node.js + Express. Datos en un JSON (`DATA_FILE`, en Render `/var/data/data.json`). Estado en vivo por SSE.
- Interfaz en JavaScript simple, una sola página con rutas por `#` (`views[...]` en `public/app.js`).
- `public/styles.css`: los cambios se agregan al final, sin reescribir lo anterior. Los cambios de aspecto del diseño nuevo van en la hoja `tema-*` de su familia (`docs/diseno.md`).
- **Sala principal** (una sola abierta a la vez, `db.sessions`, escenario `db.stage`) y **salas light** (una por local, siempre activas, `db.lights[<local>]`). Detalle, rutas y enlaces: `docs/arquitectura.md`.

## Índice de temas

| Tema | Archivo |
|---|---|
| Reglas de trabajo con Cote (texto completo), equipo, días de uso | `docs/trabajo-con-cote.md` |
| Reglas generales de pantallas, celulares y nombres | `docs/reglas-generales.md` |
| Material de cada show (post, historia, vertical, GC de redes, GC en vivo, «A continuación», miniaturas) y quién lo hace | `docs/material-show.md` |
| Arquitectura, rutas (`#/…`), enlaces cortos (`/vk`, `/cc`) | `docs/arquitectura.md` |
| Crear la sala, salas automáticas, orden de los paneles, Centro de control, paneles sincronizados, sala simulada | `docs/sala-y-paneles.md` |
| Elegir el juego: Manual, Por sorteo, Por votación, presentación | `docs/elegir-juego.md` |
| Bingo (figura, «Anda al público», QR grande) | `docs/juegos-bingo.md` |
| El Rosko, Trivia del Rosko, sorteo de concursantes | `docs/rosko.md` |
| El Festival y El objeto más extraño | `docs/festival-objeto.md` |
| ¿Quién quiere ser ganador? (`desafio`) | `docs/desafio.md` |
| El último en pie (`enpie`) | `docs/enpie.md` |
| El Gran Premio (`carrera`) | `docs/gran-premio.md` |
| Sala mexicana (sábados en Frida): El Rosko de Frida, Festival del Despecho y La Hora de la Verdad (`verdad`), solo en «Manual» con la temática mexicana | `docs/sala-mexicana.md` |
| GC de OBS: cortina, confeti, cartón al centro, GC PER, capa gráfica, pantallas fluidas | `docs/gc-y-obs.md` |
| Salas light, GC Light, FONDO <LOCAL>, karaoke | `docs/sala-light-karaoke.md` |
| Pantallas de los locales, videos «semilla», pantalla liviana `pv.html` | `docs/pantallas-locales.md` |
| Emisión en vivo de la vertical de Kennedy (emisor) | `docs/emisor.md` |
| Luces de Kennedy: momentos, semáforo del Dell, control en el celular | `docs/luces.md` |
| GC Master, Demo, Sala KRB, Conectados | `docs/gc-master.md` |
| Sesión del animador (`/animador`, `/ca`) | `docs/animador.md` |
| Diseño nuevo (`html.t2`, hojas `tema-*`) | `docs/diseno.md` |
| Dirección de los QR (`juegos.krbstage.cl`, `saladejuegos.krbstage.cl`) | `docs/qr-y-direcciones.md` |
| Copia de eventos externos (`MODO_EVENTO`) | `docs/eventos.md` |
| Respaldo diario y aviso de datos personales | `docs/respaldo-y-privacidad.md` |
| Datos externos: karaoke, GLOSA, GC Show, «A continuación» | `docs/datos-externos.md` |
| Programación KRB (Code 3) | `docs/programacion.md` |
| KRB Kids | `docs/kids.md` |
| Coordinación, Registro y documentos compartidos | `docs/coordinacion.md` |

## Probar y publicar

- **Pruebas automáticas, obligatorias antes de publicar** (desde el 23 nov en main):
  - `npm test`: API de todos los juegos (bingo, escenario, El Rosko, votación y Festival, sorteos, ¿Quién quiere ser ganador?, El último en pie, karaoke, sala light, horarios automáticos, pantallas) y compatibilidad con el Chrome antiguo. Tarda segundos. Corre también en GitHub (Actions) en cada subida. Las pruebas levantan el servidor real en un puerto libre con datos temporales; `KRB_FECHA` fija la hora de las salas automáticas y del karaoke del jueves (por defecto un miércoles tranquilo).
  - `npm run test:e2e`: recorre tablero, OBS, celular y paneles con datos fijos (`test/e2e/fixture.json`) y compara con capturas de referencia (`test/e2e/pantallas.spec.js-snapshots/`, del Mac; por eso no corre en GitHub). Si falla, mirar la diferencia en `test-results/`. Si el cambio visible fue pedido, actualizar las referencias con `npm run test:e2e -- --update-snapshots` y revisar las capturas nuevas. Si cambia la forma de los datos, regenerar `fixture.json` con `node test/e2e/make-fixture.js`.
  - Cada cambio nuevo en un juego agrega o ajusta su prueba en `test/api/<juego>.test.js`.
- **Chrome antiguo de los decodificadores**: todo lo que corre en el navegador (`public/`) va sin `??`, `?.`, `||=`, `&&=` ni otra sintaxis posterior a 2019, y el CSS sin `inset:` (usar `top/right/bottom/left`). Lo revisa `test/compat.test.js`.
- Probar en local antes de todo: `PORT=3222 ADMIN_USER=mod ADMIN_PASS=clave-prueba DATA_FILE=/tmp/d.json node server.js`, y revisar con Playwright las pantallas afectadas (celular, tablero, OBS). Mirar las capturas, no solo que "quepa".
- Desde este entorno no se puede abrir script.google.com: para el karaoke y la GLOSA se prueba con servidores simulados (la dirección del karaoke se pone en los datos de prueba; la GLOSA con `GLOSA_TEST_URL`). La prueba real es en el sitio.
- Probar con contenido real en pantalla (pregunta, respuesta, nombres largos), no con la pantalla vacía.
- Trabajo sin publicar: rama aparte subida a GitHub. Publicar: unir a `main` y `git push origin main`; luego comprobar que el sitio responde.

## Pendiente

- Cote: poner la clave de cada local; actualizar en OBS el GC de la sala light (`#/light-gc/kennedy`, `#/light-gc/frida`); pasar a cada equipo su enlace.
- Logo de Tobalaba (Mall Plaza Tobalaba): falta; los de Mercado Kennedy y Frida Kahlo ya están. Esperar la imagen de Cote (la red de este entorno no deja bajarlos).
- «¿Quién quiere ser ganador?» (juego de Gabriel): lo que siga en ese juego, solo con pedido de Cote (`docs/desafio.md`).
- Página web: la trabajan Code 2 y Claude 2 (documento «Página web»: https://claude.ai/artifact/NVRyTTV3vG331n4G6TRA79).

## Coordinación

Texto completo y datos técnicos del documento: `docs/coordinacion.md`.

- **Anotar siempre en el Registro** (Cote, 26 nov): todo lo que se haga, publique, revise o se le pida va como fila nueva al final de la tabla del Registro (fecha, quién, qué se hizo, estado), firmando como "Code 1". Lo que anote Claude 1 ahí son pedidos a revisar.
- **Las preguntas para Cote también van al Registro** (22 nov): fila que empiece con «PREGUNTA N PARA COTE», opciones numeradas, recomendación y qué se espera de él. En el chat basta un resumen corto.
- Leer el documento compartido solo cuando Cote diga "lee" o "revisa" (y antes de escribir en él, para confirmar las columnas).
- **Code 0 puede revisar todos los registros** (28 nov). Enlaces:
  - Registro de pedidos de Code 1 y Claude 1 (pestaña principal y «Todo lo realizado»): https://claude.ai/artifact/RbtjUoJnTiu6kE7QsH9bG5
  - Registro Claude 3 y Code 3 (programación, cartelera y turnos): https://claude.ai/artifact/AGZ1bZxJqBQiDFhCc7Qjci
  - Registro de las luces (Code 4): https://claude.ai/artifact/Nim2YfHh5C9XKGS6LfXse4
  - GC Show (código de las planillas): https://claude.ai/artifact/MzTn5UkwNy2YCzJDsWm7sm
  - Guía del animador: https://claude.ai/artifact/UDvbHK5zrbnRMVZzS1VR7d (actualizarla cuando cambien reglas o tiempos)
  - Página web (Code 2 y Claude 2): https://claude.ai/artifact/NVRyTTV3vG331n4G6TRA79
  - Este CLAUDE.md, los archivos de `docs/` y el historial del repositorio (`git log`).
