# Drive With Lag

Simulador 3D nocturno de motos en mundo abierto, para navegador, móvil y Windows. Once motos, 16 rutas con nombre en 44 km de vías (puertos, costa, autovía, avenidas), una ciudad de 500 × 500 m con túnel y aparcamiento subterráneo, y cuatro pistas de barro (5,8 km) donde las ruedas dejan huella, modo a pie y multijugador por salas.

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
| Cámara / reaparecer | C / R | Y / View |
| Bajar o subir de la moto / empujar | F / P | Cruceta arriba / izquierda |
| A pie, dar gas con la mano | V, y luego W (S para soltar) | |
| Motor / punto muerto | I / N | Cruceta derecha / abajo |
| Bocina | H | Pulsar la palanca derecha |
| Saludo motero (V de paz, brazo izquierdo) | G | |
| Patada lateral (rompe el espejo del coche de al lado; el conductor te perseguirá) | K | Pulsar la palanca izquierda |
| Mapa grande | M | |
| Telemetría | T | |
| Pausa y viaje rápido | Esc | Start |

En pantallas táctiles los botones aparecen solos.

## Clima, barro y calidad

- **Hora** (Ajustes): ciclo de día y noche de 40 minutos, siempre de día o siempre de noche. El ciclo sale del reloj real: todos los jugadores ven el mismo cielo.
- **Clima** (Ajustes): automático, seco o lluvia. En automático puede caer un chubasco de unos 4 minutos cada 14; al escampar quedan charcos, que tardan unos 4 minutos en secarse.
- **Charcos**: el asfalto mojado agarra casi como el seco. Donde se resbala es en los charcos, y son los mismos que se ven.
- **Inclinación**: cuanto más gas, más se tumba la moto en la curva, hasta el límite en que rozaría el chasis de cada modelo.
- **Garaje Nakamura**: taller en el mapa (y en Pausa → Taller). Tocas un punto de la moto o del piloto y cambias esa pieza: pintura, llantas, faro, neón, escape, neumáticos, suspensión, ropa, casco y visera. Los colores se guardan en el navegador y los ven los demás jugadores. Sin elegir, los detalles llevan el color del nombre.
- **Tráfico** (Ajustes): apagado, normal o denso. Los coches van por su carril, frenan, ceden el paso y llevan luces; un golpe fuerte te tira. Se retiran durante las carreras.
- **Carreras**: hay dos, 1 km en la autovía y una vuelta al autódromo, y cada una tiene su círculo (en el aparcamiento de la autovía y frente a los boxes). Solo se corre entrando en el círculo con la moto: empieza una cuenta de 30 segundos y quien entre después se apunta.
- **Subir y bajar**: el piloto despliega o recoge la pata de cabra y pasa la pierna por encima. Para dar gas a pie va al lado del acelerador y gira la muñeca según se mantiene W.
- **Motos**: acabado dibujado (luz por bandas y contorno a tinta), sin logotipos.
- **Manillar en primera persona**: reloj redondo con marcha, velocidad, revoluciones, parcial y gasolina; móvil con GPS (carretera actual en azul, gasolineras, amigos y kilómetros recorridos de esa carretera) y retrovisores que reflejan. Los espejos se apagan en Ajustes.
- **Desenfoque de velocidad** (Ajustes): no, suave o como en el vídeo.
- **Suciedad**: la moto coge polvo y barro fuera del asfalto; al rodar por asfalto o con lluvia se va quitando, pero quedan manchas hasta pasar por el **lavadero** (uno en cada gasolinera): para dentro del box y pulsa LIMPIAR (Intro) para dejar limpias todas tus motos.
- **Equipaje** (Garaje Nakamura): rulo, baúl, maletas laterales o todo. Lo ven los demás jugadores.
- **Sonido de motores**: XJ6N, MT-09, Z1000, Africa Twin y S1000RR se calculan explosión a explosión en el hilo de audio (`E4` en el HTML del juego; una ficha por moto en `E4.CF`), ajustados a grabaciones reales, con el ritmo de su corte de encendido y petardazos al soltar gas.
- **Caídas online**: en el online se ven las caídas de los demás tal como ocurren, y en el garaje cada jugador ve solo su moto.
- **Neumáticos y gasolina**: la goma se calienta, se ensucia y se gasta; detente en una gasolinera para repostar y cambiar ruedas. La tecla T muestra la telemetría.
- **Otros jugadores**: las motos chocan entre sí. Un roce empuja; un golpe fuerte tira a los dos. Quien aparece encima de otro lo atraviesa hasta separarse.
- **Reaparecer** (R): la moto vuelve a la vía más cercana a la caída (tu carril o una pista de tierra), siempre en un sitio donde se puede seguir andando. Si la pulsas otra vez sin moverte, te lleva al último punto bueno de la carretera.
- **Barro**: te hundes hasta 40 cm. A fondo sin soltar, la rueda cava y no sales; da toques de gas y saldrás en unos 20 segundos. Quedan surcos, también los de otros jugadores. Nunca reapareces en barro. Hay una **pista de cross** con saltos, marcada en el mapa.
- **Resolución automática** (Ajustes): si el equipo baja de 50 FPS, el juego reduce el antialiasing, la oclusión ambiental y la resolución interna (nunca por debajo del 75 %); los recupera cuando sobra margen.

