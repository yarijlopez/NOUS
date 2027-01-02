import { execFileSync } from 'node:child_process';
// Demostraciones de M0 (prompt de la entrega): A) registrar → seleccionar → cerrar y reabrir conservando proyecto y
// preferencias; B) tres agentes simulados en Fusión, con mezcla y separación conservando la identidad. Requieren
// `nous_test` aprovisionada; sin ella se omiten con motivo. Capturas y medición de BM-04 en out/ (no versionado).
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

const SHOTS = join(REPO, 'out', 'capturas');
const BENCH = join(REPO, 'out', 'benchmarks');
// La misma raíz (y por tanto el mismo esquema) sobrevive al reinicio de la Demostración A: persistencia controlada.
const run = createTestRun('nous-demo-');
const projectDir = mkdtempSync(join(tmpdir(), 'nous-proyecto-demo-'));
writeFileSync(join(projectDir, 'LEEME.txt'), 'Proyecto de demostración de NOUS.');

let app: ElectronApplication | null = null;
let page: Page;

async function launch(): Promise<void> {
  app = await electron.launch({ args: [REPO], env: run.env() });
  page = await app.firstWindow();
  await keepInFront(app);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForSelector('[data-view-title]');
  // Los diálogos nativos de main se sustituyen en la prueba: elegir carpeta y confirmar.
  await app.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
    dialog.showMessageBox = (() =>
      Promise.resolve({ response: 1, checkboxChecked: false })) as unknown as typeof dialog.showMessageBox;
  }, projectDir);
  await expect(page.getByTestId('indicator-db')).toHaveAttribute('data-state', /.+/);
}

/** Cambia el movimiento desde Configuración, como la usuaria (el renderer aplica y persiste). */
async function setMotion(label: 'Según el sistema' | 'Reducido' | 'Completo'): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Movimiento' }).getByRole('radio', { name: label }).check();
}

/** Captura cuando ha terminado la animación de entrada de la vista (arctic-enter, 420 ms). */
async function shot(name: string): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          !(a instanceof CSSAnimation) || a.animationName !== 'arctic-enter' || a.playState !== 'running',
      ),
  );
  await page.screenshot({ path: join(SHOTS, name) });
}

async function dbAvailable(): Promise<boolean> {
  const r = await page.evaluate(() => window.nous.system.getStatus());
  return r.ok && r.value.database.state === 'disponible';
}

test.describe.configure({ mode: 'serial' });
test.skip(!provisioned, 'nous_test no está aprovisionada: ejecuta tools/db/provision/provision.mjs');

// Esquema t_<ejecución> (EnvironmentGuard destructiva) y raíz, aunque falle el cierre o el borrado anterior.
test.afterAll(() =>
  cleanupAll([
    () => closeApp(app),
    () => rmSync(projectDir, { recursive: true, force: true }),
    () => run.dispose(),
  ]),
);

test('[RF-PROJ-001] [RF-STUDIO-003] [RF-STUDIO-009] [RF-STUDIO-012] Demostración A: registrar, seleccionar, reabrir y conservar', async () => {
  mkdirSync(SHOTS, { recursive: true });
  await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');

  await page.getByRole('button', { name: 'Proyectos', exact: true }).click();
  await page.getByTestId('register-project').click();
  const row = page.locator('[data-project]').first();
  await expect(row).toHaveAttribute('data-active', 'true');
  await expect(page.getByTestId('active-project')).toContainText('nous-proyecto-demo-');
  await expect(page.getByText('Sin Git')).toBeVisible();
  // El estado de Git se vuelve a leer bajo demanda sin bloquear la vista.
  await page.getByTestId('refresh-git').click();
  await expect(page.getByText('Sin Git')).toBeVisible();
  // Registrar de nuevo la misma carpeta no la duplica (RF-PROJ-002).
  await page.getByTestId('register-project').click();
  await expect(page.locator('[data-project]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByRole('radio', { name: 'Oscuro' }).check();
  await page.getByRole('radio', { name: 'Reducido' }).check();
  await expect(page.getByTestId('prefs-persisted')).toHaveAttribute('data-persisted', 'true');
  await page.getByRole('button', { name: 'Proyectos', exact: true }).click();
  await expect(page.getByText('Sin Git')).toBeVisible();
  await shot('demo-a-1-registrado.png');
  // La vista abierta se persiste agrupada: se espera a que conste antes de cerrar.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const r = await window.nous.preferences.get();
        return r.ok ? r.value.vista : null;
      }),
    )
    .toBe('proyectos');

  await closeApp(app);
  app = null;
  await launch();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Proyectos');
  await expect(page.locator('[data-project]')).toHaveCount(1);
  await expect(page.locator('[data-project]').first()).toHaveAttribute('data-active', 'true');
  await expect(page.getByText('Sin Git')).toBeVisible();
  await shot('demo-a-2-reabierto.png');
  // Vuelve al movimiento completo para la demostración B.
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByRole('radio', { name: 'Completo' }).check();
});

