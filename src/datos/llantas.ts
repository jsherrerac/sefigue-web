/**
 * Las 22 posiciones de un conjunto (cabezote + tráiler), numeradas como en
 * RAB Tires: vista desde arriba, cabina al frente, de izquierda a derecha.
 */
export type Grupo = 'direccional' | 'tracción' | 'tráiler';
export type Lado = 'izquierdo' | 'derecho';

export interface Posicion {
  numero: number;
  eje: number;
  grupo: Grupo;
  lado: Lado;
  /** La de afuera se ve; la de adentro queda pegada al chasis. */
  adentro: boolean;
}

const EJES: ReadonlyArray<{ grupo: Grupo; doble: boolean }> = [
  { grupo: 'direccional', doble: false },
  { grupo: 'tracción', doble: true },
  { grupo: 'tracción', doble: true },
  { grupo: 'tráiler', doble: true },
  { grupo: 'tráiler', doble: true },
  { grupo: 'tráiler', doble: true },
];

export const POSICIONES: readonly Posicion[] = (() => {
  const r: Posicion[] = [];
  let numero = 1;
  EJES.forEach(({ grupo, doble }, eje) => {
    const fila: Array<[Lado, boolean]> = doble
      ? [
          ['izquierdo', false],
          ['izquierdo', true],
          ['derecho', true],
          ['derecho', false],
        ]
      : [
          ['izquierdo', false],
          ['derecho', false],
        ];
    for (const [lado, adentro] of fila) r.push({ numero: numero++, eje, grupo, lado, adentro });
  });
  return r;
})();

export interface HojaDeVida {
  codigo: string;
  precio: number;
  kmPosicion: number;
  kmTotal: number;
  costoPorKm: number;
  /** Bajo 40.000 km el informe la resalta, igual que en RAB Tires. */
  bajoRendimiento: boolean;
}

export const LIMITE_KM = 40_000;

/** El arco de la hoja de vida: 50 rayas de 2.500 km. Ninguna llanta pasa de 125.000. */
export const KM_POR_MARCA = 2_500;
export const MARCAS = 50;

/** Datos inventados pero coherentes: el costo sale de precio ÷ km, como en el sistema. */
export function hojaDeVida(numero: number): HojaDeVida {
  const mezcla = (k: number) => {
    const x = Math.sin(numero * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const precio = 1_650_000 + Math.round(mezcla(1) * 11) * 50_000;
  const kmTotal = 24_000 + Math.round(mezcla(2) * 1020) * 100;
  const kmPosicion = Math.round((kmTotal * (0.25 + mezcla(3) * 0.6)) / 100) * 100;
  return {
    // 367 y 800 no comparten divisores: ninguna de las 22 repite código.
    codigo: String(100 + ((numero * 367) % 800)).padStart(4, '0'),
    precio,
    kmPosicion,
    kmTotal,
    costoPorKm: precio / kmTotal,
    bajoRendimiento: kmTotal < LIMITE_KM,
  };
}

/** La que aparece elegida al llegar: posición 6, tracción derecha, por fuera. */
export const LLANTA_INICIAL = 5;

export const miles = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Los textos del panel para la llanta i (contando desde 0). */
export function describir(i: number) {
  const p = POSICIONES[i]!;
  const v = hojaDeVida(p.numero);
  const donde = p.grupo === 'direccional' ? '' : p.adentro ? ', por dentro' : ', por fuera';
  return {
    titulo: `Llanta ${v.codigo}, posición ${p.numero}: ${p.grupo}, lado ${p.lado}${donde}`,
    kmPosicion: `${miles(v.kmPosicion)} km`,
    kmTotal: `${miles(v.kmTotal)} km`,
    costo: `$${miles(v.costoPorKm)}`,
    nota: v.bajoRendimiento
      ? 'Rindió menos de 40.000 km: el informe de la factura la resalta.'
      : `Compra: $${miles(v.precio)}. El costo baja con cada viaje.`,
  };
}
