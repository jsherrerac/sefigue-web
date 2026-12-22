/**
 * El plano de la mula: en qué píxel cae cada borde en el primer cuadro de
 * mundo.ts. Repite esa cámara sin importar three, para que la pantalla de
 * carga lo dibuje antes de que la escena se descargue.
 */
import { caminoY, caminoZ, CARRIL, giroEn, pendienteEn } from './camino';
import { PARADAS_3D } from './tomas';

type Xyz = readonly [x: number, y: number, z: number];
export type Punto = readonly [x: number, y: number];
/** Pieza vista de lado, en sentido contrario al reloj desde la esquina de atrás y abajo. */
type Perfil = readonly Punto[];
type Tramo = readonly [desde: number, hasta: number];

export interface Trazo {
  /** Píxeles de la ventana. */
  puntos: readonly Punto[];
  /** Parte de la carga en que se dibuja, de 0 a 1. */
  desde: number;
  hasta: number;
  /** Los detalles van más suaves que el contorno. */
  fino: boolean;
}

export interface Silueta {
  via: Trazo[];
  mula: Trazo[];
  /** Las farolas que se alcanzan a ver, primero la de este lado. */
  farolas: Punto[];
  /** Las cinco luces del costado, de atrás hacia adelante. */
  luces: Punto[];
  /** Triángulo que alumbra la farola: ella y los dos bordes de la luz. */
  haz: readonly [Punto, Punto, Punto];
  /** matrix3d que acuesta sobre el tráiler el lienzo de costado.ts. */
  rotulo: string;
  /** Píxeles que mide un metro a la altura de la mula. */
  metro: number;
}

/* ---------- La cámara ---------- */

/** Metros recorridos cuando arranca mundo.ts. */
const SALIDA = 1200;

const mezclar = (a: number, b: number, k: number) => a + (b - a) * k;
const entre01 = (n: number) => Math.min(1, Math.max(0, n));
const suavizar = (k: number) => k * k * (3 - 2 * k);
const menos = (a: Xyz, b: Xyz): Xyz => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const por = (a: Xyz, b: Xyz) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: Xyz, b: Xyz): Xyz => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unidad = (a: Xyz): Xyz => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

/**
 * La primera toma, con el mismo encuadre de mundo.ts. "entrada" va de 0 (la
 * mula espera a oscuras) a 1 (la cámara ya se acercó).
 */
export function camaraDeSalida(ancho: number, alto: number, entrada = 0) {
  const { ancho: a, alto: b } = PARADAS_3D[0]!;
  const proporcion = ancho / alto;
  const vertical = suavizar(entre01((1.12 - proporcion) / 0.3));
  const m = (x: number, y: number) => mezclar(x, y, vertical);
  const m3 = (x: Xyz, y: Xyz): Xyz => [m(x[0], y[0]), m(x[1], y[1]), m(x[2], y[2])];

  const falta = Math.max(1, m(1.62 / proporcion, 0.47 / proporcion)) ** 0.8;
  const lejos = 1 + 0.16 * (1 - entrada) ** 3;
  const hacia = m3(a.hacia, b.hacia);
  const brazo = menos(m3(a.desde, b.desde), hacia);
  const ojo: Xyz = [
    (hacia[0] + brazo[0] * falta) * lejos,
    Math.max(1.2, hacia[1] + brazo[1] * falta) * lejos,
    (hacia[2] + brazo[2] * falta) * lejos,
  ];
  const atras = unidad(menos(ojo, hacia));
  const derecha = unidad(cruz([0, 1, 0], atras));
  const arriba = cruz(atras, derecha);
  const foco = alto / 2 / Math.tan((m(a.angulo, b.angulo) * Math.PI) / 360);
  const cx = ancho * (0.5 + m(a.corrida[0], b.corrida[0]));
  const cy = alto * (0.5 - m(a.corrida[1], b.corrida[1]));

  /** Punto del mundo a [x·metros, y·metros, metros], con los metros que lo separan de la cámara. */
  const proyectar = (p: Xyz): Xyz => {
    const d = menos(p, ojo);
    const metros = -por(d, atras);
    return [cx * metros + por(d, derecha) * foco, cy * metros - por(d, arriba) * foco, metros];
  };

  const giro = giroEn(SALIDA);
  const cabeceo = pendienteEn(SALIDA);
  const [cg, sg, cc, sc] = [Math.cos(giro), Math.sin(giro), Math.cos(cabeceo), Math.sin(cabeceo)];
  /** De la mula al mundo, en el orden 'YZX' de mundo.ts. */
  const alMundo = ([x, y, z]: Xyz): Xyz => {
    const u = x * cc - y * sc;
    return [u * cg + z * sg, x * sc + y * cc, z * cg - u * sg + CARRIL];
  };
  // La cámara vista desde la mula, para saber qué caras le dan el frente.
  const [ox, oy, oz] = [ojo[0], ojo[1], ojo[2] - CARRIL];
  const u = ox * cg - oz * sg;

  return {
    proyectar,
    alMundo,
    ver: (p: Xyz) => aPixel(proyectar(alMundo(p))),
    ojo: [u * cc + oy * sc, oy * cc - u * sc, ox * sg + oz * cg] as Xyz,
    foco,
  };
}

