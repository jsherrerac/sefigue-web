import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type IUniform,
  LatheGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DOCUMENTOS } from '../datos/documentos';
import { POSICIONES } from '../datos/llantas';
import { costado, lamina, LAMINAS } from './costado';
import { COMUN_GLSL, LUZ_GLSL } from './glsl';
import { aRgb, type Rgb } from './paleta';
import { hoja } from './papel';

type Uniformes = Record<string, IUniform>;
type Xyz = readonly [number, number, number];

const AMARILLO = aRgb('#f6b52c');
const BLANCO = aRgb('#eef1f4');
const CROMO = aRgb('#dfe5ea');
const NEGRO = aRgb('#1a1d26');
const VIDRIO = aRgb('#0f1a2c');
const ROJO = aRgb('#d3202f');
const LUZ = aRgb('#fff0cf');
const AMBAR = aRgb('#ffab2e');

/** Acabados: brillo, metal, emisión. */
const PINTURA: Xyz = [0.9, 0.0, 0];
const MATE: Xyz = [0.15, 0, 0];
const METAL: Xyz = [1, 0.82, 0];
const CRISTAL: Xyz = [1.6, 0.35, 0];
const PRENDIDA: Xyz = [0.4, 0, 1];

function vestir(geo: BufferGeometry, color: Rgb, acabado: Xyz) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position!.count;
  const c = new Float32Array(n * 3);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c.set(color, i * 3);
    a.set(acabado, i * 3);
  }
  g.setAttribute('aColor', new BufferAttribute(c, 3));
  g.setAttribute('aAcabado', new BufferAttribute(a, 3));
  return g;
}

const caja = (medidas: Xyz, centro: Xyz, color: Rgb, acabado: Xyz, radio = 0.04) =>
  vestir(
    new RoundedBoxGeometry(...medidas, 2, Math.min(radio, Math.min(...medidas) * 0.49)).translate(...centro),
    color,
    acabado,
  );

const tubo = (radio: number, largo: number, eje: 'x' | 'y' | 'z', centro: Xyz, color: Rgb, acabado: Xyz, lados = 14) => {
  const g = new CylinderGeometry(radio, radio, largo, lados);
  if (eje === 'x') g.rotateZ(Math.PI / 2);
  if (eje === 'z') g.rotateX(Math.PI / 2);
  return vestir(g.translate(...centro), color, acabado);
};

