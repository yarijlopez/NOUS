import { useEffect, useState } from 'react';
import type {
  NoteCommand,
  NotesApi,
  NotesPage,
  NotesQuery,
  ProjectNote,
} from '../../../shared/contracts/ipc/notes';
import { Panel, Pill } from '../components/ui';
import { t } from '../i18n/es';
import { ProjectLearning } from './ProjectLearning';

// Catálogo de la vista. Las notas se representan únicamente como texto.
const TEXT = {
  heading: 'Memoria del proyecto',
  intro: t('notas.intro'),
  add: 'Nueva nota',
  refresh: 'Actualizar',
  search: 'Buscar notas',
  filter: 'Buscar',
  all: 'Todos los tipos',
  kind: { decision: 'Decisión', leccion: 'Lección' },
  allStates: 'Todos los estados',
  state: {
    pendiente: 'Pendiente',
    vigente: 'Vigente',
    caducada: 'Caducada',
    rechazada: 'Rechazada',
    archivada: 'Archivada',
  },
  action: {
    create: 'Crear nota',
    revise: 'Nueva versión',
    restore: 'Restaurar versión',
    approve: 'Aprobar',
    reject: 'Rechazar',
    archive: 'Archivar',
  },
  event: {
    create: 'Creación',
    revise: 'Edición',
    restore: 'Restauración',
    approve: 'Aprobación',
    reject: 'Rechazo',
    archive: 'Archivo',
  },
  restoreFrom: 'Restaurar v',
  restoredFrom: 'Restaurada desde v',
  restoreInfo: 'Se creará una nueva versión pendiente de aprobación. Se conservará el historial completo.',
  restored: 'Versión recuperada. Revísala antes de aprobarla.',
  suggestion: 'Sugerencia local',
  evidence: 'Aprobaste sin fecha de vigencia las versiones',
  proposal: 'Añade una fecha para saber cuándo volver a revisarla.',
  due: 'Vigente hasta (UTC)',
  setDate: 'Elegir fecha',
  skip: 'Ahora no',
  title: 'Título',
  body: 'Decisión o lección',
  context: 'Contexto y motivo',
  alternatives: 'Alternativas consideradas',
  optional: '(opcional)',
  until: 'Vigente hasta (UTC, opcional)',
  source: 'Consulta relacionada',
  manual: 'Sin consulta vinculada',
  by: 'Anotación manual',
  previous: 'Versiones anteriores',
  review: '¿Cómo la revisaste?',
  reason: 'Motivo',
  type: 'Tipo de nota',
  status: 'Estado de la nota',
  archive: 'La nota seguirá en el historial. Esta acción es definitiva.',
  reset: 'La nueva versión quedará pendiente de revisión y sustituirá a la anterior.',
  save: 'Guardar para revisar',
  cancel: 'Cancelar',
  done: 'Nota guardada.',
  failed: 'No se pudo acceder a las notas. Actualiza la lista.',
  empty: 'Aún no hay notas. Registra una decisión o una lección para conservarla aquí.',
  none: 'No hay notas con estos filtros.',
  load: 'Cargando notas…',
  back: 'Anterior',
  next: 'Siguiente',
  of: 'de',
  expires: 'Vigencia hasta',
  noSecrets: 'Evita contraseñas y otros datos sensibles.',
};
const input = 'min-h-9 rounded-control border border-line bg-panel px-3 py-2 text-md text-ink';
const button =
  'min-h-8 rounded-control px-3 py-1.5 text-sm font-semibold text-accent-ink hover:bg-sub disabled:opacity-50';
const primary = button + ' bg-accent-soft';
type Props = { projectId: string; api: NotesApi };
type Edit =
  | { action: 'create' }
  | { action: 'restore'; note: ProjectNote; sourceVersion: number }
  | { action: 'revise'; note: ProjectNote; selectDate?: boolean }
  | { action: 'approve' | 'archive' | 'reject'; note: ProjectNote };
type Version = ProjectNote['revisions'][number];
const stamp = (at: string) => new Date(at).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
const sourceLabel = (s: NotesPage['sources'][number]) =>
  stamp(s.at) + ' · ' + s.providers.join(' + ') + ' · ' + s.id.slice(0, 8);

