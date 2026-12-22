import { LETRA, lienzo } from './lienzo';

/** El costado del tráiler con el nombre. */
export const costado = () =>
  lienzo(2048, 456, (c) => {
    c.fillStyle = '#eef1f4';
    c.fillRect(0, 0, 2048, 456);
    c.fillStyle = 'rgba(20, 32, 74, 0.10)';
    for (let x = 0; x < 2048; x += 51.2) c.fillRect(x, 0, 3, 456);
    c.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let x = 4; x < 2048; x += 51.2) c.fillRect(x, 0, 2, 456);
    c.fillStyle = '#14204a';
    c.textBaseline = 'alphabetic';
    c.font = `700 292px ${LETRA}`;
    c.letterSpacing = '-10px';
    c.fillText('Sefigue', 150, 312);
    c.letterSpacing = '0px';
    c.font = `500 50px ${LETRA}`;
    c.fillText('Software para transportadoras', 1180, 312);
  });
