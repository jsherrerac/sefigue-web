import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const PARADAS = ['salida', 'papeles', 'bitacora', 'llantas', 'llegada'];

async function conEscena(page: Page) {
  await page.goto('/');
  await page.waitForSelector('html.con-escena:not(.cargando)', { timeout: 20_000 });
}

/** Salta a una parada sin la animación del scroll y espera a que la cámara llegue. */
async function irA(page: Page, id: string) {
  await page.evaluate((id) => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.getElementById(id)!.scrollIntoView();
  }, id);
  await expect(page.locator(`.paradas a[href="#${id}"]`)).toHaveAttribute('aria-current', 'step');
  await page.waitForTimeout(1800);
  // En Honda el mensaje se enciende cuando la cámara termina de llegar al tráiler.
  if (id === 'llegada')
    await page.waitForFunction(() => {
      const s = document.getElementById('llegada')!;
      return !s.classList.contains('montada') || Number(getComputedStyle(s).getPropertyValue('--puesto')) > 0.99;
    });
}

/** Cuántos píxeles cambian entre dos fotos. Una diferencia de 2 sobre 255 es ruido de la tarjeta gráfica. */
const pixelesDistintos = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (fotos) => {
      const [x, y] = await Promise.all(
        fotos.map(async (f) => {
          const img = new Image();
          img.src = `data:image/png;base64,${f}`;
          await img.decode();
          const l = new OffscreenCanvas(img.width, img.height);
          const c = l.getContext('2d')!;
          c.drawImage(img, 0, 0);
          return c.getImageData(0, 0, l.width, l.height).data;
        }),
      );
      let n = 0;
      for (let i = 0; i < x!.length; i += 4)
        if ([0, 1, 2].some((k) => Math.abs(x![i + k]! - y![i + k]!) > 2)) n++;
      return n;
    },
    [a.toString('base64'), b.toString('base64')],
  );

async function movimiento(page: Page) {
  // La mitad de arriba basta: ahí están el cielo, los árboles y la mula.
  const { width, height } = page.viewportSize()!;
  const foto = () => page.screenshot({ scale: 'css', clip: { x: 0, y: 0, width, height: Math.round(height / 2) } });
  const a = await foto();
  await page.waitForTimeout(700);
  return pixelesDistintos(page, a, await foto());
}

const quedaQuieta = (page: Page) => expect.poll(() => movimiento(page), { timeout: 20_000 }).toBe(0);

test('no hay errores ni peticiones a otros sitios', async ({ page, baseURL }) => {
  const problemas: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problemas.push(m.text()));
  page.on('pageerror', (e) => problemas.push(e.message));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== new URL(baseURL!).origin) problemas.push(r.url());
  });
  await conEscena(page);
  for (const id of PARADAS) await irA(page, id);
  expect(problemas).toEqual([]);
});

test('sin fallas de accesibilidad', async ({ page }) => {
  await conEscena(page);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
});

