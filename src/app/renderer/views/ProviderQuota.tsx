// RF-CORTEX-015. Una lectura de uso nunca modifica el permiso para consultar.
import type { AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { Icon } from '../components/Icon';
import { t } from '../i18n/es';
import { quotaExpiry, useQuotaClock } from './quota-expiry';
import './provider-quota.css';

type AdvisorQuota = NonNullable<AdvisorStatus['quota']>;
const localTime = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const number = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
function percent(n: number) {
  if (n > 0 && n < 0.01) return '< ' + number.format(0.01);
  if (n < 100 && n > 99.99) return '> ' + number.format(99.99);
  return number.format(n);
}

function Timestamp({ value }: { value: number }) {
  return <time dateTime={new Date(value).toISOString()}>{localTime.format(value)}</time>;
}

function label({ scope, durationMins: mins }: AdvisorQuota['windows'][number], index: number) {
  const title = scope ? t(`cuota.${scope}`) : '';
  if (!mins) return title || t('cuota.ventana', { n: index + 1 });
  const [unit, value] =
    mins % 1440 === 0 ? ['day', mins / 1440] : mins % 60 === 0 ? ['hour', mins / 60] : ['minute', mins];
  const duration = new Intl.NumberFormat('es-MX', { style: 'unit', unit, unitDisplay: 'long' }).format(value);
  return title ? title + ' · ' + duration : duration;
}

function Usage({ title, used, reset }: { title: string; used: number | undefined; reset?: number | null }) {
  if (used === undefined)
    return (
      <div className="quota-line">
        <strong>{title}</strong>
        <span>{t('cuota.sinDatos')}</span>
      </div>
    );
  const spent = t('cuota.usado', { n: percent(used) });
  const left = t('cuota.restante', { n: percent(100 - used) });
  const warning =
    used === 100 ? t('cuota.agotada') : used >= 90 ? t('cuota.critica') : used >= 80 ? t('cuota.baja') : '';
  return (
    <div className="quota-window" data-severity={used >= 90 ? 'danger' : used >= 80 ? 'warning' : undefined}>
      <div className="quota-line">
        <strong>{title}</strong>
        <div className="flex flex-wrap gap-x-2">
          <span>{spent}</span>
          <strong className="quota-remaining">{left}</strong>
        </div>
      </div>
      <meter min={0} max={100} value={used} aria-label={title} aria-valuetext={spent + ', ' + left} />
      {(reset !== undefined || warning) && (
        <div className="quota-line">
          {reset !== undefined && (
            <span>
              {reset === null ? (
                t('cuota.sinFecha')
              ) : (
                <>
                  {t('cuota.renovacion')} <Timestamp value={reset} />
                </>
              )}
            </span>
          )}
          {warning && (
            <span role={used >= 90 ? 'alert' : 'status'} className="quota-warning">
              <Icon name="alert" size={13} />
              {warning}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function ProviderQuota({
  quota,
  compact = false,
}: {
  quota: AdvisorQuota | undefined;
  compact?: boolean;
}) {
  const now = useQuotaClock([quota]);
  return <QuotaReading reading={quotaExpiry(quota, now)} compact={compact} />;
}

export function QuotaReading({
  reading,
  compact = false,
}: {
  reading: ReturnType<typeof quotaExpiry>;
  compact?: boolean;
}) {
  const { quota, now, stale, previous } = reading;
  const windows = quota?.windows ?? [];

  return (
    <div className="provider-quota" data-compact={compact} role="group" aria-label={t('cuota.titulo')}>
      <div className="quota-line">
        <strong className="inline-flex items-center gap-2">
          <Icon name="layers" size={14} />
          {t('cuota.titulo')}
        </strong>
        {quota ? (
          <span>
            {t('cuota.lectura')} <Timestamp value={quota.checkedAt} />
          </span>
        ) : (
          <span>{t('cuota.sinDatos')}</span>
        )}
      </div>
      {quota && (
        <>
          {(!windows.length || stale) && <p>{t('cuota.sinDatos')}</p>}
          {!stale &&
            windows.map((w, index) => (
              <Usage
                key={index}
                title={label(w, index)}
                used={w.resetsAt !== null && w.resetsAt <= now ? undefined : w.usedPercent}
                reset={w.resetsAt}
              />
            ))}
          {previous && (
            <p role="status" className="flex items-center gap-2 text-warning">
              <Icon name="clock" size={14} />
              {t('cuota.anterior')}
            </p>
          )}
          {!previous && quota.limited && (
            <p role="alert" className="flex items-center gap-2 text-danger">
              <Icon name="alert" size={14} />
              {t('cuota.limite')}
            </p>
          )}
          {!stale && (
            <div className="quota-line border-t border-line pt-2">
              <span>{t('cuota.creditos')}</span>
              <strong>{t(`cuota.${quota.credits}`)}</strong>
            </div>
          )}
          {!stale && quota.extraUsedPercent !== undefined && (
            <Usage title={t('cuota.extra')} used={quota.extraUsedPercent} />
          )}
        </>
      )}
    </div>
  );
}
