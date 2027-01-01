// Doble del diario y de las decisiones nativas. No hay cuentas, red, base de datos ni agentes.
import { describe, it, expect, vi } from 'vitest';
import { runConsultation } from '../../../modules/core/public';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import { SecretDetector } from '../../../modules/sentinel/public';
import type { ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
import {
  learningCommand,
  learningPage,
  type LearningCommand,
  type LearningPage,
} from '../../../shared/contracts/ipc/learning';
import { noteCommandSchema, notesPageSchema } from '../../../shared/contracts/ipc/notes';
import type { Result } from '../../../shared/kernel/result';
import { ProjectNotesService } from './project-notes';
import { ProjectLearning, type LearningReview } from './project-learning';
import { receipt } from './learning-receipts';
import { openJournal } from './consultation-journal';
import { initialBudget } from './project-budget';

const id = (n: number) => n.toString(16).padStart(8, '0') + '-0000-4000-8000-123456789abc';
const A = id(1),
  B = id(2);
const at = new Date('2026-12-31T18:00:00.000Z');
const history = 'studio.consultas.v1',
  decisions = 'studio.evolution.v1';
const usage = { measurement: 'medido', inputTokens: 21, outputTokens: 13 } as const;
const privateText = 'Contenido privado del resultado';
function value<T>(result: Result<T>): T {
  if (!result.ok) throw Error(result.error.code);
  return result.value;
}
function first<T>(items: T[]): T {
  if (!items[0]) throw Error('Falta evidencia de prueba');
  return items[0];
}
function entry(n: number, projectId = A): ConsultationHistory[number] {
  return {
    id: id(n),
    message: 'Completada',
    lifecycle: { state: 'finalizada' },
    ok: true,
    mode: 'manual',
    at: at.toISOString(),
    estimatedTokens: 34,
    usage,
    providers: ['codex'],
    turns: [{ provider: 'codex', phase: 'independiente', status: 'confirmado', usage, inputChars: 20 }],
    learning: {
      source: 'advisor',
      projectId,
      participants: [id(n + 100)],
      steps: [id(n + 200)],
      endedAt: at.toISOString(),
    },
  };
}
function setup(records: ConsultationHistory = [entry(10), entry(11)]) {
  let serial = 500;
  const clock = { now: () => at.getTime() + 500, newId: () => id(++serial) };
  const db = new Map<string, SettingRecord>();
  const seed = (project: string, key: string, value: unknown) =>
    db.set(project + key, { key, schemaVersion: 1, updatedAt: at, value: structuredClone(value) });
  seed(A, history, records);
  const settings: Pick<SettingsRepository, 'getForProject' | 'setForProject' | 'setProjectBatch'> = {
    async getForProject(p, keys) {
      return keys.flatMap((key) => {
        const row = db.get(p + key);
        return row ? [structuredClone(row)] : [];
      });
    },
    async setForProject(p, k, v) {
      seed(p, k, v);
    },
    async setProjectBatch(p, batch) {
      for (const { key, value } of batch) seed(p, key, value);
    },
  };
  const confirm = vi.fn<(r: LearningReview) => Promise<boolean>>().mockResolvedValue(false);
  const notes = new ProjectNotesService(settings, new SecretDetector(), clock);
  const service = new ProjectLearning(settings, notes, confirm, vi.fn(), clock);
  const execute = (cmd: LearningCommand) => service.execute(cmd, 'corr');
  const list = async (projectId = A) =>
    learningPage.parse(value(await execute({ projectId, action: 'list' })));
  const verify = (row: LearningPage['reviewable'][number], taskType: 'analisis' | 'revision' = 'analisis') =>
    execute({ projectId: A, action: 'verify', taskType, runId: row.runId, fingerprint: row.fingerprint });
  const propose = (pattern: LearningPage['patterns'][number]) =>
    execute({ projectId: A, action: 'propose', runId: pattern.runId, fingerprint: pattern.fingerprint });
  async function pair() {
    for (const item of (await list()).reviewable) {
      confirm.mockResolvedValueOnce(true);
      value(await verify(item));
    }
    return first((await list()).patterns);
  }
  return { settings, notes, confirm, list, execute, verify, propose, pair, db, seed };
}

describe('Aprendizaje de consultas de texto con decisiones independientes', () => {
  it.each(['manual', 'automatico', 'comparar', 'fusion', 'revision_cruzada', 'consejo'] as const)(
    '[RF-EVO-003] %s recorre el plan de Core con dos cierres de laboratorio y sin proveedores',
    async (mode) => {
      const f = setup([]);
      const providers: ConsultationHistory[number]['providers'] =
        mode === 'manual' || mode === 'automatico' ? ['codex'] : ['codex', 'claude-code'];
      const preview = { projectId: A, providers, mode };
      for (let n = 0; n < 2; n++) {
        const journal = await openJournal(
          f.settings,
          initialBudget(A, at),
          preview,
          async () => ({ ok: true, text: privateText, usage }),
          () => at,
        );
        const result = await runConsultation(
          {
            ...preview,
            question: privateText,
            allowSharing: true,
            budgetTokens: 100000,
            ...(mode === 'fusion' ? { synthesizer: 'claude-code' as const } : {}),
          },
          { ask: journal.ask, redact: (text) => text },
        );
        expect(result.ok).toBe(true);
        expect(await journal.finish(result, 'advisor')).not.toBeNull();
      }
      const pattern = await f.pair();
      expect(pattern.examples).toHaveLength(2);
      f.confirm.mockResolvedValueOnce(true);
      expect(value(await f.propose(pattern)).patterns).toHaveLength(0);
      const [note] = value(await f.notes.list({ projectId: A, state: 'pendiente' }, 'corr')).notes;
      expect(note?.revisions[0]?.content.body.split('\n')).toHaveLength(pattern.steps.length);
      expect(JSON.stringify([...f.db.values()])).not.toContain(privateText);
    },
  );
  it('[RF-EVO-001] solo el cierre completo del adaptador genera referencias, sin conservar mensajes', async () => {
    const f = setup([]);
    async function run(source?: 'advisor', ok = true) {
      const provider = 'codex' as const;
      const journal = await openJournal(
        f.settings,
        initialBudget(A, at),
        { projectId: A, mode: 'manual', providers: [provider] },
        async () => ({ ok: true, text: privateText, usage }),
        () => at,
      );
      await journal.ask({ provider, projectId: A, prompt: privateText });
      const closed = await journal.finish(
        {
          ok,
          usage,
          estimatedTokens: 34,
          steps: [
            {
              provider,
              phase: 'independiente',
              usage,
              estimatedTokens: 34,
              durationMs: 32,
              text: privateText,
            },
          ],
        },
        source,
      );
      expect(closed).not.toBeNull();
    }
    await run();
    await run('advisor', false);
    expect((await f.list()).reviewable).toHaveLength(0);
    await run('advisor');
    expect((await f.list()).reviewable).toHaveLength(1);
    expect(JSON.stringify([...f.db.values()])).not.toContain(privateText);
    expect(f.confirm).not.toHaveBeenCalled();
  });
  it('[RN-012] omite cierres ajenos, antiguos, fallidos, incompletos y con un plan incompatible', async () => {
    expect(receipt(A, { ...entry(19), lifecycle: { state: 'activa' } }, at.getTime())).toBeNull();
    const legacy = entry(18);
    delete legacy.lifecycle;
    expect(receipt(A, legacy, at.getTime())).toBeNull();
    const older = entry(20);
    delete older.learning;
    const uncertain = entry(21);
    first(uncertain.turns).status = 'incierto';
    const future = entry(22);
    if (future.learning) future.learning.endedAt = '2027-01-01T12:00:00.000Z';
    const f = setup([
      older,
      uncertain,
      future,
      entry(23, B),
      { ...entry(27), projectId: B },
      { ...entry(24), ok: false },
      { ...entry(25), turns: [] },
      { ...entry(26), mode: 'comparar' },
    ]);
    expect(await f.list()).toEqual({ reviewable: [], verified: 0, patterns: [] });
    expect(f.db.size).toBe(1);
  });
  it('[RN-012] invalida la selección si se reclasifican las aprobaciones del procedimiento', async () => {
    const f = setup();
    const pattern = await f.pair();
    const records = f.db.get(A + decisions)?.value;
    if (!Array.isArray(records)) throw Error('Faltan las decisiones');
    f.seed(
      A,
      decisions,
      records.map((r) => ({ ...r, taskType: 'revision' })),
    );
    expect(await f.propose(pattern)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(f.db.has(A + 'studio.notas.v1')).toBe(false);
    expect(f.confirm).toHaveBeenCalledTimes(2);
  });
  it('[RF-EVO-001] rechaza procedencia de IPC, cancelaciones y una referencia cambiada durante la confirmación', async () => {
    const f = setup();
    const item = first((await f.list()).reviewable);
    expect(
      learningCommand.safeParse({
        action: 'verify',
        projectId: A,
        runId: item.runId,
        taskType: 'analisis',
        fingerprint: item.fingerprint,
        approved: true,
      }).success,
    ).toBe(false);
    expect(
      noteCommandSchema.safeParse({
        action: 'create',
        projectId: A,
        kind: 'leccion',
        consultationId: null,
        content: { title: 'Título', body: 'Dato', context: 'Apunte', alternatives: '', validUntil: null },
        procedure: {},
      }).success,
    ).toBe(false);
    expect(await f.verify(item)).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    f.confirm.mockImplementationOnce(async () => {
      f.seed(A, history, [entry(11)]);
      return true;
    });
    expect(await f.verify(item)).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    expect(f.db.has(A + decisions)).toBe(false);
  });
  it('[RF-EVO-003] exige dos consultas distintas con la misma secuencia y el mismo objetivo', async () => {
    const f = setup();
    f.confirm.mockResolvedValue(true);
    const item = first((await f.list()).reviewable);
    const once = value(await f.verify(item));
    expect(once.verified).toBe(1);
    expect(once.patterns).toHaveLength(0);
    expect((await f.verify(item)).ok).toBe(false);
    const mixed = value(await f.verify(first(once.reviewable), 'revision'));
    expect(mixed.verified).toBe(2);
    expect(mixed.patterns).toHaveLength(0);
    f.seed(B, history, [entry(10, B)]);
    expect((await f.list(B)).verified).toBe(0);
    f.seed(B, decisions, f.db.get(A + decisions)?.value);
    expect(await f.execute({ projectId: B, action: 'list' })).toMatchObject({
      ok: false,
      error: { code: 'E-INTEGRITY' },
    });
  });
  it('[RF-EVO-003] revalida todos los ejemplos y no genera candidato cuando desaparece el segundo', async () => {
    const f = setup();
    const pattern = await f.pair();
    expect(await f.propose(pattern)).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    f.confirm.mockImplementationOnce(async () => {
      f.seed(A, history, [entry(10)]);
      return true;
    });
    expect((await f.propose(pattern)).ok).toBe(false);
    expect(f.db.has(A + 'studio.notas.v1')).toBe(false);
  });
  it('[RF-MEMORY-006] [RN-027] guarda una única lección pendiente y exige otra decisión para compartir', async () => {
    const f = setup();
    const pattern = await f.pair();
    expect(pattern.examples).toHaveLength(2);
    f.confirm.mockResolvedValueOnce(true);
    expect(value(await f.propose(pattern)).patterns).toHaveLength(0);
    expect((await f.propose(pattern)).ok).toBe(false);
    const list = notesPageSchema.parse(value(await f.notes.list({ projectId: A, state: 'todas' }, 'c')));
    expect(list.total).toBe(1);
    const note = first(list.notes);
    expect(note).toMatchObject({
      state: 'pendiente',
      version: 1,
      kind: 'leccion',
      procedure: { confidence: 'baja', projectId: A },
    });
    expect(note.procedure?.examples).toHaveLength(2);
    expect(first(note.revisions).content.body).toContain('Codex');
    expect(first(note.revisions).by).toBe('evolution');
    const approve = {
      projectId: A,
      id: note.id,
      expectedVersion: 1,
      action: 'approve' as const,
      reason: 'Pasos revisados',
    };
    expect((await f.notes.change(approve, 'corr')).ok).toBe(false);
    expect((await f.notes.change(approve, 'corr', async () => false)).ok).toBe(false);
    expect(value(await f.notes.choices(A, 'c'))).toHaveLength(0);
    const accepted = value(await f.notes.change(approve, 'corr', async () => true));
    expect(accepted.state).toBe('vigente');
    expect(value(await f.notes.choices(A, 'c'))).toHaveLength(1);
    expect(value(await f.notes.choices(B, 'c'))).toHaveLength(0);
    expect(f.confirm.mock.calls.map(([q]) => q.action)).toEqual(['verify', 'verify', 'propose']);
    const ref = { id: note.id, version: accepted.version };
    const body = value(await f.notes.forConsultation(A, ref, 'c'));
    expect(JSON.stringify(body)).not.toContain('approvalId');
    expect(body?.body).toContain('Preparar una propuesta');
    const archived = value(
      await f.notes.change({ ...approve, expectedVersion: accepted.version, action: 'archive' }, 'c'),
    );
    expect(archived.state).toBe('archivada');
    expect(value(await f.notes.choices(A, 'c'))).toHaveLength(0);
    expect((await f.list()).patterns).toHaveLength(0);
  });
});
