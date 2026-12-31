import type { RunEvidence } from './evidence';

type Step = RunEvidence['steps'][number];
const tasks: Record<RunEvidence['taskType'], string> = {
  analisis: 'Análisis',
  implementacion: 'Implementación',
  revision: 'Revisión',
  pruebas: 'Pruebas',
  documentacion: 'Documentación',
};
const labels: Record<Step['kind'], string> = {
  enrutamiento: 'Seleccionar a los participantes',
  ejecucion_independiente: 'Preparar una propuesta independiente',
  intercambio: 'Contrastar las propuestas',
  revision: 'Revisar los hallazgos',
  ronda: 'Recoger las objeciones de la ronda',
  sintesis: 'Sintetizar las conclusiones',
  verificacion: 'Comprobar el resultado',
};

export function procedure(run: RunEvidence) {
  return {
    title: tasks[run.taskType] + ' · Procedimiento observado',
    body: run.steps
      .map((s, index) => {
        const participant =
          s.participant === undefined ? '' : s.participant === 'codex' ? 'Codex · ' : 'Claude Code · ';
        return String(index + 1) + '. ' + participant + labels[s.kind] + '.';
      })
      .join('\n'),
    source: {
      projectId: run.projectId,
      runId: run.id,
      rowVersion: run.rowVersion,
      resultApprovalId: run.resultApprovalId,
      approvedAt: run.approval.resolvedAt,
      verifiedBy: 'ejecucion_verificada' as const,
      verifiedAt: run.verifiedAt,
      verificationStatus: run.verificationStatus,
      checks: run.checks,
      commit: run.commit,
      files: run.files,
      steps: run.steps.map(({ id, agentId, kind }) => ({ id, agentId, kind })),
    },
  };
}

interface Pattern {
  projectId: string;
  taskType: RunEvidence['taskType'];
  agentId: string;
  incident: Step['incidents'][number];
  frequency: number;
  examples: { runId: string; stepId: string }[];
}

// RF-EVO-002. Una ejecución cuenta una vez por patrón aunque haya varios
// reintentos. El informe se deriva del historial y no alimenta el enrutamiento.
export function summarize(projectId: string, runs: RunEvidence[]) {
  const groups = new Map<string, Pattern>();
  for (const run of runs) {
    const seen = new Set<string>();
    for (const step of run.steps) {
      for (const incident of step.incidents) {
        const { agentId } = step;
        const { taskType } = run;
        const key = JSON.stringify([taskType, agentId, incident.category, incident.cause]);
        if (seen.has(key)) continue;
        seen.add(key);
        const pattern: Pattern = groups.get(key) ?? {
          projectId,
          taskType,
          agentId,
          incident,
          frequency: 0,
          examples: [],
        };
        pattern.frequency++;
        pattern.examples.push({ runId: run.id, stepId: step.id });
        groups.set(key, pattern);
      }
    }
  }
  return {
    projectId,
    verified: runs.map(({ id, verifiedAt, taskType }) => ({ id, verifiedAt, taskType })),
    recurring: [...groups.values()].filter((p) => p.frequency >= 2).sort((a, b) => b.frequency - a.frequency),
  };
}
