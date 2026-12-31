// El puerto nunca sale del mundo aislado. Una sesión solo admite entrada, dimensiones y acuses.
import { ipcRenderer } from 'electron';
import { IpcChannel } from '../../shared/contracts/ipc/channels';
import {
  PTY_PORT_CHANNEL,
  type TerminalApi,
  type TerminalInput,
  type TerminalOutput,
} from '../../shared/contracts/ipc/terminal';

interface Port {
  addEventListener(event: 'close' | 'messageerror', listener: () => void, options: { once: true }): void;
  start(): void;
  close(): void;
  postMessage(value: TerminalInput): void;
  onmessage: ((event: { data: TerminalOutput }) => void) | null;
}
const ports = new Map<string, Port>();
// La desconexión puede preceder a la promesa de apertura. Conservar solo identificadores, sin salida.
const interrupted = new Set<string>();
const subscribers = new Map<string, (packet: TerminalOutput) => void>();
function attach(id: string) {
  const port = ports.get(id);
  if (!port || !subscribers.has(id)) return;
  port.onmessage = (e) => {
    if (ports.get(id) !== port) return;
    const handler = subscribers.get(id);
    if (e.data.type === 'exit' || e.data.type === 'disconnected') drop(id);
    handler?.(e.data);
  };
  port.start();
}
function drop(id: string) {
  const port = ports.get(id);
  ports.delete(id);
  if (port) {
    port.onmessage = null;
    port.close();
  }
  interrupted.delete(id);
  subscribers.delete(id);
}
ipcRenderer.on(PTY_PORT_CHANNEL, (event, id: unknown) => {
  const port = event.ports[0] as unknown as Port | undefined;
  if (!port) return;
  if (typeof id !== 'string' || ports.has(id)) {
    port.close();
    return;
  }
  ports.set(id, port);
  // El fallo del auxiliar puede cerrar el canal sin el mensaje final del intérprete.
  const lost = () => {
    if (ports.get(id) !== port) return;
    const handler = subscribers.get(id);
    drop(id);
    if (handler) handler({ type: 'disconnected' });
    else {
      interrupted.add(id);
      if (interrupted.size > 8) interrupted.delete(interrupted.values().next().value ?? '');
    }
  };
  port.addEventListener('close', lost, { once: true });
  port.addEventListener('messageerror', lost, { once: true });
  attach(id);
});
export const terminal: TerminalApi = {
  catalog: (projectId) => ipcRenderer.invoke(IpcChannel.terminalCatalog, { projectId }),
  open: (request) => ipcRenderer.invoke(IpcChannel.terminalOpen, request),
  close: (id) => {
    drop(id);
    return ipcRenderer.invoke(IpcChannel.terminalClose, { id });
  },
  subscribe(id, callback) {
    if (interrupted.delete(id)) {
      callback({ type: 'disconnected' });
      return () => undefined;
    }
    subscribers.set(id, callback);
    attach(id);
    return () => {
      if (subscribers.get(id) === callback) subscribers.delete(id);
    };
  },
  write(id, input) {
    ports.get(id)?.postMessage(input);
  },
};
