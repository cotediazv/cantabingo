# Grand Prix sin tap: diseño único (22 dic)

Decisiones de Cote (por Code 0): se quita el tap; práctica → vuelta rápida simultánea → parrilla → carreras; desafíos del público con temática de carreras o de los conejos desde la práctica; minijuego tipo «la víbora»; la carrera la gana sobre todo el piloto que maneja bien; el público ayuda con turbos.
Propuestas del consejo: fiesta, videojuegos y sim racing (las tres de acuerdo en la dirección). Donde se contradecían, Code 1 eligió así (marcado «Elegido»).

## 1. Escala y física (sim racing)
- Auto de 2 m: `GP_LARGO` 0,5 toques (hoy 1,5 = 6 m), `GP_ANCHO` 0,35. Pista de 13 m (plano maestro, `public/gp-plano.json`).
- El auto anda al 100 % de lo que maneje el piloto; se elimina el «70 % sin batería / 100 % con batería» (`gpMult`). Queda el aspirado (6 %).
- Muro sin rebote: el auto queda pegado y desliza (lat 0,98, velocidad lateral 0); pierde 12–35 % según ángulo × velocidad; corte de acelerador 0,3 s solo si perdió más de 25 %. Igual en el servidor.
- Entre autos: por detrás pierde 15 % el que pega y 4 % el que recibe; de lado se separan 0,12 de lat y pierden 3 %, con chispas y vibración. Nunca girar ni sacar de pista.
- Sin `ventajaSeg` en el Grand Prix: la parrilla es el premio.

## 2. Etapas
1. **Práctica, 60 s** (Elegido: 60 s de sim racing, no 75). Todos desde la grilla; sin choques entre autos (semitransparentes, sin aspirado), el muro sí. Piloto: vuelta actual, última, mejor y barra delta. Tele: torre de mejores vueltas. Público: la caravana (20 s) y luego desafíos. El turbo no se usa (el piloto recibe uno de prueba a los 30 s para aprender el gesto; no cuenta para nada).
2. **Clasificación, ~20 s: fantasmas y vuelta lanzada.** Los 5 a la vez, semitransparentes, sin choques, sin aspirado, sin turbo. Largan parados a la salida de la curva 4 (¼ de vuelta antes de la meta); el tiempo corre al cruzar la línea, cruce interpolado al milisegundo. Corte de pista (lat < −1,1 en curva > 0,3 s): +1 s. Tope 2 × la vuelta más rápida (mínimo 25 s); quien no llega va atrás por distancia. Empate: menos cortes, luego mejor vuelta de la práctica. Tele: fantasmas + tabla en vivo (+0,412). Público: «MIRA LA PANTALLA», sin botón; cronómetro y sectores de su piloto. Pole: `festejo()` chico y «📣 Para anunciar».
3. **Parrilla, 15 s:** 2 filas como F1: pole adentro (lat −0,4), P2 afuera 1 toque atrás, P3 adentro −2, P4 afuera −3, P5 adentro −4. Tele con los tiempos; GC «Larga 1.º»; piloto «Largas 3.º» y semáforo; público «Tu equipo larga 3.º».
4. **Carreras, 3 vueltas.** Vueltas 1 y 2: desafíos cada 15 s; caravana (15 s) en la vuelta 2. **Última vuelta sin juegos**: todos los celulares «¡MIRA LA PANTALLA!». Bandera a cuadros, ganador con `festejo()`, podio, ranking de turbos usados y, en la final, el campeón.

## 3. Turbo (videojuegos + sim racing)
- **Gesto:** los dos pulgares a la vez en los dos bordes del celular (menos de 0,2 s de diferencia, 0,15 s apretados). Un solo apretón; nada de tocar repetido.
- **Cuándo:** solo con la batería al 100 % y dentro de la pista. Se guarda uno; máximo 1 por vuelta (3 por carrera). Ya no se enciende solo (`batOf`).
- **Efecto (Elegido: +10 % de sim racing, para que la habilidad pese 3 a 4 veces más):** velocidad máxima +10 % por 3 s, con un poco más de aceleración; en curva hace patinar. «Turbo perfecto» (activado en los primeros 0,5 s al salir de la curva, sin patinar) dura 3,5 s; en curva, la tele dice «Turbo perdido».
- **A bordo:** con batería llena los bordes laten en el color del equipo con un pulgar dibujado y «TURBO»; al activarlo vibra 150 ms, empuje de cámara, FOV 78°→90°→78° en 0,4 s, barra que se vacía.
- **Tele y GC:** la turbina bajo el alerón se llena como un arco del color del equipo; llena, late en blanco; activada gira rápido con el centro naranja y blanco (sin estela ni rayas). «¡Rojo activa el turbo!»; si adelanta en esos segundos: «¡Rojo pasa a Celeste con turbo!» y campanita.
- **Público del equipo:** destello del color y «¡Tu piloto usó el turbo que cargaste!» 2 s.

