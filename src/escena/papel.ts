import { DIAS_DE_AVISO, DOCUMENTOS, porVencer } from '../datos/documentos';
import {
  AGUJA,
  arcoDelReloj,
  BORDE_SELLO,
  CENTRO_SELLO,
  parteDelReloj,
  QR,
  RELOJ,
  TRAMA,
} from '../datos/trazos';
import { LETRA, lienzo } from './lienzo';

const TINTA = '#14204a';
const ALERTA = '#b93a09';
const SELLO = '#5a3fa0';

/** Deja el lienzo con la esquina en x, y, y agrandado, mientras se pinta algo. */
function en(c: CanvasRenderingContext2D, x: number, y: number, escala: number, pintar: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(escala, escala);
  pintar();
  c.restore();
}

function linea(c: CanvasRenderingContext2D, d: string, color: string, grosor: number) {
  c.strokeStyle = color;
  c.lineWidth = grosor;
  c.stroke(new Path2D(d));
}

function mancha(c: CanvasRenderingContext2D, d: string, color: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}

function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, letra: string, color: string) {
  c.font = `${letra} ${LETRA}`;
  c.fillStyle = color;
  c.fillText(t, x, y);
}

/** El documento i como hoja de papel, para colgarlo dentro del tráiler. Es el mismo del panel, parado. */
export const hoja = (i: number) =>
  lienzo(384, 512, (c) => {
    const d = DOCUMENTOS[i]!;
    const urge = porVencer(d);
    const [aviso, parte] = [parteDelReloj(DIAS_DE_AVISO), parteDelReloj(d.dias)];
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = d.papel;
    c.fillRect(0, 0, 384, 512);

    // Trama con el escudo en la mitad.
    en(c, 180, 168, 0.98, () => linea(c, TRAMA, `${d.tinta}8c`, 0.7));
    en(c, 248, 236, 2.5, () => linea(c, d.escudo, d.tinta, 1.9));

    // Pestaña: nombre y vencimiento.
    texto(c, d.corto, 26, 74, `700 ${d.corto.length > 10 ? 46 : 62}px`, TINTA);
    if (urge) {
      c.fillStyle = ALERTA;
      c.beginPath();
      c.roundRect(22, 98, 340, 66, 33);
      c.fill();
    }
    texto(c, `Vence en ${d.dias} días`, urge ? 48 : 26, 143, `650 ${urge ? 38 : 36}px`, urge ? '#ffffff' : TINTA);

    // Reloj de los días que quedan.
    en(c, 6, 186, 1.24, () => {
      c.lineCap = 'butt';
      linea(c, arcoDelReloj(aviso, 1), `${d.tinta}57`, 12);
      linea(c, arcoDelReloj(0, aviso), ALERTA, 12);
      c.translate(RELOJ.x, RELOJ.y);
      c.rotate((parte - 0.5) * Math.PI);
      c.translate(-RELOJ.x, -RELOJ.y);
      mancha(c, AGUJA, TINTA);
      c.beginPath();
      c.arc(RELOJ.x, RELOJ.y, 6.5, 0, Math.PI * 2);
      c.fill();
    });
    c.textAlign = 'center';
    texto(c, `${d.dias} días`, 93, 326, '700 40px', urge ? ALERTA : TINTA);
    c.textAlign = 'left';

    // Renglones.
    d.renglones.forEach(([que, dice], k) => {
      texto(c, que, 26, 368 + k * 48, '500 17px', '#3f4a72');
      texto(c, dice, 26, 390 + k * 48, '650 22px', TINTA);
    });

    en(c, 252, 378, 5.2, () => mancha(c, QR, TINTA));
    c.translate(262, 346);
    c.rotate(-0.24);
    en(c, -46, -46, 0.92, () => {
      linea(c, BORDE_SELLO, SELLO, 2.6);
      c.beginPath();
      c.arc(50, 50, 30, 0, Math.PI * 2);
      c.stroke();
      linea(c, CENTRO_SELLO, SELLO, 2.6);
    });
  });
