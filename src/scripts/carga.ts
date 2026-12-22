/**
 * Pantalla de carga. La clase "cargando" la pone el <head> antes de pintar;
 * aquí se quita. Nunca puede dejar la página tapada.
 */
export function montarCarga() {
  const { classList } = document.documentElement;
  const quitar = () => classList.remove('cargando');
  return {
    /** Avance real de la carga, de 0 a 1. */
    avanzar(_parte: number) {},
    /** La escena ya dibujó su primer cuadro, quieta y con las luces apagadas. */
    async terminar() {
      quitar();
    },
    /** No hubo escena: se muestra la página de una vez. */
    fallar: quitar,
  };
}
