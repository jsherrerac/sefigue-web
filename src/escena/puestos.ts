import { type BufferAttribute, type BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';

/**
 * Cosas repetidas a los lados de la vía. Cada copia tiene un puesto fijo en el
 * camino; cuando queda atrás reaparece adelante con otro azar.
 */
export const PUESTO_GLSL = /* glsl */ `
  uniform float uLargo;
  attribute float aPuesto;
  void puesto(out float X, out float vuelta) {
    float Xi = aPuesto * uLargo;
    float k = floor((uS + uLargo * 0.5 - Xi) / uLargo);
    X = Xi + k * uLargo;
    vuelta = mod(k, 512.0);
  }`;

export function enPuestos(geo: BufferGeometry, n: number) {
  const g = new InstancedBufferGeometry();
  g.index = geo.index;
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a as BufferAttribute);
  g.setAttribute(
    'aPuesto',
    new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i / n)), 1),
  );
  g.instanceCount = n;
  return g;
}
