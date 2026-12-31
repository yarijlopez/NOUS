// Una única operación por utilityProcess. Sin credenciales inyectadas ni acceso a la terminal privada.
import { runAdvisor } from '../../../modules/nexus/public';
import { AdvisorFrameSchema, AdvisorResultSchema } from '../../../shared/contracts/advisor/v1';

interface Parent {
  on(event: 'message', listener: (event: { data: unknown }) => void): void;
  postMessage(data: unknown): void;
}
const port = (process as unknown as { parentPort?: Parent }).parentPort;
if (!port) process.exit(2);
const controller = new AbortController();
let running = false;
port.on('message', ({ data }) => {
  const frame = AdvisorFrameSchema.safeParse(data);
  if (!frame.success || frame.data.type === 'cancel' || running) {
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
