/**
 * La hora del día, de 0 (4:40, todavía de noche) a 1 (sol alto en Honda).
 * Este es el archivo para cambiar el ánimo de la página: cada fila es un
 * momento y todo lo demás (cielo, niebla, montañas, reflejos) sale de aquí.
 */
export interface Momento {
  t: number;
  cenit: string;
  medio: string;
  horizonte: string;
  niebla: string;
  sol: string;
  verde: string;
  sombra: string;
  /** Altura del sol en grados; negativo es que aún no sale. */
  altoSol: number;
  fuerzaSol: number;
  halo: number;
  noche: number;
  densidad: number;
}

// prettier-ignore
export const MOMENTOS: readonly Momento[] = [
  { t: -0.25, cenit: '#050a1e', medio: '#0a1434', horizonte: '#14224c', niebla: '#0f1b3f', sol: '#2c3f7a', verde: '#1a2a4a', sombra: '#070d22', altoSol: -14, fuerzaSol: 0,    halo: 0.1,  noche: 1,    densidad: 0.012 },
  { t: 0,     cenit: '#0a1233', medio: '#2a2f68', horizonte: '#ee8a5c', niebla: '#333c78', sol: '#ff9d5e', verde: '#27385f', sombra: '#0b1230', altoSol: -5,  fuerzaSol: 0.05, halo: 1, noche: 1,    densidad: 0.013 },
  { t: 0.3,   cenit: '#1f2f6e', medio: '#7a6296', horizonte: '#f7a377', niebla: '#a07f9c', sol: '#ffb27a', verde: '#4a5a72', sombra: '#232b58', altoSol: -1,  fuerzaSol: 0.3,  halo: 1,    noche: 0.62, densidad: 0.02 },
  { t: 0.52,  cenit: '#4470b4', medio: '#c3a2a8', horizonte: '#ffd296', niebla: '#f0c4a8', sol: '#ffd08c', verde: '#6f7f58', sombra: '#4a4a70', altoSol: 6,   fuerzaSol: 0.95, halo: 1,    noche: 0.12, densidad: 0.013 },
  { t: 0.78,  cenit: '#4a8ccb', medio: '#9cc6dc', horizonte: '#fbe7c6', niebla: '#dfe4de', sol: '#ffe6b4', verde: '#6d9156', sombra: '#3f5d6e', altoSol: 22,  fuerzaSol: 0.95, halo: 0.6,  noche: 0,    densidad: 0.006 },
  { t: 1,     cenit: '#2f86cf', medio: '#86c3e4', horizonte: '#e6f1ec', niebla: '#cfe3e4', sol: '#fff0c8', verde: '#6f9a4f', sombra: '#365f6a', altoSol: 38,  fuerzaSol: 1,    halo: 0.4,  noche: 0,    densidad: 0.0035 },
];

export type Rgb = [number, number, number];

export function aRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const CAMPOS_COLOR = ['cenit', 'medio', 'horizonte', 'niebla', 'sol', 'verde', 'sombra'] as const;
const CAMPOS_NUMERO = ['altoSol', 'fuerzaSol', 'halo', 'noche', 'densidad'] as const;

export type Ambiente = Record<(typeof CAMPOS_COLOR)[number], Rgb> &
  Record<(typeof CAMPOS_NUMERO)[number], number>;

const FILAS = MOMENTOS.map((m) => ({
  t: m.t,
  colores: CAMPOS_COLOR.map((c) => aRgb(m[c])),
  numeros: CAMPOS_NUMERO.map((c) => m[c]),
}));

/** Mezcla las dos filas vecinas a la hora t. Fuera del rango devuelve el extremo. */
export function ambienteEn(t: number): Ambiente {
  const u = Math.min(Math.max(t, FILAS[0]!.t), FILAS[FILAS.length - 1]!.t);
  let i = 0;
  while (i < FILAS.length - 2 && u > FILAS[i + 1]!.t) i++;
  const a = FILAS[i]!;
  const b = FILAS[i + 1]!;
  const k = (u - a.t) / (b.t - a.t);
  const r = {} as Ambiente;
  CAMPOS_COLOR.forEach((c, j) => {
    const x = a.colores[j]!;
    const y = b.colores[j]!;
    r[c] = [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k];
  });
  CAMPOS_NUMERO.forEach((c, j) => {
    r[c] = a.numeros[j]! + (b.numeros[j]! - a.numeros[j]!) * k;
  });
  return r;
}
