import { sha256 } from '../lib/sha256';

export interface Renglon {
  hora: string;
  quien: string;
  que: string;
}

/** Un día inventado en una oficina de operaciones. */
export const RENGLONES: readonly Renglon[] = [
  { hora: '7:02', quien: 'Operaciones', que: 'Subió el SOAT' },
  { hora: '7:15', quien: 'Seguridad', que: 'Subió otra versión' },
  { hora: '8:40', quien: 'Auxiliar', que: 'Descargó un contrato' },
  { hora: '9:05', quien: 'Auxiliar', que: 'Intentó abrir la nómina' },
  { hora: '9:31', quien: 'Gerencia', que: 'Restauró una versión' },
];

/** Lo que alguien escribiría si quisiera tapar cada renglón. */
export const VERSIONES_FALSAS: readonly string[] = [
  'No subió nada',
  'Borró una versión',
  'No descargó nada',
  'Abrió el manual',
  'No tocó nada',
];

const GENESIS = '0'.repeat(64);

/**
 * Sella cada renglón con el sello del anterior, igual que la bitácora de
 * el sistema de documentos: sha256(sello anterior + "|" + contenido).
 */
export function sellar(renglones: readonly Renglon[]): string[] {
  let anterior = GENESIS;
  return renglones.map((r) => {
    anterior = sha256(`${anterior}|${JSON.stringify([r.hora, r.quien, r.que])}`);
    return anterior;
  });
}

/** Posición del primer sello que no coincide, o -1 si la cadena está entera. */
export function primeraRuptura(guardados: readonly string[], recalculados: readonly string[]): number {
  return guardados.findIndex((s, i) => s !== recalculados[i]);
}