function Details({ entry }: { entry: Version }) {
  const c = entry.content;
  const rows = [
    TEXT.context + ' · ' + c.context,
    c.alternatives && TEXT.alternatives + ' · ' + c.alternatives,
    c.validUntil && TEXT.expires + ' ' + c.validUntil + ' UTC',
    entry.sourceVersion && TEXT.restoredFrom + entry.sourceVersion,
    entry.reason && TEXT.event[entry.action] + ' · ' + entry.reason,
  ];
  return (
    <div className="mt-2 space-y-1 text-md whitespace-pre-wrap wrap-anywhere text-ink">
      <p>{c.body}</p>
      {rows.map(
        (row) =>
          row && (
            <p className="text-muted" key={row}>
              {row}
            </p>
          ),
      )}
    </div>
  );
}

function Card({ note, edit }: { note: ProjectNote; edit: (v: Edit) => void }) {
  const [dismissed, dismiss] = useState(false);
  const last = note.revisions.at(-1);
  if (!last) return null;
  const editable = !['archivada', 'rechazada'].includes(note.state) && note.version < 10;
  const action = (name: Exclude<Edit['action'], 'create' | 'restore'>) => (
    <button className={name === 'approve' ? primary : button} onClick={() => edit({ action: name, note })}>
      {TEXT.action[name]}
    </button>
  );
  return (
    <details className="border-t border-line py-3">
      <summary className="cursor-pointer text-md text-ink">
        <span className="font-semibold wrap-anywhere">{last.content.title}</span>
        <span className="ml-2 text-muted">
          {TEXT.kind[note.kind]} · v{note.version}{' '}
        </span>
        <Pill
          variant={note.state === 'vigente' ? 'good' : note.state === 'pendiente' ? 'waiting' : 'neutral'}
        >
          {TEXT.state[note.state]}
        </Pill>
      </summary>
      <p className="mt-2 text-sm text-muted">
        {note.procedure ? 'Procedimiento de Evolution' : TEXT.by} · {note.id.slice(0, 8)} · {stamp(last.at)}
        {note.source && ' · ' + TEXT.source + ' · ' + sourceLabel(note.source)}
      </p>
      {note.procedure && (
        <details className="mt-2 text-sm text-muted">
          <summary className="cursor-pointer text-accent-ink">
            Evidencia de origen · {note.procedure.examples.length} resultados · confianza inicial baja
          </summary>
          {note.procedure.examples.map((e) => (
            <p key={e.runId}>
              Consulta {e.runId.slice(0, 8)} · Aprobación {e.approvalId.slice(0, 8)} · {stamp(e.approvedAt)}
            </p>
          ))}
        </details>
      )}
      <Details entry={last} />
      {note.review && !dismissed && (
        <aside aria-label={TEXT.suggestion} className="mt-3 rounded-control bg-accent-soft p-3 text-md">
          <strong>{TEXT.suggestion}</strong>
          <p className="mt-1">
            {TEXT.evidence} {note.review.versions.map((v) => 'v' + v).join(', ')}. {TEXT.proposal}
          </p>
          <button className={button} onClick={() => edit({ action: 'revise', note, selectDate: true })}>
            {TEXT.setDate}
          </button>
          <button className={button} onClick={() => dismiss(true)}>
            {TEXT.skip}
          </button>
        </aside>
      )}
      {note.revisions.length > 1 && (
        <details className="my-3 rounded-control bg-sub p-3 text-md">
          <summary className="cursor-pointer text-accent-ink">{TEXT.previous}</summary>
          {note.revisions
            .slice(0, -1)
            .reverse()
            .map((rev) => (
              <div className="mt-2 border-t border-line pt-2" key={rev.version}>
                <strong className="wrap-anywhere">
                  v{rev.version} · {rev.content.title}
                </strong>
                <p className="text-sm text-muted">
                  {TEXT.event[rev.action]} · {stamp(rev.at)}
                </p>
                <Details entry={rev} />
                {editable && (!rev.sha256 || rev.sha256 !== last.sha256) && (
                  <button
                    className={button}
                    onClick={() => edit({ action: 'restore', note, sourceVersion: rev.version })}
                  >
                    {TEXT.restoreFrom}
                    {rev.version}
                  </button>
                )}
              </div>
            ))}
        </details>
      )}
      <div className="mt-2 flex flex-wrap gap-1">
        {note.state === 'pendiente' && action('approve')}
        {editable && action('revise')}
        {note.state === 'pendiente' && action('reject')}
        {note.state !== 'archivada' && action('archive')}
      </div>
    </details>
  );
}

