// Lanzador del agent-host con utilityProcess (ARCHITECTURE §10 y §12.3; SECURITY: procesos hijos).
// Entorno mínimo construido con EnvBuilder: el host no hereda credenciales, variables de PostgreSQL ni de NOUS.
import { utilityProcess } from 'electron';
import type { HostChannel } from '../../../modules/nexus/public';
import { buildChildEnv } from '../../../modules/sentinel/public';

export function spawnAgentHost(entry: string, tempDir: string): HostChannel {
  const child = utilityProcess.fork(entry, [], {
    serviceName: 'NOUS agent-host',
    stdio: 'ignore',
    env: buildChildEnv({ base: process.env, tempDir }),
  });
  const exitListeners: ((code: number | null) => void)[] = [];
  let exited = false;
  child.on('exit', (code) => {
    exited = true;
    for (const l of exitListeners) l(code);
  });
  return {
    post: (text) => {
      if (!exited) child.postMessage(text);
    },
    onMessage: (cb) => child.on('message', (m: unknown) => cb(m)),
    onExit: (cb) => {
      if (exited) cb(null);
      else exitListeners.push(cb);
    },
    kill: () => {
      if (!exited) child.kill();
    },
  };
}
