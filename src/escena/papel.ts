import { DIAS_DE_AVISO, DOCUMENTOS, porVencer } from '../datos/documentos';
import { parteDeLaRegla, TRAMA } from '../datos/trazos';
import { LETRA, lienzo } from './lienzo';

const TINTA = '#14204a';
const LINEA = '#5b669c';
const ALERTA = '#b93a09';

function linea(c: CanvasRenderingContext2D, d: string, x: number, y: number, escala: number, color: string, grosor: number) {
  c.save();
  c.translate(x, y);
  c.scale(escala, escala);
  c.strokeStyle = color;
  c.lineWidth = grosor;
  c.stroke(new Path2D(d));
  c.restore();
}

function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, letra: string, color: string) {
  c.font = `${letra} ${LETRA}`;
  c.fillStyle = color;
  c.fillText(t, x, y);
}

/** El documento i como hoja de papel, para colgarlo dentro del tráiler. Lleva lo mismo que su ficha del panel. */
export const hoja = (i: number) =>
  lienzo(384, 512, (c) => {
    const d = DOCUMENTOS[i]!;
    const urge = porVencer(d);
    const ancho = 332;
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#fafbfe';
    c.fillRect(0, 0, 384, 512);

    linea(c, TRAMA, 196, 130, 0.86, `${LINEA}70`, 0.7);
    linea(c, d.escudo, 257, 191, 2.1, LINEA, 1.4);

    texto(c, d.corto, 26, 72, `700 ${d.corto.length > 10 ? 44 : 56}px`, TINTA);
    c.fillStyle = urge ? ALERTA : TINTA;
    c.fillRect(26, 98, ancho, urge ? 6 : 2);

    texto(c, String(d.dias), 22, 226, '600 104px', urge ? ALERTA : TINTA);
    texto(c, 'días', 28, 266, '600 32px', TINTA);

    // La regla, con la zona de aviso marcada.
    c.fillStyle = LINEA;
    c.fillRect(26, 330, ancho, 2);
    c.fillStyle = ALERTA;
    c.fillRect(26, 328, ancho * parteDeLaRegla(DIAS_DE_AVISO), 6);
    c.beginPath();
    c.arc(26 + ancho * parteDeLaRegla(d.dias), 331, 9, 0, Math.PI * 2);
    c.fillStyle = TINTA;
    c.fill();

    d.renglones.forEach(([que, dice], k) => {
      texto(c, que, 26, 392 + k * 42, '500 20px', LINEA);
      c.textAlign = 'right';
      texto(c, dice, 26 + ancho, 392 + k * 42, '600 22px', TINTA);
      c.textAlign = 'left';
    });
  });
