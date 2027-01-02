// BM-01 (arranque), BM-02 (respuesta de la interfaz y tareas largas), RAM propia (RNF-RES-001, avance de BM-07) y
// CPU en reposo (RNF-RES-003, BM-09) sobre la aplicación real en el entorno `test`, con su propio esquema t_<ejecución>.
// Resultado en out/benchmarks/bm-app.json (no versionado). Protocolo y lectura: docs/entregas/M0/BENCHMARKS.md.
// Las cifras describen el equipo de referencia y no son garantías (PRF-06); la instrumentación de Playwright añade
// una sobrecarga pequeña que se documenta junto a los resultados.
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, release, totalmem, tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  cleanupAll,
  closeApp as close,
  createTestRun,
  keepInFront,
  provisioned,
  REPO,
} from '../e2e/test-env';

const run = createTestRun('nous-bench-');
const projectDir = mkdtempSync(join(tmpdir(), 'nous-proyecto-bench-'));
const VIEWS = [
  'Centro de control',
  'Proyectos',
  'Agentes',
  'Flujos de trabajo',
  'Skills',
  'Historial',
  'Configuración',
];
const WARM_LAUNCHES = 5;
const CPU_WINDOW_MS = 15_000;

interface Launch {
  readonly app: ElectronApplication;
  readonly page: Page;
  readonly ms: { readonly ventana: number; readonly usable: number; readonly base: number };
}

// Toda aplicación lanzada queda registrada hasta que su cierre se confirma: si un cierre falla, afterAll lo reintenta.
const openApps = new Set<ElectronApplication>();
async function closeApp(app: ElectronApplication): Promise<void> {
  await close(app);
  openApps.delete(app);
}

async function launch(): Promise<Launch> {
  const t0 = performance.now();
  const app = await electron.launch({ args: [REPO], env: run.env() });
  openApps.add(app);
  const page = await app.firstWindow();
  const ventana = performance.now() - t0;
  await page.waitForSelector('[data-view-title]');
  const usable = performance.now() - t0;
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const r = await window.nous.system.getStatus();
          return r.ok ? r.value.database.state : 'error';
        }),
      { timeout: 30_000, intervals: [25] },
    )
    .toBe('disponible');
  const base = performance.now() - t0;
  // Después de medir, para no añadir el viaje de ida y vuelta al arranque.
  await keepInFront(app);
  return { app, page, ms: { ventana, usable, base } };
}

const round1 = (x: number) => Math.round(x * 10) / 10;
const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};
const p95 = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1] ?? 0;

interface Metric {
  readonly type: string;
  readonly name: string;
  readonly ws: number;
  readonly priv: number;
  readonly cpu: number;
  readonly wakeups: number;
}

const metrics = (app: ElectronApplication): Promise<Metric[]> =>
  app.evaluate(({ app: a }) =>
    a.getAppMetrics().map((m) => ({
      type: m.type,
      name: m.serviceName ?? m.name ?? '',
      ws: m.memory.workingSetSize,
      priv: m.memory.privateBytes ?? 0,
      cpu: m.cpu.cumulativeCPUUsage ?? Number.NaN,
      wakeups: m.cpu.idleWakeupsPerSecond,
    })),
  );

/** RAM por tipo de proceso (MB) y total. Excluye PostgreSQL, que es un servicio aparte. */
async function ram(app: ElectronApplication) {
  const ms = await metrics(app);
  const mb = (kb: number) => round1(kb / 1024);
  const byType: Record<string, { ws: number; priv: number; n: number }> = {};
  for (const m of ms) {
    const k = m.type === 'Utility' ? `Utility:${m.name}` : m.type;
    const e = (byType[k] ??= { ws: 0, priv: 0, n: 0 });
    e.ws += m.ws;
    e.priv += m.priv;
    e.n++;
  }
  return {
    procesos: Object.fromEntries(
      Object.entries(byType).map(([k, v]) => [k, { n: v.n, workingSetMB: mb(v.ws), privadaMB: mb(v.priv) }]),
    ),
    totalWorkingSetMB: mb(ms.reduce((s, m) => s + m.ws, 0)),
    totalPrivadaMB: mb(ms.reduce((s, m) => s + m.priv, 0)),
  };
}

/** CPU media de todos los procesos de NOUS durante la ventana, en % de un núcleo, y desglose por tipo. */
async function cpu(app: ElectronApplication, page: Page, windowMs = CPU_WINDOW_MS) {
  const a = await metrics(app);
  const t0 = Date.now();
  await page.waitForTimeout(windowMs);
  const b = await metrics(app);
  const secs = (Date.now() - t0) / 1000;
  const typeOf = (m: Metric) => (m.type === 'Utility' ? `Utility:${m.name}` : m.type);
  const used: Record<string, number> = {};
  for (const m of b) {
    const before = a.find((x) => x.type === m.type && x.name === m.name && typeOf(x) === typeOf(m));
    if (!before) continue;
    used[typeOf(m)] = (used[typeOf(m)] ?? 0) + (m.cpu - before.cpu);
  }
  const pct = (s: number) => round1((s / secs) * 100);
  return {
    segundos: round1(secs),
    totalPct: pct(Object.values(used).reduce((s, v) => s + v, 0)),
    porTipoPct: Object.fromEntries(Object.entries(used).map(([k, v]) => [k, pct(v)])),
  };
}

