/**
 * Convierte el scroll en un punto del viaje. Mientras se lee una parada la
 * cámara se queda quieta; el tramo entre dos paradas ocurre en la última
 * pantalla antes de llegar a la siguiente.
 */
export function posicionDelViaje(y: number, topes: readonly number[], alto: number): number {
  const ultimo = topes.length - 1;
  for (let i = 0; i < ultimo; i++) {
    const llega = topes[i + 1]! - alto * 0.12;
    const sale = Math.max(topes[i]! + alto * 0.08, llega - alto * 0.85);
    if (y < sale) return i;
    if (y < llega) return i + (y - sale) / (llega - sale);
  }
  return ultimo;
}
