// Lectura de system.getInfo por window.nous (NousClient mínimo, ARCHITECTURE §23.1).
import { useEffect, useState } from 'react';
import type { SystemInfo } from '../../../shared/contracts/ipc/channels';

export type SystemInfoState =
  | { readonly status: 'cargando' }
  | { readonly status: 'listo'; readonly info: SystemInfo }
  | { readonly status: 'error'; readonly code: string };

export function useSystemInfo(): SystemInfoState {
  const [state, setState] = useState<SystemInfoState>({ status: 'cargando' });
  useEffect(() => {
    let active = true;
    window.nous.system
      .getInfo()
      .then((r) => {
        if (active)
          setState(r.ok ? { status: 'listo', info: r.value } : { status: 'error', code: r.error.code });
      })
      .catch(() => active && setState({ status: 'error', code: 'E-CRASH' }));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
