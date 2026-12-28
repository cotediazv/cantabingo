# Pruebas automáticas de las reglas de Cote (luces)

No se instalan en el Dell (el instalador copia solo los archivos del programa).

## OBLIGATORIO antes de cada publicación a `luces-estable` (Code 0 / Cote, 5 dic)
Todo cambio al programa del Dell pasa primero por **`prueba-reglas.js`**, que tiene que terminar con todo OK:

    node pruebas/prueba-reglas.js          # unos 15 min; RAPIDO=1 recorre menos escenas (para ir probando, no para publicar)

1. **Compila igual que Windows**: el C# de `krb_luces.ps1` con `mcs -langversion:5 -warn:4 -warnaserror` (Add-Type en Windows trata las advertencias como errores: así no partió la suite el 4 dic), con y sin el `#pragma`.
2. **Archivos**: cada `.ps1`, `.bat`, `.vbs` e `ipad.html` está en la lista del instalador; el C# sin tildes fuera de los comentarios; `volver-atras.ps1` en ASCII y llamado por el vigilante.
3. **Reglas en la salida del Dell** (muestreo cada 40 ms, con los candados de `luces.json`): las 20 gamas en los niveles 0 a 7, las escenas de antes, Automático, cabeza tomada, botón de estrobo (sí en Fiesta, no en la Previa), Apagar y un momento de juego (exento). Falla si hay estrobo sin su botón, verde, master de las mini a medias, un canal fijo distinto, o si en Previa/Show (niveles 2 a 6) el frente no está en blanco cálido pleno o las cabezas no están en blanco al escenario.

Deja `resultado-reglas.txt`. Además se corren `prueba-dell.js` y `blanco-chk.js`.

**Lo que no se puede probar aquí**: los guiones de PowerShell y VBS (`volver-atras.ps1`, la actualización y el vigilante) no corren en este entorno; se revisan leyendo y la prueba real es en el Dell.

## Escenas (`prueba-escenas.js`)
Arma todas las escenas del DJ en los 7 niveles y todos los momentos de los juegos, tal como salen al Dell, y revisa las reglas 3, 5, 6, 7, 8, 10 y 12.

    cd KRB_Luces && python3 -m http.server 8791 --bind 127.0.0.2 &
    node pruebas/prueba-escenas.js http://127.0.0.2:8791/ipad.html

Deja `tabla-escenas.html` (todas las escenas con sus colores y velocidades) y `resultado-escenas.txt` junto al guion.

## Dell (`prueba-dell.js`)
Corre el programa real del Dell (el código C# de `krb_luces.ps1`, en simulación, sin cable) con 4 equipos abiertos (celular del DJ, iPad, control básico del karaoke y estación de ritmo) y revisa las reglas 1, 2, 3, 7, 8 y 9, el aviso de fin del juego y el reinicio del programa.

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:dellsim.exe dellsim.cs
    node prueba-dell.js ..

Necesita mono (`mcs`) y Playwright con Chromium.

- `a664.js` (de Code 2): 32 casos con los paneles reales contra el Dell simulado (Auto 3–6, Coro, Apagar, control del karaoke, desplegable y las 3 carreras). Uso: `node a664.js <carpeta con dellsim.exe> <copia de KRB_Luces sin ultimo-boton.txt ni cabezas-tomadas.txt>`.

## Ritmo base de 100 BPM (`prueba-base.cs`)
Cote, 15 dic: «Cuando no haya música, el tap base es 100 BPM». Corre el código real del Dell en simulación con un efecto que avanza un paso por golpe y revisa: sin música un paso cada 0,6 s; con música a 120 BPM uno cada 0,5 s y sin golpes de más; al cortarse la música vuelve a 0,6 s sin saltos (la pausa más larga, 1,1 s); un golpe atrasado no lo prende; y la música que vuelve justo después de un golpe del Dell no se cuenta dos veces. Unos 30 s.

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:prueba-base.exe prueba-base.cs && mono prueba-base.exe

## Automático cada 8 compases (`prueba-frases.cs`)
Cote, 15 dic: «Los cambios de escena entre luces duran 8 compases (32 tiempos)»; opción 1.1, «Cada ocho compases». Corre el código real del Dell con su servidor web y hace de panel del DJ (pregunta `/api/dj` con la lista de escenas y manda `/api/escena` con el golpe, como el panel). Revisa: sin música (100 BPM) la escena cambia justo en el golpe 1 de cada frase (golpes 1, 33, 65…), cada 19,2 s, y el aviso llega entre 0,5 y 4,5 s antes; con música a 120 BPM, cada 16 s en el borde de la frase y una sola escena por frase aunque el panel pregunte cada 0,3 s; si el DJ toca otra escena mientras la del Automático espera su golpe, manda el DJ; con otro grupo o el Automático apagado no cambia nada. Unos 3 minutos.

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:prueba-frases.exe prueba-frases.cs && mono prueba-frases.exe ..

## Cortes del cable uDMX (`prueba-cortes.cs`)
Sin cable, llama por reflexión a lo que corre en el Dell: tras un envío fallido el siguiente intento manda el cuadro completo (después de un respiro de 60 ms), el tope de 30 cuadros por segundo al uDMX, los fallos seguidos (con 8 se da el cable por perdido), y el resumen de cortes por hora en el registro (cortes, el más largo, envíos fallidos y el porcentaje de paquetes fallidos; una hora sin nada no deja línea).

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:prueba-cortes.exe prueba-cortes.cs && mono prueba-cortes.exe

No se puede probar aquí: el `powercfg`, el registro de Windows y la reconexión con el uDMX de verdad (se ve en el registro del Dell).

## prueba-fuente.cs (18 dic)
Corre el servidor real en simulación y revisa que solo UNA estación de ritmo le mande golpes al Dell: dos estaciones a la vez
(108 BPM, desfasadas medio tiempo) dan 108 y no 216; si la primera se calla, a los 3 s toma la otra; el Tap siempre gana.
`mcs -r:krb.dll -out:prueba-fuente.exe prueba-fuente.cs && mono prueba-fuente.exe` → «TODO OK».

## Tope de destellos del Show fuerte (`prueba-destellos.cs`)

El parpadeo de la pared («-x2») armado como a 90 BPM y tocado por el Dell con música a 128, 140 y 180 BPM y sin música:
nunca más de 3 destellos en cualquier segundo (WCAG 2.3.1, ITU-R BT.1702). Tarda ~30 s.

    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:prueba-destellos.exe prueba-destellos.cs && mono prueba-destellos.exe ..

## Automático, 2 minutos y Súper verde (`prueba-auto.cs`)

Tocar una escena no apaga el Automático ni le borra el tiempo; en el Show con el Auto apagado queda manual; en la Previa a
los 2 minutos sin cambio se prende solo; los botones de base cambian el grupo (modo); Súper verde sale verde en la salida y
con otra escena vuelve el candado sin verde. Tarda ~5 min. Antes: `node -e "require('./candados')('..')"` (borrar después
../candados.txt).

    mcs -r:krb.dll -out:prueba-auto.exe prueba-auto.cs && mono prueba-auto.exe ..

## Ciclos del Show (`prueba-ciclos.js`)

A 90, 100 y 128 BPM: el parpadeo de Show fuerte (Rítmico y Muy intenso) y la ráfaga de Jugado caen dentro de la frase de
32 tiempos, también después del freno del Dell, así que se ven aunque el Automático cambie la escena en cada frase.

    node prueba-ciclos.js http://127.0.0.2:8791/ipad.html
