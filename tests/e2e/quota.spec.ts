// Prueba aislada de componente con Electron. El lanzador de Comparar bloquea la red y omite el preload.
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

test('[RF-CORTEX-015] [RF-STUDIO-004] Cuotas por agente, alertas, caducidad y formato compacto', async () => {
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
        entry: join(__dirname, 'quota-entry.tsx'),
        formats: ['iife'],
        name: 'NousQuota',
        fileName: () => 'quota.js',
        cssFileName: 'quota',
      },
    },
  });
  const app = await electron.launch({
    args: ['--user-data-dir=' + info.outputPath('profile'), join(__dirname, 'compare-main.cjs')],
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.clock.install({ time: new Date('2026-12-31T17:20:00Z') });
    await page.addStyleTag({ path: join(out, 'quota.css') });
    await page.addScriptTag({ path: join(out, 'quota.js') });
    const main = page.getByRole('main');
    const codex = main.getByRole('region', { name: 'Codex' });
    const claude = main.getByRole('region', { name: 'Claude Code' });
    await expect(main.getByTestId('simulation-tag')).toBeVisible();
    await expect(main.getByRole('meter')).toHaveCount(0);
    await main.getByRole('button', { name: 'Comprobar conexión' }).click();
    await expect(codex.getByRole('meter', { name: '5 horas' })).toHaveAttribute(
      'aria-valuetext',
      '36.5 % usado, 63.5 % restante',
    );
    await expect(codex.getByText('No disponible', { exact: true })).toBeVisible();
    await expect(codex.getByText('Consultas habilitadas')).toBeVisible();
    await expect(codex.locator('time')).toHaveCount(3);
    await expect(claude.getByRole('status')).toHaveText('Cuota baja');
    await expect(claude.getByRole('alert')).toHaveText('Cuota crítica');
    await expect(claude.getByText('Consultas habilitadas')).toBeVisible();
    const compact = page.getByRole('complementary');
    await expect(compact.getByRole('alert')).toHaveText(['Cuota agotada', 'Cuota crítica']);
    await expect(compact.getByText('Uso extra activado')).toBeVisible();
    await expect(compact.getByText('Sin datos')).toHaveCount(1);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate((dark) => {
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      }, theme === 'oscuro');
      await main.screenshot({ path: join(captures, 'cuota-' + theme + '.png') });
    }
    await page.setViewportSize({ width: 360, height: 760 });
    for (const element of [codex, claude, compact]) {
      expect(await element.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
    await page.clock.fastForward(61_000);
    await expect(compact.getByRole('meter')).toHaveCount(1);
    await expect(compact.getByRole('status')).toContainText('Lectura anterior');
    await expect(codex.getByRole('meter')).toHaveCount(1);
    await expect(codex.getByText('Volver a comprobar')).toBeVisible();
    await expect(codex.getByText('Consultas habilitadas')).toHaveCount(0);
    await expect(claude.getByText('Consultas habilitadas')).toBeVisible();
    await page.clock.fastForward(14 * 60_000);
    await expect(page.getByRole('meter')).toHaveCount(0);
    await expect(claude.getByRole('status')).toContainText('Lectura anterior');
    await expect(claude.getByRole('alert')).toHaveCount(0);
    await expect(main.getByText('Consultas habilitadas')).toHaveCount(0);
    await expect(main.getByText('Volver a comprobar')).toHaveCount(2);
    await expect(main.getByText('Conexión verificada en el perfil simulado.')).toHaveCount(0);
    await main.getByRole('button', { name: 'Comprobar conexión' }).click();
    await expect(codex.getByText('Disponible', { exact: true })).toBeVisible();
    await expect(codex.getByText('Consultas bloqueadas')).toBeVisible();
    await expect(claude.getByText('Consultas habilitadas')).toBeVisible();
    await page.clock.fastForward(61_000);
    await codex.locator('summary').click();
    await expect(codex.getByText(/Revisar ISO-09/)).toBeVisible();
    await expect(codex.getByRole('listitem')).toHaveCount(17);
    await claude.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(claude.getByRole('listitem')).toHaveCount(19);
    await expect(claude.getByText('PoC-11', { exact: true })).toBeVisible();
    await expect(codex.getByText('PoC-11', { exact: true })).toHaveCount(0);
    for (const element of [codex, claude]) {
      expect(await element.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 1320, height: 1280 });
    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate((dark) => {
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      }, theme === 'oscuro');
      await main.screenshot({ path: join(captures, 'aislamiento-' + theme + '.png') });
    }
    await expect(codex.getByText('Consultas bloqueadas')).toBeVisible();
    await expect(codex.getByText('Volver a comprobar')).toHaveCount(0);
    const monitor = main.getByRole('checkbox', { name: /Actualizar la cuota/ });
    await expect(monitor).not.toBeChecked();
    await monitor.check();
    await page.clock.fastForward(601000);
    await expect(codex.getByRole('meter')).toHaveCount(2);
    await monitor.uncheck();
    await page.clock.fastForward(901000);
    await expect(main.getByRole('meter')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
