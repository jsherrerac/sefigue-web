import { avisoDe, DOCUMENTOS } from '../datos/documentos';
import { $, $$ } from './dom';

/** El panel de papeles. Avisa a la escena cuál documento quedó elegido. */
export function montarPapeles(alElegir: (i: number) => void) {
  function elegir(i: number) {
    $$('[data-documento]').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    $('#aviso').textContent = avisoDe(DOCUMENTOS[i]!);
    alElegir(i);
  }
  $$('[data-documento]').forEach((b, i) => b.addEventListener('click', () => elegir(i)));
  return { elegir };
}
