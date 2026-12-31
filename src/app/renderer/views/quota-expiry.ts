import { useEffect, useState } from 'react';
import type { AdvisorStatus } from '../../../shared/contracts/ipc/consultations';

type Quota = AdvisorStatus['quota'];
const maxAge = 15 * 60_000;

// RF-CORTEX-015. El reloj avanza al vencer una ventana o la lectura completa, sin consultar al proveedor.
export function useQuotaClock(quotas: Quota[]) {
  const [tick, refresh] = useState(0);
  const now = Date.now();
  let next = Infinity;
  for (const quota of quotas) {
    if (!quota || quota.checkedAt > now || quota.checkedAt + maxAge <= now) continue;
    next = Math.min(next, quota.checkedAt + maxAge);
    for (const { resetsAt } of quota.windows) {
      if (resetsAt !== null && resetsAt > now) next = Math.min(next, resetsAt);
    }
  }
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => refresh((n) => n + 1), Math.max(0, next - Date.now()));
    return () => clearTimeout(timer);
  }, [next, tick]);
  return now;
}

export function quotaExpiry(quota: Quota, now: number) {
  const stale = !quota || quota.checkedAt > now || now >= quota.checkedAt + maxAge;
  const previous = stale || quota.windows.some((w) => w.resetsAt !== null && w.resetsAt <= now);
  return { quota, now, stale, previous };
}
