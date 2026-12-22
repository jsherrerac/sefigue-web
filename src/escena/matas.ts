import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, type IUniform } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARBUSTO, FLOR, PIEDRA, plantas } from './plantas';

/** Azar que da lo mismo en cada visita, para poder comparar fotos. */
const azarDe = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function conPartes(pos: number[], normal: number[], parte: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('aParte', new BufferAttribute(new Float32Array(parte), 1));
  return g;
}

/** Una mata: ocho hojas de un triángulo que se abren, y tres flores en las puntas. */
function pasto() {
  const pos: number[] = [];
  const normal: number[] = [];
  const parte: number[] = [];
  const hojas = 8;
  for (let i = 0; i < hojas; i++) {
    const giro = (i / hojas) * Math.PI * 2 + azarDe(i) * 0.7;
    const [cx, cz] = [Math.cos(giro), Math.sin(giro)];
    const abre = 0.16 + azarDe(i + 20) * 0.38;
    const alto = 1 - abre * 0.55 - azarDe(i + 40) * 0.25;
    const ancho = 0.055 + azarDe(i + 60) * 0.03;
    const punta = [cx * (0.06 + abre), alto, cz * (0.06 + abre)] as const;
    pos.push(cx * 0.05 - cz * ancho, 0, cz * 0.05 + cx * ancho, cx * 0.05 + cz * ancho, 0, cz * 0.05 - cx * ancho, ...punta);
    parte.push(0, 0, 1);
    for (let j = 0; j < 3; j++) normal.push(cx * 0.45, 0.89, cz * 0.45);
    if (i % 3 === 0) {
      // Dos triángulos cruzados: de lejos es una flor, no un papelito.
      for (let j = 0; j < 6; j++) {
        const a = (j % 3) * 2.094 + (j > 2 ? 1.047 : 0);
        pos.push(punta[0] + Math.cos(a) * 0.075, punta[1] + 0.03 - Math.sin(a) * 0.05, punta[2] + Math.sin(a) * 0.06);
        normal.push(0, 1, 0);
        parte.push(FLOR);
      }
    }
  }
  return conPartes(pos, normal, parte);
}

/** Bola de caras planas, abollada. */
function piedra() {
  const g = new IcosahedronGeometry(0.5, 0);
  const p = g.attributes.position!;
  // Los vértices repetidos tienen que moverse juntos o la piedra se abre.
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.8 + 0.4 * azarDe(Math.round(x * 91 + y * 57 + z * 33));
    p.setXYZ(i, x * k, y * k + 0.12, z * k);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.setAttribute('aParte', new BufferAttribute(new Float32Array(p.count).fill(PIEDRA), 1));
  return g;
}

/** Helecho o platanillo: hojas anchas en dos ruedas, la de afuera más caída. */
function arbusto() {
  const pos: number[] = [];
  const normal: number[] = [];
  const parte: number[] = [];
  for (let i = 0; i < 15; i++) {
    const afuera = i < 9;
    const giro = afuera ? (i / 9) * Math.PI * 2 + azarDe(i + 80) * 0.5 : ((i - 9) / 6) * Math.PI * 2 + 0.4;
    const [cx, cz] = [Math.cos(giro), Math.sin(giro)];
    const largo = (afuera ? 0.95 : 0.6) * (0.8 + 0.4 * azarDe(i + 90));
    const alto = afuera ? 0.3 + 0.25 * azarDe(i + 100) : 0.85 + 0.3 * azarDe(i + 110);
    const ancho = afuera ? 0.17 : 0.14;
    // El pie, los dos lados en la parte más ancha y la punta.
    const pie = [cx * 0.04, 0.02, cz * 0.04] as const;
    const punta = [cx * largo, alto, cz * largo] as const;
    const [mx, my, mz] = [cx * largo * 0.5, alto * (afuera ? 0.95 : 0.62), cz * largo * 0.5];
    pos.push(...pie, mx - cz * ancho, my, mz + cx * ancho, ...punta, ...pie, ...punta, mx + cz * ancho, my, mz - cx * ancho);
    for (let j = 0; j < 6; j++) {
      normal.push(cx * 0.5, 0.86, cz * 0.5);
      parte.push(ARBUSTO);
    }
  }
  return conPartes(pos, normal, parte);
}

/** Pasto, flores, arbustos y piedras: lo que hay entre el asfalto y el potrero. */
export function matas(U: Record<string, IUniform>, celda: number, liviano: boolean) {
  const parte = liviano ? 0.5 : 1;
  const g = new Group();
  g.add(plantas(U, pasto(), 2400 * parte, { largo: 168, celda }));
  g.add(plantas(U, mergeGeometries([arbusto(), piedra()])!, 280 * parte, { largo: 210, celda }));
  return g;
}
