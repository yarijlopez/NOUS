import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { buildChildEnv } from '../../src/modules/sentinel/infrastructure/env-builder';
import { watchWindowsTree, type WindowsTree } from '../../src/modules/sentinel/infrastructure/windows-tree';

// Árbol efímero. Cada descendiente tiene además caducidad propia si se rompe la prueba.
const leaf = 'setTimeout(() => process.exit(), 20000)';
const middle = `
  const leaf = require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(leaf)}], {
    detached: true, stdio: 'ignore', windowsHide: true
  });
  leaf.unref();
  process.send([process.pid, leaf.pid]);
  setTimeout(() => process.exit(), 20000);
`;
const parent = `
  process.once('message', () => {
    process.send('vivo');
    process.once('message', () => {
      const branch = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(middle)}], {
        windowsHide: true, stdio: ['ignore','ignore','ignore','ipc']
      });
      branch.once('message', ids => process.send(ids));
    });
  });
  setTimeout(() => process.exit(), 25000);
`;
function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ESRCH') return false;
    throw e;
  }
}

for (const earlyExit of [false, true]) {
  it.runIf(process.platform === 'win32')(
    '[RF-SENTINEL-021] [VT-09] cierra el árbol desacoplado y conserva un proceso ajeno ' +
      (earlyExit ? 'tras caer el padre' : 'al cancelar'),
    async () => {
      const env = buildChildEnv({ base: process.env, tempDir: tmpdir() });
      const options = { cwd: tmpdir(), env, windowsHide: true };
      const other = spawn(process.execPath, ['-e', leaf], { ...options, stdio: 'ignore' });
      const host = spawn(process.execPath, ['-e', parent], {
        ...options,
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      });
      let job: WindowsTree | undefined;
      try {
        if (!host.pid || !other.pid) throw Error('No se iniciaron los testigos.');
        const hostPid = host.pid;
        job = watchWindowsTree(hostPid, tmpdir());
        expect(await job.pinned).toBe(true);
        const ready = once(host, 'message');
        host.send('probe');
        expect((await ready)[0]).toBe('vivo');
        expect(await job.bind()).toBe(true);
        const spawned = once(host, 'message');
        host.send('launch');
        const ids: unknown = (await spawned)[0];
        if (!Array.isArray(ids) || ids.length !== 2 || !ids.every((p) => Number.isSafeInteger(p) && p > 0))
          throw Error('Respuesta incompleta del testigo.');
        expect(ids.map(alive)).toEqual([true, true]);
        if (earlyExit) {
          const exited = once(host, 'exit');
          host.kill();
          await exited;
          // libuv puede recoger al hijo normal. El nieto desacoplado sobrevive a ese cierre.
          expect(alive(ids[1])).toBe(true);
        }
        expect(await job.close()).toBe(true);
        expect(await job.close()).toBe(true);
        expect([hostPid, ...ids].map(alive)).toEqual([false, false, false]);
        expect(alive(other.pid)).toBe(true);
      } finally {
        await job?.close();
        if (host.exitCode === null && host.signalCode === null) host.kill();
        other.kill();
      }
    },
  );
}
