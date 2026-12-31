// CT-E-07. Gateway, confirmación de un solo uso y ventana sintética, sin arrancar Electron.
import { describe, expect, it, vi } from 'vitest';
import { ConfirmationService, SecretDetector } from '../../../modules/sentinel/public';
import type { SettingRecord } from '../../../modules/memory/public';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { learningPage } from '../../../shared/contracts/ipc/learning';
import type { CoreServices, Runtime } from '../runtime';
import type { SenderFacts } from './sender';
import { createIpcGateway } from './gateway';
import { registerLearning } from './project-learning';

const fromId = vi.hoisted(() => vi.fn());
vi.mock('electron', () => ({ webContents: { fromId } }));
const id = (n: number) => '23d5083c-b027-4708-92f1-' + String(n).padStart(12, '0');
const projectId = id(1);
const sender = { isMainFrame: true, webContentsId: 4, frameUrl: 'nous://app/', frameToken: 'original' };
const usage = { measurement: 'medido', inputTokens: 2, outputTokens: 3 };
const at = '2020-01-01T10:00:00.000Z';
const env = {
  key: 'studio.consultas.v1',
  schemaVersion: 1,
  updatedAt: new Date(at),
  value: [
    {
      id: id(2),
      at,
      mode: 'manual',
      ok: true,
      message: 'Completada',
      lifecycle: { state: 'finalizada' },
      estimatedTokens: 5,
      usage,
      turns: [{ provider: 'codex', phase: 'independiente', status: 'confirmado', inputChars: 10, usage }],
      providers: ['codex'],
      learning: { source: 'advisor', projectId, endedAt: at, participants: [id(3)], steps: [id(4)] },
    },
  ],
};
function fixture() {
  const owner = { mainFrame: { frameToken: sender.frameToken }, isDestroyed: () => false };
  fromId.mockReturnValue(owner);
  const prompt = vi.fn(async () => false);
  const approvals = vi.fn();
  const audit = vi.fn();
  const confirmations = new ConfirmationService({
    prompt: { confirm: prompt },
    clock: { now: () => 10 },
    crypto: { sha256: (s) => s, randomToken: () => id(8) },
    ttlMs: 500,
    audit: approvals,
  });
  const rt = { environment: { name: 'dev' }, confirmations, audit } as unknown as Runtime;
  const db = new Map<string, SettingRecord>([[env.key, env]]);
  const write = vi.fn(async (_p: string, key: string, value: unknown) => {
    db.set(key, { key, value, schemaVersion: 1, updatedAt: new Date(at) });
  });
  const active = vi.fn(async () => projectId);
  const busy = vi.fn(() => false);
  const core = {
    preferences: { activeProject: active },
    projects: { get: async () => ({ name: 'Ejemplo' }) },
    memory: {
      settings: {
        getForProject: async (_p: string, keys: string[]) =>
          [...db.values()].filter((r) => keys.includes(r.key)),
        setForProject: write,
      },
    },
  } as unknown as CoreServices;
  const map = new Map<string, (s: SenderFacts, ...args: unknown[]) => Promise<unknown>>();
  const gateway = createIpcGateway<SenderFacts>({
    registrar: { handle: (n, fn) => map.set(n, fn) },
    senderFacts: (s) => s,
    isTrusted: (s) => s.isMainFrame,
    audit: vi.fn(),
    now: () => 0,
    newCorrelationId: () => 'test',
  });
  registerLearning(gateway, rt, (_, fn) => fn(core), new SecretDetector(), busy);
  const call = map.get(IpcChannel.notesLearning);
  if (!call) throw Error('Falta el canal de aprendizaje');
  const request = async () => {
    const result = (await call(sender, { action: 'list', projectId })) as { value: unknown };
    const [item] = learningPage.parse(result.value).reviewable;
    if (!item) throw Error('Falta el cierre sintético');
    return {
      action: 'verify',
      projectId,
      runId: item.runId,
      taskType: 'revision',
      fingerprint: item.fingerprint,
    };
  };
  return { owner, active, busy, prompt, write, approvals, audit, call, request };
}
describe('Aprendizaje en la ventana activa', () => {
  it('[RF-SENTINEL-003] bloquea marcos ajenos, peticiones manipuladas, proyectos ajenos y trabajo en curso', async () => {
    const f = fixture();
    const command = await f.request();
    for (const [origin, input] of [
      [{ ...sender, isMainFrame: false }, command],
      [sender, { ...command, approvalId: id(6) }],
      [sender, { ...command, fingerprint: 'f'.repeat(5000) }],
      [sender, { ...command, projectId: id(9) }],
    ] as const)
      expect(await f.call(origin, input)).toMatchObject({ ok: false });
    const fresh = fixture();
    fresh.busy.mockReturnValue(true);
    expect(await fresh.call(sender, command)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(f.prompt).not.toHaveBeenCalled();
    expect(f.write).not.toHaveBeenCalled();
    expect(fresh.prompt).not.toHaveBeenCalled();
  });
  it.each(['cancelacion', 'ventana', 'proyecto'] as const)(
    '[RN-027] descarta una aprobación tras %s',
    async (reason) => {
      const f = fixture();
      const command = await f.request();
      f.prompt.mockImplementationOnce(async () => {
        if (reason === 'ventana') f.owner.mainFrame.frameToken = 'otra';
        if (reason === 'proyecto') f.active.mockResolvedValue(id(7));
        return reason !== 'cancelacion';
      });
      expect(await f.call(sender, command)).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
      expect(f.write).not.toHaveBeenCalled();
      expect(f.audit).not.toHaveBeenCalled();
    },
  );
  it('[RF-EVO-001] exige una confirmación nativa y no admite dos verificaciones del mismo resultado', async () => {
    const f = fixture();
    const command = await f.request();
    f.prompt.mockResolvedValueOnce(true);
    expect(await f.call(sender, command)).toMatchObject({ ok: true, value: { verified: 1, patterns: [] } });
    expect(await f.call(sender, command)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(f.write).toHaveBeenCalledOnce();
    expect(f.prompt).toHaveBeenCalledOnce();
    expect(f.approvals.mock.calls.map(([a]) => a.event)).toEqual(['emitida', 'consumida']);
    expect(f.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'evolution.resultado_aprobado' }));
  });
});
