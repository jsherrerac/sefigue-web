/**
 * Une la página con la escena: el scroll es el viaje y los paneles mandan
 * sobre los documentos, las luces y las llantas. Todo funciona sin escena.
 */
import { primeraRuptura, RENGLONES, sellar, VERSIONES_FALSAS } from '../datos/bitacora';
import { avisoDe, DOCUMENTOS } from '../datos/documentos';
import { describir, LLANTA_INICIAL } from '../datos/llantas';
import { alturaEnPerfil, comoAltitud, comoHora, enRuta, PARADAS } from '../datos/ruta';
import type { Mundo } from '../escena/mundo';
import { posicionDelViaje } from './posicion';

const $ = <T extends Element = HTMLElement>(s: string, en: ParentNode = document) => en.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, en: ParentNode = document) => [...en.querySelectorAll<T>(s)];

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mundo: Mundo | null = null;

/* ---------- Papeles ---------- */
let documento = 0;
function elegirDocumento(i: number) {
  documento = i;
  $$('[data-documento]').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  $('#aviso').textContent = avisoDe(DOCUMENTOS[i]!);
  mundo?.elegirDocumento(i);
}
$$('[data-documento]').forEach((b, i) => b.addEventListener('click', () => elegirDocumento(i)));

/* ---------- Bitácora ---------- */
const guardados = sellar(RENGLONES);
let rotoDesde = -1;
function mostrarBitacora(cambiado: number) {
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
  mundo?.romperDesde(rotoDesde);
}
$$('[data-renglon] button').forEach((b, i) => b.addEventListener('click', () => mostrarBitacora(i)));
$('#arreglar').addEventListener('click', () => {
  const volver = Math.max(rotoDesde, 0);
  mostrarBitacora(-1);
  $$('[data-renglon] button')[volver]!.focus({ preventScroll: true });
});

/* ---------- Llantas ---------- */
let llanta = LLANTA_INICIAL;
function elegirLlanta(i: number) {
  llanta = i;
  $$('[data-llanta]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.llanta) === i)));
  for (const [campo, valor] of Object.entries(describir(i))) $(`#vida [data-campo="${campo}"]`).textContent = valor;
  mundo?.elegirLlanta(i);
}
$$('[data-llanta]').forEach((b) => b.addEventListener('click', () => elegirLlanta(Number(b.dataset.llanta))));

/* ---------- El viaje ---------- */
const secciones = PARADAS.map((p) => document.getElementById(p.id)!);
let topes: number[] = [];
const medir = () => {
  topes = secciones.map((s) => s.getBoundingClientRect().top + window.scrollY);
};
const enlaces = $$<HTMLAnchorElement>('.paradas a');
const punto = $('#punto');
const perfil = $('.perfil svg');
const hora = $('#reloj [data-campo="hora"]');
const altitud = $('#reloj [data-campo="altitud"]');
const hecho = $('#hecho');
let actual = -1;

function alMover() {
  const p = posicionDelViaje(window.scrollY, topes, window.innerHeight);
  mundo?.irA(p);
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
    enlaces.forEach((e, j) => (j === i ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current')));
  }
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

/* ---------- Freno ---------- */
const freno = $<HTMLButtonElement>('#freno');
let parado = quieto;
if (quieto) freno.hidden = true;
freno.addEventListener('click', () => {
  parado = !parado;
  freno.textContent = parado ? 'Arrancar' : 'Frenar';
  mundo?.detener(parado);
});

/* ---------- Escena: se carga después del texto ---------- */
const etiqueta = $('#etiqueta');
function seguirAncla() {
  const a = mundo!.ancla();
  if (!a || a.de === 'documento') {
    etiqueta.style.opacity = '0';
    return;
  }
  const texto = `Llanta ${llanta + 1}`;
  if (etiqueta.textContent !== texto) etiqueta.textContent = texto;
  etiqueta.style.opacity = String(a.fuerza);
  etiqueta.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, calc(-100% - 1.1rem))`;
}

async function arrancar() {
  try {
    const [{ crearMundo }] = await Promise.all([
      import('../escena/mundo'),
      // El costado del tráiler se pinta con la letra de la página.
      document.fonts.load('700 100px "Familjen Grotesk Variable"', 'Sefigue'),
    ]);
    const lienzo = $<HTMLCanvasElement>('#escena');
    mundo = crearMundo(lienzo, { quieto });
    // Si el equipo suelta la tarjeta gráfica, entra el cielo de respaldo.
    const { classList } = document.documentElement;
    lienzo.addEventListener('webglcontextlost', () => classList.remove('con-escena'));
    lienzo.addEventListener('webglcontextrestored', () => classList.add('con-escena'));
  } catch (error) {
    console.warn('La escena 3D no arrancó; la página sigue sin ella.', error);
    return;
  }
  mundo.alTocar = ({ documento: d, llanta: l }) => {
    if (d !== undefined) elegirDocumento(d);
    if (l !== undefined) elegirLlanta(l);
  };
  mundo.alCuadro = seguirAncla;
  mundo.irA(posicionDelViaje(window.scrollY, topes, window.innerHeight), true);
  mundo.detener(parado);
  mundo.elegirDocumento(documento);
  mundo.elegirLlanta(llanta);
  mundo.romperDesde(rotoDesde);
  requestAnimationFrame(() => document.documentElement.classList.add('con-escena'));
}
if ('requestIdleCallback' in window) requestIdleCallback(() => void arrancar(), { timeout: 600 });
else setTimeout(() => void arrancar(), 60);
