import { z } from 'zod';
import type { Result } from '../../kernel/result';
const limit = z.int().min(256).max(100000000).nullable();
const count = z.int().nonnegative();
export const policySchema = z.strictObject({
  daily: limit,
  codex: limit,
  'claude-code': limit,
  perTurn: limit,
  warningPercent: z.int().min(1).max(100),
});
const totals = z.strictObject({
  measured: count,
  estimated: count,
  pending: count,
  overhead: count,
  turns: count,
});
export const budgetSchema = z.strictObject({
  projectId: z.uuid(),
  date: z.iso.date(),
  revision: count,
  policy: policySchema,
  codex: totals,
  'claude-code': totals,
});
export const budgetChangeSchema = budgetSchema.pick({
  projectId: true,
  date: true,
  revision: true,
  policy: true,
});
export const estimateSchema = z.strictObject({
  date: z.iso.date(),
  revision: count,
  base: count,
  remaining: count.nullable(),
  warning: z.string().max(240),
  blocked: z.string().max(240),
});
export type BudgetState = z.infer<typeof budgetSchema>;
export type BudgetChange = z.infer<typeof budgetChangeSchema>;
export type PlanEstimate = z.infer<typeof estimateSchema>;
export interface BudgetApi {
  get(projectId: string): Promise<Result<BudgetState>>;
  set(change: BudgetChange): Promise<Result<BudgetState>>;
}
