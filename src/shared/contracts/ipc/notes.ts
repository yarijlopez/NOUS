// IPC v1. Apuntes personales del proyecto, sin facultades de ejecución, promoción ni envío.
import { z } from 'zod';
import { procedureTrace, type LearningPage, type LearningCommand } from './learning';
import type { Result } from '../../kernel/result';

export const NOTES_LIMIT = 50;
export const NOTES_PAGE_SIZE = 6;
export const NOTES_VERSIONS = 12;
const kind = z.enum(['decision', 'leccion']);
const state = z.enum(['pendiente', 'vigente', 'caducada', 'rechazada', 'archivada']);
const action = z.enum(['create', 'revise', 'restore', 'approve', 'reject', 'archive']);
const project = z.strictObject({ projectId: z.uuid() });
const version = z.int().min(1).max(NOTES_VERSIONS);
// Los controles invisibles no se borran silenciosamente al guardar una nota.
const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(s.replaceAll('\n', '').replaceAll('\r', '')))
    .transform((s) => s.replace(/\r\n?/g, '\n').normalize('NFC').trim())
    .pipe(z.string().max(max));
const required = (max: number) => text(max).pipe(z.string().min(1));
const reason = required(200);
const content = z.strictObject({
  title: required(100).refine((s) => !s.includes('\n')),
  body: required(800),
  context: required(400),
  alternatives: text(300),
  validUntil: z.iso.date().nullable(),
});
// Solo el selector de Nueva tarea. El borrador referencia una versión, nunca aporta su texto.
export const noteRefSchema = z.strictObject({ id: z.uuid(), version });
const choice = noteRefSchema.extend({
  kind,
  title: content.shape.title,
  validUntil: content.shape.validUntil,
});
export const noteChoicesSchema = z.array(choice).max(NOTES_LIMIT);
export const consultationNoteSchema = choice.extend({ body: content.shape.body });
export type NoteRef = z.infer<typeof noteRefSchema>;
export type NoteChoice = z.infer<typeof choice>;
export type ConsultationNote = z.infer<typeof consultationNoteSchema>;
export const sourceSchema = z.strictObject({
  id: z.uuid(),
  at: z.iso.datetime(),
  providers: z
    .array(z.enum(['codex', 'claude-code']))
    .min(1)
    .max(2),
});
const target = project.extend({ id: z.uuid(), expectedVersion: version });
export const noteCommandSchema = z.discriminatedUnion('action', [
  project.extend({ action: z.literal('create'), kind, content, consultationId: z.uuid().nullable() }),
  target.extend({ action: z.literal('revise'), content }),
  // Main vuelve a leer la revisión. El renderer no aporta su contenido ni su huella.
  target.extend({ action: z.literal('restore'), sourceVersion: version, reason }),
  target.extend({ action: z.literal('approve'), reason }),
  target.extend({ action: z.literal('reject'), reason }),
  target.extend({ action: z.literal('archive'), reason }),
]);

const revision = z.strictObject({
  version,
  at: z.iso.datetime(),
  by: z.enum(['usuaria', 'evolution']),
  action,
  reason: reason.nullable(),
  // Opcional por compatibilidad con las revisiones anteriores a la restauración.
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  sourceVersion: version.optional(),
  content,
});
export const storedNoteSchema = project.extend({
  id: z.uuid(),
  kind,
  source: sourceSchema.nullable(),
  procedure: procedureTrace.optional(),
  revisions: z.array(revision).min(1).max(NOTES_VERSIONS),
});
export const noteSchema = storedNoteSchema.extend({
  version,
  state,
  // Sugerencia local calculada al consultar. Nunca forma parte del registro persistido.
  review: z.strictObject({ versions: z.array(version).min(2).max(NOTES_VERSIONS) }).optional(),
});
export const notesQuerySchema = project.extend({
  query: text(100).optional(),
  kind: kind.optional(),
  state: z.union([state, z.literal('todas')]).optional(),
  offset: z.int().min(0).max(NOTES_LIMIT).optional(),
});
export const notesPageSchema = z.strictObject({
  notes: z.array(noteSchema).max(NOTES_PAGE_SIZE),
  total: z.int().min(0).max(NOTES_LIMIT),
  sources: z.array(sourceSchema).max(50),
});

export type NoteContent = z.infer<typeof content>;
export type NoteCommand = z.infer<typeof noteCommandSchema>;
export type ProjectNote = z.infer<typeof noteSchema>;
export type NotesQuery = z.infer<typeof notesQuerySchema>;
export type NotesPage = z.infer<typeof notesPageSchema>;
export interface NotesApi {
  learning(input: LearningCommand): Promise<Result<LearningPage>>;
  choices(projectId: string): Promise<Result<NoteChoice[]>>;
  list(input: NotesQuery): Promise<Result<NotesPage>>;
  change(input: NoteCommand): Promise<Result<ProjectNote>>;
}
