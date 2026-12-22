import { alturaEnPerfil, comoAltitud, comoHora, enRuta, PARADAS } from '../datos/ruta';
import { $, $$, quieto } from './dom';
import { hayAudio, pitar } from './pito';

interface Ordenes {
  detener(si: boolean): void;
}

/** Entre Albán y Villeta amanece: ahí el vidrio pasa de noche a día. */
const AMANECE = 1.5;

/**
 * Altura e inclinación en la ladera dibujada. Cada pueblo queda en un plano y
 * entre dos hay una bajada, la misma curva que pinta Ruta.astro.
 */
function enLadera(p: number) {
  const i = Math.min(Math.floor(p), PARADAS.length - 2);
  const k = p - i;
  const a = alturaEnPerfil(PARADAS[i]!.altitud);
  const b = alturaEnPerfil(PARADAS[i + 1]!.altitud);
  return { y: a + (b - a) * k * k * (3 - 2 * k), pendiente: (b - a) * 6 * k * (1 - k) };
}

/** El tablero de abajo: reloj, bajada con la mulita, freno y pito. */
export function montarTablero({ detener }: Ordenes) {
  const ruta = $('.ruta');
  const enlaces = $$<HTMLAnchorElement>('.paradas a');
  const hora = $('#reloj [data-campo="hora"] .cifra');
  const jornada = $('#reloj [data-campo="hora"] small');
  const metros = $('#reloj [data-campo="altitud"] .cifra');
  /** Lo que cambia de vidrio de noche a vidrio de día. */
  const vidrios = [ruta, ...$$('.contacto')];

  const freno = $<HTMLButtonElement>('#freno');
  let parado = quieto;
  if (quieto) freno.hidden = true;
  freno.addEventListener('click', () => {
    parado = !parado;
    $('.dice', freno).textContent = parado ? 'Arrancar' : 'Frenar';
    freno.classList.toggle('pisado', parado);
    detener(parado);
  });

  const pito = $<HTMLButtonElement>('#pito');
  pito.hidden = !hayAudio;
  pito.addEventListener('click', () => {
    pitar();
    // Quitar y volver a poner la clase repite las ondas aunque se pite seguido.
    ruta.classList.remove('pitando');
    void ruta.offsetWidth;
    ruta.classList.add('pitando');
  });

  let actual = -1;
  return {
    /** Posición en el viaje: 0 es Bogotá y 4 es Honda. */
    mostrar(p: number) {
      const { y, pendiente } = enLadera(p);
      ruta.style.setProperty('--p', p.toFixed(4));
      ruta.style.setProperty('--y', y.toFixed(4));
      ruta.style.setProperty('--pendiente', pendiente.toFixed(4));
      const { altitud, minuto } = enRuta(p);
      [hora.textContent, jornada.textContent] = comoHora(minuto).split(/ (?=[ap]\.)/) as [string, string];
      metros.textContent = comoAltitud(altitud).replace(' m', '');
      for (const v of vidrios) {
        v.classList.toggle('dia', p >= AMANECE);
        v.classList.toggle('noche', p < AMANECE);
      }
      const i = Math.round(p);
      if (i !== actual) {
        actual = i;
        enlaces.forEach((e, j) => {
          e.classList.toggle('pasada', j < i);
          if (j === i) e.setAttribute('aria-current', 'step');
          else e.removeAttribute('aria-current');
        });
      }
    },
  };
}
