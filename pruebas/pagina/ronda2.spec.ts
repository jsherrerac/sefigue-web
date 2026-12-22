/**
 * Lo que pidió el cliente en la segunda ronda: pantalla de carga, botones que
 * crecen con el mouse y un final que se lee.
 */
import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page, test } from '@playwright/test';

const lista = (page: Page) =>
  page.waitForFunction(
    () => {
      const { classList } = document.documentElement;
      return classList.contains('con-escena') && !classList.contains('cargando');
    },
    null,
    { timeout: 20_000 },
  );

async function abrir(page: Page) {
  await page.goto('/');
  await lista(page);
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
}

const ir = (page: Page, id: string) =>
  page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id).then(() => page.waitForTimeout(1500));

test.describe('pantalla de carga', () => {
  test('tapa la página mientras llega la mula y después se quita', async ({ page }) => {
    // La escena se retiene un momento para alcanzar a ver la pantalla de carga.
    let soltar = () => {};
    const retenida = new Promise<void>((r) => (soltar = r));
    await page.route(/mundo.*\.js/, async (r) => {
      await retenida;
      await r.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.carga')).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/cargando/);
    soltar();
    await lista(page);
    await expect(page.locator('.carga')).toBeHidden({ timeout: 4000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('si la escena falla, la página aparece de una vez', async ({ page }) => {
    await page.route(/mundo.*\.js/, (r) => r.abort());
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveClass(/cargando/, { timeout: 3000 });
    await expect(page.locator('.carga')).toBeHidden();
    await page.getByRole('button', { name: /Póliza/ }).click();
    await expect(page.locator('#aviso')).toContainText('cuando falten 15 días');
  });

  test('si la escena nunca responde, nadie queda atrapado', async ({ page }) => {
    await page.route(/mundo.*\.js/, () => {});
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.carga')).toBeHidden({ timeout: 11_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('todo crece con el mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'en celular no hay mouse');

  /** Cuánto se agranda un elemento al ponerle el mouse encima. */
  async function crecimiento(page: Page, e: Locator) {
    await page.mouse.move(2, 2);
    await page.waitForTimeout(450);
    const antes = (await e.boundingBox())!;
    await e.hover();
    await page.waitForTimeout(700);
    return (await e.boundingBox())!.width / antes.width;
  }

  const PIEZAS: Array<[nombre: string, parada: string, selector: string, minimo: number]> = [
    ['botón principal', 'salida', '#salida .boton', 1.04],
    ['segundo botón', 'salida', '#salida .boton.claro', 1.04],
    ['papel', 'papeles', '[data-documento="2"]', 1.01],
    ['cambiar un renglón', 'bitacora', '[data-renglon="1"] button', 1.04],
    ['llanta', 'llantas', '[data-llanta="7"]', 1.1],
    ['parada del tablero', 'salida', '.paradas a[href="#llantas"]', 1.02],
    ['freno', 'salida', '#freno', 1.03],
    ['botón del final', 'llegada', '#llegada .boton', 1.03],
  ];
  for (const [nombre, parada, selector, minimo] of PIEZAS)
    test(nombre, async ({ page }) => {
      await abrir(page);
      if (parada !== 'salida') await ir(page, parada);
      else await page.waitForTimeout(1800);
      expect(await crecimiento(page, page.locator(selector).first())).toBeGreaterThan(minimo);
    });
});

for (const [ancho, alto] of [
  [2027, 970],
  [1536, 728],
  [1366, 650],
  [390, 844],
  [320, 640],
] as const)
  test(`al final del scroll se ve todo el cierre a ${ancho}×${alto}`, async ({ page, isMobile }) => {
    test.skip(isMobile !== ancho < 900, 'cada tamaño en su equipo');
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(3500);
    const techo = await page.locator('.ruta').evaluate((e) => e.getBoundingClientRect().top);
    const fuera = await page.locator('#llegada :is(h2, p, .boton)').evaluateAll(
      (els, techo) =>
        els
          .map((e) => ({ texto: e.textContent!.trim().slice(0, 40), r: e.getBoundingClientRect() }))
          .filter(({ r }) => r.top < 0 || r.bottom > techo + 1 || r.left < 0 || r.right > innerWidth + 1)
          .map(({ texto, r }) => `${texto}: ${Math.round(r.top)} a ${Math.round(r.bottom)}`),
      techo,
    );
    expect(fuera).toEqual([]);
    // Y se ve: estar en su sitio no basta si sigue transparente.
    const tenues = await page.locator('#llegada :is(h2, p, .boton)').evaluateAll((els) =>
      els
        .map((e) => {
          let o = 1;
          for (let x: Element | null = e; x; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity);
          return { texto: e.textContent!.trim().slice(0, 30), o };
        })
        .filter(({ o }) => o < 0.99),
    );
    expect(tenues).toEqual([]);
  });

test('la página corre con la política de seguridad que manda Vercel', async ({ page }) => {
  const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    headers: Array<{ headers: Array<{ key: string; value: string }> }>;
  };
  const cabeceras = Object.fromEntries(headers.flatMap((h) => h.headers).map((h) => [h.key.toLowerCase(), h.value]));
  await page.route('/', async (r) => {
    const response = await r.fetch();
    await r.fulfill({ response, headers: { ...response.headers(), ...cabeceras } });
  });
  const problemas: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problemas.push(m.text()));
  page.on('pageerror', (e) => problemas.push(e.message));
  await abrir(page);
  for (const id of ['papeles', 'bitacora', 'llantas', 'llegada']) await ir(page, id);
  expect(problemas).toEqual([]);
});

test.describe('la página se siente suave', () => {
  test.skip(({ isMobile }) => isMobile, 'es del mouse');

  test('la rueda baja repartida y nada la secuestra', async ({ page }) => {
    await abrir(page);
    await page.mouse.move(700, 300);
    await page.evaluate(() => {
      const v = window as unknown as { ys: number[] };
      v.ys = [];
      const anotar = () => {
        v.ys.push(scrollY);
        requestAnimationFrame(anotar);
      };
      anotar();
    });
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(1200);
    const ys = await page.evaluate(() => (window as unknown as { ys: number[] }).ys);
    const saltos = ys.slice(1).map((y, i) => y - ys[i]!);
    expect(Math.min(...saltos), 'nunca se devuelve').toBeGreaterThanOrEqual(-0.5);
    expect(Math.max(...saltos), 'ningún cuadro se traga el recorrido').toBeLessThan(120);
    expect(Math.round(ys.at(-1)!)).toBe(360);

    // Con la rueda todavía en marcha, un enlace manda.
    await page.mouse.wheel(0, 720);
    await page.locator('.paradas a[href="#llantas"]').click();
    await expect(page.locator('.paradas a[href="#llantas"]')).toHaveAttribute('aria-current', 'step', { timeout: 8000 });
  });

  test('entre dos paradas los textos no se cortan contra el tablero', async ({ page }) => {
    await abrir(page);
    const visibles = await page.evaluate(async () => {
      const papeles = document.getElementById('papeles')!;
      const fin = papeles.offsetTop + papeles.offsetHeight;
      scrollTo(0, fin - innerHeight * 0.5);
      await new Promise((r) => setTimeout(r, 300));
      return ['#papeles .entrada', '#papeles .hoja', '#bitacora .entrada', '#bitacora .hoja'].map((s) =>
        parseFloat(getComputedStyle(document.querySelector(s)!).opacity),
      );
    });
    for (const o of visibles) expect(o).toBeLessThan(0.2);
  });

  test('con el teclado, lo enfocado nunca queda a medio aparecer', async ({ page }) => {
    await abrir(page);
    await page.locator('#salida .acciones a').last().focus();
    const nublados: string[] = [];
    let paneles = 0;
    for (let i = 0; i < 44; i++) {
      await page.keyboard.press('Tab');
      // Se le da hasta medio segundo: al saltar de parada la página necesita unos cuadros.
      const t = await page.evaluate(async () => {
        const e = document.activeElement!;
        const hoja = e.closest('.hoja');
        if (!hoja) return null;
        const nombre = e.getAttribute('aria-label') ?? e.textContent!.trim();
        const limite = performance.now() + 500;
        for (;;) {
          let o = 1;
          for (let x: Element | null = hoja; x; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity);
          if (o >= 0.99 || performance.now() > limite) return { nombre, o };
          await new Promise(requestAnimationFrame);
        }
      });
      if (!t) continue;
      paneles++;
      if (t.o < 0.99) nublados.push(`${t.nombre}: ${t.o.toFixed(2)}`);
    }
    expect(paneles).toBeGreaterThan(20);
    expect(nublados).toEqual([]);
  });
});
