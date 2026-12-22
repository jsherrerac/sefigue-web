import { DOCUMENTOS, porVencer } from '../datos/documentos';
import { LETRA, lienzo } from './lienzo';

/** El documento i como hoja de papel, para colgarlo dentro del tráiler. */
export const hoja = (i: number) =>
  lienzo(384, 512, (c) => {
    const d = DOCUMENTOS[i]!;
    c.fillStyle = d.papel;
    c.fillRect(0, 0, 384, 512);
    c.fillStyle = '#14204a';
    c.font = `700 ${d.corto.length > 10 ? 43 : 56}px ${LETRA}`;
    c.fillText(d.corto, 30, 82);
    c.fillStyle = 'rgba(20, 32, 74, 0.72)';
    c.font = `500 24px ${LETRA}`;
    c.fillText(d.de === 'vehículo' ? 'Del vehículo' : 'Del conductor', 30, 120);
    c.fillStyle = 'rgba(20, 32, 74, 0.20)';
    const anchos = [300, 324, 262, 312, 190, 324, 284, 228];
    anchos.forEach((a, k) => c.fillRect(30, 158 + k * 26, a, 9));
    c.fillStyle = porVencer(d) ? '#c2410c' : '#14204a';
    c.fillRect(0, 396, 384, 116);
    c.fillStyle = '#ffffff';
    c.font = `600 38px ${LETRA}`;
    c.fillText(`Vence en ${d.dias} días`, 30, 467);
  });
