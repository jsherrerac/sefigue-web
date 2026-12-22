import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  type IUniform,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector4,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ALTURA_GLSL, COMUN_GLSL, LUZ_GLSL } from './glsl';

type Uniformes = Record<string, IUniform>;

/** Malla de celdas cuadradas que se corre con el camino sin que el relieve tiemble. */
function rejilla(x0: number, x1: number, z0: number, z1: number, celda: number) {
  const nx = Math.round((x1 - x0) / celda);
  const nz = Math.round((z1 - z0) / celda);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const idx: number[] = [];
  let k = 0;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      pos[k++] = x0 + i * celda;
      pos[k++] = 0;
      pos[k++] = z0 + j * celda;
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      // La diagonal alterna para que las caras no se vean peinadas.
      if ((i + j) % 2) idx.push(a, c, b, b, c, d);
      else idx.push(a, c, d, a, d, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function terreno(U: Uniformes, geo: BufferGeometry, celda: number, hueco: Vector4 | null) {
  const mat = new ShaderMaterial({
    uniforms: { ...U, uCelda: { value: celda }, uHueco: { value: hueco ?? new Vector4(1, 0, 1, 0) } },
    vertexShader: /* glsl */ `
      ${COMUN_GLSL} ${ALTURA_GLSL}
      uniform float uCelda;
      varying vec3 vP;
      void main() {
        float x = position.x - mod(uS, uCelda);
        float z = position.z - mod(uOrigen.x, uCelda);
        vP = vec3(x, altura(x, z, uCelda), z);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMUN_GLSL} ${ALTURA_GLSL} ${LUZ_GLSL}
      uniform vec4 uHueco;
      uniform float uCelda;
      varying vec3 vP;
      void main() {
        if (vP.x > uHueco.x && vP.x < uHueco.y && vP.z > uHueco.z && vP.z < uHueco.w) discard;
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        if (n.y < 0.0) n = -n;
        float X = vP.x + uS, Z = vP.z + uOrigen.x;
        float d = Z - caminoZ(X);

        // Potreros: retazos de distinto verde, como se ven las laderas.
        float retazo = azar(floor(vec2(X * 0.013 + ruido(vec2(X, Z) * 0.012) * 2.0, Z * 0.019)));
        vec3 verde = uVerde * (0.80 + 0.36 * retazo);
        verde = mix(verde, verde * vec3(1.14, 1.0, 0.82), step(0.72, retazo));
        vec3 roca = mix(uVerde, uSombra, 0.5) * vec3(1.08, 0.98, 0.95);
        vec3 tinta = mix(verde, roca, smoothstep(0.30, 0.55, 1.0 - n.y));

        float sol = max(dot(n, uSolDir), 0.0) * uSol;
        float claro = clamp(0.20 + n.y * 0.26 + sol * 0.75, 0.0, 1.0);
        vec3 c = mix(uSombra, tinta, claro) * mix(vec3(1.0), uSolColor * 1.16, sol * 0.6);

        float borde = 1.0 - smoothstep(5.0, 9.0, abs(d) + ruido(vec2(X, Z) * 0.8) * 1.6);
        c = mix(c, mix(uSombra, vec3(0.62, 0.58, 0.52), 0.18 + 0.5 * uSol), borde * 0.7);

        #ifdef CERCA
          c *= 1.0 - 0.62 * sombraMula(vP) * uSol;
          c *= 1.0 - 0.6 * contactoMula(vP);
          c += tinta * luzFarolas(vP) * 1.5;
        #endif
        gl_FragColor = vec4(conGrano(conNiebla(c, vP)), 1.0);
      }`,
    defines: hueco ? {} : { CERCA: '' },
  });
  const m = new Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

function cieloMesh(U: Uniformes) {
  const m = new Mesh(
    new SphereGeometry(4200, 32, 20),
    new ShaderMaterial({
      uniforms: U,
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec3 vD;
        void main() {
          vD = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vD;
        float estrellas(vec3 d) {
          vec2 q = vec2(atan(d.z, d.x) * 58.0, asin(clamp(d.y, -1.0, 1.0)) * 62.0);
          vec2 i = floor(q), f = fract(q) - 0.5;
          float h = azar(i + 3.7);
          vec2 o = (vec2(azar(i + 11.0), azar(i + 29.0)) - 0.5) * 0.7;
          float punto = 1.0 - smoothstep(0.0, 0.075 + 0.07 * azar(i + 5.0), length(f - o));
          float titila = 0.7 + 0.3 * sin(uTiempo * (1.0 + 3.0 * h) + h * 40.0);
          return step(0.80, h) * punto * titila;
        }
        void main() {
          vec3 d = normalize(vD);
          vec3 c = cielo(d);
          // Nubes altas y largas, que son las primeras en coger color.
          vec2 q = d.xz / (max(d.y, 0.0) + 0.16);
          float nube = fbm(vec2(q.x * 0.75 + uTiempo * 0.004, q.y * 2.1 + ruido(q * 0.6) * 0.8));
          float franja = smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.42, 0.85, d.y));
          float cerca = pow(max(dot(d, uSolDir), 0.0), 2.0);
          vec3 tinte = mix(mix(uMedio, uHoriz, 0.55), uSolColor, 0.25 + 0.5 * cerca * uHalo);
          c = mix(c, tinte, smoothstep(0.47, 0.76, nube) * franja * 0.52);
          c += estrellas(d) * vec3(0.86, 0.91, 1.0) * uNoche * smoothstep(0.07, 0.40, d.y) * 0.95;
          float s = dot(d, uSolDir);
          float disco = smoothstep(0.99935, 0.99965, s) * smoothstep(-0.02, 0.05, uSolDir.y);
          c = mix(c, vec3(1.0, 0.975, 0.89), disco);
          c = 1.0 - (1.0 - c) * (1.0 - uSolColor * pow(max(s, 0.0), 420.0) * 0.6 * smoothstep(-0.03, 0.05, uSolDir.y));
          gl_FragColor = vec4(conGrano(c), 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

const CINTA = { x0: -170, x1: 640, paso: 2.5 };

function cinta(perfil: ReadonlyArray<readonly [d: number, y: number]>) {
  const n = Math.round((CINTA.x1 - CINTA.x0) / CINTA.paso);
  const pos: number[] = [];
  const idx: number[] = [];
  const p = perfil.length;
  for (let i = 0; i <= n; i++) for (const [d, y] of perfil) pos.push(CINTA.x0 + i * CINTA.paso, y, d);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < p - 1; j++) {
      const a = i * p + j;
      idx.push(a, a + 1, a + p, a + 1, a + p + 1, a + p);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}

const VERTICE_CINTA = /* glsl */ `
  ${COMUN_GLSL} ${ALTURA_GLSL}
  varying vec3 vP;
  varying vec2 vVia;
  void main() {
    float x = position.x - mod(uS, ${CINTA.paso.toFixed(1)});
    float X = x + uS;
    vP = vec3(x, caminoY(X) - uOrigen.y + position.y, caminoZ(X) - uOrigen.x + position.z);
    vVia = vec2(X, position.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
  }`;

function carretera(U: Uniformes) {
  const asfalto = new Mesh(
    cinta([
      [-6.8, -0.05],
      [-5.4, 0],
      [5.4, 0],
      [6.8, -0.05],
    ]),
    new ShaderMaterial({
      uniforms: U,
      side: DoubleSide,
      vertexShader: VERTICE_CINTA,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vP;
        varying vec2 vVia;
        float raya(float d, float ancho) {
          float w = fwidth(d) + 0.004;
          return 1.0 - smoothstep(ancho - w, ancho + w, abs(d));
        }
        void main() {
          float d = vVia.y;
          vec3 v = normalize(cameraPosition - vP);
          float gasto = fbm(vVia * vec2(0.6, 1.4));
          vec3 tinta = vec3(0.30, 0.31, 0.35) * (0.84 + 0.30 * gasto);
          tinta *= 1.0 - 0.13 * exp(-pow((abs(abs(d) - 1.85) - 0.95) * 2.2, 2.0));
          float pintura = 0.72 + 0.28 * smoothstep(0.32, 0.55, gasto);
          tinta = mix(tinta, vec3(0.90, 0.90, 0.88), raya(abs(d) - 3.75, 0.07) * pintura);
          tinta = mix(tinta, vec3(0.97, 0.74, 0.16), raya(abs(d) - 0.13, 0.055) * pintura);

          float sombra = max(sombraMula(vP), 0.0);
          float contacto = contactoMula(vP);
          vec3 amb = mix(uSombra, mix(uMedio, uCenit, 0.45), 0.62) + 0.03;
          vec3 luz = amb + uSolColor * (0.18 + max(uSolDir.y, 0.0) * 1.1) * uSol * (1.0 - 0.85 * sombra);
          vec3 c = tinta * luz * 1.25;

          // El asfalto brilla contra la luz cuando el sol está bajo.
          vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
          float rasante = pow(1.0 - max(v.y, 0.0), 5.0);
          c += cielo(r) * rasante * 0.42 * (0.7 + 0.5 * gasto) * (1.0 - 0.8 * sombra);
          c *= 1.0 - 0.72 * contacto;
          c += tinta * luzFarolas(vP) * 2.6;
          vec3 o = aMula(vP);
          float cola = exp(-pow(max(-9.6 - o.x, 0.0) * 0.42, 1.2)) * step(o.x, -9.4) * exp(-o.z * o.z * 0.35);
          c += tinta * vec3(1.0, 0.10, 0.06) * cola * uFarolas * 1.5;
          gl_FragColor = vec4(conGrano(conNiebla(c, vP)), 1.0);
        }`,
    }),
  );

  const baranda = new Mesh(
    cinta([
      [-6.02, 0.44],
      [-5.9, 0.5],
      [-5.9, 0.56],
      [-6.0, 0.61],
      [-5.9, 0.66],
      [-5.9, 0.72],
      [-6.02, 0.78],
    ]),
    new ShaderMaterial({
      uniforms: U,
      side: DoubleSide,
      vertexShader: VERTICE_CINTA,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vP;
        varying vec2 vVia;
        void main() {
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
          vec3 v = normalize(cameraPosition - vP);
          if (dot(n, v) < 0.0) n = -n;
          vec3 r = reflect(-v, n);
          vec3 c = mix(uSombra * 0.9, cielo(vec3(r.x, abs(r.y), r.z)), 0.55) * 0.92;
          c += uSolColor * max(dot(n, uSolDir), 0.0) * uSol * 0.35;
          c += vec3(0.7) * luzFarolas(vP) * 0.9;
          gl_FragColor = vec4(conNiebla(c, vP), 1.0);
        }`,
    }),
  );
  const g = new Group();
  for (const m of [asfalto, baranda]) {
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}

/**
 * Cosas repetidas a los lados de la vía. Cada copia tiene un puesto fijo en el
 * camino; cuando queda atrás reaparece adelante con otro azar.
 */
const PUESTO_GLSL = /* glsl */ `
  uniform float uLargo;
  attribute float aPuesto;
  void puesto(out float X, out vec2 semilla) {
    float Xi = aPuesto * uLargo;
    float k = floor((uS + uLargo * 0.5 - Xi) / uLargo);
    X = Xi + k * uLargo;
    semilla = vec2(floor(aPuesto * 1024.0), mod(k, 512.0));
  }`;

function enPuestos(geo: BufferGeometry, n: number) {
  const g = new InstancedBufferGeometry();
  g.index = geo.index;
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a as BufferAttribute);
  g.setAttribute(
    'aPuesto',
    new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i / n)), 1),
  );
  g.instanceCount = n;
  return g;
}

function postes(U: Uniformes, geo: BufferGeometry, cadaMetros: number, d: number, reflector: boolean) {
  const n = Math.round(300 / cadaMetros);
  const m = new Mesh(
    enPuestos(geo, n),
    new ShaderMaterial({
      uniforms: { ...U, uLargo: { value: n * cadaMetros } },
      defines: reflector ? { REFLECTOR: '' } : {},
      vertexShader: /* glsl */ `
        ${COMUN_GLSL} ${ALTURA_GLSL} ${PUESTO_GLSL}
        varying vec3 vP, vN;
        varying float vY;
        void main() {
          float X; vec2 s;
          puesto(X, s);
          vY = position.y;
          vN = normal;
          vP = vec3(X - uS, caminoY(X) - uOrigen.y, caminoZ(X) - uOrigen.x + ${d.toFixed(2)}) + position;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vP, vN;
        varying float vY;
        void main() {
          vec3 n = normalize(vN);
          vec3 amb = mix(uSombra, uMedio, 0.45 + 0.3 * n.y);
          vec3 luz = amb + uSolColor * max(dot(n, uSolDir), 0.0) * uSol * 0.7;
          vec3 tinta = vec3(0.5);
          vec3 extra = vec3(0.0);
          #ifdef REFLECTOR
            tinta = mix(vec3(0.92), vec3(0.07), step(0.62, vY) * step(vY, 0.86));
            float ojo = step(0.68, vY) * step(vY, 0.80);
            extra = ojo * vec3(1.0, 0.62, 0.16) * (0.35 + 1.2 * uFarolas * smoothstep(-4.0, 14.0, vP.x) * (1.0 - smoothstep(60.0, 130.0, vP.x)));
          #endif
          vec3 c = tinta * luz * 1.1 + tinta * luzFarolas(vP) * 1.6 + extra;
          gl_FragColor = vec4(conNiebla(c, vP), 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}

/** Marca una pieza de árbol: 0 tronco, 1 hoja. */
function pieza(g: BufferGeometry, hoja: number) {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  s.computeVertexNormals();
  const n = s.attributes.position!.count;
  s.setAttribute('aHoja', new BufferAttribute(new Float32Array(n).fill(hoja), 1));
  return s;
}

/** Ciprés de la sabana: conos en pisos, un poco torcidos. */
function cipres() {
  const partes = [pieza(new CylinderGeometry(0.07, 0.15, 2, 5).translate(0, 1, 0), 0)];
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
        1,
      ),
    );
  }
  return mergeGeometries(partes)!;
}
function yarumo() {
  const partes = [pieza(new CylinderGeometry(0.1, 0.17, 5, 5).translate(0, 2.5, 0), 0)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    partes.push(
      pieza(
        new ConeGeometry(1.15, 0.42, 6)
          .rotateX(0.35)
          .rotateY(a)
          .translate(Math.sin(a) * 1.35, 5 + (i % 2) * 0.55, Math.cos(a) * 1.35),
        1,
      ),
    );
  }
  partes.push(pieza(new ConeGeometry(1.2, 0.5, 6).translate(0, 5.8, 0), 1));
  return mergeGeometries(partes)!;
}
function palma() {
  const partes = [pieza(new CylinderGeometry(0.12, 0.2, 8.5, 5).translate(0, 4.25, 0), 0)];
  for (let i = 0; i < 9; i++) {
    const hoja = new PlaneGeometry(0.62, 3.4, 1, 4).translate(0, 1.7, 0);
    const p = hoja.attributes.position!;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / 3.4;
      p.setX(j, p.getX(j) * (1 - t * 0.8) * (t < 0.02 ? 0.4 : 1));
      p.setZ(j, t * t * 1.9);
    }
    hoja.rotateX(0.75 + (i % 3) * 0.22).rotateY((i / 9) * Math.PI * 2 + i).translate(0, 8.4, 0);
    partes.push(pieza(hoja, 1));
  }
  return mergeGeometries(partes)!;
}

/** Los árboles cambian con la altura: ciprés arriba, yarumo en medio, palma en Honda. */
function arboles(U: Uniformes, geo: BufferGeometry, n: number, desde: number, hasta: number, tono: Color) {
  const m = new Mesh(
    enPuestos(geo, n),
    new ShaderMaterial({
      uniforms: { ...U, uLargo: { value: 420 }, uFranja: { value: new Vector2(desde, hasta) }, uTono: { value: tono } },
      side: DoubleSide,
      vertexShader: /* glsl */ `
        ${COMUN_GLSL} ${ALTURA_GLSL} ${PUESTO_GLSL}
        uniform vec2 uFranja;
        attribute float aHoja;
        varying vec3 vP, vN;
        varying float vHoja, vAzar;
        void main() {
          float X; vec2 s;
          puesto(X, s);
          float a = azar(s + 1.3), b = azar(s + 7.9), e = azar(s + 15.1);
          float corte = uBajada + (e - 0.5) * 0.22;
          float hay = step(uFranja.x, corte) * step(corte, uFranja.y);
          if (hay < 0.5) { vP = vec3(0.0); vN = normal; vHoja = 0.0; vAzar = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float d = a < 0.68 ? -mix(10.0, 95.0, b * sqrt(b)) : mix(40.0, 120.0, b);
          float talla = mix(0.55, 1.15, azar(s + 21.0)) * hay;
          float giro = e * 6.283;
          mat2 R = mat2(cos(giro), sin(giro), -sin(giro), cos(giro));
          vec3 q = position * talla;
          q.xz = R * q.xz;
          q.x += sin(uTiempo * 1.3 + s.x) * 0.018 * q.y;
          vN = normal; vN.xz = R * vN.xz;
          float x = X - uS;
          float z = caminoZ(X) - uOrigen.x + d;
          vP = vec3(x, altura(x, z, 1.25) - 0.25, z) + q;
          vHoja = aHoja;
          vAzar = azar(s + 33.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        uniform vec3 uTono;
        varying vec3 vP, vN;
        varying float vHoja, vAzar;
        void main() {
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vP);
          if (dot(n, v) < 0.0) n = -n;
          vec3 hoja = uVerde * uTono * (0.72 + 0.4 * vAzar);
          vec3 tinta = mix(mix(uSombra, vec3(0.62, 0.55, 0.48), 0.42), hoja, vHoja);
          float sol = max(dot(n, uSolDir), 0.0) * uSol;
          float traspasa = pow(max(dot(-v, uSolDir), 0.0), 3.0) * uSol * vHoja;
          vec3 c = mix(uSombra, tinta, clamp(0.28 + 0.22 * n.y + sol * 0.8, 0.0, 1.0));
          c += tinta * uSolColor * (sol * 0.22 + traspasa * 0.5);
          c += tinta * luzFarolas(vP) * 1.4;
          gl_FragColor = vec4(conNiebla(c, vP), 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}

/** Luces de los pueblos en la ladera del frente. Se apagan cuando amanece. */
function pueblos(U: Uniformes, n: number) {
  const g = new BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([Math.floor(i / 60), Math.random(), Math.random()], i * 3);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  const m = new Points(
    g,
    new ShaderMaterial({
      uniforms: { ...U, uPx: U.uPx! },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        ${COMUN_GLSL} ${ALTURA_GLSL}
        uniform float uPx;
        varying float vA;
        varying vec3 vC;
        void main() {
          const float L = 2600.0;
          float n = ${Math.ceil(n / 60).toFixed(1)};
          float Xi = position.x / n * L;
          float k = floor((uS + L * 0.5 - Xi) / L);
          vec2 s = vec2(position.x, mod(k, 97.0));
          float Xc = Xi + k * L + azar(s) * 120.0;
          float Zc = -mix(210.0, 620.0, azar(s + 4.0));
          float r = pow(position.y, 1.7) * mix(34.0, 95.0, azar(s + 8.0)), a = position.z * 6.283;
          float x = Xc + cos(a) * r * 1.9 - uS;
          float z = Zc + sin(a) * r * 0.6 - uOrigen.x;
          vec3 p = vec3(x, max(altura(x, z, 20.0), uAltoNiebla - uOrigen.y + 5.0) + 3.0, z);
          float dist = distance(p, cameraPosition);
          float h = azar(position.yz * 91.0);
          vA = uNoche * (0.55 + 0.45 * sin(uTiempo * (0.6 + h * 2.0) + h * 50.0) * step(0.7, h) + 0.2);
          vC = mix(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.93, 0.80), h);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(uPx * 1500.0 / dist, 2.0, 7.0) * (0.8 + h * 0.8);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        varying vec3 vC;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vC, 1.0) * (1.0 - smoothstep(0.15, 1.0, r)) * vA;
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}

/** Mar de nubes en el valle: el paisaje de cualquier madrugada en la cordillera. */
function marDeNubes(U: Uniformes) {
  const m = new Mesh(
    new PlaneGeometry(4200, 1900, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -1010),
    new ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: /* glsl */ `
        ${COMUN_GLSL}
        varying vec3 vP;
        void main() {
          vP = position + vec3(0.0, uAltoNiebla + 6.0 - uOrigen.y, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        uniform float uNubes;
        varying vec3 vP;
        void main() {
          vec2 q = vec2(vP.x + uS, vP.z + uOrigen.x) * vec2(0.0052, 0.0085) + vec2(uTiempo * 0.006, 0.0);
          float n = fbm(q + fbm(q * 0.7 + 5.0) * 1.1);
          float n2 = fbm(q + vec2(uSolDir.x, uSolDir.z) * 0.14 + fbm(q * 0.7 + 5.0) * 1.1);
          float lejos = length(vP.xz - cameraPosition.xz);
          float a = smoothstep(0.34, 0.66, n) * uNubes * smoothstep(60.0, 210.0, lejos);
          a *= smoothstep(-60.0, -110.0, vP.z);
          vec3 c = mix(uNiebla, mix(uHoriz, vec3(1.0), 0.25), clamp((n - n2) * 5.0 + 0.32, 0.0, 1.0));
          c += uSolColor * 0.10 * uHalo * pow(max(dot(normalize(vP - cameraPosition), uSolDir), 0.0), 3.0);
          vec3 v = conNiebla(c, vP);
          gl_FragColor = vec4(conGrano(mix(c, v, 0.6)), a);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

/** El río Magdalena, que solo aparece cuando el valle ya está abajo. */
function rio(U: Uniformes) {
  const m = new Mesh(
    new PlaneGeometry(3600, 420, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -250),
    new ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */ `
        ${COMUN_GLSL}
        varying vec3 vP;
        void main() {
          vP = position + vec3(0.0, mix(-190.0, -11.2, smoothstep(0.55, 1.0, uBajada)) - uOrigen.y, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vP;
        void main() {
          vec2 q = vec2(vP.x + uS - uTiempo * 3.0, vP.z + uOrigen.x);
          float lejos = length(vP - cameraPosition);
          float o = 0.10 / (1.0 + lejos * 0.035);
          vec3 n = normalize(vec3((ruido(q * vec2(0.22, 0.6)) - 0.5) * o, 1.0, (ruido(q * vec2(0.3, 0.8) + 40.0) - 0.5) * o * 3.0));
          vec3 v = normalize(cameraPosition - vP);
          vec3 r = reflect(-v, n);
          r.y = abs(r.y);
          float f = 0.12 + 0.88 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
          // El Magdalena baja café; el cielo solo lo aclara de lejos.
          vec3 agua = mix(uSombra, vec3(0.63, 0.55, 0.40), 0.35 + 0.4 * uSol);
          vec3 c = mix(agua, cielo(r), f * 0.8);
          c += uSolColor * pow(max(dot(r, uSolDir), 0.0), 160.0) * uSol * 0.9;
          gl_FragColor = vec4(conNiebla(c, vP), 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}

function aves(U: Uniformes) {
  const n = 11;
  const pos: number[] = [];
  const ala: number[] = [];
  for (let i = 0; i < n; i++) {
    const lado = i % 2 ? 1 : -1;
    const fila = Math.ceil(i / 2);
    const cx = -fila * 2.1 + Math.sin(i * 7) * 0.4;
    const cy = Math.sin(i * 3.1) * 0.35;
    const cz = lado * fila * 1.9;
    for (const s of [-1, 1]) {
      pos.push(cx + 0.35, cy, cz, cx - 0.3, cy, cz, cx - 0.15, cy, cz + s * 1.05);
      ala.push(0, i, 0, i, 1, i);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aAla', new BufferAttribute(new Float32Array(ala), 2));
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: U,
      side: DoubleSide,
      vertexShader: /* glsl */ `
        ${COMUN_GLSL}
        uniform float uAves;
        attribute vec2 aAla;
        varying vec3 vP;
        void main() {
          vec3 p = position * 0.8;
          float t = uTiempo * 7.5 + aAla.y * 1.7;
          p.y += aAla.x * sin(t) * 0.62;
          float viaje = mod(uTiempo * 5.5, 240.0) - 120.0;
          vP = p + vec3(viaje, 17.0 + sin(uTiempo * 0.4 + aAla.y) * 0.6, -62.0);
          vP.y -= (1.0 - uAves) * 400.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${COMUN_GLSL} ${LUZ_GLSL}
        varying vec3 vP;
        void main() { gl_FragColor = vec4(conNiebla(uSombra * 0.75, vP), 1.0); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}

export interface Detalle {
  /** Mitad de árboles y mallas más gruesas para celulares. */
  liviano: boolean;
}

export function crearPaisaje(U: Uniformes, { liviano }: Detalle) {
  const g = new Group();
  const c1 = liviano ? 1.9 : 1.25;
  const c2 = liviano ? 10 : 7;
  const c3 = liviano ? 28 : 20;
  g.add(cieloMesh(U));
  g.add(terreno(U, rejilla(-130, 140, -80, 56, c1), c1, null));
  g.add(terreno(U, rejilla(-420, 700, -430, 210, c2), c2, new Vector4(-120, 130, -70, 46)));
  g.add(terreno(U, rejilla(-1500, 1700, -1700, 400, c3), c3, new Vector4(-400, 680, -410, 190)));
  g.add(rio(U));
  g.add(carretera(U));
  g.add(postes(U, new BoxGeometry(0.12, 0.8, 0.1).translate(0, 0.4, 0), 4, -6.1, false));
  g.add(postes(U, new BoxGeometry(0.1, 0.98, 0.12).translate(0, 0.49, 0), 15, 6.5, true));
  const n = liviano ? 70 : 150;
  g.add(arboles(U, cipres(), n, -1, 0.42, new Color(0.74, 0.92, 0.98)));
  g.add(arboles(U, yarumo(), Math.round(n * 0.8), 0.3, 0.86, new Color(1.08, 1.1, 0.98)));
  g.add(arboles(U, palma(), Math.round(n * 0.7), 0.66, 2, new Color(0.96, 1.05, 0.72)));
  g.add(marDeNubes(U));
  g.add(pueblos(U, liviano ? 420 : 840));
  g.add(aves(U));
  return g;
}