const aPixel = ([x, y, metros]: Xyz): Punto => [x / metros, y / metros];
type Camara = ReturnType<typeof camaraDeSalida>;

/* ---------- Las piezas, con las medidas de mula.ts ---------- */

interface Pieza {
  perfil: Perfil;
  /** Va estirada desde el lado de allá hasta el de acá. */
  z: Tramo;
  cuando: Tramo;
  /** Rayas sobre la pieza: puertas, ventanas, rines. */
  rayas?: ReadonlyArray<readonly Xyz[]>;
  /** Por detrás queda pegada a otra pieza y ese lado no se dibuja. */
  pegada?: boolean;
  /** Solo se ve cuando la cámara está adelante. */
  deFrente?: boolean;
}

const caja = (x0: number, y0: number, x1: number, y1: number): Perfil => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Arco en grados, con n lados. */
const arco = (x: number, y: number, radio: number, desde: number, hasta: number, n: number): Punto[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (mezclar(desde, hasta, i / n) * Math.PI) / 180;
    return [x + Math.cos(a) * radio, y + Math.sin(a) * radio];
  });

const enZ = (perfil: Perfil, z: number): Xyz[] => perfil.map(([x, y]) => [x, y, z]);
const cerrar = (perfil: Perfil): Perfil => [...perfil, perfil[0]!];

/** El bisel de three empuja el borde hacia afuera; aquí se corre lo mismo. */
function conBisel(perfil: Perfil, bisel: number): Punto[] {
  const n = perfil.length;
  const normal = (i: number) => {
    const [x, y] = perfil[(i + n) % n]!;
    const [x2, y2] = perfil[(i + 1) % n]!;
    const l = Math.hypot(x2 - x, y2 - y);
    return [(y2 - y) / l, (x - x2) / l] as const;
  };
  return perfil.map(([x, y], i) => {
    const [ax, ay] = normal(i - 1);
    const [bx, by] = normal(i);
    const k = bisel / (1 + ax * bx + ay * by);
    return [x + (ax + bx) * k, y + (ay + by) * k];
  });
}

const RADIO = 0.52;
/** Las llantas de este lado, por fuera, de atrás hacia adelante. */
export const LLANTAS_CERCA: readonly Xyz[] = [
  ...[-8.2, -6.9, -5.6, 1.02, 2.3].map((x): Xyz => [x, RADIO, 1.08]),
  [7.3, RADIO, 1],
];
const LUCES = [0, 1, 2, 3, 4].map((i): Xyz => [-8.9 + i * 2.7, 1.21, 1.31]);
const FAROLA = { x: 8.35, y: 1.38, z: 0.98 };

function llanta([x, y, z]: Xyz, orden: number): Pieza {
  // Arranca en el piso y las dos plumas suben hasta encontrarse arriba.
  const rueda = (radio: number) => arco(x, y, radio, -90, 270, 36).slice(0, -1);
  const desde = 0.46 + orden * 0.045;
  return {
    perfil: rueda(RADIO),
    z: [z - 0.08, z + 0.08],
    cuando: [desde, desde + 0.11],
    rayas: [enZ(cerrar(rueda(0.31)), z + 0.13)],
  };
}

// prettier-ignore
const CABINA = conBisel(
  [[3.36, 1.2], [6.02, 1.2], [6.02, 2.2], [5.6, 3.02], [5.28, 3.18], [4.5, 3.86], [4.1, 3.98], [3.36, 3.98]],
  0.07,
);
// El capó se dibuja desde donde lo deja ver la cabina.
// prettier-ignore
const CAPO: Perfil = [
  [6.09, 1.11],
  ...conBisel([[5.95, 1.2], [8.34, 1.12], [8.42, 1.86], [8.24, 2], [5.95, 2.26]], 0.09).slice(1, 4),
  [6.09, 2.335],
];

