import { primeraRuptura, RENGLONES, sellar, VERSIONES_FALSAS } from '../datos/bitacora';
import { $, $$ } from './dom';

/** El panel de la bitácora. Avisa a la escena desde cuál sello se rompió la cadena (-1 si está entera). */
export function montarBitacora(alRomper: (desde: number) => void) {
  const guardados = sellar(RENGLONES);
  let rotoDesde = -1;
  function mostrar(cambiado: number) {
    const ahora = RENGLONES.map((r, i) => (i === cambiado ? { ...r, que: VERSIONES_FALSAS[i]! } : r));
    const sellos = sellar(ahora);
    rotoDesde = primeraRuptura(guardados, sellos);
    $$('[data-renglon]').forEach((tr, i) => {
      tr.classList.toggle('cambiada', i === cambiado);
      tr.classList.toggle('rota', rotoDesde >= 0 && i >= rotoDesde);
      $('.que', tr).textContent = ahora[i]!.que;
      $('.sello span', tr).textContent = sellos[i]!.slice(0, 7);
    });
    const faltan = RENGLONES.length - 1 - rotoDesde;
    $('#resultado').textContent =
      rotoDesde < 0
        ? 'Los cinco sellos coinciden. Nadie ha tocado nada.'
        : `El sello ${rotoDesde + 1} ya no coincide con el guardado${
            faltan === 0 ? '' : faltan === 1 ? ', ni el que sigue' : `, ni los ${faltan} que siguen`
          }.`;
    $('#arreglar').hidden = rotoDesde < 0;
    alRomper(rotoDesde);
  }
  $$('[data-renglon] button').forEach((b, i) => b.addEventListener('click', () => mostrar(i)));
  $('#arreglar').addEventListener('click', () => {
    const volver = Math.max(rotoDesde, 0);
    mostrar(-1);
    $$('[data-renglon] button')[volver]!.focus({ preventScroll: true });
  });
}
