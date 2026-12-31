// Prueba de componente con Electron en una ventana oculta. No se ejecutan las CLI de los proveedores.
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

test('[RF-MODE-005] [RF-CORTEX-011] Comparar revisa solo el parche elegido en dos columnas y en compacto', async () => {
  const info = test.info();
  const out = info.outputPath('component');
  const captures = resolve(__dirname, '../../out/capturas');
  mkdirSync(captures, { recursive: true });
  await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [tailwindcss()],
    build: {
      outDir: out,
      lib: {
        entry: join(__dirname, 'compare-entry.tsx'),
        formats: ['iife'],
        name: 'NousCompare',
        fileName: () => 'compare.js',
        cssFileName: 'compare',
      },
    },
  });
  const app = await electron.launch({
    args: ['--user-data-dir=' + info.outputPath('profile'), join(__dirname, 'compare-main.cjs')],
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1060, height: 780 });
    await page.addStyleTag({ path: join(out, 'compare.css') });
    await page.addScriptTag({ path: join(out, 'compare.js') });
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('simulation-tag')).toBeVisible();
    const codex = dialog.getByRole('article', { name: 'Codex' });
    const claude = dialog.getByRole('article', { name: 'Claude Code' });
    const none = dialog.getByRole('radio', { name: 'Ninguna' });
    const review = dialog.getByRole('button', { name: /Revisar cambios de/ });
    const output = page.locator('output');
    const layout = () =>
      dialog.getByRole('article').evaluateAll((articles) => {
        const [a, b] = articles.map((el) => el.getBoundingClientRect());
        if (!a || !b) throw Error('Faltan respuestas');
        return a.right <= b.left && a.top === b.top
          ? 'columnas'
          : a.bottom <= b.top && a.left === b.left
            ? 'filas'
            : 'solapamiento';
      });
    await expect(none).toBeChecked();
    await expect(review).toHaveCount(0);
    await expect(codex).toContainText('206 tokens medidos · 810 ms');
    await expect(claude).toContainText('Estimación local · 220 tokens · 952 ms');
    await expect.poll(layout).toBe('columnas');
    await codex.getByRole('radio').check();
    await expect(review).toHaveText('Revisar cambios de Codex');
    await expect(output).toBeEmpty();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await dialog.screenshot({ path: join(captures, 'comparar-claro.png') });
    await review.click();
    await expect(output).toHaveText(await codex.locator('.response-text').innerText());
    await codex.getByRole('radio').press('ArrowRight');
    await expect(claude.getByRole('radio')).toBeChecked();
    await expect(review).toHaveText('Revisar cambios de Claude Code');
    await review.click();
    await expect(output).toHaveText(await claude.locator('.response-text').innerText());
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
    });
    await codex.locator('summary').click();
    await expect(codex.locator('dd')).toHaveText(['124', '82', '51', '0', '12']);
    await claude.locator('summary').click();
    await expect(claude.locator('dd')).toHaveText(Array<string>(5).fill('No disponible'));
    await dialog.screenshot({ path: join(captures, 'comparar-oscuro.png') });
    await codex.locator('summary').click();
    await claude.locator('summary').click();
    await page.setViewportSize({ width: 390, height: 1080 });
    await expect.poll(layout).toBe('filas');
    await expect(claude.getByRole('radio')).toBeChecked();
    await expect(dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).resolves.toBe(true);
    await dialog.screenshot({ path: join(captures, 'comparar-compacto.png') });
    await none.check();
    await expect(review).toHaveCount(0);
    await expect(output).toHaveText(await claude.locator('.response-text').innerText());
  } finally {
    await app.close();
  }
});
