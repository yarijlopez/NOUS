import { useId, useState } from 'react';
import { t } from '../i18n/es';
import { Glyph } from './Glyph';
import { type Answer, agentName, chosenPatch, number, tokenLabel } from './replies';

function Metrics({ answer }: { answer: Answer }) {
  const { usage, durationMs } = answer;
  const values = [
    [t('turno.entrada'), usage.inputTokens],
    [t('turno.salida'), usage.outputTokens],
    [t('turno.lectura'), usage.breakdown?.cacheReadTokens],
    [t('turno.escritura'), usage.breakdown?.cacheWriteTokens],
    [t('turno.razonamiento'), usage.breakdown?.reasoningTokens],
  ] as const;
  return (
    <div className="compare-metrics">
      <small>
        {tokenLabel(answer)} ·{' '}
        {durationMs === null
          ? t('comparar.sinTiempo')
          : t('comparar.duracion', { n: number.format(durationMs) })}
      </small>
      <details>
        <summary>{t('comparar.detalle')}</summary>
        <dl>
          {values.map(([label, count]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{count == null ? t('estado.noDisponible') : number.format(count)}</dd>
            </div>
          ))}
        </dl>
        {usage.inputTokens !== null && usage.outputTokens !== null && (
          <small>{t('turno.estimado', { n: number.format(answer.estimatedTokens) })}</small>
        )}
      </details>
    </div>
  );
}

interface Props {
  steps: readonly Answer[];
  reviewPatch: (text: string) => void;
}

export function Comparison({ steps, reviewPatch }: Props) {
  const group = useId();
  const [choice, choose] = useState<Answer | null>(null);
  if (!steps.length) return null;
  const selected = choice && steps.includes(choice) ? choice : null;
  const patch = chosenPatch(steps, selected);
  return (
    <fieldset className="compare-results">
      <legend>{t('comparar.elegir')}</legend>
      {steps.length === 1 && (
        <p className="warn" role="status">
          {t('comparar.parcial')}
        </p>
      )}
      <div className="compare-columns">
        {steps.map((step) => {
          const name = agentName(step.provider);
          const icon = step.provider === 'codex' ? 'codex' : 'claude';
          return (
            <article key={step.provider} className="compare-answer" aria-label={name}>
              <label className={icon === 'codex' ? 'text-agent-codex' : 'text-agent-claude'}>
                <input type="radio" name={group} checked={selected === step} onChange={() => choose(step)} />
                <Glyph name={icon} />
                {name}
              </label>
              <Metrics answer={step} />
              <p className="response-text" tabIndex={0}>
                {step.text}
              </p>
            </article>
          );
        })}
      </div>
      <div className="compare-actions">
        <label>
          <input type="radio" name={group} checked={!selected} onChange={() => choose(null)} />
          {t('comparar.ninguna')}
        </label>
        {patch && (
          <button type="button" className="ai-primary" onClick={() => reviewPatch(patch.text)}>
            {t('comparar.revisar', { agente: agentName(patch.provider) })}
          </button>
        )}
      </div>
      <small role="status">
        {selected && !patch
          ? t('comparar.sinParche', { agente: agentName(selected.provider) })
          : t('comparar.local')}
      </small>
    </fieldset>
  );
}
