import { describe, it, expect, vi } from 'vitest';
import {
  initialBudget,
  loadBudget,
  planEstimate,
  reserveTurn,
  saveBudget,
  settleTurn,
} from './project-budget';
import { previewConsultation, matchesPreview } from './consultations';
import { runConsultation } from '../../../modules/core/public';
import type { BudgetState } from '../../../shared/contracts/ipc/project-budget';
const projectId = 'c6611849-d53c-4fa3-9ef7-bccef0d44eb3';
const day = new Date('2026-12-31T23:59:00Z');
const tomorrow = new Date('2027-01-01T00:00:00Z');
const input = {
  projectId,
  provider: 'codex' as const,
  mode: 'manual' as const,
  question: 'Revisa el resultado',
  selection: '',
  budgetTokens: 16000,
};
const request = { ...input, providers: ['codex' as const] };
const redact = (s: string) => s;
const db = (value: unknown) => ({
  getForProject: vi.fn(async () => [
    { key: 'studio.presupuesto.v1', value, schemaVersion: 1, updatedAt: day },
  ]),
  setForProject: vi.fn(async () => undefined),
});
describe('Presupuesto del proyecto', () => {
  it('[RF-CORTEX-009] corrige el presupuesto de la reserva sin contar dos veces el consumo', () => {
    const s = initialBudget(projectId, day);
    const held = reserveTurn(s, 'codex', 'ABC', day);
    if (!held) throw Error();
    expect(s.codex.pending).toBe(0);
    expect(held.next.codex.pending).toBe(1025);
    const result = settleTurn(
      held,
      'respuesta',
      { measurement: 'medido', inputTokens: 30, outputTokens: 70 },
      true,
    );
    expect(result.state.codex).toEqual({ turns: 1, measured: 100, estimated: 0, pending: 0, overhead: 100 });
    expect(result.exceeded).toBe(false);
    expect(held.next.codex.pending).toBe(1025);
  });
  it('[RF-CORTEX-011] mantiene separadas las medidas parciales, reservas inciertas y estimaciones', () => {
    const s = initialBudget(projectId, day);
    const held = reserveTurn(s, 'claude-code', 'ABC', day);
    if (!held) throw Error();
    const next = settleTurn(
      held,
      'ABCDEF',
      { measurement: 'medido', inputTokens: 62, outputTokens: null },
      false,
    );
    expect(next.state['claude-code']).toEqual({
      turns: 1,
      measured: 62,
      estimated: 2,
      pending: 0,
      overhead: 0,
    });
    expect(next.state.codex.measured).toBe(0);
  });
  it('[RF-CORTEX-009] conserva el consumo tras guardar y reinicia únicamente los contadores en UTC', async () => {
    const s = initialBudget(projectId, day);
    s.policy.daily = 2000;
    const held = reserveTurn(s, 'codex', 'ABC', day);
    if (!held) throw Error();
    const store = db(held.next);
    await saveBudget(store, held.next);
    expect(store.setForProject).toHaveBeenCalledWith(
      projectId,
      'studio.presupuesto.v1',
      held.next,
      1,
      'sistema',
      expect.any(Date),
    );
    expect(await loadBudget(store, projectId, day)).toEqual(held.next);
    expect(reserveTurn(held.next, 'codex', 'ABC', day)).toBeNull();
    expect(reserveTurn(held.next, 'codex', 'ABC', tomorrow)).toBeNull();
    const reset = await loadBudget(store, projectId, tomorrow);
    expect(reset.policy.daily).toBe(2000);
    expect(reset.codex.pending).toBe(0);
    expect(reset.revision).toBe(2);
  });
  it('[RF-MEMORY-002] falla de forma cerrada con proyecto, fecha o contenido incoherentes', async () => {
    const s = initialBudget(projectId, day);
    await expect(loadBudget(db(s), 'otro', day)).rejects.toThrow();
    await expect(loadBudget(db(initialBudget(projectId, tomorrow)), projectId, day)).rejects.toThrow();
    await expect(loadBudget(db({}), projectId, day)).rejects.toThrow();
  });
  it.each(['perTurn', 'daily', 'codex'] as const)(
    '[RF-CORTEX-009] bloquea al superar el límite de %s',
    (key) => {
      const s = initialBudget(projectId, day);
      s.policy[key] = 1024;
      expect(reserveTurn(s, 'codex', 'ABC', day)).toBeNull();
      expect(planEstimate(s, request).blocked).toContain('supera');
    },
  );
  it('[RF-CORTEX-009] el umbral blando avisa y los cambios de versión invalidan la confirmación', () => {
    const s = initialBudget(projectId, day);
    const quote = planEstimate(s, request);
    s.policy.daily = quote.base;
    const p = previewConsultation(input, redact, s);
    expect(p.estimate.warning).toContain('80 %');
    expect(p.estimate.blocked).toBe('');
    expect(matchesPreview(p, redact, s)).toBe(true);
    expect(matchesPreview(p, redact, { ...s, revision: 1 })).toBe(false);
    expect(matchesPreview({ ...p, estimate: { ...p.estimate, base: 0 } }, redact, s)).toBe(false);
  });
  it('[RF-CORTEX-014] contempla el segundo agente y las rondas de síntesis antes de enviar', () => {
    const s: BudgetState = initialBudget(projectId, day);
    s.policy['claude-code'] = 1500;
    const p = previewConsultation({ ...input, mode: 'fusion' }, redact, s);
    expect(p.estimate.base).toBeGreaterThan(5 * 1024);
    expect(p.estimate.blocked).toContain('claude-code');
    expect(planEstimate(s, request).blocked).toBe('');
  });
  it('[RF-CORTEX-009] detiene el plan sin perder el consumo de la respuesta que lo excedió', async () => {
    const usage = { measurement: 'medido' as const, inputTokens: 1000, outputTokens: 2300 };
    const s = initialBudget(projectId, day);
    s.policy.perTurn = 2000;
    const held = reserveTurn(s, 'codex', 'hola', day);
    if (!held) throw Error();
    const { exceeded } = settleTurn(held, 'respuesta', usage, false);
    const ask = vi.fn(async () => ({
      ok: true as const,
      text: 'respuesta',
      usage,
      budgetExceeded: exceeded,
    }));
    const result = await runConsultation(
      { ...request, mode: 'revision_cruzada', allowSharing: true, providers: ['codex', 'claude-code'] },
      { ask, redact },
    );
    expect(ask).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, code: 'E-BUDGET', usage });
    expect(result.steps).toHaveLength(1);
    // En paralelo los dos envíos pueden consumir cuota antes de que llegue el aviso.
    ask.mockClear();
    const concurrent = await runConsultation(
      { ...request, mode: 'comparar', providers: ['codex', 'claude-code'] },
      { ask, redact },
    );
    expect(ask).toHaveBeenCalledTimes(2);
    expect(concurrent).toMatchObject({
      ok: false,
      code: 'E-BUDGET',
      usage: { inputTokens: 2000, outputTokens: 4600 },
    });
    expect(concurrent.steps).toHaveLength(1);
  });
});

it('[RF-CORTEX-011] la segunda llamada bloqueada sin envío no altera la medición de la primera', async () => {
  const usage = { measurement: 'medido' as const, inputTokens: 240, outputTokens: 50 };
  const result = await runConsultation(
    { ...request, mode: 'comparar', providers: ['codex', 'claude-code'] },
    {
      redact,
      ask: async (req) =>
        req.provider === 'codex'
          ? { ok: true, text: 'Informe', usage }
          : { ok: false, notSent: true, code: 'E-BUDGET', message: 'Límite' },
    },
  );
  expect(result).toMatchObject({ ok: false, code: 'E-BUDGET', usage });
  expect(result.estimatedTokens).toBe(result.steps[0]?.estimatedTokens);
});
it('[RF-CORTEX-009] avisa al alcanzar el umbral real sin exceder el límite', () => {
  const s = initialBudget(projectId, day);
  s.policy.daily = 2000;
  const held = reserveTurn(s, 'codex', 'ABC', day);
  if (!held) throw Error();
  const v = settleTurn(
    held,
    'respuesta',
    { measurement: 'medido', inputTokens: 100, outputTokens: 1500 },
    false,
  );
  expect(v).toMatchObject({ warning: true, exceeded: false });
});
