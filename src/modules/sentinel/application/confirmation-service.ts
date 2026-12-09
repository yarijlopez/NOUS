// Confirmaciones sensibles con diálogo nativo de main y token de un solo uso (RF-STUDIO-008, RN-027).
// El renderer solo puede pedir la confirmación; nunca la concede.
import { canonicalJson } from '../../../shared/kernel/canonical-json';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import {
  verifyConfirmation,
  type ConfirmationContext,
  type ConfirmationOrigin,
  type PendingConfirmation,
} from '../domain/confirmation';

export interface ConfirmationText {
  readonly title: string;
  readonly message: string;
  readonly detail: string;
}

/** Acción sensible registrada por main: el texto del diálogo se genera aquí, nunca en el renderer. */
export interface SensitiveAction<P> {
  readonly id: string;
  describe(params: P): ConfirmationText;
}

/** Puerto: diálogo nativo de confirmación que muestra main. */
export interface ConfirmationPrompt {
  confirm(origin: ConfirmationOrigin, text: ConfirmationText): Promise<boolean>;
}

export interface ConfirmationCrypto {
  sha256(text: string): string;
  randomToken(): string;
}

export interface Clock {
  now(): number;
}

export interface ConfirmationAuditEntry {
  readonly event: 'emitida' | 'denegada_por_usuaria' | 'consumida' | 'rechazada';
  readonly action: string;
  readonly correlationId: string;
  readonly reason?: string;
}

export interface ConfirmationServiceDeps {
  readonly prompt: ConfirmationPrompt;
  readonly crypto: ConfirmationCrypto;
  readonly clock: Clock;
  readonly audit: (entry: ConfirmationAuditEntry) => void;
  readonly ttlMs: number;
}

export interface IssuedConfirmation {
  readonly token: string;
  readonly expiresAt: number;
}

export class ConfirmationService {
  readonly #pending = new Map<string, PendingConfirmation>();
  readonly #deps: ConfirmationServiceDeps;

  constructor(deps: ConfirmationServiceDeps) {
    if (deps.ttlMs <= 0) throw new RangeError('La vigencia de una confirmación debe ser positiva');
    this.#deps = deps;
  }

  #hash<P>(action: SensitiveAction<P>, params: P): string {
    return this.#deps.crypto.sha256(canonicalJson({ action: action.id, params }));
  }

  async request<P>(
    action: SensitiveAction<P>,
    params: P,
    context: ConfirmationContext,
    origin: ConfirmationOrigin,
    correlationId: string,
  ): Promise<Result<IssuedConfirmation>> {
    const paramsHash = this.#hash(action, params);
    const accepted = await this.#deps.prompt.confirm(origin, action.describe(params));
    if (!accepted) {
      this.#deps.audit({ event: 'denegada_por_usuaria', action: action.id, correlationId });
      return fail('E-POLICY', 'La acción no se confirmó en el diálogo de NOUS.', correlationId);
    }
    this.#purgeExpired();
    const token = this.#deps.crypto.randomToken();
    const expiresAt = this.#deps.clock.now() + this.#deps.ttlMs;
    this.#pending.set(token, { action: action.id, paramsHash, context, origin, expiresAt });
    this.#deps.audit({ event: 'emitida', action: action.id, correlationId });
    return ok({ token, expiresAt });
  }

  /** Consume el token de forma atómica: cualquier intento, válido o no, lo invalida. */
  consume<P>(
    token: string,
    action: SensitiveAction<P>,
    params: P,
    context: ConfirmationContext,
    origin: ConfirmationOrigin,
    correlationId: string,
  ): Result<void> {
    const pending = this.#pending.get(token);
    this.#pending.delete(token);
    const reason = verifyConfirmation(pending, {
      action: action.id,
      paramsHash: this.#hash(action, params),
      context,
      origin,
      now: this.#deps.clock.now(),
    });
    if (reason) {
      this.#deps.audit({ event: 'rechazada', action: action.id, correlationId, reason });
      return fail('E-POLICY', 'La confirmación no es válida para esta acción.', correlationId, [reason]);
    }
    this.#deps.audit({ event: 'consumida', action: action.id, correlationId });
    return ok(undefined);
  }

  get pendingCount(): number {
    this.#purgeExpired();
    return this.#pending.size;
  }

  #purgeExpired(): void {
    const now = this.#deps.clock.now();
    for (const [token, p] of this.#pending) if (now >= p.expiresAt) this.#pending.delete(token);
  }
}