/** De la más lejana a la más cercana: las de adelante tapan a las de atrás. */
// prettier-ignore
const PIEZAS: readonly Pieza[] = [
  // Tráiler, con sus largueros y la baranda de protección.
  {
    perfil: caja(-9.5, 1.24, 2.72, 4.105), z: [-1.25, 1.25], cuando: [0.12, 0.5],
    rayas: [
      enZ([[-9.5, 1.4], [2.72, 1.4]], 1.25),
      enZ([[-9.4, 3.98], [2.62, 3.98]], 1.27),
      enZ([[-4.65, 0.9], [-1.15, 0.9]], 1.18),
      enZ([[-4.65, 0.62], [-1.15, 0.62]], 1.18),
    ],
  },
  { perfil: caja(-0.66, 0.3, -0.54, 1.24), z: [0.66, 0.78], cuando: [0.4, 0.5] },
  ...LLANTAS_CERCA.slice(0, 5).map(llanta),
  // Exostos: el del otro lado asoma por encima de la cabina.
  { perfil: caja(3.075, 1.5, 3.245, 4.37), z: [-1.06, -0.9], cuando: [0.6, 0.7] },
  { perfil: caja(3.075, 1.5, 3.245, 4.37), z: [0.9, 1.06], cuando: [0.6, 0.7] },
  // Cabina: puerta, ventana, camarote, franja y visera.
  {
    perfil: CABINA, z: [-1.05, 1.05], cuando: [0.62, 0.82],
    rayas: [
      enZ(cerrar(caja(3.81, 2.5, 4.43, 2.94)), 1.14),
      enZ([[4.86, 1.25], [4.86, 3]], 1.13),
      enZ(cerrar([[4.98, 2.24], [5.8, 2.24], [5.5, 2.86], [4.98, 2.92]]), 1.13),
      enZ([[3.43, 1.62], [5.93, 1.62]], 1.13),
      [[5.5, 3.14, 1.07], [5.93, 3.14, 1.07], [5.93, 3.14, -1.07], [5.5, 3.14, -1.07]],
    ],
  },
  { perfil: caja(5.82, 2.21, 5.9, 2.87), z: [1.38, 1.62], cuando: [0.76, 0.84], deFrente: true },
  // Tanque.
  { perfil: caja(3.825, 0.53, 5.575, 1.19), z: [0.93, 0.95], cuando: [0.72, 0.82] },
  { perfil: caja(8.12, 1.245, 8.27, 1.515), z: [-1.19, -0.77], cuando: [0.92, 1], deFrente: true },
  { perfil: CAPO, z: [-0.62, 0.62], cuando: [0.76, 0.9], pegada: true },
  // Parrilla.
  {
    perfil: caja(8.36, 0.94, 8.48, 1.94), z: [-0.56, 0.56], cuando: [0.84, 0.95], deFrente: true,
    rayas: [1.06, 1.25, 1.44, 1.63, 1.81].map((y): Xyz[] => [[8.5, y, 0.47], [8.5, y, -0.47]]),
  },
  llanta(LLANTAS_CERCA[5]!, 5),
  { perfil: [...arco(7.3, 0.62, 0.66, 172, 2, 18), ...arco(7.3, 0.62, 0.9, 2, 172, 22)], z: [0.73, 1.27], cuando: [0.8, 0.92] },
  // Bómper y farola.
  { perfil: caja(8.4, 0.47, 8.64, 0.89), z: [-1.21, 1.21], cuando: [0.88, 0.97] },
  { perfil: caja(8.12, 1.245, 8.27, 1.515), z: [0.77, 1.19], cuando: [0.93, 1] },
];

/* ---------- De piezas a trazos ---------- */

const largo = (l: readonly Punto[]) =>
  l.slice(1).reduce((t, [x, y], i) => t + Math.hypot(x - l[i]![0], y - l[i]![1]), 0);

/** Parte un contorno en dos líneas que salen de atrás y se encuentran adelante. */
function dosPlumas(perfil: Perfil, pegada = false): Perfil[] {
  const vuelta = cerrar(perfil);
  const mitad = largo(vuelta) / 2 - 0.01;
  let i = 1;
  while (largo(vuelta.slice(0, i + 1)) < mitad) i++;
  return [vuelta.slice(0, i + 1), vuelta.slice(i, pegada ? -1 : undefined).reverse()];
}

