/**
 * Une la página con la escena: el scroll es el viaje y los paneles mandan
 * sobre los documentos, las luces y las llantas. Todo funciona sin escena.
 */
import { LLANTA_INICIAL } from '../datos/llantas';
import { PARADAS } from '../datos/ruta';
import type { Mundo } from '../escena/mundo';
import { montarBitacora } from './bitacora';
import { montarCarga } from './carga';
import { $, quieto } from './dom';
import { montarInercia } from './inercia';
import { montarLlantas } from './llantas';
import { montarLlegada } from './llegada';
import { montarPapeles } from './papeles';
import { posicionDelViaje } from './posicion';
import { montarTablero } from './tablero';
import { montarVivo } from './vivo';

let mundo: Mundo | null = null;

/* Lo último que eligió la persona, por si la escena llega después. */
const elegido = { documento: 0, llanta: LLANTA_INICIAL, rotoDesde: -1, parado: quieto };

const papeles = montarPapeles((i) => {
  elegido.documento = i;
  mundo?.elegirDocumento(i);
});
montarBitacora((desde) => {
  elegido.rotoDesde = desde;
  mundo?.romperDesde(desde);
});
const llantas = montarLlantas((i) => {
  elegido.llanta = i;
  mundo?.elegirLlanta(i);
});
const llegada = montarLlegada();
const tablero = montarTablero({
  detener(si) {
    elegido.parado = si;
    mundo?.detener(si);
  },
});
montarVivo();
montarInercia();

/* ---------- El viaje ---------- */
/** En pantallas angostas o muy bajitas las paradas no quedan fijas: el panel va debajo del texto. */
const apilada = matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1), (max-height: 590px)');
const secciones = PARADAS.map((p) => document.getElementById(p.id)!);
let topes: number[] = [];
const medir = () => {
  topes = secciones.map((s) => s.getBoundingClientRect().top + window.scrollY);
};
const posicion = () => posicionDelViaje(window.scrollY, topes, window.innerHeight);

function alMover() {
  const p = posicion();
  mundo?.irA(p);
  tablero.mostrar(p);
  // "aqui" es la parada donde va la mula; "visto" queda puesta desde la primera visita.
  secciones.forEach((s, i) => {
    const aqui = Math.abs(p - i) < 0.35;
    s.classList.toggle('aqui', aqui);
    if (aqui) s.classList.add('visto');
  });
}

let pendiente = false;
const pedir = () => {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => {
    pendiente = false;
    alMover();
  });
};
addEventListener('scroll', pedir, { passive: true });
new ResizeObserver(() => {
  medir();
  pedir();
}).observe(document.body);
medir();
alMover();

// Con el teclado, entrar a un panel lleva la mula hasta esa parada. Se espera un
// cuadro porque el navegador también corre la página para mostrar lo enfocado.
document.addEventListener('focusin', ({ target }) => {
  const e = target as HTMLElement;
  const seccion = secciones.slice(1).find((s) => s.contains(e));
  if (!seccion || apilada.matches || !e.matches(':focus-visible')) return;
  requestAnimationFrame(() => {
    const { top, bottom } = seccion.getBoundingClientRect();
    if (top > 1 || bottom < window.innerHeight - 1) seccion.scrollIntoView();
  });
});

/* ---------- Escena ---------- */
const etiqueta = $('#etiqueta');
function seguirAncla() {
  const a = mundo!.ancla();
  if (!a || a.de === 'documento') {
    etiqueta.style.opacity = '0';
    return;
  }
  const texto = `Llanta ${elegido.llanta + 1}`;
  if (etiqueta.textContent !== texto) etiqueta.textContent = texto;
  etiqueta.style.opacity = String(a.fuerza);
  etiqueta.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, calc(-100% - 1.1rem))`;
}

async function arrancar() {
  const { classList } = document.documentElement;
  const carga = montarCarga();
  try {
    const [{ crearMundo }] = await Promise.all([
      import('../escena/mundo'),
      // El costado del tráiler se pinta con la letra de la página.
      document.fonts.load('700 100px "Familjen Grotesk Variable"', 'Sefigue'),
    ]);
    carga.avanzar(0.3);
    const lienzo = $<HTMLCanvasElement>('#escena');
    mundo = await crearMundo(lienzo, { quieto, alAvanzar: (parte) => carga.avanzar(0.3 + parte * 0.7) });
    // Si el equipo suelta la tarjeta gráfica, entra el cielo de respaldo.
    lienzo.addEventListener('webglcontextlost', () => classList.remove('con-escena'));
    lienzo.addEventListener('webglcontextrestored', () => classList.add('con-escena'));
  } catch (error) {
    console.warn('La escena 3D no arrancó; la página sigue sin ella.', error);
    carga.fallar();
    return;
  }
  mundo.alTocar = ({ documento: d, llanta: l }) => {
    if (d !== undefined) papeles.elegir(d);
    if (l !== undefined) llantas.elegir(l);
  };
  mundo.alCuadro = () => {
    seguirAncla();
    llegada.alCuadro(mundo!);
  };
  mundo.irA(posicion(), true);
  mundo.detener(elegido.parado);
  mundo.elegirDocumento(elegido.documento);
  mundo.elegirLlanta(elegido.llanta);
  mundo.romperDesde(elegido.rotoDesde);
  requestAnimationFrame(async () => {
    classList.add('con-escena');
    await carga.terminar();
    mundo!.abrir();
  });
}
void arrancar();
