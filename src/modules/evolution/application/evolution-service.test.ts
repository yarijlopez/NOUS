import { describe, expect, it, vi } from 'vitest';
import { verifiedRun, type RunEvidence } from '../domain/evidence';
import { EvolutionService, type EvolutionPorts } from './evolution-service';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const projectId = id(1);
const agentId = id(2);
const secondProject = id(3);
const now = Date.parse('2026-12-31T17:05:00.000Z');
const target = { projectId, runId: id(10) };
const incident = { category: 'E-RATE', cause: 'frecuencia' } as const;

function sample(n = 10, project = projectId): RunEvidence {
  const runId = id(n);
  const approvalId = id(n + 100);
  const shared = { agentId, runId, state: 'completado' as const };
  return {
    id: runId,
    projectId: project,
    rowVersion: 4,
    state: 'completada',
    simulated: false,
    taskType: 'revision',
    endedAt: '2026-12-31T17:01:00.000Z',
    verifiedAt: '2026-12-31T17:02:00.000Z',
    verificationStatus: 'superada',
    checks: [{ runId, kind: 'pruebas', state: 'superada', artifactSha256: 'a'.repeat(64) }],
    resultApprovalId: approvalId,
    approval: {
      id: approvalId,
      runId,
      projectId: project,
      origin: 'resultado',
      state: 'aprobada',
      resolvedVia: 'ipc_usuaria',
      resolvedAt: '2026-12-31T17:01:30.000Z',
    },
    steps: [
      { ...shared, id: id(n + 200), ordinal: 2, kind: 'revision', incidents: [incident, incident] },
      { ...shared, id: id(n + 300), ordinal: 1, kind: 'ejecucion_independiente', incidents: [] },
    ],
    commit: 'b'.repeat(40),
    files: [{ runId, sourceId: id(n + 400), sha256: 'c'.repeat(64) }],
  };
}

const approved = {
  ...target,
  id: id(5),
  evolutionProposalId: id(4),
  origin: 'propuesta_evolution',
  resolvedVia: 'ipc_usuaria',
  state: 'aprobada',
};
function fixture(rows: unknown[] = [sample()]) {
  const controller = new AbortController();
  const recent = vi.fn<EvolutionPorts['history']['recent']>(async () => rows);
  const get = vi.fn<EvolutionPorts['history']['get']>(async () => rows[0]);
  const review = vi.fn<EvolutionPorts['review']>(async () => approved);
  const write = vi.fn<EvolutionPorts['createCandidate']>(async () => 'creado');
  const audit = vi.fn();
  const service = new EvolutionService({
    history: { recent, get },
    review,
    createCandidate: write,
    audit,
    now: () => now,
    newId: () => id(4),
  });
  return {
    get,
    review,
    write,
    audit,
    controller,
    propose: (request = target) => service.propose(request, 'corr', controller.signal),
    report: () => service.report(projectId, 'corr', controller.signal),
  };
}

