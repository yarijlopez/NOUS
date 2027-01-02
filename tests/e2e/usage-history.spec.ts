// RF-CORTEX-011/014 y RF-MEMORY-002. Dos arranques reales sin invocar ningún proveedor.
import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openJournal } from '../../src/app/main/services/consultation-journal';
import { initialBudget, loadBudget } from '../../src/app/main/services/project-budget';
import { runConsultation } from '../../src/modules/core/public';
import { openMemory } from '../../src/modules/memory/public';
import { MIGRATIONS_DIR, testEnvironmentRoot } from '../support/pg-schema';
import {
  cleanupAll,
  closeApp,
  createTestRun,
  keepInFront,
  provisioned,
  REPO,
  testCredentials,
  type TestRun,
} from './test-env';

async function simulate(run: TestRun, projectId: string) {
  const credentials = testCredentials();
  const opened = await openMemory({
    environment: 'test',
    environmentRoot: testEnvironmentRoot(),
    schema: run.schema,
    migrationsDir: MIGRATIONS_DIR,
    appVersion: '0.0.0-e2e',
    correlationId: 'e2e',
    runtimePassword: async () => credentials.runtime,
    migratorPassword: async () => credentials.migrator,
  });
  if (!opened.ok) throw Error('No se pudo abrir el esquema de prueba.');
  try {
    const request = {
      projectId,
      mode: 'fusion' as const,
      providers: ['codex' as const, 'claude-code' as const],
      synthesizer: 'codex' as const,
      allowSharing: true,
      question: 'Ejemplo privado de simulación',
      budgetTokens: 64000,
    };
    const now = new Date();
    const journal = await openJournal(
      opened.value.settings,
      initialBudget(projectId, now),
      request,
      async ({ provider }) => ({
        ok: true,
        text: 'Propuesta sintética sin guardar',
        usage:
          provider === 'codex'
            ? {
                measurement: 'medido',
                inputTokens: 22,
                outputTokens: 8,
                breakdown: { cacheReadTokens: 4, cacheWriteTokens: 0, reasoningTokens: 3 },
              }
            : {
                measurement: 'medido',
                inputTokens: 15,
                outputTokens: 7,
                breakdown: { cacheReadTokens: 4, cacheWriteTokens: 1, reasoningTokens: null },
              },
      }),
      () => now,
    );
    const result = await runConsultation(request, { ask: journal.ask, redact: (s) => s });
    expect(result.ok).toBe(true);
    expect(await journal.finish(result)).not.toBeNull();
    // RF-CORE-009. Simular el último lote duradero antes de interrumpir la preparación.
    const pending = await openJournal(
      opened.value.settings,
      await loadBudget(opened.value.settings, projectId, now),
      { ...request, mode: 'comparar', budgetTokens: 7000 },
      async () => {
        throw Error('No se permite enviar la consulta de prueba');
      },
      () => now,
    );
    expect(await pending.begin()).toBe(true);
  } finally {
    await opened.value.close();
  }
}

test('[RF-CORE-009] [RF-CORTEX-011] [RF-CORTEX-014] [RF-MEMORY-002] [RF-STUDIO-009] recupera las interrupciones y el consumo del proyecto activo al reiniciar', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-turnos-');
  let app: ElectronApplication | undefined;
  const name = 'Taller simulado';
  try {
    app = await electron.launch({ args: [REPO], env: run.env() });
    const first = await app.firstWindow();
    await keepInFront(app);
    for (const project of [name, 'Beta']) {
      const dir = join(run.root, project);
      mkdirSync(dir);
      await app.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = (() =>
          Promise.resolve({ canceled: false, filePaths: [folder] })) as typeof dialog.showOpenDialog;
      }, dir);
      await first.locator('[data-view=proyectos]').click();
      await first.getByTestId('register-project').click();
      await expect(
        first.getByTestId('sidebar-projects').getByRole('button', { name: project }),
      ).toBeVisible();
    }
    await first.getByTestId('sidebar-projects').getByRole('button', { name }).click();
    await expect(first.getByTestId('active-project')).toContainText(name);
    const id = await first.evaluate(async () => {
      const r = await window.nous.projects.list();
      if (!r.ok || !r.value.activeProjectId) throw Error('Sin proyecto.');
      return r.value.activeProjectId;
    });
    await closeApp(app);
    app = undefined;
    await simulate(run, id);

    app = await electron.launch({ args: [REPO], env: run.env() });
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    const select = async (project: string) => {
      await page.getByTestId('sidebar-projects').getByRole('button', { name: project }).click();
      await expect(page.getByTestId('active-project')).toContainText(project);
      await page.locator('[data-view=historial]').click();
    };
    await select(name);
    const interrupted = page.getByRole('button', { name: 'Preparar otra consulta' });
    await expect(interrupted).toBeVisible();
    await interrupted.click();
    const task = page.getByRole('dialog', { name: 'Nueva tarea de solo lectura' });
    await expect(task.getByRole('textbox', { name: 'Pregunta a NOUS' })).toHaveValue('');
    await expect(task.getByRole('combobox', { name: /Modo/ })).toHaveValue('comparar');
    await expect(task.getByRole('spinbutton', { name: /Presupuesto/ })).toHaveValue('7000');
    await expect(task.getByRole('button', { name: 'Revisar consulta' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(task).toHaveCount(0);
    await page.getByRole('button', { name: 'Cerrar aviso' }).click();
    const reviewed = page.locator('summary').filter({ hasText: 'Interrupción revisada' });
    await expect(reviewed).toBeVisible();
    const summary = page.locator('summary').filter({ hasText: '134 tokens medidos' });
    await summary.click();
    const table = page.getByRole('table', { name: 'Tokens por turno' });
    const rows = table.getByRole('row');
    await expect(rows).toHaveCount(6);
    await expect(rows.nth(1).getByRole('cell')).toHaveText([/Independiente/, '22', '8', '4', '0', '3', '30']);
    await expect(rows.nth(2).getByRole('cell')).toHaveText([
      /Independiente/,
      '15',
      '7',
      '4',
      '1',
      /No disponible/,
      '22',
    ]);
    await expect(rows.last()).toContainText('Síntesis');
    const extra = page.getByText('Trabajo auxiliar incluido · 82 tokens');
    await expect(extra).toBeVisible();
    await table.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, 'historial-consumo.png') });
    await page.getByTestId('theme-toggle').click();
    await page.screenshot({ path: join(captures, 'historial-consumo-oscuro.png') });
    await select('Beta');
    await expect(page.getByText('Aún no hay envíos.')).toBeVisible();
    await expect(summary).toHaveCount(0);
    await expect(table).toHaveCount(0);
    const denied = await page.evaluate(
      async (projectId) => (await window.nous.consult.history(projectId)).ok,
      id,
    );
    expect(denied).toBe(false);
    await select(name);
    await expect(summary).toBeVisible();
    await expect(reviewed).toBeVisible();
    await expect(interrupted).toHaveCount(0);
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