async function goTo(page: Page, label: string): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: label, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(label);
}

test.afterAll(() =>
  cleanupAll([
    ...[...openApps].map((a) => () => closeApp(a)),
    () => rmSync(projectDir, { recursive: true, force: true }),
    () => run.dispose(),
  ]),
);

test('[BM-01] [BM-02] [RNF-PERF-001] [RNF-PERF-002] [RNF-RES-001] [RNF-RES-003] arranque, respuesta, RAM y CPU en reposo de la aplicación', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  test.setTimeout(480_000);

  // BM-01: el primer arranque crea el esquema t_<ejecución> y aplica las migraciones; los siguientes lo reutilizan.
  const startups: Launch['ms'][] = [];
  let current: Launch | null = null;
  for (let i = 0; i <= WARM_LAUNCHES; i++) {
    current = await launch();
    startups.push(current.ms);
    if (i < WARM_LAUNCHES) {
      await closeApp(current.app);
      current = null;
    }
  }
  if (!current) throw new Error('Sin aplicación');
  const { app, page } = current;
  await page.setViewportSize({ width: 1440, height: 900 });

  try {
    // BM-02: tareas largas del hilo de la interfaz (incluidas las del arranque, en búfer) y latencias.
    await page.evaluate(() => {
      const w = window as unknown as { __longTasks: number[] };
      w.__longTasks = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__longTasks.push(e.duration);
      }).observe({ type: 'longtask', buffered: true });
    });
    const longTaskCount = () =>
      page.evaluate(() => (window as unknown as { __longTasks: number[] }).__longTasks.length);
    const startupLongTasks = await page.evaluate(() => [
      ...(window as unknown as { __longTasks: number[] }).__longTasks,
    ]);
    const phases: Record<string, number> = {};
    let seen = await longTaskCount();
    const phase = async (name: string) => {
      const now = await longTaskCount();
      phases[name] = now - seen;
      seen = now;
    };

    const nav = await page.evaluate(async (labels) => {
      const settle = () =>
        new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const until = async (ok: () => boolean, what: string) => {
        const end = performance.now() + 10_000;
        while (!ok()) {
          if (performance.now() > end) throw new Error(`Sin respuesta: ${what}`);
          await new Promise((r) => setTimeout(r, 0));
        }
      };
      const out: { label: string; round: number; ms: number }[] = [];
      for (let round = 0; round < 6; round++)
        for (const label of labels) {
          const button = [...document.querySelectorAll<HTMLButtonElement>('nav button')].find(
            (b) => b.textContent?.trim() === label,
          );
          if (!button) throw new Error(`Sin botón para ${label}`);
          const t0 = performance.now();
          button.click();
          await until(() => document.querySelector('[data-view-title]')?.textContent === label, label);
          await settle();
          out.push({ label, round, ms: performance.now() - t0 });
        }
      return out;
    }, VIEWS);
    await phase('navegacion');

    const interactions = await page.evaluate(async () => {
      const settle = () =>
        new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const until = async (ok: () => boolean, what: string) => {
        const end = performance.now() + 10_000;
        while (!ok()) {
          if (performance.now() > end) throw new Error(`Sin respuesta: ${what}`);
          await new Promise((r) => setTimeout(r, 0));
        }
      };
      const html = document.documentElement;
      const theme: number[] = [];
      for (let i = 0; i < 6; i++) {
        const before = html.dataset['theme'];
        const t0 = performance.now();
        document.querySelector<HTMLButtonElement>('[data-testid="theme-toggle"]')?.click();
        await until(() => html.dataset['theme'] !== before, 'tema');
        await settle();
        theme.push(performance.now() - t0);
      }
      return { tema: theme };
    });
    await phase('cambioDeTema');

    // Interacción local en el Centro de control: elegir modo (sin E/S).
    await goTo(page, 'Centro de control');
    const modes = await page.evaluate(async () => {
      const settle = () =>
        new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const until = async (ok: () => boolean, what: string) => {
        const end = performance.now() + 10_000;
        while (!ok()) {
          if (performance.now() > end) throw new Error(`Sin respuesta: ${what}`);
          await new Promise((r) => setTimeout(r, 0));
        }
      };
      const out: number[] = [];
      for (const id of ['manual', 'comparar', 'fusion', 'consejo', 'automatico', 'fusion']) {
        const b = document.querySelector<HTMLButtonElement>(`[data-mode-option="${id}"]`);
        if (!b) throw new Error(`Sin modo ${id}`);
        const t0 = performance.now();
        b.click();
        await until(() => b.getAttribute('aria-checked') === 'true', id);
        await settle();
        out.push(performance.now() - t0);
      }
      return out;
    });
    await phase('cambioDeModo');

    // Reposo tras el arranque: 10 s para que se asienten las cachés y el sondeo de indicadores.
    await page.waitForTimeout(10_000);
    const ramReposoMapa = await ram(app);
    const cpuMapaAnimado = await cpu(app, page);
    await page.getByRole('button', { name: 'Pausar movimiento' }).click();
    const cpuMapaPausado = await cpu(app, page);
    await page.getByRole('button', { name: 'Reanudar movimiento' }).click();
    await goTo(page, 'Proyectos');
    const ramReposoSinMapa = await ram(app);
    const cpuSinMapa = await cpu(app, page);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.minimize());
    const cpuMinimizada = await cpu(app, page);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.restore());
    await phase('reposo');

    // En ejecución: demostración de Fusión con tres agentes simulados (ritmo de demostración).
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [dir] })) as typeof dialog.showOpenDialog;
    }, projectDir);
    await page.getByTestId('register-project').click();
    await expect(page.locator('[data-project]')).toHaveCount(1);
    await goTo(page, 'Centro de control');
    await page.locator('[data-mode-option="fusion"]').click();
    await page.getByTestId('demo-start').click();
    await expect(page.getByTestId('neural-map')).toHaveAttribute('data-phase', /independiente|intercambio/);
    const cpuDemostracion = await cpu(app, page, 12_000);
    const ramDemostracion = await ram(app);
    await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'esperando_aprobacion', {
      timeout: 90_000,
    });
    await page.getByRole('button', { name: 'Aceptar resultado' }).click();
    await expect(page.getByTestId('run-state')).toHaveAttribute('data-state', 'completada');
    await phase('demostracion');

    const longTasks = await page.evaluate(() => (window as unknown as { __longTasks: number[] }).__longTasks);
    const navMs = nav.map((n) => n.ms);
    const firstVisit = nav.filter((n) => n.round === 0);
    const result = {
      benchmark: 'BM-01, BM-02, RAM (RNF-RES-001) y CPU en reposo (RNF-RES-003)',
      fecha: new Date().toISOString(),
      equipo: {
        cpu: cpus()[0]?.model.trim() ?? 'desconocida',
        hilos: cpus().length,
        ramGB: round1(totalmem() / 1024 ** 3),
        windows: release(),
        electron: await app.evaluate(() => process.versions.electron),
      },
      nota: 'Lanzamiento con Playwright (_electron) en el entorno test; ventana 1440×900 tras el arranque. Sin garantías (PRF-06).',
      bm01: {
        primerArranqueConMigracionesMs: {
          ventana: round1(startups[0]?.ventana ?? 0),
          usable: round1(startups[0]?.usable ?? 0),
          baseDisponible: round1(startups[0]?.base ?? 0),
        },
        arranquesSiguientes: {
          n: WARM_LAUNCHES,
          usableMedianaMs: round1(median(startups.slice(1).map((s) => s.usable))),
          usableMaxMs: round1(Math.max(...startups.slice(1).map((s) => s.usable))),
          baseDisponibleMedianaMs: round1(median(startups.slice(1).map((s) => s.base))),
          ventanaMedianaMs: round1(median(startups.slice(1).map((s) => s.ventana))),
        },
        detalle: startups.map((s) => ({
          ventana: round1(s.ventana),
          usable: round1(s.usable),
          base: round1(s.base),
        })),
      },
      bm02: {
        navegacion: {
          muestras: navMs.length,
          medianaMs: round1(median(navMs)),
          p95Ms: round1(p95(navMs)),
          maxMs: round1(Math.max(...navMs)),
          primeraVisitaMs: Object.fromEntries(firstVisit.map((n) => [n.label, round1(n.ms)])),
          visitasSiguientesMedianaMs: round1(median(nav.filter((n) => n.round > 0).map((n) => n.ms))),
        },
        cambioDeTema: {
          medianaMs: round1(median(interactions.tema)),
          maxMs: round1(Math.max(...interactions.tema)),
        },
        cambioDeModo: { medianaMs: round1(median(modes)), maxMs: round1(Math.max(...modes)) },
        tareasLargas: {
          duranteArranque: startupLongTasks.map(round1),
          totales: longTasks.length,
          porFase: phases,
          maxMs: round1(Math.max(0, ...longTasks)),
          todasMs: longTasks.map(round1),
        },
      },
      ram: { reposoConMapa: ramReposoMapa, reposoSinMapa: ramReposoSinMapa, demostracion: ramDemostracion },
      cpu: {
        mapaAnimado: cpuMapaAnimado,
        mapaPausado: cpuMapaPausado,
        vistaSinMapa: cpuSinMapa,
        ventanaMinimizada: cpuMinimizada,
        demostracionFusion: cpuDemostracion,
      },
    };
    mkdirSync(join(REPO, 'out', 'benchmarks'), { recursive: true });
    writeFileSync(join(REPO, 'out', 'benchmarks', 'bm-app.json'), JSON.stringify(result, null, 2));
    // Comprobaciones de cordura, no objetivos (los fija la usuaria tras la primera medición).
    expect(startups).toHaveLength(WARM_LAUNCHES + 1);
    expect(cpuSinMapa.totalPct).toBeLessThan(cpuMapaAnimado.totalPct);
  } finally {
    await closeApp(app);
  }
});
