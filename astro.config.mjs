import { defineConfig } from 'astro/config';

// Vercel avisa cuál es el dominio principal del proyecto. Así la vista previa
// al compartir el enlace funciona desde ya, y el día que se conecte sefigue.com
// cambia sola.
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'sefigue.com';

export default defineConfig({
  site: `https://${dominio}`,
  devToolbar: { enabled: false },
  // Sin el aviso rojo encima: un error a medio escribir no tapa la página mientras se diseña.
  vite: { build: { chunkSizeWarningLimit: 800 }, server: { hmr: { overlay: false } } },
});
