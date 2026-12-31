import { z } from 'zod';
import { MODES, ModeTemplateRegistry, validateParticipants } from '../domain/modes';

// La lista viene de main, ya filtrada por disponibilidad y aislamiento y ordenada por su política.
// Esta versión del puerto distingue a los participantes por proveedor.
const providerSchema = z.enum(['codex', 'claude-code']);
export type ConsultationProvider = z.infer<typeof providerSchema>;
export const consultationSchema = z.object({
  projectId: z
    .string()
    .min(1)
    .max(256)
    .refine((id) => id.trim() === id),
  mode: z.enum(MODES),
  providers: z.array(providerSchema).readonly(),
  question: z.string().min(1).max(32_000),
  selection: z.string().max(32_000).optional(),
  noteBody: z.string().min(1).max(800).optional(),
  synthesizer: providerSchema.optional(),
  allowSharing: z.boolean().optional(),
  budgetTokens: z.number().int().positive().optional(),
  softBudgetTokens: z.number().int().nonnegative().optional(),
});
export type ConsultationRequest = z.infer<typeof consultationSchema>;
export type ConsultationPhase = 'independiente' | 'intercambio' | 'revision' | 'sintesis';

interface Turn {
  readonly provider: ConsultationProvider;
  readonly phase: ConsultationPhase;
  readonly instruction: string;
}

export type ConsultationPlan =
  { ok: true; rounds: Turn[][]; stepTimeoutMs: number } | { ok: false; code: string; message: string };

const templates = new ModeTemplateRegistry();

export function planConsultation(req: ConsultationRequest): ConsultationPlan {
  const { mode, providers, synthesizer } = req;
  const template = templates.get(mode);
  const problems = validateParticipants(
    template,
    { participants: providers, ...(synthesizer ? { synthesizer } : {}) },
    providers.map((id) => ({ id, enabled: true, simulated: false })),
  );
  const first = providers[0];
  if (
    !first ||
    problems.length ||
    (mode === 'manual' && providers.length !== 1) ||
    (synthesizer && !providers.includes(synthesizer))
  ) {
    return {
      ok: false,
      code: 'E-VALIDATION',
      message: 'Revisa los participantes y el sintetizador del modo elegido.',
    };
  }
  if (['fusion', 'revision_cruzada', 'consejo'].includes(mode) && req.allowSharing !== true) {
    return {
      ok: false,
      code: 'E-POLICY',
      message: 'Confirma antes el intercambio de extractos filtrados entre participantes.',
    };
  }

  const rounds: Turn[][] = [];
  const add = (recipients: readonly ConsultationProvider[], phase: ConsultationPhase, instruction: string) =>
    rounds.push(recipients.map((provider) => ({ provider, phase, instruction })));
  const author = 'Responde a la consulta y explica cómo comprobar tu propuesta sin darla por verificada.';
  // Cada ronda usa exclusivamente las aportaciones de rondas anteriores. No hay delegación ni reintentos.
  switch (mode) {
    case 'automatico':
    case 'manual':
      add([first], 'independiente', author);
      break;
    case 'comparar':
      add(providers, 'independiente', author);
      break;
    case 'fusion':
      add(
        providers,
        'independiente',
        'Presenta una propuesta breve con sus supuestos y evidencia disponible.',
      );
      add(providers, 'intercambio', 'Contrasta las propuestas. Señala discrepancias y cómo comprobarlas.');
      add(
        [synthesizer ?? first],
        'sintesis',
        'Sintetiza las propuestas con atribución, discrepancias sin resolver y comprobaciones pendientes. La usuaria decide.',
      );
      break;
    case 'revision_cruzada':
      add([first], 'independiente', author);
      add(
        providers.slice(1),
        'revision',
        'Revisa al autor. Para cada hallazgo indica gravedad, evidencia y corrección.',
      );
      add(
        [first],
        'sintesis',
        'Corrige tu propuesta según las revisiones. Explica la resolución de cada hallazgo.',
      );
      break;
    case 'consejo':
      rounds.push(
        providers.map((provider, index) => ({
          provider,
          phase: 'independiente',
          instruction:
            index === 0
              ? 'Propón alternativas y evalúa su utilidad y viabilidad.'
              : 'Propón alternativas y evalúa sus riesgos, costes y supuestos.',
        })),
      );
      add(providers, 'intercambio', 'Contrasta las opciones y señala acuerdos y desacuerdos.');
      add(providers, 'revision', 'Revisa la evidencia y las objeciones. Propón un criterio de decisión.');
      add(
        [synthesizer ?? first],
        'sintesis',
        'Modera el consejo. Recomienda una opción con alternativas, desacuerdos y evidencia. La usuaria decide.',
      );
      break;
  }
  return { ok: true, rounds, stepTimeoutMs: template.limits.stepTimeoutMs };
}
