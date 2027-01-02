import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanupAll, closeApp, createTestRun, keepInFront, provisioned, REPO } from './test-env';

/** Abre NOUS listo para registrar `dir` como proyecto. */
async function ready(app: ElectronApplication, dir: string) {
  const page = await app.firstWindow();
  await keepInFront(app);
  await page.waitForSelector('[data-view-title]');
  await app.evaluate(({ dialog }, directory) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [directory] })) as typeof dialog.showOpenDialog;
  }, dir);
  return page;
}

test('[RF-TERMINAL-001] [RF-TERMINAL-002] [RF-TERMINAL-006] [VT-13] abre los shells disponibles en la carpeta validada y sigue mostrando su salida tras leer un archivo UTF-8', async () => {
  test.skip(!provisioned, 'nous_test no está aprovisionada');
  test.setTimeout(105000);
  const run = createTestRun('nous-conpty-');
  const dir = join(run.root, 'mi proyecto');
  mkdirSync(dir);
  // Windows PowerShell 5.1 convierte las comillas y los marcos en controles C1, que dejaban la consola muda.
  writeFileSync(join(dir, 'LEEME.md'), 'Di “hola”.\n═══ 🐛 ←\n');
  const app = await electron.launch({ args: [REPO], env: run.env() });
  try {
    const page = await ready(app, dir);
    const result = await page.evaluate(async () => {
      const project = await window.nous.projects.pickAndRegister();
      if (!project.ok || !project.value.project) throw Error('No se registró el proyecto');
      const projectId = project.value.project.id;
      const api = window.nous.terminal;
      const catalog = await api.catalog(projectId);
      if (!catalog.ok) throw Error(catalog.error.code);
      const inputs = { projectId, shell: 'cmd' as const, cols: 90, rows: 24 };
      const injected = { ...inputs, cwd: 'C:\\otro' };
      const invalid = await api.open(injected);
      if (invalid.ok || invalid.error.code !== 'E-VALIDATION') throw Error('El canal aceptó otra carpeta');
      const other = await api.open({ ...inputs, projectId: crypto.randomUUID() });
      if (other.ok || other.error.code !== 'E-POLICY') throw Error('Se aceptó otro proyecto');
      const passed: string[] = [];
      for (const shell of catalog.value.shells.filter((s) => s.available)) {
        const r = await api.open({ ...inputs, shell: shell.id });
        if (!r.ok) throw Error(shell.label + ' ' + r.error.message);
        const id = r.value.id;
        try {
          const blocked = await window.nous.projects.select(null);
          if (blocked.ok || blocked.error.code !== 'E-CONFLICT') throw Error('La sesión no se aisló');
          let buffer = '';
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(
              () => reject(Error(shell.label + ' sin respuesta: ' + buffer.slice(-270))),
              16000,
            );
            const off = api.subscribe(id, (packet) => {
              if (packet.type === 'data') {
                buffer += packet.data;
                api.write(id, { type: 'ack', seq: packet.seq });
                if (buffer.includes('mi proyecto') && buffer.includes('resultado-408')) {
                  clearTimeout(timer);
                  off();
                  resolve();
                }
              } else reject(Error('Proceso terminado antes de tiempo'));
            });
            api.write(id, { type: 'resize', cols: 106, rows: 26 });
            const command =
              shell.id === 'cmd'
                ? 'type LEEME.md & cd & set /a 400+8 & echo resultado-408'
                : shell.id === 'git-bash'
                  ? 'cat LEEME.md && pwd && echo resultado-$((400+8))'
                  : "cat LEEME.md; pwd; 'resultado-' + (400+8)";
            api.write(id, { type: 'input', data: command + '\r' });
          });
          passed.push(shell.id);
        } finally {
          await api.close(id);
        }
      }
      return passed;
    });
    expect(result).toEqual(expect.arrayContaining(['powershell', 'cmd']));
  } finally {
    await cleanupAll([() => closeApp(app), () => run.dispose()]);
  }
});
