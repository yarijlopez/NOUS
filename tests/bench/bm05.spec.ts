import { _electron as electron, expect, test } from '@playwright/test';
import { join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from '../e2e/test-env';
// BM-05. Prueba reproducible de presión sobre el transporte sin persistir la salida.
type Probe = { maxGapMs: number; frames: number; last: number; running: boolean };
type ProbedWindow = Window & { __bm05: Probe };
const producer = String.raw`
const block=('X'.repeat(62)+'\r\n').repeat(1024);
let remaining=1600;
function send(){
  while(remaining>0){
    remaining--;
    if(!process.stdout.write(block)){
      process.stdout.once('drain',send);
      return;
    }
  }
  console.log('MARCADOR-FINAL-104857600');
}
send();
`;
test('[RNF-PERF-005] [BM-05] carga sintética de 100 MiB en ConPTY y xterm de Studio', async () => {
  test.skip(!provisioned, 'Requiere nous_test');
  const run = createTestRun('nous-bm05-');
  const dir = join(run.root, 'Prueba');
  mkdirSync(dir);
  writeFileSync(join(dir, 'carga.cjs'), producer);
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await app.firstWindow();
    await keepInFront(app);
    await page.setViewportSize({ width: 1440, height: 900 });
    await app.evaluate(({ dialog }, root) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [root] });
    }, dir);
    await page.locator('[data-view=proyectos]').click();
    await page.getByTestId('register-project').click();
    await expect(page.getByTestId('active-project')).toContainText('Prueba');
    await page.locator('[data-view=terminal]').click();
    const t = page.locator('#terminal');
    await t.getByRole('button', { name: 'Elegir consola' }).click();
    await t.getByRole('button', { name: 'CMD', exact: true }).click();
    await t.locator('#cmd').fill('set /a 712+172');
    await t.locator('#cmd').press('Enter');
    const rows = t.locator('.live-console:visible .xterm-rows');
    await expect(rows).toContainText('884', { timeout: 20000 });
    await page.evaluate(() => {
      const s = { maxGapMs: 0, frames: 0, last: performance.now(), running: true };
      (window as unknown as ProbedWindow).__bm05 = s;
      function frame(now: number) {
        if (!s.running) return;
        s.maxGapMs = Math.max(s.maxGapMs, now - s.last);
        s.frames++;
        s.last = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const memory = () =>
      app.evaluate(({ app }) => app.getAppMetrics().reduce((n, m) => n + m.memory.workingSetSize, 0) / 1024);
    const base = await memory();
    let peak = base;
    const start = Date.now();
    let complete = false,
      stop = '',
      samples = 0;
    let searchMs: number | null = null;
    await page.keyboard.type('node carga.cjs');
    await page.keyboard.press('Enter');
    while (Date.now() - start < 125000) {
      peak = Math.max(peak, await memory());
      samples++;
      const seen = await page.evaluate(() => ({
        ok: document
          .querySelector('.live-console .xterm-rows')
          ?.textContent?.includes('MARCADOR-FINAL-104857600'),
        fail: !!document.querySelector('.live-console .warn'),
      }));
      if (seen.fail || peak > base + 1300) {
        stop = seen.fail ? 'cierre de sesión' : 'límite de la prueba';
        break;
      }
      if (seen.ok) {
        complete = true;
        break;
      }
      if (searchMs === null && (await rows.textContent())?.includes('X'.repeat(30))) {
        const clicked = performance.now();
        await t.getByRole('button', { name: 'Buscar en la salida', exact: true }).click({ timeout: 5000 });
        await expect(t.getByLabel('Buscar en la terminal')).toBeVisible();
        searchMs = performance.now() - clicked;
        await page.keyboard.press('Escape');
        await expect(t.getByLabel('Buscar en la terminal')).toHaveCount(0);
        await expect(t.locator('.live-console:visible .xterm-helper-textarea')).toBeFocused();
        expect(await rows.textContent()).not.toContain('MARCADOR-FINAL-104857600');
      }
      await page.waitForTimeout(350);
    }
    const elapsedMs = Date.now() - start;
    const stats = await page.evaluate(() => {
      const s = (window as unknown as ProbedWindow).__bm05;
      s.running = false;
      return { frames: s.frames, maxGapMs: s.maxGapMs };
    });
    const data = {
      complete,
      elapsedMs,
      stop,
      samples,
      searchMs,
      ...stats,
      baseMiB: base,
      peakMiB: peak,
      afterMiB: await memory(),
    };
    const output = join(REPO, 'out', 'benchmarks');
    mkdirSync(output, { recursive: true });
    writeFileSync(join(output, 'bm-05.json'), JSON.stringify(data, null, 2));
    expect(complete).toBe(true);
    expect(searchMs).not.toBeNull();
    expect(stats.frames).toBeGreaterThan(0);
    await page.keyboard.type('set /a 905+12');
    await page.keyboard.press('Enter');
    await expect(rows).toContainText('917');
    await t.getByRole('button', { name: 'Cerrar CMD' }).click();
    await t.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(rows).toHaveCount(0);
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
