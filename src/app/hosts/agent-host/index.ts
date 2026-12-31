// Proceso agent-host (utilityProcess; ARCHITECTURE §12.3 y §13). Raíz de composición del host: crea el runtime y
// lo conecta al MessagePort del padre. En M0 solo aloja el adaptador simulado: no lanza agentes reales, no abre
// red, no lee credenciales ni accede a PostgreSQL (regla de arch:check para los hosts).
import { randomUUID } from 'node:crypto';
import { createHostRuntime } from '../../../modules/nexus/infrastructure/host/host-runtime';
import { SimulatedAdapter } from '../../../modules/nexus/infrastructure/simulated/simulated-adapter';

interface ParentPort {
  on(event: 'message', listener: (e: { data: unknown }) => void): void;
  postMessage(message: unknown): void;
}

const parentPort = (process as unknown as { parentPort?: ParentPort }).parentPort;
if (!parentPort) {
  process.stderr.write('agent-host debe ejecutarse como utilityProcess\n');
  process.exit(2);
}

const runtime = createHostRuntime({
  instanceId: randomUUID(),
  post: (text) => parentPort.postMessage(text),
  createAdapter: (kind) => (kind === 'simulated' ? new SimulatedAdapter() : null),
  availableKinds: ['simulated'],
  onFatal: () => process.exit(0),
});

parentPort.on('message', (e) => runtime.receive(e.data));
runtime.start();
