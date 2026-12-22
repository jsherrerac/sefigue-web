/**
 * Fotos de la página para revisarla con los ojos mientras se diseña.
 *
 *   node scripts/foto.mjs --parada papeles --tamano suyo,portatil,alto --salida capturas/papeles
 *
 *   --parada   salida | papeles | bitacora | llantas | llegada | fin (el final del scroll). Varias con coma.
 *   --tamano   suyo (2027×970), portatil (1536×728), ancho (1440×900), bajo (1366×650),
 *              alto (celular 390×844), chico (celular 320×640). Varios con coma.
 *   --nombre   nombre base del archivo (por defecto, la parada)
 *   --encima   selector: deja el mouse encima antes de la foto
 *   --clic     selector: hace clic (se puede repetir)
 *   --js       código que corre en la página antes de la foto
 *   --baja     píxeles de scroll extra después de llegar a la parada
 *   --recorte  selector: guarda solo ese elemento
 *   --espera   milisegundos antes de actuar (por defecto 1600)
 *   --serie    "0,300,700": varias fotos a esos milisegundos después de la última acción
 *   --carga    fotos desde que abre la página, a los milisegundos de --serie (para la pantalla de carga)
 *   --quieto   con "menos movimiento" activado
 *
 * Solo abre dos navegadores a la vez entre todos los que la corran.
 */
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const arg = { clic: [] };
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].replace(/^--/, '');
  const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true;
  if (k === 'clic') arg.clic.push(v);
  else arg[k] = v;
}
const TAMANOS = {
  suyo: { viewport: { width: 2027, height: 970 }, deviceScaleFactor: 0.9375 },
  portatil: { viewport: { width: 1536, height: 728 }, deviceScaleFactor: 1.25 },
  ancho: { viewport: { width: 1440, height: 900 } },
  bajo: { viewport: { width: 1366, height: 650 } },
  alto: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  chico: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const url = arg.url ?? 'http://localhost:4331/';
const salida = arg.salida ?? 'capturas';
const paradas = String(arg.parada ?? 'salida').split(',');
const tamanos = String(arg.tamano ?? 'suyo').split(',');
const serie = arg.serie ? String(arg.serie).split(',').map(Number) : null;

const dormir = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
async function pedirTurno() {
  const base = join(tmpdir(), 'sefigue-turnos');
  mkdirSync(base, { recursive: true });
  for (;;) {
    for (const n of [1, 2]) {
      const d = join(base, `turno-${n}`);
      try {
        mkdirSync(d);
        return () => rmSync(d, { recursive: true, force: true });
      } catch {
        // Un turno de hace más de dos minutos es de un proceso que se murió.
        try {
          if (Date.now() - statSync(d).mtimeMs > 120_000) rmSync(d, { recursive: true, force: true });
        } catch {}
      }
    }
    await dormir(400);
  }
}

await mkdir(salida, { recursive: true });
const soltar = await pedirTurno();
process.on('exit', soltar);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const navegador = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const t of tamanos) {
    const contexto = await navegador.newContext({ ...TAMANOS[t], ...(arg.quieto ? { reducedMotion: 'reduce' } : {}) });
    // Sin recarga en caliente: que otro guarde un archivo no daña la foto.
    await contexto.routeWebSocket(/.*/, () => {});
    const pagina = await contexto.newPage();
    pagina.on('console', (m) => m.type() === 'error' && console.log(`[${t}] error: ${m.text().slice(0, 600)}`));
    pagina.on('pageerror', (e) => console.log(`[${t}] ${String(e.stack).slice(0, 600)}`));
    const guardar = async (nombre) => {
      const ruta = join(salida, `${nombre}-${t}.png`);
      if (arg.recorte) await pagina.locator(arg.recorte).first().screenshot({ path: ruta });
      else await pagina.screenshot({ path: ruta });
      console.log(ruta);
    };
    if (arg.carga) {
      const inicio = Date.now();
      void pagina.goto(url, { waitUntil: 'commit' }).catch(() => {});
      for (const ms of serie ?? [150, 500, 1000, 1600, 2400, 3400, 5000]) {
        await dormir(inicio + ms - Date.now());
        await guardar(`${arg.nombre ?? 'carga'}-${String(ms).padStart(4, '0')}`).catch((e) =>
          console.log(e.message.split('\n')[0]),
        );
      }
      await contexto.close();
      continue;
    }
    await pagina.goto(url);
    await pagina.waitForSelector('html.con-escena', { timeout: 20000 }).catch(() => console.log(`[${t}] sin escena`));
    await pagina
      .waitForFunction(() => !document.documentElement.classList.contains('cargando'), null, { timeout: 12000 })
      .catch(() => console.log(`[${t}] la pantalla de carga no se quitó`));
    await pagina.waitForTimeout(paradas.includes('salida') ? 3600 : 300);
    for (const p of paradas) {
      await pagina.evaluate((id) => {
        document.documentElement.style.scrollBehavior = 'auto';
        if (id === 'fin') scrollTo(0, document.documentElement.scrollHeight);
        else {
          const s = document.getElementById(id);
          const hoja = s.querySelector('.hoja');
          // En pantallas angostas el panel queda abajo del texto.
          if (hoja && matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)').matches)
            hoja.scrollIntoView({ block: 'center' });
          else s.scrollIntoView();
        }
      }, p);
      if (arg.baja) await pagina.evaluate((y) => scrollBy(0, y), Number(arg.baja));
      await pagina.waitForTimeout(Number(arg.espera ?? 1600));
      if (arg.js) await pagina.evaluate(arg.js);
      for (const c of arg.clic) await pagina.locator(c).first().click();
      if (arg.encima) await pagina.locator(arg.encima).first().hover();
      const nombre = arg.nombre ?? p;
      if (serie) {
        const inicio = Date.now();
        for (const ms of serie) {
          await dormir(inicio + ms - Date.now());
          await guardar(`${nombre}-${String(ms).padStart(4, '0')}`);
        }
      } else {
        if (arg.clic.length || arg.encima || arg.js) await pagina.waitForTimeout(900);
        await guardar(nombre);
      }
    }
    await contexto.close();
  }
} finally {
  await navegador.close();
  soltar();
}
