/**
 * Saca de la propia página la imagen para compartir (public/og.jpg) y las del README.
 * Uso, con la página corriendo: node scripts/imagenes.mjs [url]
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4331/';
await mkdir('docs', { recursive: true });
const navegador = await chromium.launch({
  channel: process.env.NAVEGADOR ?? 'chrome',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'],
});

async function abrir(width, height, estilo = '') {
  const pagina = await navegador.newPage({ viewport: { width, height } });
  await pagina.goto(url);
  await pagina.waitForSelector('html.con-escena:not(.cargando)');
  await pagina.addStyleTag({ content: `html { scroll-behavior: auto !important; } ${estilo}` });
  await pagina.waitForTimeout(3800);
  return pagina;
}

const og = await abrir(1200, 630, '.ruta, .encabezado .enlace, .acciones { display: none !important; }');
await og.screenshot({ path: 'public/og.jpg', quality: 86 });

const pagina = await abrir(1280, 800);
for (const id of ['salida', 'papeles', 'bitacora', 'llantas']) {
  await pagina.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
  await pagina.waitForTimeout(2300);
  if (id === 'bitacora') {
    await pagina.locator('[data-renglon="2"] button').click();
    await pagina.mouse.move(1270, 10);
    await pagina.waitForTimeout(900);
  }
  await pagina.screenshot({ path: `docs/${id}.jpg`, quality: 82 });
}
await navegador.close();
