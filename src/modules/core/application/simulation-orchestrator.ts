// Orquestación de ejecuciones simuladas (RF-NEXUS-018, RF-MODE-001, RF-CORE-006, RF-CORE-008; RN-007, RN-021).
// Recorre la plantilla del modo con el contrato neutral de Nexus: no conoce proveedores ni nombres de agente.
// Toda la actividad que publica procede de eventos reales del adaptador (MAP-13); nada se inventa en la interfaz.
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { AgentAdapter, AgentEvent, AgentKind, TurnPhase } from '../../../shared/contracts/agent/v1';
import type { RunRecord } from '../../memory/public';
import type { Mode, ModeTemplateRegistry, Primitive } from '../domain/modes';
import type { RunService } from './run-service';

export type SimulationPace = 'demostracion' | 'rapida';

export interface SimParticipant {
  readonly agentId: string;
  readonly slug: string;
  readonly kind: AgentKind;
}

export type RunPhase = TurnPhase | 'resultado' | 'separacion' | 'finalizada';

export type RunActivity =
  | {
      readonly kind: 'run.phase';
      readonly projectId: string;
      readonly runId: string;
      readonly phase: RunPhase;
      readonly participants: readonly string[];
      readonly synthesizer: string | null;
      readonly at: number;
      /** Duración prevista de la fase según el adaptador; el mapa la usa para la mezcla y la separación. */
      readonly expectedMs: number;
    }
  | {
      readonly kind: 'participant.event';
      readonly projectId: string;
      readonly runId: string;
      readonly agent: string;
      readonly phase: TurnPhase;
      readonly event: AgentEvent;
    };

export interface SimulationDeps {
  readonly runs: RunService;
  readonly templates: ModeTemplateRegistry;
  readonly adapterFor: (participant: SimParticipant) => AgentAdapter;
  readonly publish: (activity: RunActivity) => void;
  readonly newTurnId: () => string;
  readonly now: () => number;
  /** Duración prevista de cada fase del adaptador simulado en el ritmo de demostración. */
  readonly phaseMs: Readonly<Record<TurnPhase, number>>;
  readonly separationMs: number;
  /** Fallo que no se pudo registrar como transición (p. ej., sin base): se informa, nunca se silencia (COD-18). */
  readonly onError?: (event: string, detail: string) => void;
}

export interface StartSimulation {
  readonly projectId: string;
  readonly mode: Mode;
  readonly description: string;
  readonly participants: readonly SimParticipant[];
  readonly synthesizer?: string;
  readonly pace: SimulationPace;
  readonly seed: number;
}

interface LiveRun {
  readonly projectId: string;
  readonly runId: string;
  readonly participants: readonly SimParticipant[];
  readonly synthesizer: string | null;
  readonly sessions: Map<string, string>;
  readonly activeTurns: Map<string, { adapter: AgentAdapter; sessionId: string; turnId: string }>;
  readonly factor: number;
  cancelled: boolean;
  /** El fallo ya se está registrando: una segunda llamada no lo repite ni vuelve a publicar el cierre. */
  failed: boolean;
  separationTimer: ReturnType<typeof setTimeout> | null;
}

const PHASE_OF: Partial<Record<Primitive, TurnPhase>> = {
  ejecucion_independiente: 'independiente',
  intercambio: 'intercambio',
  revision_estructurada: 'revision',
  sintesis: 'sintesis',
};

export class SimulationOrchestrator {
  readonly #d: SimulationDeps;
  readonly #live = new Map<string, LiveRun>();
  /** Reserva síncrona: dos llamadas simultáneas no pueden pasar la comprobación antes de que una quede activa. */
  #starting = false;

  constructor(deps: SimulationDeps) {
    this.#d = deps;
  }

  /**
   * Crea la ejecución simulada y la lanza en segundo plano. Devuelve la ejecución en `borrador`.
   * Solo hay una demostración activa a la vez: otra con los mismos agentes reiniciaría sus adaptadores y cancelaría
   * los turnos de la primera (revisión GIT-07, hallazgo 9). Studio ya lo muestra; `main` lo impone.
   */
  async start(req: StartSimulation, correlationId: string): Promise<Result<RunRecord>> {
    if (this.active)
      return fail(
        'E-CONFLICT',
        'Ya hay una demostración en curso. Termínala o cancélala antes de iniciar otra.',
        correlationId,
      );
    this.#starting = true;
    try {
      return await this.#start(req, correlationId);
    } finally {
      this.#starting = false;
    }
  }

