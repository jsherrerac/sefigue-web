/**
 * Pantalla de carga: mientras la escena se arma, la mula se va dibujando en el
 * lugar exacto donde va a quedar. Cuando la de verdad está lista prenden las
 * farolas y la línea se deshace encima de ella.
 *
 * La clase "cargando" la pone el <head> antes de pintar; aquí se quita. Pase lo
 * que pase, la página no se queda tapada.
 */
import { PARADAS } from '../datos/ruta';
import { dibujarSilueta, type Punto, verFarolas } from '../escena/silueta';
import { $, $$, quieto } from './dom';
import { posicionDelViaje } from './posicion';

/** Segundos que toma el dibujo completo cuando no hay que esperar nada. */
const DIBUJO = 1.25;
/** Milisegundos: hasta cuándo se tapa la página y hasta cuándo se espera la escena. */
const PACIENCIA = 4500;
const RENDIRSE = 9000;

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const entre01 = (n: number) => Math.min(1, Math.max(0, n));

function svg<K extends keyof SVGElementTagNameMap>(nombre: K, atributos: Record<string, string> = {}) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  return e;
}

const mover = (e: HTMLElement, [x, y]: Punto) => (e.style.translate = `${x}px ${y}px`);

/** La mula solo está en la primera toma si la página va arriba. */
function enPortada() {
  const topes = PARADAS.map(({ id }) => $(`#${id}`).getBoundingClientRect().top + scrollY);
  return posicionDelViaje(scrollY, topes, innerHeight) === 0;
}

