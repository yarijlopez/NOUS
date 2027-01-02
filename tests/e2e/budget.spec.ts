import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-MODE-004] [RF-PROJ-010] [RF-CORTEX-009] [RF-MEMORY-002] respeta la confirmación y aísla el límite entre dos proyectos', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-budget-');
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    const register = async (name: string) => {
      const dir = join(run.root, name);
      mkdirSync(dir);
      await app.evaluate(({ dialog }, value) => {
        dialog.showOpenDialog = (() =>
          Promise.resolve({ canceled: false, filePaths: [value] })) as typeof dialog.showOpenDialog;
      }, dir);
      await page.locator('[data-view=proyectos]').click();
      await page.getByTestId('register-project').click();
      if (name === 'Beta') await page.getByTestId('sidebar-projects').getByRole('button', { name }).click();
      await expect(page.getByTestId('active-project')).toContainText(name);
      const id = await page.evaluate(async () => {
        const response = await window.nous.projects.list();
        if (!response.ok || !response.value.activeProjectId) throw Error('Falta el proyecto.');
        return response.value.activeProjectId;
      });
      return id;
    };
    const a = await register('Alfa');
    await app.evaluate(({ dialog }) => {
      let step = 0;
      dialog.showMessageBox = (() =>
        Promise.resolve({
          response: step++ === 0 ? 0 : 1,
          checkboxChecked: false,
        })) as unknown as typeof dialog.showMessageBox;
    });
    const rejection = await page.evaluate(async (id) => {
      const snapshot = await window.nous.budget.get(id);
      if (!snapshot.ok) throw Error('Falta consumo.');
      const { projectId, policy, date, revision } = snapshot.value;
      return window.nous.budget.set({ projectId, date, revision, policy: { ...policy, daily: 500 } });
    }, a);
    expect(rejection.ok).toBe(false);
    await page.locator('[data-view=configuracion]').click();
    const daily = page.getByLabel('Proyecto por día', { exact: true });
    await expect(daily).toHaveValue('');
    await daily.fill('800');
    await page.getByLabel('Codex por día', { exact: true }).fill('2400');
    await page.getByRole('button', { name: 'Guardar límites' }).click();
    await expect(page.getByText(/Presupuesto guardado/)).toBeVisible();
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, 'presupuesto.png') });
    await page.locator('[data-view=terminal]').click();
    await page.getByRole('textbox', { name: 'Pregunta a NOUS' }).fill('¿Cómo reviso este cambio?');
    await page.getByRole('button', { name: 'Revisar consulta' }).click();
    await expect(page.getByText(/El plan supera el límite de hoy/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar envío' })).toBeDisabled();
    const fixture = join(run.root, 'Alfa', 'demo.ts');
    const original = 'antes\ncentro\nfinal\n';
    writeFileSync(fixture, original);
    const diff = [
      '--- a/demo.ts',
      '+++ b/demo.ts',
      '@@ -1 +1 @@',
      '-antes',
      '+después',
      '@@ -3 +3 @@',
      '-final',
      '+nuevo',
    ].join('\n');
    await page.getByRole('button', { name: 'Revisar parche', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Revisión de cambios' });
    await dialog.getByLabel('Diff unificado').fill(diff);
    await dialog.getByRole('button', { name: 'Revisar propuesta' }).click();
    await dialog.getByRole('button', { name: 'Rechazar todo' }).click();
    await expect(dialog.getByRole('button', { name: 'Preparar selección' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Aceptar bloque 1' }).click();
    await dialog.getByRole('button', { name: 'Preparar selección' }).click();
    await expect(dialog.getByLabel('Propuesta seleccionada')).toHaveValue(/después/);
    await expect(dialog.getByLabel('Propuesta seleccionada')).not.toHaveValue(/nuevo/);
    await dialog.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.screenshot({ path: join(captures, 'cambios.png') });
    await dialog.getByRole('button', { name: 'Cerrar revisión' }).click();
    expect(readFileSync(fixture, 'utf8')).toBe(original);
    const b = await register('Beta');
    const foreign = await page.evaluate(
      ({ a, diff }) => window.nous.patchReview.preview({ projectId: a, text: diff }),
      { a, diff },
    );
    expect(foreign.ok).toBe(false);
    expect(a).not.toBe(b);
    const previous = await page.evaluate((id) => window.nous.budget.get(id), a);
    expect(previous.ok).toBe(false);
    await page.locator('[data-view=configuracion]').click();
    await expect(daily).toHaveValue('');
    await page.locator('[data-view=control]').click();
    await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click();
    const task = page.getByRole('dialog', { name: 'Nueva tarea de solo lectura' });
    await expect(task.getByText('Beta · Solo lectura')).toBeVisible();
    const ask = task.getByRole('textbox', { name: 'Pregunta a NOUS' });
    await expect(ask).toBeFocused();
    await ask.fill(
      'Revisa esta función. ¿Qué casos límite debería probar?\n\nconst total = (items) => items.reduce((a, b) => a + b)',
    );
    await expect(task.getByRole('combobox', { name: /Modo/ })).toHaveValue('manual');
    await expect(task.getByRole('button', { name: 'Revisar consulta' })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: join(captures, 'tarea.png') });
    await task.getByRole('button', { name: 'Revisar consulta' }).click();
    await expect(task.getByText(/El entorno no admite conexiones reales/).first()).toBeVisible();
    await expect(task.getByRole('button', { name: 'Confirmar envío' })).toBeDisabled();
    await page.screenshot({ path: join(captures, 'tarea-previa.png') });
    await page.keyboard.press('Escape');
    await expect(task).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Nueva tarea', exact: true })).toBeFocused();
    await page.getByTestId('theme-toggle').click();
    await page.getByRole('button', { name: 'Preparar consulta' }).click();
    await expect(ask).toHaveValue('');
    await task.getByRole('combobox', { name: /Modo/ }).selectOption('comparar');
    await expect(task.getByRole('button', { name: 'Revisar consulta' })).toBeDisabled();
    await page.screenshot({ path: join(captures, 'tarea-oscuro.png') });
    await task.getByRole('button', { name: 'Cerrar asistente' }).click();
    await expect(task).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Preparar consulta' })).toBeFocused();
    await page.locator('[data-view=configuracion]').click();
    await page.getByTestId('sidebar-projects').getByRole('button', { name: 'Alfa' }).click();
    await expect(daily).toHaveValue('800');
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