## 4. Desafíos del público (fiesta)
- El servidor agenda `des: {n, tipo, semilla, at}` en `GET /api/carrera` al menos 3 s antes; el celular juega con su propio reloj y manda un solo POST `{n, pts}` (acepta hasta `at + 8 s`; 0–100; reacción < 100 ms = 0). Si el aviso llega tarde, no juega ese y muestra «el próximo en N s». Envío con espera al azar de 0 a 600 ms.
- Canvas 2D chico, sin WebGL ni giroscopio, `touch-action:none`, blancos de al menos ¼ de pantalla. Todos juegan el mismo desafío; en los de tiempo la pausa es al azar por celular.
- Ciclo de 15 s: aviso con mano animada 1,5 s → juego 4 s → envío 1 s → resultado 2,5 s (celular y franja chica en la tele, sin tapar la pista) → descanso ~6 s («mira la tele»).
- **Los 6** (baraja sin repetir hasta que salgan todos):
  1. Semáforo de largada: 5 rojas se apagan a los 0,6–1,8 s; 100 a ≤ 200 ms → 0 a 700 ms; antes = salida en falso (0).
  2. Cambio de rueda en boxes: arrastrar la rueda al eje; 100 a ≤ 0,8 s → 0 a 3 s.
  3. Sigue la curva: un trazo por la chicana; puntaje por cercanía a la línea ideal.
  4. Cambio de marcha: tocar cuando la aguja pasa por la franja verde.
  5. Los conos: el conejo en 3 carriles, deslizar para esquivar 3 conos.
  6. Atrapa la bandera a cuadros: un toque sobre la bandera que cruza.
- **La caravana del conejo** (tipo «la víbora», diseño propio; videojuegos): el conejo del equipo en su autito avanza siempre por un patio de asfalto; el dedo apoyado es un joystick invisible (giro suave, máx 240°/s). Zanahoria: +1 autito al tren; tuerca: +1 punto; bidón: +3 y +25 % de velocidad 2 s. Al pasar por el box del color del equipo con 3 autitos o más, los descarga: cada uno vale el largo del tren; el box cambia de lugar. Al chocar (cono, muro, su propio tren) se sueltan los autitos desde ahí y se pueden volver a enganchar. Nadie queda eliminado. 20 s en la práctica, 15 s en la vuelta 2. Vale como 3 desafíos. Tele: franja «La caravana: Rojo 34 · Celeste 28…».
- **Batería del equipo** (Elegido: «mitad mejor» de fiesta, la más justa con equipos de 3 a 60): en cada desafío el valor del equipo es el promedio de la mitad mejor de sus jugadores activos (mandaron algo en los últimos 2). Cada desafío suma valor/100 × 25 % de batería. La batería cargada en la práctica pasa a la carrera hasta 50 %.
- Puntaje personal: suma de sus 8 mejores desafíos → ganador del público.
- `simulador.js`: personas virtuales que responden 30–95 y a veces no responden.
- Panel y `/cc`: pausar desafíos y cambiar el intervalo.

## 5. Una sola fuente de datos (sim racing)
- SSE ~4 por segundo: `gp.tab = [{h, pos, lap, laps:3, d, cur, last, best, gap, int, tur:{n, on}, inc, st}]` + `gp.fase` (practica | clas | parrilla | carrera) + `gp.t0`.
- 10 lazos de cronometraje por vuelta; gap e intervalo contra el último lazo común.
- «Vuelta X de 3» del líder (luego «Bandera a cuadros»); clasificación con 3 decimales; gaps con 1 decimal; «+1 V».
- Tele, GC, piloto y público solo dibujan lo que manda el servidor.

## 6. Textos a cambiar
`gpClasBox` («Tócala lo más rápido posible durante 60 segundos»), `GP_PUB` y `gpTabStrip` («Toca tu celular y llena la batería»), y todo texto que invite a tocar repetido.
