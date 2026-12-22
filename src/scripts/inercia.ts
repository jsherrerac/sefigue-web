/**
 * Rueda del mouse con inercia. La cámara es suave, pero cada diente de la rueda
 * corre la página de a saltos y los paneles llegan a tirones. Aquí el salto se
 * reparte: la página frena como una mula, no como una puerta.
 *
 * El trackpad y el dedo ya traen su propia inercia y no se tocan. El teclado,
 * los enlaces y la barra de desplazamiento tampoco.
 */
import { quieto } from './dom';

/** Un diente de rueda reporta múltiplos de 120; un trackpad, cualquier número. */
export const esRueda = (e: { deltaY: number; ctrlKey: boolean; shiftKey: boolean; wheelDeltaY?: number }) =>
  !e.ctrlKey && !e.shiftKey && Math.abs(e.deltaY) >= 1 && !!e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0;

export function montarInercia() {
  if (quieto) return;
  let meta = 0;
  let actual = 0;
  let antes = 0;
  let id = 0;

  const paso = (t: number) => {
    const dt = Math.min((t - antes) / 1000, 0.05);
    antes = t;
    actual += (meta - actual) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(meta - actual) < 0.6) actual = meta;
    window.scrollTo({ top: actual, behavior: 'instant' });
    id = actual === meta ? 0 : requestAnimationFrame(paso);
  };
  const soltar = () => {
    cancelAnimationFrame(id);
    id = 0;
  };

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.defaultPrevented) return;
      if (!esRueda(e as WheelEvent & { wheelDeltaY?: number })) return soltar();
      e.preventDefault();
      const tope = document.documentElement.scrollHeight - window.innerHeight;
      if (!id) {
        actual = meta = window.scrollY;
        antes = performance.now();
        id = requestAnimationFrame(paso);
      }
      const diente = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 34;
      meta = Math.min(Math.max(meta + diente, 0), tope);
    },
    { passive: false },
  );
  // Cualquier otra forma de moverse manda.
  for (const tipo of ['pointerdown', 'touchstart', 'keydown'] as const)
    window.addEventListener(tipo, soltar, { passive: true });
}
