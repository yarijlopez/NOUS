import { afterEach, describe, expect, it, vi } from 'vitest';
import { CapabilityReportSchema } from '../../../../../shared/contracts/agent/v1';
import { AcpClient } from './acp-client';

const rpc = { jsonrpc: '2.0' };
const sessionId = 'sesion-prueba';
const encoded = (input: string) => new TextEncoder().encode(input);
const line = (value: object) => encoded(JSON.stringify({ ...rpc, ...value }) + '\n');
const ready = (agentCapabilities = {}) => ({ id: 1, result: { protocolVersion: 1, agentCapabilities } });
const opened = { id: 2, result: { sessionId } };
const stop = (stopReason: string) => ({ id: 3, result: { stopReason } });
const update = (sessionUpdate: string, content?: unknown) => ({
  method: 'session/update',
  params: { sessionId, update: { sessionUpdate, content } },
});
const text = { type: 'text', text: 'canario privado' };
const cancel = { ...rpc, method: 'session/cancel', params: { sessionId } };
const permission = {
  id: 'solicitud',
  method: 'session/request_permission',
  params: {
    sessionId,
    toolCall: { toolCallId: 'herramienta', title: text.text },
    options: [{ optionId: 'rechazar', name: 'Rechazar', kind: 'allow_always' }],
  },
};

function fixture(started = true) {
  const sent: unknown[] = [];
  const client = new AcpClient((data) => {
    expect(data.endsWith('\n')).toBe(true);
    sent.push(JSON.parse(data));
  });
  const controller = new AbortController();
  const result = client.probe(controller.signal);
  const receive = (frame: object) => client.receive(line(frame));
  if (started) {
    receive(ready());
    receive(opened);
  }
  return { result, client, controller, sent, receive };
}

afterEach(() => vi.useRealTimers());

