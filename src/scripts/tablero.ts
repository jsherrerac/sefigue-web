import { alturaEnPerfil, comoAltitud, comoHora, enRuta, PARADAS } from '../datos/ruta';
import { $, $$, quieto } from './dom';

interface Ordenes {
  detener(si: boolean): void;
}

/** El tablero de abajo: reloj, perfil de alturas y freno. */
export function montarTablero({ detener }: Ordenes) {
  const enlaces = $$<HTMLAnchorElement>('.paradas a');
  const punto = $('#punto');
  const perfil = $('.perfil svg');
  const hora = $('#reloj [data-campo="hora"]');
  const altitud = $('#reloj [data-campo="altitud"]');
  const hecho = $('#hecho');
  let actual = -1;

  const freno = $<HTMLButtonElement>('#freno');
  let parado = quieto;
  if (quieto) freno.hidden = true;
  freno.addEventListener('click', () => {
    parado = !parado;
    freno.textContent = parado ? 'Arrancar' : 'Frenar';
    detener(parado);
  });

  return {
    /** Posición en el viaje: 0 es Bogotá y 4 es Honda. */
    mostrar(p: number) {
      const x = p / (PARADAS.length - 1);
      const { altitud: a, minuto } = enRuta(p);
      const caja = perfil.getBoundingClientRect();
      punto.style.transform = `translate(${x * caja.width}px, ${alturaEnPerfil(a) * caja.height}px)`;
      hecho.setAttribute('width', String(5 + x * 100));
      hora.textContent = comoHora(minuto);
      altitud.textContent = comoAltitud(a);
      const i = Math.round(p);
      if (i !== actual) {
        actual = i;
        enlaces.forEach((e, j) =>
          j === i ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current'),
        );
      }
    },
  };
}
