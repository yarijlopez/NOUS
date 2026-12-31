import type { AdvisorQuota, AdvisorProvider } from '../../../../shared/contracts/advisor/v1';
import { Failure } from './transport';

// RN-033. No estima la cuota a partir de tokens y nunca recurre a crédito,
// recargas, claves, cambio de plan ni reinicios de límites.
export function usageBlock(
  quota: AdvisorQuota | undefined,
  now = Date.now(),
  provider: AdvisorProvider = 'codex',
): Failure | undefined {
  if (quota?.limited || quota?.windows.some((w) => w.usedPercent >= 100))
    return new Failure(
      'E-RATE',
      'El proveedor indica un límite alcanzado. Espera a la renovación y comprueba de nuevo.',
    );
  if (quota?.credits === 'enabled' || quota?.credits === 'available')
    return new Failure(
      'E-CONFIG',
      'El uso extra está habilitado o hay créditos adicionales disponibles. NOUS mantiene el envío en pausa para evitar gastos.',
    );
  if (
    !quota?.includedPlan ||
    quota.credits !== 'none' ||
    quota.checkedAt > now ||
    now - quota.checkedAt >= 900000 ||
    !quota.windows.some((w) => !w.scope && w.resetsAt !== null && w.resetsAt > now) ||
    quota.windows.some((w) => {
      // Claude puede informar 0 % antes de iniciar la ventana de cinco horas.
      // Solo se admite con una segunda ventana vigente y uso extra desactivado.
      if (
        provider === 'claude-code' &&
        w.durationMins === 300 &&
        w.usedPercent === 0 &&
        !w.scope &&
        w.resetsAt === null
      )
        return false;
      return !w.durationMins || !w.resetsAt || w.resetsAt <= now;
    })
  )
    return new Failure(
      'E-CONFIG',
      'No se pudo confirmar que la consulta se limite a la cuota incluida. Se mantiene en pausa.',
    );
  return undefined;
}
