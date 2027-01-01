// RF-EVO-001/003. Las referencias y decisiones se vuelven a leer después del diálogo.
// ProjectGate serializa el cambio de proyecto y todas las escrituras de esta memoria.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { EvolutionService, type EvolutionPorts, type RunEvidence } from '../../../modules/evolution/public';
import type { SettingsRepository } from '../../../modules/memory/public';
import type { Clock, IdGenerator } from '../../../shared/kernel/ids';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import { historySchema } from '../../../shared/contracts/ipc/consultations';
import {
  learningCommand,
  type LearningCommand,
  type LearningPage,
  type ProcedureTrace,
} from '../../../shared/contracts/ipc/learning';
import {
  decision,
  digest,
  evidence,
  receipt,
  taskName,
  type Decision,
  type Receipt,
} from './learning-receipts';
import type { ProjectNotesService } from './project-notes';

const KEY = 'studio.evolution.v1';
const HISTORY = 'studio.consultas.v1';
type Store = Pick<SettingsRepository, 'getForProject' | 'setForProject'>;
type Pattern = LearningPage['patterns'][number];
type Actions = Pick<EvolutionPorts, 'review' | 'createCandidate'>;
export interface LearningReview {
  action: 'verify' | 'propose';
  fingerprint: string;
  projectId: string;
  runId: string;
  message: string;
  detail: string;
}
const stale = (corr: string) =>
  fail<never>('E-CONFLICT', 'Las evidencias cambiaron. Actualiza la memoria y revisa los resultados.', corr);
const denied = (corr: string) =>
  fail<never>('E-POLICY', 'La decisión no se confirmó. No se guardó el cambio.', corr);

function patternKey(item: Receipt, taskType: string) {
  return digest([taskType, item.mode, item.sequence]);
}
function traceFor(pattern: Pattern, approvals: Decision[]): ProcedureTrace['examples'] {
  return pattern.examples.map((runId) => {
    const approved = approvals.find((a) => a.runId === runId);
    if (!approved) throw Error();
    return {
      runId,
      approvalId: approved.id,
      approvedAt: approved.resolvedAt,
      fingerprint: approved.fingerprint,
    };
  });
}
export class ProjectLearning {
  constructor(
    private readonly store: Store,
    private readonly notes: ProjectNotesService,
    private readonly confirm: (review: LearningReview) => Promise<boolean>,
    private readonly audit: EvolutionPorts['audit'],
    private readonly time: Clock & IdGenerator = { now: Date.now, newId: randomUUID },
  ) {}

  private async read(projectId: string) {
    const rows = await this.store.getForProject(projectId, [KEY, HISTORY]);
    if (rows.some((r) => r.schemaVersion !== 1)) throw Error();
    const history = historySchema.parse(rows.find((r) => r.key === HISTORY)?.value ?? []);
    const approvals = z
      .array(decision)
      .max(50)
      .parse(rows.find((r) => r.key === KEY)?.value ?? []);
    const now = this.time.now();
    if (
      new Set(history.map((r) => r.id.toLowerCase())).size !== history.length ||
      new Set(approvals.map((a) => a.runId.toLowerCase())).size !== approvals.length ||
      new Set(approvals.map((a) => a.id.toLowerCase())).size !== approvals.length ||
      approvals.some((a) => a.projectId !== projectId || Date.parse(a.resolvedAt) > now)
    )
      throw Error();
    const items = new Map<string, Receipt>();
    const verified: RunEvidence[] = [];
    for (const row of history) {
      const item = receipt(projectId, row, now);
      if (!item) continue;
      items.set(row.id, item);
      const approval = approvals.find((a) => a.runId === row.id);
      if (!approval) continue;
      if (approval.fingerprint !== item.summary.fingerprint || approval.resolvedAt < item.learning.endedAt)
        throw Error();
      verified.push(evidence(item, approval));
    }
    return { items, verified, approvals };
  }

  private engine(actions?: Actions, sample?: RunEvidence[]) {
    return new EvolutionService({
      now: () => this.time.now(),
      newId: () => this.time.newId(),
      audit: this.audit,
      history: {
        recent: async (id) => sample ?? (await this.read(id)).verified,
        get: async (id, runId) => (await this.read(id)).verified.find((r) => r.id === runId),
      },
      review: actions?.review ?? (async () => null),
      createCandidate: actions?.createCandidate ?? (async () => 'conflicto'),
    });
  }

  private async page(projectId: string, corr: string): Promise<LearningPage> {
    const { items, approvals, verified } = await this.read(projectId);
    const result = await this.engine(undefined, verified).report(
      projectId,
      corr,
      new AbortController().signal,
    );
    if (!result.ok) throw Error();
    const saved = await this.notes.procedureKeys(projectId);
    const groups = new Map<string, Pattern>();
    for (const { id, taskType } of result.value.verified) {
      const item = items.get(id);
      if (!item || taskType === 'implementacion' || taskType === 'pruebas') continue;
      const key = patternKey(item, taskType);
      if (saved.has(key)) continue;
      const group = groups.get(key) ?? { ...item.summary, taskType, examples: [] as string[] };
      group.examples.push(id);
      groups.set(key, group);
    }
    const patterns = [...groups.entries()]
      .filter(([, g]) => g.examples.length >= 2)
      .map(([key, group]) => ({ ...group, fingerprint: digest([key, traceFor(group, approvals)]) }));
    return {
      verified: result.value.verified.length,
      patterns,
      reviewable: [...items.values()]
        .filter((i) => !approvals.some((a) => a.runId === i.summary.runId))
        .map((i) => i.summary),
    };
  }

