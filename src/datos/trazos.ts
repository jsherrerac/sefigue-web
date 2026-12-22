/**
 * Los dibujos de los papeles, como trazos de SVG (el atributo d de un path).
 * El panel los pone en SVG y la escena los pinta con Path2D: por eso el papel
 * del panel y el que cuelga en el tráiler llevan lo mismo.
 */

const n = (v: number) => +v.toFixed(1);

/** Elipse centrada en 100,100 y girada, para la trama. */
function elipse(rx: number, ry: number, grados: number) {
  const a = (grados * Math.PI) / 180;
  const [x, y] = [n(ry * Math.sin(a)), n(ry * Math.cos(a))];
  const arco = `a${rx} ${ry} ${n(grados)} 1 0`;
  return `M${n(100 + x)} ${n(100 - y)}${arco}${n(-2 * x)} ${n(2 * y)}${arco}${n(2 * x)} ${n(-2 * y)}`;
}

/**
 * Trama de seguridad de los formatos: elipses giradas alrededor de un mismo
 * centro. El hueco de la mitad, de radio 38, es para el escudo. Cuadro de 200×200.
 */
export const TRAMA = [38, 66]
  .flatMap((rx) => Array.from({ length: 24 }, (_, i) => elipse(rx, 96, i * 7.5 + (rx === 66 ? 3.75 : 0))))
  .join('');

/**
 * Qué tanto de la regla llenan esos días, de 0 a 1. No es pareja: el primer
 * cuarto son los 15 días de aviso, que es donde importa ver la diferencia.
 */
export const parteDeLaRegla = (dias: number) => dias / (dias + 45);

/** Campanita de los avisos, en un cuadro de 24×24. El badajo va aparte porque se mueve distinto. */
export const CAMPANA =
  'M12 3.2a1.4 1.4 0 0 1 1.4 1.4v.5a5.6 5.6 0 0 1 4.2 5.4c0 4 .9 5.2 2 6.3.5.5.2 1.4-.6 1.4H5c-.8 0-1.1-.9-.6-1.4 1.1-1.1 2-2.3 2-6.3a5.6 5.6 0 0 1 4.2-5.4v-.5A1.4 1.4 0 0 1 12 3.2z';
export const BADAJO = 'M9.7 19.7a2.4 2.4 0 0 0 4.6 0z';
