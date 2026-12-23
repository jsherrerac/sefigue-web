# Sefigue

La página de Sefigue, software para transportadoras de carga. El scroll es un viaje de madrugada de Bogotá a Honda: una mula baja de 2.600 a 220 metros mientras amanece, y en cada parada se puede probar una parte de lo que hacemos.

![La mula saliendo de Bogotá a las 4:40 de la mañana](docs/salida.jpg)

| Parada | Qué se prueba |
| --- | --- |
| Albán, 5:45 | El tráiler se vuelve de vidrio y adentro van los papeles del vehículo. Se elige uno y se ve si el sistema ya avisó. |
| Villeta, 6:20 | Una bitácora sellada con SHA-256. Al cambiar un renglón se rompen los sellos que siguen y las luces del tráiler se ponen rojas. |
| Guaduas, 7:50 | La mula se levanta y las 22 llantas quedan sueltas. Cada una abre su hoja de vida, como en RAB Tires. |

| ![Los papeles dentro del tráiler](docs/papeles.jpg) | ![La cadena de sellos rota](docs/bitacora.jpg) | ![Las 22 llantas separadas](docs/llantas.jpg) |
| --- | --- | --- |

Los papeles, movimientos, llantas y costos de la página son inventados.

## Cómo está hecha

- [Astro](https://astro.build) entrega el HTML con todo el texto. La escena se descarga después, así que la página se lee aunque no haya WebGL o JavaScript.
- [Three.js](https://threejs.org) dibuja la escena. No hay modelos ni texturas descargadas: la mula, las montañas, los árboles y el cielo se generan con código.
- La mula no se mueve. Lo que avanza es el terreno, que se calcula en la tarjeta gráfica a partir de la distancia recorrida.
- El cielo, la niebla y los reflejos salen de una sola función y de una tabla de seis horas del día. Para cambiar el ánimo de la página se edita [`src/escena/paleta.ts`](src/escena/paleta.ts).
- El SHA-256 de la bitácora es real y corre en el navegador.
- Con "movimiento reducido" la mula queda parqueada. Si el equipo no da, baja la resolución antes que la fluidez.

Las decisiones de diseño están en [`DESIGN.md`](DESIGN.md).

## Correrla

Necesita Node 24 y pnpm.

```sh
pnpm install
pnpm dev
```

El botón de contacto lleva a WhatsApp si existe la variable `PUBLIC_WHATSAPP` (ver `.env.example`). Si no, lleva a GitHub.

## Pruebas

```sh
pnpm check   # tipos
pnpm test    # datos, sellos, ruta y curvas de la carretera
pnpm build
pnpm e2e     # la página en Chrome, en computador y celular
```

Con `PAGINA=https://…` las mismas pruebas corren contra una página ya publicada.

Las pruebas de página usan el Chrome instalado y revisan accesibilidad con axe, contraste del texto sobre la escena y con el mouse encima, la pantalla de carga, el cuadro final, desbordes desde 320 px, movimiento reducido, que los paneles sirvan sin WebGL y que el texto se lea sin JavaScript.

## Publicarla

Está hecha para Vercel. `vercel.json` manda las cabeceras de seguridad, entre ellas una política de contenido que solo deja correr los scripts propios. Si cambia el script de la cabecera de `index.astro`, hay que cambiar su huella; una prueba avisa.

## Carpetas

```
src/escena/       la escena en Three.js: camino, paisaje, mula, cámara y colores
src/scripts/      une el scroll y los paneles con la escena
src/datos/        ruta, papeles, bitácora y llantas de ejemplo
src/componentes/  los paneles y el tablero de abajo
scripts/          capturas, imágenes y versión en un solo archivo
```
