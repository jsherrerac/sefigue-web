import { avisoDe, DOCUMENTOS, porVencer } from '../datos/documentos';
import { $, $$, quieto } from './dom';

/** La campana suena una vez: se mece y para. El badajo llega tarde, como en una de verdad. */
function sonar(campana: SVGElement) {
  if (quieto) return;
  const mecer = (grados: number[]) => ({ rotate: grados.map((g) => `${g}deg`) });
  campana.animate(mecer([0, 16, -13, 9, -6, 3, 0]), { duration: 900, easing: 'ease-out' });
  $('.badajo', campana).animate(mecer([0, -22, 20, -14, 9, -4, 0]), { duration: 1000, easing: 'ease-out' });
}

/** El portapapeles. Avisa a la escena cuál documento quedó elegido. */
export function montarPapeles(alElegir: (i: number) => void) {
  const panel = $('#panel-papeles');
  const papeles = $$('.papel', panel);
  const aviso = $('.aviso', panel);
  let elegido = 0;

  function elegir(i: number) {
    papeles.forEach((papel, j) => {
      papel.classList.toggle('abierto', i === j);
      $('button', papel).setAttribute('aria-pressed', String(i === j));
    });
    if (i !== elegido) {
      const d = DOCUMENTOS[i]!;
      aviso.classList.toggle('urge', porVencer(d));
      $('#aviso').textContent = avisoDe(d);
      sonar($<SVGElement>('.mecer', aviso));
    }
    elegido = i;
    alElegir(i);
  }
  papeles.forEach((papel, i) => $('button', papel).addEventListener('click', () => elegir(i)));

  // Los papeles se reparten cuando el bolsillo ya se ve; en celular queda mucho más abajo que el título.
  const mirar = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      mirar.disconnect();
      panel.classList.add('repartidos');
    },
    { threshold: 0.3 },
  );
  mirar.observe(panel);

  return { elegir };
}
