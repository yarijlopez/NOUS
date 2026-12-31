import {
  assemblePrompt,
  ConsultationBudget,
  ESTIMATED_REPLY_TOKENS,
  estimateTokens,
  MAX_PROMPT_CHARS,
  normalizeUsage,
  plainOutput,
  UNKNOWN_USAGE,
  type TokenUsage,
} from '../../cortex/public';
import {
  consultationSchema,
  planConsultation,
  type ConsultationPhase,
  type ConsultationProvider,
  type ConsultationRequest,
} from './advisor-plan';

export type ConsultationUsage = TokenUsage;

export interface ConsultationStep {
  readonly provider: ConsultationProvider;
  readonly phase: ConsultationPhase;
  readonly text: string;
  readonly usage: ConsultationUsage;
  readonly estimatedTokens: number;
  readonly durationMs: number | null;
}

interface Summary {
  readonly steps: ConsultationStep[];
  readonly usage: ConsultationUsage;
  readonly estimatedTokens: number;
}

export type ConsultationResult = Summary &
  ({ ok: true; text: string } | { ok: false; code: string; message: string });

export interface ConsultationDeps {
  // Solo un puerto de texto sin herramientas. El aislamiento efectivo lo verifica el adaptador.
  ask(
    request: { projectId: string; provider: ConsultationProvider; prompt: string },
    signal?: AbortSignal,
    phase?: ConsultationPhase,
  ): Promise<
    | { ok: true; text: string; usage: ConsultationUsage; budgetExceeded?: boolean }
    | { ok: false; code: string; message: string; notSent?: boolean }
  >;
  redact(text: string): string;
  monotonicMs?(): number;
  participantSignal?(provider: ConsultationProvider): AbortSignal | undefined;
  onBudgetWarning?(estimated: number, limit: number): void;
}

/**
 * RF-MODE-003 a 008. Consulta puntual, sin historial implícito. Se comprueba el presupuesto
 * antes de cada llamada y con los datos finales. Una llamada en vuelo puede superar la estimación.
 * Solo Comparar inicia en paralelo la ronda independiente ya presupuestada.
 */
