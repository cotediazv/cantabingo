# Luces de Kennedy: lo que la Sala manda al Dell (regla 2, «el juego siempre tiene preferencia»)

Orden de Cote por Code 0, 4 dic, 00:54: «Se ponen a trabajar todos». Este documento es la parte de Code 1 (lado de la Sala). **Nada de esto está publicado.** Está en la rama `claude/luces-fin-juego`.

## (a) Todos los avisos que la Sala manda al Dell

### Cuándo se manda algo

Se manda solo si se cumplen las tres cosas:

- la sala de juegos abierta es de **Mercado Kennedy**;
- la sala **no es simulada**;
- en Render están puestas `LUCES_URL` y `LUCES_CLAVE`.

Con otro local, con la sala simulada o sin sala abierta, el Dell no recibe nada. Lo único que se sigue anotando es la lista pública `/api/momentos`, que lee el demo del GC Master.

### Por dónde llega cada aviso (dos caminos, mismo `id`)

1. **Render → Dell.** Llega siempre.
   - Petición: `GET <LUCES_URL>/api/momento?nombre=<nombre>&sala=kennedy[&<datos>]&id=<n>&t=<hora en ms>`.
   - Va con la cabecera `Authorization: Bearer <LUCES_CLAVE>`.
   - Tiene un tope de 2 s y la Sala no espera la respuesta.
2. **Tablero del local → Dell.** Es el camino rápido, que sale junto con el sonido.
   - El tablero `#/tablero` de Kennedy, con «Activar sonido» puesto y sin `mudo`, recibe el aviso por `/api/live` (evento `momento`).
   - Lo reenvía al Dell así: `GET <LUCES_URL>/api/momento?nombre=…&sala=kennedy[&<datos>]&id=<n>&t=…&desde=sonido&firma=<firma>` (sin clave, `no-cors`).
   - La firma son los 32 primeros caracteres hex de HMAC-SHA256 de `«id|nombre»` con `LUCES_CLAVE`.
   - El Dell usa el primero que llega y descarta el repetido por `id`.

### Lista completa

| Aviso | Cuándo | Datos |
|---|---|---|
| `sala_abierta` | Se crea la sala a mano (Crear sala de juegos). La sala automática del jueves (18:30) **no** lo manda. | — |
| `juego_siguiente` | «Iniciar sorteo» del juego, o elegir un juego directo entre los dos clics del sorteo | — |
| `tombola_gira` → `tombola_resultado` | Cualquier tómbola. El resultado llega cuando se detiene: 4,8 s en el sorteo del juego; en el sorteo de concursantes y el desempate del bingo, según su giro. También en el sorteo de participantes de Festival/objeto y en el ganador de la Trivia. | — |
| `bingo_numero` | Cada bolita | — |
| `bingo_al_publico` | «Anda al público» (después de 8 números, una vez por ronda) | — |
| `bingo_ganador_aparece` | Un cartón completa la figura | — |
| `bingo_ganador_confirmado` | El animador confirma al ganador | — |
| `premio_entrega` | 9 s después de cada ganador: bingo, El Rosko, Trivia, Festival, objeto, ¿Quién quiere ser ganador? | — |
| `rosko_pantalla` / `rosko_pantalla_fin` | Botón «Rosko en pantalla». El fin llega cuando sale solo a los 6 s o con «Cambiar turno». | — |
| `rosko_pregunta` | «Iniciar pregunta» | — |
| `rosko_correcta` / `rosko_incorrecta` / `rosko_pasa` | Los tres botones | — |
| `rosko_tiempo` | Se acaba el reloj de un concursante | — |
| `rosko_30s` / `rosko_10s` | Quedan 30 y 10 s en el reloj que corre | — |
| `rosko_ranking` / `rosko_ranking_fin` | Desplegar o recoger el ranking de la Trivia | — |
| `rosko_ganador` | Hay ganador de El Rosko (también tras el desempate) | — |
| `trivia_ganador` | La tómbola de la Trivia se detiene (5,5 s después de `tombola_gira`) | — |
| `objeto_presenta` | Sube un participante a mostrar su objeto | — |
| `objeto_votacion` / `objeto_votacion_fin` | Abre y cierra la votación de 8 s | — |
| `objeto_final` | Gran final | — |
| `objeto_ganador` | Se revela al ganador | — |
| `festival_canta` / `festival_termina` | «Iniciar participante» y «Terminó la canción» | — |
| `festival_lugar_suspenso` / `festival_lugar_revela` | Se pasa a los resultados / se revela cada lugar | — |
| `festival_redoble` | Los dos finalistas en pantalla | — |
| `festival_ganador` | Se revela al ganador | — |
| `desafio_inicio` | ¿Quién quiere ser ganador? se carga en pantalla | — |
| `desafio_presenta` | Se presenta al participante, o sube un reemplazo | — |
| `desafio_pregunta` | Cada pregunta, también la cambiada | `escalon=1..12` |
| `desafio_5050` / `desafio_publico` / `desafio_llamada` | Los comodines | — |
| `desafio_definitiva` | Respuesta definitiva | — |
| `desafio_correcta` / `desafio_incorrecta` | Revelar | — |
| `desafio_retiro` | El participante se retira | — |
| `desafio_ranking` / `desafio_ranking_fin` | Ranking de la Trivia | — |
| `desafio_ganador` | Gana la partida | — |
| **`juego_fin`** (NUEVO, en la rama) | La pantalla deja un juego. Detalle en (c). | `juego=bingo, rosko, festival, objeto, desafio, enpie, juego o votojuego` |
| **`sala_cerrada`** (NUEVO, en la rama) | Se cierra la sala, a mano o sola a las 04:00 | — |