  async #start(req: StartSimulation, correlationId: string): Promise<Result<RunRecord>> {
    const created = await this.#d.runs.create(
      {
        projectId: req.projectId,
        mode: req.mode,
        description: req.description,
        selection: {
          participants: req.participants.map((p) => p.agentId),
          ...(req.synthesizer
            ? {
                synthesizer:
                  req.participants.find((p) => p.slug === req.synthesizer)?.agentId ?? req.synthesizer,
              }
            : {}),
        },
        simulated: true,
        createdVia: 'demostracion',
      },
      correlationId,
    );
    if (!created.ok) return created;
    const run = created.value;
    const live: LiveRun = {
      projectId: req.projectId,
      runId: run.id,
      participants: req.participants,
      synthesizer: this.#d.templates.get(req.mode).steps.some((s) => s.primitive === 'sintesis')
        ? (req.synthesizer ?? req.participants[0]?.slug ?? null)
        : null,
      sessions: new Map(),
      activeTurns: new Map(),
      factor: req.pace === 'rapida' ? 0.01 : 1,
      cancelled: false,
      failed: false,
      separationTimer: null,
    };
    this.#live.set(run.id, live);
    void this.#drive(live, req, correlationId)
      .catch((e: unknown) => {
        this.#report('simulacion.error_interno', e);
        return this.#failRun(live, correlationId, 'error_interno');
      })
      .catch((e: unknown) => this.#report('simulacion.fallo_sin_registrar', e));
    return ok(run);
  }

  get active(): boolean {
    return this.#starting || this.#live.size > 0;
  }

  hasLiveProject(projectId: string): boolean {
    return [...this.#live.values()].some((run) => run.projectId === projectId);
  }

  isLive(runId: string): boolean {
    return this.#live.has(runId);
  }

  async #drive(live: LiveRun, req: StartSimulation, corr: string): Promise<void> {
    const { projectId, runId } = live;
    const step = async (event: Parameters<RunService['apply']>[2], cause?: string) =>
      this.#d.runs.apply(projectId, runId, event, 'sistema', corr, cause);

    if (!(await step({ type: 'enviar' })).ok) return;
    for (const p of live.participants) {
      const adapter = this.#d.adapterFor(p);
      const init = await adapter.initialize({ agentSlug: p.slug, seed: req.seed, pace: req.pace });
      const session = init.ok ? await adapter.openSession({ projectId, runId, participantId: p.slug }) : init;
      if (!session.ok) {
        await this.#failRun(live, corr, `agente_no_disponible:${p.slug}`);
        return;
      }
      live.sessions.set(p.slug, session.value.sessionId);
    }
    if (live.cancelled || !(await step({ type: 'contexto_listo' })).ok) return;

    const outputs = new Map<string, string>();
    const template = this.#d.templates.get(req.mode);
    for (const s of template.steps) {
      if (live.cancelled) return;
      const phase = PHASE_OF[s.primitive];
      if (!phase) continue; // enrutamiento y rondas acotadas: una sola ronda simulada, sin turno propio.
      const actors =
        phase === 'sintesis'
          ? live.participants.filter((p) => p.slug === live.synthesizer)
          : s.role === 'autor'
            ? live.participants.slice(0, 1)
            : phase === 'revision' && req.mode === 'revision_cruzada'
              ? live.participants.slice(1)
              : live.participants;
      this.#d.publish({
        kind: 'run.phase',
        projectId,
        runId,
        phase,
        participants: live.participants.map((p) => p.slug),
        synthesizer: live.synthesizer,
        at: this.#d.now(),
        expectedMs: this.#d.phaseMs[phase] * live.factor,
      });
      const results = await Promise.all(
        actors.map((p) =>
          this.#turn(
            live,
            p,
            phase,
            s.role ?? 'participante',
            [...outputs].filter(([from]) => from !== p.slug),
          ),
        ),
      );
      if (live.cancelled) return;
      if (results.some((r) => r === null)) {
        await this.#failRun(live, corr, 'turno_fallido');
        return;
      }
      results.forEach((summary, i) => {
        const a = actors[i];
        if (a && summary) outputs.set(a.slug, summary);
      });
    }

    const ready = await step({ type: 'decision_requerida', cause: 'resultado_listo' }, 'resultado_listo');
    if (!ready.ok) return;
    const at = this.#d.now();
    const base = {
      kind: 'run.phase' as const,
      projectId,
      runId,
      participants: live.participants.map((p) => p.slug),
      synthesizer: live.synthesizer,
    };
    this.#d.publish({ ...base, phase: 'resultado', at, expectedMs: 0 });
    if (live.synthesizer) {
      // Separación gradual tras la síntesis, conservando la identidad de cada red (RF-UX-005).
      this.#d.publish({ ...base, phase: 'separacion', at, expectedMs: this.#d.separationMs * live.factor });
    }
    await this.#closeSessions(live);
  }

  /** Ejecuta un turno y espera su final. Devuelve el resumen del artefacto o null si falla. */
  #turn(
    live: LiveRun,
    p: SimParticipant,
    phase: TurnPhase,
    role: string,
    inputs: [string, string][],
  ): Promise<string | null> {
    const adapter = this.#d.adapterFor(p);
    const sessionId = live.sessions.get(p.slug);
    if (!sessionId) return Promise.resolve(null);
    const turnId = this.#d.newTurnId();
    return new Promise((resolve) => {
      let summary = '';
      const key = `${p.slug}|${turnId}`;
      void adapter
        .startTurn(
          {
            sessionId,
            turnId,
            phase,
            role,
            prompt: `Tarea simulada (${phase}).`,
            inputs: inputs.map(([from, s]) => ({ from, summary: s.slice(0, 2_000) })),
          },
          (event) => {
            this.#d.publish({
              kind: 'participant.event',
              projectId: live.projectId,
              runId: live.runId,
              agent: p.slug,
              phase,
              event,
            });
            if (event.type === 'artifact.produced') summary = event.summary;
            if (event.type === 'turn.completed') {
              live.activeTurns.delete(key);
              resolve(summary || `Resultado simulado de ${p.slug}`);
            }
            if (event.type === 'turn.failed' || event.type === 'turn.cancelled') {
              live.activeTurns.delete(key);
              resolve(null);
            }
            return true;
          },
        )
        .then((r) => {
          if (!r.ok) resolve(null);
          else live.activeTurns.set(key, { adapter, sessionId, turnId });
        });
    });
  }

  /** Decisión de la usuaria sobre el resultado (RF-CORE-012): aceptar sin cambios o rechazarlo. */
  async decide(
    projectId: string,
    runId: string,
    decision: 'aceptar' | 'rechazar',
    corr: string,
  ): Promise<Result<RunRecord>> {
    const r = await this.#d.runs.apply(
      projectId,
      runId,
      { type: decision === 'aceptar' ? 'aprobar_sin_cambios' : 'rechazar_resultado' },
      'usuaria',
      corr,
    );
    if (!r.ok) return r;
    this.#finish(runId, projectId);
    return ok(r.value.run);
  }

  /** Cancelación de la ejecución (RF-CORE-008): propaga a todos los turnos y confirma. */
  async cancel(projectId: string, runId: string, corr: string): Promise<Result<RunRecord>> {
    const r = await this.#d.runs.apply(projectId, runId, { type: 'cancelar' }, 'usuaria', corr);
    if (!r.ok) return r;
    const live = this.#live.get(runId);
    if (live) {
      live.cancelled = true;
      await Promise.all(
        [...live.activeTurns.values()].map((t) =>
          t.adapter.cancelTurn({ sessionId: t.sessionId, turnId: t.turnId }, 'usuaria'),
        ),
      );
      live.activeTurns.clear();
      await this.#closeSessions(live);
    }
    const done = await this.#d.runs.apply(
      projectId,
      runId,
      { type: 'cancelacion_confirmada' },
      'sistema',
      corr,
    );
    this.#finish(runId, projectId);
    return done.ok ? ok(done.value.run) : fail(done.error.code, done.error.message, corr);
  }

  /** Cierre de una ejecución interrumpida (ARCHITECTURE §14.5, punto 6). */
  async close(projectId: string, runId: string, corr: string): Promise<Result<RunRecord>> {
    const r = await this.#d.runs.apply(projectId, runId, { type: 'cerrar' }, 'usuaria', corr);
    return r.ok ? ok(r.value.run) : r;
  }

  /** El host de agentes se perdió: sus turnos en curso quedan interrumpidos (ARCHITECTURE §12.3). */
  async hostLost(corr: string): Promise<void> {
    for (const live of [...this.#live.values()]) {
      if (live.activeTurns.size === 0) continue;
      live.cancelled = true;
      live.activeTurns.clear();
      await this.#d.runs.apply(
        live.projectId,
        live.runId,
        { type: 'interrupcion_detectada' },
        'sistema',
        corr,
        'host_caido',
      );
      this.#finish(live.runId, live.projectId);
    }
  }

  /** Cierre ordenado de NOUS: cancela los turnos simulados en curso; las ejecuciones quedan para la recuperación. */
  async shutdown(): Promise<void> {
    for (const live of this.#live.values()) {
      live.cancelled = true;
      if (live.separationTimer) clearTimeout(live.separationTimer);
      await Promise.all(
        [...live.activeTurns.values()].map((t) =>
          t.adapter.cancelTurn({ sessionId: t.sessionId, turnId: t.turnId }, 'cierre'),
        ),
      );
    }
    this.#live.clear();
  }

  async #closeSessions(live: LiveRun): Promise<void> {
    await Promise.all(
      live.participants.map(async (p) => {
        const sessionId = live.sessions.get(p.slug);
        if (sessionId) await this.#d.adapterFor(p).closeSession({ sessionId });
      }),
    );
    live.sessions.clear();
  }

  /** Registra el fallo una sola vez. No lanza: lo que no se pueda persistir se informa por `onError`. */
  async #failRun(live: LiveRun, corr: string, cause: string): Promise<void> {
    // Ya cerrada (por ejemplo, cancelada mientras tanto) o con el fallo ya en curso: no hay nada que registrar.
    if (live.failed || this.#live.get(live.runId) !== live) return;
    live.failed = true;
    live.cancelled = true;
    try {
      const r = await this.#d.runs.apply(
        live.projectId,
        live.runId,
        { type: 'fallo_no_recuperable' },
        'sistema',
        corr,
        cause,
      );
      if (!r.ok) {
        // Si una cancelación se adelantó (`cancelando` o `cancelada`), el rechazo es el esperado: no hay nada que avisar.
        const now = await this.#d.runs.get(live.projectId, live.runId);
        if (now?.state !== 'cancelando' && now?.state !== 'cancelada')
          this.#report('simulacion.fallo_sin_registrar', r.error);
      }
    } catch (e) {
      this.#report('simulacion.fallo_sin_registrar', e);
    } finally {
      // Aunque no se pueda persistir el fallo, la ejecución deja de estar activa y no bloquea las siguientes.
      this.#finish(live.runId, live.projectId);
    }
  }

  #report(event: string, e: unknown): void {
    const detail =
      e instanceof Error
        ? e.message
        : typeof e === 'object' && e !== null && 'code' in e
          ? String((e as { code: unknown }).code)
          : String(e);
    this.#d.onError?.(event, detail);
  }

  /** Cierra una ejecución activa una sola vez: la cancelación y un fallo simultáneos no publican dos cierres. */
  #finish(runId: string, projectId: string): void {
    const live = this.#live.get(runId);
    if (!live) return;
    if (live.separationTimer) clearTimeout(live.separationTimer);
    this.#live.delete(runId);
    this.#d.publish({
      kind: 'run.phase',
      projectId,
      runId,
      phase: 'finalizada',
      participants: live.participants.map((p) => p.slug),
      synthesizer: live.synthesizer,
      at: this.#d.now(),
      expectedMs: 0,
    });
  }
}
