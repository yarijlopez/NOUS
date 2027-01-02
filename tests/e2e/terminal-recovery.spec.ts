// VT-13 y RF-STUDIO-009. Solo el host que lanza esta ventana en el proyecto sintético.
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { UtilityProcess } from 'electron';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-TERMINAL-003] [RF-TERMINAL-006] [RF-STUDIO-009] [VT-13] la caída de una consola libera su árbol y permite otra sesión sin repetir órdenes', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  test.setTimeout(75000);
  const run = createTestRun('nous-recovery-');
  const dir = join(run.root, 'Laboratorio');
  mkdirSync(dir);
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await app.evaluate(({ dialog }, root) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [root] })) as typeof dialog.showOpenDialog;
    }, dir);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Laboratorio');
    await page.locator('[data-view=terminal]').click();
    if ((await page.locator('html').getAttribute('data-theme')) !== 'dark')
      await page.getByTestId('theme-toggle').click();
    const term = page.locator('#terminal');
    // La referencia nativa queda en main de la aplicación desechable. No se termina por PID.
    const host = await app.evaluateHandle(({ utilityProcess }) => {
      if (process.env['NOUS_ENV'] !== 'test') throw Error('Se requiere la aplicación de pruebas.');
      const original = utilityProcess.fork;
      let captured: UtilityProcess | undefined;
      utilityProcess.fork = (...args) => {
        const process = original.apply(utilityProcess, args);
        if (args[2]?.serviceName === 'nous-pty-host') {
          utilityProcess.fork = original;
          captured = process;
        }
        return process;
      };
      return { interrupt: () => captured?.kill() };
    });
    await term.getByRole('button', { name: 'Elegir consola' }).click();
    await term.getByRole('button', { name: 'CMD', exact: true }).click();
    await term.locator('#cmd').fill('prompt NOUS$G & cls & set /a 511+31');
    await term.locator('#cmd').press('Enter');
    const rows = term.locator('.live-console:visible .xterm-rows');
    await expect(rows).toContainText('542', { timeout: 20000 });
    await page.keyboard.type(
      '"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "Write-Output (\'HIJO-\' + $PID); Start-Sleep -Seconds 40"',
    );
    await page.keyboard.press('Enter');
    await expect(rows).toContainText(/HIJO-\d+/, { timeout: 12000 });
    const childPid = Number((await rows.innerText()).match(/HIJO-(\d+)/)?.[1]);
    expect(Number.isSafeInteger(childPid) && childPid > 0).toBe(true);
    const alive = () => {
      try {
        process.kill(childPid, 0);
        return true;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ESRCH') return false;
        throw e;
      }
    };
    expect(alive()).toBe(true);
    expect(await host.evaluate((h) => h.interrupt())).toBe(true);
    await expect.poll(alive, { timeout: 7000 }).toBe(false);
    await expect(term.getByText(/Se perdió la conexión con la consola/)).toBeVisible({ timeout: 8000 });
    await expect(term.getByRole('button', { name: 'Dividir en columnas' })).toBeDisabled();
    const captures = join(REPO, 'out', 'capturas');
    mkdirSync(captures, { recursive: true });
    await page.screenshot({ path: join(captures, 'terminal-recuperacion.png') });
    await term.getByRole('button', { name: 'Abrir CMD en otra pestaña' }).click();
    await expect(term.locator('#cmd')).toHaveValue('');
    await expect(rows).toHaveCount(0);
    await term.locator('#cmd').fill('set /a 800+13');
    await term.locator('#cmd').press('Enter');
    await expect(rows).toContainText('813', { timeout: 20000 });
    await expect(rows).not.toContainText('HIJO-');
    await expect(rows).not.toContainText('NOUS>');
    await page.keyboard.type('exit 23');
    await page.keyboard.press('Enter');
    await expect(term.getByText('Sesión finalizada · código 23')).toBeVisible();
    await expect(term.getByText(/Se perdió la conexión/)).toBeHidden();
    await term.getByRole('button', { name: 'Cerrar CMD', exact: true }).click();
    await expect(term.getByText(/Se perdió la conexión/)).toHaveCount(0);
    // Una recarga conserva el proyecto, pero no el puerto ni la salida de la sesión anterior.
    await term.getByRole('button', { name: 'Abrir CMD en otra pestaña' }).click();
    await term.locator('#cmd').fill('set /a 904+12');
    await term.locator('#cmd').press('Enter');
    await expect(rows).toContainText('916', { timeout: 20000 });
    const blocked = await page.evaluate(async () => {
      const r = await window.nous.projects.select(null);
      return r.ok ? '' : r.error.code;
    });
    expect(blocked).toBe('E-CONFLICT');
    await page.reload();
    await expect(page.getByTestId('active-project')).toContainText('Laboratorio');
    await page.locator('[data-view=terminal]').click();
    await expect(term.locator('#cmd')).toHaveValue('');
    await expect(term.locator('.live-console')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(async () => (await window.nous.projects.select(null)).ok), { timeout: 7000 })
      .toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
