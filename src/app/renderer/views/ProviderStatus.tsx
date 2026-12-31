import { useEffect, useEffectEvent, useState } from 'react';
import type { AdvisorProvider, AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { ProviderLogin } from '../components/ProviderLogin';
import { advisorChecks } from '../../../shared/kernel/advisor-checks';
import { Panel, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { t } from '../i18n/es';
import { QuotaReading } from './ProviderQuota';
import { quotaExpiry, useQuotaClock } from './quota-expiry';

const providers: AdvisorProvider[] = ['codex', 'claude-code'];

function IsolationDetails({ profile }: { profile: AdvisorStatus }) {
  const { audit } = profile;
  if (!audit) return null;
  return (
    <details className="mt-3 rounded-control border border-line text-sm">
      <summary className="min-h-8 cursor-pointer px-3 py-2 font-semibold">{t('aislamiento.detalle')}</summary>
      <div className="grid gap-2 px-3 pb-3 text-muted">
        <span className="font-mono text-xs">{t('aislamiento.revision', { revision: audit.revision })}</span>
        <p>{t(`aislamiento.${audit.result}`)}</p>
        {audit.failed && (
          <p className="flex items-center gap-2 font-semibold text-warning">
            <Icon name="alert" size={14} />
            {t('aislamiento.fallo', { id: audit.failed })}
            {' · '}
            {t(`aislamiento.${audit.failed}`)}
          </p>
        )}
        <h4 className="font-semibold text-ink">{t('aislamiento.requisitos')}</h4>
        <ul className="grid gap-1">
          {advisorChecks(profile.provider).map((id) => (
            <li
              key={id}
              className={
                'flex items-baseline gap-2 ' + (id === audit.failed ? 'text-warning font-semibold' : '')
              }
            >
              <span className="w-14 shrink-0 font-mono text-xs">{id}</span>
              {t(`aislamiento.${id}`)}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export function ProviderStatus({ projectId }: { projectId: string }) {
  const [profiles, display] = useState<AdvisorStatus[]>([]);
  const now = useQuotaClock(profiles.map((profile) => profile.quota));
  const [checking, check] = useState(false);
  const [connecting, connect] = useState(false);
  const [problem, report] = useState('');
  const [monitor, setMonitor] = useState(false);
  const connected = profiles.filter((s) => s.authentication === 'correcta').map((s) => s.provider);
  async function refresh(targets = providers) {
    check(true);
    report('');
    try {
      const result = await Promise.all(targets.map((p) => window.nous.consult.status(projectId, p)));
      const states = profiles.filter((s) => !targets.includes(s.provider));
      for (const s of result) {
        if (s.ok) states.push(s.value);
        else report(s.error.message);
      }
      display(states);
      if (!states.some((s) => s.authentication === 'correcta')) setMonitor(false);
    } catch {
      report(t('perfiles.fallo'));
      display([]);
      setMonitor(false);
    } finally {
      check(false);
    }
  }
  const checkUsage = useEffectEvent(() => {
    if (
      monitor &&
      !checking &&
      !connecting &&
      connected.length &&
      !document.hidden &&
      !document.querySelector('dialog[open], [aria-modal="true"]')
    )
      void refresh(connected);
  });
  // Optativo y limitado a esta vista y proyecto. No inicia sesiones ni envía mensajes.
  useEffect(() => {
    if (!monitor || checking || connecting) return;
    const timer = setInterval(checkUsage, 10 * 60_000);
    return () => clearInterval(timer);
  }, [monitor, checking, connecting, projectId]);
  return (
    <Panel
      title={t('perfiles.titulo')}
      actions={
        <button
          className="inline-flex min-h-8 items-center gap-2 rounded-control border border-line bg-accent-soft px-3 text-sm font-semibold text-accent-ink"
          disabled={checking || connecting}
          onClick={() => void refresh()}
        >
          <Icon name="reset" size={14} />
          {t(checking ? 'perfiles.espera' : 'perfiles.comprobar')}
        </button>
      }
    >
      <p className="text-md text-muted">{t('perfiles.intro')}</p>
      {connected.length > 0 && (
        <label className="mt-2 flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} />
          {t('cuota.monitor')}
        </label>
      )}
      {problem && (
        <p role="alert" className="mt-3 text-danger">
          {problem}
        </p>
      )}
      <div
        className="my-4 grid grid-cols-2 gap-3 max-[1150px]:grid-cols-1"
        aria-live="polite"
        aria-busy={checking}
      >
        {providers.map((id) => {
          const profile = profiles.find((p) => p.provider === id);
          const reading = quotaExpiry(profile?.quota, now);
          const recheck = profile?.available && reading.previous;
          const name = id === 'codex' ? 'Codex' : 'Claude Code';
          const session = profile?.authentication;
          const isolation = profile?.isolation;
          return (
            <section
              key={id}
              data-provider={id}
              aria-label={name}
              className="min-w-0 rounded-[14px] border border-line p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className={
                    'flex items-center gap-2 font-semibold ' +
                    (id === 'codex' ? 'text-agent-codex' : 'text-agent-claude')
                  }
                >
                  <Icon name="terminal" size={17} /> {name}
                  {profile?.version && (
                    <span className="font-mono text-sm text-muted">{profile.version}</span>
                  )}
                </h3>
                <Pill variant={!profile ? 'neutral' : profile.available && !recheck ? 'good' : 'waiting'}>
                  {!profile
                    ? t(checking ? 'perfiles.espera' : 'perfiles.inicial')
                    : recheck
                      ? t('cuota.recomprobar')
                      : t(profile.available ? 'perfiles.disponible' : 'perfiles.bloqueado')}
                </Pill>
              </div>
              <dl className="mt-4 grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-2 text-muted">
                    <Icon name="users" size={14} />
                    {t('perfiles.sesion')}
                  </dt>
                  <dd>
                    {session === 'correcta'
                      ? t('perfiles.conectado')
                      : session === 'requerida'
                        ? t('perfiles.acceso')
                        : t('perfiles.inicial')}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-2 text-muted">
                    <Icon name="shield" size={14} />
                    {t('perfiles.aislamiento')}
                  </dt>
                  <dd>
                    {isolation === 'verificado'
                      ? t('perfiles.verificado')
                      : isolation === 'pendiente'
                        ? t('perfiles.porVerificar')
                        : t('perfiles.inicial')}
                  </dd>
                </div>
              </dl>
              {profile && (
                <>
                  <QuotaReading reading={reading} />
                  <IsolationDetails profile={profile} />
                  {!recheck && (
                    <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{profile.detail}</p>
                  )}
                  <ProviderLogin
                    projectId={projectId}
                    profile={profile}
                    disabled={checking || connecting}
                    onBusy={connect}
                    onError={report}
                    onResult={(state) =>
                      display((prev) => prev.map((p) => (p.provider === state.provider ? state : p)))
                    }
                  />
                </>
              )}
            </section>
          );
        })}
      </div>
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon name="info" size={15} />
        {t('perfiles.ayuda')}
      </p>
    </Panel>
  );
}
