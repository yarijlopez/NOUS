// E2E del esqueleto de M0 con Playwright `_electron` sobre `out/` (npm run build) en el entorno `test`.
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Locator,
  type Page,
} from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, REPO, type TestRun } from './test-env';

let app: ElectronApplication;
let page: Page;
let run: TestRun;

test.beforeAll(async () => {
  // Entorno de pruebas explícito, con raíz y esquema propios; sin servidor de desarrollo.
  run = createTestRun('nous-e2e-');
  app = await electron.launch({ args: [REPO], env: run.env() });
  page = await app.firstWindow();
  await keepInFront(app);
  await page.waitForSelector('[data-view-title]');
});

// La limpieza del esquema se hace aunque falle el cierre de Electron (revisión GIT-07, hallazgo 12).
test.afterAll(() => cleanupAll([() => closeApp(app), () => run?.dispose()]));

const VIEWS = [
  'Centro de control',
  'Proyectos',
  'Terminal',
  'Agentes',
  'Flujos de trabajo',
  'Skills',
  'Historial',
  'Configuración',
];

test('[RF-STUDIO-001] muestra las ocho vistas en el orden del prototipo y navega entre ellas', async () => {
  const nav = page.getByRole('navigation', { name: 'Navegación' }).getByRole('button');
  await expect(nav).toHaveText(VIEWS);
  for (const name of VIEWS) {
    await nav.filter({ hasText: name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(nav.filter({ hasText: name })).toHaveAttribute('aria-current', 'page');
  }
});

test('[RNF-SEC-001] el renderer no accede a Node y window.nous es mínimo y congelado', async () => {
  const probe = await page.evaluate(() => {
    const api = window.nous as unknown as Record<string, unknown>;
    const groups = Object.entries(api).filter(([, v]) => typeof v === 'object' && v !== null) as [
      string,
      Record<string, unknown>,
    ][];
    return {
      require: typeof (globalThis as Record<string, unknown>)['require'],
      process: typeof (globalThis as Record<string, unknown>)['process'],
      module: typeof (globalThis as Record<string, unknown>)['module'],
      keys: Object.keys(api).sort(),
      members: Object.fromEntries(groups.map(([k, v]) => [k, Object.keys(v).sort()])),
      onlyFunctions: groups.every(([, v]) => Object.values(v).every((f) => typeof f === 'function')),
      frozen: Object.isFrozen(api) && groups.every(([, v]) => Object.isFrozen(v)),
      url: location.href,
    };
  });
  expect(probe).toEqual({
    require: 'undefined',
    process: 'undefined',
    module: 'undefined',
    keys: [
      'agents',
      'backup',
      'budget',
      'confirmations',
      'consult',
      'contractVersion',
      'events',
      'notes',
      'patchReview',
      'preferences',
      'projects',
      'runs',
      'simulation',
      'system',
      'terminal',
    ],
    members: {
      backup: ['create'],
      budget: ['get', 'set'],
      agents: ['list'],
      confirmations: ['request'],
      consult: [
        'cancel',
        'cancelLogin',
        'closeInterrupted',
        'confirm',
        'history',
        'login',
        'preview',
        'status',
        'submit',
      ],
      terminal: ['catalog', 'close', 'open', 'subscribe', 'write'],
      events: ['subscribe'],
      notes: ['change', 'choices', 'learning', 'list'],
      patchReview: ['applyCopy', 'checkCopy', 'exportSelection', 'latestCopy', 'preview'],
      preferences: ['get', 'set'],
      projects: ['git', 'list', 'pickAndRegister', 'rename', 'select', 'unregister'],
      runs: ['cancel', 'close', 'decide', 'get', 'list'],
      simulation: ['start'],
      system: ['getInfo', 'getStatus'],
    },
    onlyFunctions: true,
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

test('[RF-SENTINEL-020] [VT-02] la sesión rechaza solicitudes de permisos', async () => {
  const result = await page.evaluate(async () => {
    const notification = await Notification.requestPermission();
    const location = await new Promise<number>((resolve) =>
      navigator.geolocation.getCurrentPosition(
        () => resolve(0),
        (e) => resolve(e.code),
      ),
    );
    return { notification, location };
  });
  expect(result).toEqual({ notification: 'denied', location: 1 });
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

/** Cambia el tema con el control de la barra superior (se aplica en el renderer aunque no haya base). */
async function setTheme(theme: 'light' | 'dark'): Promise<void> {
  const html = page.locator('html');
  if ((await html.getAttribute('data-theme')) !== theme) await page.getByTestId('theme-toggle').click();
  await expect(html).toHaveAttribute('data-theme', theme);
}

/** Lleva el foco al elemento solo con el tabulador (sin ratón). */
async function tabTo(target: Locator, max = 120): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('El elemento no es alcanzable con el tabulador');
}

test('[RF-SENTINEL-002] todas las ventanas aplican aislamiento de contexto, sandbox y sin Node; el IPC inválido se rechaza', async () => {
  const prefs = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((w) => {
      // Existe en tiempo de ejecución aunque los tipos de Electron 45 no lo declaren.
      const contents = w.webContents as unknown as {
        getLastWebPreferences(): Electron.WebPreferences | null;
      };
      const p = contents.getLastWebPreferences();
      return {
        contextIsolation: p?.contextIsolation,
        sandbox: p?.sandbox,
        nodeIntegration: p?.nodeIntegration,
      };
    }),
  );
  expect(prefs.length).toBeGreaterThan(0);
  for (const p of prefs) expect(p).toEqual({ contextIsolation: true, sandbox: true, nodeIntegration: false });
  const invalid = await page.evaluate(async () => {
    const api = window.nous as unknown as {
      preferences: { set: (k: unknown, v: unknown) => Promise<{ ok: boolean; error?: { code: string } }> };
    };
    const r = await api.preferences.set({ no: 'es una clave' }, 1);
    return r.ok ? 'aceptado' : r.error?.code;
  });
  expect(invalid).toBe('E-VALIDATION');
});

test('[RNF-ACC-002] [A11Y-02] las vistas, el tema y las preferencias se manejan solo con el teclado', async () => {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const nav = page.getByRole('navigation');
  for (const name of VIEWS) {
    await tabTo(nav.getByRole('button', { name, exact: true }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  }
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await tabTo(page.getByTestId('theme-toggle'));
  await page.keyboard.press('Enter');
  await expect(html).not.toHaveAttribute('data-theme', before ?? '');
  await page.keyboard.press('Enter');
  await expect(html).toHaveAttribute('data-theme', before ?? '');
  // En Configuración, el grupo de movimiento (Según el sistema, Reducido, Completo) se cambia con las flechas.
  const system = page.getByRole('radio', { name: 'Según el sistema' });
  await tabTo(system);
  await page.keyboard.press('ArrowRight');
  await expect(html).toHaveAttribute('data-motion', 'reduced');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Completo' })).toBeChecked();
  await expect(html).not.toHaveAttribute('data-motion', 'reduced');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(system).toBeChecked();
  // El foco es visible en los controles.
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
  expect(outline).not.toBe('none');
});

test('[RNF-AVAIL-001] sin red, las funciones locales se recorren sin errores ni peticiones externas', async () => {
  const external: string[] = [];
  const errors: string[] = [];
  const onRequest = (r: { url(): string }) => {
    if (!/^(nous|data|blob):/.test(r.url())) external.push(r.url());
  };
  const onError = (e: Error) => errors.push(e.message);
  page.on('request', onRequest);
  page.on('pageerror', onError);
  await app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows())
      w.webContents.session.enableNetworkEmulation({ offline: true });
  });
  try {
    for (const name of VIEWS) {
      await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    }
    const status = await page.evaluate(() => window.nous.system.getStatus());
    expect(status.ok).toBe(true);
    await page.getByTestId('theme-toggle').click();
    await page.getByTestId('theme-toggle').click();
  } finally {
    await app.evaluate(({ BrowserWindow }) => {
      for (const w of BrowserWindow.getAllWindows()) w.webContents.session.disableNetworkEmulation();
    });
    page.off('request', onRequest);
    page.off('pageerror', onError);
  }
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('[RNF-PORT-001] la suite se ejecuta en Windows 11 (equipo de referencia)', async () => {
  const sys = await app.evaluate(() => ({ platform: process.platform, version: process.getSystemVersion() }));
  expect(sys.platform).toBe('win32');
  const build = Number(sys.version.split('.')[2] ?? 0);
  expect(build).toBeGreaterThanOrEqual(22000);
});

test('[RNF-ACC-001] [A11Y-10] [A11Y-11] objetivos de al menos 24 × 24 px y tamaños mínimos de texto en las ocho vistas y los dos temas', async () => {
  const problems: string[] = [];
  for (const theme of ['claro', 'oscuro'] as const) {
    await setTheme(theme === 'claro' ? 'light' : 'dark');
    for (const name of VIEWS) {
      await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      const found = await page.evaluate(() => {
        const out: string[] = [];
        const visible = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        };
        const label = (el: Element) =>
          (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40);
        for (const el of document.querySelectorAll(
          'button, [role="tab"], [role="radio"]:not(input), a[href], select',
        )) {
          if (!visible(el) || el.closest('.sr-only')) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 24 || r.height < 24)
            out.push(`objetivo ${Math.round(r.width)}×${Math.round(r.height)}: ${label(el)}`);
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 12) out.push(`botón de ${fs}px: ${label(el)}`);
        }
        for (const el of document.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
          const target = el.closest('label') ?? el;
          const r = target.getBoundingClientRect();
          if (visible(target) && (r.width < 24 || r.height < 24))
            out.push(`casilla ${Math.round(r.width)}×${Math.round(r.height)}: ${label(target)}`);
        }
        for (const el of document.querySelectorAll('nav button')) {
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 13) out.push(`navegación de ${fs}px: ${label(el)}`);
        }
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement;
          if (!el || !n.textContent?.trim() || !visible(el) || el.closest('.sr-only')) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 10) out.push(`texto de ${fs}px: ${n.textContent.trim().slice(0, 40)}`);
        }
        return out;
      });
      problems.push(...found.map((f) => `${theme} · ${name} · ${f}`));
    }
  }
  expect([...new Set(problems)]).toEqual([]);
});

test('[RF-UX-001] [RF-UX-002] capturas de las ocho vistas en los dos temas para la validación visual', async () => {
  const dir = join(resolve(__dirname, '../..'), 'out', 'capturas');
  mkdirSync(dir, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const theme of ['claro', 'oscuro'] as const) {
    await setTheme(theme === 'claro' ? 'light' : 'dark');
    for (const [i, name] of VIEWS.entries()) {
      await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await page.waitForFunction(() =>
        document
          .getAnimations()
          .every(
            (a) =>
              !(a instanceof CSSAnimation) || a.animationName !== 'arctic-enter' || a.playState !== 'running',
          ),
      );
      await expect(page.getByTestId('toast')).toHaveCount(0);
      await page.screenshot({ path: join(dir, `vista-${theme}-${i + 1}.png`) });
    }
  }
});

// Debe ser la última prueba: tras cancelar main la navegación, Playwright la sigue considerando pendiente y los
// localizadores posteriores esperarían a que terminase.
test('[RNF-SEC-001] bloquea la navegación iniciada por el renderer', async () => {
  // El escuchador se instala en main antes de navegar (sin carrera con la navegación).
  await app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]?.webContents;
    if (!contents) throw new Error('sin ventana');
    const g = globalThis as { nousNavPrevented?: boolean };
    delete g.nousNavPrevented;
    contents.once('will-navigate', (event) =>
      setImmediate(() => (g.nousNavPrevented = event.defaultPrevented)),
    );
  });
  await page.evaluate(() => {
    location.href = 'https://example.invalid/';
  });
  await expect
    .poll(() => app.evaluate(() => (globalThis as { nousNavPrevented?: boolean }).nousNavPrevented))
    .toBe(true);
  const url = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.webContents.getURL(),
  );
  expect(url).toBe('nous://app/index.html');
});
