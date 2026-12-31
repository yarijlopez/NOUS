// PoC-08. Solo el subconjunto de ACP v1 necesario para el ensayo de texto.
import { z } from 'zod';
import { CapabilityReportSchema } from '../../../../../shared/contracts/agent/v1';

const id = z.union([z.int(), z.string().min(1).max(128)]);
const rpc = z.literal('2.0');
const inbound = z.union([
  z.strictObject({ jsonrpc: rpc, id, result: z.unknown() }),
  z.strictObject({ jsonrpc: rpc, id, error: z.object({ code: z.int(), message: z.string() }) }),
  z.strictObject({ jsonrpc: rpc, id: id.optional(), method: z.string().min(1), params: z.unknown() }),
]);

// El transporte entrega una línea completa en UTF-8. El límite se aplica antes de decodificar.
export function decodeLine(line: Uint8Array) {
  if (line.byteLength > 128 * 1024 || line.at(-1) !== 10) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(line).replace(/\r?\n$/, '');
    if (/[\r\n]/.test(text)) return null;
    const result = inbound.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

const handshake = z.object({
  protocolVersion: z.literal(1),
  agentCapabilities: z.object({
    loadSession: z.boolean().optional(),
    promptCapabilities: z.object({ image: z.boolean().optional() }).optional(),
    mcpCapabilities: z.object({ http: z.boolean().optional(), sse: z.boolean().optional() }).optional(),
  }),
});

export function negotiate(result: unknown) {
  const parsed = handshake.safeParse(result);
  if (!parsed.success) return null;
  const { protocolVersion, agentCapabilities: agent } = parsed.data;
  return {
    protocolVersion,
    // ACP v1 exige stdio. Los transportes opcionales se registran sin conectar servidores.
    mcpTransports: {
      stdio: true,
      http: agent.mcpCapabilities?.http === true,
      sse: agent.mcpCapabilities?.sse === true,
    },
    capabilities: CapabilityReportSchema.parse({
      streaming: 'declarada',
      cancellation: 'declarada',
      modelSelection: 'no_admitida',
      tokenCategories: 'no_admitida',
      fileEdits: 'no_admitida',
      commands: 'no_admitida',
      skills: 'no_admitida',
      mcp: 'declarada',
      osSandbox: 'desconocida',
      resume: agent.loadSession ? 'declarada' : 'no_admitida',
      images: agent.promptCapabilities?.image ? 'declarada' : 'no_admitida',
      budgetEnforcement: 'no_admitida',
    }),
  };
}

export const session = z.object({ sessionId: z.string().min(1).max(256) });
export const permission = session.extend({
  toolCall: z.object({ toolCallId: z.string().min(1) }),
  options: z
    .array(
      z.object({
        optionId: z.string().min(1),
        kind: z.enum(['allow_once', 'allow_always', 'reject_once', 'reject_always']),
        name: z.string(),
      }),
    )
    .max(32),
});
export const update = session.extend({
  update: z.object({ sessionUpdate: z.string(), content: z.unknown().optional() }),
});
export const chunk = z.object({ type: z.literal('text'), text: z.string().max(8_000) });
export const completion = z.object({
  stopReason: z.enum(['end_turn', 'max_tokens', 'max_turn_requests', 'refusal', 'cancelled']),
});
