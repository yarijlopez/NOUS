// Cliente del agent-host en `main` (ARCHITECTURE §12.3 y §13.6; RF-SENTINEL-014).
// Correlación de peticiones, tiempos límite, validación de cada mensaje, deduplicación de eventos por clave de
// origen, latido con detección de cuelgue, reinicio acotado y cierre ordenado. Expone cada agente del host como un
// AgentAdapter remoto, de modo que Core usa siempre el mismo contrato.
import {
  decodeMessage,
  encodeMessage,
  HEARTBEAT_TIMEOUT_MS,
  HostToMainSchema,
  RESPONSE_VALUE,
  type EventKey,
  type HostOperation,
  type MainToHost,
} from '../../../../shared/contracts/agent/host-protocol';
import type {
  AdapterInfo,
  AdapterInit,
  AdapterResult,
  AgentAdapter,
  AgentEvent,
  AgentEventSink,
  AgentKind,
  ApprovalDecision,
  CancelAck,
  CancelReason,
  CapabilityReport,
  AgentDiagnostics,
  OpenSession,
  SessionRef,
  TurnRef,
  TurnRequest,
  UsageQuotaSnapshot,
} from '../../../../shared/contracts/agent/v1';

export interface HostChannel {
  post(text: string): void;
  onMessage(cb: (raw: unknown) => void): void;
  onExit(cb: (code: number | null) => void): void;
  kill(): void;
}

export type HostState = 'detenido' | 'arrancando' | 'listo' | 'colgado' | 'caido';

export interface HostClientOptions {
  readonly spawn: () => HostChannel;
  readonly requestTimeoutMs?: number;
  readonly helloTimeoutMs?: number;
  readonly heartbeatTimeoutMs?: number;
  readonly maxRestarts?: number;
  readonly onStateChange?: (state: HostState, detail?: string) => void;
  /** Se invoca cuando una instancia del host se pierde: sus turnos en curso quedan interrumpidos. */
  readonly onInstanceLost?: (instanceId: string) => void;
  readonly now?: () => number;
}

interface Pending {
  readonly op: HostOperation;
  readonly resolve: (r: AdapterResult<unknown>) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

const DEDUP_LIMIT = 10_000;

export class AgentHostClient {
  readonly #o: HostClientOptions;
  #channel: HostChannel | null = null;
  #instanceId: string | null = null;
  #state: HostState = 'detenido';
  #pending = new Map<string, Pending>();
  #sinks = new Map<string, AgentEventSink>();
  #seen = new Set<string>();
  #nextId = 1;
  #lastBeat = 0;
  #watchdog: ReturnType<typeof setInterval> | null = null;
  #restarts = 0;
  #hello: ((ok: boolean) => void) | null = null;
  #rejected = 0;
  #stopping = false;

  constructor(o: HostClientOptions) {
    this.#o = o;
  }

  get state(): HostState {
    return this.#state;
  }
  get instanceId(): string | null {
    return this.#instanceId;
  }
  get rejectedMessages(): number {
    return this.#rejected;
  }

  #setState(s: HostState, detail?: string): void {
    this.#state = s;
    this.#o.onStateChange?.(s, detail);
  }

