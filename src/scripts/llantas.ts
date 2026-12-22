import { describir } from '../datos/llantas';
import { $, $$ } from './dom';

/** El panel de llantas. Avisa a la escena cuál posición quedó elegida (contando desde 0). */
export function montarLlantas(alElegir: (i: number) => void) {
  function elegir(i: number) {
    $$('[data-llanta]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.llanta) === i)));
    for (const [campo, valor] of Object.entries(describir(i))) $(`#vida [data-campo="${campo}"]`).textContent = valor;
    alElegir(i);
  }
  $$('[data-llanta]').forEach((b) => b.addEventListener('click', () => elegir(Number(b.dataset.llanta))));
  return { elegir };
}
