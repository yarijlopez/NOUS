import { useEffect, useState } from 'react';
import type { LearningCommand, LearningPage } from '../../../shared/contracts/ipc/learning';
import type { NotesApi } from '../../../shared/contracts/ipc/notes';
import { Icon } from '../components/Icon';
import { Pill } from '../components/ui';

const task = { analisis: 'Análisis', revision: 'Revisión', documentacion: 'Documentación' };
const ui = {
  title: 'Procedimientos de Evolution',
  explanation:
    'Si revisaste una respuesta de texto, puedes verificar su resultado. Cuando dos consultas verificadas repitan la misma tarea, modo y secuencia, podrás guardar los pasos como lección pendiente.',
  privacy:
    'Solo se usan referencias de las últimas 50 consultas. Las preguntas y respuestas quedan fuera de la memoria.',
  none: 'No hay resultados nuevos para verificar. Solo se admiten consultas reales completas con registro de cierre.',
  titleChoose: 'Resultado que revisaste',
  choose: 'Elige una consulta',
  goal: 'Objetivo de la consulta',
  type: 'Elige el objetivo',
  verify: 'Verificar resultado',
  propose: 'Revisar propuesta',
  loading: 'Cargando resultados…',
  approved: 'Resultado verificado.',
  fail: 'No se pudo leer el aprendizaje del proyecto. Vuelve a intentarlo.',
  retry: 'Volver a intentar',
};
const style = 'min-h-9 min-w-0 max-w-full rounded-control border border-line bg-panel px-2 text-md text-ink';
const button =
  'min-h-9 rounded-control bg-accent-soft px-3 text-md font-semibold text-accent-ink disabled:opacity-50';
const date = (at: string) => new Date(at).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });

export function ProjectLearning({
  api,
  projectId,
  onCandidate,
}: {
  api: NotesApi;
  projectId: string;
  onCandidate: () => void;
}) {
  const [page, setPage] = useState<LearningPage>();
  const [visible, show] = useState(false);
  const [busy, wait] = useState(false);
  const [message, report] = useState('');
  const [error, fail] = useState('');
  const [run, select] = useState('');
  const [goal, choose] = useState('');
  const item = page?.reviewable.find((i) => i.runId === run);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    fail('');
    void api
      .learning({ projectId, action: 'list' })
      .then((result) => {
        if (active) {
          if (result.ok) setPage(result.value);
          else fail(result.error.message);
        }
      })
      .catch(() => {
        if (active) fail(ui.fail);
      });
    return () => {
      active = false;
    };
  }, [visible, projectId, api]);

  async function act(cmd: LearningCommand) {
    if (busy) return;
    wait(true);
    fail('');
    report('');
    try {
      const result = await api.learning(cmd);
      if (!result.ok) {
        fail(result.error.message);
        return;
      }
      setPage(result.value);
      select('');
      choose('');
      if (cmd.action === 'verify') report(ui.approved);
      if (cmd.action === 'propose') onCandidate();
    } catch {
      fail(ui.fail);
    } finally {
      wait(false);
    }
  }
  const taskType = goal === 'analisis' || goal === 'revision' || goal === 'documentacion' ? goal : null;
  return (
    <details
      className="mb-4 rounded-control border border-line bg-sub p-3 text-md text-ink"
      onToggle={(e) => {
        show(e.currentTarget.open);
        if (!e.currentTarget.open) {
          setPage(undefined);
          report('');
          select('');
          choose('');
        }
      }}
    >
      <summary className="cursor-pointer font-semibold">
        <span className="inline-flex items-center gap-2 align-middle">
          <Icon name="layers" size={15} />
          {ui.title}
        </span>
      </summary>
      <p className="mt-3">{ui.explanation}</p>
      <p className="mt-1 text-sm text-muted">{ui.privacy}</p>
      {error && (
        <div role="alert" className="mt-3 text-danger">
          {error}{' '}
          <button className={button} disabled={busy} onClick={() => void act({ action: 'list', projectId })}>
            {ui.retry}
          </button>
        </div>
      )}
      {!page && !error && <p role="status">{ui.loading}</p>}
      {message && (
        <p role="status" className="mt-2 text-success">
          {message}
        </p>
      )}
      {page && (
        <fieldset disabled={busy} className="mt-3 grid min-w-0 gap-3">
          <legend className="mb-2 text-sm font-semibold text-muted">
            Resultados verificados · {page.verified}
          </legend>
          {page.patterns.map((p) => (
            <article key={p.runId} className="grid gap-2 rounded-control border border-line bg-panel p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>
                  {task[p.taskType]} · {p.mode}
                </strong>
                <Pill variant="accent">{p.examples.length} resultados</Pill>
              </div>
              <ol className="ml-5 list-decimal">
                {p.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <p className="text-sm wrap-anywhere text-muted">
                Consultas · {p.examples.map((id) => id.slice(0, 8)).join(', ')}
              </p>
              <button
                className={button + ' justify-self-start'}
                onClick={() =>
                  void act({ action: 'propose', projectId, runId: p.runId, fingerprint: p.fingerprint })
                }
              >
                {ui.propose}
              </button>
            </article>
          ))}
          {page.reviewable.length ? (
            <>
              <div className="flex min-w-0 flex-wrap items-end gap-2">
                <label className="grid min-w-0 flex-1 gap-1">
                  {ui.titleChoose}
                  <select
                    className={style}
                    value={run}
                    onChange={(e) => {
                      select(e.target.value);
                      choose('');
                    }}
                  >
                    <option value="">{ui.choose}</option>
                    {page.reviewable.map((i) => (
                      <option key={i.runId} value={i.runId}>
                        {date(i.endedAt)} · {i.mode} · {i.runId.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1">
                  {ui.goal}
                  <select
                    className={style}
                    value={goal}
                    disabled={!item}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">{ui.type}</option>
                    {Object.entries(task).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className={button}
                  disabled={!item || !taskType}
                  onClick={() =>
                    item &&
                    taskType &&
                    void act({
                      action: 'verify',
                      projectId,
                      runId: item.runId,
                      fingerprint: item.fingerprint,
                      taskType,
                    })
                  }
                >
                  {ui.verify}
                </button>
              </div>
              {item && <p className="text-sm text-muted">{item.steps.join(' → ')}</p>}
            </>
          ) : (
            <p className="text-muted">{ui.none}</p>
          )}
        </fieldset>
      )}
    </details>
  );
}