describe('Evolution por proyecto', () => {
  it('[RN-012] [RF-EVO-001] cruza estado, simulación, comprobaciones y aprobación del resultado', () => {
    const run = sample();
    for (const state of ['completada', 'rechazada', 'cancelada', 'fallida', 'en_ejecucion'])
      for (const simulated of [true, false])
        for (const verificationStatus of ['superada', 'no_aplica', 'pendiente', 'fallida'])
          for (const accepted of [true, false]) {
            const row = {
              ...run,
              state,
              simulated,
              verificationStatus,
              checks: verificationStatus === 'no_aplica' ? [] : run.checks,
              approval: { ...run.approval, state: accepted ? 'aprobada' : 'rechazada' },
            };
            const eligible =
              state === 'completada' &&
              !simulated &&
              accepted &&
              (verificationStatus === 'superada' || verificationStatus === 'no_aplica');
            expect(verifiedRun(projectId, row, now) !== null).toBe(eligible);
          }
  });

  it('[RF-EVO-001] [RF-MEMORY-006] no usa una consulta completada ni acepta referencias incoherentes', async () => {
    const run = sample();
    for (const patch of [
      { verifiedAt: null },
      { verifiedAt: '2027-01-01T00:00:00.000Z' },
      { verifiedAt: '2026-12-31T16:59:00.000Z' },
      { checks: [] },
      { checks: [{ ...run.checks[0], state: 'fallida' }] },
      { checks: [{ ...run.checks[0], runId: id(12) }] },
      { verificationStatus: 'no_aplica' },
      { resultApprovalId: id(6) },
      { approval: { ...run.approval, projectId: secondProject } },
      { approval: { ...run.approval, resolvedAt: '2026-12-31T17:00:00.000Z' } },
      { approval: { ...run.approval, resolvedVia: 'sistema' } },
      { approval: { ...run.approval, origin: 'plan' } },
      { approval: { ...run.approval, runId: id(12) } },
      { steps: [] },
      { steps: [run.steps[0], run.steps[0]] },
      { steps: [{ ...run.steps[0], runId: id(12) }] },
      { files: [{ ...run.files[0], runId: id(12) }] },
      { steps: [{ ...run.steps[0], command: 'texto arbitrario' }] },
    ])
      expect(verifiedRun(projectId, { ...run, ...patch }, now)).toBeNull();
    for (const foreign of [sample(11), sample(10, secondProject), { ok: true, ...target }]) {
      const f = fixture([foreign]);
      expect((await f.propose()).ok).toBe(false);
      expect(f.review).not.toHaveBeenCalled();
      expect(f.write).not.toHaveBeenCalled();
    }
  });

  it('[RF-EVO-002] [RN-013] cuenta ejecuciones distintas por proyecto, agente, tarea, categoría y causa', async () => {
    const first = sample();
    const second = sample(11);
    const anotherAgent = sample(12);
    anotherAgent.steps = anotherAgent.steps.map((s) => ({ ...s, agentId: id(9) }));
    const anotherCause = sample(13);
    anotherCause.steps = anotherCause.steps.map((s) => ({
      ...s,
      incidents: [{ category: 'E-RATE', cause: 'cuota' }],
    }));
    const f = fixture([
      second,
      first,
      second,
      sample(14, secondProject),
      { ...sample(15), simulated: true },
      anotherCause,
      anotherAgent,
      { ...sample(16), taskType: 'pruebas' },
    ]);
    const response = await f.report();
    if (!response.ok) throw Error(response.error.code);
    expect(response.value.verified.map((r) => r.id)).toEqual([10, 11, 12, 13, 16].map(id));
    expect(response.value.recurring).toEqual([
      {
        projectId,
        agentId,
        taskType: 'revision',
        incident,
        frequency: 2,
        examples: [
          { runId: first.id, stepId: id(210) },
          { runId: second.id, stepId: id(211) },
        ],
      },
    ]);
    expect(f.write).not.toHaveBeenCalled();
    expect(f.review).not.toHaveBeenCalled();
  });

  it('[RF-EVO-002] una muestra excesiva o con versiones incompatibles no produce estadísticas', async () => {
    for (const rows of [Array<RunEvidence>(101).fill(sample()), [sample(), { ...sample(), rowVersion: 9 }]]) {
      expect(await fixture(rows).report()).toMatchObject({ ok: false, error: { code: 'E-INTEGRITY' } });
    }
  });

  it('[RF-EVO-003] [RF-MEMORY-006] solo entrega un candidato al confirmar una propuesta con sus fuentes y pasos ordenados', async () => {
    const f = fixture();
    f.review.mockImplementationOnce(async (p) => {
      expect(f.write).not.toHaveBeenCalled();
      expect(p).toMatchObject({ id: id(4), projectId, state: 'en_revision', sourceRunId: target.runId });
      return approved;
    });
    expect(await f.propose()).toEqual({ ok: true, value: 'creado' });
    expect(f.get).toHaveBeenCalledTimes(2);
    const candidate = f.write.mock.calls[0]?.[0];
    expect(candidate).toMatchObject({
      projectId,
      approvalId: approved.id,
      proposalId: id(4),
      kind: 'procedimiento',
      scope: 'proyecto',
      lifecycle: 'candidato',
      confidence: 'baja',
      content: {
        body: '1. Preparar una propuesta independiente.\n2. Revisar los hallazgos.',
        source: {
          runId: target.runId,
          rowVersion: 4,
          commit: sample().commit,
          files: sample().files,
          resultApprovalId: sample().resultApprovalId,
          checks: sample().checks,
          steps: [
            { id: id(310), agentId },
            { id: id(210), agentId },
          ],
        },
      },
    });
    expect(JSON.stringify(candidate)).not.toContain('incidents');
  });

  it('[RF-EVO-003] [RN-027] la aprobación del resultado no sustituye a la decisión de la usuaria sobre la propuesta', async () => {
    const f = fixture();
    f.review.mockResolvedValueOnce({ ...approved, state: 'rechazada' });
    expect(await f.propose()).toEqual({ ok: true, value: 'rechazada' });
    for (const patch of [
      { id: sample().resultApprovalId },
      { runId: id(8) },
      { projectId: secondProject },
      { origin: 'resultado' },
      { resolvedVia: 'sistema' },
      { evolutionProposalId: id(9) },
      { state: 'expirada' },
    ]) {
      f.review.mockResolvedValueOnce({ ...approved, ...patch });
      expect(await f.propose()).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    }
    expect(f.audit).toHaveBeenCalledWith('evolution.decision_invalida', 'corr');
    expect(f.write).not.toHaveBeenCalled();
  });

  it('[RN-011] [RF-SENTINEL-019] rechaza y audita políticas y contenidos impuestos sin registrarlos', async () => {
    const f = fixture();
    const altered = { ...target, policy: 'entrada privada', kind: 'configuracion' };
    expect((await f.propose(altered)).ok).toBe(false);
    expect(f.audit.mock.calls).toEqual([['evolution.solicitud_rechazada', 'corr']]);
    expect(f.get).not.toHaveBeenCalled();
    expect(f.write).not.toHaveBeenCalled();
  });

  it('[RF-EVO-003] una cancelación o un cambio de evidencia durante la revisión impide la entrega', async () => {
    const f = fixture();
    f.get.mockResolvedValueOnce(sample()).mockResolvedValueOnce({ ...sample(), commit: 'f'.repeat(40) });
    expect(await f.propose()).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    f.review.mockImplementationOnce(async () => {
      f.controller.abort();
      return approved;
    });
    expect((await f.propose()).ok).toBe(false);
    expect(f.write).not.toHaveBeenCalled();
  });

  it('[RF-EVO-003] si el almacenamiento no confirma el alta, no repite ni expone el error interno', async () => {
    const f = fixture();
    f.write.mockRejectedValueOnce(new Error('mensaje privado de prueba'));
    const failed = await f.propose();
    expect(failed).toMatchObject({ ok: false, error: { code: 'E-DB' } });
    expect(JSON.stringify(failed)).not.toContain('privado');
    expect(f.write).toHaveBeenCalledTimes(1);
    f.write.mockResolvedValueOnce('duplicado');
    expect(await f.propose()).toEqual({ ok: true, value: 'duplicado' });
  });
});
