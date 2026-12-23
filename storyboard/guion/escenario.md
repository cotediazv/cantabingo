# El conejo en el escenario: conversa con el animador (productor de espectáculos, APRUEBO)
Cote: «Incluso puede interactuar con el animador, como integrado al escenario.» y «Lo ideal sería lograr enviar el audio desde un celular.»

## Cómo se hace
- **Voz:** un operador fijo («la voz») habla desde SU CELULAR, manteniendo apretado «🎙 Hablar». Así hay diálogo real: el conejo interrumpe, se pica y sorprende, y el animador reacciona. El DJ no sirve, porque mezcla justo en las transiciones. Respaldo sin operador: el animador hace de ventrílocuo a la vista («el conejo me robó el micrófono»), solo para «responde» y «da paso al juego».
- **Efecto por conejo:** cada uno tiene su ajuste de tono y timbre, para que dos conejos no suenen igual.
- **Quién habla:** solo el que habla tiene el visor encendido. La boca LED sigue el audio ya pasado por el efecto, en 3 niveles gruesos, así no se nota el retraso. En el panel del animador se enciende «CONEJO AL AIRE» mientras se mantiene «🎙 Hablar».
- **Sin hablar encima:** la voz del animador baja 10 dB la del conejo (sidechain, en OBS o en una mesa que lo tenga), así que gana el animador. Turnos: el conejo habla después de una pregunta del animador o cuando el animador lo mira.
- **Mirada:** el conejo va abajo a la derecha. El animador se para a la izquierda del cuadro, con una marca en el piso, girado 3/4 hacia la tele. Mira al conejo, reacciona y vuelve al público para el remate.
- **Ensayo:** lectura en mesa, pasada técnica (botón, sidechain, boca y salida de la capa) y pasada con cronómetro. Cada noche, 2 min de prueba de voz antes de abrir la sala.

## Seis momentos
**A. Bingo: desafía al animador (El Turbo).** Activa: la voz, antes del primer número. Entra derrapando por la derecha y sale acelerando antes de `bingo_numero`. Luces: `conejo_entra` rojo.
ANIMADOR: ¿Listos para el bingo? / EL TURBO: ¡Cante más rápido, oiga! / ANIMADOR: Los números se cantan con calma. / EL TURBO: ¡Ya po, que me aburro! / ANIMADOR: Silencio, que viene el primero.

**B. Elegir el juego: responde (La Brisa).** Activa: la voz, en la lámina «¡A votar!», ANTES de «🗳️ Iniciar votación (30 s)». Sube desde abajo y sale antes de que parta la votación (durante los votos el conejo calla). Luces: barrido celeste sobre `juego_siguiente`.
ANIMADOR: Brisa, ¿tú vas a votar? / LA BRISA: Yo calculo, no voto. / ANIMADOR: ¿Y qué calculaste? / LA BRISA: Que el público manda. / ANIMADOR: ¡Entonces, a votar!

**C. El Festival: se pica con otro conejo (La Chispa y El Conde).** Activa: la voz, antes de `festival_canta`. El Conde asoma solo para su línea.
ANIMADOR: Chispa, ¿tú cantarías? / LA CHISPA: ¡Yo nací para esto! / EL CONDE: Con clase, por favor. / LA CHISPA: ¡Uy, el delicado! / ANIMADOR: Tranquilos, que aquí canta el público.

**D. ¿Quién quiere ser ganador?: da paso al juego (El Conde).** Después de los 15 s de `desafio_inicio`. Hace la reverencia y sale antes de `desafio_presenta`.
EL CONDE: Con permiso, maestro. / ANIMADOR: Adelante, Conde. / EL CONDE: Que suba el valiente. / ANIMADOR: ¡Un aplauso para…! (el nombre lo dice el animador)

**E. El último en pie: bromea (El Chasquilla).** Activa: la voz. Entra derrapando de lado y sale tambaleando. Luces: `enpie_inicio` (nuevo, propuesta).
EL CHASQUILLA: Uy, ¡yo ya me caí! / ANIMADOR: Chasquilla, todavía no empieza. / EL CHASQUILLA: Ah, entonces sigo en pie. / ANIMADOR: ¡Todos de pie, entonces!

**F. El Gran Premio: remate con el público (El Chasquilla).** Después de `premio_entrega`, con el ganador ya anunciado. Luces: `conejo_grito` verde, 3 s.
ANIMADOR: ¡Que grite el Verde! / EL CHASQUILLA: ¡No escucho, Verde! / (el público grita) / EL CHASQUILLA: ¡Ahora sí! ¡Vamos, Verde! / ANIMADOR: ¡Un aplauso para todos los equipos!

El Rosko y el Karaoke: solo el puente al juego siguiente. En el Karaoke, solo entre canciones.

## Reglas
1. Una conversación por juego, como máximo: 12 s, 4 o 5 líneas, cada línea del conejo de menos de 1,5 s. Es la única excepción a los 4 s.
2. La última palabra es del animador, y con ella vuelve al público.
3. Palabra de corte: «¡Gracias, <apodo del conejo que habla>!» (por ejemplo «¡Gracias, Brisa!»). La voz suelta el botón y la capa sale.
4. Nunca durante los números, las preguntas, la llamada, la definitiva, los lugares, los votos ni el suspenso.
5. El conejo no dice nombres ni premios, no anuncia al ganador y no le habla a una persona del público: solo al equipo o a todos.
6. El DJ tiene el fader de la voz y el animador tiene «🔇 Silenciar voz».
7. El guion es fijo y se ensaya. La voz improvisa como máximo una línea, si el animador la invita.
