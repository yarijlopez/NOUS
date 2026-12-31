// RF-CORTEX-015. Respuesta experimental get_usage de Claude Code 2.1.358.
// Se descartan identificadores, importes, historial y cualquier texto de la cuenta.
import { z } from 'zod';
import { AdvisorQuotaSchema, type AdvisorQuota } from '../../../../shared/contracts/advisor/v1';

const percent = z.number().min(0).max(100);
const meter = z.object({
  utilization: percent.nullable(),
  utilization_precise: percent.nullish(),
  resets_at: z.iso.datetime({ offset: true }).nullable(),
});
const response = z.object({
  subscription_type: z.string().nullable(),
  rate_limits_available: z.literal(true),
  rate_limits: z.object({
    five_hour: meter.nullish(),
    seven_day: meter.nullish(),
    seven_day_oauth_apps: meter.nullish(),
    seven_day_opus: meter.nullish(),
    seven_day_sonnet: meter.nullish(),
    model_scoped: z
      .array(meter.extend({ display_name: z.string().optional() }))
      .max(7)
      .nullish(),
    extra_usage: z.object({ is_enabled: z.boolean(), utilization: percent.nullish() }).nullish(),
  }),
});

export function parseClaudeQuota(raw: unknown, now = Date.now()): AdvisorQuota | undefined {
  const data = response.safeParse(raw);
  if (!data.success) return;
  const { rate_limits: limits, subscription_type: plan } = data.data;
  const extra = limits.extra_usage;
  const windows: AdvisorQuota['windows'] = [];
  let limited = false;
  let partial = false;
  function add(
    row: z.infer<typeof meter> | null | undefined,
    durationMins: number,
    scope?: AdvisorQuota['windows'][number]['scope'],
  ) {
    if (!row) return;
    // utilization es el campo autoritativo para el agotamiento, incluso si se redondea antes.
    if (row.utilization === null) {
      partial = true;
      return;
    }
    if (row.utilization >= 100) limited = true;
    // No interpretar como ventana aún sin iniciar un cero decimal contradictorio.
    if (row.utilization > 0 && row.utilization_precise === 0) partial = true;
    windows.push({
      durationMins,
      usedPercent:
        row.utilization === 100 || row.utilization_precise === 0
          ? row.utilization
          : (row.utilization_precise ?? row.utilization),
      resetsAt: row.resets_at ? Date.parse(row.resets_at) : null,
      ...(scope ? { scope } : {}),
    });
  }
  add(limits.five_hour, 300);
  add(limits.seven_day, 10080);
  add(limits.seven_day_oauth_apps, 10080, 'apps');
  add(limits.seven_day_opus, 10080, 'opus');
  add(limits.seven_day_sonnet, 10080, 'sonnet');
  for (const row of limits.model_scoped ?? []) {
    const model = row.display_name ?? '';
    const scope = /\bopus\b/i.test(model) ? 'opus' : /\bsonnet\b/i.test(model) ? 'sonnet' : 'model';
    add(row, 10080, scope);
  }
  return AdvisorQuotaSchema.safeParse({
    checkedAt: now,
    windows,
    limited,
    includedPlan:
      !partial &&
      !!plan &&
      ['pro', 'max', 'ultra'].includes(plan) &&
      !!limits.five_hour &&
      !!limits.seven_day,
    credits: extra ? (extra.is_enabled ? 'enabled' : 'none') : 'unknown',
    ...(extra?.is_enabled && extra.utilization != null ? { extraUsedPercent: extra.utilization } : {}),
  }).data;
}
