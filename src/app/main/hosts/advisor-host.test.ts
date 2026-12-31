import { EventEmitter } from 'node:events';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdvisorHost } from './advisor-host';

const mock = vi.hoisted(() => ({ fork: vi.fn(), locate: vi.fn() }));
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
  return { host, child, control, ready: ready.promise, reply };
}

describe('Envío al auxiliar simulado', () => {
  beforeEach(() => {
    mock.locate.mockReset().mockResolvedValue(exe);
    mock.fork.mockReset();
  });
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
    expect(await reply).toMatchObject({ notSent: true, code: 'E-CANCELLED' });
    expect(child.postMessage).toHaveBeenCalledTimes(1);
    expect(child.postMessage).toHaveBeenCalledWith({ v: 1, type: 'cancel' });
    await host.dispose();
  });
  it('[RF-CORTEX-009] la cancelación posterior a la entrega del mensaje conserva la reserva', async () => {
    const { child, control, ready, reply } = fixture();
    await ready;
    child.emit('spawn');
    control.abort();
    child.emit('exit');
    const r = await reply;
    expect(r).toMatchObject({ ok: false, code: 'E-CANCELLED' });
    expect(r).not.toHaveProperty('notSent');
  });
  it('[RF-CORTEX-009] un error de transporte tras intentar entregar la petición queda sin confirmar', async () => {
    const { child, ready, reply } = fixture();
    await ready;
    child.postMessage.mockImplementation(() => {
      throw Error('No confirmado');
    });
    child.emit('spawn');
    expect(await reply).not.toHaveProperty('notSent');
  });
  it('[RF-NEXUS-010] el auxiliar no puede indicar que se debe liberar una reserva', async () => {
    const { child, ready, reply } = fixture();
    await ready;
    child.emit('spawn');
    child.emit('message', {
      v: 1,
      type: 'ask',
      data: { ok: false, code: 'E-CANCELLED', message: 'Cancelado', notSent: true },
    });
    const r = await reply;
    expect(r).toMatchObject({ ok: false, code: 'E-PROVIDER' });
    expect(r).not.toHaveProperty('notSent');
  });
});
