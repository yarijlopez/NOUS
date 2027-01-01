import { usageSchema as usage } from '../advisor/usage';
import { estimateSchema } from './project-budget';
import { consultationNoteSchema, noteRefSchema } from './notes';
import { z } from 'zod';
import { AdvisorProviderSchema, type AdvisorProvider, type AdvisorStatus } from '../advisor/v1';
interface IssuedToken {
  token: string;
  expiresAt: number;
}
import type { Result } from '../../kernel/result';
export type { AdvisorProvider, AdvisorStatus };

const mode = z.enum(['manual', 'automatico', 'comparar', 'fusion', 'revision_cruzada', 'consejo']);
const query = z.strictObject({
  projectId: z.uuid(),
  provider: AdvisorProviderSchema,
  mode,
  budgetTokens: z.int().min(256).max(256000),
  question: z.string().trim().min(1).max(4000),
  selection: z.string().max(20000),
});
const singleSource = (v: { selection: string; note?: unknown }) => !v.note || v.selection === '';
export const draftSchema = query.extend({ note: noteRefSchema.optional() }).refine(singleSource);
export type Draft = z.infer<typeof draftSchema>;
export const previewSchema = query
  .extend({
    note: consultationNoteSchema.optional(),
    providers: z.array(AdvisorProviderSchema).min(1).max(2),
    sharing: z.boolean(),
    calls: z.int().min(1).max(7),
    estimate: estimateSchema,
    estimatedInput: z.int().nonnegative(),
    redacted: z.boolean(),
    omittedLines: z.int().min(0).max(20000),
  })
  .refine(singleSource);
export type Preview = z.infer<typeof previewSchema>;
export const closeInterruptedSchema = z.strictObject({ projectId: z.uuid(), id: z.uuid() });
const summary = z.strictObject({
  ok: z.boolean(),
  message: z.string().max(800),
  estimatedTokens: z.int().nonnegative(),
  usage,
});
export const replySchema = summary.extend({
  steps: z
    .array(
      z.strictObject({
        provider: AdvisorProviderSchema,
        phase: z.enum(['independiente', 'intercambio', 'revision', 'sintesis']),
        text: z.string().max(80000),
        usage,
        estimatedTokens: z.int().nonnegative(),
        durationMs: z.int().nonnegative().nullable(),
      }),
    )
    .max(12),
});
export const historySchema = z
  .array(
    summary.extend({
      id: z.uuid(),
      projectId: z.uuid().optional(),
      at: z.iso.datetime(),
      mode,
      note: noteRefSchema.optional(),
      // Opcionales para las primeras consultas v1. No contienen texto del envío ni permisos.
      budgetTokens: query.shape.budgetTokens.optional(),
      lifecycle: z
        .discriminatedUnion('state', [
          z.strictObject({ state: z.literal('activa') }),
          z.strictObject({ state: z.literal('finalizada') }),
          z.strictObject({
            state: z.literal('interrumpida'),
            detectedAt: z.iso.datetime(),
            closedAt: z.iso.datetime().optional(),
          }),
        ])
        .optional(),
      turns: z
        .array(
          z.strictObject({
            provider: AdvisorProviderSchema,
            phase: z.enum(['independiente', 'intercambio', 'revision', 'sintesis']),
            status: z.enum(['pendiente', 'confirmado', 'incierto']),
            inputChars: z.int().nonnegative(),
            reservedTokens: z.int().positive().optional(),
            estimatedTokens: z.int().nonnegative().optional(),
            usage,
          }),
        )
        .max(7),
      providers: z.array(AdvisorProviderSchema).max(2),
      // Solo main genera este cierre para consultas reales completas. Los historiales anteriores siguen siendo legibles.
      learning: z
        .strictObject({
          source: z.literal('advisor'),
          projectId: z.uuid(),
          endedAt: z.iso.datetime({ precision: 3 }),
          participants: z.array(z.uuid()).min(1).max(2),
          steps: z.array(z.uuid()).min(1).max(7),
        })
        .optional(),
    }),
  )
  .max(50);
export type Reply = z.infer<typeof replySchema>;
export type ConsultationHistory = z.infer<typeof historySchema>;
export interface ConsultationApi {
  status(projectId: string, provider: AdvisorProvider): Promise<Result<AdvisorStatus>>;
  login(projectId: string, provider: AdvisorProvider): Promise<Result<AdvisorStatus>>;
  cancelLogin(projectId: string, provider: AdvisorProvider): Promise<Result<boolean>>;
  preview(draft: Draft): Promise<Result<Preview>>;
  confirm(preview: Preview): Promise<Result<IssuedToken>>;
  submit(preview: Preview, token: string): Promise<Result<Reply>>;
  cancel(projectId: string, provider?: AdvisorProvider): Promise<Result<boolean>>;
  history(projectId: string): Promise<Result<ConsultationHistory>>;
  closeInterrupted(projectId: string, id: string): Promise<Result<boolean>>;
}
