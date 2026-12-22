import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const { headers } = JSON.parse(leer('vercel.json')) as {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};
const politica = headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')!.value;

describe('política de seguridad del contenido', () => {
  it('autoriza cada script escrito dentro de la página por su huella', () => {
    const scripts = [...leer('src/pages/index.astro').matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, codigo] of scripts)
      expect(politica).toContain(`'sha256-${createHash('sha256').update(codigo!).digest('base64')}'`);
  });

  it('no deja correr scripts sueltos ni traer nada de otros sitios', () => {
    const reglas = Object.fromEntries(politica.split(';').map((r) => r.trim().split(/ (.*)/s).slice(0, 2)));
    expect(reglas['default-src']).toBe("'none'");
    expect(reglas['script-src']).not.toMatch(/unsafe|https?:|\*/);
    expect(politica).not.toMatch(/https?:/);
    expect(reglas['frame-ancestors']).toBe("'none'");
  });
});
