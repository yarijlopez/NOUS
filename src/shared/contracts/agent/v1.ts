// Contrato neutral de agente, versión 1 (ARCHITECTURE §13.2; RF-NEXUS-002, RF-NEXUS-010, RF-NEXUS-018).
// Común a `main` (Nexus) y a `agent-host`. Core no conoce ningún proveedor: consulta capacidades, no nombres.
// Los esquemas Zod validan cada mensaje en ambos extremos del protocolo de host (§12.3).
import { z } from 'zod';

export const AGENT_CONTRACT_VERSION = '1.0.0';

export const AgentKindSchema = z.enum(['simulated', 'codex', 'claude-code', 'metis']);
export type AgentKind = z.infer<typeof AgentKindSchema>;

const Id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/);
const Slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/);
const ShortText = z.string().max(2_000);
const LongText = z.string().max(64_000);

export const CapabilitySchema = z.enum(['verificada', 'declarada', 'desconocida', 'no_admitida']);
export type Capability = z.infer<typeof CapabilitySchema>;

export const CapabilityReportSchema = z.strictObject({
  streaming: CapabilitySchema,
  cancellation: CapabilitySchema,
  modelSelection: CapabilitySchema,
  tokenCategories: CapabilitySchema,
  fileEdits: CapabilitySchema,
  commands: CapabilitySchema,
  skills: CapabilitySchema,
  mcp: CapabilitySchema,
  osSandbox: CapabilitySchema,
  resume: CapabilitySchema,
  images: CapabilitySchema,
  budgetEnforcement: CapabilitySchema,
});
export type CapabilityReport = z.infer<typeof CapabilityReportSchema>;

export const AdapterInitSchema = z.strictObject({
  agentSlug: Slug,
  /** Semilla de los adaptadores deterministas (simulado). */
  seed: z
    .number()
    .int()
    .min(0)
    .max(2 ** 31 - 1)
    .optional(),
  /** Ritmo de la simulación: demostración (tiempos del prototipo) o rápido (pruebas). */
  pace: z.enum(['demostracion', 'rapida']).optional(),
});
export type AdapterInit = z.infer<typeof AdapterInitSchema>;

export const AdapterInfoSchema = z.strictObject({
  kind: AgentKindSchema,
  agentSlug: Slug,
  adapterVersion: z.string().max(40),
  contractVersion: z.literal(AGENT_CONTRACT_VERSION),
  simulated: z.boolean(),
});
export type AdapterInfo = z.infer<typeof AdapterInfoSchema>;

export const AgentDiagnosticsSchema = z.strictObject({
  installed: z.boolean(),
  authentication: z.enum(['no_aplica', 'correcta', 'requerida', 'desconocida']),
  effectiveConfigVerified: z.boolean(),
  guarantees: z.array(ShortText).max(32),
  notes: z.array(ShortText).max(32),
});
export type AgentDiagnostics = z.infer<typeof AgentDiagnosticsSchema>;

export const OpenSessionSchema = z.strictObject({
  projectId: z.uuid(),
  runId: z.uuid(),
  participantId: Id,
});
export type OpenSession = z.infer<typeof OpenSessionSchema>;

export const SessionRefSchema = z.strictObject({ sessionId: Id });
export type SessionRef = z.infer<typeof SessionRefSchema>;

export const TurnPhaseSchema = z.enum(['independiente', 'intercambio', 'revision', 'sintesis']);
export type TurnPhase = z.infer<typeof TurnPhaseSchema>;

export const TurnRequestSchema = z.strictObject({
  sessionId: Id,
  turnId: Id,
  phase: TurnPhaseSchema,
  role: z.string().max(40),
  prompt: LongText,
  /** Artefactos de otros participantes que recibe este turno (intercambio y síntesis). */
  inputs: z
    .array(z.strictObject({ from: Slug, summary: ShortText }))
    .max(64)
    .default([]),
});
export type TurnRequest = z.input<typeof TurnRequestSchema>;

export const TurnRefSchema = z.strictObject({ sessionId: Id, turnId: Id });
export type TurnRef = z.infer<typeof TurnRefSchema>;

export const CancelReasonSchema = z.enum(['usuaria', 'tiempo_agotado', 'cierre', 'participante']);
export type CancelReason = z.infer<typeof CancelReasonSchema>;

