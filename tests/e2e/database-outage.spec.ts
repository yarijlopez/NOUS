// PostgreSQL tardío y caído. La caída solo la ve esta ventana: el servicio real no se detiene.
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-SENTINEL-016] [RNF-AVAIL-003] [RF-STUDIO-003] NOUS se recupera sin reiniciar si PostgreSQL arranca tarde o se cae', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  test.setTimeout(90_000);
  const run = createTestRun('nous-caida-');
  const dir = join(run.root, 'Laboratorio');
  mkdirSync(dir);
  const app = await electron.launch({
    args: ['-r', join(REPO, 'tests', 'support', 'pg-outage.cjs'), REPO],
    env: { ...run.env(), NOUS_TEST_PG_DOWN: '1' },
  });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await app.evaluate(({ dialog }, root) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [root] })) as typeof dialog.showOpenDialog;
      const crashes: string[] = [];
      Object.assign(globalThis, { crashes });
      dialog.showErrorBox = (title: string) => void crashes.push(title);
    }, dir);
    const outage = (down: boolean) =>
      app.evaluate((_electron, value) => {
        (globalThis as unknown as { nousPgOutage(down: boolean): void }).nousPgOutage(value);
      }, down);
    // Cuenta las peticiones de consolas y permite que falle una sola, sin tocar PostgreSQL.
    await app.evaluate(({ ipcMain }) => {
      const { _invokeHandlers: handlers } = ipcMain as unknown as {
        _invokeHandlers: Map<string, (...args: unknown[]) => unknown>;
      };
      const answer = handlers.get('terminal.catalog');
      if (!answer) throw Error('Canal no encontrado');
      const catalog = { calls: 0, fail: false };
      Object.assign(globalThis, { catalog });
      handlers.set('terminal.catalog', (...args) => {
        catalog.calls++;
        if (!catalog.fail) return answer(...args);
        catalog.fail = false;
        return { ok: false, error: { code: 'E-DB', message: 'Corte breve' } };
      });
    });
    const database = page.getByTestId('indicator-db');
    const register = page.getByTestId('register-project');

    await page.locator('[data-view=proyectos]').click();
    await expect(database).toHaveAttribute('data-state', 'no_disponible');
    await expect(register).toBeDisabled();
    await outage(false);
    await expect(register).toBeEnabled({ timeout: 25_000 });
    await expect(database).toHaveAttribute('data-state', 'disponible');
    await register.click();
    await expect(page.getByTestId('active-project')).toContainText('Laboratorio');

    await outage(true);
    await page.getByTestId('toast').getByRole('button').click();
    await register.click();
    await expect(page.getByTestId('toast')).toContainText('PostgreSQL ha dejado de responder');
    // El indicador cambia con el fallo, sin esperar al sondeo.
    await expect(database).toHaveAttribute('data-state', 'no_disponible', { timeout: 3_000 });
    // La Terminal, abierta por primera vez durante la caída, ofrece sus consolas al terminar.
    await page.locator('[data-view=terminal]').click();
    const terminal = page.locator('#terminal');
    await expect(terminal).toContainText('PostgreSQL ha dejado de responder');
    await expect(terminal.getByRole('button', { name: 'Elegir consola' })).toBeDisabled();
    // Cada fallo publica otra vez el estado de PostgreSQL. Tras varios, la Terminal no ha repetido su petición.
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          let seen = 0;
          const off = window.nous.events.subscribe((batch) => {
            if (!batch.events.some((e) => e.type === 'system.status')) return;
            if (++seen < 4) return void window.nous.projects.list();
            off();
            done();
          });
          void window.nous.projects.list();
        }),
    );
    const calls = () =>
      app.evaluate(() => (globalThis as unknown as { catalog: { calls: number } }).catalog.calls);
    expect(await calls()).toBe(1);
    await expect(terminal).toContainText('PostgreSQL ha dejado de responder');
    await outage(false);
    await expect(database).toHaveAttribute('data-state', 'disponible', { timeout: 25_000 });
    await expect(terminal.getByRole('button', { name: 'Elegir consola' })).toBeEnabled();
    await expect(terminal).not.toContainText('PostgreSQL ha dejado de responder');
    await page.locator('[data-view=proyectos]').click();
    await register.click();
    await expect(page.getByTestId('toast')).toContainText('ya estaba registrado');

    // Un corte tan breve que el estado no llega a cambiar: solo falla la primera petición de las consolas.
    await app.evaluate(() => {
      (globalThis as unknown as { catalog: { fail: boolean } }).catalog.fail = true;
    });
    await page.reload();
    await page.locator('[data-view=terminal]').click();
    await expect(terminal).toContainText('Corte breve');
    await expect(terminal.getByRole('button', { name: 'Elegir consola' })).toBeEnabled({ timeout: 15_000 });
    await expect(terminal).not.toContainText('Corte breve');
    expect(await app.evaluate(() => (globalThis as unknown as { crashes: string[] }).crashes)).toEqual([]);
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