  async execute(input: LearningCommand, corr: string): Promise<Result<LearningPage>> {
    const parsed = learningCommand.safeParse(input);
    if (!parsed.success) return fail('E-VALIDATION', 'Revisa la acción de aprendizaje.', corr);
    const cmd = parsed.data;
    const { projectId } = cmd;
    try {
      const page = await this.page(projectId, corr);
      if (cmd.action === 'list') return ok(page);
      const { runId, fingerprint } = cmd;
      const match = (s: { runId: string; fingerprint: string }) =>
        s.runId === runId && s.fingerprint === fingerprint;
      if (cmd.action === 'verify') {
        const item = page.reviewable.find(match);
        if (!item) return stale(corr);
        const accepted = await this.confirm({
          ...cmd,
          message:
            '¿Verificaste que se cumplió el objetivo de texto y apruebas el resultado de esta consulta?',
          detail: [
            taskName[cmd.taskType] + ' · ' + item.mode + ' · ' + item.endedAt,
            ...item.steps,
            'Confirma solo si reconoces la consulta y verificaste personalmente la respuesta. Si requiere pruebas de código, cancela.',
            'Se guardarán tu aprobación y las referencias de los pasos. La respuesta queda fuera de la memoria.',
          ].join('\n'),
        });
        if (!accepted) return denied(corr);
        const { items, approvals } = await this.read(projectId);
        const current = items.get(runId);
        if (!current || !match(current.summary) || approvals.some((a) => a.runId === runId))
          return stale(corr);
        const now = new Date(this.time.now());
        const record = decision.parse({
          projectId,
          id: this.time.newId(),
          runId,
          taskType: cmd.taskType,
          resolvedAt: now.toISOString(),
          fingerprint,
          criterion: 'texto_revisado_sin_pruebas_de_codigo',
        });
        if (record.resolvedAt < current.learning.endedAt || approvals.some((a) => a.id === record.id))
          return stale(corr);
        await this.store.setForProject(
          projectId,
          KEY,
          [record, ...approvals.filter((a) => items.has(a.runId))],
          1,
          'usuaria_ipc',
          now,
        );
      } else {
        const pattern = page.patterns.find(match);
        if (!pattern) return stale(corr);
        const service = this.engine({
          review: async (proposal) => {
            const accepted = await this.confirm({
              action: 'propose',
              projectId,
              runId,
              fingerprint: digest([pattern.fingerprint, proposal]),
              message: '¿Guardar este procedimiento como lección pendiente?',
              detail: [
                taskName[pattern.taskType] + ' · ' + pattern.mode,
                proposal.payload.body,
                'Resultados revisados · ' + pattern.examples.map((id) => id.slice(0, 8)).join(', '),
                'Requerirá otra aprobación para poder elegirlo en una consulta.',
              ].join('\n'),
            });
            return {
              projectId,
              runId,
              id: this.time.newId(),
              evolutionProposalId: proposal.id,
              origin: 'propuesta_evolution',
              resolvedVia: 'ipc_usuaria',
              state: accepted ? 'aprobada' : 'rechazada',
            };
          },
          createCandidate: async (candidate) => {
            const latest = await this.page(projectId, corr);
            if (!latest.patterns.some(match)) return 'conflicto';
            const { items, approvals } = await this.read(projectId);
            const item = items.get(runId);
            const examples = traceFor(pattern, approvals);
            if (!item || digest([patternKey(item, pattern.taskType), examples]) !== fingerprint)
              return 'conflicto';
            const trace: ProcedureTrace = {
              projectId,
              proposalId: candidate.proposalId,
              approvalId: candidate.approvalId,
              key: patternKey(item, pattern.taskType),
              taskType: pattern.taskType,
              confidence: candidate.confidence,
              examples,
            };
            const result = await this.notes.addProcedure(
              trace,
              {
                title: taskName[pattern.taskType] + ' · ' + pattern.mode + ' · ' + runId.slice(0, 8),
                body: candidate.content.body,
                alternatives: '',
                validUntil: null,
                context:
                  pattern.examples.length +
                  ' resultados verificados manualmente. ' +
                  pattern.steps.join(' → '),
              },
              corr,
            );
            return result.ok ? 'creado' : 'conflicto';
          },
        });
        const result = await service.propose({ projectId, runId }, corr, new AbortController().signal);
        if (!result.ok) return result;
        if (result.value === 'rechazada') return denied(corr);
        if (result.value !== 'creado') return stale(corr);
      }
      return ok(await this.page(projectId, corr));
    } catch {
      return fail(
        'E-INTEGRITY',
        'No se pudo confirmar la memoria de resultados. Actualiza la lista antes de repetir.',
        corr,
      );
    }
  }
}