El último en pie no manda avisos.

## (b) Fuera de los juegos, ¿la Sala manda algo? Comprobado

Cambiar el escenario a karaoke, show, Instagram, QR o nada **no manda nada**. Tampoco mandan nada los botones de la sala light (GC Light), el karaoke automático de los jueves a las 21:45 ni las pantallas del local. Lo prueba `test/api/luces-noche.test.js`, contra un Dell simulado.

Hay tres cosas que conviene que Code 4 sepa:

1. `sala_abierta` es el único aviso fuera de un juego y llega en plena Previa, pero solo cuando la sala se crea a mano. Si el Dell lo usa para algo, que no rompa la regla 3 (Previa sin estrobo ni fiesta). Mi recomendación es ignorarlo o sacarlo; decide Code 4.
2. Antes de este cambio, la Sala nunca avisaba que un juego había terminado. El Dell se quedaba en la escena del último momento (por ejemplo, la del premio) hasta que el DJ apretara algo.
3. `premio_entrega` llega 9 s después del ganador. Si en esos 9 s la pantalla ya pasó al karaoke, el aviso nuevo `juego_fin` lo cancela y no llega.

## (c) Aviso de «terminó el juego»: no existía. Propuesta hecha en la rama, sin publicar

### Cuándo llega `juego_fin`

Llega cuando la pantalla de la sala de juegos deja un juego, en cualquiera de estos casos:

- pasa a otro juego;
- pasa, desde un juego, al karaoke, al show, al QR, a Instagram o a nada;
- el sorteo o la votación del juego pasan a una de esas pantallas.

### Reglas

- Solo llega si ese juego alcanzó a mandar algún momento. Al crear la sala, la pantalla pasa del bingo al QR sin juego, y ahí no llega nada. Un segundo cambio fuera de los juegos tampoco repite el aviso.
- Va **antes** del primer aviso del juego nuevo. Por ejemplo, `juego_fin` y después `desafio_inicio`.
- Con El Rosko en juego la pantalla no se puede cambiar, así que no llega.
- Si en medio del bingo se pone el QR a pantalla completa, llega `juego_fin`. Con la bolita siguiente el juego vuelve a mandar.

`sala_cerrada` llega al cerrar la sala, antes de borrarla.

### Qué hace el Dell

Con `juego_fin` (y con `sala_cerrada`) **vuelve a la última escena que apretó el DJ** (regla 1).

### Código

`fin()` y `NO_JUEGO` en `momentos.js`; en `server.js`, el aviso está en `setStage()` y `closeSession()`, y el nombre del juego para el Dell sale de `juegoDe()`.

## (d) Prueba para Code 4

- **`secuencia.json`**: la secuencia real que recibió el Dell simulado, en orden. Son 25 avisos:
  - sala abierta;
  - bingo: 5 números, ganador, confirmado y premio;
  - `juego_fin` del bingo;
  - El Rosko: en pantalla, preguntas, correcta, pasa, incorrecta, rosko completo, ganador y premio;
  - `juego_fin` del Rosko;
  - sala cerrada.
- **`reproducir.js`**: manda esa secuencia a un Dell igual que la Sala, con id nuevo, hora y la clave en la cabecera.
  - Uso: `DELL_URL=… DELL_CLAVE=… node reproducir.js`.
  - Con `--rapido`, 300 ms entre avisos. Sin él, pausas de una noche real, unos 4 minutos.
  - Con `--tablero`, además manda 80 ms después el mismo aviso firmado como el tablero, para probar que el Dell descarta el repetido.
  - La clave va solo en la variable de entorno.
- **Generar de nuevo la secuencia**: `LUCES_GUARDAR=$PWD/en-trabajo/luces-noche/secuencia.json node --test test/api/luces-noche.test.js`.
