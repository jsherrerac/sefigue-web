/**
 * Fotos de cada parada para revisar el diseño con los ojos.
 * Uso: node scripts/capturas.mjs [url] [ancho|alto|todo] [paradas separadas por coma]
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4331/';
const cual = process.argv[3] ?? 'todo';
const paradas = (process.argv[4] ?? 'salida,papeles,bitacora,llantas,llegada').split(',');
const TAMANOS = {
  ancho: { viewport: { width: 1440, height: 900 } },
  alto: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
};

await mkdir('capturas', { recursive: true });
const navegador = await chromium.launch({
  channel: process.env.NAVEGADOR ?? 'chrome',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
await Promise.all(
  Object.entries(TAMANOS)
    .filter(([k]) => cual === 'todo' || cual === k)
    .map(async ([nombre, opciones]) => {
      const pagina = await navegador.newPage(opciones);
      pagina.on('console', (m) => {
        if (['error', 'warning'].includes(m.type())) console.log(`[${nombre}] ${m.type()}: ${m.text().slice(0, 1200)}`);
      });
      pagina.on('pageerror', (e) => console.log(`[${nombre}] ${e.stack}`));
      await pagina.goto(url);
      await pagina.waitForSelector('html.con-escena:not(.cargando)', { timeout: 20000 }).catch(() => console.log('sin escena'));
      await pagina.waitForTimeout(3600);
      for (const id of paradas) {
        await pagina.evaluate((id) => {
          document.documentElement.style.scrollBehavior = 'auto';
          document.getElementById(id).scrollIntoView();
        }, id);
        await pagina.waitForTimeout(id === 'salida' ? 300 : 2300);
        await pagina.screenshot({ path: `capturas/${nombre}-${id}.png` });
      }
      if (process.argv[5]) {
        // Mitad de cada tramo y la cadena rota.
        for (const [i, id] of paradas.slice(1).entries()) {
          await pagina.evaluate((id) => {
            const s = document.getElementById(id);
            scrollTo(0, s.getBoundingClientRect().top + scrollY - innerHeight * 0.55);
          }, id);
          await pagina.waitForTimeout(1600);
          await pagina.screenshot({ path: `capturas/${nombre}-tramo${i + 1}.png` });
        }
        await pagina.evaluate(() => document.getElementById('bitacora').scrollIntoView());
        await pagina.waitForTimeout(2200);
        await pagina.locator('[data-renglon="2"] button').click();
        await pagina.waitForTimeout(900);
        await pagina.screenshot({ path: `capturas/${nombre}-rota.png` });
      }
      const gpu = await pagina.evaluate(() => {
        const g = document.createElement('canvas').getContext('webgl2');
        const e = g?.getExtension('WEBGL_debug_renderer_info');
        return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'sin webgl';
      });
      console.log(nombre, gpu);
    }),
);
await navegador.close();