export const CancelAckSchema = z.enum(['confirmed', 'timeout', 'unsupported']);
export type CancelAck = z.infer<typeof CancelAckSchema>;

export const ApprovalDecisionSchema = z.strictObject({
  sessionId: Id,
  approvalId: Id,
  decision: z.enum(['aprobar', 'rechazar']),
});
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const UsageQuotaSnapshotSchema = z.strictObject({
  measurement: z.enum(['medido', 'estimado', 'no_disponible']),
  inputTokens: z.number().int().min(0).nullable(),
  outputTokens: z.number().int().min(0).nullable(),
  quota: z.null(),
});
export type UsageQuotaSnapshot = z.infer<typeof UsageQuotaSnapshotSchema>;

/** Taxonomía normalizada (RF-NEXUS-010). Cada evento lleva la secuencia local del turno. */
export const AgentEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('turn.started'), seq: z.number().int().min(1), turnId: Id }),
  z.strictObject({
    type: z.literal('message.delta'),
    seq: z.number().int().min(1),
    turnId: Id,
    text: z.string().max(8_000),
  }),
  z.strictObject({
    type: z.literal('message.completed'),
    seq: z.number().int().min(1),
    turnId: Id,
    text: LongText,
  }),
  z.strictObject({
    type: z.literal('activity'),
    seq: z.number().int().min(1),
    turnId: Id,
    /** Intensidad 0..1 de la actividad del agente: alimenta el mapa neuronal (MAP-13). */
    intensity: z.number().min(0).max(1),
    label: z.string().max(120),
  }),
  z.strictObject({
    type: z.literal('artifact.produced'),
    seq: z.number().int().min(1),
    turnId: Id,
    kind: z.enum(['propuesta', 'revision', 'sintesis']),
    summary: ShortText,
  }),
  z.strictObject({
    type: z.literal('usage.reported'),
    seq: z.number().int().min(1),
    turnId: Id,
    usage: UsageQuotaSnapshotSchema,
  }),
  z.strictObject({
    type: z.literal('warning'),
    seq: z.number().int().min(1),
    turnId: Id,
    message: ShortText,
  }),
  z.strictObject({
    type: z.literal('turn.completed'),
    seq: z.number().int().min(1),
    turnId: Id,
  }),
  z.strictObject({
    type: z.literal('turn.failed'),
    seq: z.number().int().min(1),
    turnId: Id,
    code: z.enum(['E-AUTH', 'E-RATE', 'E-NET', 'E-TIMEOUT', 'E-PROVIDER', 'E-CONFIG', 'E-VALIDATION']),
    message: ShortText,
  }),
  z.strictObject({ type: z.literal('turn.cancelled'), seq: z.number().int().min(1), turnId: Id }),
]);
export type AgentEvent = z.infer<typeof AgentEventSchema>;

/** Destino de eventos con contrapresión: `false` indica que está lleno y el adaptador debe esperar. */
export type AgentEventSink = (event: AgentEvent) => boolean;

export type AdapterErrorCode =
  'E-AUTH' | 'E-RATE' | 'E-NET' | 'E-TIMEOUT' | 'E-PROVIDER' | 'E-CONFIG' | 'E-VALIDATION';
export type AdapterResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: AdapterErrorCode; readonly message: string };

/** Contrato que implementa cada adaptador (simulado, Codex, Claude Code, METIS). */
export interface AgentAdapter {
  readonly kind: AgentKind;
  initialize(init: AdapterInit): Promise<AdapterResult<AdapterInfo>>;
  capabilities(): Promise<AdapterResult<CapabilityReport>>;
  diagnose(): Promise<AdapterResult<AgentDiagnostics>>;
  openSession(req: OpenSession): Promise<AdapterResult<SessionRef>>;
  startTurn(req: TurnRequest, sink: AgentEventSink): Promise<AdapterResult<TurnRef>>;
  resolveApproval(decision: ApprovalDecision): Promise<AdapterResult<void>>;
  cancelTurn(ref: TurnRef, reason: CancelReason): Promise<AdapterResult<CancelAck>>;
  readUsageAndQuota(ref: SessionRef): Promise<AdapterResult<UsageQuotaSnapshot>>;
  closeSession(ref: SessionRef): Promise<AdapterResult<void>>;
  shutdown(deadlineMs: number): Promise<void>;
}
