// BM-04 · Mapa neuronal: tiempo por cuadro y CPU con 2, 3, 5 y 8 agentes, y con el mapa detenido (oculto).
// Ejecuta el código real del mapa en Chromium (Electron). Resultado en out/benchmarks/bm-04.json (no versionado).
// Las cifras describen el equipo de referencia y no son garantías (PRF-06).
import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, release } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';

const REPO = resolve(__dirname, '../..');
const OUT = join(REPO, 'out', 'bench');
const AGENTS = [2, 3, 5, 8];

test('[BM-04] [RNF-PERF-004] tiempo por cuadro y CPU del mapa neuronal con 2, 3, 5 y 8 agentes y con el mapa oculto', async () => {
  test.setTimeout(240_000);
  await test.step('compilar el arnés', async () => {
    await build({
      configFile: false,
      logLevel: 'silent',
      build: {
        outDir: OUT,
        emptyOutDir: true,
        minify: true,
        lib: {
          entry: join(__dirname, 'bm04-entry.ts'),
          formats: ['iife'],
          name: 'NousBm04',
          fileName: () => 'bm04.js',
        },
      },
    });
  });
  const app = await test.step('arrancar Electron', () =>
    electron.launch({ args: [join(__dirname, 'bm04-main.cjs')] }));
  try {
    const page = await test.step('ventana', () => app.firstWindow());
    await page.addScriptTag({ content: readFileSync(join(OUT, 'bm04.js'), 'utf8') });

    type Stats = {
      agents: number;
      fusion: number;
      lod: number;
      frames: number;
      avgMs: number;
      p95Ms: number;
      maxMs: number;
    };
    const frameTimes: Stats[] = [];
    for (const n of AGENTS)
      for (const fusion of [0, 1])
        for (const lod of [...new Set([0, n > 6 ? 2 : n > 4 ? 1 : 0])])
          frameTimes.push(
            await test.step(`N=${n} fusión=${fusion} LOD=${lod}`, () =>
              page.evaluate(
                ([a, f, l]) =>
                  (
                    window as unknown as {
                      bm04: { measure(a: number, f: number, l: number, fr: number): Stats };
                    }
                  ).bm04.measure(a, f, l, 300),
                [n, fusion, lod] as const,
              )),
          );

    // CPU del renderer con la cadencia real (31 ms) durante 4 s por caso, y con el bucle detenido (mapa oculto).
    const rendererCpu = () =>
      app.evaluate(({ app: a }) => {
        const m = a.getAppMetrics().find((p) => p.type === 'Tab');
        return m?.cpu.cumulativeCPUUsage ?? Number.NaN;
      });
    const wait = (ms: number) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms);
    const cpu: { agents: number | 'oculto'; cpuPercent: number }[] = [];
    for (const n of [...AGENTS, 'oculto' as const]) {
      await page.evaluate((a) => {
        const b = (window as unknown as { bm04: { startLoop(n: number): void; stopLoop(): void } }).bm04;
        if (a === 'oculto') b.stopLoop();
        else b.startLoop(a);
      }, n);
      await wait(500);
      const c0 = await rendererCpu();
      const t0 = Date.now();
      await wait(4000);
      const c1 = await rendererCpu();
      cpu.push({ agents: n, cpuPercent: Math.round(((c1 - c0) / ((Date.now() - t0) / 1000)) * 1000) / 10 });
    }
    await page.evaluate(() => (window as unknown as { bm04: { stopLoop(): void } }).bm04.stopLoop());

    const result = {
      benchmark: 'BM-04',
      fecha: new Date().toISOString(),
      equipo: {
        cpu: cpus()[0]?.model ?? 'desconocida',
        nucleos: cpus().length,
        windows: release(),
        electron: await app.evaluate(() => process.versions.electron),
      },
      lienzo: '900x560 CSS px; densidad de píxeles limitada (1,5–3)',
      nota: 'Tiempo de pintado en CPU por cuadro (como data-frame-ms); CPU del renderer en % de un núcleo. Sin garantías (PRF-06).',
      tiempoPorCuadro: frameTimes,
      cpu,
    };
    mkdirSync(join(REPO, 'out', 'benchmarks'), { recursive: true });
    writeFileSync(join(REPO, 'out', 'benchmarks', 'bm-04-harness.json'), JSON.stringify(result, null, 2));
    expect(frameTimes).toHaveLength(AGENTS.length * 2 + 4);
    // Con el bucle detenido, el mapa no consume CPU apreciable (PRF-01).
    const hidden = cpu.find((c) => c.agents === 'oculto')?.cpuPercent ?? 100;
    expect(hidden).toBeLessThan(2);
  } finally {
    await app.close();
  }
});
