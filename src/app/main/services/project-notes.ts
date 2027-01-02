// RF-MEMORY-002/003/006 a 010. El vínculo manual con una consulta solo documenta el contexto.
// Solo el puerto interno de Evolution puede acreditar un procedimiento observado.
// Alcance temporal: settings por proyecto, sin búsqueda nativa ni historial de archivos.
// No sustituye VersioningService, la verificación de ejecuciones ni el catálogo de Memory.
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { SettingsRepository } from '../../../modules/memory/public';
import type { ProcedureTrace } from '../../../shared/contracts/ipc/learning';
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
  type NoteChoice,
  type NoteRef,
  type ConsultationNote,
  type NoteContent,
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
export type ActivateProcedure = (note: ProjectNote) => Promise<boolean>;
const records = z.array(storedNoteSchema).max(NOTES_LIMIT);
const references = z
  .array(
    sourceSchema
      .extend({
        ok: z.boolean(),
        projectId: z.uuid().optional(),
        learning: z.object({ projectId: z.uuid() }).optional(),
        lifecycle: z.object({ state: z.string() }).optional(),
      })
      .strip(),
  )
  .max(50);
const normalize = (s: string) =>
  s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
function current(note: Stored) {
  const head = note.revisions.at(-1);
  if (!head) throw new DamagedRecord();
  return head;
}

function choice(note: Stored): NoteChoice {
  const {
    version,
    content: { title, validUntil },
  } = current(note);
  return { id: note.id, version, kind: note.kind, title, validUntil };
}

// Se identifica la copia exacta para restauración y se compara por separado la coincidencia
// textual entre notas del mismo tipo. Una huella no acredita autoría ni procede del renderer.
function fingerprint(c: NoteContent, mode: 'exact' | 'duplicate' = 'exact') {
  const fields = [c.body, c.context, c.alternatives];
  const tuple =
    mode === 'exact'
      ? [c.title, ...fields, c.validUntil]
      : [
          ...fields.map((s) => s.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('es')),
          c.validUntil,
        ];
  return createHash('sha256').update(JSON.stringify(tuple)).digest('hex');
}

