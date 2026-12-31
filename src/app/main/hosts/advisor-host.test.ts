import { EventEmitter } from 'node:events';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdvisorHost } from './advisor-host';

const mock = vi.hoisted(() => ({ fork: vi.fn(), locate: vi.fn(), tree: vi.fn() }));
vi.mock('../../../modules/sentinel/public', async (original) => ({
  ...(await original<typeof import('../../../modules/sentinel/public')>()),
  watchWindowsTree: mock.tree,
}));
vi.mock('electron', () => ({ utilityProcess: { fork: mock.fork } }));
vi.mock('../../../modules/nexus/public', () => ({
  locateAdvisor: mock.locate,
  sensitivePrompt: () => false,
}));
vi.mock('../adapters/platform', () => ({ advisorEnvironment: () => ({}) }));

const input = {
  projectId: '7d1e78b3-efc0-4be0-82b2-be930d80e8cf',
  provider: 'codex' as const,
  prompt: 'Consulta de prueba',
};
const options = { entry: 'demo', tempDir: 'C:\\Pruebas\\tmp', environmentRoot: 'C:\\Pruebas', enabled: true };
const exe = 'C:\\Pruebas\\simulado.exe';
function fixture() {
  const host = new AdvisorHost(options);
  const child = Object.assign(new EventEmitter(), { pid: 10, kill: vi.fn(), postMessage: vi.fn() });
  const ready = Promise.withResolvers<undefined>();
  mock.fork.mockImplementation(() => {
    ready.resolve(undefined);
    return child;
  });
  const control = new AbortController();
  const reply = host.ask(input, control.signal);
  const tree = {
    pinned: Promise.resolve(true),
    bind: vi.fn().mockResolvedValue(true),
    close: vi.fn().mockResolvedValue(true),
    closed: new Promise<boolean>(() => {}),
  };
  mock.tree.mockReturnValue(tree);
  async function start() {
    await ready.promise;
    child.emit('spawn');
    await tree.pinned;
    expect(child.postMessage).toHaveBeenCalledExactlyOnceWith({ v: 1, type: 'probe' });
    child.emit('message', { v: 1, type: 'ready' });
    await Promise.resolve();
  }
  return { host, child, control, tree, start, ready: ready.promise, reply };
}

