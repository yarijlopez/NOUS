// Laboratorio sin renderer, base de datos ni proveedor. No se registra el cierre ordenado de main.
import { app, utilityProcess } from 'electron';
import { once } from 'node:events';
import { isAbsolute, join } from 'node:path';
import { writeFileSync, renameSync } from 'node:fs';
import { buildChildEnv } from '../../src/modules/sentinel/infrastructure/env-builder';
import { watchWindowsTree } from '../../src/modules/sentinel/infrastructure/windows-tree';

async function run() {
  const root = process.env['NOUS_TEST_ROOT'];
  const node = process.env['TREE_NODE'];
  if (process.env['NOUS_ENV'] !== 'test' || !root || root !== process.cwd() || !node || !isAbsolute(node))
    throw Error('Falta el entorno de prueba.');
  app.setPath('userData', root);
  app.setPath('sessionData', root);
  app.disableHardwareAcceleration();
  await app.whenReady();
  const host = utilityProcess.fork(join(root, 'host.cjs'), [], {
    cwd: root,
    stdio: 'ignore',
    env: buildChildEnv({ base: process.env, tempDir: root, set: { TREE_NODE: node } }),
  });
  await once(host, 'spawn');
  if (!host.pid) throw Error('Falta el auxiliar de prueba.');
  const tree = watchWindowsTree(host.pid, root);
  if (!(await tree.pinned)) throw Error('No se fijó el proceso de prueba.');
  const ack = once(host, 'message');
  host.postMessage('probe');
  if ((await ack)[0] !== 'ready' || !(await tree.bind())) throw Error('Job no vinculado.');
  const started = once(host, 'message');
  host.postMessage('start');
  const leaf = (await started)[0];
  if (!Number.isSafeInteger(leaf) || leaf < 1) throw Error('Falta el descendiente.');
  writeFileSync(join(root, 'ready.tmp'), JSON.stringify([process.pid, host.pid, leaf, tree.supervisorPid]), {
    flag: 'wx',
  });
  renameSync(join(root, 'ready.tmp'), join(root, 'ready.json'));
}
setTimeout(() => app.exit(3), 25000);
void run().catch(() => app.exit(2));
