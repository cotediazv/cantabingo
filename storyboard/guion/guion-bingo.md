# Storyboard de los conejos · Bingo («El Bingo de <local>»)

Juego de una sola parte: 4 viñetas. En el bingo no hay concursante en el escenario hasta que aparece el ganador, así que el conejo de las viñetas 1 a 3 lo elige el guion, y el de la viñeta 4 es el del equipo del ganador (con la regla de equipos) o el que elija el animador (sin ella).

---

## Viñeta 1 · «Se abre el bingo»

- **Momento del juego:** el bingo se carga como juego siguiente. La sala parte con el GC del bingo puesto y `bigQr` apagado. Todavía no se elige la figura.
- **Pantalla:** tele/tablero 16:9 (tablero del bingo con el QR y «Escanea el código QR con tu celular»), y lo mismo en el GC de OBS.
- **Conejo(s):** los 5 juntos, porque es una presentación. Habla La Chispa (Amarillo, n.º 4), porque es la showman y le toca abrir.
- **Qué hace:** entran los 5 en sus autos en el orden fijo (Rojo, Celeste, Verde, Amarillo, Morado) y se detienen cada uno con su gesto: El Turbo acelera en el lugar, La Brisa gira la cabeza, El Chasquilla derrapa, La Chispa da un rebote, El Conde frena en seco. Pose «espera» y ojos felices. La Chispa pasa a la pose «habla» con la boca LED encendida. Salen a los 4 s.
- **Dónde va:** en la esquina inferior derecha del tablero, en fila corta. No tapa el QR, la frase del QR, el título «El Bingo de <local>» ni el aviso de KRB Kids. En OBS va en el tercio de abajo, fuera de la franja del QR.
- **Voz:** el animador dice antes: «¡Llegó el bingo! Saquen el celular». Luego, con efecto, 🎙 HABLA EN VIVO: «¡AMARILLO PRENDE EL BINGO!». Después el animador dice: «Escaneen el QR, pongan su nombre y apellido».
- **Luces (idea para Code 4):** `juego_siguiente`. Al entrar, `conejo_entra` (nuevo, propuesta) con un barrido amarillo corto. Al salir, `conejo_sale` (nuevo, propuesta).
- **Celular del público:** el nombre de la actividad y lo que viene (`syncAct()`). Arriba, el PNG chico del conejo de su equipo en pose «espera», sin sonido. La transmisión sigue abajo.
- **Boceto:** captura real del tablero del bingo con el QR. Los 5 autos en fila en la esquina inferior derecha sobre una placa noche #0c0b12 con una línea dorada; La Chispa un poco más adelante, con la boca LED encendida.

---

## Viñeta 2 · «Ojo a la figura»

- **Momento del juego:** el animador elige la figura (acción `patterns`). La figura grande sale unos 4 s en todos los dispositivos (`figSplash`). El conejo entra **después** de que se va la figura grande, nunca encima.
- **Pantalla:** tele/tablero 16:9 y vertical 9:16.
- **Conejo(s):** La Brisa (Celeste, n.º 2), porque es la calculadora y la figura es cosa de contar casillas.
- **Qué hace:** entra en su auto y gira la cabeza hacia la figura del tablero. Pose «piensa» y ojos «confiado» (entrecerrados). Al hablar pasa a la pose «habla». Se queda 3 s y sale.
- **Dónde va:** en la esquina inferior derecha del tablero y en la franja de abajo de la vertical. No tapa la figura del tablero, el cartón de números, el QR ni el aviso de KRB Kids.
- **Voz:** el animador lee el recuadro «📢 Instrucciones»: «Todos juegan desde las mesas, con su cartón en el celular. Gana quien complete primero la figura. Empate: sorteo.». Luego, 🎙 HABLA EN VIVO: «¡CELESTE, OJO A LA FIGURA!». Después el animador nombra la figura y parte.
- **Luces (idea para Code 4):** hoy no hay momento al elegir la figura. Proponer `bingo_figura` (nuevo, propuesta): un destello suave al aparecer la figura grande. Con el conejo, `conejo_entra` (nuevo, propuesta) en celeste.
- **Celular del público:** primero las instrucciones del bingo durante 2 s (`phoneHowto`, `BINGO_HOWTO`), **sin conejo**. Después, el cartón con la figura. El conejo no aparece en el celular en este momento.
- **Boceto:** captura del tablero justo después de la figura grande, con la figura chica visible. La Brisa en la esquina inferior derecha, con el auto girado hacia la figura y los ojos entrecerrados.

---

## Viñeta 3 · «Anda al público»

