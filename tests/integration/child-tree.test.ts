import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import electron from 'electron';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { buildChildEnv } from '../../src/modules/sentinel/infrastructure/env-builder';

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ESRCH') return false;
    throw e;
  }
}

it.runIf(process.platform === 'win32')(
  '[RF-SENTINEL-021] [VT-09] al caer main de Electron salen el utilityProcess y su descendiente desacoplado',
  async () => {
    const root = mkdtempSync(join(tmpdir(), 'nous-child-tree-'));
    try {
      await build({
        configFile: false,
        publicDir: false,
        logLevel: 'silent',
        build: {
          outDir: root,
          emptyOutDir: false,
          minify: false,
          target: 'node24',
          lib: {
            entry: {
              main: join(__dirname, 'child-tree-main.ts'),
              host: join(__dirname, 'child-tree-host.ts'),
            },
            formats: ['cjs'],
            fileName: (_, name) => name + '.cjs',
          },
          rolldownOptions: { external: [/^node:/, 'electron'] },
        },
      });
      const system = process.env['SystemRoot'];
      if (!system) throw Error('Falta SystemRoot.');
      const env = buildChildEnv({
        base: process.env,
        tempDir: root,
        set: {
          PATH: join(system, 'System32') + ';' + system,
          USERPROFILE: root,
          APPDATA: root,
          LOCALAPPDATA: root,
          HOME: root,
          NOUS_ENV: 'test',
          NOUS_TEST_ROOT: root,
          TREE_NODE: process.execPath,
        },
      });
      const main = spawn(electron as unknown as string, ['--user-data-dir=' + root, join(root, 'main.cjs')], {
        cwd: root,
        windowsHide: true,
        env,
        stdio: 'ignore',
        timeout: 22000,
      });
      const exited = once(main, 'exit').then(
        () => true,
        () => false,
      );
      try {
        await once(main, 'spawn');
        const marker = join(root, 'ready.json');
        await expect.poll(() => existsSync(marker) || main.exitCode !== null, { timeout: 16000 }).toBe(true);
        expect(main.exitCode).toBeNull();
        const ids: unknown = JSON.parse(readFileSync(marker, 'utf8'));
        if (
          !Array.isArray(ids) ||
          ids.length !== 4 ||
          new Set(ids).size !== 4 ||
          !ids.every((n) => Number.isSafeInteger(n) && n > 0)
        )
          throw Error('Árbol de prueba incompleto.');
        expect(ids[0]).toBe(main.pid);
        expect(ids.map(alive)).toEqual([true, true, true, true]);
        // Se termina solo el proceso creado aquí por su handle. Nunca se envían señales destructivas a los PID informados.
        expect(main.kill('SIGKILL')).toBe(true);
        expect(await exited).toBe(true);
        await expect.poll(() => ids.map(alive), { timeout: 4000 }).toEqual([false, false, false, false]);
      } finally {
        if (main.exitCode === null && main.signalCode === null) main.kill();
        await exited;
      }
    } finally {
      // Windows puede conservar brevemente los archivos de la caché tras salir Electron.
      await rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
  },
);
