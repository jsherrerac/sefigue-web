import {
  type IUniform,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { LLANTA_INICIAL } from '../datos/llantas';
import { caminoY, caminoZ, CARRIL, giroEn, pendienteEn } from './camino';
import { Mula } from './mula';
import { crearPaisaje } from './paisaje';
import { ambienteEn } from './paleta';
import { PARADAS_3D, type Parada3D, type Toma } from './tomas';

export interface Mundo {
  /** Enciende las luces y arranca. Hasta entonces la mula espera quieta en la primera toma. */
  abrir(): void;
  /** Posición en el viaje: 0 es Bogotá y 4 es Honda. */
  irA(p: number, deUna?: boolean): void;
  elegirDocumento(i: number): void;
  elegirLlanta(i: number): void;
  romperDesde(i: number): void;
  detener(si: boolean): void;
  /** Punto en la pantalla del documento o la llanta elegida, o null si no aplica. */
  ancla(): { x: number; y: number; de: 'documento' | 'llanta'; fuerza: number } | null;
  /** El costado del tráiler, donde va el mensaje de la llegada. */
  valla(): Valla;
  alTocar: ((que: { documento?: number; llanta?: number }) => void) | null;
  alCuadro: (() => void) | null;
  destruir(): void;
}

export interface Valla {
  /** Sus esquinas en la pantalla ahora, desde arriba a la izquierda y como el reloj. */
  esquinas: ReadonlyArray<readonly [number, number]>;
  /** Dónde queda y cuánto mide con la mula parqueada y el mouse en el centro. */
  reposo: { x: number; y: number; ancho: number; alto: number };
  /** Cuánto ha girado la valla, de 0 a 1. */
  fuerza: number;
}

const mezclar = (a: number, b: number, k: number) => a + (b - a) * k;
const limitar = (k: number) => Math.min(Math.max(k, 0), 1);
const suavizar = (k: number) => k * k * (3 - 2 * k);
/** Parte del último tramo en la que la mula ya llegó: de ahí al final del scroll nada se mueve. */
const LLEGA = 0.74;

export interface Opciones {
  quieto?: boolean;
  /** Avance de la construcción, de 0 a 1. */
  alAvanzar?: (parte: number) => void;
}

/** Estacionarias: nueve guiños de poco más de un segundo y quedan prendidas. */
function guino(t: number) {
  const s = t < 9.9 ? t % 1.1 : Math.min(t - 9.9, 0.5);
  return s < 0.55 ? limitar(s / 0.07) : 1 - limitar((s - 0.55) / 0.14);
}

/** Suelta el hilo un momento para que la pantalla de carga se siga moviendo. */
const respirar = () => new Promise<void>((r) => setTimeout(r));

export async function crearMundo(
  lienzo: HTMLCanvasElement,
  { quieto = false, alAvanzar = () => {} }: Opciones = {},
): Promise<Mundo> {
  const liviano = Math.min(window.innerWidth, window.innerHeight) < 600;
  const render = new WebGLRenderer({ canvas: lienzo, antialias: !liviano, powerPreference: 'high-performance' });
  const maximo = Math.min(window.devicePixelRatio || 1, liviano ? 1.6 : 1.75);
  let px = maximo;

  const u = <T>(value: T): IUniform<T> => ({ value });
  const U = {
    uS: u(1200), uTiempo: u(0), uBajada: u(0), uNoche: u(1), uOrigen: u(new Vector2()),
    uCenit: u(new Vector3()), uMedio: u(new Vector3()), uHoriz: u(new Vector3()), uNiebla: u(new Vector3()),
    uSolColor: u(new Vector3()), uSolDir: u(new Vector3(0, 0, -1)), uSol: u(0), uHalo: u(0), uDensidad: u(0),
    uAltoNiebla: u(-34), uVerde: u(new Vector3()), uSombra: u(new Vector3()), uGiroMula: u(new Vector2(1, 0)),
    uFarolas: u(0), uCuerpo: u(0), uNubes: u(1), uAves: u(0), uPx: u(1),
  };

  const escena = new Scene();
  alAvanzar(0.08);
  await respirar();
  escena.add(crearPaisaje(U, { liviano }));
  alAvanzar(0.28);
  await respirar();
  const mula = new Mula(U);
  escena.add(mula.raiz);
  alAvanzar(0.5);
  await respirar();
  const camara = new PerspectiveCamera(40, 1, 0.4, 6000);

  // Segundos que faltan para dejar de dibujar si nada cambia: con la mula
  // parqueada la imagen es la misma y repetirla solo gasta batería.
  let despierto = 0;
  const despertar = () => void (despierto = 3);

  let ancho = 1;
  let alto = 1;
  const medir = () => {
    ancho = lienzo.clientWidth || window.innerWidth;
    alto = lienzo.clientHeight || window.innerHeight;
    render.setPixelRatio(px);
    render.setSize(ancho, alto, false);
    U.uPx.value = px * (alto / 900);
    despertar();
  };
  medir();

  let meta = 0;
  let p = 0;
  let abierta = quieto;
  let entrada = quieto ? 1 : 0;
  let marcha = 0;
  let tiempo = 0;
  let parado = quieto;
  let documento = 0;
  let llanta = LLANTA_INICIAL;
  let roto = -1;
  let paneo = 0;
  let parqueada = 0;
  let ocio = 0;
  let antes = 0;
  let valla = 0;
  const cabeceo = { x: 0, v: 0 };
  const raton = new Vector2();
  const ratonSuave = new Vector2();
  const estado = { vidrio: 0, separadas: 0 };
  const desde = new Vector3();
  const hacia = new Vector3();
  const tmp = new Vector3();

  /** Metros de alto que se ven en una toma que se ajusta a la pantalla. */
  const altoVisible = ({ caben: [w, h] = [0, 0] }: Toma) => Math.max((w * alto) / ancho, h);
  const distancia = (t: Toma) => altoVisible(t) / (2 * Math.tan((t.angulo * Math.PI) / 360));

  function mezclaTomas(a: Toma, b: Toma, k: number) {
    const m = (x: readonly number[], y: readonly number[], i: number) => mezclar(x[i]!, y[i]!, k);
    hacia.set(m(a.hacia, b.hacia, 0), m(a.hacia, b.hacia, 1), m(a.hacia, b.hacia, 2));
    // La cámara rodea la mula en arco; en línea recta la atravesaría.
    const polar = (t: Toma) => {
      const x = t.desde[0] - t.hacia[0];
      const z = t.desde[2] - t.hacia[2];
      return [t.caben ? distancia(t) : Math.hypot(x, z), Math.atan2(z, x)] as const;
    };
    const [ra, ga] = polar(a);
    const [rb, gb] = polar(b);
    const r = mezclar(ra, rb, k);
    const g = mezclar(ga, gb, k);
    desde.set(hacia.x + Math.cos(g) * r, m(a.desde, b.desde, 1), hacia.z + Math.sin(g) * r);
    return {
      angulo: mezclar(a.angulo, b.angulo, k),
      cx: m(a.corrida, b.corrida, 0),
      cy: m(a.corrida, b.corrida, 1),
    };
  }

  function cuadro(dt: number) {
    if (quieto) p = Math.round(meta);
    else p += (meta - p) * (1 - Math.exp(-dt * 4.2));
    if (Math.abs(meta - p) < 0.0004) p = meta;
    if (abierta) entrada = Math.min(1, entrada + dt / 3.4);

    const i = Math.min(Math.floor(p), PARADAS_3D.length - 2);
    const enLlegada = i === PARADAS_3D.length - 2;
    const k = suavizar(limitar((p - i) / (enLlegada ? LLEGA : 1)));
    // Cuánto se ha llegado a la última parada: 1 es parqueada.
    const fin = enLlegada ? k : 0;
    const A = PARADAS_3D[i]!;
    const B = PARADAS_3D[i + 1]!;
    const de = (c: { [K in keyof Parada3D]: Parada3D[K] extends number ? K : never }[keyof Parada3D]) =>
      mezclar(A[c], B[c], k);

    // Al abrir la página todavía es noche cerrada; la primera luz llega sola.
    const llegada = 1 - Math.pow(1 - entrada, 3);
    const hora = de('hora') - 0.25 * (1 - llegada);
    const amb = ambienteEn(hora);
    U.uCenit.value.set(...amb.cenit);
    U.uMedio.value.set(...amb.medio);
    U.uHoriz.value.set(...amb.horizonte);
    U.uNiebla.value.set(...amb.niebla);
    U.uSolColor.value.set(...amb.sol);
    U.uVerde.value.set(...amb.verde);
    U.uSombra.value.set(...amb.sombra);
    U.uSol.value = amb.fuerzaSol;
    U.uHalo.value = amb.halo;
    U.uNoche.value = amb.noche;
    U.uDensidad.value = amb.densidad;
    const az = (de('rumboSol') * Math.PI) / 180;
    const el = (amb.altoSol * Math.PI) / 180;
    U.uSolDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
    U.uBajada.value = de('bajada');
    U.uAltoNiebla.value = mezclar(-34, -20, de('bajada'));
    U.uNubes.value = de('nubes');
    U.uAves.value = suavizar(Math.min(1, Math.max(0, (hora - 0.36) * 8))) * (hora < 0.9 ? 1 : 0);
    const encendido = Math.min(1, Math.max(0, (entrada - 0.1) * 9));
    U.uFarolas.value = encendido * mezclar(0.16, 1, Math.min(1, amb.noche * 1.3));

    // Al frenar se detiene todo: la mula, las nubes, los árboles y las aves. Parqueada y
    // sin que nadie toque nada, el viento también descansa y la escena deja de dibujar.
    parqueada = fin === 1 ? parqueada + dt : 0;
    ocio = fin === 1 ? ocio + dt : 0;
    const anda = !parado && abierta && ocio < 25;
    marcha += ((anda ? 1 : 0) - marcha) * (1 - Math.exp(-dt * 1.6));
    if (!anda && marcha < 0.002) marcha = 0;
    tiempo += dt * marcha;
    // De Guaduas a Honda coge impulso y llega frenando.
    const rapidez = (de('velocidad') + 12 * Math.sin(Math.PI * fin)) * marcha;
    const avance = rapidez * dt;
    // Al frenar la trompa se clava; al detenerse, la cabina rebota y se asienta.
    const jalon = Math.min(Math.max((rapidez - antes) / dt, -12), 12);
    antes = rapidez;
    cabeceo.v += (0.15 * jalon - 60 * cabeceo.x - 5 * cabeceo.v) * dt;
    cabeceo.x += cabeceo.v * dt;
    U.uS.value += avance;
    if (U.uS.value > 40000) U.uS.value -= 38000;
    U.uTiempo.value = tiempo;
    const s = U.uS.value;
    U.uOrigen.value.set(caminoZ(s), caminoY(s));

    estado.vidrio = de('vidrio');
    estado.separadas = de('separadas');
    const giro = giroEn(s);
    mula.raiz.position.set(0, 0, CARRIL);
    mula.raiz.rotation.set(0, giro, pendienteEn(s), 'YZX');
    U.uGiroMula.value.set(Math.cos(giro), Math.sin(giro));
    const rueda = marcha * limitar((1 - fin) * 8);
    const vibra = rueda * (Math.sin(tiempo * 11) * 0.006 + Math.sin(tiempo * 4.3) * 0.012);
    mula.cuerpo.position.y = vibra + estado.separadas * 3.1;
    mula.cuerpo.rotation.x = rueda * Math.sin(tiempo * 1.7) * 0.004;
    U.uCuerpo.value = mula.cuerpo.position.y;
    // La valla gira cuando la cámara ya casi llegó, y nunca tan rápido que no se alcance a ver.
    const metaValla = enLlegada ? limitar((p - i - LLEGA + 0.2) / 0.2) : 0;
    valla = quieto ? metaValla : valla + Math.min(Math.max(metaValla - valla, -dt / 1.1), dt / 1.1);
    mula.actualizar({
      dt, avance, tiempo, documento, llanta, valla,
      cabeceo: cabeceo.x,
      estacionarias: limitar((fin - 0.9) * 10),
      guino: quieto ? 1 : guino(parqueada),
      vidrio: estado.vidrio, separadas: estado.separadas,
      // Las luces rojas solo cuentan algo mientras se ve la bitácora.
      rotoDesde: Math.abs(p - 2) < 0.6 ? roto : -1,
    });

    // En pantallas angostas se pasa a las tomas verticales, sin salto.
    const proporcion = ancho / alto;
    // La última toma se escoge con la misma regla del CSS: cabe la lámina entera o un pedazo.
    const angosta = ancho < 900 || proporcion <= 1 ? 1 : 0;
    const vertical = mezclar(suavizar(limitar((1.12 - proporcion) / 0.3)), angosta, fin);
    const a = mezclaTomas(A.ancho, B.ancho, k);
    const d1 = desde.clone();
    const h1 = hacia.clone();
    const b = mezclaTomas(A.alto, B.alto, k);
    desde.lerpVectors(d1, desde, vertical);
    hacia.lerpVectors(h1, hacia, vertical);
    // Entre horizontal y panorámica, retrocede lo justo para que la mula quepa.
    const falta = mezclar(Math.max(1, mezclar(1.62 / proporcion, 0.47 / proporcion, vertical)), 1, fin);
    desde.sub(hacia).multiplyScalar(Math.pow(falta, 0.8)).add(hacia);

    // En celular no caben todos los papeles ni las llantas: la cámara va a lo que se elija.
    const alPapel = (documento - 2) * 2.35 * estado.vidrio;
    const aLaLlanta = (mula.largoLlanta(llanta) - mula.largoLlanta(LLANTA_INICIAL)) * 0.8 * estado.separadas;
    paneo += ((alPapel + aLaLlanta) * vertical - paneo) * (1 - Math.exp(-dt * 4));
    desde.x += paneo;
    hacia.x += paneo;

    // Al llegar, la cámara queda amarrada a la mula: se parquee donde se parquee, se ve de lado.
    const amarre = new Quaternion().slerp(mula.raiz.quaternion, fin);
    for (const q of [desde, hacia]) q.sub(mula.raiz.position).applyQuaternion(amarre).add(mula.raiz.position);
    camara.up.set(0, 1, 0).applyQuaternion(amarre);

    if (abierta) ratonSuave.lerp(raton, 1 - Math.exp(-dt * 2.6));
    desde.x += ratonSuave.x * mezclar(1.1, 0.4, fin * vertical);
    desde.y = Math.max(1.2, desde.y - ratonSuave.y * 0.5);
    desde.multiplyScalar(1 + 0.16 * (1 - llegada));
    camara.position.copy(desde);
    camara.lookAt(hacia);
    camara.fov = mezclar(a.angulo, b.angulo, vertical);
    camara.aspect = proporcion;
    const cx = mezclar(a.cx, b.cx, vertical);
    const cy = mezclar(a.cy, b.cy, vertical);
    camara.setViewOffset(ancho, alto, -cx * ancho, cy * alto, ancho, alto);
    camara.updateProjectionMatrix();
    camara.updateMatrixWorld();
    render.render(escena, camara);
    mundo.alCuadro?.();
  }

  // Si el equipo no da, se baja la resolución antes que la fluidez.
  let lentos = 0;
  let cuenta = 0;
  const vigilar = (dt: number) => {
    cuenta++;
    if (dt > 0.026) lentos++;
    if (cuenta < 50) return;
    if (lentos > 28 && px > 0.7) {
      px = Math.max(0.7, px * 0.8);
      medir();
    }
    cuenta = 0;
    lentos = 0;
  };

  let anterior = performance.now();
  let id = 0;
  const bucle = (t: number) => {
    id = requestAnimationFrame(bucle);
    const real = (t - anterior) / 1000;
    anterior = t;
    if (real <= 0) return;
    if (marcha > 0 || p !== meta || (abierta && entrada < 1)) despertar();
    if (despierto <= 0) return;
    if (real < 0.25) vigilar(real);
    const dt = Math.min(real, 0.05);
    despierto -= dt;
    cuadro(dt);
  };
  const visible = () => {
    cancelAnimationFrame(id);
    if (!document.hidden) {
      despertar();
      anterior = performance.now();
      id = requestAnimationFrame(bucle);
    }
  };

  const rayo = new Raycaster();
  const punto = new Vector2();
  function buscar(ev: { clientX: number; clientY: number }) {
    const r = lienzo.getBoundingClientRect();
    punto.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(punto, camara);
    if (estado.vidrio > 0.6) {
      const h = rayo.intersectObjects(mula.hojas, false)[0];
      if (h) return { documento: h.object.userData.documento as number };
    }
    if (estado.separadas > 0.6) {
      mula.llantas.computeBoundingSphere();
      const h = rayo.intersectObject(mula.llantas, false)[0];
      if (h?.instanceId !== undefined) return { llanta: h.instanceId };
    }
    return null;
  }
  const mover = (ev: PointerEvent) => {
    if (!quieto && ev.pointerType === 'mouse') {
      raton.set((ev.clientX / window.innerWidth) * 2 - 1, (ev.clientY / window.innerHeight) * 2 - 1);
      ocio = 0;
      despertar();
    }
    if (ev.target === lienzo && ev.pointerType === 'mouse') lienzo.style.cursor = buscar(ev) ? 'pointer' : '';
  };
  const tocar = (ev: MouseEvent) => {
    const h = buscar(ev);
    if (h) mundo.alTocar?.(h);
  };
  window.addEventListener('resize', medir);
  window.addEventListener('pointermove', mover, { passive: true });
  lienzo.addEventListener('click', tocar);
  document.addEventListener('visibilitychange', visible);
  lienzo.addEventListener('webglcontextrestored', despertar);

  const mundo: Mundo = {
    abrir() {
      abierta = true;
      despertar();
    },
    irA(n, deUna) {
      meta = Math.min(Math.max(n, 0), PARADAS_3D.length - 1);
      if (deUna) p = meta;
      ocio = 0;
      despertar();
    },
    elegirDocumento(i) {
      documento = i;
      despertar();
    },
    elegirLlanta(i) {
      llanta = i;
      despertar();
    },
    romperDesde(i) {
      roto = i;
      despertar();
    },
    detener(si) {
      parado = si;
      despertar();
    },
    ancla() {
      const enPapeles = estado.vidrio > 0.5;
      if (!enPapeles && estado.separadas <= 0.5) return null;
      if (enPapeles) {
        mula.lugarHoja(documento, tmp);
        tmp.y += 1.35;
      } else {
        mula.lugarLlanta(llanta, estado.separadas, tmp).applyMatrix4(mula.raiz.matrixWorld);
        tmp.y += 0.72;
      }
      tmp.project(camara);
      return {
        x: ((tmp.x + 1) / 2) * ancho,
        y: ((1 - tmp.y) / 2) * alto,
        de: enPapeles ? 'documento' : 'llanta',
        fuerza: Math.min(1, ((enPapeles ? estado.vidrio : estado.separadas) - 0.5) * 2.2),
      };
    },
    valla() {
      const toma = PARADAS_3D.at(-1)![ancho < 900 || ancho <= alto ? 'alto' : 'ancho'];
      const escala = alto / altoVisible(toma);
      const { x, y, w, h } = mula.lamina(toma.hacia[0], ancho / escala);
      const esquinas = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([i, j]) => {
        mula.enLamina(x + (i * w) / 2, y + (j * h) / 2, tmp).project(camara);
        return [((tmp.x + 1) / 2) * ancho, ((1 - tmp.y) / 2) * alto] as const;
      });
      const reposo = {
        x: ancho * (0.5 + toma.corrida[0]) + (x - w / 2 - toma.hacia[0]) * escala,
        y: alto * (0.5 - toma.corrida[1]) - (y + h / 2 - toma.hacia[1]) * escala,
        ancho: w * escala,
        alto: h * escala,
      };
      return { esquinas, reposo, fuerza: valla };
    },
    alTocar: null,
    alCuadro: null,
    destruir() {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', medir);
      window.removeEventListener('pointermove', mover);
      document.removeEventListener('visibilitychange', visible);
      render.dispose();
    },
  };

  // Compilar los programas es lo que más demora; se espera sin congelar la página.
  await render.compileAsync(escena, camara);
  alAvanzar(0.92);
  await respirar();
  cuadro(1 / 60);
  alAvanzar(1);
  visible();
  return mundo;
}
