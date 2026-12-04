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
| 12 | `ipad.html` (`djNormas`) | Cada cambio dura como mínimo los golpes del nivel (Muy baja 16, Baja 8, Media 4, Media alta y Alta 2, Súper alta y Locura 1): nunca más rápido que la música. |

Pruebas automáticas: `prueba-escenas.js` (todas las escenas en los 7 niveles) y `prueba-dell.js` (programa del Dell simulado con 4 equipos abiertos).