  async start(): Promise<boolean> {
    this.#stopping = false;
    this.#setState('arrancando');
    const channel = this.#o.spawn();
    this.#channel = channel;
    const ready = new Promise<boolean>((resolve) => {
      this.#hello = resolve;
      setTimeout(() => resolve(false), this.#o.helloTimeoutMs ?? 10_000);
    });
    channel.onMessage((raw) => {
      if (this.#channel === channel) this.#receive(raw);
    });
    channel.onExit(() => {
      if (this.#channel === channel) this.#lost('caido');
    });
    const ok = await ready;
    this.#hello = null;
    if (!ok) {
      channel.kill();
      this.#lost('caido', 'sin saludo válido del host');
      return false;
    }
    this.#lastBeat = this.#now();
    this.#watchdog ??= setInterval(() => this.#checkHeartbeat(), 1_000);
    this.#setState('listo');
    return true;
  }

  #now(): number {
    return (this.#o.now ?? Date.now)();
  }

  #checkHeartbeat(): void {
    if (this.#state !== 'listo') return;
    if (this.#now() - this.#lastBeat > (this.#o.heartbeatTimeoutMs ?? HEARTBEAT_TIMEOUT_MS)) {
      this.#channel?.kill();
      this.#lost('colgado', 'latido ausente');
    }
  }

  #receive(raw: unknown): void {
    const d = decodeMessage(HostToMainSchema, raw);
    if (!d.ok) {
      this.#rejected++;
      return;
    }
    const msg = d.value;
    switch (msg.t) {
      case 'hello':
        this.#instanceId = msg.instanceId;
        this.#hello?.(true);
        return;
      case 'heartbeat':
        if (msg.instanceId === this.#instanceId) this.#lastBeat = this.#now();
        return;
      case 'response': {
        const p = this.#pending.get(msg.id);
        if (!p) return;
        this.#pending.delete(msg.id);
        clearTimeout(p.timer);
        if (!msg.ok) return p.resolve({ ok: false, code: msg.code, message: msg.message });
        const v = RESPONSE_VALUE[p.op].safeParse(msg.value);
        p.resolve(
          v.success
            ? { ok: true, value: v.data }
            : { ok: false, code: 'E-PROVIDER', message: 'Respuesta del host no válida' },
        );
        return;
      }
      case 'event':
        this.#deliver(msg.key, msg.event);
        return;
    }
  }

  #deliver(key: EventKey, event: AgentEvent): void {
    if (key.instanceId !== this.#instanceId) return;
    const dedup = `${key.instanceId}|${key.agent}|${key.sessionId}|${key.turnId}|${key.seq}`;
    if (this.#seen.has(dedup)) return;
    this.#seen.add(dedup);
    if (this.#seen.size > DEDUP_LIMIT) {
      const first = this.#seen.values().next().value;
      if (first !== undefined) this.#seen.delete(first);
    }
    const sink = this.#sinks.get(`${key.agent}|${key.turnId}`);
    if (!sink) return;
    sink(event);
    if (event.type === 'turn.completed' || event.type === 'turn.failed' || event.type === 'turn.cancelled')
      this.#sinks.delete(`${key.agent}|${key.turnId}`);
  }

  #lost(state: 'caido' | 'colgado', detail?: string): void {
    const lostInstance = this.#instanceId;
    this.#channel = null;
    this.#instanceId = null;
    for (const [id, p] of this.#pending) {
      clearTimeout(p.timer);
      p.resolve({ ok: false, code: 'E-PROVIDER', message: 'El proceso agent-host se detuvo' });
      this.#pending.delete(id);
    }
    this.#sinks.clear();
    if (this.#stopping) {
      this.#setState('detenido');
      return;
    }
    this.#setState(state, detail);
    if (lostInstance) this.#o.onInstanceLost?.(lostInstance);
    if (this.#restarts < (this.#o.maxRestarts ?? 3)) {
      this.#restarts++;
      void this.start();
    }
  }

  request(
    agent: string,
    op: HostOperation,
    payload: Record<string, unknown>,
  ): Promise<AdapterResult<unknown>> {
    const channel = this.#channel;
    if (!channel || this.#state !== 'listo')
      return Promise.resolve({
        ok: false,
        code: 'E-PROVIDER',
        message: 'El proceso agent-host no está disponible',
      });
    const id = `r${this.#nextId++}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        this.#post({ t: 'cancel', id });
        resolve({ ok: false, code: 'E-TIMEOUT', message: 'El host no respondió a tiempo' });
      }, this.#o.requestTimeoutMs ?? 10_000);
      this.#pending.set(id, { op, resolve, timer });
      try {
        this.#post({ t: 'request', id, agent, op, payload } as MainToHost);
      } catch {
        clearTimeout(timer);
        this.#pending.delete(id);
        resolve({ ok: false, code: 'E-VALIDATION', message: 'Petición demasiado grande' });
      }
    });
  }

  #post(msg: MainToHost): void {
    this.#channel?.post(encodeMessage(msg));
  }

  registerSink(agent: string, turnId: string, sink: AgentEventSink): void {
    this.#sinks.set(`${agent}|${turnId}`, sink);
  }

  unregisterSink(agent: string, turnId: string): void {
    this.#sinks.delete(`${agent}|${turnId}`);
  }

  /** Adaptador remoto para un agente concreto del host. */
  adapter(agent: string, kind: AgentKind): AgentAdapter {
    return new RemoteAgentAdapter(this, agent, kind);
  }

  async stop(deadlineMs = 3_000): Promise<void> {
    this.#stopping = true;
    if (this.#watchdog) clearInterval(this.#watchdog);
    this.#watchdog = null;
    const channel = this.#channel;
    if (!channel) {
      this.#setState('detenido');
      return;
    }
    const exited = new Promise<void>((resolve) => {
      channel.onExit(() => resolve());
      setTimeout(resolve, deadlineMs + 500);
    });
    try {
      this.#post({ t: 'shutdown', deadlineMs });
    } catch {
      // Si no se puede enviar, se termina igualmente.
    }
    await exited;
    channel.kill();
    this.#lost('caido');
  }
}

class RemoteAgentAdapter implements AgentAdapter {
  constructor(
    private readonly host: AgentHostClient,
    private readonly agent: string,
    readonly kind: AgentKind,
  ) {}

  #call<T>(op: HostOperation, payload: Record<string, unknown>): Promise<AdapterResult<T>> {
    return this.host.request(this.agent, op, payload) as Promise<AdapterResult<T>>;
  }

  initialize(init: AdapterInit): Promise<AdapterResult<AdapterInfo>> {
    return this.#call('initialize', { kind: this.kind, init });
  }
  capabilities(): Promise<AdapterResult<CapabilityReport>> {
    return this.#call('capabilities', {});
  }
  diagnose(): Promise<AdapterResult<AgentDiagnostics>> {
    return this.#call('diagnose', {});
  }
  openSession(req: OpenSession): Promise<AdapterResult<SessionRef>> {
    return this.#call('openSession', { req });
  }
  async startTurn(req: TurnRequest, sink: AgentEventSink): Promise<AdapterResult<TurnRef>> {
    this.host.registerSink(this.agent, req.turnId, sink);
    const r = await this.#call<TurnRef>('startTurn', { req });
    if (!r.ok) this.host.unregisterSink(this.agent, req.turnId);
    return r;
  }
  async resolveApproval(decision: ApprovalDecision): Promise<AdapterResult<void>> {
    const r = await this.#call<null>('resolveApproval', { decision });
    return r.ok ? { ok: true, value: undefined } : r;
  }
  cancelTurn(ref: TurnRef, reason: CancelReason): Promise<AdapterResult<CancelAck>> {
    return this.#call('cancelTurn', { ref, reason });
  }
  readUsageAndQuota(ref: SessionRef): Promise<AdapterResult<UsageQuotaSnapshot>> {
    return this.#call('readUsageAndQuota', { ref });
  }
  async closeSession(ref: SessionRef): Promise<AdapterResult<void>> {
    const r = await this.#call<null>('closeSession', { ref });
    return r.ok ? { ok: true, value: undefined } : r;
  }
  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}
