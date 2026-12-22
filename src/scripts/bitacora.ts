import { primeraRuptura, RENGLONES, sellar, VERSIONES_FALSAS } from '../datos/bitacora';
import { $, $$, quieto } from './dom';

/** Lo que tarda la ruptura en llegar al precinto que sigue. El mismo número está en precinto.css. */
const ENTRE_PRECINTOS = 110;

/** El número viejo sale por arriba y el nuevo entra por abajo, como en un numerador. */
function girarNumero(sello: HTMLElement, nuevo: string, turno: number) {
  const numero = $('span', sello);
  const viejo = numero.textContent!;
  if (viejo === nuevo) return;
  numero.textContent = nuevo;
  if (quieto) return;
  sello.dataset.antes = viejo;
  const tiempo: KeyframeAnimationOptions = {
    duration: 380,
    delay: turno * ENTRE_PRECINTOS,
    easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
    fill: 'backwards',
  };
  numero.animate({ translate: ['0 110%', '0 0'] }, tiempo);
  sello.animate({ translate: ['0 0', '0 -110%'], opacity: [1, 1] }, { ...tiempo, pseudoElement: '::before' });
}

/** El texto verdadero sube y se tacha mientras se escribe el falso; al deshacer, vuelve a su sitio. */
function escribir(fila: HTMLElement, falso: string | null, verdadero: string) {
  const antes = $('.antes', fila);
  const que = $('.que', fila);
  const estaba = !antes.hidden;
  antes.hidden = falso === null;
  que.textContent = falso ?? verdadero;
  if (quieto || estaba === (falso !== null)) return;
  const easing = 'cubic-bezier(0.22, 0.8, 0.2, 1)';
  if (falso === null) {
    que.animate({ opacity: [0, 1], translate: ['0 -0.5rem', '0 0'] }, { duration: 320, easing });
    return;
  }
  antes.animate({ translate: ['0 60%', '0 0'], scale: ['1.2', '1'] }, { duration: 420, easing });
  antes.animate({ scale: ['0 1', '1 1'] }, { duration: 260, easing, pseudoElement: '::after' });
  que.animate(
    { clipPath: ['inset(-20% 100% -20% 0)', 'inset(-20% -5% -20% 0)'] },
    { duration: 480, delay: 160, easing: 'ease-in-out', fill: 'backwards' },
  );
}

/** El panel de la bitácora. Avisa a la escena desde cuál sello se rompió la cadena (-1 si está entera). */
export function montarBitacora(alRomper: (desde: number) => void) {
  const guardados = sellar(RENGLONES);
  const filas = $$('[data-renglon]');
  let rotoDesde = -1;

  function mostrar(cambiado: number) {
    const ahora = RENGLONES.map((r, i) => (i === cambiado ? { ...r, que: VERSIONES_FALSAS[i]! } : r));
    const sellos = sellar(ahora);
    const antes = rotoDesde;
    rotoDesde = primeraRuptura(guardados, sellos);
    // La cascada baja desde el primer precinto que cambia, se rompa o se cierre.
    const inicio = Math.min(...[antes, rotoDesde].filter((i) => i >= 0));
    filas.forEach((fila, i) => {
      const turno = Math.max(0, i - inicio);
      $('.precinto', fila).style.setProperty('--turno', String(turno));
      fila.classList.toggle('cambiada', i === cambiado);
      fila.classList.toggle('rota', rotoDesde >= 0 && i >= rotoDesde);
      escribir(fila, i === cambiado ? ahora[i]!.que : null, RENGLONES[i]!.que);
      girarNumero($('.sello', fila), sellos[i]!.slice(0, 7), turno);
    });
    const faltan = RENGLONES.length - 1 - rotoDesde;
    $('#resultado').textContent =
      rotoDesde < 0
        ? 'Los cinco sellos coinciden. Nadie ha tocado nada.'
        : `El sello ${rotoDesde + 1} ya no coincide con el guardado${
            faltan === 0 ? '' : faltan === 1 ? ', ni el que sigue' : `, ni los ${faltan} que siguen`
          }.`;
    $('#panel-bitacora').classList.toggle('con-ruptura', rotoDesde >= 0);
    $('#arreglar').hidden = rotoDesde < 0;
    alRomper(rotoDesde);
  }

  const botones = $$('[data-renglon] button');
  botones.forEach((b, i) => b.addEventListener('click', () => mostrar(i)));
  $('#arreglar').addEventListener('click', () => {
    const volver = Math.max(rotoDesde, 0);
    mostrar(-1);
    botones[volver]!.focus({ preventScroll: true });
  });
}
