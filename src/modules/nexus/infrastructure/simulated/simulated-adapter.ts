// Adaptador simulado y determinista (RF-NEXUS-018; RN-021; RNF-TEST-002).
// No invoca proveedores, no lanza procesos, no lee credenciales ni consume cuota. Todo lo que produce se marca como
// simulación. A partir de una semilla, el agente y la fase, la secuencia de eventos es reproducible.
import type {
  AdapterInfo,
  AdapterInit,
  AdapterResult,
  AgentAdapter,
  AgentDiagnostics,
  AgentEvent,
  AgentEventSink,
  CancelAck,
  CapabilityReport,
  OpenSession,
  SessionRef,
  TurnPhase,
  TurnRef,
  TurnRequest,
  UsageQuotaSnapshot,
} from '../../../../shared/contracts/agent/v1';
import { AGENT_CONTRACT_VERSION, TurnRequestSchema } from '../../../../shared/contracts/agent/v1';

export const SIMULATED_ADAPTER_VERSION = '1.0.0';

export interface Scheduler {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realScheduler: Scheduler = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** Duración de cada fase en el ritmo de demostración (ms). La síntesis cubre la mezcla de 12 s y la esfera de 4 s. */
export const DEMO_PHASE_MS: Readonly<Record<TurnPhase, number>> = {
  independiente: 6_000,
  intercambio: 3_000,
  revision: 4_000,
  sintesis: 16_000,
};
const RAPID_FACTOR = 0.01;

/** PRNG determinista (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(...parts: (string | number)[]): number {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const TEXTS: Readonly<Record<TurnPhase, readonly string[]>> = {
  independiente: [
    'Analizo la tarea y el contexto del proyecto (simulación).',
    'Propongo una solución inicial con sus supuestos (simulación).',
    'Identifico riesgos y criterios de verificación (simulación).',
  ],
  intercambio: [
    'Reviso las propuestas de los demás participantes (simulación).',
    'Señalo coincidencias y discrepancias (simulación).',
  ],
  revision: ['Reviso el resultado y anoto hallazgos (simulación).'],
  sintesis: [
    'Integro las propuestas con atribución a cada participante (simulación).',
    'Resuelvo las discrepancias y preparo el resultado (simulación).',
  ],
};

const ARTIFACT_KIND: Readonly<Record<TurnPhase, 'propuesta' | 'revision' | 'sintesis'>> = {
  independiente: 'propuesta',
  intercambio: 'revision',
  revision: 'revision',
  sintesis: 'sintesis',
};

interface ActiveTurn {
  readonly ref: TurnRef;
  readonly sink: AgentEventSink;
  timer: unknown;
  seq: number;
  done: boolean;
}

export class SimulatedAdapter implements AgentAdapter {
  readonly kind = 'simulated' as const;
  #init: AdapterInit | null = null;
  #sessions = new Map<string, { turns: number }>();
  #turns = new Map<string, ActiveTurn>();
  readonly #scheduler: Scheduler;

  constructor(scheduler: Scheduler = realScheduler) {
    this.#scheduler = scheduler;
  }

  initialize(init: AdapterInit): Promise<AdapterResult<AdapterInfo>> {
    this.#init = init;
    return Promise.resolve({
      ok: true,
      value: {
        kind: 'simulated',
        agentSlug: init.agentSlug,
        adapterVersion: SIMULATED_ADAPTER_VERSION,
        contractVersion: AGENT_CONTRACT_VERSION,
        simulated: true,
      },
    });
  }

  capabilities(): Promise<AdapterResult<CapabilityReport>> {
    return Promise.resolve({
      ok: true,
      value: {
        streaming: 'verificada',
        cancellation: 'verificada',
        modelSelection: 'no_admitida',
        tokenCategories: 'no_admitida',
        fileEdits: 'no_admitida',
        commands: 'no_admitida',
        skills: 'no_admitida',
        mcp: 'no_admitida',
        osSandbox: 'no_admitida',
        resume: 'no_admitida',
        images: 'no_admitida',
        budgetEnforcement: 'no_admitida',
      },
    });
  }

  diagnose(): Promise<AdapterResult<AgentDiagnostics>> {
    return Promise.resolve({
      ok: true,
      value: {
        installed: true,
        authentication: 'no_aplica',
        effectiveConfigVerified: true,
        guarantees: [
          'Sin procesos, sin red, sin acceso a archivos ni credenciales: solo genera eventos simulados.',
        ],
        notes: ['Agente simulado (RN-021). Sus resultados no son trabajo real.'],
      },
    });
  }

  openSession(req: OpenSession): Promise<AdapterResult<SessionRef>> {
    if (!this.#init)
      return Promise.resolve({ ok: false, code: 'E-CONFIG', message: 'Adaptador sin inicializar' });
    const sessionId = `sim-${this.#init.agentSlug}-${req.participantId}-${this.#sessions.size + 1}`.slice(
      0,
      80,
    );
    this.#sessions.set(sessionId, { turns: 0 });
    return Promise.resolve({ ok: true, value: { sessionId } });
  }

  startTurn(raw: TurnRequest, sink: AgentEventSink): Promise<AdapterResult<TurnRef>> {
    const parsed = TurnRequestSchema.safeParse(raw);
    if (!parsed.success)
      return Promise.resolve({ ok: false, code: 'E-VALIDATION', message: 'Turno no válido' });
    const req = parsed.data;
    const init = this.#init;
    const session = this.#sessions.get(req.sessionId);
    if (!init || !session)
      return Promise.resolve({ ok: false, code: 'E-CONFIG', message: 'Sesión no abierta' });
    if (this.#turns.has(req.turnId))
      return Promise.resolve({ ok: false, code: 'E-VALIDATION', message: 'Turno duplicado' });
    session.turns++;
    const rand = prng(hashSeed(init.seed ?? 73189, init.agentSlug, req.phase, session.turns));
    const factor = init.pace === 'rapida' ? RAPID_FACTOR : 1;
    const total = DEMO_PHASE_MS[req.phase] * factor * (req.phase === 'sintesis' ? 1 : 0.85 + rand() * 0.3);
    const ticks = req.phase === 'sintesis' ? 16 : 8 + Math.floor(rand() * 5);
    const texts = TEXTS[req.phase];
    const ref: TurnRef = { sessionId: req.sessionId, turnId: req.turnId };
    const turn: ActiveTurn = { ref, sink, timer: null, seq: 0, done: false };
    this.#turns.set(req.turnId, turn);

    const emit = (e: DistributiveOmit<AgentEvent, 'seq' | 'turnId'>): void => {
      turn.seq++;
      turn.sink({ ...e, seq: turn.seq, turnId: req.turnId } as AgentEvent);
    };
    const plan: (() => void)[] = [() => emit({ type: 'turn.started' })];
    for (let i = 0; i < ticks; i++) {
      const intensity = Math.round((0.35 + rand() * 0.65) * 100) / 100;
      plan.push(() => emit({ type: 'activity', intensity, label: req.phase }));
      if (i % 3 === 1) {
        const text = texts[Math.floor(rand() * texts.length)] ?? '';
        plan.push(() => emit({ type: 'message.delta', text: `${text} ` }));
      }
    }
    const inputs = req.inputs.map((x) => x.from).join(', ');
    const summary =
      req.phase === 'sintesis'
        ? `Síntesis simulada de ${init.agentSlug} con aportaciones de ${inputs || 'ningún participante'}.`
        : `${ARTIFACT_KIND[req.phase] === 'propuesta' ? 'Propuesta' : 'Revisión'} simulada de ${init.agentSlug}.`;
    const tokensIn = 400 + Math.floor(rand() * 600);
    const tokensOut = 150 + Math.floor(rand() * 350);
    plan.push(() => emit({ type: 'artifact.produced', kind: ARTIFACT_KIND[req.phase], summary }));
    plan.push(() =>
      emit({
        type: 'usage.reported',
        usage: { measurement: 'estimado', inputTokens: tokensIn, outputTokens: tokensOut, quota: null },
      }),
    );
    plan.push(() => emit({ type: 'message.completed', text: summary }));
    plan.push(() => {
      emit({ type: 'turn.completed' });
      turn.done = true;
      this.#turns.delete(req.turnId);
    });

    const step = total / plan.length;
    let index = 0;
    const next = (): void => {
      if (turn.done) return;
      const action = plan[index++];
      if (!action) return;
      action();
      if (!turn.done) turn.timer = this.#scheduler.setTimeout(next, step);
    };
    turn.timer = this.#scheduler.setTimeout(next, 0);
    return Promise.resolve({ ok: true, value: ref });
  }

  resolveApproval(): Promise<AdapterResult<void>> {
    return Promise.resolve({
      ok: false,
      code: 'E-VALIDATION',
      message: 'El agente simulado no solicita aprobaciones',
    });
  }

  cancelTurn(ref: TurnRef): Promise<AdapterResult<CancelAck>> {
    const turn = this.#turns.get(ref.turnId);
    if (!turn) return Promise.resolve({ ok: true, value: 'confirmed' });
    this.#scheduler.clearTimeout(turn.timer);
    turn.done = true;
    turn.seq++;
    turn.sink({ type: 'turn.cancelled', seq: turn.seq, turnId: ref.turnId });
    this.#turns.delete(ref.turnId);
    return Promise.resolve({ ok: true, value: 'confirmed' });
  }

  readUsageAndQuota(): Promise<AdapterResult<UsageQuotaSnapshot>> {
    return Promise.resolve({
      ok: true,
      value: { measurement: 'no_disponible', inputTokens: null, outputTokens: null, quota: null },
    });
  }

  closeSession(ref: SessionRef): Promise<AdapterResult<void>> {
    for (const [id, t] of this.#turns)
      if (t.ref.sessionId === ref.sessionId) void this.cancelTurn({ sessionId: ref.sessionId, turnId: id });
    this.#sessions.delete(ref.sessionId);
    return Promise.resolve({ ok: true, value: undefined });
  }

  async shutdown(): Promise<void> {
    for (const t of [...this.#turns.values()]) await this.cancelTurn(t.ref);
    this.#sessions.clear();
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
