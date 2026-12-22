/**
 * Los dibujos de los papeles, como trazos de SVG (el atributo d de un path).
 * El panel los pone en SVG y la escena los pinta con Path2D: por eso el papel
 * de la mano y el que cuelga en el tráiler son el mismo.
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

/** Borde del sello: un círculo de 24 ondas. Cuadro de 100×100. */
export const BORDE_SELLO =
  Array.from({ length: 24 }, (_, i) => {
    const en = (k: number, r: number) => {
      const a = (k / 48) * Math.PI * 2;
      return `${n(50 + r * Math.cos(a))} ${n(50 + r * Math.sin(a))}`;
    };
    return `${i ? '' : `M${en(0, 45)}`}Q${en(i * 2 + 1, 52)} ${en(i * 2 + 2, 45)}`;
  }).join('') + 'Z';

/** Cordillera con la carretera debajo: lo que va en la mitad del sello. Cuadro de 100×100. */
export const CENTRO_SELLO = 'M31 58l12-19 7 10 6-8 13 17zM34 65h8M46 65h8M58 65h8';

const LADO_QR = 21;

/** Código QR falso: tiene las tres esquinas de siempre y relleno al azar. No lleva a ningún lado. */
export const QR = (() => {
  let azar = 40_611;
  const alAzar = () => {
    azar ^= azar << 13;
    azar ^= azar >>> 17;
    azar ^= azar << 5;
    return (azar & 7) > 3;
  };
  const oscuro = (x: number, y: number) => {
    const relleno = alAzar();
    for (const [cx, cy] of [[3, 3], [17, 3], [3, 17]] as const) {
      const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (d <= 4) return d < 2 || d === 3;
    }
    return relleno;
  };
  let trazo = '';
  for (let y = 0; y < LADO_QR; y++)
    for (let x = 0; x < LADO_QR; x++) if (oscuro(x, y)) trazo += `M${x} ${y}h1v1h-1z`;
  return trazo;
})();

/**
 * Reloj de los días que quedan, como el del tanque: el centro está en 70,70 y
 * la aguja va de la izquierda (vencido) a la derecha. Cuadro de 140×80.
 */
export const RELOJ = { x: 70, y: 70, radio: 50 };

/** Qué tanto del reloj llenan esos días, de 0 a 1. No es parejo: el primer cuarto son los 15 días de aviso. */
export const parteDelReloj = (dias: number) => dias / (dias + 45);

/** Punto del reloj a esa parte del recorrido, a la distancia dada del centro. */
export function enReloj(parte: number, radio = RELOJ.radio) {
  const a = Math.PI * (1 - parte);
  return { x: n(RELOJ.x + radio * Math.cos(a)), y: n(RELOJ.y - radio * Math.sin(a)) };
}

export function arcoDelReloj(desde: number, hasta: number) {
  const [a, b] = [enReloj(desde), enReloj(hasta)];
  return `M${a.x} ${a.y}A${RELOJ.radio} ${RELOJ.radio} 0 0 1 ${b.x} ${b.y}`;
}

export const AGUJA = 'M66.5 70L69 27q1-2 2 0L73.5 70z';

/** Campanita de los avisos, en un cuadro de 24×24. El badajo va aparte porque se mueve distinto. */
export const CAMPANA =
  'M12 3.2a1.4 1.4 0 0 1 1.4 1.4v.5a5.6 5.6 0 0 1 4.2 5.4c0 4 .9 5.2 2 6.3.5.5.2 1.4-.6 1.4H5c-.8 0-1.1-.9-.6-1.4 1.1-1.1 2-2.3 2-6.3a5.6 5.6 0 0 1 4.2-5.4v-.5A1.4 1.4 0 0 1 12 3.2z';
export const BADAJO = 'M9.7 19.7a2.4 2.4 0 0 0 4.6 0z';
