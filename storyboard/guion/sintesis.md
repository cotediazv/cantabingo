# Síntesis del consejo (consulta previa, 23 dic, 8 de 8 APRUEBO): reglas del storyboard de los conejos

Pedido de Cote: «propuesta de integración de los personajes a los juegos, solo en modo storyboard, sin cambiarlos aún… trabajo de lujo». Más: el conejo HABLA EN VIVO (el animador habla por un micrófono en un computador, la voz sale con efecto de personaje y el conejo mueve la boca en la tele y en OBS).

## Los 5 conejos (PROPUESTA PARA COTE: apodos, rasgos y festejos)
Orden fijo de asientos, igual que el GC: Rojo, Celeste, Verde, Amarillo, Morado. Número en el auto (1 a 5) para reconocerlos sin color (daltonismo) y a 64 px.

| # | Equipo | Apodo (propuesta) | Rasgo (uno solo) | Gesto característico | Festejo propio (2 s) | Frase típica |
|---|---|---|---|---|---|---|
| 1 | Rojo | «El Turbo» | el chocón, impaciente | acelera en el lugar (rebote hacia adelante) | choca de frente contra la meta o el borde y rebota | «¡ROJO, ARRIBA!» |
| 2 | Celeste | «La Brisa» | la calculadora, tranquila | gira la cabeza (giro del auto) y ojos entrecerrados «confiado» | trompo limpio de 360 | «¡LIMPIECITO!» |
| 3 | Verde | «El Chasquilla» | el despistado, simpático | derrapa de lado al llegar | doble topón de costado | «¡VAMOS, VERDE!» |
| 4 | Amarillo | «La Chispa» | la showman | rebote saltarín | salta tres veces con orejas arriba | «¡SE PICÓ!» (solo en su festejo del Gran Premio) |
| 5 | Morado | «El Conde» | el elegante, leal | frena en seco, perfecto | reverencia: inclina el auto hacia adelante | «¡CON CLASE!» |

Festejo común de la marca (imitable en la mesa): **dos topones del auto + orejas arriba**, 2 s, con sonido propio y original. Cada equipo le suma su variante.

## Qué puede hacer el conejo (con lo que existe)
- Cara = visor negro con 2 ojos LED. Expresiones por la forma de los ojos, como capa aparte: feliz, sorpresa, confiado, triste, «X» (eliminado), espiral (mareado).
- **Boca para hablar en vivo: una barra LED en el visor que se ilumina con el volumen del micrófono del animador** (no hay boca ni huesos en el modelo: los GLB son una sola malla sin morphs). Versión mínima = sprite 2D sobre el PNG; versión futura = modelo con rig o morph targets.
- Movimiento: rebote, derrape, choque, trompo, giro (la hoja trae 32 ángulos), entrada y salida en auto. Sin blur ni 3D en pantallas de local.
- 6 poses fijas, las mismas en todos los juegos: espera, piensa, acierta, falla, festeja, habla.
- Resolución: el render «heroe» mide 382x480. Dibujarlo a 480 px de alto como máximo, o pedir renders al doble (anotado como pendiente).

## Reglas de aparición
1. **Hace la cortina, no conduce.** Entra en 4 tiempos: presentación, regla en una línea, remate después del ganador, puente al juego siguiente.
2. **Calla y queda quieto** (solo parpadea) en lo que el animador hace en vivo: números del bingo, cada pregunta del Rosko, la llamada y la definitiva de ¿Quién quiere ser ganador?, cada lugar del Festival, los votos y el suspenso.
3. Frases de 2 a 6 palabras, menos de 1,5 s, color del equipo primero. Nunca dice nombres, premios ni reglas largas, y nunca repite lo que dice la pantalla.
4. **Nunca anuncia al ganador antes que el animador**: reacciona después del «📣 Para anunciar». El destello de luz del ganador es de la persona, no del conejo.
5. Cada aparición dura 4 s como máximo y no está siempre en pantalla.
6. Nunca tapa: el QR con «Escanea el código QR con tu celular», los números, el cartón, la rueda, la pregunta, el reloj, los nombres, el botón verde ni el aviso de KRB Kids.
7. **Un conejo protagonista por viñeta.** Los 5 juntos solo en presentaciones, el marcador y el festejo final.
8. Nunca se burla: el que pierde recibe «¡CASI!» o «¡LA PRÓXIMA!», con ojos tristes del conejo, nunca de la persona.