/** Perfil visto de lado (x adelante, y arriba), con el ancho dado y bordes suaves. */
function perfil(puntos: ReadonlyArray<readonly [number, number]>, ancho: number, bisel: number, color: Rgb, acabado: Xyz, z = 0) {
  const s = new Shape(puntos.map(([x, y]) => new Vector2(x, y)));
  const g = new ExtrudeGeometry(s, {
    depth: ancho - bisel * 2,
    bevelEnabled: bisel > 0,
    bevelSize: bisel,
    bevelThickness: bisel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  return vestir(g.translate(0, 0, -(ancho - bisel * 2) / 2 + z), color, acabado);
}

const FRAGMENTO_PINTURA = /* glsl */ `
  ${COMUN_GLSL} ${LUZ_GLSL}
  varying vec3 vP, vN, vColor, vAcabado;
  varying float vSel;
  uniform float uAlfa;
  #ifdef CON_MAPA
    uniform sampler2D uMapa, uReverso;
    uniform float uValla;
    varying vec2 vUv;
  #endif
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vP);
    if (dot(n, v) < 0.0) n = -n;
    vec3 tinta = vColor;
    float alfa = uAlfa;
    #ifdef CON_MAPA
      // Valla de láminas: cada una da media vuelta cuando le llega la ola y muestra su otra cara.
      const float LAMINAS = ${LAMINAS.toFixed(1)};
      float cual = floor(vUv.x * LAMINAS);
      float vuelta = smoothstep(0.0, 1.0, uValla * 1.6 - cual / LAMINAS * 0.6) * 3.14159265;
      float ancha = max(abs(cos(vuelta)), 0.02);
      float lugar = (vUv.x * LAMINAS - cual - 0.5) / ancha;
      vec2 donde = vec2((cual + 0.5 + lugar) / LAMINAS, vUv.y);
      tinta = vuelta < 1.5707963 ? texture2D(uMapa, donde).rgb : texture2D(uReverso, donde).rgb;
      tinta *= mix(0.58, 1.0, ancha) * (abs(lugar) > 0.5 ? 0.3 : 1.0);
    #endif
    float brillo = vAcabado.x, metal = vAcabado.y, emite = vAcabado.z;
    float sol = max(dot(n, uSolDir), 0.0) * uSol;
    vec3 amb = mix(uSombra * 1.25, mix(uMedio, uCenit, 0.35) * 1.05, n.y * 0.5 + 0.5);
    // La claridad del horizonte pega de lado: es lo que recorta la mula de noche.
    amb += uHoriz * pow(max(dot(normalize(vec3(n.x, 0.12, n.z)), normalize(vec3(uSolDir.x, 0.0, uSolDir.z))) * 0.5 + 0.5, 0.0), 2.0) * 0.55;
    amb += uNiebla * 0.16;
    // La pintura guarda su color aunque la luz sea azul.
    amb = mix(amb, vec3(dot(amb, vec3(0.3, 0.5, 0.2))), 0.5) + 0.27 * uNoche;
    vec3 c = tinta * (amb * 0.86 + uSolColor * sol * 0.95) * (1.0 - metal);
    vec3 r = reflect(-v, n);
    vec3 suelo = mix(uSombra * 0.55, uHoriz * 0.45, 0.25 + 0.2 * uSol);
    vec3 espejo = mix(suelo, cielo(vec3(r.x, max(r.y, 0.0), r.z)), smoothstep(-0.08, 0.06, r.y));
    float fres = 0.045 + 0.955 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    c += espejo * mix(vec3(fres * brillo), tinta * 0.92, metal);
    c += uSolColor * pow(max(dot(r, uSolDir), 0.0), 60.0) * uSol * brillo * 0.8;
    c = mix(c, tinta * (1.0 + 0.6 * uNoche), emite * mix(0.35, 1.0, uFarolas));
    c = mix(c, vec3(1.0, 0.70, 0.18), vSel * (0.35 + 0.35 * fres));
    #ifdef CON_MAPA
      alfa = mix(0.05 + 0.4 * fres, 1.0, uAlfa);
      c = mix(mix(uNiebla, vec3(1.0), 0.3), c, smoothstep(0.0, 0.7, uAlfa));
    #endif
    gl_FragColor = vec4(conNiebla(c, vP), alfa);
  }`;

const VERTICE_PINTURA = /* glsl */ `
  attribute vec3 aColor, aAcabado;
  #ifdef USE_INSTANCING
    attribute float aSel;
  #endif
  varying vec3 vP, vN, vColor, vAcabado;
  varying float vSel;
  #ifdef CON_MAPA
    varying vec2 vUv;
  #endif
  void main() {
    mat4 m = modelMatrix;
    vSel = 0.0;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      vSel = aSel;
    #endif
    #ifdef CON_MAPA
      vUv = uv;
    #endif
    vec4 p = m * vec4(position, 1.0);
    vP = p.xyz;
    vN = mat3(m) * normal;
    vColor = aColor;
    vAcabado = aAcabado;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

function pintura(U: Uniformes, extra: Uniformes = {}, opciones: Partial<ShaderMaterial> = {}) {
  return new ShaderMaterial({
    uniforms: { ...U, uAlfa: { value: 1 }, ...extra },
    vertexShader: VERTICE_PINTURA,
    fragmentShader: FRAGMENTO_PINTURA,
    ...opciones,
  });
}

function guardabarros(z: number) {
  const s = new Shape();
  const [cx, cy] = [7.3, 0.62];
  s.absarc(cx, cy, 0.86, Math.PI * 0.03, Math.PI * 0.94, false);
  s.absarc(cx, cy, 0.7, Math.PI * 0.94, Math.PI * 0.03, true);
  const g = new ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 14 });
  return vestir(g.translate(0, 0, z - 0.23), AMARILLO, PINTURA);
}

function cabezote() {
  const p: BufferGeometry[] = [];
  // Cabina con camarote y deflector.
  p.push(
    perfil(
      [
        [3.36, 1.2], [6.02, 1.2], [6.02, 2.2], [5.6, 3.02], [5.28, 3.18], [4.5, 3.86], [4.1, 3.98], [3.36, 3.98],
      ],
      2.24, 0.07, AMARILLO, PINTURA,
    ),
  );
  // Capó.
  p.push(perfil([[5.95, 1.2], [8.34, 1.12], [8.42, 1.86], [8.24, 2.0], [5.95, 2.26]], 1.42, 0.09, AMARILLO, PINTURA));
  p.push(guardabarros(1.0), guardabarros(-1.0));
  // Panorámico y visera.
  const cristal = new PlaneGeometry(1.86, 0.8);
  cristal.rotateY(Math.PI / 2).rotateZ(Math.atan2(0.42, 0.82)).translate(5.86, 2.64, 0);
  p.push(vestir(cristal, VIDRIO, CRISTAL));
  p.push(caja([0.42, 0.05, 2.14], [5.72, 3.14, 0], AMARILLO, PINTURA, 0.02));
  p.push(caja([0.03, 0.8, 0.05], [5.88, 2.64, 0], NEGRO, MATE, 0.01));
  for (const s of [-1, 1]) {
    // Puerta, ventana y camarote.
    p.push(perfil([[4.98, 2.24], [5.8, 2.24], [5.5, 2.86], [4.98, 2.92]], 0.03, 0, VIDRIO, CRISTAL, s * 1.13));
    p.push(caja([0.62, 0.44, 0.03], [4.12, 2.72, s * 1.125], VIDRIO, CRISTAL, 0.01));
    p.push(caja([0.02, 1.75, 0.02], [4.86, 2.12, s * 1.122], NEGRO, MATE, 0.005));
    p.push(caja([0.02, 1.0, 0.02], [5.92, 1.75, s * 1.122], NEGRO, MATE, 0.005));
    p.push(caja([0.18, 0.05, 0.05], [5.06, 2.06, s * 1.14], CROMO, METAL, 0.02));
    // Franja de color a lo largo del camarote.
    p.push(caja([2.5, 0.09, 0.015], [4.68, 1.62, s * 1.124], BLANCO, PINTURA, 0.005));
    // Tanque, estribo y exosto.
    p.push(tubo(0.33, 1.75, 'x', [4.7, 0.86, s * 0.94], CROMO, METAL, 20));
    p.push(caja([0.06, 0.7, 0.7], [4.2, 0.86, s * 0.94], NEGRO, MATE));
    p.push(caja([0.06, 0.7, 0.7], [5.2, 0.86, s * 0.94], NEGRO, MATE));
    p.push(caja([0.62, 0.08, 0.36], [6.0, 0.62, s * 1.0], CROMO, METAL, 0.02));
    p.push(tubo(0.085, 2.9, 'y', [3.16, 2.92, s * 0.98], CROMO, METAL));
    p.push(tubo(0.12, 1.15, 'y', [3.16, 2.25, s * 0.98], CROMO, METAL));
    // Espejos.
    p.push(tubo(0.018, 0.42, 'z', [5.86, 2.78, s * 1.3], NEGRO, MATE, 6));
    p.push(tubo(0.018, 0.42, 'z', [5.86, 2.3, s * 1.3], NEGRO, MATE, 6));
    p.push(caja([0.08, 0.66, 0.24], [5.86, 2.54, s * 1.5], CROMO, METAL, 0.03));
    // Farolas y direccionales.
    p.push(caja([0.12, 0.27, 0.42], [8.18, 1.38, s * 0.98], CROMO, METAL, 0.04));
    p.push(caja([0.06, 0.19, 0.33], [8.24, 1.38, s * 0.98], LUZ, PRENDIDA, 0.03));
    p.push(caja([0.16, 0.08, 0.05], [7.9, 1.5, s * 1.25], AMBAR, PRENDIDA, 0.02));
    // Cornetas de aire.
    p.push(tubo(0.045, 0.62, 'x', [4.95, 3.62, s * 0.34], CROMO, METAL));
    p.push(caja([0.72, 0.05, 0.5], [1.68, 1.2, s * 0.93], NEGRO, MATE, 0.02));
    p.push(caja([0.03, 0.62, 0.52], [0.22, 0.72, s * 0.93], NEGRO, MATE, 0.01));
    p.push(caja([8.2, 0.24, 0.1], [4.1, 0.92, s * 0.4], NEGRO, MATE, 0.02));
  }
  // Trompa: parrilla cromada con ranuras y bómper.
  p.push(caja([0.12, 1.0, 1.12], [8.42, 1.44, 0], CROMO, METAL, 0.05));
  for (let i = 0; i < 7; i++) p.push(caja([0.04, 0.045, 0.94], [8.48, 1.06 + i * 0.125, 0], NEGRO, MATE, 0.01));
  p.push(caja([0.24, 0.42, 2.42], [8.52, 0.68, 0], CROMO, METAL, 0.09));
  p.push(caja([0.05, 0.11, 0.62], [8.65, 0.68, 0], NEGRO, MATE, 0.01));
  for (let i = 0; i < 5; i++) p.push(caja([0.1, 0.07, 0.15], [5.3, 3.24, -0.8 + i * 0.4], AMBAR, PRENDIDA, 0.02));
  // Quinta rueda y ejes.
  p.push(tubo(0.52, 0.12, 'y', [1.7, 1.18, 0], NEGRO, MATE));
  for (const x of [7.3, 2.3, 1.02]) p.push(tubo(0.09, 1.7, 'z', [x, 0.52, 0], NEGRO, MATE, 8));
  return p;
}

/** Donde el tráiler se apoya en el cabezote. */
const QUINTA = [1.7, 1.18] as const;
const TRAILER = { atras: -9.5, frente: 2.72, piso: 1.34, techo: 4.06, z: 1.25 };

function trailer() {
  const { atras, frente, piso, techo, z } = TRAILER;
  const largo = frente - atras;
  const cx = (frente + atras) / 2;
  const p: BufferGeometry[] = [];
  p.push(caja([largo, 0.16, z * 2], [cx, piso - 0.02, 0], aRgb('#8d949e'), [0.5, 0.4, 0], 0.03));
  p.push(caja([largo, 0.09, z * 2], [cx, techo, 0], BLANCO, PINTURA, 0.03));
  p.push(caja([0.07, techo - piso, z * 2 - 0.04], [frente - 0.03, (techo + piso) / 2, 0], BLANCO, PINTURA, 0.02));
  p.push(caja([0.07, techo - piso, z * 2 - 0.04], [atras + 0.03, (techo + piso) / 2, 0], BLANCO, PINTURA, 0.02));
  p.push(caja([largo - 0.1, techo - piso, 0.04], [cx, (techo + piso) / 2, -z + 0.03], BLANCO, PINTURA, 0.01));
  for (const s of [-1, 1]) {
    // Marcos que quedan cuando el costado se vuelve de vidrio.
    p.push(caja([0.1, techo - piso, 0.09], [atras + 0.04, (techo + piso) / 2, s * (z - 0.02)], CROMO, METAL, 0.02));
    p.push(caja([0.1, techo - piso, 0.09], [frente - 0.04, (techo + piso) / 2, s * (z - 0.02)], CROMO, METAL, 0.02));
    p.push(caja([largo, 0.1, 0.09], [cx, techo - 0.03, s * (z - 0.02)], CROMO, METAL, 0.02));
    // Cinta reflectiva roja y blanca en el borde de abajo.
    const n = 20;
    for (let i = 0; i < n; i++)
      p.push(
        caja([largo / n - 0.02, 0.07, 0.012], [atras + (i + 0.5) * (largo / n), piso + 0.0, s * (z + 0.008)], i % 2 ? BLANCO : ROJO, [0.6, 0, 0.32], 0.004),
      );
    p.push(caja([3.9, 0.2, 0.1], [-6.9, 1.02, s * 0.42], NEGRO, MATE, 0.02));
    p.push(caja([0.12, 0.95, 0.12], [-0.6, 0.78, s * 0.72], aRgb('#59606c'), MATE, 0.02));
    p.push(caja([0.24, 0.05, 0.24], [-0.6, 0.3, s * 0.72], aRgb('#59606c'), MATE, 0.02));
    // Baranda de protección lateral.
    for (const y of [0.62, 0.9]) p.push(caja([3.5, 0.07, 0.04], [-2.9, y, s * 1.16], aRgb('#aab1ba'), [0.6, 0.4, 0], 0.01));
    for (const x of [-4.4, -2.9, -1.4]) p.push(caja([0.06, 0.62, 0.05], [x, 0.98, s * 1.13], aRgb('#8d949e'), MATE, 0.01));
    p.push(caja([0.03, 0.6, 0.56], [-9.05, 0.72, s * 0.93], NEGRO, MATE, 0.01));
    p.push(caja([0.05, 0.13, 0.36], [atras - 0.02, piso - 0.16, s * 0.95], ROJO, PRENDIDA, 0.02));
    // Varillas de las puertas de atrás.
    for (const zz of [0.3, 0.85]) p.push(tubo(0.022, 2.5, 'y', [atras - 0.03, 2.7, s * zz], CROMO, METAL, 6));
  }
  p.push(caja([0.02, 2.6, 0.02], [atras - 0.01, 2.7, 0], NEGRO, MATE, 0.005));
  p.push(caja([0.09, 0.13, 2.3], [atras + 0.05, 0.62, 0], aRgb('#c9ced5'), [0.6, 0.4, 0], 0.02));
  for (let i = 0; i < 9; i++)
    p.push(caja([0.012, 0.075, 0.24], [atras - 0.012, piso + 0.02, -1.0 + i * 0.25], i % 2 ? BLANCO : ROJO, [0.6, 0, 0.32], 0.004));
  for (const x of [-5.6, -6.9, -8.2]) p.push(tubo(0.09, 1.7, 'z', [x, 0.52, 0], NEGRO, MATE, 8));
  return p;
}

const VERTICE_LUZ = /* glsl */ `
  uniform float uPx, uFarolas, uNoche, uGuino, uEstacion;
  uniform vec3 uEslabon[5];
  attribute vec3 aColor;
  attribute vec2 aLuz; // tamaño, grupo: 0 farola, 1 ámbar, 2 cola, 3 a 7 eslabones
  varying vec4 vC;
  varying float vAmbar;
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * (aLuz.y < 0.5 ? vec3(1, 0, 0) : aLuz.y > 1.5 && aLuz.y < 2.5 ? vec3(-1, 0, 0) : vec3(0.0)) + vec3(1e-5));
    vec3 v = normalize(cameraPosition - p.xyz);
    float frente = aLuz.y < 0.5 || (aLuz.y > 1.5 && aLuz.y < 2.5) ? smoothstep(-0.35, 0.9, dot(n, v)) : 1.0;
    vec3 c = aColor;
    float k = uFarolas;
    if (aLuz.y > 2.5) {
      int i = int(aLuz.y - 2.5);
      c = i == 0 ? uEslabon[0] : i == 1 ? uEslabon[1] : i == 2 ? uEslabon[2] : i == 3 ? uEslabon[3] : uEslabon[4];
      k = 1.0;
    }
    // Estacionarias: parqueada, las luces de lado prenden y apagan juntas.
    float guino = step(2.5, aLuz.y) * uEstacion;
    k = mix(k, 0.12 + 1.3 * uGuino, guino);
    vC = vec4(c, k * frente * mix(0.45, 1.0, max(uNoche, step(2.5, aLuz.y))));
    gl_Position = projectionMatrix * viewMatrix * p;
    vAmbar = guino;
    gl_PointSize = uPx * mix(620.0 * aLuz.x / gl_Position.w, min(1500.0 / gl_Position.w, 130.0), guino);
  }`;

const RADIO = 0.52;
const EJES_X = [7.3, 2.3, 1.02, -5.6, -6.9, -8.2];

/** Centro de cada llanta montada; z crece hacia el lado derecho. */
export const LLANTAS_3D = POSICIONES.map((q) => {
  const s = q.lado === 'derecho' ? 1 : -1;
  const z = q.grupo === 'direccional' ? 1.0 : q.adentro ? 0.74 : 1.08;
  return { x: EJES_X[q.eje]!, z: s * z, lado: s, afuera: !q.adentro };
});

function llanta() {
  const h = 0.15;
  const pts = [
    [0.3, -h * 0.92], [0.4, -h], [0.47, -h * 0.96], [0.507, -h * 0.78], [RADIO, -h * 0.55],
    [RADIO, -h * 0.3], [0.503, -h * 0.27], [0.503, -h * 0.2], [RADIO, -h * 0.17],
    [RADIO, h * 0.17], [0.503, h * 0.2], [0.503, h * 0.27], [RADIO, h * 0.3],
    [RADIO, h * 0.55], [0.507, h * 0.78], [0.47, h * 0.96], [0.4, h], [0.3, h * 0.92],
  ].map(([r, y]) => new Vector2(r, y));
  const p = [vestir(new LatheGeometry(pts, 30).rotateX(Math.PI / 2), aRgb('#23252e'), [0.3, 0, 0])];
  // Tacos en el hombro, para que se note que gira.
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = new RoundedBoxGeometry(0.05, 0.026, 0.05, 1, 0.006);
      g.translate(0, 0.508, s * h * 0.78).rotateZ(a);
      p.push(vestir(g, aRgb('#1b1d25'), MATE));
    }
  }
  return mergeGeometries(p)!;
}
function rin() {
  const pts = [
    [0.02, 0.05], [0.12, 0.05], [0.13, 0.015], [0.2, 0.0], [0.255, 0.05], [0.285, 0.13], [0.31, 0.142], [0.312, 0.12],
  ].map(([r, y]) => new Vector2(r, y));
  const p: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    p.push(vestir(new LatheGeometry(pts, 28).rotateX((s * Math.PI) / 2), CROMO, METAL));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      p.push(tubo(0.014, 0.05, 'z', [Math.cos(a) * 0.165, Math.sin(a) * 0.165, s * 0.03], CROMO, METAL, 6));
      if (i % 2) p.push(tubo(0.032, 0.012, 'z', [Math.cos(a) * 0.232, Math.sin(a) * 0.232, s * 0.034], NEGRO, MATE, 10));
    }
  }
  return mergeGeometries(p)!;
}

export class Mula {
  readonly raiz = new Group();
  /** Todo lo que se levanta cuando se separan las llantas. */
  readonly cuerpo = new Group();
  readonly hojas: Mesh[] = [];
  readonly llantas: InstancedMesh;

  private readonly rines: InstancedMesh;
  private readonly aSel = new InstancedBufferAttribute(new Float32Array(POSICIONES.length), 1);
  private readonly selLlanta = new Float32Array(POSICIONES.length);
  private readonly selHoja = new Float32Array(DOCUMENTOS.length);
  private readonly panel: ShaderMaterial;
  private readonly costado: Mesh;
  private readonly cabina = new Group();
  private readonly uGuino = { value: 0 };
  private readonly uEstacion = { value: 0 };
  private readonly eslabones: Vector3[];
  private readonly haces: ShaderMaterial;
  private rodado = 0;

  constructor(U: Uniformes) {
    const acabado = pintura(U);
    const remolque = new Mesh(mergeGeometries(trailer())!, acabado);
    // El cabezote cabecea sobre la quinta rueda cuando frena.
    const cabezal = new Mesh(mergeGeometries(cabezote())!, acabado);
    cabezal.position.set(-QUINTA[0], -QUINTA[1], 0);
    this.cabina.position.set(...QUINTA, 0);
    this.cabina.add(cabezal);

    const { atras, frente, piso, techo, z } = TRAILER;
    const costadoGeo = new PlaneGeometry(frente - atras - 0.14, techo - piso - 0.14);
    const n = costadoGeo.attributes.position!.count;
    costadoGeo.setAttribute('aColor', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    costadoGeo.setAttribute(
      'aAcabado',
      new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [0.8, 0, 0]).flat()), 3),
    );
    this.panel = pintura(
      U,
      { uMapa: { value: costado() }, uReverso: { value: lamina() }, uValla: { value: 0 } },
      { defines: { CON_MAPA: '' }, transparent: true },
    );
    this.costado = new Mesh(costadoGeo, this.panel);
    this.costado.position.set((frente + atras) / 2, (techo + piso) / 2 + 0.04, z);
    this.costado.renderOrder = 6;
    this.cuerpo.add(remolque, this.cabina, this.costado);

    DOCUMENTOS.forEach((_, i) => {
      const m = new Mesh(
        new PlaneGeometry(1.5, 2, 1, 6),
        new ShaderMaterial({
          uniforms: { ...U, uMapa: { value: hoja(i) }, uVer: { value: 0 }, uSel: { value: 0 }, uFase: { value: i * 1.7 } },
          side: DoubleSide,
          transparent: true,
          vertexShader: /* glsl */ `
            uniform float uTiempo, uFase, uSel;
            varying vec2 vUv;
            varying vec3 vP;
            void main() {
              vUv = uv;
              vec3 p = position;
              p.z += sin(uv.y * 3.0 + uTiempo * 1.4 + uFase) * 0.075 * (1.0 - uv.y) * (1.0 - 0.6 * uSel);
              vec4 q = modelMatrix * vec4(p, 1.0);
              vP = q.xyz;
              gl_Position = projectionMatrix * viewMatrix * q;
            }`,
          fragmentShader: /* glsl */ `
            ${COMUN_GLSL} ${LUZ_GLSL}
            uniform sampler2D uMapa;
            uniform float uVer, uSel;
            varying vec2 vUv;
            varying vec3 vP;
            void main() {
              vec3 t = texture2D(uMapa, gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y)).rgb;
              vec3 luz = mix(vec3(0.88, 0.88, 0.95), vec3(1.0), uSel);
              gl_FragColor = vec4(conNiebla(t * luz, vP), uVer);
            }`,
        }),
      );
      m.renderOrder = 4;
      m.userData.documento = i;
      this.hojas.push(m);
      this.cuerpo.add(m);
    });

    // Luces: destellos redondos que siempre miran a la cámara.
    const luces: Array<[Xyz, Rgb, number, number]> = [];
    for (const s of [-1, 1]) {
      luces.push([[8.35, 1.38, s * 0.98], LUZ, 2.6, 0]);
      luces.push([[atras - 0.1, piso - 0.16, s * 0.95], aRgb('#ff2a22'), 1.25, 2]);
      luces.push([[7.9, 1.5, s * 1.32], AMBAR, 0.5, 1]);
      luces.push([[atras, techo + 0.02, s * 1.15], aRgb('#ff3a28'), 0.55, 1]);
      luces.push([[frente, techo + 0.02, s * 1.15], AMBAR, 0.55, 1]);
    }
    for (let i = 0; i < 5; i++) luces.push([[5.38, 3.26, -0.8 + i * 0.4], AMBAR, 0.42, 1]);
    for (let i = 0; i < 5; i++) luces.push([[-8.9 + i * 2.7, piso - 0.13, z + 0.06], AMBAR, 1.9, 3 + i]);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(luces.flatMap(([p]) => [...p])), 3));
    g.setAttribute('aColor', new BufferAttribute(new Float32Array(luces.flatMap(([, c]) => [...c])), 3));
    g.setAttribute('aLuz', new BufferAttribute(new Float32Array(luces.flatMap(([, , t, k]) => [t, k])), 2));
    this.eslabones = Array.from({ length: 5 }, () => new Vector3(...AMBAR));
    const destellos = new Points(
      g,
      new ShaderMaterial({
        uniforms: { ...U, uEslabon: { value: this.eslabones }, uGuino: this.uGuino, uEstacion: this.uEstacion },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: VERTICE_LUZ,
        fragmentShader: /* glsl */ `
          varying vec4 vC;
          varying float vAmbar;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float nucleo = exp(-r * r * 38.0), halo = pow(max(1.0 - r, 0.0), 2.6);
            gl_FragColor = vec4((vC.rgb * halo * 0.55 + mix(vC.rgb, vec3(1.0), 0.6 - 0.5 * vAmbar) * nucleo) * vC.a, 1.0);
          }`,
      }),
    );
    destellos.frustumCulled = false;
    destellos.renderOrder = 8;

    // Haces de las farolas entre la niebla.
    const cono = new ConeGeometry(1.7, 24, 26, 1, true).rotateZ(Math.PI / 2).translate(12, 0, 0);
    this.haces = new ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        varying float vL, vF;
        void main() {
          vL = position.x / 24.0;
          vec4 p = modelMatrix * vec4(position, 1.0);
          vec3 eje = normalize(mat3(modelMatrix) * vec3(1, 0, 0));
          vec3 n = normalize(mat3(modelMatrix) * vec3(0.0, position.y, position.z) + 1e-5);
          vec3 v = normalize(cameraPosition - p.xyz);
          vec3 lado = normalize(v - eje * dot(v, eje));
          vF = pow(abs(dot(n, lado)), 1.8);
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uFarolas, uNoche;
        varying float vL, vF;
        void main() {
          float a = pow(1.0 - clamp(vL, 0.0, 1.0), 3.0) * vF * 0.30 * uFarolas * uNoche;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, 1.0);
        }`,
    });
    for (const s of [-1, 1]) {
      const h = new Mesh(cono, this.haces);
      h.position.set(8.35, 1.38, s * 0.98);
      h.rotation.z = -0.045;
      h.renderOrder = 7;
      this.cuerpo.add(h);
    }
    this.cuerpo.add(destellos);

    const mr = pintura(U);
    const gl = llanta();
    const gr = rin();
    gl.setAttribute('aSel', this.aSel);
    gr.setAttribute('aSel', this.aSel);
    this.llantas = new InstancedMesh(gl, mr, POSICIONES.length);
    this.rines = new InstancedMesh(gr, mr, POSICIONES.length);
    for (const m of [this.llantas, this.rines]) m.frustumCulled = false;
    this.raiz.add(this.cuerpo, this.llantas, this.rines);
  }

  /** Lugar de la llanta i con las llantas separadas en la proporción dada. */
  lugarLlanta(i: number, separadas: number, en = new Vector3()) {
    const l = LLANTAS_3D[i]!;
    const extra = l.lado * separadas * (l.afuera ? 1.75 : 0.75);
    return en.set(l.x, RADIO + this.selLlanta[i]! * 0.35 * separadas, l.z + extra);
  }

  largoLlanta(i: number) {
    return LLANTAS_3D[i]!.x;
  }

  /** El pedazo de lámina que se alcanza a ver con la cámara centrada en x, en metros. */
  lamina(centro: number, visible: number) {
    const { width, height } = (this.costado.geometry as PlaneGeometry).parameters;
    const { x, y } = this.costado.position;
    const w = Math.min(width, visible);
    const tope = (width - w) / 2;
    return { x: Math.min(Math.max(centro, x - tope), x + tope), y, w, h: height };
  }

  /** Un punto del plano de la lámina, en el mundo. */
  enLamina(x: number, y: number, en = new Vector3()) {
    return en.set(x, y, this.costado.position.z).applyMatrix4(this.cuerpo.matrixWorld);
  }

  lugarHoja(i: number, en = new Vector3()) {
    return this.hojas[i]!.getWorldPosition(en);
  }

  actualizar(e: {
    dt: number;
    avance: number;
    tiempo: number;
    vidrio: number;
    separadas: number;
    documento: number;
    llanta: number;
    rotoDesde: number;
    /** Cuánto ha girado la valla, cuánto cabecea la cabina y qué hacen las estacionarias. */
    valla: number;
    cabeceo: number;
    estacionarias: number;
    guino: number;
  }) {
    const suave = 1 - Math.exp(-e.dt * 7);
    this.rodado -= e.avance / RADIO;
    this.panel.uniforms.uAlfa!.value = 1 - e.vidrio;
    this.panel.uniforms.uValla!.value = e.valla;
    this.cabina.rotation.z = e.cabeceo;
    this.uEstacion.value = e.estacionarias;
    this.uGuino.value = e.guino;

    this.hojas.forEach((h, i) => {
      const meta = e.documento === i ? e.vidrio : 0;
      const s = (this.selHoja[i]! += (meta - this.selHoja[i]!) * suave);
      h.position.set(-8.05 + i * 2.35 - s * 0.3, 2.66 + s * 0.3 + Math.sin(e.tiempo * 1.1 + i * 1.3) * 0.03, -0.35 + s * 2.65);
      h.rotation.set(0, Math.sin(e.tiempo * 0.7 + i) * 0.05 * (1 - s) - s * 0.16, 0);
      h.scale.setScalar(1 + s * 0.12);
      const u = (h.material as ShaderMaterial).uniforms;
      u.uVer!.value = e.vidrio;
      u.uSel!.value = s;
      h.visible = e.vidrio > 0.01;
    });

    const mat = new Matrix4();
    const q = new Quaternion();
    const eje = new Vector3(0, 0, 1);
    const p = new Vector3();
    const uno = new Vector3(1, 1, 1);
    q.setFromAxisAngle(eje, this.rodado);
    for (let i = 0; i < POSICIONES.length; i++) {
      const meta = e.llanta === i ? e.separadas : 0;
      this.selLlanta[i]! += (meta - this.selLlanta[i]!) * suave;
      this.aSel.setX(i, this.selLlanta[i]!);
      mat.compose(this.lugarLlanta(i, e.separadas, p), q, uno.setScalar(1 + this.selLlanta[i]! * 0.14));
      this.llantas.setMatrixAt(i, mat);
      this.rines.setMatrixAt(i, mat);
    }
    this.aSel.needsUpdate = true;
    this.llantas.instanceMatrix.needsUpdate = true;
    this.rines.instanceMatrix.needsUpdate = true;

    this.eslabones.forEach((c, i) => {
      const roto = e.rotoDesde >= 0 && i >= e.rotoDesde;
      const [r, g, b] = roto ? [1, 0.08, 0.05] : AMBAR;
      c.x += (r! - c.x) * suave;
      c.y += (g! - c.y) * suave;
      c.z += (b! - c.z) * suave;
    });
  }
}
