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
- **Niveles (01:17):** «Muy baja, baja, media, media alta, alta, súper alta y locura.»
- **Previa (01:03):** «Que esté 30 segundos en unos colores, luego cambia hacia otro.»
- **Reglas anteriores de la misma noche:** «Olviden eso del show» (el Show del día queda fuera). «Yo nunca di la orden de que hubiera un solo operador»: «si hay 3 equipos conectados, manda el último que apretó el botón». «No se va a reiniciar» (el Dell).

## Cómo las cumple el programa (rama code4/reglas-cote)

| Regla | Dónde | Qué hace |
|---|---|---|
| 1 | `krb_luces.ps1` (`Dj()`, `RecordarDj`), `ipad.html` | Ningún panel cambia la escena por su cuenta (sin Show del día; el control del karaoke ya no prende el Automático). El Dell guarda lo último que se apretó desde cualquier equipo. |
| 2 | `krb_luces.ps1` (`EjecutarMomento`, `VolverDj`) | El momento del juego gana cuando ocurre; un botón posterior manda hasta el siguiente momento; al terminar el juego el Dell vuelve solo a lo último apretado (escena, nivel y Automático, o apagado). |
| 3 y 6 | `ipad.html` (`previaBonita`, `previaCombos`) | Toda la Previa va por tiempo: una combinación de colores 30 s, fundido de 6 s a otra distinta, 12 combinaciones antes de repetir; cabezas solo sobre el escenario; frente blanco cálido. |
| 4 | `instalar.ps1` | Todo llega solo con la actualización del Dell (fuera del horario de actividades); la estación de ritmo se vuelve a abrir sola. |
| 5 | `ipad.html`, `luces.json`, `momentos.txt` | Sin verde ni lima en escenas, colores base ni momentos de los juegos (la Correcta pasa a amarillo). |
| 7 | `ipad.html` (`NIVELES`, `djCapas`) | 7 botones de nivel junto a las escenas; el nivel es de todos los equipos y nunca cambia solo. Abajo más lento y más tenue, arriba más rápido y más fuerte; el frente no cambia. El Automático elige escenas según el nivel, no según el volumen. |
| 8 | `ipad.html` (`djEstrobo`) | Botón «⚡ Estrobo» independiente: cambiar de escena no lo apaga; se apaga con el mismo botón; en la Previa está bloqueado. Ninguna escena hace estrobo sola. |
| 9 | Paso 2 (`krb_luces.ps1`) | Pendiente: lo hará el Dell con el silencio que mide la estación de ritmo. |
| 10 | `ipad.html` (`djNormas`) | Show y Animado: frontales y cabezas 1 y 2 en blanco cálido fijo (sin destellos); la cabeza 3 mira la tarima. Fiesta: cabezas sobre el escenario. |
| 12 | `ipad.html` (`djNormas`) | Cada cambio dura como mínimo los golpes del nivel (Muy baja 16, Baja 8, Media 4, Media alta y Alta 2, Súper alta y Locura 1): nunca más rápido que la música. |

Pruebas automáticas: `prueba-escenas.js` (todas las escenas en los 7 niveles) y `prueba-dell.js` (programa del Dell simulado con 4 equipos abiertos).
