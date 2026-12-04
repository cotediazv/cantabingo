# Reglas de Cote para las luces

Fuente: Registro Claude 0 y Code Cero (https://claude.ai/artifact/XfjPp9F54FiHh9yEqAcEB1), 4 de diciembre de 2026, filas de la 01:15 a la 01:30.
Cualquier cambio en las luces tiene que cumplir estas reglas. Si dos reglas chocan, se le pregunta a Code 0 (que le pregunta a Cote): no se inventa.

## Las reglas (4 dic 2026, 01:15; la 7 actualizada y la 12 agregada a las 01:30)

1. Siempre manda el último que aprieta el botón, aunque haya varios equipos conectados.
2. El juego siempre tiene preferencia.
3. Previa: nada de estroboscopio ni luces de fiesta; una escena bonita que cambia suavemente y gira sola, para despreocuparse.
4. Lo arreglan los Code, sin que Cote tenga que apretar botones, pegar comandos, ir al local, reiniciar el Dell ni comprar nada.
5. Sin verde en las escenas.
6. Colores: unos colores unos 30 segundos y luego cambia a otros; no la misma vuelta corta (azul, celeste, blanco) por media hora. Igual para bandas y show.
7. Intensidad: la elige siempre el DJ entre 7 niveles (Muy baja · Baja · Media · Media alta · Alta · Súper alta · Locura); nunca cambia sola. La misma escena cambia con el nivel. En la Previa, nunca estrobo ni fiesta.
8. Estroboscópica: solo si alguien aprieta su botón.
9. Silencio entre canciones: bajan solas; frente blanco más tenue y las de atrás un poco más prendidas, para darle tiempo a los artistas; vuelven con la música.
10. Show: frente siempre claro; atrás lo entretenido; las cabezas no se llevan al público solas.
11. Ninguna luz nueva se instala en el Dell sin la aprobación de Cote.
12. El Automático cambia de a poco, por compás o cada 16 tiempos, nunca más rápido que la música.

## Respuestas de Cote (4 dic 2026)

- **Pregunta 1, juego en curso y botón del DJ (01:15):** «Uno.» Cada momento del juego manda cuando ocurre; si después alguien aprieta un botón, manda ese botón hasta el siguiente momento del juego; al terminar el juego vuelve lo último que se apretó.
- **Pregunta 2, estroboscópica en el show (01:15):** «Uno, que hay un botón de estroboscópica que sea independiente a las luces.» Estroboscópica solo con su propio botón, independiente de las escenas, en cualquier nivel.
- **Pregunta 3, intensidad (01:16 a 01:18):** «Automático debería obedecer cuando uno pone bajo, medio o alto.» «El automático no es solamente volverse loco, es ir cambiando paulatinamente, ir con el ritmo, pero a lo mejor no todas las negras, sino que las blancas… cambiar por un compás, cambiar por 16 tiempos.» «El ritmo estaba en 120 y la luz iba en 200. Eso no puede ser.» «La intensidad ustedes no la mandan.» «La intensidad es relativa… si te pongo un bolero a más 6 dB versus un rock a menos 20 dB… no sirve.»
- **Intensidad automática (01:31):** «La intensidad automática yo dije que sí la hicieran» → botón «Auto» junto a los niveles, apagado por defecto.
- **Cabezas (01:22 y 01:27):** mientras alguien mueve una cabeza, ninguna escena, Automático, nivel ni fiesta de ningún equipo la cambia; solo un juego la toma. Al terminar el juego las cabezas quedan en el escenario.
- **P8, Fiesta (09:5x):** «las cabezas se mueven por la pista, porque se transforma en pista de baile» y el frente «con colores» (también Locura).
- **P11, Apagar (09:5x):** «Al momento de poner a apagar, que se apague todo» (y suelta las cabezas).
- **P9, nivel 0 (09:5x):** «las mini cabezas del escenario y muy poquita luz de fondo».
- **P10, gamas (09:5x):** «Sí, apruebo» las 20 gamas (`paletas/gamas.json`): fader de ACTITUD 0–7 con las gamas como escenas; Automático solo a la gama vecina; botones Standby/Previa/Show/Fiesta en 1/2/3/7; Auto solo entre 3 y 6.
- **P5, escenas firma (09:5x):** «Tal cual»: Terciopelo, Medianoche, Atardecer, Neón Kennedy, Brasas, Galaxia, Coro y Entre canciones.
- **Opción A:** la estación cuenta compases y detecta los saltos de energía en vivo (para el Auto y el Coro).
- **P6 y P7:** los momentos de los juegos conservan su estrobo; el botón ⚡ queda bloqueado en la Previa.
- **Niveles (01:17):** «Muy baja, baja, media, media alta, alta, súper alta y locura.»
- **Previa (01:03):** «Que esté 30 segundos en unos colores, luego cambia hacia otro.»
- **Reglas anteriores de la misma noche:** «Olviden eso del show» (el Show del día queda fuera). «Yo nunca di la orden de que hubiera un solo operador»: «si hay 3 equipos conectados, manda el último que apretó el botón». «No se va a reiniciar» (el Dell).

## Cómo las cumple el programa (rama code4/reglas-cote)

| Regla | Dónde | Qué hace |
|---|---|---|
| 1 | `krb_luces.ps1` (`Dj()`, `RecordarDj`), `ipad.html` | Ningún panel cambia la escena por su cuenta (sin Show del día; el control del karaoke y los aparatos viejos con «Auto música» ya no prenden el Automático). Tocar una escena la deja fija y apaga el Automático. El Dell guarda lo último que se apretó desde cualquier equipo; cualquier botón corta lo que quede encadenado de un juego. El Standby automático de las 19:00 no se pone si hay un juego en curso o si el DJ ya eligió las luces en las últimas 4 horas. |
| 2 | `krb_luces.ps1` (`EjecutarMomento`, `FinDelJuego`, `VolverDj`) | El momento del juego gana cuando ocurre; un botón posterior manda hasta el siguiente momento; con `juego_fin` o `sala_cerrada` (avisos de la Sala) el Dell vuelve al tiro a lo último apretado (escena, nivel y Automático, o apagado). 60 s después de `premio_entrega`, solo de respaldo. `sala_abierta` se ignora y los avisos repetidos (mismo id) se descartan. Si el programa se reinicia, repone lo último apretado esa noche (`ultimo-boton.txt`). |
| 3 y 6 | `ipad.html` (`previaBonita`, `previaCombos`) | Toda la Previa va por tiempo: una combinación de colores 30 s, fundido de 6 s a otra distinta, 12 combinaciones antes de repetir; cabezas solo sobre el escenario; frente blanco cálido. |
| 4 | `instalar.ps1` | Todo llega solo con la actualización del Dell (fuera del horario de actividades); la estación de ritmo se vuelve a abrir sola. |
| 5 | `ipad.html`, `luces.json`, `momentos.txt` | Sin verde ni lima en escenas, colores base ni momentos de los juegos (la Correcta pasa a amarillo). |
| 7 | `ipad.html` (`NIVELES`, `djCapas`) | 7 botones de nivel junto a las escenas; el nivel es de todos los equipos y nunca cambia solo. Abajo más lento y más tenue, arriba más rápido y más fuerte; el frente no cambia. El Automático elige escenas según el nivel, no según el volumen. |
| 8 | `ipad.html` (`djEstrobo`) | Botón «⚡ Estrobo» independiente: cambiar de escena no lo apaga; se apaga con el mismo botón; en la Previa está bloqueado. Ninguna escena hace estrobo sola. |
| 9 | `krb_luces.ps1` (`RevisarSilencio`), `ipad.html` (estación) | La estación avisa «silencio» cuando lleva 6 s sin golpes y el volumen cae bajo el 15 % de lo que venía sonando (relativo, no absoluto). El Dell, en 2 s de fundido, deja el frente al 45 % y la pared y las mini un 30 % más prendidas; vuelve solo con la música. Solo con la estación viva, en Previa, Show y Animado y sin juego en curso: si la estación se cae, todo vuelve a la normal. La escena no cambia. |
| 10 | `ipad.html` (`djNormas`) | Show y Animado: frontales y cabezas 1 y 2 en blanco cálido fijo (sin destellos); la cabeza 3 mira la tarima. Fiesta y Locura son pista de baile (P8, 4 dic): las cabezas recorren la pista y los frontales van con los colores de la escena, con fundido. |
| 7 (Auto) | `ipad.html` (`djNivAuto`, `autoNivMedir`, `autoNivGolpe`), `krb_luces.ps1` (`/api/escena?auto=1`) | Botón «Auto» junto a los niveles: un toque lo prende o lo apaga, parte apagado. Lo calcula la estación de ritmo con la fuerza RELATIVA de la misma canción (bajo y golpes cada 3 s, comparados con el último minuto, entre el 10 % y el 95 %), nunca con el volumen. Sube como mucho un nivel cada 16 tiempos y baja de a uno cada 32, siempre al cerrar un bloque de 16. No cambia en silencio. Tocar un nivel lo apaga. Sus escenas van con `auto=1`: el Dell no las aplica con un juego en curso ni las cuenta como botón. |
| Cabezas | `krb_luces.ps1` (`/api/tomar`, `SinCanales`, `SoltarPorJuego`, `cabezas-tomadas.txt`), `ipad.html` (`djTomarDell`) | Las cabezas que alguien mueve quedan tomadas en el Dell (para todos los equipos): ninguna escena, nivel, Automático ni el control del karaoke cambia su posición ni su color. Un momento del juego las suelta y las toma; al terminar el juego quedan apuntando al escenario. Si el programa se reinicia, siguen tomadas y en su lugar. Apagar las suelta. |
| Rosko 3 dic | `krb_luces.ps1` (`Dj()`, `EsShowDia`) | Un panel viejo ponía el «Show del día» cada minuto encima del juego. El Dell ignora cualquier «Show del día» y la escena que ese panel manda justo después. |
| P10 y P9 (fader 0–7) | `ipad.html` (`GAMAS`, `gamaCapas`, `djModo`, `GAMA_BASE`, `djGrupo`) | Las escenas del DJ son las 20 gamas en 5 familias (Fríos, Cálidos, Rosados, Contraste, Intensos); las de antes quedan ocultas. 8 niveles: 0 Mínimo (solo mini cabezas y fondo al 12 %), 1 Standby (sin blanco, suave), 2 Previa (por tiempo, 30 s y fundido, frente blanco cálido fijo), 3 a 6 Show (regla 6: la zona de la gama, qué tonos se usan, cambia cada ~30 s con fundido en la pared; las mini cabezas y la cabeza 3 pulsan con la música; cada nivel agrega luz atrás, más seguido, contraste desde el 5 y más movimiento; frente blanco fijo, cabezas 1 y 2 a la cara y la 3 a la tarima) y 7 Fiesta (frente con colores, cabezas por la pista). Cada nivel deja las cabezas grandes en su lugar (0: apagadas y estacionadas en el escenario; 1: techo; 2: escenario; 3 a 6: cara y tarima; 7: pista), salvo las tomadas. Cada gama se corre por 8 zonas y en 2 de ellas entran tonos de la gama vecina (los puentes). El Automático solo pasa a la gama vecina. El control del karaoke: Standby 1, Previa 2, Show 3, Fiesta 7 (`{actitud:0..7}`). |
| P5 (escenas firma) | `ipad.html` (`FIRMA`, `gamaCapas`, `capaCantante`) | Botones con ⭐. Terciopelo: la pared sube de a poco en la Previa. Medianoche: cabezas cerradas y quietas sobre el cantante. Atardecer: dos tonos que se cruzan por compás. Brasas: pared roja completa que nunca se apaga, con acento ámbar por compás. Galaxia: puntos blancos (mini cabezas) como estrellas. Neón Kennedy: rosa, celeste y morado. Coro: ver abajo. Entre canciones: el silencio del Dell (regla 9). |
| Opción A (compases y Coro) | `ipad.html` (`autoNivMedir`, `autoNivGolpe`, `coroCapas`) | El contador de tiempos vuelve a 1 cuando parte cada canción (después de un silencio), así los cambios caen en el borde de los compases (4 tiempos cada uno): el Auto sube al cerrar 4 compases y baja al cerrar 8. Coro: si la fuerza salta de golpe (los últimos 6 s sobre 1,3 veces los 12 s anteriores y cerca de lo más fuerte del último minuto), en el próximo borde de 4 compases las luces chicas se abren al techo en blanco y la pared pasa al tono opuesto de la gama; dura 8 tiempos (16 en los niveles 5 y 6) y vuelve. Solo con el Auto encendido, en Show (3 a 6; nunca con el fader en 0, 1, 2 ni 7, y tocar el fader lo corta), nunca con un juego, como mucho uno cada 16 compases, y va con `auto=1`. |
| Carreras (Code 2) | `krb_luces.ps1` (`/api/escena`: `escena`, `solonivel`, `nivauto`, `Rechazo`; `/api/dj`: `porAuto`), `ipad.html` (`autoNivPaso`, botón de base del control) | El Dell revisa con lo que tiene él, no con lo que un aparato leyó segundos antes. Una orden automática (`auto=1`) o un botón de base (`solonivel=1`) trae la escena: si en el Dell ya hay otra o se apagó, la ignora (así Apagar durante el Coro deja todo apagado). Un paso del Auto o del Coro (`nivauto=1`, y `porAuto=1` en el nivel) se ignora si el Auto está apagado: solo su botón lo prende. El botón de base del karaoke manda solo el nivel y toma la gama que tiene el Dell. Antes de cada paso del Auto, del Coro y del botón de base el panel vuelve a preguntar al Dell y revisa. |
| 12 | `ipad.html` (`djNormas`) | Cada cambio dura como mínimo los golpes del nivel (0 a 3: 16; Show 8; Show alto 4; Show fuerte y Fiesta 2): nunca más rápido que la música. |

Pruebas automáticas: `prueba-escenas.js` (todas las escenas en los 8 niveles, gamas, escenas firma y Coro) y `prueba-dell.js` (programa del Dell simulado con 4 equipos abiertos).
