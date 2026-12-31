// RF-CORTEX-015, RN-033. Proyección de GetAccountRateLimitsResponse de App Server 0.174.0.
import { z } from 'zod';
import { AdvisorQuotaSchema, type AdvisorQuota } from '../../../../shared/contracts/advisor/v1';

// Solo planes con asignación incluida identificable. La etiqueta Business genérica
// no diferencia puestos por uso. Una asignación no garantiza que quede cuota.
const included = new Set(['free', 'go', 'plus', 'pro', 'prolite', 'promax', 'self_serve_business_prolite']);
const metered = new Set(['self_serve_business_usage_based', 'enterprise_cbp_usage_based']);
export function codexPlan(value: unknown) {
  if (value == null) return undefined;
  return typeof value === 'string' && (included.has(value) || metered.has(value)) ? value : 'unknown';
}
const response = z.object({
  rateLimits: z.unknown().optional(),
  rateLimitsByLimitId: z.object({ codex: z.unknown().optional() }).nullish(),
});
const snapshot = z.object({
  limitId: z.literal('codex').nullish(),
  normalModelSlug: z.null().optional(),
  planType: z.unknown().optional(),
  primary: z.unknown().optional(),
  secondary: z.unknown().optional(),
  credits: z.unknown().optional(),
  rateLimitReachedType: z.unknown().optional(),
  spendControlReached: z.unknown().optional(),
  individualLimit: z.unknown().optional(),
});
const period = z.object({
  usedPercent: z.number().min(0),
  windowDurationMins: z.int().positive().max(525960).nullable().catch(null),
  // El proveedor utiliza segundos Unix. Rechazar milisegundos recibidos por error.
  resetsAt: z.int().positive().max(253402300799).nullable().catch(null),
});
const creditFlags = z.object({ hasCredits: z.boolean(), unlimited: z.boolean() });
const individualLimit = z.object({ remainingPercent: z.number().max(100) }).nullish();

export function parseCodexQuota(
  data: unknown,
  checkedAt: number,
  accountPlan?: string,
): AdvisorQuota | undefined {
  const result = response.safeParse(data);
  if (!result.success) return undefined;
  const { rateLimits, rateLimitsByLimitId } = result.data;
  // No completar un bucket ausente con el de otro modelo ni mezclar ventanas entre vistas.
  const selected = snapshot.safeParse(rateLimitsByLimitId == null ? rateLimits : rateLimitsByLimitId.codex);
  if (!selected.success) return undefined;
  const source = selected.data;
  const windows: AdvisorQuota['windows'] = [];
  const individual = individualLimit.safeParse(source.individualLimit);
  const reached =
    typeof source.rateLimitReachedType === 'string' && source.rateLimitReachedType.trim() !== '';
  let limited =
    source.spendControlReached === true ||
    reached ||
    (individual.data != null && individual.data.remainingPercent <= 0);
  let incomplete =
    !individual.success ||
    (source.spendControlReached != null && typeof source.spendControlReached !== 'boolean') ||
    (source.rateLimitReachedType != null && !reached);
  for (const raw of [source.primary, source.secondary]) {
    if (raw == null) continue;
    const parsed = period.safeParse(raw);
    if (!parsed.success) {
      incomplete = true;
      continue;
    }
    const { usedPercent, windowDurationMins, resetsAt } = parsed.data;
    limited ||= usedPercent >= 100;
    if (usedPercent <= 100)
      windows.push({
        usedPercent,
        durationMins: windowDurationMins,
        resetsAt: resetsAt === null ? null : resetsAt * 1000,
      });
  }
  // Los créditos de reinicio no son saldo. Tampoco se extrapola saldo de campos ausentes.
  const flags = creditFlags.safeParse(source.credits);
  let credits: AdvisorQuota['credits'] = 'unknown';
  if (flags.success) {
    if (flags.data.hasCredits) credits = 'available';
    else if (!flags.data.unlimited) credits = 'none';
  }
  if (!limited && !windows.length && credits === 'unknown') return undefined;
  const bucketPlan = codexPlan(source.planType);
  const plan = bucketPlan ?? accountPlan;
  const quota: AdvisorQuota = { checkedAt, windows, credits, limited };
  if (plan && !incomplete && (!bucketPlan || !accountPlan || bucketPlan === accountPlan)) {
    if (included.has(plan)) quota.includedPlan = true;
    if (metered.has(plan)) quota.includedPlan = false;
  }
  return AdvisorQuotaSchema.safeParse(quota).data;
}
