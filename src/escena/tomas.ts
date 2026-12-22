/**
 * Una toma por parada. La cámara y el ánimo del viaje se mezclan entre la toma
 * de la parada actual y la siguiente según el scroll.
 */
export interface Toma {
  /** Dónde está la cámara y a qué punto mira, con la mula en el origen. */
  desde: readonly [number, number, number];
  hacia: readonly [number, number, number];
  /** Ángulo vertical, en grados. */
  angulo: number;
  /** Corre la imagen: fracción del ancho a la derecha y del alto hacia arriba. */
  corrida: readonly [number, number];
  /** Metros de ancho y de alto que tienen que caber: la distancia sale de aquí y no de `desde`. */
  caben?: readonly [number, number];
}

export interface Parada3D {
  ancho: Toma;
  alto: Toma;
  hora: number;
  bajada: number;
  /** Costado del tráiler transparente, llantas separadas, nubes en el valle. */
  vidrio: number;
  separadas: number;
  nubes: number;
  /** Rumbo del sol en grados: 90 es el valle, 0 es adelante de la mula. */
  rumboSol: number;
  velocidad: number;
}

export const PARADAS_3D: readonly Parada3D[] = [
  {
    ancho: { desde: [4.5, 6.6, 31], hacia: [0.4, 4.6, 0], angulo: 38, corrida: [0.15, -0.115] },
    alto: { desde: [19, 3.0, 19], hacia: [1.5, 2.6, 0], angulo: 46, corrida: [0, -0.2] },
    hora: 0, bajada: 0, vidrio: 0, separadas: 0, nubes: 0.75, rumboSol: 66, velocidad: 15,
  },
  {
    ancho: { desde: [-10.5, 3.9, 20], hacia: [-2.4, 2.8, 0], angulo: 40, corrida: [0.22, -0.03] },
    alto: { desde: [-9, 4.4, 20], hacia: [-3.4, 2.7, 0], angulo: 44, corrida: [0, 0.23] },
    hora: 0.3, bajada: 0.16, vidrio: 1, separadas: 0, nubes: 1, rumboSol: 62, velocidad: 12,
  },
  {
    ancho: { desde: [-21, 5.0, 9.6], hacia: [-1, 2.7, 0.4], angulo: 42, corrida: [0.17, -0.06] },
    alto: { desde: [-27, 6.2, 12], hacia: [-2, 2.2, 0.4], angulo: 44, corrida: [0, 0.2] },
    hora: 0.52, bajada: 0.5, vidrio: 0, separadas: 0, nubes: 0.7, rumboSol: 30, velocidad: 14,
  },
  {
    ancho: { desde: [17, 10.5, 17], hacia: [-1.2, 2.6, 0], angulo: 42, corrida: [0.2, 0.0] },
    alto: { desde: [18.5, 12, 15], hacia: [-0.4, 2.4, 0], angulo: 48, corrida: [0, 0.23] },
    hora: 0.78, bajada: 0.72, vidrio: 0, separadas: 1, nubes: 0.15, rumboSol: 128, velocidad: 3,
  },
  // Llegada: la mula se parquea y la cámara queda de frente al costado del tráiler,
  // que lleva el mensaje. En pantallas angostas solo cabe un pedazo de la lámina.
  {
    ancho: { desde: [-2.35, 2.3, 16], hacia: [-2.35, 2.3, 3.1], angulo: 30, corrida: [0, -0.02], caben: [14.6, 6.4] },
    alto: { desde: [-6.9, 2.3, 8.6], hacia: [-6.9, 2.3, 3.1], angulo: 38, corrida: [0, -0.02], caben: [1.68, 3.36] },
    hora: 1, bajada: 1, vidrio: 0, separadas: 0, nubes: 0, rumboSol: 205, velocidad: 0,
  },
];
