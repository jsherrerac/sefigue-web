import { type BufferGeometry, Color, DoubleSide, type IUniform, Mesh, ShaderMaterial, Vector2 } from 'three';
import { ALTURA_GLSL, COMUN_GLSL, LUZ_GLSL, VERDE_GLSL } from './glsl';
import { enPuestos, PUESTO_GLSL } from './puestos';

/** Qué es cada vértice (`aParte`). De 0 a 1 es la hoja de pasto, del pie a la punta. */
export const FLOR = 2;
export const ARBUSTO = 3;
export const PIEDRA = 4;
export const TRONCO = 5;
export const HOJA = 6;

export interface Siembra {
  /** Metros de vía que cubren las copias antes de repetirse. */
  largo: number;
  /** Lado de las celdas del relieve, para pisar justo donde está el suelo. */
  celda: number;
  /** Solo árboles: en qué parte de la bajada crece (0 Bogotá, 1 Honda) y su verde. */
  franja?: readonly [number, number];
  tono?: Color;
}

/**
 * Todo lo que crece a los lados de la vía sale de este material: pasto, flores,
 * arbustos, piedras y árboles. Así la tarjeta de video compila un solo programa.
 */
export function plantas(
  U: Record<string, IUniform>,
  geo: BufferGeometry,
  n: number,
  { largo, celda, franja = [0, 1], tono = new Color(1, 1, 1) }: Siembra,
) {
  const material = new ShaderMaterial({
    uniforms: {
      ...U,
      uCelda: { value: celda },
      uLargo: { value: largo },
      uFranja: { value: new Vector2(...franja) },
      uTono: { value: tono },
    },
    side: DoubleSide,
    defines: { CERCA: '' },
    vertexShader: /* glsl */ `
      ${COMUN_GLSL} ${ALTURA_GLSL} ${VERDE_GLSL} ${PUESTO_GLSL}
      uniform float uCelda;
      uniform vec2 uFranja;
      uniform vec3 uTono;
      attribute float aParte;
      varying vec3 vP, vN, vTinta;
      varying float vHoja, vArbol;
      void main() {
        bool arbol = aParte > 4.5, piedra = !arbol && aParte > 3.5, hierba = aParte < 2.5;
        float X, vuelta;
        puesto(X, vuelta);
        vec2 s = vec2(arbol ? floor(aPuesto * 1024.0) : aPuesto * 4096.0, vuelta);
        float a = azar(s + 1.3), b = azar(s + 7.9), e = azar(s + 15.1);
        float f = azar(s + (arbol ? 21.0 : 23.7)), h = azar(s + (arbol ? 33.0 : 41.1));
        if (!arbol) X += (e - 0.5) * 3.0;

        // Del lado de la cámara el rastrojo es ancho; del lado del valle, una faja detrás de la baranda.
        float d = a < 0.27 ? -mix(6.9, 11.0, b) : mix(6.9, 29.0, b * sqrt(b));
        if (arbol) d = a < 0.68 ? -mix(10.0, 95.0, b * sqrt(b)) : mix(40.0, 120.0, b);
        else if (!hierba) d = a < 0.34 ? -mix(7.3, 12.5, b) : piedra ? mix(6.5, 17.0, b * b) : mix(10.5, 31.0, b);
        vec2 M = vec2(X, d + caminoZ(X));
        float x = X - uS, z = M.y - uOrigen.x;

        // Crece por manchones, es más bajo junto a la vía y brota poco a poco cuando entra en la escena.
        float manchon = smoothstep(0.26, 0.58, ruido(M * 0.23 + 31.0));
        float talla = (0.45 + 0.70 * h) * (0.35 + 0.65 * manchon) * mix(0.55, 1.0, smoothstep(6.8, 11.0, abs(d)));
        if (piedra) talla = mix(0.22, 0.85, h * h * h) * step(0.52, f);
        else if (!hierba) talla = mix(0.55, 1.35, h) * step(f, 0.52) * step(0.2, manchon);
        talla *= 1.0 - smoothstep(0.74, 0.98, abs(x) / (uLargo * 0.5));
        if (arbol) {
          // Cada especie sale solo en su parte de la bajada.
          float corte = uBajada + (e - 0.5) * 0.22;
          talla = mix(0.55, 1.15, f) * step(uFranja.x, corte) * step(corte, uFranja.y);
        }

        float giro = e * 6.283;
        mat2 R = mat2(cos(giro), sin(giro), -sin(giro), cos(giro));
        vec3 q = position * talla;
        if (piedra) q *= vec3(1.0, 0.45 + 0.4 * e, 0.62 + 0.4 * b);
        q.xz = R * q.xz;
        vN = normal;
        vN.xz = R * vN.xz;
        if (arbol) q.x += sin(uTiempo * 1.3 + s.x) * 0.018 * q.y;
        else if (!piedra)
          q.x += (sin(uTiempo * 1.7 + X * 0.55 + d * 0.3) + 0.4 * sin(uTiempo * 4.1 + X * 1.9)) * 0.055
            * (hierba ? position.y * position.y : position.y * 0.5);

        // Nace del color del suelo donde está parada y se aclara hacia la punta.
        vec3 verde = verdeEn(M, d);
        vArbol = arbol ? 1.0 : 0.0;
        vHoja = 0.0;
        if (arbol) {
          vHoja = aParte - 5.0;
          vTinta = mix(mix(uSombra, vec3(0.62, 0.55, 0.48), 0.42), uVerde * uTono * (0.72 + 0.4 * h), vHoja);
        } else if (aParte < 1.5) {
          vTinta = verde * mix(vec3(0.80), mix(vec3(1.20, 1.18, 0.96), vec3(1.55, 1.32, 0.86), f), aParte);
          vHoja = aParte;
        } else if (hierba) {
          // Una de cada cuatro matas florece: casi todas blancas, algunas amarillas o moradas.
          vTinta = h < 0.6 ? vec3(0.97, 0.96, 0.92) : h < 0.85 ? vec3(1.0, 0.80, 0.30) : vec3(0.80, 0.52, 0.80);
          vHoja = 0.6;
          // Abren con el sol: de noche apenas se ven.
          if (f < 0.74 || uSol < 0.12) talla = 0.0;
        } else if (piedra) {
          vTinta = mix(vec3(0.50, 0.50, 0.52), vec3(0.66, 0.60, 0.52), b);
        } else {
          vTinta = verde * mix(vec3(0.72, 0.92, 0.74), vec3(1.12, 1.16, 0.74), h) * (0.68 + 0.6 * position.y);
          vHoja = 0.3 + 0.6 * position.y;
        }

        vP = vec3(x, altura(x, z, uCelda) - (arbol ? 0.25 : 0.05), z) + q;
        gl_Position = talla > 0.0 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMUN_GLSL} ${LUZ_GLSL}
      varying vec3 vP, vN, vTinta;
      varying float vHoja, vArbol;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vP);
        bool arbol = vArbol > 0.5;
        if (arbol && dot(n, v) < 0.0) n = -n;
        float sombra = arbol ? 0.0 : sombraMula(vP);
        float sol = max(dot(n, uSolDir), 0.0) * uSol * (1.0 - 0.8 * sombra);
        // A contraluz las hojas dejan pasar el sol.
        float traspasa = pow(max(dot(-v, uSolDir), 0.0), 3.0) * uSol * vHoja * (1.0 - sombra);
        vec3 c = mix(uSombra, vTinta, clamp(0.26 + 0.23 * n.y + sol * 0.78, 0.0, 1.0));
        if (!arbol) c *= mix(vec3(1.0), uSolColor * 1.16, sol * 0.6);
        c *= mix(vec3(1.0), mix(uSombra, vec3(1.0), 0.45), 0.7 * sombra * uSol);
        c += vTinta * uSolColor * (traspasa * 0.52 + sol * 0.22 * vArbol);
        c += vTinta * luzFarolas(vP) * 1.45;
        gl_FragColor = vec4(conNiebla(c, vP), 1.0);
      }`,
  });
  const m = new Mesh(enPuestos(geo, n), material);
  m.frustumCulled = false;
  return m;
}
