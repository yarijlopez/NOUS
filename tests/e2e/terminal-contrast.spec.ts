// Contraste real del texto de la consola: color calculado de cada fragmento frente a los píxeles que tiene detrás.
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RNF-ACC-001] [RF-UX-002] [A11Y-03] todo el texto de la consola contrasta al menos 4,5:1 en los dos temas', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-contraste-');
  const dir = join(run.root, 'Laboratorio');
  mkdirSync(dir);
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    await app.evaluate(({ dialog }, root) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [root] })) as typeof dialog.showOpenDialog;
    }, dir);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Laboratorio');
    await page.locator('[data-view=terminal]').click();
    const term = page.locator('#terminal');
    await term.getByRole('button', { name: 'Elegir consola' }).click();
    await term.getByRole('button', { name: 'Windows PowerShell', exact: true }).click();
    // Los 16 colores, un error de PowerShell, texto sobre un fondo de color, un color propio de un programa y texto
    // que el programa atenúa a propósito.
    await term
      .locator('#cmd')
      .fill(
        '[Enum]::GetNames([ConsoleColor]) | % { Write-Host "$_ " -ForegroundColor $_ -NoNewline }; ' +
          'Get-Item no-existe; Write-Host "fondo-rojo" -ForegroundColor White -BackgroundColor DarkRed; ' +
          '$e = [char]27; "$e[38;2;230;230;120mcolor-propio$e[0m $e[7minvertido$e[0m $e[2matenuado$e[0m"',
      );
    await term.locator('#cmd').press('Enter');
    const rows = term.locator('.live-console:visible .xterm-rows');
    // A lo atenuado a propósito xterm.js solo le exige la mitad: es lo único que queda fuera de la medida.
    await expect(rows.locator('.xterm-dim')).toHaveText(['atenuado'], { timeout: 20_000 });
    // La orden a medio escribir: PowerShell colorea el nombre, los parámetros, los textos y las variables.
    await page.keyboard.type('Get-Date -Format "texto" $HOME 42');
    await expect(rows).toContainText('$HOME 42');
    await expect(rows).toContainText('Black DarkBlue DarkGreen');
    // El cursor, encima de una cifra.
    await page.keyboard.press('ArrowLeft');
    await expect(rows.locator('.xterm-cursor')).toHaveText('2');

    const unreadable = async () => {
      const image = (await rows.screenshot()).toString('base64');
      return rows.evaluate(async (container, png) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', {
          willReadFrequently: true,
        });
        if (!canvas) throw new Error('Sin lienzo');
        canvas.drawImage(bitmap, 0, 0);
        const frame = container.getBoundingClientRect();
        const scale = bitmap.width / frame.width;
        const luminance = (rgb: number[]) => {
          const [r = 0, g = 0, b = 0] = rgb.map((v) =>
            v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const found: string[] = [];
        for (const span of container.querySelectorAll('span:not(.xterm-dim)')) {
          if (!span.textContent.trim()) continue;
          const box = span.getBoundingClientRect();
          // Tres píxeles por debajo del borde superior solo hay fondo: los trazos empiezan más abajo.
          const [r = 0, g = 0, b = 0] = canvas.getImageData(
            Math.round((box.left - frame.left + 3) * scale),
            Math.round((box.top - frame.top + 3) * scale),
            1,
            1,
          ).data;
          // xterm.js atenúa con transparencia: el color que se ve es la mezcla con el fondo.
          const [tr = 0, tg = 0, tb = 0, alpha = 1] = (
            getComputedStyle(span).color.match(/[\d.]+/g) ?? []
          ).map(Number);
          const text = luminance([
            tr * alpha + r * (1 - alpha),
            tg * alpha + g * (1 - alpha),
            tb * alpha + b * (1 - alpha),
          ]);
          const back = luminance([r, g, b]);
          const ratio = (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
          if (ratio < 4.5) found.push(`${ratio.toFixed(2)} ${span.textContent.trim().slice(0, 30)}`);
        }
        return found;
      }, image);
    };
    for (const theme of ['light', 'dark']) {
      if ((await page.locator('html').getAttribute('data-theme')) !== theme)
        await page.getByTestId('theme-toggle').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(await unreadable(), theme).toEqual([]);
    }
    // El tema oscuro es el último: ahí el color del programa ya se lee bien y se respeta tal cual.
    await expect(rows.getByText('color-propio', { exact: true })).toHaveCSS('color', 'rgb(230, 230, 120)');
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