test('el texto se lee sobre la escena en cada parada', async ({ page }) => {
  test.slow();
  await conEscena(page);
  await page.waitForTimeout(3400);
  for (const id of PARADAS) {
    await irA(page, id);
    const textos = await page.locator(`#${id} :is(h1, h2, .guia, .cierre p, .acciones .enlace)`).evaluateAll((els) =>
      els.map((e) => {
        const rango = document.createRange();
        rango.selectNodeContents(e);
        const cajas = [...rango.getClientRects()].map((r) => [r.left, r.top, r.width, r.height]);
        const c = getComputedStyle(e);
        const grande = parseFloat(c.fontSize) >= 24;
        return { texto: e.textContent!.trim().slice(0, 40), color: c.color, grande, cajas };
      }),
    );
    // Foto del fondo solo, con el texto invisible.
    const estilo = await page.addStyleTag({
      content: `main :is(h1, h2, p, a) { color: transparent !important; text-decoration-color: transparent !important; }`,
    });
    const foto = (await page.screenshot({ scale: 'css' })).toString('base64');
    await estilo.evaluate((e) => (e as HTMLElement).remove());
    const { malos, medidas } = await page.evaluate(
      async ({ foto, textos }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${foto}`;
        await img.decode();
        const l = document.createElement('canvas');
        l.width = img.width;
        l.height = img.height;
        const c = l.getContext('2d', { willReadFrequently: true })!;
        c.drawImage(img, 0, 0);
        const luz = (rgb: ArrayLike<number>) => {
          const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(rgb[0]!) + 0.7152 * f(rgb[1]!) + 0.0722 * f(rgb[2]!);
        };
        const techo = document.querySelector('.ruta')!.getBoundingClientRect().top;
        const malos: string[] = [];
        const medidas: string[] = [];
        for (const t of textos) {
          const lt = luz(t.color.match(/[\d.]+/g)!.map(Number));
          const valores: number[] = [];
          for (const [x, y, w, h] of t.cajas) {
            for (let i = 0; i < 24; i++)
              for (let j = 0; j < 4; j++) {
                const px = Math.round(x! + ((i + 0.5) / 24) * w!);
                const py = Math.round(y! + ((j + 0.5) / 4) * h!);
                if (px < 0 || py < 0 || px >= l.width || py >= techo) continue;
                const lf = luz(c.getImageData(px, py, 1, 1).data);
                valores.push((Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05));
              }
          }
          if (!valores.length) continue;
          valores.sort((a, b) => a - b);
          // Se perdona el 2 % más bajo: una estrella o un filo no tapan una palabra.
          const minimo = valores[Math.floor(valores.length * 0.02)]!;
          medidas.push(`${minimo.toFixed(1)} ${t.texto}`);
          if (minimo < (t.grande ? 3 : 4.5)) malos.push(`${t.texto} → ${minimo.toFixed(2)}`);
        }
        return { malos, medidas };
      },
      { foto, textos },
    );
    expect.soft(medidas.length, `${id}: se midió algún texto`).toBeGreaterThan(0);
    expect.soft(malos, id).toEqual([]);
    test.info().annotations.push({ type: `contraste ${id}`, description: medidas.join(' | ') });
  }
});

test('elegir un papel cambia el aviso', async ({ page }) => {
  await conEscena(page);
  await page.getByRole('button', { name: /Póliza/ }).click();
  await expect(page.getByRole('button', { name: /Póliza/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#aviso')).toContainText('cuando falten 15 días');
});

test('cambiar un renglón rompe la cadena y se puede deshacer', async ({ page }) => {
  await conEscena(page);
  const antes = await page.locator('.sello').allTextContents();
  await page.getByRole('button', { name: /Cambiar el renglón 3/ }).click();
  await expect(page.locator('tr.rota')).toHaveCount(3);
  await expect(page.locator('#resultado')).toHaveText('El sello 3 ya no coincide con el guardado, ni los 2 que siguen.');
  await page.getByRole('button', { name: 'Dejar como estaba' }).click();
  await expect(page.locator('tr.rota')).toHaveCount(0);
  expect(await page.locator('.sello').allTextContents()).toEqual(antes);
  await expect(page.getByRole('button', { name: /Cambiar el renglón 3/ })).toBeFocused();
});

test('elegir una llanta muestra su hoja de vida', async ({ page }) => {
  await conEscena(page);
  await page.getByRole('button', { name: 'Posición 22, rindió menos de 40.000 km' }).click();
  await expect(page.locator('#vida h3')).toContainText('posición 22: tráiler, lado derecho, por fuera');
  await expect(page.locator('.croquis [aria-pressed="true"]')).toHaveCount(1);
});

test('tocar una llanta en la escena la elige en el panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'en celular se prueba con el panel');
  await conEscena(page);
  await irA(page, 'llantas');
  // La etiqueta apunta a la llanta elegida: un poco más abajo está la llanta.
  await page.getByRole('button', { name: 'Posición 2', exact: true }).click();
  await page.waitForTimeout(900);
  const caja = (await page.locator('#etiqueta').boundingBox())!;
  const x = caja.x + caja.width / 2;
  const y = caja.y + caja.height + 64;
  await page.getByRole('button', { name: 'Posición 10', exact: true }).click();
  await page.waitForTimeout(900);
  await page.mouse.click(x, y);
  await expect(page.locator('#vida h3')).toContainText('posición 2:');
});

test('la llanta elegida siempre queda a la vista', async ({ page }) => {
  test.slow();
  await conEscena(page);
  await irA(page, 'llantas');
  const ancho = page.viewportSize()!.width;
  const fuera: string[] = [];
  for (let i = 0; i < 22; i++) {
    await page.locator(`[data-llanta="${i}"]`).evaluate((b) => (b as HTMLElement).click());
    await page.waitForTimeout(1100);
    const caja = (await page.locator('#etiqueta').boundingBox())!;
    const x = caja.x + caja.width / 2;
    const panel = await page.locator('#panel-llantas').boundingBox();
    const tapada = panel !== null && x < panel.x + panel.width && caja.y > panel.y && caja.y < panel.y + panel.height;
    if (x < 12 || x > ancho - 12 || tapada) fuera.push(`${i + 1}: ${Math.round(x)}, ${Math.round(caja.y)}`);
  }
  expect(fuera).toEqual([]);
});

test('el foco nunca queda debajo del tablero, ni con zoom al 200 %', async ({ page, isMobile }) => {
  test.skip(isMobile, 'es de teclado');
  await page.setViewportSize({ width: 720, height: 450 });
  await conEscena(page);
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'));
  const tapados: string[] = [];
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press('Tab');
    const t = await page.evaluate(() => {
      const e = document.activeElement!;
      if (e === document.body || e.closest('.ruta')) return null;
      const r = e.getBoundingClientRect();
      return r.top + r.height / 2 > document.querySelector('.ruta')!.getBoundingClientRect().top ? e.textContent!.trim() : null;
    });
    if (t) tapados.push(t);
  }
  expect(tapados).toEqual([]);
});

test('si se pierde la tarjeta gráfica entra el cielo de respaldo', async ({ page }) => {
  await conEscena(page);
  const perder = (que: 'loseContext' | 'restoreContext') =>
    page.evaluate((que) => {
      const v = window as unknown as { ext?: WEBGL_lose_context };
      v.ext ??= document.querySelector<HTMLCanvasElement>('#escena')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
      v.ext[que]();
    }, que);
  await perder('loseContext');
  await expect(page.locator('html')).not.toHaveClass(/con-escena/);
  await perder('restoreContext');
  await expect(page.locator('html')).toHaveClass(/con-escena/);
});

test('las paradas llevan a su sección y el freno detiene la mula', async ({ page }) => {
  await conEscena(page);
  await page.getByRole('link', { name: /Llantas: Guaduas/ }).click();
  await expect(page.locator('.paradas a[href="#llantas"]')).toHaveAttribute('aria-current', 'step', { timeout: 8000 });
  // Primero se comprueba que la prueba sí nota el movimiento.
  expect(await movimiento(page)).toBeGreaterThan(1000);
  await page.getByRole('button', { name: 'Frenar' }).click();
  await expect(page.getByRole('button', { name: 'Arrancar' })).toBeVisible();
  await quedaQuieta(page);
});

for (const ancho of [320, 390, 768, 1024, 1440])
  test(`nada se sale de lado a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    await conEscena(page);
    const sobra = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll('main *, .ruta *, .encabezado *')]
        .filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('svg'))
        .map((e) => e.className || e.tagName);
    });
    expect(sobra).toEqual([]);
  });

