import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmationService } from '../../../modules/sentinel/public';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import type { AdvisorStatus } from '../../../shared/contracts/advisor/v1';
import { ProjectGate } from '../services/project-gate';
import type { Runtime } from '../runtime';
import { createIpcGateway } from './gateway';
import type { SenderFacts } from './sender';
import { registerProviderLogin, type ActiveOperation } from './provider-login';

const fromId = vi.hoisted(() => vi.fn());
vi.mock('electron', () => ({ webContents: { fromId } }));
const target = { projectId: '37a09086-8ec3-46ba-860b-cec5fa26fd42', provider: 'codex' };
const origin = { webContentsId: 1, frameUrl: 'nous://app/', isMainFrame: true, frameToken: 'a' };
const status: AdvisorStatus = {
  provider: 'codex',
  installed: true,
  version: '1.0.0',
  authentication: 'correcta',
  available: false,
  detail: 'Pendiente',
  isolation: 'pendiente',
};
function fixture(mode = 'dev') {
  const owner = Object.assign(new EventEmitter(), {
    mainFrame: { frameToken: 'a' },
    isDestroyed: () => false,
  });
  fromId.mockReturnValue(owner);
  const activeProject = vi.fn(async () => target.projectId);
  const confirm = vi.fn(async () => true);
  const login = vi.fn<(input: unknown, signal: AbortSignal) => Promise<AdvisorStatus>>(async () => status);
  const audit = vi.fn();
  const confirmations = new ConfirmationService({
    prompt: { confirm },
    clock: { now: () => 1 },
    crypto: { sha256: (s) => s, randomToken: () => 'identificador-sintetico' },
    audit: vi.fn(),
    ttlMs: 5000,
  });
  const rt = {
    environment: { name: mode },
    booted: Promise.resolve(),
    confirmations,
    audit,
    core: () => ({ preferences: { activeProject }, projects: { get: async () => ({ name: 'Alfa' }) } }),
  } as unknown as Runtime;
  const running = new Map<string, ActiveOperation>();
  const listeners = new Map<string, (e: SenderFacts, ...args: unknown[]) => Promise<unknown>>();
  const gateway = createIpcGateway<SenderFacts>({
    registrar: { handle: (channel, f) => listeners.set(channel, f) },
    senderFacts: (e) => e,
    isTrusted: (e) => e.isMainFrame,
    audit: vi.fn(),
    now: () => 0,
    newCorrelationId: () => 'id',
  });
  registerProviderLogin(gateway, rt, new ProjectGate(), { login }, running, () => false);
  const call = (
    data: unknown = target,
    sender: SenderFacts = origin,
    channel: string = IpcChannel.consultLogin,
  ) => {
    const listener = listeners.get(channel);
    if (!listener) throw Error('Canal ausente');
    return listener(sender, data);
  };
  return { call, login, owner, activeProject, confirm, running, audit };
}
describe.runIf(process.platform === 'win32')('Acceso oficial con proveedor simulado', () => {
  it('[RF-SENTINEL-003] rechaza marcos secundarios, excesos, argumentos, claves y rutas del renderer', async () => {
    for (const extra of [
      { exe: 'otro' },
      { provider: 'externo' },
      { token: 'inventado' },
      { prompt: 'a'.repeat(2000000) },
    ]) {
      const { call, confirm, login } = fixture();
      expect(await call({ ...target, ...extra })).toMatchObject({ ok: false });
      expect(await call(target, { ...origin, isMainFrame: false })).toMatchObject({ ok: false });
      expect(confirm).not.toHaveBeenCalled();
      expect(login).not.toHaveBeenCalled();
    }
  });
  it('[RF-NEXUS-004] bloquea pruebas, negativa nativa, cambio de proyecto y recarga durante la autorización', async () => {
    for (const outcome of ['test', 'rechazo', 'cambio', 'recarga', 'caida']) {
      const { call, login, confirm, activeProject, owner, running } = fixture(
        outcome === 'test' ? 'test' : 'dev',
      );
      confirm.mockImplementation(async () => {
        if (outcome === 'cambio') activeProject.mockResolvedValue('otro');
        if (outcome === 'recarga') owner.emit('did-start-loading');
        if (outcome === 'caida') owner.emit('render-process-gone');
        return outcome !== 'rechazo';
      });
      expect(await call()).toMatchObject({ ok: false });
      expect(login).not.toHaveBeenCalled();
      expect(running.size).toBe(0);
      if (outcome === 'test') expect(confirm).not.toHaveBeenCalled();
    }
  });
  it('[RF-NEXUS-004] solo inicia tras confirmar y solo permite cancelar al marco y proveedor originales', async () => {
    const { call, login, confirm, running, audit } = fixture();
    const started = Promise.withResolvers<AbortSignal>();
    const finish = Promise.withResolvers<AdvisorStatus>();
    login.mockImplementation(async (_, signal) => {
      started.resolve(signal);
      return finish.promise;
    });
    const result = call();
    const signal = await started.promise;
    expect(confirm).toHaveBeenCalledOnce();
    expect(running.has(target.projectId)).toBe(true);
    expect(await call(target, { ...origin, frameToken: 'b' }, IpcChannel.consultCancelLogin)).toMatchObject({
      ok: false,
    });
    expect(await call({ ...target, provider: 'claude-code' }, origin, IpcChannel.consultCancelLogin)).toEqual(
      { ok: true, value: false },
    );
    expect(signal.aborted).toBe(false);
    expect(await call(target, origin, IpcChannel.consultCancelLogin)).toEqual({ ok: true, value: true });
    expect(signal.aborted).toBe(true);
    finish.resolve(status);
    expect(await result).toMatchObject({ ok: false });
    expect(running.size).toBe(0);
    expect(JSON.stringify(audit.mock.calls)).not.toContain('identificador-sintetico');
  });
  it('[RF-NEXUS-004] devuelve el diagnóstico sin enviar la autorización a la vista', async () => {
    const { call, login, owner } = fixture();
    expect(await call()).toEqual({ ok: true, value: status });
    expect(login).toHaveBeenCalledWith(target, expect.any(AbortSignal));
    expect(owner.listenerCount('destroyed')).toBe(0);
    expect(owner.listenerCount('render-process-gone')).toBe(0);
  });
});
