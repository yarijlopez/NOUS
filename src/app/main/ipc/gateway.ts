// Gateway IPC de main (ARCHITECTURE §12.2): solo canales declarados, remitente validado,
// entrada y salida validadas con Zod, frecuencia limitada y errores en la envoltura común.
import type { z } from 'zod';
import type {
  ConfirmationContext,
  ConfirmationOrigin,
  SensitiveAction,
} from '../../../modules/sentinel/public';
import type { IpcChannelName } from '../../../shared/contracts/ipc/channels';
import { fail, type Result } from '../../../shared/kernel/result';
import type { SenderFacts } from './sender';

export type ChannelKind = 'consulta' | 'orden' | 'sensible';

export interface HandlerContext {
  readonly correlationId: string;
  /** Origen verificado: webContents y marco. Vincula las confirmaciones sensibles. */
  readonly origin: ConfirmationOrigin;
}

/** Vínculo de un canal sensible con su acción: el gateway consume el token antes de ejecutar el caso de uso. */
export interface SensitiveBinding<I> {
  readonly action: SensitiveAction<unknown>;
  params(input: I): unknown;
  context(input: I): ConfirmationContext;
  token(input: I): string;
}

export interface ChannelDefinition<I, O> {
  readonly channel: IpcChannelName;
  readonly kind: ChannelKind;
  readonly input: z.ZodType<I>;
  readonly output: z.ZodType<O>;
  readonly maxPerSecond: number;
  readonly sensitive?: SensitiveBinding<I>;
  handle(input: I, ctx: HandlerContext): Promise<Result<O>> | Result<O>;
}

/** Puerto mínimo del ConfirmationService de Sentinel que usa el gateway. */
export interface ConfirmationConsumer {
  consume<P>(
    token: string,
    action: SensitiveAction<P>,
    params: P,
    context: ConfirmationContext,
    origin: ConfirmationOrigin,
    correlationId: string,
  ): Result<void>;
}

export interface IpcRegistrar<E> {
  handle(channel: string, listener: (event: E, ...args: unknown[]) => Promise<unknown>): void;
}

export interface GatewayAuditEntry {
  readonly event:
    | 'remitente_rechazado'
    | 'entrada_rechazada'
    | 'frecuencia_excedida'
    | 'fallo_interno'
    | 'confirmacion_rechazada'
    | 'salida_bloqueada_por_secreto';
  readonly channel: string;
  readonly correlationId: string;
}

export interface GatewayDeps<E> {
  readonly registrar: IpcRegistrar<E>;
  readonly senderFacts: (event: E) => SenderFacts;
  readonly isTrusted: (facts: SenderFacts) => boolean;
  readonly audit: (entry: GatewayAuditEntry) => void;
  readonly now: () => number;
  readonly newCorrelationId: () => string;
  /** Requerido para registrar canales sensibles (ARCHITECTURE §12.2, regla 4). */
  readonly confirmations?: ConfirmationConsumer;
  /** Barrera de salida: true si el valor contiene un secreto conocido; la respuesta se bloquea (RF-SENTINEL-001). */
  readonly containsSecret?: (serialized: string) => boolean;
  /** Mensaje para la usuaria si la excepción se debe a que PostgreSQL no responde; si no, null. */
  readonly databaseFailure?: (
    error: unknown,
    call: { readonly channel: string; readonly correlationId: string },
  ) => string | null;
}

export interface IpcGateway {
  register<I, O>(definition: ChannelDefinition<I, O>): void;
  readonly channels: readonly string[];
}

export function createIpcGateway<E>(deps: GatewayDeps<E>): IpcGateway {
  const channels: string[] = [];
  const windows = new Map<string, number[]>();

  const withinRate = (key: string, max: number): boolean => {
    const now = deps.now();
    const recent = (windows.get(key) ?? []).filter((t) => now - t < 1000);
    recent.push(now);
    windows.set(key, recent);
    return recent.length <= max;
  };

  return {
    channels,
    register<I, O>(def: ChannelDefinition<I, O>): void {
      if (def.kind === 'sensible' && (!def.sensitive || !deps.confirmations)) {
        // Un canal sensible exige el ConfirmationService de Sentinel y su acción vinculada (§12.2, regla 4).
        throw new Error(`El canal sensible ${def.channel} requiere confirmación nativa vinculada`);
      }
      if (def.kind !== 'sensible' && def.sensitive) throw new Error(`El canal ${def.channel} no es sensible`);
      if (channels.includes(def.channel)) throw new Error(`Canal IPC duplicado: ${def.channel}`);
      channels.push(def.channel);
      deps.registrar.handle(def.channel, async (event, ...args): Promise<Result<O>> => {
        const correlationId = deps.newCorrelationId();
        const facts = deps.senderFacts(event);
        if (!deps.isTrusted(facts)) {
          deps.audit({ event: 'remitente_rechazado', channel: def.channel, correlationId });
          return fail('E-POLICY', 'Remitente IPC no autorizado.', correlationId);
        }
        if (!withinRate(`${facts.webContentsId}:${def.channel}`, def.maxPerSecond)) {
          deps.audit({ event: 'frecuencia_excedida', channel: def.channel, correlationId });
          return fail('E-RATE', 'Demasiadas solicitudes en poco tiempo. Inténtalo de nuevo.', correlationId);
        }
        const parsed = args.length === 1 ? def.input.safeParse(args[0]) : null;
        if (!parsed?.success) {
          deps.audit({ event: 'entrada_rechazada', channel: def.channel, correlationId });
          return fail('E-VALIDATION', 'La solicitud no tiene el formato esperado.', correlationId);
        }
        const origin: ConfirmationOrigin = {
          webContentsId: facts.webContentsId,
          frameToken: facts.frameToken ?? '',
        };
        if (def.sensitive && deps.confirmations) {
          const s = def.sensitive;
          const consumed = deps.confirmations.consume(
            s.token(parsed.data),
            s.action,
            s.params(parsed.data),
            s.context(parsed.data),
            origin,
            correlationId,
          );
          if (!consumed.ok) {
            deps.audit({ event: 'confirmacion_rechazada', channel: def.channel, correlationId });
            return consumed;
          }
        }
        try {
          const result = await def.handle(parsed.data, { correlationId, origin });
          if (result.ok && !def.output.safeParse(result.value).success) {
            deps.audit({ event: 'fallo_interno', channel: def.channel, correlationId });
            return fail('E-VALIDATION', 'La respuesta interna no cumple el contrato.', correlationId);
          }
          if (deps.containsSecret?.(JSON.stringify(result))) {
            deps.audit({ event: 'salida_bloqueada_por_secreto', channel: def.channel, correlationId });
            return fail(
              'E-POLICY',
              'La respuesta contenía un dato protegido y se ha bloqueado.',
              correlationId,
            );
          }
          return result;
        } catch (error) {
          const outage = deps.databaseFailure?.(error, { channel: def.channel, correlationId });
          if (outage) return fail('E-DB', outage, correlationId);
          // Las excepciones no cruzan la frontera; el detalle queda en main (pendiente: registro de Sentinel).
          deps.audit({ event: 'fallo_interno', channel: def.channel, correlationId });
          return fail('E-CRASH', 'Fallo inesperado en NOUS. La operación no se completó.', correlationId);
        }
      });
    },
  };
}
