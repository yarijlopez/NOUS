// Una única operación por utilityProcess. Sin credenciales inyectadas ni acceso a la terminal privada.
import { runAdvisor } from '../../../modules/nexus/public';
import {
  AdvisorFrameSchema,
  AdvisorProbeSchema,
  AdvisorResultSchema,
} from '../../../shared/contracts/advisor/v1';

interface Parent {
  on(event: 'message', listener: (event: { data: unknown }) => void): void;
  postMessage(data: unknown): void;
}
const port = (process as unknown as { parentPort?: Parent }).parentPort;
if (!port) process.exit(2);
const controller = new AbortController();
let running = false;
let probed = false;
port.on('message', ({ data }) => {
  if (!probed && !running && AdvisorProbeSchema.safeParse(data).success) {
    probed = true;
    port.postMessage({ v: 1, type: 'ready' });
    return;
  }
  const frame = AdvisorFrameSchema.safeParse(data);
  if (!frame.success || frame.data.type === 'cancel' || running || (frame.data.type === 'login') === probed) {
    controller.abort();
    if (!running) process.exit(2);
    return;
  }
  running = true;
  void runAdvisor(frame.data, controller.signal)
    .then((reply) => {
      port.postMessage(AdvisorResultSchema.parse(reply));
    })
    .catch(() => process.exit(3));
});
