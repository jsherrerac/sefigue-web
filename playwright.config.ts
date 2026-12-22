import { defineConfig, devices } from '@playwright/test';

// Usa el Chrome instalado, con la tarjeta gráfica, para probar la escena de verdad.
const chrome = {
  channel: 'chrome',
  launchOptions: { args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [] },
};

// PAGINA=https://… corre las mismas pruebas contra una página ya publicada.
const publicada = process.env.PAGINA;

export default defineConfig({
  testDir: 'pruebas/pagina',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  reporter: [['line'], ['json', { outputFile: 'test-results/informe.json' }]],
  use: { baseURL: publicada ?? 'http://localhost:4332' },
  webServer: publicada ? undefined : {
    command: 'npx astro preview --port 4332',
    url: 'http://localhost:4332',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...chrome } },
    { name: 'celular', use: { ...devices['Pixel 7'], ...chrome } },
  ],
});
