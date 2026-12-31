import { useEffect, useRef, useState } from 'react';
import type { AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { t } from '../i18n/es';
import { Icon } from './Icon';

interface Props {
  projectId: string;
  profile: AdvisorStatus;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onResult: (value: AdvisorStatus) => void;
  onError: (error: string) => void;
}

export function ProviderLogin({ projectId, profile, disabled, onBusy, onResult, onError }: Props) {
  const [pending, setPending] = useState<'login' | 'cancel'>();
  const inFlight = useRef(false);
  const provider = profile.provider;
  useEffect(
    () => () => {
      if (inFlight.current) {
        void window.nous.consult.cancelLogin(projectId, provider).catch(() => undefined);
      }
    },
    [projectId, provider],
  );
  if (profile.authentication !== 'requerida') return null;
  const name = profile.provider === 'codex' ? 'Codex' : 'Claude Code';
  async function login() {
    inFlight.current = true;
    onBusy(true);
    onError('');
    setPending('login');
    try {
      const result = await window.nous.consult.login(projectId, profile.provider);
      if (result.ok) onResult(result.value);
      else onError(result.error.message);
    } catch {
      onError(t('perfiles.fallo'));
    } finally {
      inFlight.current = false;
      setPending(undefined);
      onBusy(false);
    }
  }
  async function cancel() {
    setPending('cancel');
    try {
      const r = await window.nous.consult.cancelLogin(projectId, profile.provider);
      if (!r.ok) {
        onError(r.error.message);
        if (inFlight.current) setPending('login');
      }
    } catch {
      onError(t('perfiles.fallo'));
      if (inFlight.current) setPending('login');
    }
  }
  return (
    <div className="mt-3">
      {pending && (
        <p className="mb-2 text-sm text-muted" role="status">
          {t('perfiles.pendiente')}
        </p>
      )}
      <button
        type="button"
        className="inline-flex min-h-8 items-center gap-2 rounded-control border border-line bg-accent-soft px-3 text-sm font-semibold text-accent-ink"
        onClick={() => void (pending ? cancel() : login())}
        disabled={pending ? pending === 'cancel' : disabled}
      >
        <Icon name={pending ? 'close' : 'lock'} size={14} />
        {pending
          ? t(pending === 'cancel' ? 'perfiles.cancelando' : 'perfiles.cancelar')
          : t('perfiles.iniciar', { nombre: name })}
      </button>
    </div>
  );
}
