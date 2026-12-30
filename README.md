# Drive With Lag

Simulador 3D nocturno de motos en mundo abierto, para navegador, móvil y Windows. Seis motos, 16 rutas con nombre en 44 km de vías (puertos, costa, autovía, avenidas), una ciudad de 500 × 500 m con túnel y aparcamiento subterráneo, y cuatro pistas de barro (5,8 km) donde las ruedas dejan huella, modo a pie y multijugador por salas.

## Ejecutar

Necesitas [Node.js 20+](https://nodejs.org/).

```bash
npm install
npm run dev      # desarrollo, http://localhost:3000
```

Producción (web y multijugador en el mismo servidor):

```bash
npm run build
npm start        # puerto 3000, o el que indique PORT
```

El `.exe` de Windows se explica en [WINDOWS_EXE.md](WINDOWS_EXE.md).

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Gas / freno delantero / trasero | W / S / X | RT / LT / A |
| Girar | A, D | Palanca izquierda |
| Embrague, bajar y subir marcha | Shift, Q, E | LB, X, B |
| Caballito | Espacio | RB |
| Cámara / punto seguro | C / R | Y / View |
| Bajar o subir de la moto / empujar | F / P | Cruceta arriba / izquierda |
| Motor / punto muerto | I / N | Cruceta derecha / abajo |
| Minimapa | M | |
| Pausa y viaje rápido | Esc | Start |

En pantallas táctiles los botones aparecen solos.

## Clima, barro y calidad

- **Clima** (Ajustes): automático, seco o lluvia. En mojado hay menos agarre: frena antes y dosifica el gas al tumbar.
- **Barro**: si aceleras a fondo casi parado en barro profundo, la rueda cava y la moto se atasca. Suelta gas o sal marcha atrás con S.
- **Resolución automática** (Ajustes): si el equipo baja de 50 FPS, el juego reduce la resolución interna y el antialiasing; los recupera cuando sobra margen.

## Archivos

- `public/assets/aistudio/Ruta_libre_a32be200.html`: el juego completo (mundo, física, sonido, interfaz).
- `public/assets/aistudio/moto_t1000rr.js`: modelo 3D de la T1000RR. `three.r128.min.js`: motor gráfico, incluido para jugar sin conexión.
- `public/assets/aistudio/mt09_sp.bin` y `africa_twin.bin`: modelos de [VTX_car](https://sketchfab.com/VTX_car) modificados, licencia CC BY-NC-SA 4.0 (uso no comercial, con crédito al autor).
- `server.ts`: servidor web y salas multijugador (`/ws`).
- `src/`: página contenedora e instalación como app.
- `electron/`: versión de Windows. Usa el servidor multijugador indicado en `DEFAULT_REMOTE_WS`, dentro del HTML del juego.