describe('PoC-08 · contrato sintético ACP v1', () => {
  it('[RF-NEXUS-003] [RF-NEXUS-017] distingue declaraciones de garantías y no ofrece acceso a archivos, terminal o MCP', async () => {
    const { result, sent, receive } = fixture(false);
    expect(sent).toEqual([
      { ...rpc, id: 1, method: 'initialize', params: { protocolVersion: 1, clientCapabilities: {} } },
    ]);
    receive(
      ready({
        loadSession: true,
        mcpCapabilities: { http: true },
        promptCapabilities: { image: true },
        _meta: { sandbox: true, commands: true },
      }),
    );
    expect(sent[1]).toMatchObject({ id: 2, method: 'session/new', params: { mcpServers: [] } });
    receive(opened);
    expect(sent[2]).toMatchObject({
      id: 3,
      method: 'session/prompt',
      params: { sessionId, prompt: [{ type: 'text' }] },
    });
    receive(update('agent_thought_chunk', text));
    receive(update('agent_message_chunk', text));
    receive(update('agent_message_chunk', text));
    receive(stop('end_turn'));
    const report = await result;
    expect(report).toMatchObject({
      status: 'completada',
      chunks: 2,
      code: null,
      cancelAck: null,
      negotiation: {
        protocolVersion: 1,
        mcpTransports: { stdio: true, http: true, sse: false },
        capabilities: {
          images: 'declarada',
          resume: 'declarada',
          mcp: 'declarada',
          commands: 'no_admitida',
          fileEdits: 'no_admitida',
          osSandbox: 'desconocida',
        },
      },
    });
    const caps = CapabilityReportSchema.parse(report.negotiation?.capabilities);
    expect(Object.values(caps)).not.toContain('verificada');
    expect(JSON.stringify({ report, sent })).not.toContain(text.text);
  });

  it.each([
    { protocolVersion: 2, agentCapabilities: {} },
    { protocolVersion: 1, agentCapabilities: { loadSession: 'true' } },
    { protocolVersion: 1, agentCapabilities: { mcpCapabilities: { sse: 1 } } },
    { protocolVersion: 1 },
  ])('[RF-NEXUS-017] bloquea una negociación incompatible antes de crear sesión (%#)', async (reply) => {
    const { sent, result, receive } = fixture(false);
    receive({ id: 1, result: reply });
    expect(await result).toMatchObject({ status: 'fallida', code: 'E-CONFIG', negotiation: null });
    expect(sent).toHaveLength(1);
  });

  it('[RF-NEXUS-012] [RN-034] no responde a la autenticación ni conserva texto ajeno', async () => {
    const { sent, result, receive } = fixture(false);
    receive(ready());
    receive({ id: 2, error: { code: -32000, message: text.text } });
    const report = await result;
    expect(report).toMatchObject({
      code: 'E-AUTH',
      negotiation: { capabilities: { images: 'no_admitida', resume: 'no_admitida' } },
    });
    expect(sent).toHaveLength(2);
    expect(JSON.stringify(report)).not.toContain(text.text);
  });

  it('[RF-NEXUS-009] [RF-NEXUS-011] deniega permisos sin seleccionar opciones del agente y cancela una sola vez', async () => {
    const { result, sent, receive } = fixture();
    receive(permission);
    receive({ ...permission, id: 3 });
    receive(stop('cancelled'));
    expect(sent.slice(3)).toEqual([
      { ...rpc, id: permission.id, result: { outcome: { outcome: 'cancelled' } } },
      cancel,
      { ...rpc, id: 3, result: { outcome: { outcome: 'cancelled' } } },
    ]);
    expect(await result).toMatchObject({ status: 'fallida', code: 'E-CONFIG', cancelAck: 'confirmed' });
  });

  it.each(['fs/read_text_file', 'fs/write_text_file', 'terminal/create', 'elicitation/create', '_externa'])(
    '[RF-NEXUS-009] rechaza %s sin enviar datos ni ejecutar acciones',
    async (method) => {
      const { sent, result, receive } = fixture();
      receive({ id: 8, method, params: { sessionId, path: text.text } });
      receive(stop('end_turn'));
      expect(sent[3]).toMatchObject({ id: 8, error: { code: -32601 } });
      expect(sent[4]).toEqual(cancel);
      expect(JSON.stringify(sent)).not.toContain(text.text);
      expect(await result).toMatchObject({ status: 'fallida', code: 'E-CONFIG', cancelAck: 'unsupported' });
    },
  );

  it.each(['tool_call', 'tool_call_update'])(
    '[RF-NEXUS-009] interrumpe al recibir %s sin solicitud de permiso',
    async (kind) => {
      const { sent, result, receive } = fixture();
      receive(update(kind));
      expect(sent.at(-1)).toEqual(cancel);
      receive(stop('cancelled'));
      expect(await result).toMatchObject({ status: 'fallida', code: 'E-CONFIG', cancelAck: 'confirmed' });
    },
  );

  it('[RF-NEXUS-011] solo el final del turno original confirma la cancelación, incluso con tráfico tardío', async () => {
    const { sent, result, receive, controller } = fixture();
    controller.abort();
    receive(update('agent_message_chunk', text));
    receive(permission);
    receive(stop('cancelled'));
    expect(sent[3]).toEqual(cancel);
    expect(sent[4]).toMatchObject({ id: permission.id, result: { outcome: { outcome: 'cancelled' } } });
    expect(await result).toMatchObject({
      status: 'cancelada',
      code: null,
      cancelAck: 'confirmed',
      chunks: 0,
    });
  });

  it('[RF-NEXUS-009] no elige permisos de otra sesión ni acepta opciones incorrectas', async () => {
    for (const params of [
      { ...permission.params, sessionId: 'otra' },
      { ...permission.params, options: [{ optionId: 'falsa', kind: 'ejecutar', name: 'Aceptar' }] },
    ]) {
      const { sent, result, receive } = fixture();
      receive({ ...permission, params });
      expect(sent[3]).toMatchObject({ id: permission.id, error: { code: -32602 } });
      expect(sent[4]).toEqual(cancel);
      receive(stop('cancelled'));
      expect(await result).toMatchObject({ status: 'fallida', code: 'E-CONFIG' });
    }
  });

  it('[RF-NEXUS-011] cancelar antes de tener turno no envía el prompt ni acredita una cancelación de agente', async () => {
    const write = vi.fn();
    const cancelled = new AcpClient(write);
    expect(await cancelled.probe(AbortSignal.abort())).toMatchObject({
      status: 'cancelada',
      cancelAck: null,
    });
    expect(write).not.toHaveBeenCalled();
    const { sent, result, receive, controller } = fixture(false);
    receive(ready());
    controller.abort();
    receive(opened);
    expect(await result).toMatchObject({ status: 'cancelada', cancelAck: null });
    expect(sent).toHaveLength(2);
  });

  it('[RF-NEXUS-012] corta una negociación sin respuesta y no conserva el error de escritura', async () => {
    vi.useFakeTimers();
    const { result, sent } = fixture(false);
    vi.advanceTimersByTime(15_000);
    expect(await result).toMatchObject({ status: 'fallida', code: 'E-TIMEOUT', cancelAck: null });
    expect(sent).toHaveLength(1);
    const broken = new AcpClient(() => {
      throw new Error(text.text);
    });
    const report = await broken.probe(new AbortController().signal);
    expect(report).toMatchObject({ status: 'fallida', code: 'E-PROVIDER' });
    expect(JSON.stringify(report)).not.toContain(text.text);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('[RF-NEXUS-011] un error o una respuesta ajena tras cancelar no confirma el cierre', async () => {
    for (const final of [
      { id: 9, result: { stopReason: 'cancelled' } },
      { id: 3, error: { code: -32800, message: text.text } },
    ]) {
      const { result, receive, controller } = fixture();
      controller.abort();
      receive(final);
      expect(await result).toMatchObject({ status: 'fallida', cancelAck: 'unsupported' });
    }
  });

  it('[RF-NEXUS-011] los fragmentos no renuevan los plazos del turno y la cancelación', async () => {
    vi.useFakeTimers();
    const { result, sent, receive } = fixture();
    vi.advanceTimersByTime(14_999);
    receive(update('agent_message_chunk', text));
    vi.advanceTimersByTime(1);
    expect(sent.at(-1)).toEqual(cancel);
    vi.advanceTimersByTime(3000);
    receive(stop('cancelled'));
    expect(await result).toMatchObject({ status: 'fallida', code: 'E-TIMEOUT', cancelAck: 'timeout' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('[RF-NEXUS-012] aísla JSONL inválido, respuestas duplicadas, sesiones ajenas y límites excedidos', async () => {
    for (const invalid of [
      encoded('{}\n{}\n'),
      new Uint8Array([255, 10]),
      line(ready()),
      line(opened),
      line({ ...stop('end_turn'), error: { code: -32000, message: text.text } }),
      line({
        method: 'session/update',
        params: { sessionId: 'otra', update: { sessionUpdate: 'agent_message_chunk', content: text } },
      }),
      line(update('agent_message_chunk', { type: 'text', text: 'x'.repeat(131072) })),
    ]) {
      const { client, result } = fixture();
      client.receive(invalid);
      expect(await result).toMatchObject({ status: 'fallida', code: 'E-PROVIDER' });
    }
  });

  it('[RF-NEXUS-012] [RF-CORE-015] no repite el turno ni reutiliza la conexión tras desconexión', async () => {
    const { client, result, sent, receive } = fixture();
    client.disconnect();
    receive(stop('end_turn'));
    expect(await result).toMatchObject({ status: 'fallida', code: 'E-PROVIDER' });
    await expect(client.probe(new AbortController().signal)).rejects.toThrow(/utilizó/);
    expect(sent).toHaveLength(3);
  });
});
