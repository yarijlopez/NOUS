// Vínculos de una confirmación sensible (ARCHITECTURE §12.2, regla 4; SECURITY CT-E-07).
import { canonicalJson } from '../../../shared/kernel/canonical-json';

export interface ConfirmationContext {
  readonly projectId?: string;
  readonly runId?: string;
  readonly approvalId?: string;
  readonly entityVersion?: number;
}

/** Origen de la solicitud: webContents y marco que la pidieron. */
export interface ConfirmationOrigin {
  readonly webContentsId: number;
  readonly frameToken: string;
}

export interface PendingConfirmation {
  readonly action: string;
  readonly paramsHash: string;
  readonly context: ConfirmationContext;
  readonly origin: ConfirmationOrigin;
  readonly expiresAt: number;
}

export type ConfirmationRejection =
  'desconocido' | 'caducado' | 'accion' | 'parametros' | 'contexto' | 'origen';

export interface ConfirmationAttempt {
  readonly action: string;
  readonly paramsHash: string;
  readonly context: ConfirmationContext;
  readonly origin: ConfirmationOrigin;
  readonly now: number;
}

/** Comprueba todos los vínculos. Devuelve el primer motivo de rechazo o null si coinciden. */
export function verifyConfirmation(
  pending: PendingConfirmation | undefined,
  attempt: ConfirmationAttempt,
): ConfirmationRejection | null {
  if (!pending) return 'desconocido';
  if (attempt.now >= pending.expiresAt) return 'caducado';
  if (attempt.action !== pending.action) return 'accion';
  if (attempt.paramsHash !== pending.paramsHash) return 'parametros';
  if (canonicalJson(attempt.context) !== canonicalJson(pending.context)) return 'contexto';
  if (
    attempt.origin.webContentsId !== pending.origin.webContentsId ||
    attempt.origin.frameToken !== pending.origin.frameToken
  )
    return 'origen';
  return null;
}