- **Momento del juego:** se cantan los primeros 8 números (`bingo_numero`). El conejo **calla y no aparece** mientras salen los números. Después del octavo, el botón verde dice «🚶 Anda al público» y el servidor no deja sacar el noveno hasta que el animador lo toca (`publico`). En esa pausa entra el conejo, una sola vez por ronda.
- **Pantalla:** tele/tablero 16:9 y GC de OBS.
- **Conejo(s):** El Chasquilla (Verde, n.º 3), porque es el despistado simpático y la pausa de ir a las mesas es su momento.
- **Qué hace:** entra derrapando de lado y se detiene. Pose «habla» con ojos felices. Después pose «espera», solo parpadea. Sale antes de que el animador toque el botón y salga el noveno número. 4 s como máximo.
- **Dónde va:** en la esquina inferior derecha del tablero. En OBS va en la esquina, fuera de la franja del QR. No tapa los números ya cantados, el último número, el cartón, el QR ni el aviso de KRB Kids.
- **Voz:** el animador dice antes: «Voy a las mesas, ¿quién va cerca?». Luego, 🎙 HABLA EN VIVO: «¡VERDE, A LAS MESAS!». Después el animador conversa con el público en vivo (el conejo ya calla).
- **Luces (idea para Code 4):** `bingo_al_publico`. El conejo entra con `conejo_entra` (nuevo, propuesta) en verde y sale con `conejo_sale` (nuevo, propuesta). Si se usa el «Momento grito» de los equipos: `conejo_grito` (nuevo, propuesta), con el local pintado de verde 3 s.
- **Celular del público:** su cartón con los números marcados. Sin conejo (es jugada). Con la regla de equipos y el «Momento grito», el celular del equipo Verde se llena de verde 3 s.
- **Boceto:** captura del tablero con 8 números cantados y el último grande. El Chasquilla en la esquina inferior derecha, en pleno derrape, con el auto un poco de lado.

---

## Viñeta 4 · «¡Bingo!» (remate y puente)

- **Momento del juego:** alguien completa la figura (`bingo_ganador_aparece`) y sale la celebración «¡BINGO!» a pantalla completa con el nombre. El animador revisa y acepta el cartón, y anuncia con el recuadro «📣 Para anunciar» (`bingo_ganador_confirmado`). A los 9 s, `premio_entrega`. **Recién ahí** entra el conejo, con el remate y el puente al juego siguiente.
- **Pantalla:** tele/tablero 16:9, vertical 9:16 y GC de OBS. En redes, el cierre en vertical 720x1280 con el conejo en la mitad de arriba y sin la cara ni el nombre del ganador.
- **Conejo(s):** el conejo del equipo del ganador. Para el boceto: El Conde (Morado, n.º 5), por su festejo de reverencia. Si hay dos ganadores de equipos distintos, salen sus dos conejos, sin hablar. Sin la regla de equipos, el animador elige el conejo en el panel.
- **Qué hace:** entra y frena en seco. Hace el festejo común (dos topones del auto y orejas arriba) y su variante: la reverencia, inclinando el auto hacia adelante. Pose «festeja» con ojos felices. Al hablar pasa a la pose «habla». Sale a los 4 s.
- **Dónde va:** en la esquina inferior derecha del tablero, en la franja de abajo de la vertical y en el tercio de abajo de OBS. No tapa el nombre completo del ganador, su lugar bajo el nombre, el cartón ganador, la figura ni el aviso de KRB Kids. Nunca aparece durante la celebración «¡BINGO!».
- **Voz:** el animador dice antes: «¡Tenemos ganador del bingo!» y anuncia el nombre, el cartón y la figura con el «📣 Para anunciar». Después del premio, 🎙 HABLA EN VIVO: «¡MORADO, CON CLASE!». Después el animador hace el puente: «Ya viene el próximo juego».
- **Luces (idea para Code 4):** `bingo_ganador_aparece` y `bingo_ganador_confirmado` son de la persona (el conejo no aparece). El conejo entra después de `premio_entrega` con `conejo_entra` (nuevo, propuesta) en morado y sale con `conejo_sale` (nuevo, propuesta). Nunca encima de los momentos del ganador.
- **Celular del público:** el ganador ve «¡Ganaste el bingo!». Los demás ven quién ganó y «Ya viene el próximo juego», y vuelve el botón de KRB Kids. El equipo del ganador ve su conejo en pose «festeja» arriba 1,5 s, sin sonido. Con la regla de equipos, la barra de 5 colores va 3 s en el intermedio y el conejo que va primero se adelanta en su auto.
- **Boceto:** captura de la pantalla del ganador ya confirmado, con el nombre completo y el cartón. El Conde en la esquina inferior derecha, haciendo la reverencia con las orejas arriba, en una placa noche con una línea dorada.

---

## Notas del juego

1. El conejo no puede aparecer durante los números: solo en la pausa de «Anda al público» (una vez por ronda) y después de `premio_entrega`. Cote decide si en la pausa de «Anda al público» habla o solo aparece.
2. La figura grande (4 s) y las instrucciones del celular (2 s) van primero, y el conejo entra después. Proponer `bingo_figura` a Code 4 es una decisión de Cote.
3. Sin la regla de equipos, el bingo no tiene concursante antes del ganador: Cote decide si el conejo de la viñeta 4 lo elige el animador o si el bingo usa siempre al mismo conejo.