describe('Envío al auxiliar simulado', () => {
  beforeEach(() => {
    mock.locate.mockReset().mockResolvedValue(exe);
    mock.fork.mockReset();
    mock.tree.mockReset();
  });
  it('[RF-SENTINEL-021] impide entregar datos si Windows rechaza el Job', async () => {
    const { tree, child, start, reply } = fixture();
    tree.bind.mockResolvedValue(false);
    await start();
    child.emit('exit');
    expect(child.postMessage).toHaveBeenCalledTimes(1);
    expect(await reply).toMatchObject({ code: 'E-PROCESS', notSent: true });
  });
  it('[RF-SENTINEL-021] si el host desaparece antes de responder nunca se asigna el PID', async () => {
    const { tree, child, ready, reply } = fixture();
    await ready;
    child.emit('spawn');
    child.emit('exit');
    expect(await reply).toMatchObject({ notSent: true });
    expect(tree.bind).not.toHaveBeenCalled();
    expect(child.postMessage).not.toHaveBeenCalled();
  });
  it('[RF-SENTINEL-021] espera la salida y la verificación del Job antes de liberar el perfil', async () => {
    const { tree, child, start, host, reply } = fixture();
    const clean = Promise.withResolvers<boolean>();
    tree.close.mockReturnValue(clean.promise);
    await start();
    child.emit('message', { v: 1, type: 'ask', data: { ok: false, code: 'E-RATE', message: 'Límite' } });
    expect(child.kill).toHaveBeenCalledOnce();
    expect(await host.ask(input)).toMatchObject({ notSent: true });
    child.emit('exit');
    expect(await host.ask(input)).toMatchObject({ notSent: true });
    clean.resolve(true);
    expect(await reply).toMatchObject({ code: 'E-RATE' });
    expect(mock.fork).toHaveBeenCalledOnce();
  });
  it('[RF-SENTINEL-021] un cierre dudoso prevalece ante una cancelación y bloquea la reutilización', async () => {
    const { tree, child, start, host, control, reply } = fixture();
    tree.close.mockResolvedValue(false);
    await start();
    control.abort();
    expect(child.postMessage).toHaveBeenLastCalledWith({ v: 1, type: 'cancel' });
    child.emit('exit');
    expect(await reply).toMatchObject({ code: 'E-PROCESS' });
    expect(await host.ask(input)).toMatchObject({ notSent: true, code: 'E-PROCESS' });
    expect(mock.fork).toHaveBeenCalledOnce();
  });
  it('[RF-SENTINEL-021] agota la espera conjunta si la verificación no responde tras la salida', async () => {
    vi.useFakeTimers();
    try {
      const { tree, child, start, host, reply } = fixture();
      tree.close.mockReturnValue(new Promise<boolean>(() => {}));
      await start();
      child.emit('exit');
      await vi.advanceTimersByTimeAsync(5501);
      expect(await reply).toMatchObject({ code: 'E-PROCESS' });
      expect(await host.ask(input)).toMatchObject({ notSent: true, code: 'E-PROCESS' });
      await host.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
  it.each([true, false])(
    '[RF-NEXUS-004] solo el navegador queda fuera del Job. Sesión previa %s',
    async (connected) => {
      const host = new AdvisorHost(options);
      const phases: string[] = [];
      const target = { provider: input.provider, projectId: input.projectId };
      mock.tree.mockImplementation(() => ({
        pinned: Promise.resolve(true),
        bind: async () => true,
        closed: new Promise(() => {}),
        close: async () => true,
      }));
      mock.fork.mockImplementation(() => {
        const child = Object.assign(new EventEmitter(), {
          pid: 10,
          kill: () => queueMicrotask(() => child.emit('exit')),
          postMessage: ({ type }: { type: string }) => {
            phases.push(type);
            if (type === 'probe') return child.emit('message', { v: 1, type: 'ready' });
            return child.emit('message', {
              v: 1,
              type,
              data: {
                provider: target.provider,
                version: '1.0.0',
                installed: true,
                available: false,
                isolation: 'pendiente',
                detail: 'Sin consultas.',
                authentication:
                  type === 'login'
                    ? 'desconocida'
                    : connected || phases.includes('login')
                      ? 'correcta'
                      : 'requerida',
              },
            });
          },
        });
        queueMicrotask(() => child.emit('spawn'));
        return child;
      });
      expect(await host.login(target, new AbortController().signal)).toMatchObject({
        authentication: 'correcta',
        available: false,
      });
      expect(phases).toEqual(
        connected ? ['probe', 'status'] : ['probe', 'status', 'login', 'probe', 'status'],
      );
      expect(mock.tree).toHaveBeenCalledTimes(connected ? 1 : 2);
    },
  );
  it('[RF-CORTEX-009] el rechazo local de la consulta no equivale a un envío', async () => {
    const host = new AdvisorHost({ ...options, enabled: false });
    expect(await host.ask(input)).toMatchObject({ ok: false, notSent: true });
    expect(await host.ask({ ...input, prompt: '' })).toMatchObject({ ok: false, notSent: true });
    expect(mock.fork).not.toHaveBeenCalled();
  });
  it('[RF-CORTEX-009] indica cancelación antes de resolver la ruta del proveedor', async () => {
    const locate = Promise.withResolvers<string>();
    mock.locate.mockReturnValue(locate.promise);
    const ctrl = new AbortController();
    const pending = new AdvisorHost(options).ask(input, ctrl.signal);
    ctrl.abort();
    locate.resolve(exe);
    expect(await pending).toMatchObject({ ok: false, code: 'E-CANCELLED', notSent: true });
    expect(mock.fork).not.toHaveBeenCalled();
  });
  it('[RF-CORTEX-009] libera una reserva al cancelar antes del arranque o rechazar un turno simultáneo', async () => {
    const { host, child, control, ready, reply } = fixture();
    await ready;
    expect(await host.ask(input)).toMatchObject({ ok: false, notSent: true });
    control.abort();
    child.emit('spawn');
    child.emit('exit');
    expect(await reply).toMatchObject({ notSent: true, code: 'E-CANCELLED' });
    expect(child.postMessage).not.toHaveBeenCalled();
    await host.dispose();
  });
  it('[RF-CORTEX-009] la cancelación posterior a la entrega del mensaje conserva la reserva', async () => {
    const { child, control, start, reply } = fixture();
    await start();
    expect(child.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'ask' }));
    control.abort();
    child.emit('exit');
    const r = await reply;
    expect(r).toMatchObject({ ok: false, code: 'E-CANCELLED' });
    expect(r).not.toHaveProperty('notSent');
  });
  it('[RF-CORTEX-009] un error de transporte tras intentar entregar la petición queda sin confirmar', async () => {
    const { child, start, reply } = fixture();
    child.postMessage.mockImplementation((m: { type: string }) => {
      if (m.type === 'ask') throw Error('No confirmado');
    });
    await start();
    child.emit('exit');
    expect(await reply).not.toHaveProperty('notSent');
  });
  it('[RF-NEXUS-010] el auxiliar no puede indicar que se debe liberar una reserva', async () => {
    const { child, start, reply } = fixture();
    await start();
    child.emit('message', {
      v: 1,
      type: 'ask',
      data: { ok: false, code: 'E-CANCELLED', message: 'Cancelado', notSent: true },
    });
    child.emit('exit');
    const r = await reply;
    expect(r).toMatchObject({ ok: false, code: 'E-PROVIDER' });
    expect(r).not.toHaveProperty('notSent');
  });
});
