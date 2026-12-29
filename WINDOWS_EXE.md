# Ruta libre para Windows (`.exe`)

El entorno en la nube corre en Linux sin Wine ni Electron, por lo que no puede generar el binario `.exe` aquí directamente. Tienes todo listo para obtener tu `.exe` en un paso:

## Opción A — Automática en GitHub (sin instalar nada en tu PC)
1. Sincroniza o sube este proyecto a GitHub.
2. Entra a la pestaña **Actions** de tu repositorio → **Build Windows EXE** → **Run workflow**.
3. Al terminar, descarga **Ruta-libre-Windows-exe** con ambos archivos:
   - `Ruta libre Setup 1.1.0.exe` (instalador con acceso directo en escritorio y menú Inicio).
   - `Ruta libre 1.1.0.exe` (ejecutable portátil).

## Opción B — En tu PC Windows (con doble clic)
Con [Node.js 20+](https://nodejs.org/) instalado, haz doble clic en **`build-windows.bat`** (o ejecuta en terminal):

```powershell
npm install
npm run build
npm --prefix electron install
npm --prefix electron run dist:win
```

Los `.exe` aparecerán dentro de la carpeta **`release-win/`**. Pulsa **F11** dentro del juego para alternar pantalla completa.
