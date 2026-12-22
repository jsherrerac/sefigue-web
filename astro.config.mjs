import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sefigue.com',
  devToolbar: { enabled: false },
  // Sin el aviso rojo encima: un error a medio escribir no tapa la página mientras se diseña.
  vite: { build: { chunkSizeWarningLimit: 800 }, server: { hmr: { overlay: false } } },
});