test('[RF-STUDIO-002] [RF-UX-005] [RF-UX-007] [RF-NEXUS-018] Demostración B: tres agentes simulados en Fusión, mezcla y separación', async () => {
  test.setTimeout(180_000);
  if (!app) await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');
  await page.getByRole('button', { name: 'Centro de control', exact: true }).click();
  const map = page.getByTestId('neural-map');
  await expect(map).toBeVisible();
  await expect(page.getByTestId('simulation-label')).toBeVisible();
  await shot('demo-b-1-reposo.png');

  await page.locator('[data-mode-option="fusion"]').click();
  await expect(page.getByTestId('demo-participants').getByRole('checkbox')).toHaveCount(3);
  await page.getByTestId('demo-start').click();
  await expect(page.getByTestId('run-state')).toHaveAttribute(
    'data-state',
    /en_ejecucion|preparando_contexto/,
  );
  const canvas = map.locator('canvas');

  // Mezcla: la esfera se alcanza durante la síntesis real.
  await expect(map).toHaveAttribute('data-phase', 'sintesis', { timeout: 60_000 });
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-fusion')), { timeout: 30_000 })
    .toBeGreaterThan(0.99);
  await shot('demo-b-2-fusion.png');
  const frameMs = Number(await canvas.getAttribute('data-frame-ms'));
  const lod = Number(await canvas.getAttribute('data-lod'));

  // Separación: cada nodo vuelve a su red; la ejecución espera la decisión de la usuaria.
  await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'esperando_aprobacion', {
    timeout: 60_000,
  });
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-fusion')), { timeout: 30_000 })
    .toBe(0);
  await expect(page.getByTestId('map-status')).toContainText('Aprobación pendiente');
  await shot('demo-b-3-separado.png');

  await page.getByRole('button', { name: 'Aceptar resultado' }).click();
  await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'completada');
  await expect(page.locator('[data-step]')).toHaveCount(3);
  for (const step of await page.locator('[data-step]').all())
    await expect(step).toHaveAttribute('data-status', 'completado');

  await page.locator('[data-step]').last().scrollIntoViewIfNeeded();
  await shot('demo-b-4-aceptado.png');
  mkdirSync(BENCH, { recursive: true });
  writeFileSync(
    join(BENCH, 'bm-04.json'),
    JSON.stringify(
      {
        benchmark: 'BM-04',
        agentes: 3,
        fase: 'sintesis',
        pintadoMedioMs: frameMs,
        nivelDetalle: lod,
        viewport: '1440x900',
        fecha: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  expect(frameMs).toBeGreaterThan(0);
});

test('[RNF-ACC-002] [RNF-ACC-003] la demostración se recorre solo con teclado y, con movimiento reducido, cada fase se lee en texto', async () => {
  test.setTimeout(120_000);
  if (!app) await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');
  const tabTo = async (target: ReturnType<Page['locator']>, max = 150) => {
    for (let i = 0; i < max; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error('El elemento no es alcanzable con el tabulador');
  };
  const nav = page.getByRole('navigation');
  await tabTo(nav.getByRole('button', { name: 'Configuración', exact: true }));
  await page.keyboard.press('Enter');
  // Movimiento reducido y ritmo rápido, con las flechas.
  // Con radios nativos, el tabulador entra por la opción marcada del grupo; las flechas cambian la selección.
  const motion = page.getByRole('radiogroup', { name: 'Movimiento' });
  await tabTo(motion.locator('input:checked'));
  const reduced = motion.getByRole('radio', { name: 'Reducido' });
  const key = (await motion.getByRole('radio', { name: 'Completo' }).isChecked())
    ? 'ArrowLeft'
    : 'ArrowRight';
  for (let i = 0; i < 3 && !(await reduced.isChecked()); i++) await page.keyboard.press(key);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await tabTo(page.getByRole('radio', { name: /^Demostración/ }));
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /^Rápida/ })).toBeChecked();

  await tabTo(nav.getByRole('button', { name: 'Centro de control', exact: true }));
  await page.keyboard.press('Enter');
  await tabTo(page.getByTestId('demo-modes').locator('[tabindex="0"]'));
  for (
    let i = 0;
    i < 6 && (await page.locator('[data-mode-option="fusion"]').getAttribute('aria-checked')) !== 'true';
    i++
  )
    await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-mode-option="fusion"]')).toBeFocused();

  // Registra cada texto de fase que se anuncia en la región accesible del mapa.
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="map-phase-live"]');
    const seen: string[] = [];
    (window as unknown as { nousPhases: string[] }).nousPhases = seen;
    if (el)
      new MutationObserver(() => seen.push(el.textContent ?? '')).observe(el, {
        childList: true,
        characterData: true,
        subtree: true,
      });
  });
  await tabTo(page.getByTestId('demo-start'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'esperando_aprobacion', {
    timeout: 60_000,
  });
  const phases = await page.evaluate(() =>
    (window as unknown as { nousPhases: string[] }).nousPhases.join(' | '),
  );
  for (const label of ['Trabajo independiente', 'Intercambio', 'Síntesis', 'Separación'])
    expect(phases).toContain(`Fase: ${label}`);
  // Sin animación: el mapa no mantiene un bucle en marcha.
  await expect(page.getByTestId('neural-map').locator('canvas')).toHaveAttribute('data-running', 'false');
  await tabTo(page.getByRole('button', { name: 'Aceptar resultado' }));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'completada');
  // Deja el ritmo de demostración y el movimiento según el sistema para las pruebas siguientes.
  await setMotion('Según el sistema');
  await page.getByRole('radio', { name: /^Demostración/ }).check();
});

