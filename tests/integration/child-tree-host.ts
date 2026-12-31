import { spawn } from 'node:child_process';
import { buildChildEnv } from '../../src/modules/sentinel/infrastructure/env-builder';

const port = process.parentPort;
const node = process.env['TREE_NODE'];
if (!port || !node) process.exit(2);
setTimeout(() => process.exit(3), 25000);
port.once('message', ({ data }) => {
  if (data !== 'probe') process.exit(2);
  port.postMessage('ready');
  port.once('message', ({ data }) => {
    if (data !== 'start') process.exit(2);
    // El temporizador conserva al nieto vivo aunque desaparezca el canal IPC de su padre.
    const script = 'setTimeout(() => process.exit(), 30000); process.send(process.pid);';
    const child = spawn(node, ['-e', script], {
      detached: true,
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: buildChildEnv({ base: process.env, tempDir: process.cwd() }),
    });
    child.once('message', (pid) => {
      if (!child.pid || child.pid !== pid) process.exit(2);
      child.disconnect();
      child.unref();
      port.postMessage(pid);
    });
  });
});
