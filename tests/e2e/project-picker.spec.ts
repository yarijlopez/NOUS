import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-PROJ-001] cancelar el selector conserva el registro y el proyecto activo', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-selector-');
  let app: ElectronApplication | undefined;
  try {
    const first = join(run.root, 'Alfa');
    const second = join(run.root, 'Beta');
    mkdirSync(first);
    mkdirSync(second);
    app = await electron.launch({ args: [REPO], env: run.env() });
    const page = await app.firstWindow();
    await keepInFront(app);
    const picker = await app.evaluateHandle(
      ({ dialog }, paths) => {
        let calls = 0;
        // La cancelación prevalece incluso si el diálogo conservase una ruta seleccionada.
        dialog.showOpenDialog = (() => {
          calls++;
          return Promise.resolve({
            canceled: calls > 1,
            filePaths: [calls === 1 ? paths.first : paths.second],
          });
        }) as typeof dialog.showOpenDialog;
        return () => calls;
      },
      { first, second },
    );
    await page.locator('[data-view=proyectos]').click();
    const register = page.getByTestId('register-project');
    await register.click();
    await expect(page.getByTestId('active-project')).toContainText('Alfa');
    await expect(page.getByText('Sin Git')).toBeVisible();
    const before = await page.evaluate(() => window.nous.projects.list());
    expect(before.ok && before.value.activeProjectId).toBeTruthy();

    await register.click();
    await expect(register).toBeEnabled();
    expect(await picker.evaluate((calls) => calls())).toBe(2);
    expect(await page.evaluate(() => window.nous.projects.list())).toEqual(before);
    await expect(page.locator('[data-project]')).toHaveCount(1);
    await expect(page.locator('[data-project="Alfa"]')).toHaveAttribute('data-active', 'true');
    await expect(page.getByTestId('active-project')).toContainText('Alfa');
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
