# Servidor online de Drive With Lag

El juego ya incluye la interfaz de multijugador. Para que jugadores de distintos ordenadores se vean entre sí, hay que desplegar este servidor WebSocket público.

## Desplegar gratis en Render

1. Entra en Render e inicia sesión con GitHub.
2. Selecciona **New → Blueprint**.
3. Conecta el repositorio `santubloxfruit-hub/DWL`.
4. Selecciona la rama `fix/electron-websocket` mientras se prueba esta integración.
5. Render detectará `render.yaml`. Confirma la creación del servicio `drive-with-lag-online`.
6. Espera a que el servicio quede como **Live**.
7. Copia la URL HTTPS que Render asigne, por ejemplo `https://drive-with-lag-online.onrender.com`.

## Conectar desde el juego

1. Abre Drive With Lag y pulsa **ONLINE**.
2. En **Servidor público**, pega la URL HTTPS de Render.
3. Escribe tu apodo y una sala (por ejemplo `LIBRE`).
4. Pulsa **Conectar**.
5. Los demás jugadores deben usar exactamente la misma URL y el mismo nombre de sala. Cada jugador puede tener su propio apodo.

La dirección del servidor, el apodo y la sala se guardan localmente para la próxima vez.

## Comprobación

Abre `https://TU-SERVIDOR.onrender.com/health`. Debe responder JSON con `ok: true`.

## Límites importantes

- El plan gratuito de Render puede suspender el servicio cuando no recibe tráfico. La primera conexión después de una pausa puede tardar.
- El servidor es público y, por ahora, las salas no tienen contraseña ni autenticación. No uses nombres privados ni compartas información personal.
- Este servidor sincroniza posiciones y estados básicos de las motos. No es un servidor autoritativo de físicas: cada cliente simula su propia moto.
- El servidor debe estar desplegado y accesible por HTTPS/WSS para que funcione entre distintos ordenadores. El servidor local que Electron inicia por sí solo no sustituye este despliegue.
