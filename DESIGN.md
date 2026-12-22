# Diseño

## La idea

Quien nos contrata mueve carga. La página le muestra algo que conoce: la salida de Bogotá de madrugada, con la mula cargada y los papeles en regla. El scroll es la carretera y la hora avanza con la bajada.

Lo atrevido es la escena. Todo lo demás se queda quieto: una sola letra, un solo color de acento y paneles blancos.

## Reglas

- **Cada efecto muestra algo del producto.** El tráiler se vuelve de vidrio para mostrar los papeles, las luces se ponen rojas porque se rompió un sello y la mula se levanta para que se vean las llantas. Si un efecto no explica nada, no entra.
- **El texto manda.** Está en el HTML, se lee sin la escena y siempre tiene contraste suficiente sobre ella. Hay una prueba que lo mide.
- **La página se puede parar.** El botón "Frenar" detiene todo el movimiento.
- **Celular primero en lo difícil.** Arriba la mula, abajo el panel. La cámara tiene tomas propias para pantalla vertical.

## Color

| Nombre | Valor | Uso |
| --- | --- | --- |
| Noche | `#0d1636` | Tablero, fondo de la madrugada |
| Tinta | `#14204a` | Texto de día |
| Faro | `#ffc64a` | Botón principal, lo elegido, la cabina |
| Alerta | `#b93a09` | Lo que está por vencerse o rinde poco |
| Papel | `#ffffff` | Paneles |

Los colores del cielo no son fijos. Viven en `src/escena/paleta.ts`, una fila por hora.

## Letra

Familjen Grotesk para todo. Es ancha, clara y aguanta el tamaño del costado de un tráiler, que se pinta con la misma letra de la página.

## Movimiento

- La cámara sigue el scroll con retraso corto. Entre paradas rodea la mula en arco.
- Al abrir, encienden las luces y llega la primera claridad. Es la única entrada animada.
- Con movimiento reducido no hay marcha ni recorrido: la cámara cambia de toma de una vez.

## Voz

Hablamos de "nosotros" y al lector de usted. Frases cortas y palabras del oficio: mula, papeles, llantas, taller. Los datos de ejemplo se dicen como inventados y no se nombran clientes.
