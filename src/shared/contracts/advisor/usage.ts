import { z } from 'zod';
import { validBreakdown } from '../../kernel/token-usage';

const count = z.int().nonnegative();
const breakdown = z
  .strictObject({
    cacheReadTokens: count.nullable(),
    cacheWriteTokens: count.nullable(),
    reasoningTokens: count.nullable(),
  })
  .optional();
const unavailable = z.strictObject({
  measurement: z.literal('no_disponible'),
  inputTokens: z.null(),
  outputTokens: z.null(),
});
const measured = z.strictObject({
  measurement: z.literal('medido'),
  inputTokens: count,
  outputTokens: count,
  breakdown,
});
export const advisorUsageSchema = z.discriminatedUnion('measurement', [
  measured.refine(validBreakdown),
  unavailable,
]);
// El historial y el resumen de Cortex admiten mediciones parciales, incluido el formato sin desglose.
export const usageSchema = measured
  .extend({
    measurement: z.enum(['medido', 'no_disponible']),
    inputTokens: count.nullable(),
    outputTokens: count.nullable(),
  })
  .refine((u) =>
    u.measurement === 'medido'
      ? u.inputTokens !== null || u.outputTokens !== null
      : u.inputTokens === null && u.outputTokens === null && u.breakdown === undefined,
  )
  .refine(validBreakdown);
