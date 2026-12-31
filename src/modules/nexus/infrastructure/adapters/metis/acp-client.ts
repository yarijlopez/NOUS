// RF-NEXUS-017. Cliente de laboratorio de una conexión y un turno. Sin transporte real ni registro en Nexus.
import type { AdapterErrorCode, CancelAck } from '../../../../../shared/contracts/agent/v1';
import { chunk, completion, decodeLine, negotiate, permission, session, update } from './acp-v1';

type Phase = 'idle' | 'initialize' | 'open' | 'prompt' | 'cancelling' | 'closed';
type Report = {
  negotiation: ReturnType<typeof negotiate>;
  status: 'completada' | 'cancelada' | 'fallida';
  code: AdapterErrorCode | null;
  cancelAck: CancelAck | null;
  chunks: number;
};

// Solo datos sintéticos. El futuro adaptador necesitará una raíz real validada por PathGuard.
const laboratory = 'C:\\NOUS-ACP-laboratorio';
const prompt = [{ type: 'text', text: 'Responde únicamente con la palabra prueba.' }];
const requestMs = 15_000;
const cancelMs = 3_000;

export class AcpClient {
  private phase: Phase = 'idle';
  private negotiation: Report['negotiation'] = null;
  private sessionId = '';
  private bytes = 0;
  private frames = 0;
  private chunks = 0;
  private characters = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly done = Promise.withResolvers<Report>();
  private readonly requests = new Set<number | string>();
  private failure: AdapterErrorCode | null = null;

  constructor(private readonly write: (line: string) => void) {}

  async probe(signal: AbortSignal): Promise<Report> {
    if (this.phase !== 'idle') throw new Error('La conexión ACP ya se utilizó.');
    const abort = () => this.cancel();
    signal.addEventListener('abort', abort, { once: true });
    try {
      if (signal.aborted) this.finish('cancelada');
      else this.request('initialize', 1, 'initialize', { protocolVersion: 1, clientCapabilities: {} });
      return await this.done.promise;
    } finally {
      signal.removeEventListener('abort', abort);
    }
  }

  disconnect() {
    if (this.phase !== 'idle' && this.phase !== 'closed') this.fail('E-PROVIDER');
  }

  receive(line: Uint8Array) {
    if (this.phase === 'idle' || this.phase === 'closed') return;
    this.bytes += line.byteLength;
    if (++this.frames > 512 || this.bytes > 1024 * 1024) return this.fail('E-PROVIDER');
    const frame = decodeLine(line);
    if (!frame) return this.fail('E-PROVIDER');
    if ('method' in frame) {
      if (frame.id !== undefined) return this.deny(frame.id, frame.method, frame.params);
      if (frame.method !== 'session/update') return this.fail('E-PROVIDER');
      return this.onUpdate(frame.params);
    }
    const expected = this.phase === 'initialize' ? 1 : this.phase === 'open' ? 2 : 3;
    if (frame.id !== expected) return this.fail('E-PROVIDER');
    if ('error' in frame) return this.fail(frame.error.code === -32000 ? 'E-AUTH' : 'E-PROVIDER');
    if (this.phase === 'initialize') {
      this.negotiation = negotiate(frame.result);
      if (!this.negotiation) return this.fail('E-CONFIG');
      return this.request('open', 2, 'session/new', { cwd: laboratory, mcpServers: [] });
    }
    if (this.phase === 'open') {
      const value = session.safeParse(frame.result);
      if (!value.success) return this.fail('E-PROVIDER');
      this.sessionId = value.data.sessionId;
      return this.request('prompt', 3, 'session/prompt', { sessionId: this.sessionId, prompt });
    }
    const result = completion.safeParse(frame.result);
    if (!result.success) return this.fail('E-PROVIDER');
    const stop = result.data.stopReason;
    if (this.phase === 'cancelling' && stop === 'cancelled')
      return this.finish(this.failure ? 'fallida' : 'cancelada', 'confirmed');
    if (this.phase !== 'prompt' || stop !== 'end_turn' || !this.characters) return this.fail('E-PROVIDER');
    this.finish('completada');
  }

  private onUpdate(params: unknown) {
    const parsed = update.safeParse(params);
    if (!parsed.success || parsed.data.sessionId !== this.sessionId) return this.fail('E-PROVIDER');
    const { sessionUpdate, content } = parsed.data.update;
    if (sessionUpdate === 'tool_call' || sessionUpdate === 'tool_call_update') return this.cancel('E-CONFIG');
    if (sessionUpdate !== 'agent_message_chunk' && sessionUpdate !== 'agent_thought_chunk')
      return this.cancel('E-PROVIDER');
    const text = chunk.safeParse(content);
    if (!text.success) return this.cancel('E-PROVIDER');
    // Ni el informe ni los errores contienen texto del proveedor, razonamiento o datos de permisos.
    if (this.phase === 'cancelling' || sessionUpdate === 'agent_thought_chunk') return;
    this.characters += text.data.text.length;
    if (this.characters > 64_000) return this.cancel('E-PROVIDER');
    this.chunks++;
  }

  private deny(id: number | string, method: string, params: unknown) {
    if (this.requests.has(id)) return this.fail('E-PROVIDER');
    this.requests.add(id);
    if (method === 'session/request_permission') {
      const request = permission.safeParse(params);
      // No se eligen opciones del agente, ni siquiera por su etiqueta.
      if (request.success && request.data.sessionId === this.sessionId)
        return this.cancel('E-CONFIG', { id, result: { outcome: { outcome: 'cancelled' } } });
    }
    const code = method === 'session/request_permission' ? -32602 : -32601;
    this.cancel('E-CONFIG', { id, error: { code, message: 'Operación no admitida.' } });
  }

  private request(phase: 'initialize' | 'open' | 'prompt', id: number, method: string, params: unknown) {
    this.phase = phase;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.cancel('E-TIMEOUT'), requestMs);
    this.send({ id, method, params });
  }

  private send(frame: object) {
    try {
      this.write(JSON.stringify({ jsonrpc: '2.0', ...frame }) + '\n');
    } catch {
      this.fail('E-PROVIDER');
    }
  }

  private cancel(reason: AdapterErrorCode | null = null, denial?: object) {
    if (this.phase === 'closed') return;
    // Una petición en tránsito recibe respuesta sin alterar la causa ni reiniciar el plazo.
    if (this.phase === 'cancelling') {
      if (denial) this.send(denial);
      return;
    }
    this.failure = reason;
    if (this.phase !== 'prompt') {
      if (denial) this.send(denial);
      return this.finish(reason ? 'fallida' : 'cancelada');
    }
    this.phase = 'cancelling';
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail('E-TIMEOUT', 'timeout'), cancelMs);
    if (denial) this.send(denial);
    if (this.phase === 'cancelling')
      this.send({ method: 'session/cancel', params: { sessionId: this.sessionId } });
  }

  private fail(code: AdapterErrorCode, ack?: CancelAck) {
    this.failure ??= code;
    this.finish('fallida', ack ?? (this.phase === 'cancelling' ? 'unsupported' : null));
  }

  private finish(status: Report['status'], cancelAck: CancelAck | null = null) {
    clearTimeout(this.timer);
    this.phase = 'closed';
    this.done.resolve({
      negotiation: this.negotiation,
      status,
      code: this.failure,
      cancelAck,
      chunks: this.chunks,
    });
  }
}
