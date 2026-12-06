@echo off
title KRB SHOW - luces del show (NO CERRAR ESTA VENTANA)
cd /d "%~dp0"
del /q "%~dp0detenida.txt" 2>nul
echo.
echo   KRB SHOW: abriendo las luces del show...
echo   Esta ventana tiene que quedar abierta (se puede minimizar).
echo.
:otra
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0krb_show.ps1"
if exist "%~dp0detenida.txt" goto fin
echo.
echo   El programa se cerro: se vuelve a abrir en 3 segundos...
set KRB_SHOW_NAVEGADOR=no
timeout /t 3 >nul
goto otra
:fin
del /q "%~dp0detenida.txt" 2>nul
