// RF-STUDIO-009 y RF-TERMINAL-006. Ventana y proceso auxiliar sintéticos.
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { ProjectGate } from '../services/project-gate';
import type { Runtime } from '../runtime';
import type { ChannelDefinition, IpcGateway } from './gateway';
import { registerTerminal } from './terminal';

const mocks = vi.hoisted(() => ({ fork: vi.fn(), find: vi.fn(), portClose: vi.fn() }));
vi.mock('electron', () => ({
  utilityProcess: { fork: mocks.fork },
  webContents: { fromId: mocks.find },
  MessageChannelMain: class {
    port1 = { close: mocks.portClose };
    port2 = { close: vi.fn() };
  },
}));
vi.mock('../../../modules/terminal/public', () => ({
  validateTerminalDirectory: async () => true,
  terminalEnvironment: () => ({}),
  listShells: async () => [],
}));

const context = { origin: { webContentsId: 7, frameToken: 'main' }, correlationId: 'id' };
const request = { projectId: 'a', shell: 'cmd', cols: 90, rows: 24 };
const ready = { v: 1, type: 'ready', pid: 10 };
const closing = { v: 1, type: 'close' };

function fixture() {
  const child = Object.assign(new EventEmitter(), { postMessage: vi.fn(), kill: vi.fn() });
  const wc = Object.assign(new EventEmitter(), {
    id: 7,
    mainFrame: { frameToken: 'main' },
    isDestroyed: () => false,
    postMessage: vi.fn(),
  });
  mocks.fork.mockReturnValue(child);
  mocks.find.mockReturnValue(wc);
  const handlers = new Map<string, ChannelDefinition<unknown, unknown>>();
  const gateway: IpcGateway = {
    channels: [],
    register(def) {
      handlers.set(def.channel, def);
    },
  };
  const activeProject = vi.fn(async () => 'a');
  const rt = {
    booted: Promise.resolve(),
    core: () => ({
      preferences: { activeProject },
      projects: { get: async () => ({ path: 'C:\\Taller' }) },
    }),
  } as unknown as Runtime;
  const gate = new ProjectGate();
  const bridge = registerTerminal(gateway, rt, gate);
  const launch = () => handlers.get(IpcChannel.terminalOpen)?.handle(request, context);
  const start = async () => {
    const opening = launch();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.fork).toHaveBeenCalledOnce();
    return { opening };
  };
  return { bridge, child, wc, gate, start, launch, activeProject };
}
describe('Terminal personal y ciclo de la ventana', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it('[RF-STUDIO-009] el tiempo agotado no permite cambiar de proyecto antes de la salida del auxiliar', async () => {
    const { bridge, start, child, wc } = fixture();
    const { opening } = await start();
    await vi.advanceTimersByTimeAsync(18000);
    expect(await opening).toMatchObject({ ok: false, error: { code: 'E-PTY' } });
    expect(bridge.busy('a')).toBe(true);
    expect(bridge.busy('b')).toBe(false);
    expect(child.postMessage).toHaveBeenCalledWith(closing);
    child.emit('message', ready);
    expect(wc.postMessage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(child.kill).toHaveBeenCalledOnce();
    expect(bridge.busy('a')).toBe(true);
    child.emit('exit', 1);
    expect(bridge.busy('a')).toBe(false);
    expect(mocks.portClose).toHaveBeenCalledOnce();
  });
  it.each(['did-start-loading', 'destroyed', 'render-process-gone'])(
    '[RF-TERMINAL-006] %s antes de ready revoca la entrega del puerto',
    async (event) => {
      const { bridge, start, child, wc } = fixture();
      const { opening } = await start();
      wc.emit(event);
      expect(child.postMessage).toHaveBeenCalledWith(closing);
      child.emit('message', ready);
      expect((await opening)?.ok).toBe(false);
      expect(wc.postMessage).not.toHaveBeenCalled();
      expect(bridge.busy('a')).toBe(true);
      child.emit('exit', 0);
      expect(bridge.busy('a')).toBe(false);
      expect(wc.eventNames()).toHaveLength(0);
    },
  );
  it('[RF-STUDIO-009] la recarga mientras espera el turno de proyecto evita crear la consola', async () => {
    const { launch, wc, gate } = fixture();
    const hold = Promise.withResolvers<undefined>();
    const previous = gate.run(() => hold.promise);
    const opening = launch();
    wc.emit('did-start-loading');
    hold.resolve(undefined);
    await previous;
    expect((await opening)?.ok).toBe(false);
    expect(mocks.fork).not.toHaveBeenCalled();
    expect(wc.eventNames()).toHaveLength(0);
  });
  it('[RNF-AVAIL-003] si PostgreSQL no responde, no culpa a la carpeta ni al intérprete', async () => {
    const { launch, wc, activeProject } = fixture();
    const lost = new Error('Connection terminated unexpectedly');
    activeProject.mockRejectedValueOnce(lost).mockRejectedValueOnce(new Error('otro fallo'));
    await expect(launch()).rejects.toBe(lost);
    expect(await launch()).toMatchObject({ ok: false, error: { code: 'E-PTY' } });
    expect(mocks.fork).not.toHaveBeenCalled();
    expect(wc.eventNames()).toHaveLength(0);
  });
  it('[RF-TERMINAL-003] la caída después de ready inicia un solo cierre y conserva la reserva hasta exit', async () => {
    const { bridge, start, child, wc } = fixture();
    const { opening } = await start();
    child.emit('message', ready);
    expect((await opening)?.ok).toBe(true);
    expect(wc.postMessage).toHaveBeenCalledOnce();
    wc.emit('render-process-gone');
    wc.emit('destroyed');
    expect(child.postMessage).toHaveBeenCalledTimes(2);
    expect(child.postMessage).toHaveBeenLastCalledWith(closing);
    expect(bridge.busy('a')).toBe(true);
    child.emit('exit', 0);
    await bridge.dispose();
    expect(bridge.busy('a')).toBe(false);
    expect(wc.eventNames()).toHaveLength(0);
  });
  it('[RF-TERMINAL-003] si el proceso sale inmediatamente después de ready no queda un propietario fantasma', async () => {
    const { bridge, start, child, wc } = fixture();
    const { opening } = await start();
    child.emit('message', ready);
    child.emit('exit', 1);
    expect((await opening)?.ok).toBe(false);
    expect(wc.postMessage).not.toHaveBeenCalled();
    expect(bridge.busy('a')).toBe(false);
    expect(wc.eventNames()).toHaveLength(0);
  });
});
