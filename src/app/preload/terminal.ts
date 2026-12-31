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
  start(): void;
  close(): void;
  postMessage(value: TerminalInput): void;
  onmessage: ((event: { data: TerminalOutput }) => void) | null;
}
const ports = new Map<string, Port>();
const subscribers = new Map<string, (packet: TerminalOutput) => void>();
function attach(id: string) {
  const port = ports.get(id);
  if (!port || !subscribers.has(id)) return;
  port.onmessage = (e) => {
    subscribers.get(id)?.(e.data);
    if (e.data.type === 'exit') drop(id);
  };
  port.start();
}
function drop(id: string) {
  const port = ports.get(id);
  if (port) {
    port.onmessage = null;
    port.close();
  }
  ports.delete(id);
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
