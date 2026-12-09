// Envoltura común de resultados (ARCHITECTURE §12.1). Las excepciones no cruzan fronteras.

/** Códigos de la taxonomía de errores de REQUIREMENTS §16.2. */
export const ERROR_CODES = [
  'E-AUTH',
  'E-RATE',
  'E-NET',
  'E-TIMEOUT',
  'E-PROVIDER',
  'E-BUDGET',
  'E-POLICY',
  'E-VALIDATION',
  'E-CONFLICT',
  'E-INTEGRITY',
  'E-DB',
  'E-DISK',
  'E-RESOURCE',
  'E-PTY',
  'E-CRASH',
  'E-CONFIG',
  'E-PROCESS',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface AppError {
  readonly code: ErrorCode;
  readonly message: string;
  readonly correlationId: string;
  readonly details?: readonly string[];
}

export type Result<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AppError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const fail = <T = never>(
  code: ErrorCode,
  message: string,
  correlationId: string,
  details?: readonly string[],
): Result<T> => ({
  ok: false,
  error: details ? { code, message, correlationId, details } : { code, message, correlationId },
});