export function montarCarga() {
  const { classList } = document.documentElement;
  const capa = $('#carga');
  const plano = $<SVGSVGElement>('#carga-plano');
  const rotulo = $<SVGSVGElement>('#carga-rotulo');
  const luces = $('#carga-luces');
  const reloj = $('#carga-reloj');
  const oyentes = new AbortController();

  let trazos: Array<{ grupo: SVGGElement; desde: number; hasta: number; t: number }> = [];
  let faros: HTMLElement[] = [];
  let real = 0;
  let dura = DIBUJO;
  let avisado = performance.now();
  let antes = avisado;
  let visto = quieto ? 1 : 0;
  let terminado!: () => void;
  const dibujado = new Promise<void>((r) => (terminado = r));

  /** Pone el plano en su sitio según el tamaño de la ventana. */
  function dibujar() {
    // Con menos movimiento la escena abre con la cámara ya acercada.
    const s = dibujarSilueta(capa.clientWidth, capa.clientHeight, quieto ? 1 : 0);
    plano.replaceChildren();
    trazos = [...s.via, ...s.mula].map(({ puntos, desde, hasta, fino }) => {
      const grupo = svg('g');
      const d = `M${puntos.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
      for (const clase of fino ? ['fino'] : ['brillo', 'linea', 'punta']) grupo.append(svg('path', { class: clase, d }));
      plano.append(grupo);
      grupo.style.setProperty('--l', (grupo.firstChild as SVGPathElement).getTotalLength().toFixed(1));
      return { grupo, desde, hasta, t: 0 };
    });
    rotulo.style.transform = s.rotulo;

    luces.style.setProperty('--metro', s.metro.toFixed(1));
    const luz = (clase: string, punto: Punto, i = 0) => {
      const e = document.createElement('i');
      e.className = clase;
      e.style.setProperty('--i', String(i));
      mover(e, punto);
      return e;
    };
    const [a, b, c] = s.haz;
    const haz = luz('haz', a);
    const [dx, dy] = [(b[0] + c[0]) / 2 - a[0], (b[1] + c[1]) / 2 - a[1]];
    const abre = Math.hypot(b[0] - c[0], b[1] - c[1]);
    haz.style.setProperty('--largo', Math.hypot(dx, dy).toFixed(1));
    haz.style.setProperty('--alto', abre.toFixed(1));
    haz.style.marginTop = `${-abre / 2}px`;
    haz.style.rotate = `${Math.atan2(dy, dx)}rad`;
    faros = [haz, ...s.farolas.map((p) => luz('faro', p))];
    luces.replaceChildren(...s.luces.map((p, i) => luz('ambar', p, i)), ...faros);
    mostrar();
  }

  /** Lleva cada trazo hasta donde va la carga. */
  function mostrar() {
    for (const trazo of trazos) {
      const t = entre01((visto - trazo.desde) / (trazo.hasta - trazo.desde));
      if (t === trazo.t) continue;
      trazo.t = t;
      trazo.grupo.style.setProperty('--t', t.toFixed(4));
      trazo.grupo.classList.toggle('va', t < 1);
    }
    rotulo.classList.toggle('va', visto > 0.3);
    rotulo.style.strokeDashoffset = String(1390 * (1 - entre01((visto - 0.3) / 0.35)));
    $$('.ambar', luces).forEach((e, i) => e.classList.toggle('va', visto > 0.15 + i * 0.07));
  }

  function cuadro(ahora: number) {
    if (!capa.isConnected) return;
    // Si el hilo se congeló, la línea sigue desde donde iba en vez de saltar.
    const dt = Math.min(0.08, Math.max(0, ahora - antes) / 1000);
    antes = ahora;
    // Entre un aviso y el siguiente avanza cada vez más despacio, sin llegar.
    const meta = real < 1 ? real + (1 - real) * 0.4 * (1 - Math.exp((avisado - ahora) / 2500)) : 2;
    visto = Math.min(1, visto + dt * Math.min(1 / dura, Math.max(0, meta - visto) * 5));
    mostrar();
    if (visto < 1) requestAnimationFrame(cuadro);
    else terminado();
  }

  /** El reloj grande se va a su puesto en el tablero. */
  function llevarReloj() {
    const destino = $('#reloj [data-campo="hora"]');
    const [de, a] = [reloj.getBoundingClientRect(), destino.getBoundingClientRect()];
    const escala = parseFloat(getComputedStyle(destino).fontSize) / parseFloat(getComputedStyle(reloj).fontSize);
    const baja = a.top + a.height / 2 - (escala * de.height) / 2 - de.top;
    reloj.style.transform = `translate(${a.left - de.left}px, ${baja}px) scale(${escala})`;
  }

  /** La cámara arranca: estas farolas la siguen mientras prenden las de la escena. */
  function seguirCamara() {
    let entrada = 0;
    antes = performance.now();
    requestAnimationFrame(function mirar(ahora) {
      if (!capa.isConnected) return;
      // Al mismo paso que la entrada de mundo.ts.
      entrada += Math.min(0.05, Math.max(0, ahora - antes) / 1000) / 3.4;
      antes = ahora;
      const [cerca, lejos] = verFarolas(capa.clientWidth, capa.clientHeight, entrada) as [Punto, Punto];
      faros.forEach((e, i) => mover(e, i === 2 ? lejos : cerca));
      requestAnimationFrame(mirar);
    });
    capa.classList.add('abre');
    setTimeout(quitar, 800);
  }

  /** Se demoró: la persona ya puede usar la página mientras llega la mula. */
  function soltar() {
    classList.remove('cargando');
    capa.classList.add('suelta');
    // Si se va de la portada, el plano ya no calza con nada.
    const revisar = () => capa.classList.toggle('funde', !enPortada());
    addEventListener('scroll', revisar, { passive: true, signal: oyentes.signal });
    revisar();
  }

  function quitar() {
    classList.remove('cargando');
    clearTimeout(limite);
    clearTimeout(final);
    oyentes.abort();
    capa.remove();
    terminado();
  }

  const limite = setTimeout(soltar, PACIENCIA);
  const final = setTimeout(quitar, RENDIRSE);
  capa.classList.add('viva');
  addEventListener('resize', dibujar, { signal: oyentes.signal });
  requestAnimationFrame((ahora) => {
    dibujar();
    if (quieto) terminado();
    else cuadro(ahora);
  });

  return {
    /** Avance real de la carga, de 0 a 1. */
    avanzar(parte: number) {
      real = parte;
      avisado = performance.now();
      // Si la página abrió en otra parada no hay calce que mostrar: va más rápido.
      if (!enPortada()) dura = DIBUJO / 2;
    },
    /** La escena ya dibujó su primer cuadro, quieta y con las luces apagadas. */
    async terminar() {
      real = 1;
      await dibujado;
      if (!capa.isConnected) return;
      clearTimeout(limite);
      clearTimeout(final);
      if (quieto) return quitar();
      if (!enPortada()) {
        classList.remove('cargando');
        capa.classList.add('funde');
        setTimeout(quitar, 350);
        return;
      }
      // Prenden las farolas, aparece la mula de verdad y la línea se deshace.
      capa.classList.add('prende');
      await dormir(200);
      classList.remove('cargando');
      capa.classList.add('revela');
      llevarReloj();
      await dormir(250);
      capa.classList.add('deshace');
      await dormir(400);
      seguirCamara();
    },
    /** No hubo escena: se muestra la página de una vez. */
    fallar: quitar,
  };
}
