// RF-MEMORY-002/003/006 a 009. Notas manuales de Studio, no conocimiento generado
// por Evolution (RN-012, INV-50). El vínculo con una consulta solo documenta el contexto.
// Alcance temporal: settings por proyecto, sin búsqueda nativa ni historial de archivos.
// No sustituye VersioningService, la verificación de ejecuciones ni el catálogo de Memory.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { SettingsRepository } from '../../../modules/memory/public';
import type { SecretDetector } from '../../../modules/sentinel/public';
import {
  NOTES_LIMIT,
  NOTES_PAGE_SIZE,
  NOTES_VERSIONS,
  noteCommandSchema,
  notesQuerySchema,
  storedNoteSchema,
  sourceSchema,
  type NoteCommand,
  type ProjectNote,
  type NotesPage,
  type NotesQuery,
} from '../../../shared/contracts/ipc/notes';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { Clock, IdGenerator } from '../../../shared/kernel/ids';

const KEY = 'studio.notas.v1';
const HISTORY = 'studio.consultas.v1';
type Stored = z.infer<typeof storedNoteSchema>;
type Revision = Stored['revisions'][number];
type Source = z.infer<typeof sourceSchema>;
type Store = Pick<SettingsRepository, 'getForProject' | 'setForProject'>;
const records = z.array(storedNoteSchema).max(NOTES_LIMIT);
const references = z.array(sourceSchema.extend({ ok: z.boolean() }).strip()).max(50);
const normalize = (s: string) =>
  s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
function current(note: Stored) {
  const head = note.revisions.at(-1);
  if (!head) throw new DamagedRecord();
  return head;
}

function allowed(before: Revision['action'] | undefined, next: Revision['action']) {
  if (!before) return next === 'create';
  if (before === 'archive') return false;
  if (next === 'archive') return true;
  if (before === 'reject') return false;
  if (next === 'revise') return true;
  return (before === 'create' || before === 'revise') && (next === 'approve' || next === 'reject');
}
function consistent(note: Stored) {
  return note.revisions.every((rev, i) => {
    const prev = note.revisions[i - 1];
    if (rev.version !== i + 1 || !allowed(prev?.action, rev.action)) return false;
    if (rev.action === 'create' || rev.action === 'revise') return rev.reason === null;
    return !!rev.reason && !!prev && JSON.stringify(rev.content) === JSON.stringify(prev.content);
  });
}
function view(note: Stored, today: string): ProjectNote {
  const { action, content, version } = current(note);
  const expired = content.validUntil !== null && content.validUntil < today;
  const state =
    action === 'archive'
      ? 'archivada'
      : action === 'reject'
        ? 'rechazada'
        : expired
          ? 'caducada'
          : action === 'approve'
            ? 'vigente'
            : 'pendiente';
  return { ...note, state, version };
}

class DamagedRecord extends Error {}
function failure(e: unknown, correlation: string) {
  return e instanceof DamagedRecord
    ? fail<never>(
        'E-INTEGRITY',
        'No se pudieron verificar los apuntes de este proyecto. No se modificaron.',
        correlation,
      )
    : fail<never>('E-DB', 'No se pudo acceder a la memoria del proyecto. Actualiza la lista.', correlation);
}

export class ProjectNotesService {
  readonly #writing = new Set<string>();
  constructor(
    private readonly settings: Store,
    private readonly detector: Pick<SecretDetector, 'redact'>,
    private readonly time: Clock & IdGenerator = { now: Date.now, newId: randomUUID },
  ) {}

  // Se comprueba cada campo por separado, antes de escapar el JSON, incluidos los motivos.
  private unsafe(note: Stored) {
    return note.revisions.some((rev) =>
      [rev.reason, ...Object.values(rev.content)].some(
        (s) => s !== null && this.detector.redact(s).findings.length !== 0,
      ),
    );
  }

  private async load(projectId: string, includeSources: boolean) {
    const rows = await this.settings.getForProject(projectId, includeSources ? [KEY, HISTORY] : [KEY]);
    const row = rows.find((r) => r.key === KEY);
    const parsed = records.safeParse(row ? row.value : []);
    if (
      (row && row.schemaVersion !== 1) ||
      !parsed.success ||
      new Set(parsed.data.map((n) => n.id)).size !== parsed.data.length ||
      parsed.data.some((n) => n.projectId !== projectId || !consistent(n) || this.unsafe(n))
    )
      throw new DamagedRecord();
    // Se valida y proyecta una referencia mínima. No se guarda la salida del agente ni la pregunta.
    const history = includeSources && rows.find((r) => r.key === HISTORY);
    const sources: Source[] = [];
    if (history && history.schemaVersion === 1) {
      const data = references.safeParse(history.value);
      if (data.success)
        for (const { id, at, providers, ok } of data.data) {
          if (ok) sources.push({ id, at, providers });
        }
    }
    return { notes: parsed.data, sources };
  }

