import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-NEXUS-004] [RNF-TEST-002] Agentes distingue sesión y aislamiento sin iniciar proveedores en test', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-access-');
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    const dir = join(run.root, 'Alfa');
    mkdirSync(dir);
    await app.evaluate(({ dialog }, value) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [value] })) as typeof dialog.showOpenDialog;
    }, dir);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Alfa');
    await page.locator('[data-view=agentes]').click();
    const panel = page.getByRole('region', { name: 'Perfiles de IA del proyecto' });
    await expect(panel.getByText('Aislamiento', { exact: true })).toHaveCount(2);
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    for (const theme of ['dark', 'light']) {
      const html = page.locator('html');
      if ((await html.getAttribute('data-theme')) !== theme) await page.getByTestId('theme-toggle').click();
      await expect(html).toHaveAttribute('data-theme', theme);
      await page.screenshot({ path: join(captures, 'acceso-' + theme + '.png'), animations: 'disabled' });
    }
    await panel.getByRole('button', { name: 'Comprobar conexión' }).click();
    await expect(panel.getByText('Consultas bloqueadas')).toHaveCount(2);
    await expect(panel.getByRole('button', { name: /Abrir acceso/ })).toHaveCount(0);
    const reply = await page.evaluate(async () => {
      const projects = await window.nous.projects.list();
      if (!projects.ok || !projects.value.activeProjectId) throw Error('Falta el proyecto');
      return window.nous.consult.login(projects.value.activeProjectId, 'codex');
    });
    expect(reply).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
