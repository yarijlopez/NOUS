// RF-EVO-001/003. Ninguna orden admite el texto, la decisión ni los pasos de una ejecución.
import { z } from 'zod';

const id = z.uuid();
const date = z.iso.datetime({ precision: 3 });
const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const learningTask = z.enum(['analisis', 'revision', 'documentacion']);
const target = z.strictObject({ projectId: id, runId: id, fingerprint: digest });
export const learningCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list'), projectId: id }),
  target.extend({ action: z.literal('verify'), taskType: learningTask }),
  target.extend({ action: z.literal('propose') }),
]);
const summary = z.strictObject({
  runId: id,
  fingerprint: digest,
  endedAt: date,
  mode: z.string().min(1).max(32),
  steps: z.array(z.string().min(1).max(100)).min(1).max(7),
});
export const learningPage = z.strictObject({
  verified: z.int().min(0).max(50),
  reviewable: z.array(summary).max(50),
  patterns: z
    .array(
      summary.extend({
        taskType: learningTask,
        examples: z.array(id).min(2).max(50),
      }),
    )
    .max(25),
});
// El vínculo con los resultados aprobados permanece aunque roten las consultas más antiguas.
export const procedureTrace = z.strictObject({
  projectId: id,
  proposalId: id,
  approvalId: id,
  key: digest,
  taskType: learningTask,
  confidence: z.literal('baja'),
  examples: z
    .array(
      z.strictObject({
        runId: id,
        approvalId: id,
        approvedAt: date,
        fingerprint: digest,
      }),
    )
    .min(2)
    .max(50),
});
export type ProcedureTrace = z.infer<typeof procedureTrace>;
export type LearningCommand = z.infer<typeof learningCommand>;
export type LearningPage = z.infer<typeof learningPage>;
