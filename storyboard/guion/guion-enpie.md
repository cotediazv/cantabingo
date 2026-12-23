# Guion del storyboard: «El último en pie» (`enpie`)

Juego en prueba: todo el salón contesta desde el celular (3 rondas de 4 preguntas con 3 vidas y la banca, recta final con una vida) y termina con una final hablada en el escenario con 3 finalistas. Por esas dos partes (salón y escenario) van 5 viñetas.
Fases reales: `lobby`, `question`, `reveal`, `cut`, `final`, `done`. Pantallas: tablero y pantalla de pie `#ep` (con las personas dibujadas en el corte), GC `#epg`, celular `#penpie`, panel `#/enpiectl`, pantalla liviana `sEnpie()`.
Hoy este juego no manda ningún momento de luces (no está en el sorteo ni en el menú, así que tampoco sale `juego_siguiente`): todas las luces de este guion son propuestas.

---

## Viñeta 1 · «Todos de pie»

- **Momento del juego:** presentación. Fase `lobby`, al abrir el juego desde el lobby («🧪 Juego en prueba: El último en pie»).
- **Pantalla:** tele/tablero 16:9 (también vertical 9:16 y OBS/GC con el mismo disparo).
- **Conejo(s):** los 5 juntos (presentación), en el orden fijo Rojo, Celeste, Verde, Amarillo, Morado. Habla El Turbo (Rojo, 1): es el impaciente y el que abre.
- **Qué hace:** entran en auto uno tras otro y frenan en fila; pose «espera»; ojos «feliz». El Turbo pasa a «habla» y acelera en el lugar (rebote hacia adelante); los otros solo parpadean. Salen en auto a los 4 s.
- **Dónde va:** tablero: franja baja derecha, fuera del QR con «Escanea el código QR con tu celular» y del aviso de KRB Kids; no tapa el título. Vertical: franja de abajo. OBS/GC: tercio de abajo, sin tapar `epg-name` (el nombre del juego es lo más grande del GC) ni la franja del QR.
- **Voz:** el animador: «Llega El último en pie: todo el salón juega desde el celular». Luego 🎙 HABLA EN VIVO: "¡ROJO, ARRIBA! ¡TODOS DE PIE!" Después el animador sigue con el QR.
- **Luces (idea para Code 4):** `enpie_inicio` (nuevo, propuesta) junto a `conejo_entra` (nuevo, propuesta): barrido de los 5 colores y queda la base del juego.
- **Celular del público:** «¡Prepárate! Tienes 3 vidas» con la lista corta; arriba, PNG chico del conejo de su equipo, sin sonido (solo en esta espera).
- **Boceto:** captura real de `#ep` en `lobby` con el QR a la izquierda; los 5 autos en fila en la esquina inferior derecha, el Rojo un poco adelantado y con la barra LED de la boca encendida.

## Viñeta 2 · «Sin apuro»

- **Momento del juego:** instrucciones. Justo antes del primer «▶ Iniciar pregunta» (los celulares ya mostraron sus 2 s de instrucciones), en `lobby`.
- **Pantalla:** tele/tablero 16:9.
- **Conejo(s):** La Brisa (Celeste, 2): es la calculadora y tranquila, y este juego no tiene reloj (el tiempo lo maneja el animador).
- **Qué hace:** entra en auto, gira la cabeza (giro del auto) hacia el público; pose «piensa» y luego «habla»; ojos «confiado» (entrecerrados). Sale en auto. 4 s en total.
- **Dónde va:** esquina inferior derecha, fuera del QR y del aviso de KRB Kids. No aparece encima de las instrucciones del celular ni en el panel.
- **Voz:** el animador lee el «📢 Instrucciones» del panel (3 vidas, la banca, 3 de 4 vuelves con 1 vida). Luego 🎙 HABLA EN VIVO: "¡CELESTE: SIN APURO, PIENSA!" El animador remata: «Primera pregunta».
- **Luces (idea para Code 4):** `conejo_entra` (nuevo, propuesta) en celeste y vuelve a la base; nada encima de la pregunta.
- **Celular del público:** las instrucciones ya pasaron; queda la espera con «Tienes 3 vidas». Sin conejo encima de los 2 s de instrucciones.
- **Boceto:** captura de `#ep` antes de la primera pregunta; La Brisa en la esquina inferior derecha, girada tres cuartos, ojos entrecerrados, boca LED encendida.

## Viñeta 3 · «El piso tiembla»