## Equipos (PROPUESTA PARA COTE: cambia reglas, se decide aparte)
- Cada persona recibe su equipo al entrar a la sala, con la regla de hoy de El Gran Premio (va al equipo con menos gente), y lo mantiene toda la noche. El celular se pinta con su color.
- Cada juego suma a su equipo en una **barra de 5 colores**. Se muestra 3 s en los intermedios, y el conejo que va primero se adelanta en su auto. El Gran Premio es la final de la noche.
- «Momento grito»: el animador dice «¡Que grite el Verde!» y los celulares de ese equipo se llenan de su color 3 s. Code 4 pone ese color en las luces.
- Sin esa regla: en los juegos individuales sale el conejo del equipo que le tocó al concursante.

## Lugar fijo en cada pantalla
- **Tele o tablero (16:9):** esquina inferior derecha, fuera del QR y del aviso de KRB Kids.
- **Vertical (9:16):** franja de abajo, siempre el mismo lugar.
- **OBS/GC:** tercio de abajo o esquina, fuera de la franja del QR.
- **Celular del público:** arriba (la transmisión va abajo). PNG chico, sin sonido, solo en la espera, en «¡Saliste sorteado!» y en el festejo de su equipo (1,5 s). Nunca encima de los 2 s de instrucciones.
- **Celular del piloto (Gran Premio):** su conejo arriba y chico en la parrilla; nunca en el espejo ni sobre la vista a bordo.
- **Panel del animador:** sin conejo. Solo «qué dice el conejo», el disparador, «Conejos sí/no» y «🔇 Silenciar voz».

