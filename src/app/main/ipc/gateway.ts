// Gateway IPC de main (ARCHITECTURE §12.2): solo canales declarados, remitente validado,
// entrada y salida validadas con Zod, frecuencia limitada y errores en la envoltura común.
import type { z } from 'zod';
import type { IpcChannelName } from '../../../shared/contracts/ipc/channels';
import { fail, type Result } from '../../../shared/kernel/result';
import type { SenderFacts } from './sender';

export type ChannelKind = 'consulta' | 'orden' | 'sensible';

export interface ChannelDefinition<I, O> {
  readonly channel: IpcChannelName;
  readonly kind: ChannelKind;
  readonly input: z.ZodType<I>;
  readonly output: z.ZodType<O>;
  readonly maxPerSecond: number;
  handle(input: I, ctx: { readonly correlationId: string }): Promise<Result<O>> | Result<O>;
}

export interface IpcRegistrar<E> {
  handle(channel: string, listener: (event: E, ...args: unknown[]) => Promise<unknown>): void;
}

export interface GatewayAuditEntry {
  readonly event: 'remitente_rechazado' | 'entrada_rechazada' | 'frecuencia_excedida' | 'fallo_interno';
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
      if (def.kind === 'sensible') {
        // Los canales sensibles exigen el ConfirmationService de Sentinel (§12.2, regla 4); aún no hay ninguno.
        throw new Error(`El canal sensible ${def.channel} requiere confirmación nativa vinculada`);
      }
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
        try {
          const result = await def.handle(parsed.data, { correlationId });
          if (result.ok && !def.output.safeParse(result.value).success) {
            deps.audit({ event: 'fallo_interno', channel: def.channel, correlationId });
            return fail('E-VALIDATION', 'La respuesta interna no cumple el contrato.', correlationId);
          }
          return result;
        } catch {
          // Las excepciones no cruzan la frontera; el detalle queda en main (pendiente: registro de Sentinel).
          deps.audit({ event: 'fallo_interno', channel: def.channel, correlationId });
          return fail('E-CRASH', 'Fallo inesperado en NOUS. La operación no se completó.', correlationId);
        }
      });
    },
  };
}
