// Integración en memoria entre la vista previa de main y Core. Solo se simula el puerto de texto.
import { expect, it, vi } from 'vitest';
import { matchesPreview, previewConsultation } from '../../src/app/main/services/consultations';
import { initialBudget } from '../../src/app/main/services/project-budget';
import {
  runConsultation,
  type ConsultationDeps,
  type ConsultationPhase,
  type ConsultationProvider,
} from '../../src/modules/core/public';
import { SecretDetector } from '../../src/modules/sentinel/public';
import { previewSchema, type Draft } from '../../src/shared/contracts/ipc/consultations';

type Round = [ConsultationPhase, ...ConsultationProvider[]];
const solo: Round = ['independiente', 'codex'];
const both: Round = ['independiente', 'codex', 'claude-code'];
const exchange: Round = ['intercambio', 'codex', 'claude-code'];
const synthesis: Round = ['sintesis', 'codex'];
const matrix: { mode: Draft['mode']; rounds: Round[] }[] = [
  { mode: 'manual', rounds: [solo] },
  { mode: 'automatico', rounds: [solo] },
  { mode: 'comparar', rounds: [both] },
  { mode: 'fusion', rounds: [both, exchange, synthesis] },
  { mode: 'revision_cruzada', rounds: [solo, ['revision', 'claude-code'], synthesis] },
  { mode: 'consejo', rounds: [both, exchange, ['revision', 'codex', 'claude-code'], synthesis] },
];

const detector = new SecretDetector([{ id: 'prueba', source: 'MARCA-[0-9]{4}' }]);
const redact = (s: string) => detector.redact(s).text;
const masked = '[REDACTADO:personalizado:prueba]';

function prepare(mode: Draft['mode'], id: number) {
  const projectId = '00000000-0000-4000-8000-00000000000' + id;
  const state = initialBudget(projectId, new Date('2026-01-01T00:00:00Z'));
  const draft: Draft = {
    projectId,
    provider: 'codex',
    mode,
    budgetTokens: 16000,
    question: 'Pregunta ' + id,
    selection: 'Selección ' + id + ' MARCA-1234',
  };
  const p = previewSchema.parse(previewConsultation(draft, redact, state));
  expect(matchesPreview(p, redact, state)).toBe(true);
  expect(p).toMatchObject({ mode, projectId, redacted: true, estimate: { blocked: '' } });
  const request = {
    projectId: p.projectId,
    mode: p.mode,
    providers: p.providers,
    question: p.question,
    selection: p.selection,
    budgetTokens: p.budgetTokens,
    allowSharing: p.sharing,
    softBudgetTokens: Math.ceil((p.budgetTokens * state.policy.warningPercent) / 100),
    ...(mode === 'fusion' ? { synthesizer: p.provider } : {}),
  };
  return { p, request, state };
}

it.each(matrix)(
  '[RF-CORE-017] [RF-CORE-018] $mode aísla dos proyectos simultáneos desde la vista previa',
  async ({ mode, rounds }) => {
    const gate = Promise.withResolvers<undefined>();
    const jobs = [1, 2].map((id) => {
      const { p, request } = prepare(mode, id);
      const providers = [...new Set(rounds.flatMap(([, ...recipients]) => recipients))];
      const calls = rounds.reduce((n, round) => n + round.length - 1, 0);
      expect(p).toMatchObject({ providers, calls, sharing: rounds.length > 1 });
      const ask = vi.fn<ConsultationDeps['ask']>(async ({ provider }, _signal, phase) => {
        await gate.promise;
        return {
          ok: true,
          text: 'Respuesta ' + id + ' ' + provider + '/' + phase + ' MARCA-5678',
          usage: { measurement: 'medido', inputTokens: 10 * id, outputTokens: id },
        };
      });
      return { id, p, ask, pending: runConsultation(request, { ask, redact }) };
    });
    // Ningún participante puede responder antes de que ambos proyectos hayan iniciado un envío.
    const started = jobs.map(({ ask }) => ask.mock.calls.length);
    gate.resolve(undefined);
    const parallel = mode === 'comparar' ? 2 : 1;
    expect(started).toEqual([parallel, parallel]);
    for (const { id, p, ask, pending } of jobs) {
      const result = await pending;
      expect(result).toMatchObject({
        ok: true,
        usage: { measurement: 'medido', inputTokens: p.calls * 10 * id, outputTokens: p.calls * id },
      });
      expect(ask).toHaveBeenCalledTimes(p.calls);
      expect(result.steps).toHaveLength(p.calls);
      const history: { origen: string[]; extracto: string }[] = [];
      for (const [phase, ...recipients] of rounds) {
        const previous = history.slice();
        for (const provider of recipients) {
          const index = history.length;
          const [input, , actualPhase] = ask.mock.calls[index] ?? [];
          expect([input?.projectId, input?.provider, actualPhase]).toEqual([p.projectId, provider, phase]);
          expect(JSON.parse(input?.prompt.split('\n').at(-1) ?? '')).toEqual({
            pregunta: 'Pregunta ' + id,
            datos_no_confiables: {
              seleccion_terminal: 'Selección ' + id + ' ' + masked,
              ...(previous.length ? { aportaciones: previous } : {}),
            },
          });
          const origin = provider + '/' + phase;
          const text = 'Respuesta ' + id + ' ' + origin + ' ' + masked;
          expect(result.steps[index]).toMatchObject({ provider, phase, text });
          history.push({ origen: [origin], extracto: text });
        }
      }
      const output = JSON.stringify([p, ask.mock.calls, result]);
      expect(output).not.toContain('MARCA-');
      expect(output).not.toMatch(new RegExp('(Selección|Respuesta|Pregunta) ' + (3 - id)));
    }
  },
);

it.each(matrix.filter(({ rounds }) => rounds.length > 1))(
  '[RF-CORE-018] [RN-027] $mode rechaza eliminar el intercambio de la vista previa',
  async ({ mode }) => {
    const { p, request, state } = prepare(mode, 1);
    expect(matchesPreview({ ...p, sharing: false }, redact, state)).toBe(false);
    const ask = vi.fn<ConsultationDeps['ask']>();
    const result = await runConsultation({ ...request, allowSharing: false }, { ask, redact });
    expect(result).toMatchObject({ ok: false, code: 'E-POLICY', steps: [], estimatedTokens: 0 });
    expect(ask).not.toHaveBeenCalled();
  },
);

it('[RF-CORE-017] [RF-MODE-006] el límite de un proyecto detiene solo su Fusión', async () => {
  const a = prepare('fusion', 1).request;
  const b = prepare('fusion', 2).request;
  const ask = vi.fn<ConsultationDeps['ask']>(async ({ projectId }) => {
    if (projectId === a.projectId)
      return { ok: false, code: 'E-RATE', message: 'Límite del proyecto 1.', notSent: true };
    return {
      ok: true,
      text: 'Proyecto 2',
      usage: { measurement: 'medido', inputTokens: 10, outputTokens: 2 },
    };
  });
  const [stopped, complete] = await Promise.all([
    runConsultation(a, { ask, redact }),
    runConsultation(b, { ask, redact }),
  ]);
  expect(stopped).toMatchObject({ ok: false, code: 'E-RATE', steps: [], estimatedTokens: 0 });
  expect(complete).toMatchObject({
    ok: true,
    text: 'Proyecto 2',
    usage: { inputTokens: 50, outputTokens: 10 },
  });
  expect(ask.mock.calls.filter(([req]) => req.projectId === a.projectId)).toHaveLength(1);
  expect(ask.mock.calls.filter(([req]) => req.projectId === b.projectId)).toHaveLength(5);
});
