// E2E del esqueleto de M0 con Playwright `_electron` sobre `out/` (npm run build) en el entorno `test`.
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

let app: ElectronApplication;
let page: Page;
let testRoot: string;

test.beforeAll(async () => {
  testRoot = mkdtempSync(join(tmpdir(), 'nous-e2e-'));
  // Entorno de pruebas explícito; sin servidor de desarrollo.
  const env: Record<string, string> = { NOUS_ENV: 'test', NOUS_TEST_ROOT: testRoot };
  for (const [k, v] of Object.entries(process.env))
    if (v !== undefined && k !== 'ELECTRON_RENDERER_URL') env[k] ??= v;
  app = await electron.launch({ args: [resolve(__dirname, '../..')], env });
  page = await app.firstWindow();
  await page.waitForSelector('[data-view-title]');
});

test.afterAll(async () => {
  await app?.close();
  rmSync(testRoot, { recursive: true, force: true });
});

const VIEWS = [
  'Centro de control',
  'Proyectos',
  'Agentes',
  'Flujos de trabajo',
  'Skills',
  'Historial',
  'Configuración',
];

test('[RF-STUDIO-001] muestra las siete vistas en el orden del prototipo y navega entre ellas', async () => {
  const nav = page.getByRole('navigation', { name: 'Navegación' }).getByRole('button');
  await expect(nav).toHaveText(VIEWS);
  for (const name of VIEWS) {
    await nav.filter({ hasText: name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(nav.filter({ hasText: name })).toHaveAttribute('aria-current', 'page');
  }
});

test('[RNF-SEC-001] el renderer no accede a Node y window.nous es mínimo y congelado', async () => {
  const probe = await page.evaluate(() => ({
    require: typeof (globalThis as Record<string, unknown>)['require'],
    process: typeof (globalThis as Record<string, unknown>)['process'],
    module: typeof (globalThis as Record<string, unknown>)['module'],
    keys: Object.keys(window.nous).sort(),
    systemKeys: Object.keys(window.nous.system),
    frozen: Object.isFrozen(window.nous) && Object.isFrozen(window.nous.system),
    url: location.href,
  }));
  expect(probe).toEqual({
    require: 'undefined',
    process: 'undefined',
    module: 'undefined',
    keys: ['contractVersion', 'system'],
    systemKeys: ['getInfo'],
    frozen: true,
    url: 'nous://app/index.html',
  });
});

test('[RNF-SEC-001] la CSP bloquea scripts inline y la aplicación deniega ventanas nuevas', async () => {
  // Un script inline insertado en el documento debe bloquearse y generar una violación de CSP.
  const csp = await page.evaluate(
    () =>
      new Promise<{ executed: boolean; directive: string | null }>((resolveProbe) => {
        let directive: string | null = null;
        document.addEventListener('securitypolicyviolation', (e) => (directive = e.effectiveDirective), {
          once: true,
        });
        const s = document.createElement('script');
        s.textContent = 'window.__nousInline = true;';
        document.head.appendChild(s);
        setTimeout(() => {
          const executed = (window as unknown as Record<string, unknown>)['__nousInline'] === true;
          resolveProbe({ executed, directive });
        }, 200);
      }),
  );
  expect(csp).toEqual({ executed: false, directive: 'script-src-elem' });
  expect(await page.evaluate(() => window.open('https://example.invalid/'))).toBeNull();
  expect(app.windows()).toHaveLength(1);
});

test('[RF-SENTINEL-003] el diagnóstico llega por el gateway IPC validado', async () => {
  const r = await page.evaluate(() => window.nous.system.getInfo());
  expect(r.ok).toBe(true);
  if (r.ok) {
    expect(r.value.environment).toBe('test');
    expect(r.value.packaged).toBe(false);
  }
  await expect(page.getByTestId('environment')).toContainText('Entorno: test');
  await page.getByRole('button', { name: 'Configuración' }).click();
  await expect(page.getByTestId('diagnostics')).toContainText('45.7.0');
});

test('[RF-UX-002] alterna entre los temas claro y oscuro', async () => {
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.getByTestId('theme-toggle').click();
  const after = await html.getAttribute('data-theme');
  expect(after).not.toBe(before);
  expect(['light', 'dark']).toContain(after);
  await page.getByTestId('theme-toggle').click();
  await expect(html).toHaveAttribute('data-theme', before ?? '');
});

test('[RN-021] las funciones no disponibles aparecen marcadas y sin datos inventados', async () => {
  await page.getByRole('button', { name: 'Agentes' }).click();
  await expect(page.getByText('Ningún agente habilitado')).toBeVisible();
  await expect(page.getByText('Disponible en M1').first()).toBeVisible();
  await page.getByRole('button', { name: 'Flujos de trabajo' }).click();
  await expect(page.locator('[data-mode]')).toHaveCount(6);
  for (const item of await page.locator('[data-mode]').all())
    await expect(item).toContainText('Disponible en');
  await expect(page.getByRole('button', { name: 'Nueva tarea' })).toBeDisabled();
});

// Último: una navegación bloqueada deja a Playwright esperando su final, así que no la siguen más pruebas.
test('[RNF-SEC-001] bloquea la navegación iniciada por el renderer', async () => {
  const prevented = app.evaluate(
    ({ BrowserWindow }) =>
      new Promise<boolean>((resolveNav, reject) => {
        const contents = BrowserWindow.getAllWindows()[0]?.webContents;
        if (!contents) return reject(new Error('sin ventana'));
        contents.once('will-navigate', (event) => setImmediate(() => resolveNav(event.defaultPrevented)));
      }),
  );
  await page.evaluate(() => {
    location.href = 'https://example.invalid/';
  });
  expect(await prevented).toBe(true);
  const url = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.webContents.getURL(),
  );
  expect(url).toBe('nous://app/index.html');
});
