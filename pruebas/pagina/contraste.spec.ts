/** Todo texto se lee: quieto, con el mouse encima y después de tocarlo. */
import { expect, type Page, test } from '@playwright/test';
import { ilegibles, medirContraste } from './contraste';

async function abrir(page: Page, parada: string) {
  await page.goto('/');
  await page.waitForFunction(
    () => {
      const { classList } = document.documentElement;
      return classList.contains('con-escena') && !classList.contains('cargando');
    },
    null,
    { timeout: 20_000 },
  );
  await page.evaluate((id) => {
    document.documentElement.style.scrollBehavior = 'auto';
    if (id !== 'salida') document.getElementById(id)!.scrollIntoView();
  }, parada);
  await page.waitForTimeout(2600);
}

const TOCABLES: Record<string, string> = {
  salida: 'header a, #salida .acciones a, .ruta a, .ruta button',
  papeles: '#papeles button',
  bitacora: '#bitacora button',
  llantas: '#llantas button',
  llegada: 'header a, #llegada .acciones a, .ruta a, .ruta button',
};

test.describe('con el mouse encima el texto se sigue leyendo', () => {
  test.skip(({ isMobile }) => isMobile, 'en celular no hay mouse');

  for (const [parada, selector] of Object.entries(TOCABLES))
    test(parada, async ({ page }) => {
      test.slow();
      await abrir(page, parada);
      const malos: string[] = [];
      let medidos = 0;
      for (const b of await page.locator(selector).all()) {
        if (!(await b.evaluate((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })))) continue;
        await b.hover();
        await page.waitForTimeout(420);
        const medidas = await medirContraste(page, b);
        medidos += medidas.length;
        malos.push(...ilegibles(medidas));
      }
      expect(medidos).toBeGreaterThan(0);
      expect(malos).toEqual([]);
    });
});

test.describe('los paneles se leen enteros', () => {
  test('cada papel abierto', async ({ page }) => {
    test.slow();
    await abrir(page, 'papeles');
    for (let i = 0; i < 5; i++) {
      await page.locator(`[data-documento="${i}"]`).click();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(1100);
      const malos = ilegibles(await medirContraste(page, page.locator('#panel-papeles')));
      expect.soft(malos, `papel ${i + 1}`).toEqual([]);
    }
  });

  test('la bitácora, entera y con la cadena rota', async ({ page }) => {
    await abrir(page, 'bitacora');
    const panel = page.locator('#panel-bitacora');
    expect.soft(ilegibles(await medirContraste(page, panel)), 'entera').toEqual([]);
    await page.locator('[data-renglon="1"] button').click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(1500);
    expect.soft(ilegibles(await medirContraste(page, panel)), 'rota').toEqual([]);
  });

  test('las llantas, una buena y una que rindió poco', async ({ page }) => {
    await abrir(page, 'llantas');
    const panel = page.locator('#panel-llantas');
    for (const i of [1, 21]) {
      await page.locator(`[data-llanta="${i}"]`).click();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(1500);
      expect.soft(ilegibles(await medirContraste(page, panel)), `llanta ${i + 1}`).toEqual([]);
    }
  });
});
