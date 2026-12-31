import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { buildChildEnv } from '../../src/modules/sentinel/infrastructure/env-builder';
import { watchWindowsTree, type WindowsTree } from '../../src/modules/sentinel/infrastructure/windows-tree';

// El host de laboratorio no inicia CMD hasta que main confirma que el Job está activo.
// Solo se expanden el ejecutable local de Node y un nombre de archivo fijo.
const hostScript = `
  const {spawn} = require('node:child_process');
  process.once('message', nonce => {
    process.send({nonce, pid:process.pid});
    process.once('message', action => {
      if (action !== 'start') process.exit(2);
      const cmd = spawn(process.env.ComSpec,
        ['/d','/c','start','""','/b','"%TREE_NODE%"','"testigo start.cjs"'],
        {windowsVerbatimArguments:true, windowsHide:true, stdio:'ignore', timeout:6000});
      cmd.once('exit', code => process.send({code, pid:cmd.pid}));
    });
  });
  setTimeout(() => process.exit(3), 50000);
`;
const leafScript = `
  const fs = require('node:fs');
  const marker = JSON.stringify({nonce:process.env.TREE_RUN,pid:process.pid,cmd:process.ppid});
  fs.writeFileSync('leaf.tmp', marker, {flag:'wx'});
  fs.renameSync('leaf.tmp','leaf.json');
  setTimeout(() => process.exit(3), 50000);
`;
const witnessScript = `
  process.on('message', nonce => process.send({nonce,pid:process.pid}));
  setTimeout(() => process.exit(3), 50000);
`;

async function challenge(child: ChildProcess) {
  const nonce = randomUUID();
  const reply = once(child, 'message', { signal: AbortSignal.timeout(3000) });
  child.send(nonce);
  expect((await reply)[0]).toEqual({ nonce, pid: child.pid });
}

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
  '[RF-SENTINEL-021] [VT-09] recoge el nieto de CMD start tras salir CMD y conserva el testigo ajeno',
  { timeout: 45000 },
  async () => {
    const system = process.env['SystemRoot'];
    if (!system) throw Error('Falta SystemRoot.');
    const root = mkdtempSync(join(tmpdir(), 'nous cmd start '));
    let job: WindowsTree | undefined;
    const controls: ChildProcess[] = [];
    try {
      const nonce = randomUUID();
      writeFileSync(join(root, 'testigo start.cjs'), leafScript, { flag: 'wx' });
      const env = buildChildEnv({
        base: process.env,
        tempDir: root,
        set: {
          PATH: join(system, 'System32') + ';' + system,
          ComSpec: join(system, 'System32', 'cmd.exe'),
          TREE_NODE: process.execPath,
          TREE_RUN: nonce,
        },
      });
      const launch = (script: string) => {
        const child = spawn(process.execPath, ['-e', script], {
          cwd: root,
          env,
          windowsHide: true,
          stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        });
        controls.push(child);
        return child;
      };
      const witness = launch(witnessScript);
      const host = launch(hostScript);
      if (!host.pid || !witness.pid) throw Error('No se iniciaron los procesos de laboratorio.');
      job = watchWindowsTree(host.pid, root);
      if (!job.supervisorPid) throw Error('Falta el supervisor.');
      expect(await job.pinned).toBe(true);
      await challenge(host);
      expect(await job.bind()).toBe(true);
      await challenge(witness);
      const finished = once(host, 'message', { signal: AbortSignal.timeout(7000) });
      host.send('start');
      const pid = z.int().positive();
      const cmd = z.strictObject({ pid, code: z.literal(0) }).parse((await finished)[0]);
      const marker = join(root, 'leaf.json');
      await expect.poll(() => existsSync(marker), { timeout: 4000 }).toBe(true);
      const leaf = z
        .strictObject({ pid, cmd: z.literal(cmd.pid), nonce: z.literal(nonce) })
        .parse(JSON.parse(readFileSync(marker, 'utf8')));
      const group = [host.pid, job.supervisorPid, leaf.pid];
      expect(new Set([...group, witness.pid]).size).toBe(4);
      expect(group.map(alive)).toEqual([true, true, true]);
      const exited = once(host, 'exit', { signal: AbortSignal.timeout(6000) });
      const [clean] = await Promise.all([job.close(), exited]);
      expect(clean).toBe(true);
      expect(group.map(alive)).toEqual([false, false, false]);
      await challenge(witness);
    } finally {
      await job?.close();
      // Solo se detienen los hijos propios por su handle. Los PID devueltos por el árbol son de observación.
      try {
        await Promise.all(
          controls.map(async (child) => {
            if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
            const done = once(child, 'exit', { signal: AbortSignal.timeout(3000) });
            child.kill();
            await done;
          }),
        );
      } finally {
        rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
      }
    }
  },
);
