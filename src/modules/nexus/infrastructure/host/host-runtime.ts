// Lógica del proceso agent-host, independiente de Electron para poder probarla (ARCHITECTURE §12.3 y §13).
// Recibe peticiones validadas, las despacha al adaptador de cada agente y publica respuestas, eventos con clave de
// origen y latidos. En M0 solo existe el adaptador simulado: los demás tipos responden E-CONFIG.
import {
  decodeMessage,
  encodeMessage,
  HEARTBEAT_INTERVAL_MS,
  HOST_PROTOCOL_VERSION,
  MainToHostSchema,
  type HostRequest,
  type HostToMain,
} from '../../../../shared/contracts/agent/host-protocol';
import {
  AGENT_CONTRACT_VERSION,
  type AdapterResult,
  type AgentAdapter,
  type AgentKind,
} from '../../../../shared/contracts/agent/v1';

export interface HostRuntimeOptions {
  readonly instanceId: string;
  readonly post: (text: string) => void;
  readonly createAdapter: (kind: AgentKind) => AgentAdapter | null;
  readonly availableKinds: readonly AgentKind[];
  readonly heartbeatMs?: number;
  readonly now?: () => number;
  readonly onFatal?: (reason: string) => void;
}

export interface HostRuntime {
  start(): void;
  receive(raw: unknown): void;
  stop(deadlineMs: number): Promise<void>;
  readonly rejectedMessages: number;
}

export function createHostRuntime(o: HostRuntimeOptions): HostRuntime {
  const adapters = new Map<string, AgentAdapter>();
  const now = o.now ?? Date.now;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let rejected = 0;
  let stopping = false;

  const send = (msg: HostToMain): void => {
    try {
      o.post(encodeMessage(msg));
    } catch {
      rejected++;
    }
  };
  const respond = (id: string, r: AdapterResult<unknown>): void => {
    if (r.ok) send({ t: 'response', id, ok: true, value: r.value ?? null });
    else send({ t: 'response', id, ok: false, code: r.code, message: r.message.slice(0, 2_000) });
  };

  async function dispatch(req: HostRequest): Promise<AdapterResult<unknown>> {
    if (req.op === 'initialize') {
      const existing = adapters.get(req.agent);
      if (existing) await existing.shutdown(1_000);
      const adapter = o.createAdapter(req.payload.kind);
      if (!adapter)
        return {
          ok: false,
          code: 'E-CONFIG',
          message: `El adaptador ${req.payload.kind} no está disponible en esta entrega`,
        };
      if (req.payload.init.agentSlug !== req.agent)
        return { ok: false, code: 'E-VALIDATION', message: 'Identidad del agente incoherente' };
      adapters.set(req.agent, adapter);
      return adapter.initialize(req.payload.init);
    }
    const adapter = adapters.get(req.agent);
    if (!adapter) return { ok: false, code: 'E-CONFIG', message: 'Agente sin inicializar en el host' };
    switch (req.op) {
      case 'capabilities':
        return adapter.capabilities();
      case 'diagnose':
        return adapter.diagnose();
      case 'openSession':
        return adapter.openSession(req.payload.req);
      case 'startTurn': {
        const sessionId = req.payload.req.sessionId;
        return adapter.startTurn(req.payload.req, (event) => {
          send({
            t: 'event',
            key: {
              instanceId: o.instanceId,
              agent: req.agent,
              sessionId,
              turnId: event.turnId,
              seq: event.seq,
            },
            event,
          });
          return true;
        });
      }
      case 'resolveApproval':
        return adapter.resolveApproval(req.payload.decision);
      case 'cancelTurn':
        return adapter.cancelTurn(req.payload.ref, req.payload.reason);
      case 'readUsageAndQuota':
        return adapter.readUsageAndQuota(req.payload.ref);
      case 'closeSession':
        return adapter.closeSession(req.payload.ref);
    }
  }

  return {
    get rejectedMessages() {
      return rejected;
    },
    start() {
      send({
        t: 'hello',
        protocol: HOST_PROTOCOL_VERSION,
        contractVersion: AGENT_CONTRACT_VERSION,
        instanceId: o.instanceId,
        adapters: [...o.availableKinds],
      });
      heartbeat = setInterval(
        () => send({ t: 'heartbeat', instanceId: o.instanceId, at: now() }),
        o.heartbeatMs ?? HEARTBEAT_INTERVAL_MS,
      );
    },
    receive(raw) {
      if (stopping) return;
      const decoded = decodeMessage(MainToHostSchema, raw);
      if (!decoded.ok) {
        rejected++;
        return;
      }
      const msg = decoded.value;
      if (msg.t === 'cancel') return; // Las peticiones del host responden de inmediato; los turnos se cancelan con cancelTurn.
      if (msg.t === 'shutdown') {
        void this.stop(msg.deadlineMs).then(() => o.onFatal?.('shutdown'));
        return;
      }
      dispatch(msg).then(
        (r) => respond(msg.id, r),
        () => respond(msg.id, { ok: false, code: 'E-PROVIDER', message: 'Error interno del adaptador' }),
      );
    },
    async stop(deadlineMs) {
      stopping = true;
      if (heartbeat) clearInterval(heartbeat);
      await Promise.race([
        Promise.all([...adapters.values()].map((a) => a.shutdown(deadlineMs))),
        new Promise((r) => setTimeout(r, deadlineMs)),
      ]);
      adapters.clear();
    },
  };
}
