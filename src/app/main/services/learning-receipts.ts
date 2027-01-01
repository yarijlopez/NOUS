// RN-012. Proyección estrictamente estructural de consultas de texto, sin instrucciones ni respuestas.
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { planConsultation } from '../../../modules/core/public';
import type { RunEvidence } from '../../../modules/evolution/public';
import type { ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
import { learningTask } from '../../../shared/contracts/ipc/learning';
import { canonicalJson } from '../../../shared/kernel/canonical-json';

type Entry = ConsultationHistory[number];
export const decision = z.strictObject({
  projectId: z.uuid(),
  id: z.uuid(),
  runId: z.uuid(),
  taskType: learningTask,
  resolvedAt: z.iso.datetime({ precision: 3 }),
  criterion: z.literal('texto_revisado_sin_pruebas_de_codigo'),
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
});
export type Decision = z.infer<typeof decision>;
export const digest = (value: unknown) => createHash('sha256').update(canonicalJson(value)).digest('hex');
export const taskName = { analisis: 'Análisis', revision: 'Revisión', documentacion: 'Documentación' };
const phases = {
  independiente: 'ejecucion_independiente',
  intercambio: 'intercambio',
  revision: 'revision',
  sintesis: 'sintesis',
} as const;
const names = {
  independiente: 'Propuesta independiente',
  intercambio: 'Intercambio',
  revision: 'Revisión',
  sintesis: 'Síntesis',
};
const modes = {
  manual: 'Manual',
  automatico: 'Automático',
  comparar: 'Comparar',
  fusion: 'Fusión',
  revision_cruzada: 'Revisión cruzada',
  consejo: 'Consejo',
};

export function receipt(projectId: string, row: Entry, now: number) {
  const { learning, providers, turns, id, at, mode } = row;
  if (
    !learning ||
    (row.projectId !== undefined && row.projectId !== projectId) ||
    !row.ok ||
    row.lifecycle?.state !== 'finalizada' ||
    learning.projectId !== projectId ||
    row.message !== 'Completada' ||
    Date.parse(at) > Date.parse(learning.endedAt) ||
    Date.parse(learning.endedAt) > now ||
    providers.length !== learning.participants.length ||
    turns.length !== learning.steps.length ||
    new Set(providers).size !== providers.length ||
    new Set([...learning.steps, ...learning.participants, id].map((key) => key.toLowerCase())).size !==
      turns.length + providers.length + 1 ||
    !providers.every((p) => turns.some((t) => t.provider === p)) ||
    turns.some((t) => t.status !== 'confirmado' || !providers.includes(t.provider))
  )
    return null;
  const sequence = turns.map(({ phase, provider }) => ({ phase, provider }));
  // Comprobar la secuencia completa contra el plan de Core sin recuperar el contenido de la pregunta.
  const final = turns.at(-1);
  const plan = planConsultation({
    projectId,
    mode,
    providers,
    allowSharing: true,
    question: '',
    ...(mode === 'fusion' && final ? { synthesizer: final.provider } : {}),
  });
  if (!plan.ok) return null;
  const expected = plan.rounds.flat();
  if (
    expected.length !== sequence.length ||
    expected.some((step, i) => step.provider !== sequence[i]?.provider || step.phase !== sequence[i]?.phase)
  )
    return null;
  const fingerprint = digest({ id, at, mode, providers, learning, sequence });
  return {
    summary: {
      runId: id,
      endedAt: learning.endedAt,
      mode: modes[mode],
      fingerprint,
      steps: sequence.map(
        ({ phase, provider }) => names[phase] + ' · ' + (provider === 'codex' ? 'Codex' : 'Claude Code'),
      ),
    },
    sequence,
    mode,
    learning,
    providers,
  };
}
export type Receipt = NonNullable<ReturnType<typeof receipt>>;

export function evidence(item: Receipt, approved: Decision): RunEvidence {
  const { runId, projectId, taskType, id, resolvedAt } = approved;
  return {
    id: runId,
    projectId,
    taskType,
    rowVersion: 1,
    state: 'completada',
    simulated: false,
    endedAt: item.learning.endedAt,
    verifiedAt: resolvedAt,
    verificationStatus: 'superada',
    // La evidencia es la declaración manual de cumplimiento del criterio de texto, nunca una prueba automatizada.
    checks: [{ runId, kind: 'criterios', state: 'superada', artifactSha256: digest(approved) }],
    resultApprovalId: id,
    approval: {
      id,
      projectId,
      runId,
      origin: 'resultado',
      state: 'aprobada',
      resolvedVia: 'ipc_usuaria',
      resolvedAt,
    },
    steps: item.sequence.map(({ provider, phase }, ordinal) => {
      const id = item.learning.steps[ordinal];
      const agentId = item.learning.participants[item.providers.indexOf(provider)];
      if (!id || !agentId) throw Error();
      return {
        id,
        agentId,
        participant: provider,
        runId,
        ordinal,
        state: 'completado',
        kind: phases[phase],
        incidents: [],
      };
    }),
    commit: null,
    files: [],
  };
}
