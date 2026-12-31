import { describe, expect, it, vi } from 'vitest';
import { terminal } from './terminal';
const ipc = vi.hoisted(() => {
  let dispatch: (event: { ports: unknown[] }, id: string) => void;
  return {
    on: (_channel: string, listener: typeof dispatch) => {
      dispatch = listener;
    },
    deliver: (id: string, port: unknown) => dispatch({ ports: [port] }, id),
    invoke: async () => ({ ok: true, value: true }),
  };
});
vi.mock('electron', () => ({ ipcRenderer: ipc }));

function connect(id: string) {
  const listeners = new Map<string, () => void>();
  const port = {
    start: vi.fn(),
    close: vi.fn(),
    postMessage: vi.fn(),
    onmessage: null as ((event: { data: unknown }) => void) | null,
    addEventListener(event: string, fn: () => void) {
      listeners.set(event, fn);
    },
    emit(event: string) {
      const listener = listeners.get(event);
      listeners.delete(event);
      listener?.();
    },
  };
  ipc.deliver(id, port);
  return port;
}
describe('Puerto de una pestaña', () => {
  it('[RF-TERMINAL-003] el cierre remoto se entrega una vez aunque aún no haya suscripción', () => {
    const port = connect('a');
    port.emit('close');
    const receiver = vi.fn();
    terminal.subscribe('a', receiver);
    expect(receiver).toHaveBeenCalledExactlyOnceWith({ type: 'disconnected' });
    terminal.write('a', { type: 'input', data: 'sin enviar' });
    expect(port.postMessage).not.toHaveBeenCalled();
  });
  it('[RF-TERMINAL-003] no mezcla dos puertos ni confunde la salida normal con una desconexión', () => {
    const a = connect('b'),
      b = connect('c');
    const first = vi.fn(),
      second = vi.fn();
    terminal.subscribe('b', first);
    terminal.subscribe('c', second);
    a.emit('messageerror');
    a.emit('close');
    expect(first).toHaveBeenCalledExactlyOnceWith({ type: 'disconnected' });
    expect(second).not.toHaveBeenCalled();
    b.onmessage?.({ data: { type: 'exit', code: 23 } });
    b.emit('close');
    expect(second).toHaveBeenCalledExactlyOnceWith({ type: 'exit', code: 23 });
  });
  it('[RF-TERMINAL-003] cerrar manualmente suprime cualquier aviso de pérdida tardío', async () => {
    const port = connect('d');
    const receiver = vi.fn();
    terminal.subscribe('d', receiver);
    await terminal.close('d');
    port.emit('close');
    expect(receiver).not.toHaveBeenCalled();
  });
});