interface EditorProps {
  projectId: string;
  edit: Edit;
  sources: NotesPage['sources'];
  save: (cmd: NoteCommand) => void;
  close: () => void;
  busy: boolean;
}
function Editor({ projectId, edit, sources, save, close, busy }: EditorProps) {
  const { action } = edit;
  const selectDate = edit.action === 'revise' && edit.selectDate === true;
  const last =
    edit.action === 'create'
      ? undefined
      : edit.action === 'restore'
        ? edit.note.revisions[edit.sourceVersion - 1]
        : edit.note.revisions.at(-1);
  const c = last?.content;
  const writing = action === 'create' || action === 'revise';
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const fields = new FormData(e.currentTarget);
        const text = (key: string) => String(fields.get(key) ?? '');
        const content = {
          title: text('title'),
          body: text('body'),
          context: text('context'),
          alternatives: text('alternatives'),
          validUntil: text('validUntil') || null,
        };
        if (edit.action === 'create') {
          save({
            action: 'create',
            projectId,
            kind: text('kind') === 'leccion' ? 'leccion' : 'decision',
            content,
            consultationId: text('consultationId') || null,
          });
        } else {
          const target = { projectId, id: edit.note.id, expectedVersion: edit.note.version };
          if (edit.action === 'restore') {
            save({
              ...target,
              action: edit.action,
              sourceVersion: edit.sourceVersion,
              reason: text('reason'),
            });
            return;
          }
          save(
            edit.action === 'revise'
              ? { ...target, action: 'revise', content }
              : { ...target, action: edit.action, reason: text('reason') },
          );
        }
      }}
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-3 text-md text-ink">
        <legend className="mb-2 font-semibold wrap-anywhere">
          {edit.action === 'restore' ? TEXT.restoreFrom + edit.sourceVersion : TEXT.action[action]}
          {c && ' · ' + c.title}
        </legend>
        {action === 'create' && (
          <div className="flex flex-wrap gap-3">
            <label className="grid gap-1">
              {TEXT.type}
              <select name="kind" className={input}>
                <option value="decision">{TEXT.kind.decision}</option>
                <option value="leccion">{TEXT.kind.leccion}</option>
              </select>
            </label>
            <label className="grid min-w-0 flex-1 gap-1">
              {TEXT.source}
              <select className={input + ' w-full'} name="consultationId">
                <option value="">{TEXT.manual}</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {sourceLabel(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {writing ? (
          <>
            <label className="grid gap-1">
              {TEXT.title}
              <input
                className={input}
                autoFocus={!selectDate}
                name="title"
                required
                maxLength={100}
                defaultValue={c?.title}
              />
            </label>
            {(['body', 'context', 'alternatives'] as const).map((field) => (
              <label className="grid gap-1" key={field}>
                {TEXT[field]}
                {field === 'alternatives' ? ' ' + TEXT.optional : ''}
                <textarea
                  className={input}
                  name={field}
                  rows={field === 'body' ? 3 : 2}
                  required={field !== 'alternatives'}
                  maxLength={{ body: 800, context: 400, alternatives: 300 }[field]}
                  defaultValue={c?.[field]}
                />
              </label>
            ))}
            <label className="grid gap-1">
              {selectDate ? TEXT.due : TEXT.until}
              <input
                className={input}
                type="date"
                name="validUntil"
                required={selectDate}
                autoFocus={selectDate}
                defaultValue={c?.validUntil ?? ''}
              />
            </label>
            {action === 'revise' && <p className="text-muted">{TEXT.reset}</p>}
          </>
        ) : (
          <>
            {action === 'restore' && <p className="text-muted">{TEXT.restoreInfo}</p>}
            {last && <Details entry={last} />}
            <label className="grid gap-1">
              {action === 'approve' ? TEXT.review : TEXT.reason}
              <textarea className={input} autoFocus name="reason" required maxLength={200} />
            </label>
            {action === 'archive' && <p className="text-warning">{TEXT.archive}</p>}
          </>
        )}
        <p className="text-sm text-muted">{TEXT.noSecrets}</p>
        <div className="flex flex-wrap gap-2">
          <button className={primary} type="submit">
            {writing ? TEXT.save : TEXT.action[action]}
          </button>
          <button className={button} type="button" onClick={close}>
            {TEXT.cancel}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

// La clave desmonta también los campos de un borrador aún sin guardar al cambiar de proyecto.
export function ProjectNotes(props: Props) {
  return <Notebook key={props.projectId} {...props} />;
}

function Notebook({ projectId, api }: Props) {
  const [query, search] = useState<NotesQuery>({ projectId, state: 'todas' });
  const [page, show] = useState<NotesPage>();
  const [edit, setEdit] = useState<Edit>();
  const [error, report] = useState('');
  const [notice, notify] = useState('');
  const [busy, setBusy] = useState(false);
  const offset = query.offset ?? 0;
  const move = (offset: number) => search({ ...query, offset });
  useEffect(() => {
    let active = true;
    show(undefined);
    report('');
    void api
      .list(query)
      .then((result) => {
        if (!active) return;
        if (result.ok) show(result.value);
        else report(result.error.message);
      })
      .catch(() => {
        if (active) report(TEXT.failed);
      });
    return () => {
      active = false;
    };
  }, [api, query]);
  const open = (e?: Edit) => {
    setEdit(e);
    report('');
    notify('');
  };
  async function save(cmd: NoteCommand) {
    if (busy) return;
    setBusy(true);
    report('');
    try {
      const result = await api.change(cmd);
      if (!result.ok) {
        report(result.error.message);
        return;
      }
      setEdit(undefined);
      search({ projectId, state: 'todas' });
      notify(cmd.action === 'restore' ? TEXT.restored : TEXT.done);
    } catch {
      report(TEXT.failed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel
      title={TEXT.heading}
      actions={
        !edit && (
          <button className={primary} disabled={!page} onClick={() => open({ action: 'create' })}>
            {TEXT.add}
          </button>
        )
      }
    >
      <p className="mb-4 text-md text-muted">{TEXT.intro}</p>
      {!edit && page && (
        <ProjectLearning
          api={api}
          projectId={projectId}
          onCandidate={() => {
            notify('Lección guardada como pendiente. Revísala antes de aprobarla.');
            search({ projectId, state: 'todas' });
          }}
        />
      )}
      {notice && (
        <p role="status" className="mb-2 text-md text-success">
          {notice}
        </p>
      )}
      {edit ? (
        <Editor
          {...{ projectId, edit, busy }}
          sources={page?.sources ?? []}
          close={() => open()}
          save={(cmd) => void save(cmd)}
        />
      ) : (
        <>
          <form
            className="mb-4 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const kind = data.get('kind');
              const state = data.get('state') as NotesQuery['state'];
              notify('');
              search({
                projectId,
                query: String(data.get('query') ?? ''),
                state,
                ...(kind === 'decision' || kind === 'leccion' ? { kind } : {}),
              });
            }}
          >
            <input
              name="query"
              className={input + ' min-w-0 flex-1'}
              maxLength={100}
              aria-label={TEXT.search}
              placeholder={TEXT.search}
              defaultValue={query.query}
            />
            <select className={input} name="kind" aria-label={TEXT.type} defaultValue={query.kind ?? ''}>
              <option value="">{TEXT.all}</option>
              <option value="decision">{TEXT.kind.decision}</option>
              <option value="leccion">{TEXT.kind.leccion}</option>
            </select>
            <select name="state" className={input} aria-label={TEXT.status} defaultValue={query.state}>
              <option value="todas">{TEXT.allStates}</option>
              {Object.entries(TEXT.state).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
            <button className={button} type="submit">
              {TEXT.filter}
            </button>
          </form>
          {!page && !error && (
            <p role="status" className="text-md text-muted">
              {TEXT.load}
            </p>
          )}
          {page?.notes.map((note) => (
            <Card key={note.id} note={note} edit={open} />
          ))}
          {page && !page.notes.length && (
            <p className="text-md text-muted">
              {query.kind || query.query || query.state !== 'todas' ? TEXT.none : TEXT.empty}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1">
            <button
              className={button}
              onClick={() => {
                notify('');
                search({ ...query });
              }}
            >
              {TEXT.refresh}
            </button>
            {page && (offset > 0 || page.total > page.notes.length) && (
              <>
                <button className={button} disabled={!offset} onClick={() => move(Math.max(0, offset - 6))}>
                  {TEXT.back}
                </button>
                <span className="text-sm text-muted">
                  {offset + 1}–{offset + page.notes.length} {TEXT.of} {page.total}
                </span>
                <button
                  className={button}
                  disabled={offset + page.notes.length >= page.total}
                  onClick={() => move(offset + page.notes.length)}
                >
                  {TEXT.next}
                </button>
              </>
            )}
          </div>
        </>
      )}
      {error && (
        <p className="mt-3 text-md text-danger" role="alert">
          {error}
        </p>
      )}
    </Panel>
  );
}