## Color y marca
- El conejo siempre va sobre fondo noche #0c0b12 con una línea dorada #f4bf5a, nunca sobre el color del local.
- Tono propio por equipo: el morado del equipo, más azulado que el de Kennedy (#7350c8); el rojo del equipo, más anaranjado que el de Tobalaba.
- En Kennedy el Morado no es «la mascota del local».
- Los conejos nunca aparecen en KRB Kids (allí está el osito), y el osito nunca aparece en la Sala.
- Estilo de piloto, no infantil: nada pastel, sin corazones, sin ojos gigantes ni diminutivos.
- Sin parecido a Energizer, Bugs Bunny, Roger Rabbit, el logo de Playboy, Bad Bunny ni Mario Kart.
- Las etiquetas van en Big Shoulders, en mayúsculas y sin emojis. Sin burbujas redondeadas.

## Voz en vivo (marcar en cada viñeta: 🎙 HABLA EN VIVO)
- La voz es la del animador, por su micrófono en el computador, con efecto de personaje. No es voz generada.
- Sale por el tablero principal hacia los parlantes del local, igual que hoy suena el tablero. En OBS va solo para la transmisión y no suena dos veces. El DJ y el animador pueden cortarla con «Silenciar».
- La boca LED del visor se mueve con el volumen, en la tele y en OBS.
- El animador elige qué conejo habla: el panel muestra la frase sugerida y el botón del conejo.
- Nunca habla a la vez que el animador sin efecto ni encima de una canción.

## Luces (idea para Code 4, con los momentos que ya existen)
- La presentación va con `juego_siguiente`; la regla, sobre `desafio_base` o `rosko_pantalla`; el remate, después de `premio_entrega` (9 s), nunca encima de `*_ganador`.
- Suspenso (`festival_lugar_suspenso`, `rosko_10s`, `desafio_definitiva`): el conejo queda quieto.
- Momentos nuevos para proponer a Code 4:
  - `conejo_entra`: barrido del color del equipo;
  - `conejo_sale`;
  - `conejo_grito`: el local se pinta del color del equipo 3 s;
  - momentos de El último en pie, del Gran Premio, de Elegir el juego y del karaoke, que hoy no tienen.

## Operación
- **Decos y `pv.html`:** PNG de menos de 150 KB, que solo se mueve o se agranda. Sin video encima, WebGL ni variables CSS.
- Si el PNG no carga, la pantalla queda igual que hoy.
- El conejo aparece solo cuando lo manda el servidor (inicio, ganador, intermedio), y la tele y el celular lo muestran a la vez.
- Interruptor «Conejos sí/no» por sala, en el panel, en `/cc` y en el Centro de control.
- **Redes:** cierres de juego en vertical 720x1280, con el conejo en la mitad de arriba. Sin caras ni nombres del público mientras el aviso de datos personales siga apagado.
- **Karaoke:** solo entre canciones, sobre la entrada del DJ. Nunca sobre la letra ni mientras alguien canta.

## Capa del conejo que habla (idea de Cote, 23 dic)
- Es una **segunda capa de GC superpuesta**: fondo transparente, encima de todo en OBS y en la tele, alojada afuera como otra fuente de navegador. Es independiente de la capa gráfica actual (#capa): un efecto no la corta.
- **Aparece solo cuando se activa.** En cada viñeta se marca:
  - **Activa:** el animador («🎙 Conejo» en su panel, apretar para hablar), el operador (desde el GC Master) o el juego (en su momento fijo).
  - **Entra y sale:** el modo típico es entrar en auto desde la derecha con un derrape de 0,4 s y salir hacia la derecha. Otros modos: sube desde abajo, o en el Gran Premio cruza en diagonal.
- Si la capa no carga, el GC queda igual que hoy.

## La voz se manda desde un celular (Cote, 23 dic: «Lo ideal sería lograr enviar el audio desde un celular»)
- Quien le da la voz (el animador, el operador o el DJ) abre un enlace en su teléfono y aprieta **«🎙 Hablar»**. Mientras lo mantiene apretado, la capa del conejo aparece en la tele y en OBS y la boca LED se mueve. Al soltarlo, el conejo sale de cuadro.
- REEMPLAZA a «🎙 Conejo en el panel del animador». En cada viñeta, «Activa: 🎙 Hablar en el celular de quien le da voz», o «el juego», en sus momentos fijos.
- La pantalla de ese celular lleva:
  - los 5 conejos para elegir quién habla;
  - el botón grande «🎙 HABLAR», para mantener apretado;
  - la frase sugerida del momento;
  - «🔇 Silenciar» y el aviso de «en vivo».
- El audio va por WebRTC con un servicio externo, sin pasar por nuestro servidor. Lo investiga Code 2.

## Cómo entra y sale la capa (corrección del consejo, 23 dic)
- **Momento del juego** (las viñetas de cada juego): la capa entra cuando el juego llega a ese momento, porque el servidor la manda. Quien le da voz dice la frase manteniendo «🎙 Hablar» en su celular. El conejo sale solo 4 s después de soltar, o 4 s después de entrar si no habla.
- **Conversación** (las escenas con el animador): quien le da voz activa «💬 Conversación» en su celular. El conejo se queda en pantalla entre línea y línea y sale con «Terminar» o con la palabra de corte («¡Gracias, Brisa!», con el apodo del conejo que habla).
- **Sin texto escrito:** la tarjeta del conejo en pantalla lleva solo el número, el equipo, el apodo y «HABLA EN VIVO», nunca la frase, porque la voz puede improvisar. Las frases del storyboard son subtítulos del guion.
- **En OBS** la capa es otra fuente de navegador encima de todo.
- **En la tele de los locales** (decos con `pv.html` y tableros) no se puede poner una segunda fuente encima: la capa va dentro de la misma página, en un recuadro transparente que no recibe toques.
- **El audio no pasa por nuestro servidor:** va del celular a la capa (alojada en Cloudflare Pages) por Cloudflare Stream (WHIP/WHEP). La boca LED se mueve en la misma capa con el audio que le llega. Como opción, el servidor podría mandar un aviso mínimo de qué conejo está activo, unos pocos bytes por entrada y salida.
- La bajada automática de la voz del conejo cuando habla el animador (sidechain) necesita una mesa que la tenga, o se hace en OBS.