  /** El valor por defecto excluye pendientes, caducadas, rechazadas y archivadas. */
  async list(input: NotesQuery, correlation: string): Promise<Result<NotesPage>> {
    const parsed = notesQuerySchema.safeParse(input);
    if (!parsed.success)
      return fail('E-VALIDATION', 'Revisa el proyecto y los filtros de búsqueda.', correlation);
    const { projectId, kind, query = '', state = 'vigente', offset = 0 } = parsed.data;
    try {
      const { notes, sources } = await this.load(projectId, true);
      const today = new Date(this.time.now()).toISOString().slice(0, 10);
      const terms = normalize(query).split(' ');
      const matches = notes
        .map((note) => view(note, today))
        .filter((note) => {
          if ((kind && note.kind !== kind) || (state !== 'todas' && note.state !== state)) return false;
          const { title, context, body, alternatives } = current(note).content;
          const text = normalize([title, context, body, alternatives].join(' '));
          return terms.every((word) => text.includes(word));
        })
        .sort((a, b) => current(b).at.localeCompare(current(a).at) || a.id.localeCompare(b.id));
      return ok({ notes: matches.slice(offset, offset + NOTES_PAGE_SIZE), total: matches.length, sources });
    } catch (e) {
      return failure(e, correlation);
    }
  }

  // La composición serializa también el cambio de proyecto (ProjectGate en main).
  async change(input: NoteCommand, correlation: string): Promise<Result<ProjectNote>> {
    const parsed = noteCommandSchema.safeParse(input);
    if (!parsed.success)
      return fail('E-VALIDATION', 'Revisa los campos, sus límites y la fecha.', correlation);
    const command = parsed.data;
    const { action, projectId } = command;
    const conflict = () =>
      fail<never>(
        'E-CONFLICT',
        'La nota cambió o la acción ya no está disponible. Actualiza la lista.',
        correlation,
      );
    if (this.#writing.has(projectId)) return conflict();
    this.#writing.add(projectId);
    try {
      const { notes, sources } = await this.load(projectId, action === 'create' && !!command.consultationId);
      const now = new Date(this.time.now());
      const at = now.toISOString();
      const today = at.slice(0, 10);
      let note: Stored;
      if (action === 'create') {
        if (notes.length >= NOTES_LIMIT)
          return fail('E-RESOURCE', 'Se alcanzó el límite de 50 notas por proyecto.', correlation);
        const source = sources.find((s) => s.id === command.consultationId) ?? null;
        if (command.consultationId !== null && !source)
          return fail('E-VALIDATION', 'Selecciona una consulta completada de este proyecto.', correlation);
        note = { id: this.time.newId(), projectId, kind: command.kind, source, revisions: [] };
        if (notes.some((n) => n.id === note.id)) return conflict();
      } else {
        const existing = notes.find((n) => n.id === command.id);
        if (!existing || current(existing).version !== command.expectedVersion) return conflict();
        note = existing;
      }
      const before = note.revisions.at(-1);
      if (!allowed(before?.action, action)) return conflict();
      const version = note.revisions.length + 1;
      // Se reserva espacio para la revisión humana y una última versión de archivo.
      if (version > NOTES_VERSIONS || (action === 'revise' && version > NOTES_VERSIONS - 2))
        return fail('E-RESOURCE', 'Límite de revisiones alcanzado. Puedes archivar esta nota.', correlation);
      const content = 'content' in command ? command.content : before?.content;
      if (!content) return conflict();
      if (action !== 'archive' && action !== 'reject' && content.validUntil && content.validUntil < today)
        return fail('E-VALIDATION', 'La vigencia terminó. Elige una fecha actual o futura.', correlation);
      if (action === 'create' || action === 'revise') {
        if (
          notes.some(
            (n) =>
              n.id !== note.id &&
              n.kind === note.kind &&
              !['archive', 'reject'].includes(current(n).action) &&
              normalize(current(n).content.title) === normalize(content.title),
          )
        )
          return fail(
            'E-CONFLICT',
            'Ya existe una nota de este tipo con ese título. Revisa su versión.',
            correlation,
          );
      }
      const revision: Revision = {
        version,
        at,
        action,
        content,
        by: 'usuaria',
        reason: 'reason' in command ? command.reason : null,
      };
      const next = storedNoteSchema.parse({ ...note, revisions: [...note.revisions, revision] });
      if (this.unsafe(next))
        return fail('E-POLICY', 'Retira los posibles secretos antes de guardar la nota.', correlation);
      await this.settings.setForProject(
        projectId,
        KEY,
        [next, ...notes.filter((n) => n.id !== next.id)],
        1,
        'usuaria_ipc',
        now,
      );
      return ok(view(next, today));
    } catch (e) {
      return failure(e, correlation);
    } finally {
      this.#writing.delete(projectId);
    }
  }
}
