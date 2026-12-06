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

## Cortes del cable uDMX (`prueba-cortes.cs`)
Sin cable, llama por reflexión a lo que corre en el Dell: tras un envío fallido el siguiente intento manda el cuadro completo (después de un respiro de 60 ms), el tope de 30 cuadros por segundo al uDMX, los fallos seguidos (con 8 se da el cable por perdido), y el resumen de cortes por hora en el registro (cortes, el más largo, envíos fallidos y el porcentaje de paquetes fallidos; una hora sin nada no deja línea).

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:prueba-cortes.exe prueba-cortes.cs && mono prueba-cortes.exe

No se puede probar aquí: el `powercfg`, el registro de Windows y la reconexión con el uDMX de verdad (se ve en el registro del Dell).
