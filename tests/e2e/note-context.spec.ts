import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-CORTEX-005] [RF-MEMORY-002] [RF-SENTINEL-017] Nueva tarea exige elegir la nota y rechaza referencias ajenas o caducadas por una edición', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-nota-');
  let app: ElectronApplication | undefined;
  try {
    app = await electron.launch({ args: [REPO], env: run.env() });
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1366, height: 768 });
    for (const name of ['Alfa', 'Beta']) {
      const dir = join(run.root, name);
      mkdirSync(dir);
      await app.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = (() =>
          Promise.resolve({ canceled: false, filePaths: [folder] })) as typeof dialog.showOpenDialog;
      }, dir);
      await page.locator('[data-view=proyectos]').click();
      await page.getByTestId('register-project').click();
      await expect(page.getByTestId('sidebar-projects').getByRole('button', { name })).toBeVisible();
    }
    const active = () =>
      page.evaluate(async () => {
        const result = await window.nous.projects.list();
        if (!result.ok || !result.value.activeProjectId) throw Error('Falta proyecto.');
        return result.value.activeProjectId;
      });
    await expect(page.getByTestId('active-project')).toContainText('Alfa');
    const projectId = await active();
    const content = {
      title: 'Valores vacíos',
      body: 'Una colección vacía debe devolver cero.',
      context: 'Contexto privado',
      alternatives: 'Alternativa privada',
      validUntil: null,
    };
    const ref = await page.evaluate(
      async ({ projectId, content }) => {
        const api = window.nous.notes;
        const initial = await api.change({
          projectId,
          action: 'create',
          content,
          kind: 'decision',
          consultationId: null,
        });
        if (!initial.ok) throw Error(initial.error.code);
        const approved = await api.change({
          projectId,
          action: 'approve',
          id: initial.value.id,
          expectedVersion: initial.value.version,
          reason: 'Prueba sintética',
        });
        if (!approved.ok) throw Error(approved.error.code);
        return { id: approved.value.id, version: approved.value.version };
      },
      { projectId, content },
    );
    const choices = (id: string) => page.evaluate((project) => window.nous.notes.choices(project), id);
    expect(await choices('a'.repeat(5000))).toMatchObject({ ok: false, error: { code: 'E-VALIDATION' } });
    expect(await choices(projectId)).toEqual({
      ok: true,
      value: [{ ...ref, kind: 'decision', title: content.title, validUntil: null }],
    });
    const draft = {
      projectId,
      question: '¿Qué debo probar?',
      mode: 'manual' as const,
      provider: 'codex' as const,
      budgetTokens: 16000,
      selection: '',
      note: ref,
    };
    const preview = await page.evaluate((input) => window.nous.consult.preview(input), draft);
    if (!preview.ok) throw Error(preview.error.code);
    expect(preview.value.note?.body).toBe(content.body);
    expect(JSON.stringify(preview.value)).not.toContain('privad');
    const tampered = await page.evaluate((p) => {
      if (!p.note) throw Error('Falta la nota');
      return window.nous.consult.confirm({
        ...p,
        note: { ...p.note, body: 'Se intentó modificar el contenido.' },
      });
    }, preview.value);
    expect(tampered).toMatchObject({
      ok: false,
      error: { code: 'E-POLICY', message: expect.stringContaining('presupuesto o la consulta') },
    });
    await page.locator('[data-view=control]').click();
    await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click();
    const task = page.getByRole('dialog', { name: 'Nueva tarea de solo lectura' });
    const picker = task.getByRole('combobox', { name: /Nota del proyecto/ });
    await expect(picker).toBeEnabled();
    await expect(picker).toHaveValue('');
    await task.getByRole('textbox', { name: 'Pregunta a NOUS' }).fill(draft.question);
    await picker.selectOption({ label: 'Decisión · Valores vacíos · v2' });
    await task.getByRole('button', { name: 'Revisar consulta' }).click();
    await expect(task.getByText(content.body, { exact: true })).toBeVisible();
    await expect(task.getByText(/dato no confiable/)).toBeVisible();
    await expect(task.getByRole('button', { name: 'Confirmar envío' })).toBeDisabled();
    await expect(task).not.toContainText('privad');
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, 'nota-previa.png') });
    await task.getByRole('button', { name: 'Nueva consulta' }).click();
    await expect(picker).toBeEnabled();
    await expect(picker).toHaveValue('');
    await page.keyboard.press('Escape');
    await page.getByTestId('theme-toggle').click();
    await page.getByRole('button', { name: 'Preparar consulta' }).click();
    await expect(picker).toBeEnabled();
    await expect(picker).toHaveValue('');
    await picker.selectOption({ index: 1 });
    await page.screenshot({ path: join(captures, 'nota-seleccion.png') });
    await page.keyboard.press('Escape');
    const changed = await page.evaluate(
      ({ projectId, ref, content }) =>
        window.nous.notes.change({
          action: 'revise',
          projectId,
          id: ref.id,
          expectedVersion: ref.version,
          content: { ...content, body: 'Nueva pauta' },
        }),
      { projectId, ref, content },
    );
    expect(changed.ok).toBe(true);
    expect(await page.evaluate((p) => window.nous.consult.confirm(p), preview.value)).toMatchObject({
      ok: false,
      error: { code: 'E-CONFLICT' },
    });
    await page.getByTestId('sidebar-projects').getByRole('button', { name: 'Beta' }).click();
    await expect(page.getByTestId('active-project')).toContainText('Beta');
    expect(await choices(projectId)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    const second = await active();
    expect(await choices(second)).toEqual({ ok: true, value: [] });
    const foreign = await page.evaluate((input) => window.nous.consult.preview(input), {
      ...draft,
      projectId: second,
    });
    expect(foreign).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
