// RF-NEXUS-002, 004, 010. Consulta de texto sin sesión de terminal ni operaciones sobre archivos.
import { advisorUsageSchema as usage } from './usage';
import { z } from 'zod';
import { UUID_PATTERN } from '../../kernel/ids';
import { ADVISOR_REVISION, advisorChecks, claudeChecks } from '../../kernel/advisor-checks';
export { advisorChecks, type AdvisorCheck } from '../../kernel/advisor-checks';

export const AdvisorProviderSchema = z.enum(['codex', 'claude-code']);
export type AdvisorProvider = z.infer<typeof AdvisorProviderSchema>;
export const AdvisorTargetSchema = z.strictObject({
  projectId: z.string().regex(UUID_PATTERN),
  provider: AdvisorProviderSchema,
});
export type AdvisorTarget = z.infer<typeof AdvisorTargetSchema>;
export const AdvisorAskSchema = AdvisorTargetSchema.extend({
  prompt: z
    .string()
    .min(1)
    .max(32_000)
    .refine((s) => Boolean(s.trim()) && !s.includes('\0')),
});
export type AdvisorAsk = z.infer<typeof AdvisorAskSchema>;
// RF-CORTEX-015. Marcas de tiempo en milisegundos UTC. Sin datos de cuenta ni saldos monetarios.
export const AdvisorQuotaSchema = z.strictObject({
  checkedAt: z.int().positive().max(8640000000000000),
  windows: z
    .array(
      z.strictObject({
        scope: z.enum(['opus', 'sonnet', 'apps', 'model']).optional(),
        usedPercent: z.number().min(0).max(100),
        durationMins: z.int().positive().max(525960).nullable(),
        resetsAt: z.int().positive().max(8640000000000000).nullable(),
      }),
    )
    .max(12),
  credits: z.enum(['none', 'available', 'enabled', 'unknown']),
  extraUsedPercent: z.number().min(0).max(100).optional(),
  includedPlan: z.boolean().optional(),
  limited: z.boolean(),
});
export type AdvisorQuota = z.infer<typeof AdvisorQuotaSchema>;
const audit = z.strictObject({
  revision: z.literal(ADVISOR_REVISION),
  result: z.enum(['verified', 'missing', 'unsigned', 'invalid', 'case', 'binary']),
  failed: z.enum(claudeChecks).optional(),
});
export const AdvisorStatusSchema = z
  .strictObject({
    provider: AdvisorProviderSchema,
    installed: z.boolean(),
    version: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/)
      .max(40)
      .nullable(),
    authentication: z.enum(['correcta', 'requerida', 'desconocida']),
    available: z.boolean(),
    detail: z.string().max(600),
    isolation: z.enum(['pendiente', 'verificado', 'desconocido']),
    audit: audit.optional(),
    quota: AdvisorQuotaSchema.optional(),
  })
  .refine(
    (s) =>
      !s.audit ||
      (!!s.version &&
        s.isolation === (s.audit.result === 'verified' ? 'verificado' : 'pendiente') &&
        (s.audit.failed === undefined ||
          (s.audit.result === 'case' && advisorChecks(s.provider).includes(s.audit.failed)))),
  )
  .refine(
    (s) =>
      !s.available ||
      (s.installed &&
        !!s.version &&
        s.authentication === 'correcta' &&
        s.isolation === 'verificado' &&
        s.audit?.result === 'verified' &&
        s.quota?.includedPlan === true &&
        !s.quota.limited &&
        s.quota.credits === 'none' &&
        s.quota.windows.some(
          (w) => !w.scope && w.resetsAt !== null && w.resetsAt > (s.quota?.checkedAt ?? 0),
        ) &&
        s.quota.windows.every((w) => w.usedPercent < 100)),
  );
export type AdvisorStatus = z.infer<typeof AdvisorStatusSchema>;
export type AdvisorUsage = z.infer<typeof usage>;
const failure = z.strictObject({
  ok: z.literal(false),
  code: z.enum([
    'E-AUTH',
    'E-CONFIG',
    'E-CANCELLED',
    'E-TIMEOUT',
    'E-PROVIDER',
    'E-RATE',
    'E-NET',
    'E-PROCESS',
    'E-VALIDATION',
  ]),
  message: z.string().min(1).max(600),
});
export type AdvisorFailure = z.infer<typeof failure>;
export const AdvisorReplySchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true), text: z.string().min(1).max(64_000), usage }),
  failure,
]);
export type AdvisorReply = z.infer<typeof AdvisorReplySchema>;

// Solo main genera la identidad y las rutas de arranque del auxiliar. Una instancia por operación.
const Path = z
  .string()
  .min(3)
  .max(4096)
  .regex(/^[a-z]:[\\/]/i)
  .refine((s) => !s.includes('\0'));
const startup = z.strictObject({ v: z.literal(1), exe: Path, environmentRoot: Path, tempDir: Path });
// Intercambio previo a entregar datos. Solo conecta main con su propio utilityProcess.
export const AdvisorProbeSchema = z.strictObject({ v: z.literal(1), type: z.literal('probe') });
export const AdvisorReadySchema = z.strictObject({ v: z.literal(1), type: z.literal('ready') });
export const AdvisorFrameSchema = z.discriminatedUnion('type', [
  startup.extend({ type: z.literal('status'), data: AdvisorTargetSchema }),
  startup.extend({ type: z.literal('login'), data: AdvisorTargetSchema }),
  startup.extend({ type: z.literal('ask'), data: AdvisorAskSchema }),
  z.strictObject({ v: z.literal(1), type: z.literal('cancel') }),
]);
export type AdvisorFrame = z.infer<typeof AdvisorFrameSchema>;
export const AdvisorResultSchema = z.discriminatedUnion('type', [
  z.strictObject({ v: z.literal(1), type: z.literal('status'), data: AdvisorStatusSchema }),
  z.strictObject({ v: z.literal(1), type: z.literal('login'), data: AdvisorStatusSchema }),
  z.strictObject({ v: z.literal(1), type: z.literal('ask'), data: AdvisorReplySchema }),
]);
export type AdvisorResult = z.infer<typeof AdvisorResultSchema>;