## Archivos

- `public/assets/aistudio/Ruta_libre_a32be200.html`: el juego completo (mundo, física, sonido, interfaz).
- `public/assets/aistudio/moto_t1000rr.js`: modelo 3D de la T1000RR. `three.r128.min.js`: motor gráfico, incluido para jugar sin conexión.
- `public/assets/aistudio/mt09_sp.bin` y `africa_twin.bin`: modelos de [VTX_car](https://sketchfab.com/VTX_car) modificados, licencia CC BY-NC-SA 4.0 (uso no comercial, con crédito al autor).
- `public/assets/aistudio/ninja_h2.bin`: «[Kawashaki ninja H2](https://sketchfab.com/3d-models/kawashaki-ninja-h2-73eebe213a3043d1a1eb277c8ce05b5f)» de Jonrss, modificado, CC BY 4.0.
- `public/assets/aistudio/xj6n.bin`: Yamaha XJ6N a partir de «[2011 Yamaha XJ6F](https://sketchfab.com/3d-models/2011-yamaha-xj6f-cc14ac89d6b14f94b72ee98ae76b1328)» de VTX_car, modificado (sin carenado, con faro y cúpula propios, sin logos y aligerado), CC BY-NC-SA 4.0 (uso no comercial, con crédito al autor y misma licencia).
- `public/assets/aistudio/z1000.bin`: «[Z1000 2014](https://sketchfab.com/3d-models/z1000-2014-70cecfa5568347428c5ad72e9a156be9)» de e-restrepo1114, modificado, CC BY 4.0.
- `public/assets/aistudio/rider_1.bin` a `rider_4.bin` (un solo modelo en cuatro partes): piloto a partir de «[Motorcyclist](https://sketchfab.com/3d-models/motorcyclist-3dcc1ec7cb404f8d902f5677095cfd57)» de BUY AND PRINT (licencia Sketchfab Standard) y casco «[Racing Helmet - SC04™](https://sketchfab.com/3d-models/racing-helmet-sc04tm-d6f200597f0f4c748a2f30f07a2793d8)» de SDC PERFORMANCE™ (CC BY-NC-ND 4.0), ambos adaptados.
- `server.ts`: servidor web y salas multijugador (`/ws`).
- `src/`: página contenedora e instalación como app.
- `electron/`: versión de Windows.
- `DEFAULT_REMOTE_WS` (dentro del HTML del juego): dirección del servidor común. Móvil, PC y aplicación entran ahí por defecto, sea cual sea el enlace; si no responde, la web usa el servidor de su propio enlace. El servicio debe tener una sola instancia (en Cloud Run, máximo de instancias = 1): las salas viven en su memoria.

## Novedades 1.13.0

- Moto nueva: Husqvarna FS 450 (supermoto, 16 en total), con física, postura, sonido propio, tres escapes y whip.
- DT 125: sonido mucho más agudo, corte a 10 500 rpm, acelerador nervioso de dos tiempos y se pica al dar gas.

## Novedades 1.12.0

- Moto nueva: Yamaha YZF-R3 (bicilíndrica a 180°, 15 en total), con física, postura, sonido propio y tres escapes.

## Novedades 1.11.0

- Moto nueva: Yamaha DT 125 (dos tiempos, 14 en total), con física, postura, sonido propio, tres escapes y whip.
- Hayabusa, GSX-R 600, YZ450F y Twister 300 salen en el menú como «En preparación»: se ven y se giran, pero no se pueden escoger todavía.

## Novedades 1.10.1

- Ciclo del día nuevo: 20 minutos de día, 11 de atardecer, 3 de amanecer y menos de 6 de noche.
- Atardecer con sol bajo y cálido, y opción «Siempre al atardecer» en Ajustes, Mundo.

## Novedades 1.10.0

- Banco de potencia en el taller: la moto va sobre un rodillo y la gráfica sale del mismo par que usa la física.
- Preparación con efecto real: admisión, centralita (con mapa eco), árbol de levas, escape, freno motor, corona, frenos y aligerado.
- Neumáticos slick y de tacos. Todo de serie se comporta exactamente igual que antes.

## Novedades 1.9.0

- Logotipo propio y menú principal nuevo, con un vídeo en bucle de nueve tomas del juego de fondo.
- Motocicletas en un menú aparte, por marca y por tipo, con miniatura, potencia, punta y comparación con la moto actual.
- Teletransporte por zonas desplegables con mapa en el que se puede pulsar.
- Ajustes por categorías; pausa, online y tiempos con el mismo estilo. Todo se maneja también con flechas y mando.
- Texto fijo PRIORITY arriba de la pantalla.

## Novedades 1.8.0

- **Ducati Monster 1100** en el puesto de la Naked Roja: escaneo limpio, ruedas y discos nuevos, dos silenciosos de titanio, física y postura propias. Modelo 3D de [charlyhayoz](https://sketchfab.com/3d-models/ducati-monster-8c5f5943533e47b8af90873f6c6c8563), modificado (CC BY 4.0).
- **Ducati XDiavel S:** cruiser de 1262 cc, batalla larga y pies adelantados. Modelo 3D de [amogusstrikesback2](https://sketchfab.com/3d-models/85fabb8369de492a80a2912acbfba10e), modificado (CC BY 4.0).
- **Voz de V2 a 90°** nueva para las dos, simulada y ajustada midiendo grabaciones de bicilíndricas Ducati de la época.
- **Motos más ligeras:** entre un 18 y un 47 % menos de triángulos en seis de las más pesadas y texturas más pequeñas donde no se nota.

## Novedades 1.7.0

- **Moto nueva:** Kawasaki Ninja ZX-6R, con física, postura, escapes y voz de cuatro en línea ajustada a grabaciones reales. Modelo 3D de [valvetin](https://sketchfab.com/3d-models/kawasaki-ninja-zx-6r-4af2b6840b8045a5af5e8df8a85f04fa), modificado (CC BY 4.0).

## Novedades 1.6.1

- **KTM 1290 Super Duke:** aristas y metales suavizados, asiento de cuero con costuras y texturas PBR (relieve, brillo y metal) en motor, escape, carbono, plásticos, radiador, discos y neumáticos.

## Novedades 1.6.0

- **Moto nueva:** KTM 1290 Super Duke, con física, postura, escapes y voz de V2 propias. Modelo 3D de [Moon1376464](https://sketchfab.com/3d-models/ktm-1290-super-duke-low-poly-and-stylized-d6616c83ea324308bd36e34ea745b5e1), modificado (CC BY 4.0).

## Novedades 1.5.9

- **Sonido de la MV Agusta:** voz nueva ajustada a grabaciones de una Brutale 1000 real (ralentí, a fondo, reteniendo y cambio rápido).

## Novedades 1.5.8

- **Moto nueva:** MV Agusta Brutale 1000 Serie Oro, con física, postura, escapes a los dos lados y voz propia. Modelo 3D de [VTX_car](https://sketchfab.com/3d-models/mv-agusta-brutale-1000-serie-oro-2019-42f4de7b525646e39e0c68e63889df9e), modificado (CC BY-NC-SA 4.0, sin uso comercial).
- **KTM 450 EXC:** la cola se cruza algo más en el aire.

## Novedades 1.5.5

- **KTM 450 EXC:** en el aire, A cruza la cola a la derecha y D a la izquierda, poco a poco (whip); al soltar vuelve sola. Si aterrizas muy cruzado, te caes.

## Novedades 1.5.4

- **Moto nueva:** KTM 450 EXC, con las animaciones de la Africa Twin, dirección propia y el sonido de la Naked Roja. Modelo 3D de [Motocross 3D](https://sketchfab.com/3d-models/ktm-450-exc-d4a99a39c0ff48378ba47af8f8b74dea), modificado (CC BY 4.0).

## Novedades 1.5.3

- **Online:** el servidor común es `wss://dwl-studio7.ai.studio/ws`.
- **Escapes:** al montar uno nuevo desaparece el original y el nuevo se une con su propio tubo; sonidos nuevos para cada tipo.
- **Sonido:** cada moto usa una sola voz de motor (el simulador); los bucles quedan solo de reserva para navegadores sin AudioWorklet.
- **Z1000:** un silenciador y una llama a cada lado.

## Novedades 1.5.2

- **Tráfico:** los coches adelantan a los lentos solo si el carril contrario está libre, y pitan (con ráfagas) si te metes en su carril.
- **Esfuerzo:** tras unos segundos a más de 150 km/h se oye la respiración del piloto y un pitido de oídos tapados; se pasa al aflojar.
- **Escape:** tarda unos 15 s a fondo en empezar a ponerse naranja y unos 30 s en apagarse parado.
- **Cámara del casco:** gran angular mirando abajo; se ven depósito, manos y manillar.
- **Ciudad:** el reflejo de los charcos es de baja calidad y solo se dibuja si hay alguno a la vista.

## Rendimiento

- **Portátiles con dos gráficas (Intel + NVIDIA/AMD):** la aplicación de Windows pide la gráfica potente. En el navegador lo decide Windows: Configuración → Pantalla → Gráficos → tu navegador → Alto rendimiento. En Ajustes del juego se ve la gráfica en uso.
- **Barro:** de lejos es una imagen plana; el relieve 3D y las huellas se crean al llegar a la tierra y se liberan al alejarse.
- Las gráficas modestas empiezan sin multimuestreo (el suavizado FXAA sigue activo) y suben solas si van sobradas.
