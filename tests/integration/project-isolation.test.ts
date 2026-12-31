// RF-MEMORY-002. Dos proyectos con datos simultáneos y las mismas claves en un esquema desechable.
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createDrizzle,
  createProjectRepository,
  createRunRepository,
  createSettingsRepository,
} from '../../src/modules/memory/infrastructure/postgres/repositories';
import { openTestSchema, type TestSchema } from '../support/pg-schema';

const creds = inject('pgCredentials');
const reason = inject('pgUnavailableReason');
const at = new Date('2026-12-31T12:00:00Z');
const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const a = id(1);
const b = id(2);
const first = {
  fromState: null,
  toState: 'borrador',
  eventType: 'crear',
  cause: 'prueba',
  actor: 'usuaria',
  actorRef: null,
  at,
} as const;
const enqueue = { ...first, fromState: 'borrador', toState: 'en_cola', eventType: 'enviar' };
const task = (projectId: string, n: number) => ({
  id: id(n),
  projectId,
  description: 'Tarea ' + n,
  mode: 'manual',
  requestedParticipants: [],
  constraints: {},
  effectiveBudget: {},
  simulated: true,
  createdVia: 'prueba' as const,
  at,
});
const draft = (n: number) => ({ id: id(n + 1), state: first.toState, planTemplate: 'manual@1' });

describe.skipIf(!creds)('Aislamiento de Memory en nous_test ' + reason, () => {
  let schema: TestSchema;
  let db: ReturnType<typeof createDrizzle>;

  beforeAll(async () => {
    if (!creds) return;
    schema = await openTestSchema(creds);
    db = createDrizzle(schema.runtime);
    const projects = createProjectRepository(db);
    for (const projectId of [a, b]) {
      const path = 'C:\\nous-test\\' + projectId;
      await projects.insert({ id: projectId, name: 'Proyecto', canonicalPath: path, pathKey: path, at });
    }
  });
  afterAll(async () => schema?.drop());

  it('[RF-MEMORY-002] separa tareas, ejecuciones, listados, recuentos y transiciones en ambos sentidos', async () => {
    const projects = createProjectRepository(db);
    const runs = createRunRepository(db);
    const runA = await runs.createTaskAndRun(task(a, 10), draft(10), first);
    const runB = await runs.createTaskAndRun(task(b, 20), draft(20), first);
    const draftA = await runs.createTaskAndRun(task(a, 30), draft(30), first);
    for (const [own, other] of [
      [runA, runB],
      [runB, runA],
    ] as const) {
      const project = own.projectId;
      expect(await runs.get(project, other.id)).toBeNull();
      expect(await runs.getTask(project, other.taskId)).toBeNull();
      expect(await runs.transitions(project, other.id)).toEqual([]);
      expect(await runs.get(project, own.id)).toEqual(own);
      expect(await runs.getTask(project, own.taskId)).toMatchObject({ id: own.taskId, projectId: project });
      expect(await runs.appendTransition(project, other.id, other.rowVersion, enqueue, false)).toBeNull();
      expect(await runs.transitions(other.projectId, other.id)).toEqual([
        { ...first, runId: other.id, seq: 1 },
      ]);
    }
    for (const run of [runA, runB]) {
      const queued = await runs.appendTransition(run.projectId, run.id, run.rowVersion, enqueue, false);
      expect(queued?.state).toBe('en_cola');
      const preparing = {
        ...first,
        fromState: 'en_cola',
        toState: 'preparando_contexto',
        eventType: 'iniciar',
      };
      const active = await runs.appendTransition(run.projectId, run.id, run.rowVersion + 1, preparing, false);
      expect(active?.state).toBe('preparando_contexto');
    }
    expect(await projects.countRuns(a)).toBe(2);
    expect(await projects.countRuns(b)).toBe(1);
    expect((await runs.list(a, 10)).map((r) => r.id).sort()).toEqual([runA.id, draftA.id]);
    expect((await runs.list(b, 10)).map((r) => r.id)).toEqual([runB.id]);
    expect((await runs.listActive(a)).map((r) => r.id)).toEqual([runA.id]);
    expect((await runs.listActive(b)).map((r) => r.id)).toEqual([runB.id]);
    // Solo el puerto interno de recuperación enumera las activas de todos los proyectos.
    expect((await runs.listActiveForRecovery()).map((r) => r.id).sort()).toEqual([runA.id, runB.id]);
  });

  it('[RF-MEMORY-002] la misma clave global y local conserva valores independientes tras actualizar y restablecer', async () => {
    const settings = createSettingsRepository(db);
    const key = 'prueba.aislamiento';
    await settings.setGlobal(key, 'global', 1, 'sistema', at);
    await settings.setForProject(a, key, 'inicial', 1, 'sistema', at);
    await settings.setForProject(b, key, 'B', 1, 'sistema', at);
    await settings.setProjectBatch(
      a,
      [
        { key, value: 'A', schemaVersion: 2 },
        { key: 'prueba.local', value: 'solo A', schemaVersion: 1 },
      ],
      'sistema',
      at,
    );
    const fresh = createSettingsRepository(createDrizzle(schema.runtime));
    const keys = [key, 'prueba.local'];
    expect((await fresh.getGlobal(keys)).map((s) => s.value)).toEqual(['global']);
    expect(await fresh.resetGlobal(key)).toBe(true);
    expect(await fresh.getGlobal(keys)).toEqual([]);
    expect((await fresh.getForProject(a, keys)).map((s) => s.value).sort()).toEqual(['A', 'solo A']);
    expect((await fresh.getForProject(b, keys)).map((s) => s.value)).toEqual(['B']);
  });

  it('[RF-MEMORY-002] sin proyecto rechaza la consulta aunque las claves estén vacías', async () => {
    // @ts-expect-error Simula un llamador JavaScript que omite el ámbito exigido por el puerto.
    const missing: string = undefined;
    const settings = createSettingsRepository(db);
    const runs = createRunRepository(db);
    const projects = createProjectRepository(db);
    const queries = [
      () =>
        projects.insert({ id: missing, name: 'Otro', canonicalPath: 'C:\\otro', pathKey: 'c:\\otro', at }),
      () => projects.get(missing),
      () => projects.rename(missing, 0, 'Proyecto', at),
      () => projects.unregister(missing, 0, at),
      () => projects.reactivate(missing, 0, at),
      () => projects.recordGitDetection(missing, null, at),
      () => projects.countRuns(missing),
      () => runs.createTaskAndRun(task(missing, 40), draft(40), first),
      () => runs.get(missing, id(11)),
      () => runs.getTask(missing, id(10)),
      () => runs.list(missing, 10),
      () => runs.listActive(missing),
      () => runs.transitions(missing, id(11)),
      () => runs.appendTransition(missing, id(11), 0, enqueue, false),
      () => settings.getForProject(missing, ['prueba.local']),
      () => settings.getForProject(missing, []),
      () => settings.setProjectBatch(missing, [], 'sistema', at),
      () => settings.setForProject(missing, 'prueba.local', 'dato', 1, 'sistema', at),
    ];
    for (const query of queries) await expect(query()).rejects.toThrow(/proyecto/);
  });
});
