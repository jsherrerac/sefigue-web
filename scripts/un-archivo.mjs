/**
 * Empaca la página entera (letra, estilos y escena) en un solo HTML para
 * compartirla sin servidor. Compila sin el número de WhatsApp.
 * Uso: node scripts/un-archivo.mjs → dist-unico/sefigue.html
 */
import { execFileSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const SALIDA = 'dist-unico';
execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', SALIDA], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, PUBLIC_WHATSAPP: '' },
});

const activos = `${SALIDA}/_astro/`;
const archivos = await readdir(activos);
const enDatos = async (ruta, tipo) => `data:${tipo};base64,${(await readFile(ruta)).toString('base64')}`;
let html = await readFile(`${SALIDA}/index.html`, 'utf8');

/** Cambia un trozo que tiene que estar: si Astro cambia su salida, falla aquí y no en el navegador. */
function cambiar(patron, por) {
  if (!patron.test(html)) throw new Error(`No encontré ${patron} en el HTML compilado`);
  html = html.replace(patron, () => por);
}

let css = await readFile(activos + archivos.find((a) => a.endsWith('.css')), 'utf8');
for (const letra of archivos.filter((a) => a.endsWith('.woff2')))
  css = css.replaceAll(`/_astro/${letra}`, await enDatos(activos + letra, 'font/woff2'));

const entrada = /<script type="module" src="\/_astro\/([^"]+)"><\/script>/;
const {
  outputFiles: [js],
} = await build({
  entryPoints: [activos + html.match(entrada)[1]],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
});

cambiar(/<link rel="stylesheet"[^>]*>/, `<style>${css}</style>`);
cambiar(/<link rel="preload"[^>]*>/, '');
cambiar(/href="\/favicon\.svg"/, `href="${await enDatos('public/favicon.svg', 'image/svg+xml')}"`);
cambiar(entrada, `<script type="module">${js.text.replaceAll('</script', '<\\/script')}</script>`);
cambiar(
  /<\/title>/,
  '</title><meta name="claude:search" content="Página de presentación de Sefigue, software para transportadoras de carga. El scroll es un viaje de Bogotá a Honda, de noche a día, con una mula en 3D. Se eligen papeles por vencerse, se altera una bitácora sellada y se revisan las 22 llantas de la mula.">',
);
if (html.includes('/_astro/')) throw new Error('Quedó un archivo por fuera del HTML');

await writeFile(`${SALIDA}/sefigue.html`, html);
console.log(`${SALIDA}/sefigue.html: ${Math.round(html.length / 1024)} KB`);
