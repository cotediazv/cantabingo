@echo off
setlocal enabledelayedexpansion
title LUCES DE EVENTOS KRB (NO CERRAR ESTA VENTANA)
cd /d "%~dp0"
del /q "%~dp0detenida.txt" 2>nul
echo.
echo   LUCES DE EVENTOS KRB
echo   ====================
echo.
rem ---- Elegir el evento (cada evento es una carpeta dentro de "eventos") ----
set "ULT="
if exist "%~dp0ultimo-evento.txt" set /p ULT=<"%~dp0ultimo-evento.txt"
if defined ULT if not exist "%~dp0eventos\!ULT!\luces.json" set "ULT="
set /a N=0
for /d %%D in ("%~dp0eventos\*") do (
  if exist "%%D\luces.json" (
    set /a N+=1
    set "EV!N!=%%~nxD"
    if /i "%%~nxD"=="!ULT!" (echo   !N!. %%~nxD   ^<-- el ultimo usado) else (echo   !N!. %%~nxD)
  )
)
if !N!==0 (
  echo   No hay eventos en la carpeta "eventos". Cada evento es una carpeta con su luces.json y su programa.js.
  pause
  goto :eof
)
if !N!==1 if not defined ULT set "ULT=!EV1!"
echo.
if defined ULT (
  set "ELEGIDO="
  set /p ELEGIDO=  Escribe el numero del evento y Enter, o solo Enter para abrir el ultimo usado: 
) else (
  set "ELEGIDO="
  set /p ELEGIDO=  Escribe el numero del evento y Enter: 
)
set "EVENTO="
if "!ELEGIDO!"=="" (set "EVENTO=!ULT!") else (set "EVENTO=!EV%ELEGIDO%!")
if "!EVENTO!"=="" (
  echo   Ese numero no esta en la lista.
  pause
  goto :eof
)
> "%~dp0ultimo-evento.txt" echo !EVENTO!
echo.
echo   Abriendo las luces del evento: !EVENTO!
echo   Esta ventana tiene que quedar abierta (se puede minimizar).
echo.
:otra
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0motor\krb_eventos.ps1" -Evento "%~dp0eventos\!EVENTO!"
if exist "%~dp0detenida.txt" goto fin
echo.
echo   El programa se cerro: se vuelve a abrir en 3 segundos...
set KRB_EVENTOS_NAVEGADOR=no
timeout /t 3 >nul
goto otra
:fin
del /q "%~dp0detenida.txt" 2>nul
