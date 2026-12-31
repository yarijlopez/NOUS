// RF-PROJ-010 · La solicitud de integrar exige otra aprobación después del respaldo.
import { z } from 'zod';
import type { Result } from '../../kernel/result';

export const patchLimits = { chars: 100_000, files: 40, hunks: 160, lines: 4000, width: 4096 };
const text = z.string().min(1).max(patchLimits.chars);
const id = z.int().min(1).max(patchLimits.hunks);
const count = z.int().min(0).max(patchLimits.lines);
const position = z.int().min(0).max(99_999_999);
const input = z.strictObject({ projectId: z.uuid(), text });
const reference = z.strictObject({
  id: z.uuid(),
  worktree: z.literal(true).optional(),
  head: z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/),
});
export const patchInputSchema = input
  .extend({ verifyHead: z.boolean().optional(), verifyWorktree: z.boolean().optional() })
  .refine((data) => !data.verifyWorktree || data.verifyHead === true);
export const patchSelectionSchema = input.extend({
  reference: reference.optional(),
  selected: z
    .array(id)
    .min(1)
    .max(patchLimits.hunks)
    .refine((ids) => new Set(ids).size === ids.length),
});
const hunk = z.strictObject({
  id,
  oldStart: position,
  oldCount: count,
  newStart: position,
  newCount: count,
  label: z.string().max(patchLimits.width),
  lines: z
    .array(
      z
        .string()
        .min(1)
        .max(patchLimits.width)
        .regex(/^[ +-]/u),
    )
    .min(1)
    .max(patchLimits.lines),
});
const file = z.strictObject({
  oldBlob: z
    .string()
    .regex(/^[0-9a-f]{4,64}$/)
    .optional(),
  path: z.string().min(1).max(240),
  hunks: z.array(hunk).min(1).max(patchLimits.hunks),
});
export const patchPreviewSchema = z.strictObject({
  reference: reference.optional(),
  files: z.array(file).min(1).max(patchLimits.files),
});
export const patchExportSchema = z.strictObject({ text });
export type PatchInput = z.infer<typeof patchInputSchema>;
export type PatchSelection = z.infer<typeof patchSelectionSchema>;
export type PatchPreview = z.infer<typeof patchPreviewSchema>;
export type PatchFile = z.infer<typeof file>;
export type PatchHunk = z.infer<typeof hunk>;
export type PatchExport = z.infer<typeof patchExportSchema>;

const hash = z.string().regex(/^[0-9a-f]{64}$/);
export const patchCopyInput = patchSelectionSchema.extend({
  reference: reference.extend({ worktree: z.literal(true) }),
  applyToProject: z.literal(true).optional(),
});
export const copyPermission = z.strictObject({
  token: z.string().min(16).max(200),
  seal: hash,
});
export const patchCopyOrder = copyPermission.extend({ input: patchCopyInput });
export const applicationState = z.strictObject({
  status: z.enum(['registrada', 'previa', 'aplicada', 'parcial', 'conflicto']),
  files: z
    .array(
      z.strictObject({
        path: file.shape.path,
        state: z.enum(['previa', 'aplicada', 'conflicto']),
      }),
    )
    .max(8),
});
export type ApplicationState = z.infer<typeof applicationState>;
export const patchCopyManifest = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  head: reference.shape.head,
  diff: hash,
  files: z
    .array(
      z.strictObject({
        path: file.shape.path,
        selected: patchSelectionSchema.shape.selected,
        before: hash,
        after: hash,
      }),
    )
    .min(1)
    .max(8),
});
export const patchCopyReceipt = patchCopyManifest.extend({
  status: z.enum(['ausente', 'parcial', 'alterada', 'verificada']),
  application: applicationState.optional(),
  missing: z.array(z.string().min(1).max(32)).max(18),
  changed: z.array(z.string().min(1).max(32)).max(18),
});
export const patchCopyLast = z.strictObject({
  id: z.uuid(),
  application: applicationState.optional(),
  status: z.enum(['registrada', 'ausente', 'parcial', 'alterada', 'verificada']),
});
export type PatchCopyLast = z.infer<typeof patchCopyLast>;
export type PatchCopyInput = z.infer<typeof patchCopyInput>;
export type PatchCopyManifest = z.infer<typeof patchCopyManifest>;
export type PatchCopyReceipt = z.infer<typeof patchCopyReceipt>;
export type CopyPermission = z.infer<typeof copyPermission>;
export type CopyAuthorization = Result<CopyPermission>;

export interface PatchReviewApi {
  preview(input: PatchInput): Promise<Result<PatchPreview>>;
  exportSelection(input: PatchSelection): Promise<Result<PatchExport>>;
  applyCopy(input: PatchCopyInput): Promise<Result<PatchCopyReceipt>>;
  latestCopy(projectId: string): Promise<Result<PatchCopyLast | null>>;
  checkCopy(projectId: string): Promise<Result<PatchCopyReceipt>>;
}
