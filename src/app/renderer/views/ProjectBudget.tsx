import { useEffect, useState } from 'react';
import type { BudgetState } from '../../../shared/contracts/ipc/project-budget';
import { Panel, Pill } from '../components/ui';
const limits = [
  ['daily', 'Proyecto por día'],
  ['codex', 'Codex por día'],
  ['claude-code', 'Claude Code por día'],
  ['perTurn', 'Cada turno'],
] as const;
const integer = (value: number) => value.toLocaleString('es-MX');
export function ProjectBudget({ projectId }: { projectId: string }) {
  const [state, setState] = useState<BudgetState>();
  const [busy, wait] = useState(true);
  const [message, say] = useState('');
  const [error, report] = useState('');
  const [refresh, reload] = useState(0);
  useEffect(() => {
    let live = true;
    wait(true);
    say('');
    report('');
    window.nous.budget
      .get(projectId)
      .then((r) => {
        if (!live) return;
        if (r.ok) setState(r.value);
        else report(r.error.message);
      })
      .catch(() => {
        if (live) report('No se pudo consultar el consumo.');
      })
      .finally(() => {
        if (live) wait(false);
      });
    return () => {
      live = false;
    };
  }, [projectId, refresh]);
  async function save(data: FormData) {
    if (!state || busy) return;
    const policy = { ...state.policy, warningPercent: Number(data.get('warningPercent')) };
    for (const [k] of limits) policy[k] = data.get(k) ? Number(data.get(k)) : null;
    wait(true);
    report('');
    say('');
    try {
      const r = await window.nous.budget.set({
        projectId,
        policy,
        date: state.date,
        revision: state.revision,
      });
      if (r.ok) {
        setState(r.value);
        say('Presupuesto guardado. Las consultas abiertas necesitan una nueva vista previa.');
      } else report(r.error.message);
    } catch {
      report('No se pudo confirmar el presupuesto. Actualiza los datos.');
    } finally {
      wait(false);
    }
  }
  const rows = state ? [state.codex, state['claude-code']] : [];
  const used = rows.reduce((n, t) => n + t.measured + t.estimated + t.pending, 0);
  const cap = state?.policy.daily;
  const field = 'mt-1 min-h-9 w-full rounded-control border border-line bg-panel px-3 text-md text-ink';
  return (
    <Panel
      title="Presupuesto de IA del proyecto"
      actions={
        <button
          disabled={busy}
          className="min-h-8 text-sm text-accent-ink"
          onClick={() => reload((v) => v + 1)}
        >
          Actualizar
        </button>
      }
    >
      {state && (
        <>
          <p className="mb-3 flex flex-wrap items-center gap-3 text-md">
            <strong>
              {integer(used)}
              {cap ? ' de ' + integer(cap) : ''} tokens
            </strong>
            <span className="text-muted">{state.date} · UTC</span>
            {cap && used * 100 >= cap * state.policy.warningPercent && (
              <Pill variant="waiting">{used >= cap ? 'Límite alcanzado' : 'Cerca del límite'}</Pill>
            )}
          </p>
          {cap && (
            <progress
              className="mb-3 h-2 w-full accent-[var(--color-accent-ink)]"
              aria-label="Consumo diario de tokens"
              value={Math.min(used, cap)}
              max={cap}
            />
          )}
          {(['codex', 'claude-code'] as const).map((id) => {
            const r = state[id];
            return (
              <div
                className="flex flex-wrap items-baseline justify-between gap-1 border-t border-line py-2 text-sm"
                key={id}
              >
                <b>
                  {id === 'codex' ? 'Codex' : 'Claude Code'} · {r.turns} {r.turns === 1 ? 'turno' : 'turnos'}
                </b>
                <span className="text-muted">
                  {integer(r.measured)} medidos · {integer(r.estimated)} estimados · {integer(r.pending)}{' '}
                  reservados
                </span>
                {r.overhead > 0 && (
                  <p className="w-full text-muted">
                    Incluye {integer(r.overhead)} tokens de intercambio, revisión y síntesis.
                  </p>
                )}
              </div>
            );
          })}
          <form
            key={state.date + '-' + state.revision + '-' + refresh}
            onSubmit={(e) => {
              e.preventDefault();
              void save(new FormData(e.currentTarget));
            }}
            className="mt-3"
          >
            <div className="grid grid-cols-2 gap-3">
              {limits.map(([key, label]) => (
                <label key={key} className="text-sm text-muted">
                  {label}
                  <input
                    className={field}
                    type="number"
                    name={key}
                    min={256}
                    max={100000000}
                    step={1}
                    defaultValue={state.policy[key] ?? ''}
                    placeholder="Sin límite"
                  />
                </label>
              ))}
              <label className="text-sm text-muted">
                Avisar al alcanzar (%)
                <input
                  className={field}
                  type="number"
                  name="warningPercent"
                  min={1}
                  max={100}
                  required
                  defaultValue={state.policy.warningPercent}
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="min-h-9 self-end rounded-control bg-accent-soft px-3 py-2 text-md font-semibold text-accent-ink disabled:opacity-50"
              >
                Guardar límites
              </button>
            </div>
            <p className="mt-3 text-sm text-muted">
              Los límites en blanco quedan desactivados. NOUS estima antes del envío y revisa el consumo al
              recibir la respuesta. Un turno en curso puede superar el límite. Los envíos sin confirmar quedan
              reservados hasta medianoche UTC.
            </p>
          </form>
        </>
      )}
      {busy && (
        <p role="status" className="text-sm text-muted">
          Consultando…
        </p>
      )}
      {message && (
        <p role="status" className="mt-2 text-md text-accent-ink">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-md text-danger">
          {error}
        </p>
      )}
    </Panel>
  );
}
