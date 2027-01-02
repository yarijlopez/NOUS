import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

test('[RF-MEMORY-002] [RF-TERMINAL-003] [RF-TERMINAL-004] [RF-TERMINAL-005] [RF-TERMINAL-013] Studio conserva sesiones entre panel y módulo, y redacta la vista previa', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  const run = createTestRun('nous-studio-');
  const dir = join(run.root, 'NOUS');
  const shots = join(REPO, 'out', 'capturas');
  mkdirSync(shots, { recursive: true });
  mkdirSync(dir);
  for (const skill of ['nous-arctic-glass', 'nous-testing', 'nous-terminal', 'nous-cortex']) {
    const path = join(dir, '.agents', 'skills', skill);
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, 'SKILL.md'), '# ' + skill);
  }
  execFileSync('git', ['init', '-q', '-b', 'feat/terminal-arctic'], { cwd: dir, windowsHide: true });
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240));
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [directory] })) as typeof dialog.showOpenDialog;
    }, dir);
    const shot = async (name: string) => {
      await page.mouse.move(2, 3);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(shots, 'terminal-' + name + '.png') });
    };
    const navigation = (name: string) => page.locator('[data-view=' + name + ']');
    await navigation('proyectos').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('NOUS');
    await page
      .getByRole('button', { name: 'Cerrar aviso' })
      .click({ timeout: 1200 })
      .catch(() => undefined);
    await navigation('control').click();
    await expect(page.getByTestId('git-summary')).toContainText('feat/terminal-arctic');
    await navigation('terminal').click();
    const term = page.locator('#terminal');
    await expect(term.locator('.rama')).toContainText('feat/terminal-arctic');
    await expect(term.getByText('nous-terminal', { exact: true })).toBeVisible();
    const theme = page.getByTestId('theme-toggle');
    if ((await page.locator('html').getAttribute('data-theme')) !== 'dark') await theme.click();
    await shot('modulo');
    await theme.click();
    await shot('claro');
    await theme.click();
    await page.locator('#dock-toggle').click();
    await expect(page.getByTestId('neural-map')).toBeVisible();
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every(
          (a) =>
            !(a instanceof CSSAnimation) || a.animationName !== 'arctic-enter' || a.playState !== 'running',
        ),
    );
    await shot('panel');
    await term.getByRole('button', { name: 'Abrir módulo Terminal' }).click();
    await term.getByRole('button', { name: 'Elegir consola' }).click();
    await term.getByRole('button', { name: 'CMD', exact: true }).click();
    await term.locator('#cmd').fill('set /a 511+31');
    await term.locator('#cmd').press('Enter');
    const rows = term.locator('.live-console:visible .xterm-rows');
    try {
      await expect(rows).toContainText('542', { timeout: 20000 });
      await page.keyboard.type('echo datos-de-sesion');
      await page.keyboard.press('Enter');
      await expect(rows).toContainText('datos-de-sesion');
      await page.keyboard.press('Control+j');
      await expect(navigation('control')).toHaveAttribute('aria-current', 'page');
      await expect(rows).toContainText('542');
      await page.keyboard.press('Control+j');
      await expect(term).toBeHidden();
      await navigation('terminal').click();
      await expect(rows).toContainText('542');
      await term
        .getByRole('tab', { name: /PowerShell/ })
        .first()
        .click();
      await expect(term.locator('#cmd')).toHaveValue('');
      await term.getByRole('tab', { name: /CMD/ }).click();
      await expect(rows).toContainText('542');
      await shot('sesion');
      await term.getByRole('button', { name: 'Dividir en columnas' }).click();
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(1)).toContainText('NOUS>', { timeout: 15000 });
      await page.keyboard.type('set /a 1221+12');
      await page.keyboard.press('Enter');
      await expect(rows.nth(1)).toContainText('1233');
      await expect(rows.nth(0)).not.toContainText('1233');
      await term.getByRole('button', { name: 'Apilar sesiones' }).click();
      await expect(term.locator('.console-layout')).toHaveAttribute('data-layout', 'rows');
      await page.keyboard.type('set /a 7777+11');
      await page.keyboard.press('Enter');
      await expect(rows.nth(1)).toContainText('7788');
      await term.locator('.console-caption').first().click();
      await page.keyboard.type('set /a 6222+33');
      await page.keyboard.press('Enter');
      await expect(rows.nth(0)).toContainText('6255');
      await expect(rows.nth(1)).not.toContainText('6255');
      await shot('dividida');
      await term.getByRole('button', { name: 'Ver solo la sesión activa' }).click();
      await expect(rows).toHaveCount(1);
      await page.keyboard.type('set /a 2121+21');
      await page.keyboard.press('Enter');
      await expect(rows).toContainText('2142');
      await term.getByRole('button', { name: 'Cerrar CMD 2', exact: true }).click();
      await term.getByRole('button', { name: 'Cerrar sesión' }).click();
      const question = term.getByRole('textbox', { name: 'Pregunta a NOUS' });
      await question.fill('¿Cómo reviso los cambios en Git?');
      await term.getByRole('button', { name: 'Revisar consulta' }).click();
      await expect(term.getByText('El entorno no admite conexiones reales.')).toBeVisible();
      await expect(term.getByRole('button', { name: 'Confirmar envío' })).toBeDisabled();
      await shot('preview');
      await term
        .getByRole('tab', { name: /PowerShell/ })
        .first()
        .click();
      await expect(question).toHaveValue('');
      await expect(term.getByRole('button', { name: 'Confirmar envío' })).toHaveCount(0);
      await question.fill('Pregunta de PowerShell');
      await term.getByRole('tab', { name: /CMD/ }).click();
      await expect(term.getByText('¿Cómo reviso los cambios en Git?')).toBeVisible();
      await term.getByRole('button', { name: 'Cerrar CMD' }).click();
      await term.getByRole('button', { name: 'Cerrar sesión' }).click();
      await expect(rows).toHaveCount(0);
      await term.getByRole('button', { name: 'Agentes', exact: true }).click();
      await expect(term.locator('.monitor')).toBeVisible();
      await expect(term.getByRole('textbox')).toHaveCount(0);
      await navigation('skills').click();
      const inventory = page.getByTestId('skills-list');
      await expect(inventory.getByRole('listitem')).toHaveCount(4);
      await page.getByRole('searchbox').fill('terminal');
      await expect(inventory.getByRole('listitem')).toHaveCount(1);
      await navigation('historial').click();
      await page.getByRole('button', { name: 'Nueva nota' }).click();
      await page.getByLabel('Título', { exact: true }).fill('Pruebas de la consola');
      await page.getByLabel('Decisión o lección').fill('Validar el cambio de sesión entre CMD y PowerShell.');
      await page.getByLabel('Contexto y motivo').fill('Mantener separadas las consultas de cada pestaña.');
      await page.getByRole('button', { name: 'Guardar para revisar' }).click();
      await page.getByText('Pruebas de la consola', { exact: true }).click();
      await page.getByRole('button', { name: 'Aprobar', exact: true }).click();
      await page.getByLabel('¿Cómo la revisaste?').fill('Ejecuté una prueba de cambio de pestaña.');
      await page.getByRole('button', { name: 'Aprobar', exact: true }).click();
      await expect(page.getByText('Vigente', { exact: true }).filter({ visible: true })).toBeVisible();
      await navigation('control').click();
      await navigation('historial').click();
      await expect(page.getByText('Pruebas de la consola', { exact: true })).toBeVisible();
      await page.getByText('Pruebas de la consola', { exact: true }).click();
      await page.getByRole('button', { name: 'Nueva versión' }).click();
      await page.getByLabel('Decisión o lección').fill('Revisar también la orientación de los paneles.');
      await page.getByRole('button', { name: 'Guardar para revisar' }).click();
      await page.getByText('Pruebas de la consola', { exact: true }).click();
      await page.getByText('Versiones anteriores', { exact: true }).click();
      await page.getByRole('button', { name: 'Restaurar v1', exact: true }).click();
      await page.getByLabel('Motivo', { exact: true }).fill('Mantener el alcance original.');
      await page.getByRole('button', { name: 'Restaurar versión', exact: true }).click();
      await expect(page.getByText(/Versión recuperada/)).toBeVisible();
      await page.getByText('Pruebas de la consola', { exact: true }).click();
      await expect(page.getByText(/Restaurada desde v1/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Aprobar', exact: true })).toBeVisible();
      await shot('memoria');
      expect(errors).toEqual([]);
    } catch (error) {
      await shot('fallo');
      console.log(errors);
      throw error;
    }
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
