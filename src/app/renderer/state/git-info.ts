import type { GitInfoView } from '../../../shared/contracts/ipc/channels';

// RF-PROJ-003. Todas las vistas comparten el límite de dos lecturas por segundo del mismo origen.
let tail = Promise.resolve();
let next = 0;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function requestGit(projectId: string, show: (value: GitInfoView) => void) {
  let cancelled = false;
  const unavailable = { kind: 'no_disponible', reason: 'error' } as const;
  tail = tail
    .then(async () => {
      for (let i = 0; i < 3 && !cancelled; i++) {
        if (next > Date.now()) await wait(next - Date.now());
        if (cancelled) return;
        next = Date.now() + 520;
        const r = await window.nous.projects.git(projectId);
        if (cancelled) return;
        if (!r.ok && r.error.code === 'E-RATE') {
          next = Date.now() + 1050;
          continue;
        }
        show(r.ok ? r.value : unavailable);
        return;
      }
      if (!cancelled) show(unavailable);
    })
    .catch(() => {
      if (!cancelled) show(unavailable);
    });
  return () => {
    cancelled = true;
  };
}
