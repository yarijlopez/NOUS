// Se usa PostgreSQL de prueba. Los dos proveedores y las decisiones de la usuaria son dobles.
import { expect, inject, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { openTestSchema } from '../support/pg-schema';
import {
  createDrizzle,
  createSettingsRepository,
  createProjectRepository,
} from '../../src/modules/memory/infrastructure/postgres/repositories';
import { runConsultation } from '../../src/modules/core/public';
import { SecretDetector } from '../../src/modules/sentinel/public';
import { openJournal, loadHistory } from '../../src/app/main/services/consultation-journal';
import { recoverConsultations, closeInterrupted } from '../../src/app/main/services/consultation-recovery';
import { ProjectLearning } from '../../src/app/main/services/project-learning';
import { ProjectNotesService } from '../../src/app/main/services/project-notes';
import { loadBudget } from '../../src/app/main/services/project-budget';
import type { Result } from '../../src/shared/kernel/result';
import type { ConsultationHistory } from '../../src/shared/contracts/ipc/consultations';

const creds = inject('pgCredentials');
function value<T>(response: Result<T>): T {
  if (!response.ok) throw Error(response.error.code);
  return response.value;
}
it.skipIf(!creds)(
  '[RF-EVO-003] [RF-CORE-009] [RF-MEMORY-002] conserva decisiones y recupera los seis modos sin cruzar proyectos',
  async () => {
    if (!creds) return;
    const schema = await openTestSchema(creds);
    try {
      const projects = createProjectRepository(createDrizzle(schema.runtime));
      const repo = () => createSettingsRepository(createDrizzle(schema.runtime));
      const at = new Date('2026-12-20T10:00:00.000Z');
      const clock = { now: () => at.getTime(), newId: randomUUID };
      const insert = async () => {
        const id = randomUUID();
        const path = 'C:\\nous-test\\' + id;
        await projects.insert({ id, name: 'Laboratorio', canonicalPath: path, pathKey: path, at });
        return id;
      };
      const other = await insert();
      for (const mode of [
        'manual',
        'automatico',
        'comparar',
        'fusion',
        'revision_cruzada',
        'consejo',
      ] as const) {
        const projectId = await insert();
        const providers: ConsultationHistory[number]['providers'] =
          mode === 'manual' || mode === 'automatico' ? ['codex'] : ['codex', 'claude-code'];
        const request = {
          projectId,
          mode,
          providers,
          budgetTokens: 100000,
          allowSharing: true,
          question: 'Pregunta privada de prueba',
          ...(mode === 'fusion' ? { synthesizer: 'codex' as const } : {}),
        };
        const ask = vi.fn(async () => ({
          ok: true as const,
          text: 'Texto privado de prueba',
          usage: { measurement: 'medido' as const, inputTokens: 11, outputTokens: 7 },
        }));
        for (let i = 0; i < 3; i++) {
          const store = repo();
          const journal = await openJournal(
            store,
            await loadBudget(store, projectId, at),
            request,
            ask,
            () => at,
          );
          expect(await journal.begin()).toBe(true);
          if (i === 2) break;
          const result = await runConsultation(request, { ask: journal.ask, redact: (text) => text });
          expect(result.ok).toBe(true);
          expect(await journal.finish(result, 'advisor')).not.toBeNull();
        }
        const calls = ask.mock.calls.length;
        const recovered = await recoverConsultations(repo(), projectId, at);
        expect(recovered.recovered).toBe(1);
        const [row] = recovered.history;
        if (!row) throw Error('Falta la consulta');
        expect(row.projectId).toBe(projectId);
        expect(await closeInterrupted(repo(), projectId, row.id, at)).toBe(true);
        expect((await recoverConsultations(repo(), projectId, at)).recovered).toBe(0);
        expect(ask).toHaveBeenCalledTimes(calls);
        const notes = () => new ProjectNotesService(repo(), new SecretDetector(), clock);
        const learning = () => new ProjectLearning(repo(), notes(), async () => true, vi.fn(), clock);
        const list = async () => value(await learning().execute({ projectId, action: 'list' }, 'test'));
        const runs = (await list()).reviewable;
        expect(runs).toHaveLength(2);
        for (const { runId, fingerprint } of runs)
          value(
            await learning().execute(
              { projectId, action: 'verify', taskType: 'analisis', runId, fingerprint },
              'test',
            ),
          );
        const [pattern] = (await list()).patterns;
        if (!pattern) throw Error('Falta el patrón');
        value(
          await learning().execute(
            { projectId, action: 'propose', runId: pattern.runId, fingerprint: pattern.fingerprint },
            'test',
          ),
        );
        expect((await list()).patterns).toHaveLength(0);
        const [lesson] = value(await notes().list({ projectId, state: 'pendiente' }, 'test')).notes;
        if (!lesson) throw Error('Falta la propuesta');
        const approve = {
          projectId,
          id: lesson.id,
          action: 'approve' as const,
          expectedVersion: lesson.version,
          reason: 'Procedimiento de prueba',
        };
        expect((await notes().change(approve, 'test', async () => false)).ok).toBe(false);
        expect(value(await notes().choices(projectId, 'test'))).toHaveLength(0);
        const approved = value(await notes().change(approve, 'test', async () => true));
        const ref = { id: approved.id, version: approved.version };
        expect(value(await notes().forConsultation(projectId, ref, 'test'))?.body).toBeTruthy();
        expect((await notes().forConsultation(other, ref, 'test')).ok).toBe(false);
        expect(await loadHistory(repo(), other)).toEqual([]);
        value(
          await notes().change({ ...approve, action: 'archive', expectedVersion: approved.version }, 'test'),
        );
        expect((await notes().forConsultation(projectId, ref, 'test')).ok).toBe(false);
        const rows = await repo().getForProject(projectId, [
          'studio.consultas.v1',
          'studio.evolution.v1',
          'studio.notas.v1',
        ]);
        expect(rows).toHaveLength(3);
        expect(JSON.stringify(rows)).not.toMatch(/Pregunta privada de prueba|Texto privado de prueba/);
      }
    } finally {
      await schema.drop();
    }
  },
  60000,
);
