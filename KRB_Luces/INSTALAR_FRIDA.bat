@echo off
title Luces KRB - instalar en Frida Kahlo
rem Solo en el computador de las luces de Frida Kahlo. En el Dell de Kennedy se usa INSTALAR.bat.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar.ps1" -Local frida
timeout /t 30
