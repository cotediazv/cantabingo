# Control de las luces de Kennedy, como lo ve el animador (Code 4, 26 dic)

Punto 15 de la misión de Cote (página de aprobación de las pantallas). Capturas en celular (iPhone 13, a doble resolución) del panel de la sala light de Mercado Kennedy (`#/karaokectl/kennedy`, el mismo que abre el equipo en `#/equipo/kennedy`).

**Cómo se sacaron:** con la Sala en un servidor de prueba y el panel de las luces que está instalado hoy en el Dell (versión 8da4d0a), en modo simulado. No se tocaron las luces de Kennedy ni el Dell. La lista del karaoke y los nombres son de prueba, y el estado del Dell es un latido simulado. El aviso amarillo de abajo («Nadie está escuchando la música…») sale porque en la simulación no hay música; en el local aparecen los BPM reales.

| N.º | Archivo | Qué muestra |
|---|---|---|
| 1 | `01-karaoke-con-control-de-luces-basico.png` | Pestaña Karaoke con el «CONTROL DE LUCES BÁSICO» fijo abajo: Stand By, Previa, Show y Fiesta, brillo y Apagar; encima, la pestaña «▲ MÁS LUCES». |
| 2 | `02-mas-luces-desplegado.png` | «▲ MÁS LUCES» abierto: las escenas por familia y, a la derecha, la ACTITUD (0 a 7 y Auto); arriba, «▼ VOLVER AL KARAOKE». |
| 3 | `03-mas-luces-escena-y-actitud-elegidas.png` | Con una escena elegida (Galaxia) y la actitud en «5 Show alto». |
| 4 | `04-mas-luces-estrobo-encendido.png` | Estrobo encendido: el botón se pone rojo y dice «tocar para apagar». |
| 5 | `05-pestana-luces-dell-todo-bien.png` | Pestaña «💡 Luces»: arriba, el semáforo «Dell: todo bien»; abajo, el panel del DJ. |
| 6 | `06-pestana-luces-dell-con-problema.png` | El semáforo cuando algo falla (aquí, el cable de las luces): se despliega solo, en rojo, con las 10 cosas que revisa. |
| 7 | `07-panel-dj-frios.png` | Panel del DJ, escenas Fríos (Medianoche, Hielo, Lavanda, Océano), con Automático, Tap, Apagar, la intensidad (Mínimo a Fiesta, Auto, Estrobo) y el brillo. |
| 8 | `08-panel-dj-calidos.png` | Escenas Cálidos (Vela, Dorado, Atardecer, Terciopelo). |
| 9 | `09-panel-dj-rosados.png` | Escenas Rosados (Rosa, Magenta, Galaxia, Neón Kennedy). |
| 10 | `10-panel-dj-contraste-pagina-1.png` | Escenas Contraste, página 1 (Azul y ámbar, Magenta y celeste, Morado y dorado, Rojo y azul). |
| 11 | `11-panel-dj-contraste-pagina-2.png` | Contraste, página 2 (Azul, rojo y violeta), con los botones ‹ ›. |
| 12 | `12-panel-dj-intensos.png` | Escenas Intensos (Brasas, Rojo intenso, Fuego, Fiesta). |
| 13 | `13-panel-dj-actitud-show-fuerte.png` | Intensidad elegida: «Show fuerte» queda marcada. |
| 14 | `14-panel-dj-cabezas.png` | Página «Cabezas»: Cabeza 1, 2, 3 o Las 3; ancho (Angosto, Medio, Ancho); «Encender cabezas» y «Soltar · vuelven a la escena». |
| 15 | `15-ayuda-1-escenas-y-botones.png` | Ayuda «?» (1 de 5): las escenas y los botones de abajo. |
| 16 | `16-ayuda-2-cabezas-y-si-algo-falla.png` | Ayuda (2 de 5): Cabezas y «Si algo falla». |
| 17 | `17-ayuda-3-version-y-aviso-del-cable.png` | Ayuda (3 de 5): versión de las luces y aviso al celular si se corta el cable. |
| 18 | `18-ayuda-4-obs-transmision-automatica.png` | Ayuda (4 de 5): OBS (transmisión automática, reapertura a toda hora, «Pausar OBS 30 min», «Contar las pantallas de nuevo»). |
| 19 | `19-ayuda-5-diagnostico-y-registro.png` | Ayuda (5 de 5): diagnóstico del Dell, registro de la noche y «Cerrar». |

## Observaciones para la revisión (no se cambió nada)

1. Los botones Stand By, Previa, Show y Fiesta del control básico no quedan marcados al tocarlos: con las gamas de color instaladas, el Dell informa la familia de la escena y no el botón. Por eso no hay una captura aparte de «Show tocado»: se vería igual que la 1.
2. Con el semáforo del Dell en rojo y desplegado (captura 6), en el celular las escenas del panel del DJ quedan aplastadas en franjas delgadas. Pendiente de revisar con Code 1, que es dueño del recuadro de la pestaña Luces.
3. La versión completa del panel de luces (la del iPad del técnico, con mapa del salón, programa y momentos de los juegos) no la usa el animador y no está aquí.
