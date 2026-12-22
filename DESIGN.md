# Diseño

## La idea

Quien nos contrata mueve carga. La página le muestra algo que conoce: la salida de Bogotá de madrugada, con la mula cargada y los papeles en regla. El scroll es la carretera y la hora avanza con la bajada.

Los paneles y el tablero hablan como un plano técnico, igual que la pantalla de carga: línea fina, tinta azul, papel blanco o azul de noche, y color solo para lo elegido y lo que está en alerta. Nada de brillos de plástico, colores pastel ni dibujos animados. El viaje termina con la mula parqueada y el mensaje en el costado del tráiler.

## Reglas

- **Cada efecto muestra algo del producto.** El tráiler se vuelve de vidrio para mostrar los papeles, las luces se ponen rojas porque se rompió un sello y la mula se levanta para que se vean las llantas. Si un efecto no explica nada, no entra.
- **El texto manda.** Está en el HTML, se lee sin la escena y siempre tiene contraste suficiente sobre ella. Hay una prueba que lo mide.
- **Lo que se oprime crece.** Con el mouse encima el botón se agranda (`.crece`), y el texto se sigue leyendo: si una regla cambia el fondo, cambia también la letra. Hay una prueba que pone el mouse en cada botón y mide.
- **El último cuadro es el mensaje.** Cuando ya no se puede bajar más, lo que queda en pantalla es "Llegamos. ¿Hablamos?" con su botón.
- **La página se puede parar.** El botón "Frenar" detiene todo el movimiento.
- **Celular primero en lo difícil.** Arriba la mula, abajo el panel. La cámara tiene tomas propias para pantalla vertical.

## Color

| Nombre | Valor | Uso |
| --- | --- | --- |
| Noche | `#0d1636` | Tablero, fondo de la madrugada |
| Tinta | `#14204a` | Texto de día |
| Faro | `#ffc64a` | Botón principal, lo elegido, la cabina |
| Alerta | `#b93a09` | Lo que está por vencerse o rinde poco |
| Durazno | `#ffb48a` | Luz del amanecer en la interfaz |
| Papel | `#ffffff` | Documentos y guías |

Los paneles son de vidrio: añil de noche, casi blanco de día.

Los colores del cielo no son fijos. Viven en `src/escena/paleta.ts`, una fila por hora.

## Letra

Familjen Grotesk para todo. Es ancha, clara y aguanta el tamaño del costado de un tráiler, que se pinta con la misma letra de la página.

## Movimiento

- La cámara sigue el scroll con retraso corto. Entre paradas rodea la mula en arco.
- Mientras carga, la mula se dibuja en línea donde va a quedar la de verdad. Al terminar prende las farolas y la línea se vuelve la escena.
- Cada panel tiene una sola entrada, la primera vez que la mula llega a su parada.
- Entre paradas, la niebla se lleva un texto y trae el siguiente.
- La rueda del mouse tiene inercia. El trackpad, el dedo y el teclado no se tocan.
- Con movimiento reducido no hay marcha ni recorrido: la cámara cambia de toma de una vez.

## Voz

Hablamos de "nosotros" y al lector de usted. Frases cortas y palabras del oficio: mula, papeles, llantas, taller. Los datos de ejemplo se dicen como inventados y no se nombran clientes.
