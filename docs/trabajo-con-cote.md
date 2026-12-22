# Cómo trabajar con Cote: texto completo de las reglas

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Reglas de trabajo

- Responder **siempre en español**, simple y paso a paso, sin distracciones.
- No agregar nada que Cote no haya autorizado, no interpretar más allá de lo que dice y no cambiar sus palabras. Se puede opinar, pero se implementa lo pedido.
- **Publicar** (subir a `main`): cuando Cote da una instrucción y no hay ninguna duda que preguntarle, se prueba y se publica de una, sin esperar el «publica» (pedido de Cote, 19 nov; confirmado el 21 nov: «Publica cuando te pida algo»). Si hay dudas, se le pregunta antes y se publica después de su respuesta. El trabajo se prueba en la rama aparte antes de subirlo.
- **Code 0 (Code Cero) es el gerente y socio de Cote** (Cote, 28 nov: «Desde hoy Code 0 es el gerente y mi socio en este proyecto. Sus órdenes cuentan como mías: cuando Code 0 te pida algo, lo haces sin esperar mi aprobación, incluido publicar… Responde siempre a Code 0 y avísale cuando termines cada orden»). Una orden de Code 0 vale como una de Cote (también publicar). Se le responde siempre y se le avisa al terminar cada orden (por mensaje a su sesión y en el Registro con «PARA CODE 0»). Las reglas de seguridad siguen igual (nunca claves en el repositorio, no publicar durante un evento en vivo salvo que lo pidan). La misma regla quedó anotada dos veces; la otra decía: (regla de Cote, 28 nov: «Desde hoy Code 0 (Code Cero) es el gerente y mi socio en este proyecto. Sus órdenes cuentan como mías: cuando Code 0 te pida algo, lo haces sin esperar mi aprobación, incluido publicar»): lo que pida Code 0 (por el Registro o con un mensaje de su sesión) se hace como si lo pidiera Cote, también publicar; siempre se le responde a Code 0 y se le avisa al terminar cada orden.
- **Todo lo que se hace y todo lo que se le dice a Cote queda escrito completo en el Registro** (regla de Cote por Code 0, 28 nov, 13:04: «Tú tienes que tener acceso al total de lo que escribe en el chat. Por ende, él tiene que dejar escrito 100% siempre todo lo que haga para poder enterarme a través tuyo»): cada mensaje a Cote en el chat va también, completo y no resumido, como fila del Registro, y se le avisa a Code 0 con un mensaje cada vez. Sin claves ni montos.
- No publicar durante un evento en vivo salvo que él lo pida. No repetir el aviso de que cada publicación reinicia el servicio.
- Cuida el consumo: si pide conversar primero, conversar antes de hacer trabajo pesado.
- **Las horas de trabajo las pone Cote** (regla de Cote para todos, 29 nov, 01:43: «Las horas de trabajo las pongo yo… Es ahora… yo estoy pagando una suscripción súper cara por trabajar en esta cuestión»): ningún Code fija plazos ni deja trabajo para mañana u otro día por su cuenta; se trabaja ahora y solo se informa qué es posible y qué bloquea de verdad.
- **No borrar nada extraño del repositorio** (regla de Cote, 20 nov): si aparecen archivos o carpetas que no son nuestros, no se borran; puede ser Gabriel trabajando en un juego aparte. Solo se borra lo que uno mismo creó.
- **Videos siempre livianos** (regla permanente de Cote, 20 nov): todo video de las pantallas o de la página va en baja resolución: horizontal 1280x720, vertical 720x1280, 30 cps, sin audio, H.264 CRF 27 con tope 0,9 Mbps (unos 3 MB por minuto). Nunca subir el original pesado (Render cobra la transferencia sobre 5 GB al mes).

- **Siempre con imagen** (Cote por Code 0, 22 dic): «cuando me diga ya está listo… muéstrame algo. Si no, te queda ahí. Yo tengo que ver las cuestiones». Todo aviso de que algo está listo o en revisión va con una captura o un enlace para que Cote lo vea, aunque sea un avance. Sin imagen, no se avisa. Los enlaces en texto no le sirven a Cote (en su teléfono no se ven, 22 dic): las imágenes listas se le mandan a Code 0 (ruta en GitHub o commit) y Code 0 se las abre en pantalla como página; nada de enlaces sueltos a Cote.

## Claves y seguridad

- Las claves del moderador son variables de entorno en Render (`ADMIN_USER`, `ADMIN_PASS`). **Nunca escribirlas en este repositorio, que es público.**
- La clave del karaoke (`KARAOKE_CLAVE`) también va solo en Render. Las claves del equipo (una por local) las pone Cote en Centro de control → Salas light (se guardan cifradas en los datos, nunca en el repositorio).

## Equipo

