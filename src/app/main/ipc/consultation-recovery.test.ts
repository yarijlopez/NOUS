import { expect, it, vi } from 'vitest';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { SecretDetector } from '../../../modules/sentinel/public';
import type { Runtime } from '../runtime';
import { ProjectGate } from '../services/project-gate';
import { initialBudget, budgetKey } from '../services/project-budget';
import { historyKey } from '../services/consultation-recovery';
import { createIpcGateway } from './gateway';
import type { SenderFacts } from './sender';
import { registerConsultations } from './consultations';

vi.mock('electron', () => ({ webContents: {} }));
vi.mock('../hosts/advisor-host', () => ({ AdvisorHost: vi.fn() }));
const projectId = '37a09086-8ec3-46ba-860b-cec5fa26fd42';
const id = '73a09086-8ec3-46ba-860b-cec5fa26fd43';
const sender = { webContentsId: 1, frameUrl: 'nous://app/', isMainFrame: true, frameToken: 'a' };

function fixture() {
  const listeners = new Map<string, (e: SenderFacts, ...args: unknown[]) => Promise<unknown>>();
  const gateway = createIpcGateway<SenderFacts>({
    registrar: { handle: (name, f) => listeners.set(name, f) },
    senderFacts: (e) => e,
    isTrusted: (e) => e.isMainFrame,
    confirmations: { consume: vi.fn() },
    audit: vi.fn(),
    now: () => 0,
    newCorrelationId: () => 'id',
  });
  const at = new Date('2025-01-01T01:20:00Z');
  const record = {
    id,
    at: at.toISOString(),
    ok: false,
    estimatedTokens: 0,
    message: 'Sin confirmar',
    mode: 'manual',
    providers: ['codex'],
    turns: [],
    usage: { measurement: 'no_disponible', inputTokens: null, outputTokens: null },
  };
  const data = new Map<string, unknown>();
  data.set(historyKey, [record]);
  data.set(budgetKey, initialBudget(projectId, at));
  const getForProject = vi.fn(async (_project: string, keys: string[]) =>
    keys.map((key) => ({ key, value: data.get(key), schemaVersion: 1, updatedAt: at })),
  );
  const setProjectBatch = vi.fn(async (_project: string, entries: { key: string; value: unknown }[]) => {
    for (const entry of entries) data.set(entry.key, entry.value);
  });
  const rt = {
    environment: { name: 'test', runRoot: 'laboratorio', environmentRoot: 'laboratorio' },
    booted: Promise.resolve(),
    audit: vi.fn(),
    core: () => ({
      memory: { settings: { getForProject, setProjectBatch } },
      preferences: { activeProject: async () => projectId },
      projects: { get: async () => ({ id: projectId }) },
    }),
  };
  registerConsultations(gateway, rt as unknown as Runtime, new ProjectGate(), new SecretDetector());
  const call = (target: unknown, origin = sender) => {
    const listener = listeners.get(IpcChannel.consultCloseInterrupted);
    if (!listener) throw Error('Falta el canal de cierre');
    return listener(origin, target);
  };
  return { call, getForProject, setProjectBatch, audit: rt.audit };
}

it('[RF-SENTINEL-003] [RF-MEMORY-002] el cierre rechaza datos ajenos, texto, campos extra y marcos secundarios', async () => {
  for (const target of [
    { projectId: id, id },
    { projectId, id: 'x' },
    { projectId, id, liberar: true },
    { projectId, id, prompt: 'x'.repeat(2000000) },
  ]) {
    const f = fixture();
    expect(await f.call(target)).toMatchObject({ ok: false });
    expect(await f.call({ projectId, id }, { ...sender, isMainFrame: false })).toMatchObject({ ok: false });
    expect(f.getForProject).not.toHaveBeenCalled();
    expect(f.setProjectBatch).not.toHaveBeenCalled();
  }
});

it('[RF-CORE-009] dos cierres concurrentes producen un solo cambio y una sola auditoría', async () => {
  const f = fixture();
  expect(await Promise.all([f.call({ projectId, id }), f.call({ projectId, id })])).toEqual([
    { ok: true, value: true },
    { ok: true, value: false },
  ]);
  expect(f.setProjectBatch).toHaveBeenCalledTimes(2);
  expect(f.audit).toHaveBeenCalledTimes(1);
});
