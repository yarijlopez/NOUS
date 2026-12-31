import type { ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
import { useContext, useState } from 'react';
import { RecoveryTaskContext } from '../shell/TaskContext';
import { t } from '../i18n/es';

type Entry = ConsultationHistory[number];
type Turn = Entry['turns'][number];
const format = new Intl.NumberFormat('es-MX');
const agent = { codex: 'Codex', 'claude-code': 'Claude Code' };

function total(turns: Turn[]) {
  let n = 0;
  for (const { status, usage } of turns) {
    if (status !== 'confirmado' || usage.inputTokens === null || usage.outputTokens === null) return null;
    n += usage.inputTokens + usage.outputTokens;
  }
  return Number.isSafeInteger(n) ? n : null;
}

function value(n: number | null | undefined) {
  return n == null ? (
    <span className="text-muted">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t('estado.noDisponible')}</span>
    </span>
  ) : (
    format.format(n)
  );
}

function TurnRow({ turn, index }: { turn: Turn; index: number }) {
  const { usage, phase, provider, status } = turn;
  const info = usage.breakdown;
  return (
    <tr className="border-t border-line">
      <th scope="row" className="text-left font-semibold">
        {index + 1} · {agent[provider]}
        <span className="block text-xs font-normal text-muted">{t(`turno.${status}`)}</span>
      </th>
      <td className="text-left">
        {t(`turno.${phase}`)}
        <span className="block text-xs text-muted">
          {t('turno.caracteres', { n: format.format(turn.inputChars) })}
        </span>
      </td>
      <td>{value(usage.inputTokens)}</td>
      <td>{value(usage.outputTokens)}</td>
      <td>{value(info?.cacheReadTokens)}</td>
      <td>{value(info?.cacheWriteTokens)}</td>
      <td>{value(info?.reasoningTokens)}</td>
      <td className="font-semibold text-accent-ink">{value(total([turn]))}</td>
    </tr>
  );
}

type RowProps = { item: Entry; projectId: string; refresh: () => void };

function Interruption({ item, projectId, refresh }: RowProps) {
  const prepare = useContext(RecoveryTaskContext);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState('');
  if (item.lifecycle?.state !== 'interrumpida') return null;
  const provider = item.providers[0];
  const uncertain = item.turns.filter((turn) => turn.status === 'incierto');
  const reserved = uncertain.every((turn) => turn.reservedTokens !== undefined)
    ? uncertain.reduce((sum, turn) => sum + (turn.reservedTokens ?? 0), 0)
    : null;
  const confirmed = item.turns.filter((turn) => turn.status === 'confirmado').length;
  async function close() {
    setClosing(true);
    setError('');
    try {
      const result = await window.nous.consult.closeInterrupted(projectId, item.id);
      if (result.ok) refresh();
      else setError(result.error.message);
    } catch {
      setError(t('turno.error'));
    } finally {
      setClosing(false);
    }
  }
  return (
    <div className="mt-3 rounded-control border border-line bg-sub px-3 py-3 text-sm">
      <p className="font-semibold text-ink">
        {t('turno.recuperada', { fecha: new Date(item.lifecycle.detectedAt).toLocaleString('es-MX') })}
      </p>
      <p className="mt-1 text-muted">{t('turno.confirmados', { n: confirmed, total: item.turns.length })}</p>
      {!!uncertain.length && (
        <p className="mt-1 text-ink">
          {t('turno.reserva', { dia: item.at.slice(0, 10) })}
          {reserved !== null && ' ' + t('turno.reservados', { n: format.format(reserved) })}
        </p>
      )}
      {item.lifecycle.closedAt ? (
        <p className="mt-1 text-muted">
          {t('turno.revisada', { fecha: new Date(item.lifecycle.closedAt).toLocaleString('es-MX') })}
        </p>
      ) : (
        <>
          <p className="mt-2 text-muted">{t('turno.nuevaPregunta')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button
              type="button"
              className="min-h-8 rounded-control bg-accent-soft px-3 font-semibold text-accent-ink disabled:opacity-60"
              disabled={closing || !prepare || !provider}
              onClick={() =>
                provider &&
                prepare?.({ projectId, provider, mode: item.mode, budgetTokens: item.budgetTokens ?? 16000 })
              }
            >
              {t('turno.preparar')}
            </button>
            <button
              type="button"
              className="min-h-8 font-semibold text-accent-ink"
              disabled={closing}
              onClick={() => void close()}
            >
              {t('turno.cerrarAviso')}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}

export function ConsultationUsage({ item, projectId, refresh }: RowProps) {
  const turns = item.turns;
  const measured = turns.length ? total(turns) : null;
  const extra = turns.filter((turn) => turn.phase !== 'independiente');
  const overhead = total(extra);
  return (
    <details
      className="min-w-0 border-t border-line py-3 text-md"
      open={item.lifecycle?.state === 'interrumpida' && !item.lifecycle.closedAt}
    >
      <summary className="cursor-pointer text-ink">
        <b>{t(`modo.${item.mode}.nombre`)}</b> · {item.providers.map((p) => agent[p]).join(' + ')} ·{' '}
        {item.message}
        <span className="ml-3 text-sm text-muted">
          {new Date(item.at).toLocaleString('es-MX')} · {item.id.slice(0, 8)}
        </span>
        {measured !== null && (
          <span className="ml-3 whitespace-nowrap font-semibold text-accent-ink">
            {t('turno.medidos', { n: format.format(measured) })}
          </span>
        )}
      </summary>
      <Interruption item={item} projectId={projectId} refresh={refresh} />
      {item.note && (
        <p className="mt-2 text-muted">
          {t('tarea.historialNota', { id: item.note.id.slice(0, 8), version: item.note.version })}
        </p>
      )}
      {!turns.length ? (
        <p className="mt-2 text-muted">{t('turno.vacio')}</p>
      ) : (
        <>
          <div className="my-3 overflow-x-auto rounded-control border border-line">
            <table
              className="w-full whitespace-nowrap text-right text-sm text-ink tabular-nums [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2"
              aria-label={t('turno.titulo')}
            >
              <thead className="bg-sub text-muted">
                <tr>
                  <th scope="col" className="text-left">
                    {t('turno.agente')}
                  </th>
                  <th scope="col" className="text-left">
                    {t('turno.fase')}
                  </th>
                  <th scope="col">{t('turno.entrada')}</th>
                  <th scope="col">{t('turno.salida')}</th>
                  <th scope="col">{t('turno.lectura')}</th>
                  <th scope="col">{t('turno.escritura')}</th>
                  <th scope="col">{t('turno.razonamiento')}</th>
                  <th scope="col">{t('turno.total')}</th>
                </tr>
              </thead>
              <tbody>
                {turns.map((turn, index) => (
                  <TurnRow key={index} turn={turn} index={index} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink">
            {measured === null && <span>{t('turno.incompleto')}</span>}
            {extra.length > 0 && overhead !== null && (
              <span>{t('turno.auxiliares', { n: format.format(overhead) })}</span>
            )}
            {item.estimatedTokens > 0 && (
              <span className="text-muted">
                {t('turno.estimado', { n: format.format(item.estimatedTokens) })}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">{t('turno.nota')}</p>
        </>
      )}
    </details>
  );
}