for (const [width, height] of [[1366, 650], [1280, 720], [1280, 800], [1536, 728]] as const)
  test(`en un portátil de ${width}×${height} cada panel cabe entero`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'es del diseño ancho');
    await page.setViewportSize({ width, height });
    await conEscena(page);
    const techo = await page.locator('.ruta').evaluate((e) => e.getBoundingClientRect().top);
    for (const id of ['papeles', 'bitacora', 'llantas']) {
      await irA(page, id);
      // Con la cadena rota el panel es más alto: ese es el que tiene que caber.
      if (id === 'bitacora') {
        await page.locator('[data-renglon="2"] button').click();
        await page.waitForTimeout(900);
      }
      const caja = (await page.locator(`#panel-${id}`).boundingBox())!;
      expect.soft(caja.y + caja.height, id).toBeLessThanOrEqual(techo);
      expect.soft((await page.locator(`#${id} h2`).boundingBox())!.y, id).toBeGreaterThanOrEqual(0);
    }
  });

test('con movimiento reducido la escena queda quieta', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ reducedMotion: 'reduce', baseURL: baseURL! });
  const page = await contexto.newPage();
  await page.addInitScript(() => {
    const v = window as unknown as { dibujos: number };
    v.dibujos = 0;
    const original = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...a) {
      v.dibujos++;
      original.apply(this, a);
    };
  });
  await conEscena(page);
  await expect(page.locator('#freno')).toBeHidden();
  await quedaQuieta(page);
  // Y además deja de dibujar: repetir la misma imagen gasta batería.
  const dibujos = () => page.evaluate(() => (window as unknown as { dibujos: number }).dibujos);
  await expect
    .poll(async () => {
      const antes = await dibujos();
      await page.waitForTimeout(500);
      return (await dibujos()) - antes;
    }, { timeout: 15_000 })
    .toBe(0);
  expect(await dibujos()).toBeGreaterThan(0);
  await contexto.close();
});

test('sin WebGL la página se lee y los paneles sirven', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...r: unknown[]) {
      return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...r);
    } as typeof original;
  });
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('html')).not.toHaveClass(/con-escena/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /Cambiar el renglón 1/ }).click();
  await expect(page.locator('tr.rota')).toHaveCount(5);
});

test('sin JavaScript se lee todo', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL! });
  const page = await contexto.newPage();
  await page.goto('/');
  for (const id of PARADAS) await expect(page.locator(`#t-${id}`)).toBeVisible();
  await contexto.close();
});
