/**
 * ¿Se lee? Compara el color de cada texto con lo que de verdad se ve detrás.
 *
 * Los paneles son de vidrio y detrás se mueve una escena: el fondo no sale del
 * CSS, hay que mirarlo. Se borra solo la tinta de las letras, se toma una foto
 * y se mide contra esos píxeles.
 */
import type { Locator, Page } from '@playwright/test';

export interface Medida {
  texto: string;
  /** Contraste más bajo sobre el que cae el texto. */
  minimo: number;
  /** Lo que pide la norma AA para ese tamaño. */
  pide: number;
}

export async function medirContraste(page: Page, zona: Locator): Promise<Medida[]> {
  const textos = await zona.evaluateAll((zonas) => {
    const salida: Array<{ texto: string; color: number[]; pide: number; cajas: number[][] }> = [];
    const lapiz = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const leerColor = (css: string) => {
      lapiz.clearRect(0, 0, 1, 1);
      lapiz.fillStyle = css;
      lapiz.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = lapiz.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    for (const z of zonas) {
      const paseo = document.createTreeWalker(z, NodeFilter.SHOW_TEXT);
      for (let n = paseo.nextNode(); n; n = paseo.nextNode()) {
        const padre = n.parentElement!;
        const texto = n.textContent!.trim();
        if (!texto || !padre.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const estilo = getComputedStyle(padre);
        const tamano = parseFloat(estilo.fontSize);
        // Texto solo para lectores de pantalla: ocupa un píxel y nadie lo ve.
        let oculto = false;
        for (let e: Element | null = padre; e && e !== z.parentElement; e = e.parentElement)
          oculto ||= getComputedStyle(e).clipPath.startsWith('inset(50%');
        if (oculto) continue;
        // Letra decorativa: escondida para quien no ve y tan chiquita que es textura.
        if (tamano < 9 && padre.closest('[aria-hidden="true"]')) continue;
        const rango = document.createRange();
        rango.selectNodeContents(n);
        const cajas = [...rango.getClientRects()]
          .filter((r) => r.width > 3 && r.height > 3)
          // Lo que tapa el tablero o un botón fijo, aunque sea a medias, se lee al seguir bajando.
          .filter((r) =>
            [0.1, 0.5, 0.9].every((k) => {
              const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * k);
              return !e || z.contains(e) || e.contains(z);
            }),
          )
          .map((r) => [r.left, r.top, r.width, r.height]);
        if (!cajas.length) continue;
        const color = leerColor(padre instanceof SVGElement ? estilo.fill : estilo.webkitTextFillColor);
        let opacidad = 1;
        for (let e: Element | null = padre; e; e = e.parentElement) opacidad *= parseFloat(getComputedStyle(e).opacity);
        color[3]! *= opacidad;
        const grande = tamano >= 24 || (tamano >= 18.66 && parseInt(estilo.fontWeight) >= 700);
        salida.push({ texto: texto.slice(0, 40), color, pide: grande ? 3 : 4.5, cajas });
      }
    }
    return salida;
  });
  if (!textos.length) return [];

  const sinTinta = await page.addStyleTag({
    content: `*, *::before, *::after { -webkit-text-fill-color: transparent !important; transition: none !important; }
      svg text, svg tspan { fill: transparent !important; }`,
  });
  const foto = (await page.screenshot({ scale: 'css' })).toString('base64');
  await sinTinta.evaluate((e) => (e as HTMLElement).remove());

  return page.evaluate(
    async ({ foto, textos }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${foto}`;
      await img.decode();
      const l = document.createElement('canvas');
      l.width = img.width;
      l.height = img.height;
      const c = l.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(img, 0, 0);
      const { data } = c.getImageData(0, 0, l.width, l.height);
      const luz = (r: number, g: number, b: number) => {
        const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const medidas: Array<{ texto: string; minimo: number; pide: number }> = [];
      for (const { texto, color, pide, cajas } of textos) {
        const [r, g, b, a] = color as [number, number, number, number];
        const valores: number[] = [];
        for (const [x, y, w, h] of cajas as Array<[number, number, number, number]>)
          for (let i = 0; i < 24; i++)
            for (let j = 0; j < 5; j++) {
              const px = Math.round(x + ((i + 0.5) / 24) * w);
              const py = Math.round(y + (0.2 + (j / 4) * 0.6) * h);
              if (px < 0 || py < 0 || px >= l.width || py >= l.height) continue;
              const k = (py * l.width + px) * 4;
              const f = [data[k]!, data[k + 1]!, data[k + 2]!] as const;
              const fondo = luz(...f);
              const letra = luz(r * a + f[0] * (1 - a), g * a + f[1] * (1 - a), b * a + f[2] * (1 - a));
              valores.push((Math.max(fondo, letra) + 0.05) / (Math.min(fondo, letra) + 0.05));
            }
        if (!valores.length) continue;
        valores.sort((p, q) => p - q);
        // Se perdona el 3 % más bajo: una estrella o un filo no tapan una palabra.
        medidas.push({ texto, minimo: valores[Math.floor(valores.length * 0.03)]!, pide });
      }
      return medidas;
    },
    { foto, textos },
  );
}

/** Los textos que no se leen, listos para comparar con una lista vacía. */
export const ilegibles = (medidas: Medida[]) =>
  medidas.filter((m) => m.minimo < m.pide).map((m) => `«${m.texto}» ${m.minimo.toFixed(2)} de ${m.pide}`);