/** Las caras visibles de una pieza en la pantalla y el rectángulo que las encierra. */
interface Tapa {
  caras: ReadonlyArray<readonly Punto[]>;
  caja: readonly [x0: number, y0: number, x1: number, y1: number];
}

function dibujarPieza({ perfil, z: [z0, z1], cuando: [desde, hasta], rayas = [], pegada }: Pieza, { ojo, ver }: Camara) {
  const n = perfil.length;
  const aca = enZ(perfil, z1).map(ver);
  const alla = enZ(perfil, z0).map(ver);
  // El lado i va del punto i al siguiente y se ve si la cámara está por fuera de él.
  const seVe = perfil.map(([x, y], i) => {
    const [x2, y2] = perfil[(i + 1) % n]!;
    return !(pegada && i === n - 1) && (ojo[0] - x) * (y2 - y) - (ojo[1] - y) * (x2 - x) > 0;
  });
  const caras: Punto[][] = [aca];
  const detalles: Array<readonly Punto[]> = rayas.map((r) => r.map(ver));
  // Con menos de tres píxeles de fondo las dos líneas se vuelven una mancha.
  const conFondo = aca.some(([x, y], i) => Math.hypot(x - alla[i]![0], y - alla[i]![1]) > 3);
  const primero = seVe.findIndex((si, i) => si && !seVe[(i + n - 1) % n]);
  let borde: Punto[] = [];
  for (let k = 0; k < n && primero >= 0; k++) {
    const i = (primero + k) % n;
    const j = (i + 1) % n;
    if (!seVe[i]) continue;
    caras.push([aca[j]!, aca[i]!, alla[i]!, alla[j]!]);
    if (!conFondo) continue;
    if (!borde.length) {
      borde = [alla[i]!];
      detalles.push([aca[i]!, alla[i]!], borde);
    }
    borde.push(alla[j]!);
    if (!seVe[j]) borde = [];
    // Se marca la arista donde la pieza dobla o deja de verse; en lo redondo no.
    if (!seVe[j] || dobla(perfil, j) > 0.35) detalles.push([aca[j]!, alla[j]!]);
  }
  const medio = mezclar(desde, hasta, 0.45);
  const trazos: Trazo[] = [
    ...dosPlumas(perfil, pegada).map((l) => ({ puntos: enZ(l, z1).map(ver), desde, hasta, fino: false })),
    ...detalles.map((puntos) => ({ puntos, desde: medio, hasta, fino: true })),
  ];
  const [xs, ys] = [0, 1].map((e) => caras.flat().map((p) => p[e]!)) as [number[], number[]];
  const tapa: Tapa = { caras, caja: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  return { trazos, tapa };
}

/** Cuánto gira el perfil en su punto i, en radianes. */
function dobla(perfil: Perfil, i: number) {
  const n = perfil.length;
  const [ax, ay] = perfil[(i + n - 1) % n]!;
  const [x, y] = perfil[i]!;
  const [bx, by] = perfil[(i + 1) % n]!;
  const giro = Math.atan2(by - y, bx - x) - Math.atan2(y - ay, x - ax);
  return Math.abs(Math.atan2(Math.sin(giro), Math.cos(giro)));
}

function dentro(x: number, y: number, poligono: readonly Punto[]) {
  let si = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [ax, ay] = poligono[i]!;
    const [bx, by] = poligono[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) si = !si;
  }
  return si;
}

const VECINOS = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const;

/** Un punto está tapado si lo rodea una pieza de adelante; en el puro borde se ve. */
const tapado = ([x, y]: Punto, tapas: readonly Tapa[]) =>
  tapas.some(
    ({ caras, caja: [x0, y0, x1, y1] }) =>
      x > x0 && x < x1 && y > y0 && y < y1 &&
      VECINOS.every(([dx, dy]) => caras.some((c) => dentro(x + dx, y + dy, c))),
  );