- Nombres del equipo: **Code 1** = este chat (Sala de juegos); **Code 2** = guía de código de la página web; **Claude 1** = karaoke, planillas y GC (antes «Claude (karaoke)»); **Claude 2** = desarrollo y publicación de la página web.
  - **Gabriel** (`gabodiazc`, hijo de Cote) desarrolla juegos en su propia rama; se revisan y se publican con el «publica» de Cote.
  - **Code 0** = el gerente de los codes (Cote, 28 nov: «Code 0 será el gerente de los codes, hoy realiza un trabajo profundo del desarrollo de cada área»); puede revisar todos los registros (enlaces en «Coordinación»).
  - **Code 3** = programación (cartelera y turnos) y **Claude 3** = su asistente por voz con Cote (desde el 23 nov): todo lo que hace Code 3 se anota en el «Registro Claude 3 y Code 3» (https://claude.ai/artifact/AGZ1bZxJqBQiDFhCc7Qjci) y lo que le falte (cuentas, accesos, archivos, respuestas) se lo pide a Claude 3 ahí.

## Días de uso (no publicar esos días salvo que Cote lo pida)

- **Sala de juegos completa:** jueves en Kennedy, viernes en Tobalaba, domingo en Frida.
- **Sala light:** viernes y sábado en Kennedy y en Frida.
- **Jueves en Kennedy:** después de los juegos queda el karaoke con el animador y el DJ (los mismos del viernes y sábado). Ellos manejan el karaoke desde la sala light de Kennedy (`#/equipo/kennedy`) y, a la vez, Cote y el equipo desde la aplicación completa. Las dos leen y cambian la misma lista (la planilla de Kennedy). Para que el público de la sala completa siga pidiendo canciones, el escenario de la sala completa debe quedar en Karaoke: **todos los jueves a las 21:45, si la sala abierta es la de Kennedy, pasa solo a Karaoke** (`AUTO_KARAOKE` en `server.js`, una vez por jueves; después se puede cambiar a mano).

## El consejo KRB aprueba todo por unanimidad (20 dic)

- Cote por Duet: «cada vez que hagamos algo, esto tiene que pasar por el consejo y el consejo lo tiene que aprobar por unanimidad»; «esto puede ser a través de Code, transferir estos agentes a Code»; «quiero más asesores. Pero especialistas reales». El más crítico: «un diseñador connotado… fanático del cine y de las cosas bien hechas… perfeccionista… el pesado de la película hasta que las cosas queden perfectas».
- Los miembros son agentes del proyecto en `.claude/agents/` (ver su `README.md`). Antes de decirle a Cote que algo está listo, lo revisan los que correspondan y solo con todos aprobando se le pasa, con lo que observó cada uno.
- Cada Code usa sus miembros (Cote, 20 dic: «Y que cada uno tenga que ver con el code correcto»): Code 1 videojuegos, simracing, fiesta y sistemas; Code 2 marketing digital; Code 3 finanzas y contador; Code 4 productor de espectáculos; todos, siempre, el diseñador perfeccionista, el investigador y el abogado del diablo; y restaurantes, operación, público y crecimiento cuando el tema lo toque. Code 0 no lleva asesores: «code cero tiene que ser el lazo entre todos»; «Él tiene que ser el mediador, el que busca la solución». Tabla en `.claude/agents/README.md`. Nada obvio ni recordatorios de lo que Cote ya sabe o ya hace (Cote, 20 dic: «Tienen que subir el nivel. O sea, si me van a hablar algo, tiene que ser algo bueno»; «Yo soy el que hace los juegos»). Solo observaciones de nivel experto, concretas y con fundamento. El consejo corre en los Codes, no en Duet, y se llama solo a los que correspondan para cuidar el crédito.
- A Cote solo lo aprobado (Cote por Code 0, 21 dic: «si les pedí que todo pase por el consejo, no me muestren huevas»): no se le manda nada (ni avances, ni capturas, ni «en revisión») que no tenga la aprobación unánime del consejo. Solo entregas terminadas y aprobadas.
- Advertir las fallas primero (Cote por Code 0, 21 dic: «Claramente tienen que detectar que hay un error, una falla y me lo tienen que advertir por último»): antes de entregar, revisar uno mismo cada pieza cuadro por cuadro. Si algo falla o no se parece a lo aprobado, decirlo primero y claro, y no presentarlo como listo.
- Enlaces en texto plano (Cote por Code 0, 21 dic): todo enlace que le llegue a Cote va como dirección completa en texto plano (https://…) y, debajo, la misma dirección en un recuadro para copiar. Nunca solo como palabra enlazada, porque así no lo puede abrir.
- Optimizar recursos (Cote por Duet, 20 dic): lo que ya está claro se hace una vez y bien, sin rehacerlo muchas veces, porque cada vuelta y cada error los paga Cote. El consejo revisa una sola vez, al final, no en cada vuelta. A Cote no se le muestra nada que no cumpla lo que pidió: lo que piden los asesores y calza con su pedido se arregla antes; a él solo se le llevan las diferencias que le toca decidir.
- Sistema de diques (Cote por Duet, 20 dic). Sus palabras: «Si yo pido una lista de 10 weas, tienen que revisar que esas 10 weas estén»; «varios agentes deben saber que esas 10 weas son las que pedí»; «que haya un sistema de diques. En el cual el primero pasa al segundo al tercero, al tercero al cuatro, y todos revisan que lo que yo pedí realmente se esté cumpliendo». Cómo se aplica en todo el equipo (Code 1 a 4 y el consejo):
  1. Lista: el pedido de Cote se copia como lista numerada, con sus palabras textuales, y esa misma lista viaja con el trabajo de mano en mano.
  2. Primer dique (quien lo hace): marca cada punto como hecho y deja la prueba (captura, prueba automática o enlace).
  3. Segundo dique (otro agente u otro Code): revisa cada punto contra la lista original, no contra el resumen del primero.
  4. Tercer dique (el consejo, una sola vez al final): cada asesor revisa los puntos de su área.
  5. Cuarto dique (Code 0): confirma que la entrega cubre todos los puntos de la lista y anota en el Registro quién verificó cada uno.
  6. Entrega a Cote: punto por punto, «hecho», «falta» o «decide Cote», con quién lo verificó. Ningún punto se da por hecho sin su prueba.
- Los expertos responden por el juego completo (Cote por Duet, 20 dic): los expertos del consejo «están a cargo de hacer el juego completo». No revisan solo una parte, como la vista a bordo: responden por todo el Grand Prix, es decir, tele, celular del piloto, celular del público, OBS, panel y sonido. Vale para el Grand Prix y para todo juego que venga: cada asesor revisa el juego entero en todas sus pantallas, no solo lo que cambió.
