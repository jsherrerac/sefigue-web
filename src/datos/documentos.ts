/**
 * Los cinco vencimientos que TABDOC vigila: tres del vehículo y dos del
 * conductor. Los días son de ejemplo.
 */
export interface Documento {
  id: string;
  nombre: string;
  corto: string;
  de: 'vehículo' | 'conductor';
  dias: number;
  /** Color del papel, como las copias de un formato. */
  papel: string;
}

/** TABDOC empieza a avisar cuando faltan 15 días o menos. */
export const DIAS_DE_AVISO = 15;

export const DOCUMENTOS: readonly Documento[] = [
  { id: 'soat', nombre: 'SOAT', corto: 'SOAT', de: 'vehículo', dias: 12, papel: '#ffffff' },
  { id: 'rtm', nombre: 'Revisión técnico-mecánica', corto: 'Tecnomecánica', de: 'vehículo', dias: 148, papel: '#fbd9df' },
  { id: 'poliza', nombre: 'Póliza de responsabilidad civil', corto: 'Póliza', de: 'vehículo', dias: 71, papel: '#fdf0b4' },
  { id: 'licencia', nombre: 'Licencia de conducción', corto: 'Licencia', de: 'conductor', dias: 402, papel: '#d5ecd4' },
  { id: 'examen', nombre: 'Examen médico', corto: 'Examen médico', de: 'conductor', dias: 4, papel: '#cfe3f7' },
];

export const porVencer = (d: Documento) => d.dias <= DIAS_DE_AVISO;

const SIN = { vehículo: 'sin parar el vehículo', conductor: 'sin bajar al conductor de la ruta' };

export const avisoDe = (d: Documento) =>
  porVencer(d)
    ? `TABDOC ya avisó, en la campana y por correo. Hay ${d.dias} días para renovar ${SIN[d.de]}.`
    : `Al día. TABDOC avisa cuando falten ${DIAS_DE_AVISO} días.`;
