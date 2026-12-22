import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sefigue.com',
  devToolbar: { enabled: false },
  vite: { build: { chunkSizeWarningLimit: 800 } },
});
