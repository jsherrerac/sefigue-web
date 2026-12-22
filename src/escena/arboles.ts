import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, type IUniform, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOJA, plantas, TRONCO } from './plantas';

/** Marca de qué es cada pieza del árbol: `TRONCO` u `HOJA`. */
function pieza(g: BufferGeometry, parte: number) {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  s.computeVertexNormals();
  const n = s.attributes.position!.count;
  s.setAttribute('aParte', new BufferAttribute(new Float32Array(n).fill(parte), 1));
  return s;
}

/** Ciprés de la sabana: conos en pisos, un poco torcidos. */
function cipres() {
  const partes = [pieza(new CylinderGeometry(0.07, 0.15, 2, 5).translate(0, 1, 0), TRONCO)];
  const pisos = 6;
  for (let i = 0; i < pisos; i++) {
    const t = i / (pisos - 1);
    const radio = 1.35 * (1 - t) + 0.34;
    partes.push(
      pieza(
        new ConeGeometry(radio, 2.5 - t * 0.5, 7)
          .rotateY(i * 1.3)
          .rotateZ(Math.sin(i * 4.1) * 0.06)
          .translate(Math.sin(i * 2.2) * 0.07, 2.1 + i * 1.22, 0),
        HOJA,
      ),
    );
  }
  return mergeGeometries(partes)!;
}

/** Yarumo de tierra templada: tronco pelado y hojas como sombrillas. */
function yarumo() {
  const partes = [pieza(new CylinderGeometry(0.1, 0.17, 5, 5).translate(0, 2.5, 0), TRONCO)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    partes.push(
      pieza(
        new ConeGeometry(1.15, 0.42, 6)
          .rotateX(0.35)
          .rotateY(a)
          .translate(Math.sin(a) * 1.35, 5 + (i % 2) * 0.55, Math.cos(a) * 1.35),
        HOJA,
      ),
    );
  }
  partes.push(pieza(new ConeGeometry(1.2, 0.5, 6).translate(0, 5.8, 0), HOJA));
  return mergeGeometries(partes)!;
}

/** Palma de tierra caliente. */
function palma() {
  const partes = [pieza(new CylinderGeometry(0.12, 0.2, 8.5, 5).translate(0, 4.25, 0), TRONCO)];
  for (let i = 0; i < 9; i++) {
    const hoja = new PlaneGeometry(0.62, 3.4, 1, 4).translate(0, 1.7, 0);
    const p = hoja.attributes.position!;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / 3.4;
      p.setX(j, p.getX(j) * (1 - t * 0.8) * (t < 0.02 ? 0.4 : 1));
      p.setZ(j, t * t * 1.9);
    }
    hoja.rotateX(0.75 + (i % 3) * 0.22).rotateY((i / 9) * Math.PI * 2 + i).translate(0, 8.4, 0);
    partes.push(pieza(hoja, HOJA));
  }
  return mergeGeometries(partes)!;
}

/** Los árboles cambian con la altura: ciprés arriba, yarumo en medio, palma en Honda. */
export function arboles(U: Record<string, IUniform>, celda: number, liviano: boolean) {
  const n = liviano ? 70 : 150;
  const g = new Group();
  const sembrar = (geo: BufferGeometry, cuantos: number, franja: readonly [number, number], tono: Color) =>
    g.add(plantas(U, geo, Math.round(cuantos), { largo: 420, celda, franja, tono }));
  sembrar(cipres(), n, [-1, 0.42], new Color(0.74, 0.92, 0.98));
  sembrar(yarumo(), n * 0.8, [0.3, 0.86], new Color(1.08, 1.1, 0.98));
  sembrar(palma(), n * 0.7, [0.66, 2], new Color(0.96, 1.05, 0.72));
  return g;
}
