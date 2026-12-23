/**
 * Los cinco vencimientos que el sistema vigila: tres del vehículo y dos del
 * conductor. Los días son de ejemplo.
 */
export interface Documento {
  id: string;
  nombre: string;
  corto: string;
  de: 'vehículo' | 'conductor';
  dias: number;
  /** Lo que va en la mitad de la trama, en un cuadro de 24×24. */
  escudo: string;
  /** Renglones del formato. Inventados y sin nombres de personas. */
  renglones: ReadonlyArray<readonly [que: string, dice: string]>;
}

/** Se empieza a avisar cuando faltan 15 días o menos. */
export const DIAS_DE_AVISO = 15;

const VEHICULO = ['Placa', 'SFG 000'] as const;
const EMPRESA = ['A nombre de', 'La transportadora'] as const;
const CONDUCTOR = ['A nombre de', 'El conductor'] as const;

export const DOCUMENTOS: readonly Documento[] = [
  {
    id: 'soat', nombre: 'SOAT', corto: 'SOAT', de: 'vehículo', dias: 12,
    escudo: 'M12 2.8l7.3 2.7v5.4c0 4.7-3 8.2-7.3 10.3-4.3-2.1-7.3-5.6-7.3-10.3V5.5zM8.6 11.8l2.5 2.5 4.5-4.7',
    renglones: [VEHICULO, EMPRESA, ['Clase', 'Tractocamión']],
  },
  {
    id: 'rtm', nombre: 'Revisión técnico-mecánica', corto: 'Tecnomecánica', de: 'vehículo', dias: 148,
    escudo: 'M20.5 7.6a5.2 5.2 0 0 1-7 6l-6.3 6.3a2.2 2.2 0 0 1-3.1-3.1l6.3-6.3a5.2 5.2 0 0 1 6-7l-3 3 .5 3.6 3.6.5z',
    renglones: [VEHICULO, EMPRESA, ['Resultado', 'Aprobada']],
  },
  {
    id: 'poliza', nombre: 'Póliza de responsabilidad civil', corto: 'Póliza', de: 'vehículo', dias: 71,
    escudo: 'M12 2.8v1.7M3 13.5a9 9 0 0 1 18 0zM12 13.5v5a2 2 0 0 0 4 0M7.8 13.5c0-4 1.5-7.5 4.2-9 2.7 1.5 4.2 5 4.2 9',
    renglones: [VEHICULO, EMPRESA, ['Cubre', 'Daños a terceros']],
  },
  {
    id: 'licencia', nombre: 'Licencia de conducción', corto: 'Licencia', de: 'conductor', dias: 402,
    escudo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM3.3 10.2l6.6 1.1M20.7 10.2l-6.6 1.1M12 14.2V21',
    renglones: [['Categoría', 'C3, articulados'], CONDUCTOR, ['Vehículo', 'SFG 000']],
  },
  {
    id: 'examen', nombre: 'Examen médico', corto: 'Examen médico', de: 'conductor', dias: 4,
    escudo: 'M12 20.5S3.5 15.5 3.5 9.3A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.3c0 6.2-8.5 11.2-8.5 11.2zM4.2 12.2h4.2l1.7-3 2.7 5.3 1.6-2.3h5.4',
    renglones: [['Resultado', 'Apto'], CONDUCTOR, ['Revisaron', 'Vista, oído y pulso']],
  },
];

export const porVencer = (d: Documento) => d.dias <= DIAS_DE_AVISO;

const SIN = { vehículo: 'sin parar el vehículo', conductor: 'sin bajar al conductor de la ruta' };

export const avisoDe = (d: Documento) =>
  porVencer(d)
    ? `Sefigue ya avisó, en la campana y por correo. Hay ${d.dias} días para renovar ${SIN[d.de]}.`
    : `Al día. Sefigue avisa cuando falten ${DIAS_DE_AVISO} días.`;
