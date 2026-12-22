import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace } from 'three';

/** La letra de la página, para pintarla en la escena. */
export const LETRA = '"Familjen Grotesk Variable", "Familjen Grotesk", sans-serif';

/** Pinta un lienzo una sola vez y lo entrega como textura. */
export function lienzo(ancho: number, alto: number, pintar: (c: CanvasRenderingContext2D) => void) {
  const l = document.createElement('canvas');
  l.width = ancho;
  l.height = alto;
  const c = l.getContext('2d')!;
  pintar(c);
  const t = new CanvasTexture(l);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}
