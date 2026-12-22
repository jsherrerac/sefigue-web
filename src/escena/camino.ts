/**
 * El trazado de la carretera. Las mismas curvas se usan en dos lados: en
 * JavaScript para orientar la mula y en GLSL para dibujar el asfalto. Salen de
 * estas constantes para que nunca se separen.
 */
type Onda = readonly [amplitud: number, frecuencia: number, fase: number];

const CURVAS: readonly Onda[] = [
  [9, 0.0085, 0],
  [3.2, 0.021, 1.3],
];
const PENDIENTES: readonly Onda[] = [
  [2.1, 0.006, 0],
  [0.7, 0.017, 0.7],
];

const sumar = (ondas: readonly Onda[], x: number) =>
  ondas.reduce((t, [a, f, o]) => t + a * Math.sin(x * f + o), 0);
const derivar = (ondas: readonly Onda[], x: number) =>
  ondas.reduce((t, [a, f, o]) => t + a * f * Math.cos(x * f + o), 0);

export const caminoZ = (x: number) => sumar(CURVAS, x);
export const caminoY = (x: number) => sumar(PENDIENTES, x);
/** Giro de la mula sobre el eje Y para quedar alineada con la vía. */
export const giroEn = (x: number) => -Math.atan(derivar(CURVAS, x));
/** Cabeceo de la mula: positivo cuando la vía sube. */
export const pendienteEn = (x: number) => Math.atan(derivar(PENDIENTES, x));

const aGlsl = (ondas: readonly Onda[]) =>
  ondas
    .map(([a, f, o]) => `${a.toFixed(5)} * sin(x * ${f.toFixed(5)} + ${o.toFixed(5)})`)
    .join(' + ');

export const CAMINO_GLSL = /* glsl */ `
float caminoZ(float x) { return ${aGlsl(CURVAS)}; }
float caminoY(float x) { return ${aGlsl(PENDIENTES)}; }
`;

/** Centro del carril derecho, por donde va la mula. */
export const CARRIL = 1.85;
