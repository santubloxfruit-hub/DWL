@echo off
title Compilar Ruta libre (.exe)
echo [1/4] Instalando dependencias web...
call npm install
if errorlevel 1 goto err

echo [2/4] Compilando simulador 3D...
call npm run build
if errorlevel 1 goto err

echo [3/4] Instalando Electron...
call npm --prefix electron install
if errorlevel 1 goto err

echo [4/4] Generando instalador y ejecutable portable para Windows...
call npm --prefix electron run dist:win
if errorlevel 1 goto err

echo.
echo Listo! Tus archivos .exe estan en la carpeta "release-win".
pause
exit /b 0

:err
echo.
echo Hubo un error al compilar. Verifica que Node.js 20+ este instalado.
pause
exit /b 1
