import { CAMINO_GLSL, CARRIL } from './camino';

/** Uniformes que comparten todos los materiales: un solo amanecer para todo. */
export const UNIFORMES_GLSL = /* glsl */ `
uniform float uS, uTiempo, uBajada, uNoche;
uniform vec2 uOrigen;            // (caminoZ, caminoY) bajo la mula
uniform vec3 uCenit, uMedio, uHoriz, uNiebla, uSolColor, uSolDir;
uniform float uSol, uHalo, uDensidad, uAltoNiebla;
uniform vec3 uVerde, uSombra;
uniform vec2 uGiroMula;          // coseno y seno del giro de la mula
uniform float uFarolas, uCuerpo; // luces encendidas; cuánto se levantó el cuerpo
`;

export const RUIDO_GLSL = /* glsl */ `
float azar(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x),
             mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float t = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { t += a * ruido(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return t;
}
/* Filos: el doblez del ruido se vuelve cresta de montaña. */
float filos(vec2 p) {
  float t = 0.0, a = 0.55, previo = 1.0;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(ruido(p) * 2.0 - 1.0);
    n *= n;
    t += n * a * previo;
    previo = n;
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + 9.7;
    a *= 0.5;
  }
  return t;
}
`;

export const ALTURA_GLSL = /* glsl */ `
${CAMINO_GLSL}
/* Altura del terreno en el mundo. La carretera pasa por d = 0. */
float altura(float x, float z, float celda) {
  float X = x + uS;
  float Z = z + uOrigen.x;
  float d = Z - caminoZ(X);
  float base = caminoY(X);
  float t = max(-d, 0.0), c = max(d, 0.0);

  // Lado del valle: cae, y al fondo se levantan las cordilleras.
  float hondo = mix(92.0, 13.0, uBajada);
  float valle = -hondo * smoothstep(8.0, mix(150.0, 62.0, uBajada), t);
  float cerca = mix(74.0, 120.0, uBajada) * smoothstep(130.0, 430.0, t);
  float lejos = mix(120.0, 210.0, uBajada) * smoothstep(480.0, 1300.0, t);
  float monte = filos(vec2(X * 0.0031, Z * 0.0058)) * (cerca + lejos);
  float menudo = (fbm(vec2(X, Z) * 0.035) - 0.5) * 13.0 * smoothstep(12.0, 70.0, t);

  // Lado del cerro: un barranco que sube por detrás de la cámara.
  float cerro = smoothstep(34.0, 170.0, c) * (34.0 + 58.0 * ruido(vec2(X * 0.009, Z * 0.012)));
  cerro += (fbm(vec2(X, Z) * 0.05) - 0.4) * 9.0 * smoothstep(34.0, 90.0, c);

  // Cauce del Magdalena, que se abre cuando el valle ya está cerca.
  float cauce = smoothstep(58.0, 92.0, t) * (1.0 - smoothstep(175.0, 235.0, t)) * smoothstep(0.7, 1.0, uBajada);
  menudo *= 1.0 - cauce * 0.9;
  monte *= 1.0 - cauce;
  valle -= cauce * 6.0;

  float orilla = (ruido(vec2(X, Z) * 0.32) - 0.35) * 0.55 * smoothstep(6.5, 11.0, abs(d));
  float h = base + valle + monte + menudo + cerro + orilla;
  float via = 1.0 - smoothstep(6.2 + celda, 8.5 + celda * 2.0, abs(d));
  h = mix(h, base - 0.10 - celda * 0.10, via);
  return h - uOrigen.y;
}
`;

