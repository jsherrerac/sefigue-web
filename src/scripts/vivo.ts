import { $$, quieto } from './dom';

/**
 * Lo que responde al mouse en toda la página: el borde de los paneles se
 * prende cerca del puntero y los botones grandes se dejan atraer un poco.
 */
export function montarVivo() {
  if (!matchMedia('(hover: hover)').matches) return;
  for (const hoja of $$('.hoja'))
    hoja.addEventListener('pointermove', (ev) => {
      const r = hoja.getBoundingClientRect();
      hoja.style.setProperty('--luz-x', `${ev.clientX - r.left}px`);
      hoja.style.setProperty('--luz-y', `${ev.clientY - r.top}px`);
    });
  if (quieto) return;
  for (const boton of $$('.boton')) {
    boton.addEventListener('pointermove', (ev) => {
      const r = boton.getBoundingClientRect();
      const x = (ev.clientX - r.left - r.width / 2) * 0.16;
      const y = (ev.clientY - r.top - r.height / 2) * 0.24;
      boton.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    });
    boton.addEventListener('pointerleave', () => (boton.style.translate = ''));
  }
}
