// Protocolo main ↔ agent-host, versión 1 (ARCHITECTURE §12.3). Transporte: MessagePort del utilityProcess.
// Mensajes request/response con id, event con clave de origen estable y secuencia, cancel y latido.
// Validación con Zod en ambos extremos y límite de tamaño por mensaje.
import { z } from 'zod';
import {
  AdapterInfoSchema,
  AdapterInitSchema,
  AgentDiagnosticsSchema,
  AgentEventSchema,
  AgentKindSchema,
  AGENT_CONTRACT_VERSION,
  ApprovalDecisionSchema,
  CancelAckSchema,
  CancelReasonSchema,
  CapabilityReportSchema,
  OpenSessionSchema,
  SessionRefSchema,
  TurnRefSchema,
  TurnRequestSchema,
  UsageQuotaSnapshotSchema,
} from './v1';

export const HOST_PROTOCOL_VERSION = 1;
/** Límite de tamaño de un mensaje serializado (bytes UTF-8). Los mayores se rechazan en ambos extremos. */
export const MAX_HOST_MESSAGE_BYTES = 256 * 1024;
export const HEARTBEAT_INTERVAL_MS = 2_000;
export const HEARTBEAT_TIMEOUT_MS = 8_000;

const RequestId = z.string().regex(/^r[0-9]{1,12}$/);
const InstanceId = z.uuid();
const Slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/);

export const OPERATIONS = {
  initialize: { kind: AgentKindSchema, init: AdapterInitSchema },
  capabilities: {},
  diagnose: {},
  openSession: { req: OpenSessionSchema },
  startTurn: { req: TurnRequestSchema },
  resolveApproval: { decision: ApprovalDecisionSchema },
  cancelTurn: { ref: TurnRefSchema, reason: CancelReasonSchema },
  readUsageAndQuota: { ref: SessionRefSchema },
  closeSession: { ref: SessionRefSchema },
} as const;

export const HostRequestSchema = z.discriminatedUnion('op', [
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('initialize'),
    payload: z.strictObject(OPERATIONS.initialize),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('capabilities'),
    payload: z.strictObject({}),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('diagnose'),
    payload: z.strictObject({}),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('openSession'),
    payload: z.strictObject(OPERATIONS.openSession),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('startTurn'),
    payload: z.strictObject(OPERATIONS.startTurn),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('resolveApproval'),
    payload: z.strictObject(OPERATIONS.resolveApproval),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('cancelTurn'),
    payload: z.strictObject(OPERATIONS.cancelTurn),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('readUsageAndQuota'),
    payload: z.strictObject(OPERATIONS.readUsageAndQuota),
  }),
  z.strictObject({
    t: z.literal('request'),
    id: RequestId,
    agent: Slug,
    op: z.literal('closeSession'),
    payload: z.strictObject(OPERATIONS.closeSession),
  }),
]);
export type HostRequest = z.infer<typeof HostRequestSchema>;
export type HostOperation = HostRequest['op'];

/** Valor de respuesta por operación (validado en main al recibirlo). */
export const RESPONSE_VALUE: Record<HostOperation, z.ZodType> = {
  initialize: AdapterInfoSchema,
  capabilities: CapabilityReportSchema,
  diagnose: AgentDiagnosticsSchema,
  openSession: SessionRefSchema,
  startTurn: TurnRefSchema,
  resolveApproval: z.null(),
  cancelTurn: CancelAckSchema,
  readUsageAndQuota: UsageQuotaSnapshotSchema,
  closeSession: z.null(),
};

export const MainToHostSchema = z.union([
  HostRequestSchema,
  z.strictObject({ t: z.literal('cancel'), id: RequestId }),
  z.strictObject({ t: z.literal('shutdown'), deadlineMs: z.number().int().min(0).max(30_000) }),
]);
export type MainToHost = z.infer<typeof MainToHostSchema>;

export const EventKeySchema = z.strictObject({
  instanceId: InstanceId,
  agent: Slug,
  sessionId: z.string().max(80),
  turnId: z.string().max(80),
  seq: z.number().int().min(1),
});
export type EventKey = z.infer<typeof EventKeySchema>;

export const HostToMainSchema = z.union([
  z.strictObject({
    t: z.literal('hello'),
    protocol: z.literal(HOST_PROTOCOL_VERSION),
    contractVersion: z.literal(AGENT_CONTRACT_VERSION),
    instanceId: InstanceId,
    adapters: z.array(AgentKindSchema).max(8),
  }),
  z.strictObject({ t: z.literal('response'), id: RequestId, ok: z.literal(true), value: z.unknown() }),
  z.strictObject({
    t: z.literal('response'),
    id: RequestId,
    ok: z.literal(false),
    code: z.enum(['E-AUTH', 'E-RATE', 'E-NET', 'E-TIMEOUT', 'E-PROVIDER', 'E-CONFIG', 'E-VALIDATION']),
    message: z.string().max(2_000),
  }),
  z.strictObject({ t: z.literal('event'), key: EventKeySchema, event: AgentEventSchema }),
  z.strictObject({ t: z.literal('heartbeat'), instanceId: InstanceId, at: z.number() }),
]);
export type HostToMain = z.infer<typeof HostToMainSchema>;

const encoder = new TextEncoder();
const utf8Length = (text: string): number => encoder.encode(text).length;

/** Decodifica y valida un mensaje recibido. Rechaza los que exceden el tamaño o no cumplen el esquema. */
export function decodeMessage<T>(
  schema: z.ZodType<T>,
  raw: unknown,
): { ok: true; value: T } | { ok: false; reason: 'tamano' | 'esquema' | 'json' } {
  if (typeof raw !== 'string') return { ok: false, reason: 'esquema' };
  if (utf8Length(raw) > MAX_HOST_MESSAGE_BYTES) return { ok: false, reason: 'tamano' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'json' };
  }
  const r = schema.safeParse(parsed);
  return r.success ? { ok: true, value: r.data } : { ok: false, reason: 'esquema' };
}

/** Serializa un mensaje; lanza si excede el límite (defecto del emisor). */
export function encodeMessage(value: unknown): string {
  const text = JSON.stringify(value);
  if (utf8Length(text) > MAX_HOST_MESSAGE_BYTES) throw new Error('Mensaje de host demasiado grande');
  return text;
}
