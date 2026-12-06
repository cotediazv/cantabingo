@echo off
title KRB SHOW - detener
echo.
echo   Deteniendo las luces del show...
echo detenida> "%~dp0detenida.txt"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.CommandLine -like '*krb_show.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('  Detenido (proceso ' + $_.ProcessId + ')') }"
echo   Listo. Para volver a abrirlo: INICIAR.bat
echo.
pause