/** Quita lo que tapan las piezas de adelante. Un trazo puede quedar en varios pedazos. */
function recortar(t: Trazo, tapas: readonly Tapa[]): Trazo[] {
  const total = largo(t.puntos);
  const pedazos: Trazo[] = [];
  let recorrido = 0;
  let pedazo: { puntos: Punto[]; inicio: number } | null = null;
  const soltar = () => {
    if (pedazo)
      pedazos.push({
        ...t,
        puntos: pedazo.puntos,
        desde: mezclar(t.desde, t.hasta, pedazo.inicio / total),
        hasta: mezclar(t.desde, t.hasta, recorrido / total),
      });
    pedazo = null;
  };
  t.puntos.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = t.puntos[i]!;
    const l = Math.hypot(bx - ax, by - ay);
    const pasos = Math.max(1, Math.ceil(l / 2));
    const en = (k: number): Punto => [mezclar(ax, bx, k / pasos), mezclar(ay, by, k / pasos)];
    for (let k = 0; k < pasos; k++) {
      if (tapado(en(k + 0.5), tapas)) soltar();
      else {
        // En una recta solo se guardan las puntas.
        if (pedazo && k > 0) pedazo.puntos.pop();
        pedazo ??= { puntos: [en(k)], inicio: recorrido };
        pedazo.puntos.push(en(k + 1));
      }
      recorrido += l / pasos;
    }
  });
  soltar();
  return pedazos;
}

/** Una línea a lo largo de la vía, a d metros del centro y a la altura y. */
function rayaDeVia(d: number, y: number, [desde, hasta]: Tramo, ancho: number, { proyectar }: Camara): Trazo {
  const puntos: Punto[] = [];
  for (let x = -160; x <= 60; x += 2) {
    const s = SALIDA + x;
    const p = proyectar([x, caminoY(s) - caminoY(SALIDA) + y, caminoZ(s) - caminoZ(SALIDA) + d]);
    const [px, py] = aPixel(p);
    if (p[2] > 2 && px > -0.3 * ancho && px < 1.3 * ancho) puntos.push([px, py]);
  }
  return { puntos, desde, hasta, fino: true };
}

/** El lienzo de 2048 × 456 de costado.ts, puesto donde mula.ts pega el panel. */
function acostarRotulo({ proyectar, alMundo }: Camara) {
  const [x0, y0, ancho, alto] = [-9.43, 4.03, 12.08 / 2048, -2.58 / 456];
  const o = proyectar(alMundo([x0, y0, 1.25]));
  const u = menos(proyectar(alMundo([x0 + ancho, y0, 1.25])), o);
  const v = menos(proyectar(alMundo([x0, y0 + alto, 1.25])), o);
  const columna = ([x, y, w]: Xyz) => `${x}, ${y}, 0, ${w}`;
  return `matrix3d(${columna(u)}, ${columna(v)}, 0, 0, 1, 0, ${columna(o)})`;
}

/** Dónde van las dos farolas mientras la cámara se acerca. */
export function verFarolas(ancho: number, alto: number, entrada: number): Punto[] {
  const { ver } = camaraDeSalida(ancho, alto, entrada);
  return [ver([FAROLA.x, FAROLA.y, FAROLA.z]), ver([FAROLA.x, FAROLA.y, -FAROLA.z])];
}

export function dibujarSilueta(ancho: number, alto: number, entrada = 0): Silueta {
  const camara = camaraDeSalida(ancho, alto, entrada);
  const { ver, ojo, foco } = camara;
  const piezas = PIEZAS.filter((p) => !p.deFrente || ojo[0] > 9).map((p) => dibujarPieza(p, camara));
  const tapas = piezas.map((p) => p.tapa);
  const mula = piezas.flatMap((p, i) => p.trazos.flatMap((t) => recortar(t, tapas.slice(i + 1))));

  const baranda = rayaDeVia(-5.9, 0.78, [0.04, 0.34], ancho, camara);
  const lejos = rayaDeVia(-3.75, 0, [0.02, 0.32], ancho, camara);
  const cerca = rayaDeVia(3.75, 0, [0, 0.3], ancho, camara);

  const { x, y, z } = FAROLA;
  const farola = ver([x, y, z]);
  // De la otra farola basta con que asome el borde de afuera.
  const asoma = !tapado(ver([x, y, -z - 0.16]), tapas);
  return {
    // Los pedacitos que asoman entre el tráiler y el cabezote parecerían un error.
    via: [
      ...[baranda, lejos].flatMap((r) => recortar(r, tapas)).filter((t) => largo(t.puntos) > 60),
      { ...cerca, fino: false },
    ],
    mula,
    farolas: verFarolas(ancho, alto, entrada).slice(0, asoma ? 2 : 1),
    luces: LUCES.map(ver),
    haz: [farola, ver([x + 14, 1.75, z]), ver([x + 14, -0.25, z])],
    rotulo: acostarRotulo(camara),
    metro: foco / Math.hypot(...ojo),
  };
}
