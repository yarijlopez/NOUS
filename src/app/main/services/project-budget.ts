// RF-CORTEX-009/011/014. Libro por proyecto y día UTC independiente de la ventana de historial.
import type { SettingsRepository } from '../../../modules/memory/public';
import {
  estimateTokens,
  ESTIMATED_REPLY_TOKENS,
  normalizeUsage,
  type TokenUsage,
} from '../../../modules/cortex/public';
import {
  type ConsultationProvider,
  type ConsultationRequest,
  planConsultation,
} from '../../../modules/core/public';
import { assemblePrompt, MAX_PROMPT_CHARS } from '../../../modules/cortex/public';
import {
  budgetSchema,
  type BudgetState,
  type PlanEstimate,
} from '../../../shared/contracts/ipc/project-budget';
type Provider = ConsultationProvider;
type Store = Pick<SettingsRepository, 'getForProject' | 'setForProject'>;
export const budgetKey = 'studio.presupuesto.v1';
const empty = () => ({ measured: 0, estimated: 0, pending: 0, overhead: 0, turns: 0 });
const count = (s: BudgetState, p: Provider) => s[p].measured + s[p].estimated + s[p].pending;
const total = (s: BudgetState) => count(s, 'codex') + count(s, 'claude-code');
const day = (now: Date) => now.toISOString().slice(0, 10);
export function initialBudget(projectId: string, now = new Date()): BudgetState {
  return {
    projectId,
    date: day(now),
    revision: 0,
    policy: { daily: null, codex: null, 'claude-code': null, perTurn: null, warningPercent: 80 },
    codex: empty(),
    'claude-code': empty(),
  };
}
export async function loadBudget(db: Store, id: string, now = new Date()): Promise<BudgetState> {
  const [row] = await db.getForProject(id, [budgetKey]);
  if (!row) return initialBudget(id, now);
  if (row.key !== budgetKey || row.schemaVersion !== 1) throw Error('Versión del presupuesto incompatible.');
  const state = budgetSchema.parse(row.value);
  if (state.projectId !== id || state.date > day(now)) throw new Error('Presupuesto incoherente.');
  if (state.date === day(now)) return state;
  return { ...initialBudget(id, now), policy: state.policy, revision: state.revision + 1 };
}
export async function saveBudget(db: Store, next: BudgetState, actor: 'usuaria_ipc' | 'sistema' = 'sistema') {
  const state = budgetSchema.parse(next);
  await db.setForProject(state.projectId, budgetKey, state, 1, actor, new Date());
}
export function planEstimate(s: BudgetState, request: ConsultationRequest): PlanEstimate {
  const plan = planConsultation(request);
  const remaining = s.policy.daily === null ? null : Math.max(0, s.policy.daily - total(s));
  const quote = { date: s.date, revision: s.revision, base: 0, remaining, warning: '', blocked: '' };
  if (!plan.ok) return { ...quote, blocked: plan.message };
  const required = { codex: 0, 'claude-code': 0 };
  function check(limit: number | null, projected: number, scope: string) {
    if (limit === null) return;
    if (projected > limit && !quote.blocked)
      quote.blocked =
        'El plan supera el límite de ' +
        scope +
        '. Reduce la selección, cambia de modo o revisa el presupuesto.';
    else if (projected * 100 >= s.policy.warningPercent * limit && !quote.warning)
      quote.warning =
        'El plan alcanza al menos el ' + s.policy.warningPercent + ' % del límite de ' + scope + '.';
  }
  for (const turn of plan.rounds.flat()) {
    const prompt = assemblePrompt({
      question: request.question,
      selection: request.selection ?? '',
      noteBody: request.noteBody ?? '',
      instruction: turn.instruction,
      contributions: [],
    });
    if (prompt.length > MAX_PROMPT_CHARS) quote.blocked = 'Reduce la selección antes de enviar.';
    const n = estimateTokens(prompt) + ESTIMATED_REPLY_TOKENS;
    quote.base += n;
    required[turn.provider] += n;
    check(s.policy.perTurn, n, 'un turno');
  }
  check(request.budgetTokens ?? null, quote.base, 'la consulta');
  check(s.policy.daily, total(s) + quote.base, 'hoy');
  for (const provider of request.providers)
    check(s.policy[provider], count(s, provider) + required[provider], provider);
  return quote;
}
// Una reserva pendiente persiste si se interrumpe el proceso o falta la respuesta.
// El día de un turno es el del envío. Al cambiar de fecha se solicita una vista previa nueva.
export function reserveTurn(s: BudgetState, provider: Provider, prompt: string, now = new Date()) {
  const input = estimateTokens(prompt);
  const held = input + ESTIMATED_REPLY_TOKENS;
  const limit = s.policy[provider];
  if (
    day(now) !== s.date ||
    (limit !== null && count(s, provider) + held > limit) ||
    (s.policy.daily !== null && total(s) + held > s.policy.daily) ||
    (s.policy.perTurn !== null && held > s.policy.perTurn)
  )
    return null;
  const next = structuredClone(s);
  next.revision++;
  next[provider].pending += held;
  next[provider].turns++;
  return { next, held, input, provider };
}
export function settleTurn(
  reservation: NonNullable<ReturnType<typeof reserveTurn>>,
  text: string,
  reported: TokenUsage,
  auxiliary: boolean,
) {
  const { next, held, input, provider } = reservation;
  const s = structuredClone(next);
  const usage = normalizeUsage(reported);
  const measured = (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0);
  const estimated =
    (usage.inputTokens === null ? input : 0) + (usage.outputTokens === null ? estimateTokens(text) : 0);
  const actual = measured + estimated;
  const row = s[provider];
  row.pending -= held;
  row.measured += measured;
  row.estimated += estimated;
  if (auxiliary) row.overhead += actual;
  s.revision++;
  const cap = s.policy[provider];
  const exceeded =
    (s.policy.perTurn !== null && actual > s.policy.perTurn) ||
    (s.policy.daily !== null && total(s) > s.policy.daily) ||
    (cap !== null && count(s, provider) > cap);
  const reaches = (limit: number | null, value: number) =>
    limit !== null && value * 100 >= limit * s.policy.warningPercent;
  const warning =
    reaches(s.policy.perTurn, actual) ||
    reaches(s.policy.daily, total(s)) ||
    reaches(cap, count(s, provider));
  return { state: s, exceeded, warning };
}
