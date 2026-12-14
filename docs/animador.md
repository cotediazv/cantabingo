# Sesión del animador

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Modo animador

- **Sesión del animador** (pedido de Cote, 25 nov; respuestas 26 a 32 del Registro; «se publica ahora para probarlo»): el animador entra desde su teléfono por **`/animador`** (ruta de `server.js` con su propio nombre «Animador KRB» y `manifest-animador.webmanifest`, para guardarla en el inicio) con **una clave solo para animadores** que se pone en Centro de control → «📱 Animador» (`/api/animador/clave`, cifrada en `db.animador`; `/api/animador/login` entrega una sesión de 16 h que sirve para los paneles).
  - Son **los mismos paneles de siempre en modo animador** (clase `anim` en el body, solo en `/animador`; `public/animador-ui.js` y el final de `styles.css`): también elige el juego siguiente (27.2); estética oscura de la marca; el botón verde del paso que sigue va **fijo en el tercio de abajo** (al alcance del pulgar); en El Rosko, abajo, «Poner rosko en pantalla» (azul, opcional) / «Iniciar pregunta» (verde) y Correcta (verde) / Incorrecta (rojo) / Pasa (amarillo), lo que no toca en gris (28.1); se esconde lo que no es del animador (cartón al centro, refrescar, Centro de control, QR grande, Administración, otras actividades, Reiniciar y Preguntas nuevas de El Rosko); **letrero grande** «🚶 Baja al público» que hay que cerrar («✔ Listo, voy») para hacer la acción (`SIGNS`); «¿Seguro?» solo en lo que no se puede deshacer (confirmar el ganador del bingo; 30.1; El Rosko ya no tiene «Aceptar ganador»).
  - En El Rosko «Poner rosko en pantalla» va en verde porque es el paso siguiente (Cote, 25 nov: «siempre el paso siguiente tiene que estar en verde»; lo opcional, en azul).
  - En El Rosko, al desplegar el ranking de la Trivia sale encima un aviso con **los 5 primeros** que se cierra tocando cualquier parte (Cote, 25 nov; `rankPop` en `animador-ui.js`, `#an-rank`).
  - En la portada del animador se ve «🤖 Crear sala simulada» (Cote: «también tiene que poder jugar en modo prueba»).
  - En el bingo no queda espacio de sobra bajo las bolitas: las filas que en el modo animador quedan vacías no ocupan lugar (Cote, 25 nov, en el iPhone).
  - **Todo lo necesario en los 2/3 de arriba** (Cote, 25 nov, al ver el demo): las **instrucciones** no quedan en el panel: salen como aviso encima, una vez, y se cierran tocando cualquier parte (`#an-howto`; si el recuadro se va y vuelve, como en otra ronda, sale de nuevo); **«Un paso atrás» (salvo el de El Rosko, que va a la vista desde el 27 nov), «Cambiar turno», «Reiniciar», «Preguntas nuevas»** (y en otros paneles «Selección manual», «Terminar partida», «Más opciones») van en la pestaña **«⋯ Opciones» arriba a la derecha**, lejos de los botones del juego (`OPTS` y `#an-opts`, dentro de `#app` para que sigan funcionando).
  - **Los resultados del público van en un solo botón verde** en todos los paneles (El Rosko: «🏅 Resultados del público: ranking y ganador» despliega el ranking y a los 8 s muestra al ganador de la Trivia; igual en ¿Quién quiere ser ganador?).
  - «Deshacer» se llama **«⬅️ Un paso atrás»** (Cote, 25 nov: por ahora se mantiene).
  - Prueba en `test/api/animador.test.js`. **En el iPad viejo** (Cote, 25 nov: «desde el iPad viejo… que quede igual de simple de usar que la versión del animador del cel»): **`cantabingo.onrender.com/ca`** abre `/cc` con el ingreso del animador (su clave; «Soy animador» también en el ingreso de `/cc`); queda el modo animador del `/cc` (`ANIM`, clase `anim` en el body, `localStorage.ccAnim`; `animAfter()` en `cc.html`): botón verde abajo, El Rosko con sus botones abajo (`.wkeys`), instrucciones como aviso, «⋯ Opciones» arriba, letrero «Baja al público», «¿Seguro?», los 5 primeros del ranking como aviso, resultados del público en un botón, y se esconde lo demás (cartón al centro, refrescar, QR grande, Centro de control, otras actividades).
  - En ES5 como todo `cc.html`.

## Guía del animador

- Guía del animador (Claude Docs): https://claude.ai/artifact/UDvbHK5zrbnRMVZzS1VR7d — actualizarla cuando cambien reglas o tiempos.
