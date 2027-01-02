// Ciclo de la ventana principal con procesos, diálogos y cierres reales de Electron.
import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import electronPath from 'electron';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

/** Lee la interfaz desde main: tras la caída de su proceso, Playwright da la página por perdida. */
const heading = (app: ElectronApplication) =>
  app.evaluate(
    ({ webContents }) =>
      webContents
        .getAllWebContents()[0]
        ?.executeJavaScript('document.querySelector("[data-view-title]")?.textContent ?? ""')
        .catch(() => '') as Promise<string>,
  );

test('[RF-SENTINEL-014] [RF-SENTINEL-016] la ventana se recupera de los fallos de la interfaz y vuelve al abrir NOUS otra vez', async () => {
  const run = createTestRun('nous-ventana-');
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.waitForSelector('[data-view-title]');

    // Un error al dibujar deja un mensaje y una salida, no una ventana en blanco.
    await page.evaluate(async () => {
      const { map } = Array.prototype;
      Array.prototype.map = () => {
        throw new Error('fallo de prueba');
      };
      // En la misma tarea: si antes se redibujara sola, el botón ya no estaría.
      document.querySelector<HTMLElement>('[data-view=proyectos]')?.click();
      await new Promise((drawn) => setTimeout(drawn));
      Array.prototype.map = map;
    });
    await expect(page.getByRole('alert')).toContainText('La interfaz ha fallado');
    const lastView = () =>
      page.evaluate(async () => {
        const saved = await window.nous.preferences.get();
        return saved.ok && saved.value.vista;
      });
    if (provisioned) await expect.poll(lastView).toBe('proyectos');
    await page.getByRole('button', { name: 'Volver a cargar' }).click();
    await expect(page.locator('[data-view-title]')).toBeVisible();
    // Si la vista que falla fuera también la que se recuerda, recargar no serviría de nada.
    if (provisioned) await expect.poll(lastView).toBe('control');

    const minimized = () =>
      app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isMinimized());
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.minimize());
    await expect.poll(minimized).toBe(true);
    const second = spawn(electronPath as unknown as string, [REPO], { env: run.env(), stdio: 'ignore' });
    expect(await once(second, 'exit')).toEqual([0, null]);
    await expect.poll(minimized).toBe(false);

    await app.evaluate(({ dialog, webContents }) => {
      const asked: string[] = [];
      Object.assign(globalThis, { asked });
      dialog.showMessageBox = ((_window: unknown, { message }: { message: string }) => {
        asked.push(message);
        return Promise.resolve({ response: 0, checkboxChecked: false });
      }) as unknown as typeof dialog.showMessageBox;
      webContents.getAllWebContents()[0]?.forcefullyCrashRenderer();
    });
    await expect.poll(() => heading(app), { timeout: 15_000 }).not.toBe('');
    const asked = () => app.evaluate(() => (globalThis as unknown as { asked: string[] }).asked);
    expect(await asked()).toEqual([]);
    await app.evaluate(({ webContents }) => webContents.getAllWebContents()[0]?.forcefullyCrashRenderer());
    await expect.poll(asked).toEqual(['La interfaz de NOUS ha vuelto a fallar.']);
    await expect.poll(() => heading(app), { timeout: 15_000 }).not.toBe('');
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});

test('[RF-TERMINAL-011] [RF-CORE-008] [RNF-REC-003] cerrar NOUS con una consola y una demostración en curso pide confirmación', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-cierre-');
  const dir = join(run.root, 'Laboratorio');
  mkdirSync(dir);
  const app = await electron.launch({ args: [REPO], env: run.env() });
  let closed = false;
  app.on('close', () => (closed = true));
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await app.evaluate(({ dialog }, root) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [root] })) as typeof dialog.showOpenDialog;
      const asked: string[] = [];
      Object.assign(globalThis, { asked, answer: 0 });
      dialog.showMessageBox = ((_window: unknown, { detail }: { detail: string }) => {
        asked.push(detail);
        return Promise.resolve({
          response: (globalThis as unknown as { answer: number }).answer,
          checkboxChecked: false,
        });
      }) as unknown as typeof dialog.showMessageBox;
    }, dir);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Laboratorio');
    await page.locator('[data-view=control]').click();
    await page.locator('[data-mode-option="fusion"]').click();
    await page.getByTestId('demo-start').click();
    await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', /en_ejecucion|preparando/);
    await page.locator('[data-view=terminal]').click();
    const term = page.locator('#terminal');
    await term.getByRole('button', { name: 'Elegir consola' }).click();
    await term.getByRole('button', { name: 'CMD', exact: true }).click();
    await term.locator('#cmd').fill('set /a 511+31');
    await term.locator('#cmd').press('Enter');
    const rows = term.locator('.live-console:visible .xterm-rows');
    await expect(rows).toContainText('542', { timeout: 20_000 });

    const requestClose = () =>
      app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.close();
        return (globalThis as unknown as { asked: string[] }).asked;
      });
    const asked = await requestClose();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('la consola abierta');
    expect(asked[0]).toContain('la demostración en curso');
    // Al cancelar, la consola sigue viva y responde.
    await page.keyboard.type('set /a 800+13');
    await page.keyboard.press('Enter');
    await expect(rows).toContainText('813');

    await app.evaluate(() => void Object.assign(globalThis, { answer: 1 }));
    await requestClose();
    await expect.poll(() => closed, { timeout: 15_000 }).toBe(true);
  } finally {
    await cleanupAll([() => (closed ? undefined : closeApp(app)), () => run.dispose()]);
  }
});