- **Momento del juego:** suspenso y corte de ronda. Fase `cut` (fin de la ronda 1, 2 o 3): el piso tiembla (sonido `rumble`), las personas dibujadas que perdieron caen a la banca y suben las que volvieron.
- **Pantalla:** tele/tablero 16:9 y pantalla de pie (las personas dibujadas no van en el GC, el celular ni la pantalla liviana).
- **Conejo(s):** El Chasquilla (Verde, 3): el despistado simpático, para darle ánimo a los que bajaron a la banca sin burla.
- **Qué hace:** durante el temblor y las caídas (unos 6 s) **no está**: el suspenso es de las personas dibujadas. Cuando el lienzo queda quieto y el animador dijo los números, entra derrapando de lado; pose «falla» con ojos «triste» (del conejo, nunca de la persona) y pasa a «habla» con ojos «feliz». Sale en auto. 4 s.
- **Dónde va:** esquina inferior derecha, fuera de la base dorada, la banca y el número grande («N personas de pie»). Si el lienzo llega a la esquina, no sale (se queda sin conejo).
- **Voz:** el animador lee el «📣 Para anunciar» del corte («N en pie · N en la banca»; desde la segunda ronda, cuántos bajaron y cuántos volvieron). Luego 🎙 HABLA EN VIVO: "¡VERDE: LA PRÓXIMA SUBES!" El animador sigue: «Siguiente ronda». En el corte de la ronda 3 calla (ahí el animador anuncia la recta final; ver viñeta 4).
- **Luces (idea para Code 4):** `enpie_corte` (nuevo, propuesta): temblor de luces con el `rumble`, quietas al terminar; el conejo entra después, sin luz propia.
- **Celular del público:** sus vidas o «Estás en la banca» y su cuenta para volver; sin conejo (no es espera ni festejo).
- **Boceto:** captura de `#ep` en `cut` con el lienzo ya quieto (personas de pie arriba, banca abajo); El Chasquilla a medio derrape en la esquina inferior derecha, lejos de la banca.

## Viñeta 4 · «Con clase, al escenario»

- **Momento del juego:** puente y suspenso. Del corte de la ronda 3 a la recta final (todos con una vida, el que falla se va, hasta que queden 3) y de ahí a la final en el escenario, fase `final` (preguntas habladas por turnos, «✔ Correcta» / «✘ Incorrecta»).
- **Pantalla:** tele/tablero 16:9 y OBS/GC.
- **Conejo(s):** El Conde (Morado, 5): el elegante, para el paso a la parte seria del juego.
- **Qué hace:** aparece una sola vez, cuando ya están los 3 finalistas y antes del primer turno: entra en auto, frena en seco perfecto; pose «habla», ojos «confiado». Sale en auto. Durante la recta final y todos los turnos de la final **calla y no está en pantalla** (es el suspenso del animador).
- **Dónde va:** tablero: esquina inferior derecha, sin tapar los 3 finalistas, su lugar bajo el nombre ni de quién es el turno. OBS/GC: esquina, fuera de la franja del QR y de `epg-name`.
- **Voz:** el animador: «Quedan 3: suban al escenario». Luego 🎙 HABLA EN VIVO: "¡MORADO: CON CLASE, FINALISTAS!" Después calla: el animador hace cada pregunta.
- **Luces (idea para Code 4):** `enpie_recta_final` (nuevo, propuesta) al cerrar la puerta de la banca; `enpie_final` (nuevo, propuesta) al subir los 3; `enpie_eliminado` (nuevo, propuesta) con cada «✘ Incorrecta». El conejo no tiene luz propia aquí.
- **Celular del público:** los finalistas y de quién es el turno (lo que ya muestra `#penpie`); sin conejo.
- **Boceto:** captura de `#ep` en `final` con los 3 finalistas y su lugar; El Conde frenado en la esquina inferior derecha, auto recto, boca LED encendida.

## Viñeta 5 · «El último en pie»

- **Momento del juego:** ganador y festejo. Fase `done`, después de que el animador lee el «📣 Para anunciar» (nombre, lugar y «Premio mayor») y del confeti.
- **Pantalla:** tele/tablero 16:9, vertical 9:16 y OBS/GC.
- **Conejo(s):** festejo final: los 5. Con la regla de equipos, adelante el conejo del equipo del ganador; sin ella, La Chispa (Amarillo, 4), la showman.
- **Qué hace:** entran en auto; festejo común (dos topones + orejas arriba, 2 s) y el de adelante suma su festejo propio (La Chispa: salta tres veces con orejas arriba); ojos «feliz»; el de adelante en «festeja» y luego «habla». Salen en auto. 4 s.
- **Dónde va:** tablero: franja baja derecha, sin tapar el nombre completo del ganador ni su lugar. Vertical: franja de abajo. OBS/GC: tercio de abajo, fuera de la franja del QR.
- **Voz:** el animador anuncia primero: «¡El último en pie es…!» con el nombre completo. Después del confeti: 🎙 HABLA EN VIVO: "¡SE PICÓ! ¡QUEDÓ EN PIE!" (o la frase típica del equipo del ganador, con su color primero). Luego el animador: «Un aplauso».
- **Luces (idea para Code 4):** `enpie_ganador` (nuevo, propuesta) es el destello de la persona; `premio_entrega` (existe, pero hoy este juego no lo manda: nuevo aquí, propuesta) a los 9 s; el remate del conejo va después de `premio_entrega`, nunca encima de `enpie_ganador`.
- **Celular del público:** quién ganó y que viene el próximo juego; arriba, 1,5 s el PNG del conejo de su equipo festejando (solo si la regla de equipos está).
- **Boceto:** captura de `#ep` en `done` con el nombre del ganador al centro y el confeti; los 5 autos en la franja baja derecha, el Amarillo adelante en el aire.

---

## Notas del juego

- El juego está en prueba y fuera del sorteo, el menú y `/cc`: Cote decide si los conejos entran ya en la versión de prueba o cuando el juego pase al menú (y si en `/cc` va «Conejos sí/no» para este juego).
- Las personas dibujadas son la estrella del corte: el conejo nunca va encima del lienzo ni durante el temblor; si en alguna pantalla no hay esquina libre, ese corte va sin conejo.
- Ninguno de los momentos de luces de este juego existe: hay que acordar con Code 4 los nombres `enpie_*` y si este juego manda `premio_entrega`.
