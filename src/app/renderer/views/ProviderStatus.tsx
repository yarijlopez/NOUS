import { useState } from 'react';
import type { AdvisorProvider, AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { ProviderLogin } from '../components/ProviderLogin';
import { Panel, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { t } from '../i18n/es';

const providers: AdvisorProvider[] = ['codex', 'claude-code'];

export function ProviderStatus({ projectId }: { projectId: string }) {
  const [profiles, display] = useState<AdvisorStatus[]>([]);
  const [checking, check] = useState(false);
  const [connecting, connect] = useState(false);
  const [problem, report] = useState('');
  async function refresh() {
    check(true);
    report('');
    display([]);
    try {
      const result = await Promise.all(providers.map((p) => window.nous.consult.status(projectId, p)));
      const states: AdvisorStatus[] = [];
      for (const s of result) {
        if (s.ok) states.push(s.value);
        else report(s.error.message);
      }
      display(states);
    } catch {
      report(t('perfiles.fallo'));
    } finally {
      check(false);
    }
  }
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
          const name = id === 'codex' ? 'Codex' : 'Claude Code';
          const session = profile?.authentication;
          const isolation = profile?.isolation;
          return (
            <section key={id} aria-label={name} className="rounded-[14px] border border-line p-4">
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
                <Pill variant={profile ? (profile.available ? 'good' : 'waiting') : 'neutral'}>
                  {profile
                    ? t(profile.available ? 'perfiles.disponible' : 'perfiles.bloqueado')
                    : t(checking ? 'perfiles.espera' : 'perfiles.inicial')}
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
                  <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{profile.detail}</p>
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