function allowed(before: Revision['action'] | undefined, next: Revision['action']) {
  if (!before) return next === 'create';
  if (before === 'archive') return false;
  if (next === 'archive') return true;
  if (before === 'reject') return false;
  if (next === 'revise' || next === 'restore') return true;
  return (
    (before === 'create' || before === 'revise' || before === 'restore') &&
    (next === 'approve' || next === 'reject')
  );
}
function consistent(note: Stored) {
  const trace = note.procedure;
  if (
    trace &&
    (note.kind !== 'leccion' ||
      trace.projectId !== note.projectId ||
      trace.examples[0]?.runId !== note.source?.id ||
      new Set(trace.examples.map((e) => e.runId.toLowerCase())).size !== trace.examples.length ||
      new Set(trace.examples.map((e) => e.approvalId.toLowerCase())).size !== trace.examples.length)
  )
    return false;
  return note.revisions.every((rev, i) => {
    if (rev.by !== (trace && i === 0 ? 'evolution' : 'usuaria')) return false;
    const prev = note.revisions[i - 1];
    if (rev.version !== i + 1 || !allowed(prev?.action, rev.action)) return false;
    const hash = fingerprint(rev.content);
    if (rev.sha256 && rev.sha256 !== hash) return false;
    if (rev.action === 'restore') {
      const source = rev.sourceVersion && note.revisions[rev.sourceVersion - 1];
      return (
        !!rev.reason && !!rev.sha256 && !!source && source.version < i && fingerprint(source.content) === hash
      );
    }
    if (rev.sourceVersion !== undefined) return false;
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
  // RN-012, INV-50. Solo observamos la frecuencia de las aprobaciones manuales de esta
  // misma nota. No se analiza el texto de ninguna consulta ni se atribuyen éxitos al agente.
  if (state === 'vigente' && !content.validUntil && version < NOTES_VERSIONS - 2) {
    const approved = new Map<string, number>();
    for (const rev of note.revisions) {
      if (rev.action === 'approve' && !rev.content.validUntil)
        approved.set(fingerprint(rev.content), rev.version);
    }
    if (approved.size >= 2) {
      const versions = [...approved.values()].sort((a, b) => a - b);
      return { ...note, state, version, review: { versions } };
    }
  }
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

  // Se comprueba cada campo nuevo por separado, antes de escapar el JSON, incluido el motivo. Lo ya guardado no se
  // vuelve a juzgar: una regla nueva del detector no debe dejar ilegibles los apuntes ni impedir archivarlos.
  private unsafe({ action, reason, content }: Revision) {
    const fields = action === 'archive' || action === 'reject' ? [] : Object.values(content);
    return [reason, ...fields].some((s) => s !== null && this.detector.redact(s).findings.length !== 0);
  }

  private async load(projectId: string, includeSources: boolean) {
    const rows = await this.settings.getForProject(projectId, includeSources ? [KEY, HISTORY] : [KEY]);
    const row = rows.find((r) => r.key === KEY);
    const parsed = records.safeParse(row ? row.value : []);
    if (
      (row && row.schemaVersion !== 1) ||
      !parsed.success ||
      new Set(parsed.data.map((n) => n.id.toLowerCase())).size !== parsed.data.length ||
      parsed.data.some((n) => n.projectId !== projectId || !consistent(n))
    )
      throw new DamagedRecord();
    // Se valida y proyecta una referencia mínima. No se guarda la salida del agente ni la pregunta.
    const history = includeSources && rows.find((r) => r.key === HISTORY);
    const sources: Source[] = [];
    if (history && history.schemaVersion === 1) {
      const data = references.safeParse(history.value);
      if (data.success && new Set(data.data.map((r) => r.id.toLowerCase())).size === data.data.length)
        for (const { id, at, providers, ok, projectId: owner, learning, lifecycle } of data.data) {
          if (
            ok &&
            (!owner || owner === projectId) &&
            (!learning || learning.projectId === projectId) &&
            (!lifecycle || lifecycle.state === 'finalizada')
          )
            sources.push({ id, at, providers });
        }
    }
    return { notes: parsed.data, sources };
  }

  // Las notas que pueden llegar a un agente sí se filtran de nuevo, con las reglas actuales.
  private async loadForAgents(projectId: string) {
    const { notes } = await this.load(projectId, false);
    if (notes.some((note) => this.unsafe(current(note)))) throw new DamagedRecord();
    return notes;
  }

  /** RF-CORTEX-005. La lista omite el texto, el historial y las fuentes de las notas. */
  async choices(projectId: string, correlation: string): Promise<Result<NoteChoice[]>> {
    try {
      const notes = await this.loadForAgents(projectId);
      const today = new Date(this.time.now()).toISOString().slice(0, 10);
      return ok(notes.filter((n) => view(n, today).state === 'vigente').map(choice));
    } catch (e) {
      return failure(e, correlation);
    }
  }

  async forConsultation(
    projectId: string,
    ref: NoteRef | undefined,
    correlation: string,
  ): Promise<Result<ConsultationNote | undefined>> {
    if (!ref) return ok(undefined);
    try {
      const notes = await this.loadForAgents(projectId);
      const note = notes.find((n) => n.id === ref.id);
      const today = new Date(this.time.now()).toISOString().slice(0, 10);
      if (!note || current(note).version !== ref.version || view(note, today).state !== 'vigente')
        return fail(
          'E-CONFLICT',
          'La nota cambió o dejó de estar vigente. Vuelve a elegirla o quítala.',
          correlation,
        );
      return ok({ ...choice(note), body: current(note).content.body });
    } catch (e) {
      return failure(e, correlation);
    }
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
  async change(
    input: NoteCommand,
    correlation: string,
    activate?: ActivateProcedure,
  ): Promise<Result<ProjectNote>> {
    return this.update(input, correlation, undefined, activate);
  }

  async procedureKeys(projectId: string) {
    const { notes } = await this.load(projectId, false);
    return new Set(notes.flatMap((note) => (note.procedure ? [note.procedure.key] : [])));
  }

  /** Exclusivo de main. El contrato de notes.change prohíbe aportar una procedencia. */
  async addProcedure(trace: ProcedureTrace, content: NoteContent, correlation: string) {
    return this.update(
      {
        projectId: trace.projectId,
        action: 'create',
        kind: 'leccion',
        content,
        consultationId: trace.examples[0]?.runId ?? null,
      },
      correlation,
      trace,
    );
  }

  private async update(
    input: NoteCommand,
    correlation: string,
    trace?: ProcedureTrace,
    activate?: ActivateProcedure,
  ): Promise<Result<ProjectNote>> {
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
        if (trace && (!source || notes.some((n) => n.procedure?.key === trace.key))) return conflict();
        note = {
          id: this.time.newId(),
          projectId,
          kind: command.kind,
          source,
          revisions: [],
          ...(trace ? { procedure: trace } : {}),
        };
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
      if (
        version > NOTES_VERSIONS ||
        ((action === 'revise' || action === 'restore') && version > NOTES_VERSIONS - 2)
      )
        return fail('E-RESOURCE', 'Límite de revisiones alcanzado. Puedes archivar esta nota.', correlation);
      const original = command.action === 'restore' ? note.revisions[command.sourceVersion - 1] : undefined;
      if (action === 'restore' && (!original || !before || original.version >= before.version))
        return fail('E-VALIDATION', 'Elige una versión anterior de esta nota.', correlation);
      const content = 'content' in command ? command.content : (original?.content ?? before?.content);
      if (!content) return conflict();
      if (action !== 'archive' && action !== 'reject' && content.validUntil && content.validUntil < today)
        return fail(
          'E-VALIDATION',
          action === 'restore'
            ? 'Esa versión caducó. Crea una versión nueva para actualizar su vigencia.'
            : 'La vigencia terminó. Elige una fecha actual o futura.',
          correlation,
        );
      if (action === 'create' || action === 'revise' || action === 'restore') {
        const hash = fingerprint(content, 'duplicate');
        if (
          notes.some(
            (n) =>
              n.id !== note.id &&
              n.kind === note.kind &&
              !['archive', 'reject'].includes(current(n).action) &&
              (normalize(current(n).content.title) === normalize(content.title) ||
                fingerprint(current(n).content, 'duplicate') === hash),
          )
        )
          return fail(
            'E-CONFLICT',
            'Ya hay una nota del mismo tipo con ese título o contenido. Revisa la existente.',
            correlation,
          );
      }
      const revision: Revision = {
        version,
        at,
        action,
        content,
        by: trace ? 'evolution' : 'usuaria',
        sha256: fingerprint(content),
        ...(original ? { sourceVersion: original.version } : {}),
        reason: 'reason' in command ? command.reason : null,
      };
      const next = storedNoteSchema.parse({ ...note, revisions: [...note.revisions, revision] });
      if (!consistent(next)) throw new DamagedRecord();
      if (this.unsafe(revision))
        return fail('E-POLICY', 'Retira los posibles secretos antes de guardar la nota.', correlation);
      if (note.procedure && action === 'approve') {
        if (!activate || !(await activate(view(structuredClone(note), today))))
          return fail('E-POLICY', 'No se confirmó la activación del procedimiento.', correlation);
        const currentNotes = await this.load(projectId, false);
        if (
          JSON.stringify(currentNotes.notes) !== JSON.stringify(notes) ||
          today !== new Date(this.time.now()).toISOString().slice(0, 10)
        )
          return conflict();
      }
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
