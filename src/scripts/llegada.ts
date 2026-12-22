import type { Mundo } from '../escena/mundo';

/** La última parada. Se llama en cada cuadro que dibuja la escena. */
export function montarLlegada() {
  return {
    alCuadro(_mundo: Mundo) {},
  };
}
