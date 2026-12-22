import type { Mundo } from '../escena/mundo';
import { $ } from './dom';

type Punto = readonly [number, number];

/** La matriz que lleva un rectángulo de w × h a cuatro esquinas, desde arriba a la izquierda y como el reloj. */
export function homografia(w: number, h: number, esquinas: ReadonlyArray<Punto>): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = esquinas as readonly [Punto, Punto, Punto, Punto];
  const [ax, ay, bx, by] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
  const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
  const det = ax * by - bx * ay;
  const g = (sx * by - bx * sy) / det;
  const k = (ax * sy - sx * ay) / det;
  // prettier-ignore
  const m = [
    (x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w,
    (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h,
    0, 0, 1, 0,
    x0, y0, 0, 1,
  ];
  return `matrix3d(${m.map((n) => n.toFixed(9)).join(',')})`;
}

const limitar = (k: number) => Math.min(Math.max(k, 0), 1);

/**
 * La última parada: el mensaje va montado en el costado del tráiler, con la
 * misma proyección de la escena. Si no hay escena o la letra no cabe en la
 * lámina, la sección se queda como un bloque normal que se recorre con el scroll.
 */
export function montarLlegada() {
  const seccion = $('#llegada');
  const angosta = matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)');
  // Donde las paradas no se desvanecen con el scroll, el panel anterior sigue ahí hasta que sale por arriba.
  const seDesvanece = CSS.supports('animation-timeline: view()')
    ? matchMedia('(min-width: 900px) and (min-aspect-ratio: 1001/1000) and (min-height: 591px) and (prefers-reduced-motion: no-preference)')
    : null;
  let medida = '';
  let montada = false;

  /** Mide si todo cabe en la lámina con la cámara quieta. */
  function acomodar(reposo: { x: number; y: number; ancho: number; alto: number }) {
    const { style, classList } = seccion;
    style.setProperty('--lamina-ancho', `${reposo.ancho.toFixed(1)}px`);
    style.setProperty('--lamina-alto', `${reposo.alto.toFixed(1)}px`);
    style.setProperty('--lamina-y', `${reposo.y.toFixed(1)}px`);
    classList.add('montada');
    const cajas = angosta.matches ? [$('.cierre', seccion)] : [$('.valla', seccion), $('.quienes', seccion)];
    montada = cajas.every((c) => c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1);
    classList.toggle('montada', montada);
  }

  seccion.addEventListener('focusin', ({ target }) => {
    // Montado, el mensaje no se corre con la página: al enfocarlo hay que llevar la mula hasta el final.
    if (montada && (target as HTMLElement).matches(':focus-visible')) seccion.scrollIntoView();
  });

  return {
    alCuadro(mundo: Mundo) {
      // Las medidas solo valen con la escena puesta: antes la sección es un bloque normal.
      if (!document.documentElement.classList.contains('con-escena')) return;
      const { esquinas, reposo, fuerza } = mundo.valla();
      const ahora = `${window.innerWidth} ${window.innerHeight} ${reposo.ancho.toFixed(1)} ${reposo.y.toFixed(1)}`;
      if (ahora !== medida) {
        medida = ahora;
        acomodar(reposo);
      }
      if (!montada) return;
      const falta = seccion.getBoundingClientRect().top / window.innerHeight;
      const libre = seDesvanece?.matches ? 1 : limitar((0.2 - falta) / 0.12);
      const puesto = Math.min(fuerza, libre);
      const { style, classList } = seccion;
      classList.toggle('puesta', puesto > 0.6);
      style.setProperty('--puesto', puesto.toFixed(3));
      if (puesto > 0) style.setProperty('--encuadre', homografia(reposo.ancho, reposo.alto, esquinas));
    },
  };
}
