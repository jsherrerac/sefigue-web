import { describir, hojaDeVida, KM_POR_MARCA, LLANTA_INICIAL, miles, POSICIONES } from '../datos/llantas';
import { $, $$, quieto } from './dom';

/** Medidas del dibujo de Llantas.astro: el radio de la llanta y desde dónde viene rodando. */
const RADIO = 95.5;
const DISTANCIA = 330;
const RODADO = 950;

/** Los datos que cuentan, con la misma forma que les da describir(). */
const CUENTAN = {
  costo: (n: number) => `$${miles(n)}`,
  kmTotal: (n: number) => `${miles(n)} km`,
  kmPosicion: (n: number) => `${miles(n)} km`,
};
type Campo = keyof typeof CUENTAN;
const CAMPOS = Object.keys(CUENTAN) as Campo[];

const valoresDe = (i: number): Record<Campo, number> => {
  const { costoPorKm, kmTotal, kmPosicion } = hojaDeVida(POSICIONES[i]!.numero);
  return { costo: costoPorKm, kmTotal, kmPosicion };
};

/** Llama una sola vez, cuando la mula llega a la parada y ya no está la pantalla de carga. */
function alLlegar(parada: Element, hacer: () => void) {
  const pagina = document.documentElement;
  const revisar = () => {
    if (!parada.classList.contains('visto') || pagina.classList.contains('cargando')) return;
    vigia.disconnect();
    hacer();
  };
  const vigia = new MutationObserver(revisar);
  for (const e of [parada, pagina]) vigia.observe(e, { attributeFilter: ['class'] });
  revisar();
}

/** El panel de llantas. Avisa a la escena cuál posición quedó elegida (contando desde 0). */
export function montarLlantas(alElegir: (i: number) => void) {
  const panel = $('#panel-llantas');
  const vida = $('#vida', panel);
  const dibujo = $<SVGSVGElement>('.rodaje', panel);
  const viene = $<SVGGElement>('.viene', dibujo);
  const gira = $<SVGGElement>('.gira', dibujo);
  const codigo = $('.codigo', dibujo);
  const marcas = $$<SVGPathElement>('.marca', dibujo);
  const campo = (c: string) => $(`[data-campo="${c}"]`, vida);
  const copias = CAMPOS.map((c) => campo(c).nextElementSibling!);

  let elegida = LLANTA_INICIAL;
  let mostrado = valoresDe(elegida);
  let cuadro = 0;

  /** Pone los números en la copia que se ve y prende las rayas del arco hasta donde van. */
  function pintar(v: Record<Campo, number>) {
    mostrado = v;
    CAMPOS.forEach((c, k) => (copias[k]!.textContent = CUENTAN[c](v[c])));
    marcas.forEach((m, k) => m.classList.toggle('prendida', (k + 0.5) * KM_POR_MARCA <= v.kmTotal));
  }

  function contar() {
    const desde = mostrado;
    const hasta = valoresDe(elegida);
    const inicio = performance.now();
    cancelAnimationFrame(cuadro);
    vida.classList.add('contando');
    const paso = (ahora: number) => {
      const t = Math.min(Math.max((ahora - inicio) / RODADO, 0), 1);
      const k = 1 - (1 - t) ** 3;
      const mezcla = (c: Campo) => desde[c] + (hasta[c] - desde[c]) * k;
      pintar({ costo: mezcla('costo'), kmTotal: mezcla('kmTotal'), kmPosicion: mezcla('kmPosicion') });
      if (t < 1) cuadro = requestAnimationFrame(paso);
      else vida.classList.remove('contando');
    };
    paso(inicio);
  }

  /** Avanza y gira a la vez: el ángulo es la distancia sobre el radio, así no patina. */
  function rodar() {
    const cuadros = (como: (x: number) => string): Keyframe[] => [
      { transform: como(DISTANCIA), easing: 'cubic-bezier(0.2, 0.62, 0.32, 1)' },
      { transform: como(-9), easing: 'ease-in-out', offset: 0.76 },
      { transform: como(0) },
    ];
    viene.animate(cuadros((x) => `translateX(${x}px)`), RODADO);
    viene.animate({ opacity: [0, 1] }, 140);
    gira.animate(cuadros((x) => `rotate(${x / RADIO}rad)`), RODADO);
  }

  /** La anterior se devuelve a la mula, que está arriba. */
  function devolver() {
    const vieja = viene.cloneNode(true) as SVGGElement;
    viene.before(vieja);
    const ida = vieja.animate(
      { transform: ['none', 'translateY(-70px) scale(0.5)'], opacity: [1, 0] },
      { duration: 240, easing: 'ease-in', fill: 'forwards' },
    );
    ida.onfinish = () => vieja.remove();
  }

  function elegir(i: number) {
    const otra = i !== elegida;
    const llego = !panel.classList.contains('por-llegar');
    if (otra && llego && !quieto) devolver();
    elegida = i;
    const { grupo, numero } = POSICIONES[i]!;
    const { codigo: marcada, kmTotal, kmPosicion, bajoRendimiento } = hojaDeVida(numero);
    for (const b of $$('[data-llanta]', panel)) b.setAttribute('aria-pressed', String(Number(b.dataset.llanta) === i));
    // El dato de verdad cambia de una vez; lo que cuenta es la copia, que el lector de pantalla no lee.
    for (const [c, valor] of Object.entries(describir(i))) campo(c).textContent = valor;
    codigo.textContent = marcada;
    dibujo.dataset.grupo = grupo;
    vida.classList.toggle('baja', bajoRendimiento);
    marcas.forEach((m, k) => m.classList.toggle('aqui', (k + 0.5) * KM_POR_MARCA > kmTotal - kmPosicion));
    if (quieto) pintar(valoresDe(i));
    else if (llego && otra) {
      rodar();
      contar();
    }
    alElegir(i);
  }

  for (const b of $$('[data-llanta]', panel)) b.addEventListener('click', () => elegir(Number(b.dataset.llanta)));

  if (!quieto) {
    // Antes de llegar no hay llantas puestas y la hoja de vida está en ceros.
    panel.classList.add('por-llegar');
    vida.classList.add('contando');
    pintar({ costo: 0, kmTotal: 0, kmPosicion: 0 });
    alLlegar($('#llantas'), () => {
      panel.classList.replace('por-llegar', 'llegando');
      rodar();
      contar();
    });
  }
  return { elegir };
}