test('[RF-UX-009] [RNF-ACC-003] con movimiento reducido el mapa no anima y su estado se lee en texto', async () => {
  if (!app) await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');
  const toMap = async () => {
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Centro de control', exact: true })
      .click();
    await expect(page.getByTestId('neural-map')).toBeVisible();
    return page.getByTestId('neural-map').locator('canvas');
  };
  await setMotion('Completo');
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduced');
  await expect(await toMap()).toHaveAttribute('data-running', 'true');
  await setMotion('Reducido');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(await toMap()).toHaveAttribute('data-running', 'false');
  await expect(page.getByTestId('map-status')).not.toBeEmpty();
  await expect(page.getByTestId('map-phase-live')).toHaveText(/\S/);
  await setMotion('Según el sistema');
});

test('[RF-PROJ-016] [RN-027] desregistrar exige la confirmación nativa y no borra archivos', async () => {
  if (!app) await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');
  await page.getByRole('button', { name: 'Proyectos', exact: true }).click();
  // Sin token emitido por main, la orden se rechaza.
  const id = await page.locator('[data-project]').count();
  expect(id).toBe(1);
  const direct = await page.evaluate(async () => {
    const list = await window.nous.projects.list();
    if (!list.ok) return 'sin-lista';
    const p = list.value.projects[0];
    if (!p) return 'sin-proyecto';
    const r = await window.nous.projects.unregister(p.id, 'token-inventado-por-el-renderer');
    return r.ok ? 'aceptado' : r.error.code;
  });
  expect(direct).toBe('E-POLICY');
  // La confirmación queda ligada a la versión del proyecto que se mostró: un cambio posterior la invalida.
  const stale = await page.evaluate(async () => {
    const list = await window.nous.projects.list();
    const p = list.ok ? list.value.projects[0] : undefined;
    if (!p) return 'sin-proyecto';
    const t = await window.nous.confirmations.request({ action: 'proyecto.desregistrar', projectId: p.id });
    if (!t.ok) return `sin-token:${t.error.code}`;
    if (!(await window.nous.projects.rename(p.id, 'Renombrado tras confirmar')).ok) return 'sin-renombrar';
    const r = await window.nous.projects.unregister(p.id, t.value.token);
    return r.ok ? 'aceptado' : r.error.code;
  });
  expect(stale).toBe('E-CONFLICT');
  await expect(page.locator('[data-project]')).toHaveCount(1);
  // projects.unregister admite 2 órdenes por segundo y las dos anteriores ya las han usado: se espera a que pase la
  // ventana del límite para que la orden de la interfaz no reciba E-RATE (comportamiento correcto del canal).
  await page.waitForTimeout(1_100);
  await page.getByRole('button', { name: /^Desregistrar/ }).click();
  await expect(page.locator('[data-project]')).toHaveCount(0);
  expect(readdirSync(projectDir)).toEqual(['LEEME.txt']);
});

test('[RF-STUDIO-009] [RF-PROJ-003] cambiar de proyecto no mezcla ramas ni descarta la tercera consulta Git', async () => {
  if (!app) await launch();
  test.skip(!(await dbAvailable()), 'PostgreSQL no disponible para nous_test');
  await page.locator('[data-view=proyectos]').click();
  for (const name of ['alfa', 'beta', 'gamma']) {
    const dir = join(run.root, 'prueba-' + name);
    mkdirSync(dir);
    execFileSync('git', ['init', '-q', '-b', 'rama-' + name], { cwd: dir, windowsHide: true });
    await app?.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
    }, dir);
    // projects.pickAndRegister admite 2 órdenes por segundo: si el tercero llega antes, se pide otra vez.
    await expect(async () => {
      await page.getByTestId('register-project').click();
      await expect(page.getByTestId('sidebar-projects').getByText(basename(dir))).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: 15_000 });
    await expect(page.locator('[data-project]').filter({ hasText: 'rama-' + name })).toHaveCount(1);
  }
  await page.getByTestId('refresh-git').click();
  await expect(page.locator('[data-project]').filter({ hasText: 'rama-' })).toHaveCount(3);
  await page.locator('[data-view=control]').click();
  const project = page.getByTestId('control-project');
  await expect(project).toContainText('rama-alfa');
  await page.getByTestId('sidebar-projects').getByText('prueba-beta').click();
  await expect(project).toContainText('prueba-beta');
  await expect(project).not.toContainText('rama-alfa');
  await expect(project).toContainText('rama-beta');
});