export const LUZ_GLSL = /* glsl */ `
vec3 cielo(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uHoriz, uMedio, smoothstep(0.0, 0.17, y));
  c = mix(c, uCenit, smoothstep(0.08, 0.60, y));
  float s = max(dot(d, uSolDir), 0.0);
  // Se suma como luz de pantalla: aclara sin quemar ni torcer el color.
  vec3 luz = uSolColor * (pow(s, 5.0) * 0.26 + pow(s, 40.0) * 0.42) * uHalo;
  return 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(luz, 1.0));
}

/* Niebla que se acumula abajo, en los valles, y aire que azula lo lejano. */
vec3 conNiebla(vec3 color, vec3 p) {
  vec3 v = p - cameraPosition;
  float dist = length(v);
  vec3 r = v / dist;
  const float b = 0.045;
  float ry = abs(r.y) < 0.002 ? 0.002 : r.y;
  float e = exp(clamp(-(cameraPosition.y - uAltoNiebla) * b, -20.0, 20.0));
  float f = uDensidad * e * (1.0 - exp(clamp(-dist * ry * b, -20.0, 20.0))) / (ry * b);
  f = 1.0 - exp(-max(f, 0.0));
  float s = max(dot(r, uSolDir), 0.0);
  vec3 bruma = mix(uNiebla, uSolColor, pow(s, 7.0) * 0.55 * uHalo);
  vec3 fondo = cielo(normalize(vec3(r.x, max(r.y, 0.012), r.z)));
  float aire = 1.0 - exp(-pow(dist * 0.00105, 1.35));
  return mix(mix(color, bruma, f), fondo, aire);
}

/* Un poco de grano para que los degradados no se vean a franjas. */
vec3 conGrano(vec3 c) {
  return c + (azar(gl_FragCoord.xy + floor(fract(uTiempo * 3.7) * 61.0) * 7.0) - 0.5) * 0.012;
}

vec3 aMula(vec3 p) {
  float x = p.x, z = p.z - ${CARRIL.toFixed(3)};
  return vec3(uGiroMula.x * x - uGiroMula.y * z, p.y, uGiroMula.y * x + uGiroMula.x * z);
}
vec3 dirMula(vec3 d) {
  return vec3(uGiroMula.x * d.x - uGiroMula.y * d.z, d.y, uGiroMula.y * d.x + uGiroMula.x * d.z);
}
float tapaCaja(vec3 o, vec3 r, vec3 centro, vec3 medio) {
  vec3 m = 1.0 / (r + vec3(1e-5));
  vec3 n = m * (o - centro), k = abs(m) * medio;
  vec3 a = -n - k, b = -n + k;
  float entra = max(max(a.x, a.y), a.z), sale = min(min(b.x, b.y), b.z);
  return sale > 0.0 ? smoothstep(0.0, 0.9, sale - entra) : 0.0;
}
/* Sombra de la mula sin mapa de sombras: un rayo contra tres cajas. */
float sombraMula(vec3 p) {
  vec3 o = aMula(p), r = dirMula(normalize(vec3(uSolDir.x, max(uSolDir.y, 0.10), uSolDir.z)));
  float s = tapaCaja(o, r, vec3(-3.4, 2.7 + uCuerpo, 0.0), vec3(6.1, 1.35, 1.25));
  s = max(s, tapaCaja(o, r, vec3(4.7, 2.4 + uCuerpo, 0.0), vec3(1.3, 1.3, 1.1)));
  s = max(s, tapaCaja(o, r, vec3(7.2, 1.5 + uCuerpo, 0.0), vec3(1.3, 0.65, 1.0)));
  return s;
}
float contactoMula(vec3 p) {
  vec3 o = aMula(p);
  vec2 q = abs(o.xz - vec2(-0.5, 0.0)) - vec2(8.6, 0.95);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return (1.0 - smoothstep(-0.9, 1.5, d)) * (1.0 - smoothstep(0.0, 4.0, uCuerpo) * 0.6);
}
/* Charco de luz de las farolas sobre lo que haya adelante. */
vec3 luzFarolas(vec3 p) {
  vec3 o = aMula(p) - vec3(8.5, 0.0, 0.0);
  if (o.x < 0.0) return vec3(0.0);
  float a = atan(abs(o.z) - 0.55, o.x);
  float haz = exp(-a * a * 16.0) * smoothstep(0.0, 5.0, o.x) * exp(-o.x * 0.036);
  haz *= exp(-max(abs(o.z) - 3.6, 0.0) * 0.75);
  return vec3(1.0, 0.86, 0.62) * haz * uFarolas;
}
`;

export const COMUN_GLSL = `${UNIFORMES_GLSL}\n${RUIDO_GLSL}`;
