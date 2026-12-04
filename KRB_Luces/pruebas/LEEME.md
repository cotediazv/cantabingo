# Pruebas automáticas de las reglas de Cote (luces)

No se instalan en el Dell (el instalador copia solo los archivos del programa).

## Escenas (`prueba-escenas.js`)
Arma todas las escenas del DJ en los 7 niveles y todos los momentos de los juegos, tal como salen al Dell, y revisa las reglas 3, 5, 6, 7, 8, 10 y 12.

    cd KRB_Luces && python3 -m http.server 8791 --bind 127.0.0.2 &
    node pruebas/prueba-escenas.js http://127.0.0.2:8791/ipad.html

Deja `tabla-escenas.html` (todas las escenas con sus colores y velocidades) y `resultado-escenas.txt` junto al guion.

## Dell (`prueba-dell.js`)
Corre el programa real del Dell (el código C# de `krb_luces.ps1`, en simulación, sin cable) con 4 equipos abiertos (celular del DJ, iPad, control básico del karaoke y estación de ritmo) y revisa las reglas 1, 2, 3, 7, 8 y 9, el aviso de fin del juego y el reinicio del programa.

    cd KRB_Luces/pruebas
    sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
    mcs -target:library -out:krb.dll krb.cs
    mcs -r:krb.dll -out:dellsim.exe dellsim.cs
    node prueba-dell.js ..

Necesita mono (`mcs`) y Playwright con Chromium.

- `a664.js` (de Code 2): 32 casos con los paneles reales contra el Dell simulado (Auto 3–6, Coro, Apagar, control del karaoke, desplegable y las 3 carreras). Uso: `node a664.js <carpeta con dellsim.exe> <copia de KRB_Luces sin ultimo-boton.txt ni cabezas-tomadas.txt>`.
