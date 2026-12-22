import { describe, expect, it } from 'vitest';
import { dibujarSilueta, type Punto } from '../../src/escena/silueta';

const adentro = ([x, y]: Punto, ancho: number, alto: number) => x >= 0 && x <= ancho && y >= 0 && y <= alto;

describe('silueta de la pantalla de carga', () => {
  it.each([
    [2027, 970],
    [1536, 728],
    [1440, 900],
  ])('la mula entera cabe en %i × %i', (ancho, alto) => {
    const puntos = dibujarSilueta(ancho, alto).mula.flatMap((t) => t.puntos);
    expect(puntos.length).toBeGreaterThan(100);
    expect(puntos.filter((p) => !adentro(p, ancho, alto))).toEqual([]);
  });

  it('en el celular el tráiler se sale por la izquierda, pero se ven las dos farolas', () => {
    const { farolas } = dibujarSilueta(390, 844);
    expect(farolas).toHaveLength(2);
    expect(farolas.every((p) => adentro(p, 390, 844))).toBe(true);
  });

  it('cada trazo empieza y termina dentro de la carga', () => {
    const { via, mula } = dibujarSilueta(1536, 728);
    for (const { desde, hasta } of [...via, ...mula]) {
      expect(desde).toBeGreaterThanOrEqual(0);
      expect(hasta).toBeGreaterThan(desde);
      expect(hasta).toBeLessThanOrEqual(1.0001);
    }
  });
});
