/**
 * Las paradas del viaje. Las altitudes son las del casco urbano según
 * Wikipedia en español (consulta del 22 de diciembre de 2026), redondeadas.
 * Las horas son las de la escena, no un tiempo de viaje prometido.
 */
export interface Parada {
  id: string;
  lugar: string;
  altitud: number;
  /** Minutos desde medianoche. */
  minuto: number;
  titulo: string;
}

export const PARADAS: readonly Parada[] = [
  { id: 'salida', lugar: 'Bogotá', altitud: 2600, minuto: 4 * 60 + 40, titulo: 'Salida' },
  { id: 'papeles', lugar: 'Albán', altitud: 2240, minuto: 5 * 60 + 45, titulo: 'Papeles' },
  { id: 'bitacora', lugar: 'Villeta', altitud: 850, minuto: 6 * 60 + 20, titulo: 'Bitácora' },
  { id: 'llantas', lugar: 'Guaduas', altitud: 1100, minuto: 7 * 60 + 50, titulo: 'Llantas' },
  { id: 'llegada', lugar: 'Honda', altitud: 220, minuto: 9 * 60 + 5, titulo: 'Llegada' },
];

export const MAX_ALTITUD = 2600;

/** Alto en el perfil: 0 es arriba (2.600 m) y 1 es abajo. */
export const alturaEnPerfil = (altitud: number) => 1 - altitud / MAX_ALTITUD;

/** Valor intermedio entre dos paradas, con p de 0 a PARADAS.length - 1. */
export function enRuta(p: number): { altitud: number; minuto: number; cercana: Parada } {
  const u = Math.min(Math.max(p, 0), PARADAS.length - 1);
  const i = Math.min(Math.floor(u), PARADAS.length - 2);
  const a = PARADAS[i]!;
  const b = PARADAS[i + 1]!;
  const k = u - i;
  return {
    altitud: a.altitud + (b.altitud - a.altitud) * k,
    minuto: a.minuto + (b.minuto - a.minuto) * k,
    cercana: k < 0.5 ? a : b,
  };
}

export function comoHora(minuto: number): string {
  const m = Math.floor(minuto / 5) * 5;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

export function comoAltitud(metros: number): string {
  const m = Math.round(metros / 10) * 10;
  return `${m >= 1000 ? `${Math.floor(m / 1000)}.${String(m % 1000).padStart(3, '0')}` : m} m`;
}
