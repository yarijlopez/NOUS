import type { ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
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

export function ConsultationUsage({ item }: { item: Entry }) {
  const turns = item.turns;
  const measured = turns.length ? total(turns) : null;
  const extra = turns.filter((turn) => turn.phase !== 'independiente');
  const overhead = total(extra);
  return (
    <details className="min-w-0 border-t border-line py-3 text-md">
      <summary className="cursor-pointer text-ink">
        <b>{t(`modo.${item.mode}.nombre`)}</b> · {item.providers.map((p) => agent[p]).join(' + ')} ·{' '}
        {item.message}
        <span className="ml-3 text-sm text-muted">{new Date(item.at).toLocaleString('es-MX')}</span>
        {measured !== null && (
          <span className="ml-3 whitespace-nowrap font-semibold text-accent-ink">
            {t('turno.medidos', { n: format.format(measured) })}
          </span>
        )}
      </summary>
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
