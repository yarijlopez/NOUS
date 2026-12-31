// RF-EVO-001/003. Solo se aceptan referencias. El historial y la decisión se
// consultan por puertos independientes de main, sin confiar en el llamador.
import { z } from 'zod';
import type { Clock, IdGenerator } from '../../../shared/kernel/ids';
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import { verifiedRun, type RunEvidence } from '../domain/evidence';
import { procedure, summarize } from '../domain/learning';

const LIMIT = 100;
const id = z.uuid().toLowerCase();
const target = z.strictObject({ projectId: id, runId: id });
const resolution = target.extend({
  id,
  evolutionProposalId: id,
  origin: z.literal('propuesta_evolution'),
  resolvedVia: z.literal('ipc_usuaria'),
  state: z.enum(['aprobada', 'rechazada']),
});
export type LearningReport = ReturnType<typeof summarize>;
export interface ProcedureProposal {
  readonly id: string;
  readonly projectId: string;
  readonly sourceRunId: string;
  readonly state: 'en_revision';
  readonly kind: 'procedimiento';
  readonly payload: ReturnType<typeof procedure>;
}
export interface ProcedureCandidate {
  readonly projectId: string;
  readonly proposalId: string;
  readonly approvalId: string;
  readonly kind: 'procedimiento';
  readonly scope: 'proyecto';
  readonly lifecycle: 'candidato';
  readonly confidence: 'baja';
  readonly content: ReturnType<typeof procedure>;
}
export interface EvolutionPorts extends Clock, IdGenerator {
  readonly history: {
    recent(projectId: string, limit: number, signal: AbortSignal): Promise<unknown>;
    get(projectId: string, runId: string, signal: AbortSignal): Promise<unknown>;
  };
  /** El adaptador de main registra la propuesta y resuelve mediante aprobación
   * de la usuaria vinculada al contenido. Conserva el motivo de un rechazo. */
  review(proposal: ProcedureProposal, signal: AbortSignal): Promise<unknown>;
  /** Una transacción comprueba la decisión y la versión de origen al escribir,
   * con unicidad por proyecto, ejecución y tipo. Nunca activa el procedimiento. */
  createCandidate(
    candidate: ProcedureCandidate,
    signal: AbortSignal,
  ): Promise<'creado' | 'duplicado' | 'conflicto'>;
  audit(event: 'evolution.solicitud_rechazada' | 'evolution.decision_invalida', correlation: string): void;
}

export class EvolutionService {
  constructor(private readonly ports: EvolutionPorts) {}

  async report(projectId: string, correlation: string, signal: AbortSignal): Promise<Result<LearningReport>> {
    const project = id.safeParse(projectId);
    if (!project.success) return fail('E-VALIDATION', 'Revisa el identificador del proyecto.', correlation);
    try {
      signal.throwIfAborted();
      const rows = await this.ports.history.recent(project.data, LIMIT, signal);
      signal.throwIfAborted();
      if (!Array.isArray(rows) || rows.length > LIMIT)
        return fail('E-INTEGRITY', 'No se pudo validar la muestra de ejecuciones.', correlation);
      const runs = new Map<string, RunEvidence>();
      const now = this.ports.now();
      for (const row of rows) {
        const run = verifiedRun(project.data, row, now);
        if (!run) continue;
        const prior = runs.get(run.id);
        if (prior && canonicalJson(prior) !== canonicalJson(run))
          return fail('E-INTEGRITY', 'Hay dos versiones de la misma ejecución.', correlation);
        runs.set(run.id, run);
      }
      const ordered = [...runs.values()].sort(
        (a, b) => b.verifiedAt.localeCompare(a.verifiedAt) || a.id.localeCompare(b.id),
      );
      return ok(summarize(project.data, ordered));
    } catch {
      return signal.aborted
        ? fail('E-CONFLICT', 'Se interrumpió la consulta de ejecuciones.', correlation)
        : fail('E-DB', 'No se pudo obtener el historial verificado.', correlation);
    }
  }

  async propose(
    input: z.infer<typeof target>,
    correlation: string,
    signal: AbortSignal,
  ): Promise<Result<'creado' | 'duplicado' | 'rechazada'>> {
    const request = target.safeParse(input);
    if (!request.success) {
      this.ports.audit('evolution.solicitud_rechazada', correlation);
      return fail('E-VALIDATION', 'Elige una ejecución del proyecto.', correlation);
    }
    const { projectId, runId } = request.data;
    const read = async () => {
      const row = await this.ports.history.get(projectId, runId, signal);
      const run = verifiedRun(projectId, row, this.ports.now());
      return run?.id === runId ? run : null;
    };
    const stale = () => fail('E-CONFLICT', 'La ejecución cambió o no está verificada.', correlation);
    try {
      signal.throwIfAborted();
      const source = await read();
      if (!source) return stale();
      const proposalId = id.parse(this.ports.newId());
      const proposal: ProcedureProposal = {
        id: proposalId,
        projectId,
        sourceRunId: runId,
        state: 'en_revision',
        kind: 'procedimiento',
        payload: procedure(source),
      };
      signal.throwIfAborted();
      const decision = resolution.safeParse(await this.ports.review(structuredClone(proposal), signal));
      if (
        !decision.success ||
        decision.data.projectId !== projectId ||
        decision.data.runId !== runId ||
        decision.data.evolutionProposalId !== proposalId ||
        decision.data.id === source.resultApprovalId
      ) {
        this.ports.audit('evolution.decision_invalida', correlation);
        return fail('E-POLICY', 'Falta una decisión válida para esta propuesta.', correlation);
      }
      if (decision.data.state === 'rechazada') return ok('rechazada');
      signal.throwIfAborted();
      const current = await read();
      if (!current || canonicalJson(current) !== canonicalJson(source)) return stale();
      signal.throwIfAborted();
      const result = await this.ports.createCandidate(
        {
          projectId,
          proposalId,
          approvalId: decision.data.id,
          scope: 'proyecto',
          kind: 'procedimiento',
          lifecycle: 'candidato',
          confidence: 'baja',
          content: proposal.payload,
        },
        signal,
      );
      return result === 'creado' || result === 'duplicado' ? ok(result) : stale();
    } catch {
      return signal.aborted
        ? fail('E-CONFLICT', 'Se interrumpió la revisión. Comprueba el estado de la propuesta.', correlation)
        : fail(
            'E-DB',
            'No se pudo confirmar la propuesta. Consulta su estado antes de repetir.',
            correlation,
          );
    }
  }
}