export async function runConsultation(
  request: ConsultationRequest,
  deps: ConsultationDeps,
  signal?: AbortSignal,
): Promise<ConsultationResult> {
  const steps: ConsultationStep[] = [];
  const validated = consultationSchema.safeParse(request);
  const budget = new ConsultationBudget(validated.data?.budgetTokens);
  const summary = (): Summary => ({ steps, usage: budget.usage, estimatedTokens: budget.estimatedTokens });
  const fail = (code: string, message: string): Extract<ConsultationResult, { ok: false }> => ({
    ok: false,
    code,
    message,
    ...summary(),
  });
  const cancelled = () => fail('E-CANCELLED', 'Consulta cancelada.');
  const timeout = () => fail('E-TIMEOUT', 'La consulta superó el tiempo disponible.');
  const overBudget = () =>
    fail(
      'E-BUDGET',
      'Consulta detenida por el presupuesto de tokens. Revisa el consumo y el límite antes de continuar.',
    );
  const tooLarge = () =>
    fail('E-VALIDATION', 'El contexto supera los 32 000 caracteres. Reduce la pregunta o la selección.');
  if (signal?.aborted) return cancelled();
  if (!validated.success || (validated.data.softBudgetTokens ?? 0) > budget.limit)
    return fail('E-VALIDATION', 'Revisa el proyecto, el modo, la pregunta y los límites de la consulta.');
  const req = validated.data;
  const plan = planConsultation(req);
  if (!plan.ok) return fail(plan.code, plan.message);

  // Limpiar controles antes de redactar evita que un código de color oculte parte de un secreto.
  const sanitize = (text: string) => deps.redact(plainOutput(text));
  let warned = false;
  const check = (estimate: number) => {
    if (!budget.canStart(estimate)) return false;
    const projected = budget.charged + estimate;
    if (!warned && req.softBudgetTokens !== undefined && projected >= req.softBudgetTokens) {
      warned = true;
      deps.onBudgetWarning?.(projected, budget.limit);
    }
    return true;
  };

  try {
    const question = sanitize(req.question);
    if (!question.trim()) return fail('E-VALIDATION', 'Escribe una pregunta.');
    const selection = sanitize(req.selection ?? '');
    const noteBody = sanitize(req.noteBody ?? '');
    if (req.noteBody && noteBody !== req.noteBody)
      return fail('E-POLICY', 'Revisa el contenido de la nota antes de compartirla.');
    const promptFor = (instruction: string, contributions: ConsultationStep[]) =>
      assemblePrompt({ instruction, question, selection, noteBody, contributions });

    // Antes de consumir cuota se reserva el coste base del plan. El tamaño de las aportaciones
    // solo se conoce en su ronda, cuando se vuelve a comprobar el coste de cada envío completo.
    let baseEstimate = 0;
    for (const turn of plan.rounds.flat()) {
      const prompt = promptFor(turn.instruction, []);
      if (prompt.length > MAX_PROMPT_CHARS) return tooLarge();
      baseEstimate += estimateTokens(prompt) + ESTIMATED_REPLY_TOKENS;
    }
    if (!check(baseEstimate)) return overBudget();

    const group = new AbortController();
    type Turn = (typeof plan.rounds)[number][number];
    type Problem = Extract<ConsultationResult, { ok: false }>;
    type Outcome = { step?: ConsultationStep; error?: Problem };
    const invoke = async (
      { provider, phase, instruction }: Turn,
      previous: ConsultationStep[],
    ): Promise<Outcome> => {
      if (signal?.aborted || group.signal.aborted) return { error: cancelled() };
      const prompt = promptFor(instruction, previous);
      if (prompt.length > MAX_PROMPT_CHARS) return { error: tooLarge() };
      if (!check(estimateTokens(prompt) + ESTIMATED_REPLY_TOKENS)) return { error: overBudget() };
      if (signal?.aborted) return { error: cancelled() };
      const deadline = AbortSignal.timeout(plan.stepTimeoutMs);
      const participant = req.mode === 'comparar' ? deps.participantSignal?.(provider) : undefined;
      if (participant?.aborted) return { error: cancelled() };
      const turnSignal = AbortSignal.any([
        group.signal,
        deadline,
        ...(signal ? [signal] : []),
        ...(participant ? [participant] : []),
      ]);
      const input = { projectId: req.projectId, provider, prompt };
      const started = deps.monotonicMs?.();
      let reply: Awaited<ReturnType<ConsultationDeps['ask']>>;
      try {
        reply = await deps.ask(input, turnSignal, phase);
      } catch {
        reply = { ok: false, code: 'E-PROVIDER', message: 'No se recibió una respuesta del agente.' };
      }
      if (!reply.ok) {
        if (!reply.notSent) budget.record(prompt, '', UNKNOWN_USAGE);
        if (reply.code === 'E-PROCESS') {
          group.abort();
          return {
            error: fail('E-PROCESS', 'No se confirmó el cierre del árbol de procesos del proveedor.'),
          };
        }
        if (reply.code === 'E-BUDGET') {
          group.abort();
          return { error: overBudget() };
        }
        if (signal?.aborted || group.signal.aborted || participant?.aborted) return { error: cancelled() };
        if (deadline.aborted) return { error: timeout() };
        const code = /^E-[A-Z-]{1,32}$/.test(reply.code) ? reply.code : 'E-PROVIDER';
        return {
          error: fail(code, sanitize(reply.message).slice(0, 512) || 'No se pudo completar la consulta.'),
        };
      }
      const elapsed = started !== undefined && deps.monotonicMs ? deps.monotonicMs() - started : null;
      const durationMs =
        elapsed !== null && elapsed >= 0 && Number.isSafeInteger(Math.round(elapsed))
          ? Math.round(elapsed)
          : null;
      const usage = normalizeUsage(reply.usage);
      const estimatedTokens = budget.record(prompt, reply.text, usage);
      const exceeded = reply.budgetExceeded || !check(0);
      if (signal?.aborted || group.signal.aborted) return { error: cancelled() };
      if (exceeded) group.abort();
      if (participant?.aborted) return { error: exceeded ? overBudget() : cancelled() };
      if (deadline.aborted) return { error: exceeded ? overBudget() : timeout() };
      const text = sanitize(reply.text);
      if (!text.trim())
        return {
          error: exceeded ? overBudget() : fail('E-PROVIDER', 'El agente devolvió una respuesta vacía.'),
        };
      const step = { provider, phase, text, usage, estimatedTokens, durationMs };
      return exceeded ? { step, error: overBudget() } : { step };
    };
    for (const round of plan.rounds) {
      const previous = steps.slice();
      if (req.mode === 'comparar') {
        // Esperar a todos, incluso si un puerto falla. El historial y el presupuesto no se
        // cierran mientras quede una reserva por liquidar. No se comparten resultados.
        const results = await Promise.allSettled(round.map((turn) => invoke(turn, previous)));
        const problems: Problem[] = [];
        for (const result of results) {
          if (result.status === 'rejected') {
            problems.push(fail('E-POLICY', 'No se pudo preparar la consulta de forma segura.'));
            continue;
          }
          if (result.value.step) steps.push(result.value.step);
          if (result.value.error) problems.push(result.value.error);
        }
        const fatal =
          problems.find((p) => p.code === 'E-PROCESS') ?? problems.find((p) => p.code === 'E-BUDGET');
        if (fatal) return fail(fatal.code, fatal.message);
        if (signal?.aborted) return cancelled();
        const problem = problems[0];
        if (problem?.code === 'E-CANCELLED' && steps.length)
          return fail('E-CANCELLED', 'Un participante se canceló. Puedes revisar la respuesta disponible.');
        if (problem) return fail(problem.code, problem.message);
      } else {
        for (const turn of round) {
          const { step, error } = await invoke(turn, previous);
          if (step) steps.push(step);
          if (error) return fail(error.code, error.message);
        }
      }
    }
    const last = steps.at(-1);
    if (!last) return fail('E-PROVIDER', 'La consulta no produjo respuestas.');
    const text =
      req.mode === 'comparar'
        ? steps.map((step) => step.provider + '\n' + step.text).join('\n\n')
        : last.text;
    return { ok: true, text, ...summary() };
  } catch {
    // No propagar errores del filtro o datos no validados al renderer.
    return fail('E-POLICY', 'No se pudo preparar la consulta de forma segura.');
  }
}
