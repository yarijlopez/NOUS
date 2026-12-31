// Servicio de ejecuciones (RF-CORE-006, RF-CORE-009; ARCHITECTURE §14.3 y §14.5).
// Un único escritor lógico por ejecución: las transiciones de una ejecución se serializan en una cola y se
// persisten con control optimista por versión. Primero se persiste la transición; después se publica el evento.
//
// Observación M0 (OBS-M0-04): el outbox de efectos (`run_effects`) pertenece a M1. En M0 la transición y el estado
// se guardan en la misma transacción y los efectos, todos simulados e internos, se ejecutan después en proceso.
// La firma de `apply` ya devuelve los efectos como descripciones para incorporar el outbox sin cambiar Core.
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { Clock, IdGenerator } from '../../../shared/kernel/ids';
import type { RunRecord, RunRepository, TaskCreatedVia, TransitionRecord } from '../../memory/public';
import type { AuditRecordInput } from '../../sentinel/public';
import {
  validateParticipants,
  type AgentCandidate,
  type Mode,
  type ModeTemplateRegistry,
  type ParticipantSelection,
} from '../domain/modes';
import {
  isRunState,
  isTerminal,
  transition,
  type EffectSpec,
  type RunEvent,
  type RunState,
} from '../domain/run-state-machine';

export type TransitionActor = TransitionRecord['actor'];

export interface RunStateChanged {
  readonly kind: 'run.state_changed';
  readonly projectId: string;
  readonly runId: string;
  readonly from: RunState | null;
  readonly to: RunState;
  readonly event: string;
  readonly simulated: boolean;
  readonly at: string;
}

export interface RunServiceDeps {
  readonly runs: RunRepository;
  readonly templates: ModeTemplateRegistry;
  readonly agents: () => Promise<readonly AgentCandidate[]>;
  readonly audit: (entry: AuditRecordInput) => Promise<unknown>;
  readonly publish: (event: RunStateChanged) => void;
  readonly ids: IdGenerator;
  readonly clock: Clock;
}

export interface NewRunRequest {
  readonly projectId: string;
  readonly mode: Mode;
  readonly description: string;
  readonly selection: ParticipantSelection;
  readonly simulated: boolean;
  readonly createdVia: TaskCreatedVia;
}

export interface AppliedTransition {
  readonly run: RunRecord;
  readonly from: RunState;
  readonly to: RunState;
  readonly effects: readonly EffectSpec[];
}

export class RunService {
  readonly #d: RunServiceDeps;
  readonly #queues = new Map<string, Promise<unknown>>();

  constructor(deps: RunServiceDeps) {
    this.#d = deps;
  }

  async create(req: NewRunRequest, correlationId: string): Promise<Result<RunRecord>> {
    const template = this.#d.templates.get(req.mode);
    const problems = validateParticipants(template, req.selection, await this.#d.agents());
    if (problems.length)
      return fail(
        'E-VALIDATION',
        'La selección de participantes no es válida para el modo.',
        correlationId,
        problems,
      );
    if (req.createdVia === 'demostracion' && !req.simulated)
      return fail('E-VALIDATION', 'Una demostración siempre es simulada.', correlationId);
    const at = new Date(this.#d.clock.now());
    const taskId = this.#d.ids.newId();
    const runId = this.#d.ids.newId();
    const run = await this.#d.runs.createTaskAndRun(
      {
        id: taskId,
        projectId: req.projectId,
        description: req.description,
        mode: req.mode,
        requestedParticipants: {
          participants: req.selection.participants,
          synthesizer: req.selection.synthesizer ?? null,
        },
        constraints: {},
        effectiveBudget: { simulada: req.simulated },
        simulated: req.simulated,
        createdVia: req.createdVia,
        at,
      },
      { id: runId, state: 'borrador', planTemplate: `${req.mode}@1` },
      {
        fromState: null,
        toState: 'borrador',
        eventType: 'crear',
        cause: 'tarea_validada',
        actor: 'usuaria',
        actorRef: null,
        at,
      },
    );
    await this.#d.audit({
      actor: 'usuaria',
      action: 'ejecucion.creada',
      projectRef: req.projectId,
      objectKind: 'ejecucion',
      objectRef: runId,
      details: { modo: req.mode, participantes: req.selection.participants.length, simulada: req.simulated },
    });
    this.#d.publish({
      kind: 'run.state_changed',
      projectId: req.projectId,
      runId,
      from: null,
      to: 'borrador',
      event: 'crear',
      simulated: req.simulated,
      at: at.toISOString(),
    });
    return ok(run);
  }

  /** Aplica un evento a una ejecución. Serializado por ejecución; idempotente frente a duplicados. */
  apply(
    projectId: string,
    runId: string,
    event: RunEvent,
    actor: TransitionActor,
    correlationId: string,
    cause: string = event.type,
  ): Promise<Result<AppliedTransition>> {
    const previous = this.#queues.get(runId) ?? Promise.resolve();
    const next = previous.then(
      () => this.#applyNow(projectId, runId, event, actor, correlationId, cause),
      () => this.#applyNow(projectId, runId, event, actor, correlationId, cause),
    );
    this.#queues.set(runId, next);
    // El rechazo lo recibe quien llamó a apply(); esta cadena auxiliar no deja otro sin manejar.
    next
      .finally(() => {
        if (this.#queues.get(runId) === next) this.#queues.delete(runId);
      })
      .catch(() => undefined);
    return next;
  }

  async #applyNow(
    projectId: string,
    runId: string,
    event: RunEvent,
    actor: TransitionActor,
    correlationId: string,
    cause: string,
  ): Promise<Result<AppliedTransition>> {
    const run = await this.#d.runs.get(projectId, runId);
    if (!run) return fail('E-VALIDATION', 'La ejecución no existe en este proyecto.', correlationId);
    if (!isRunState(run.state)) return fail('E-INTEGRITY', 'Estado de ejecución desconocido.', correlationId);
    const result = transition(run.state, event);
    if (!result.ok) {
      if (actor === 'usuaria')
        await this.#d.audit({
          actor: 'usuaria',
          action: 'ejecucion.transicion_rechazada',
          projectRef: projectId,
          objectKind: 'ejecucion',
          objectRef: runId,
          details: { estado: run.state, evento: event.type, motivo: result.reason },
        });
      return fail(
        'E-VALIDATION',
        'Esa acción no es posible en el estado actual de la ejecución.',
        correlationId,
        [result.reason, `estado:${run.state}`],
      );
    }
    const at = new Date(this.#d.clock.now());
    const updated = await this.#d.runs.appendTransition(
      projectId,
      runId,
      run.rowVersion,
      { fromState: run.state, toState: result.to, eventType: event.type, cause, actor, actorRef: null, at },
      isTerminal(result.to),
    );
    if (!updated)
      return fail('E-CONFLICT', 'La ejecución cambió mientras se procesaba el evento.', correlationId);
    this.#d.publish({
      kind: 'run.state_changed',
      projectId,
      runId,
      from: run.state,
      to: result.to,
      event: event.type,
      simulated: run.simulated,
      at: at.toISOString(),
    });
    return ok({ run: updated, from: run.state, to: result.to, effects: result.effects });
  }

  get(projectId: string, runId: string): Promise<RunRecord | null> {
    return this.#d.runs.get(projectId, runId);
  }

  list(projectId: string, limit = 50): Promise<RunRecord[]> {
    return this.#d.runs.list(projectId, limit);
  }

  transitions(projectId: string, runId: string): Promise<TransitionRecord[]> {
    return this.#d.runs.transitions(projectId, runId);
  }

  /**
   * RecoveryService al arrancar (ARCHITECTURE §14.5, punto 2): toda ejecución activa pasa a `interrumpida` por la
   * máquina de estados. `borrador` y `en_cola` se conservan. Devuelve las ejecuciones interrumpidas.
   */
  async recover(correlationId: string): Promise<RunRecord[]> {
    const interrupted: RunRecord[] = [];
    for (const run of await this.#d.runs.listActiveForRecovery()) {
      const r = await this.apply(
        run.projectId,
        run.id,
        { type: 'interrupcion_detectada' },
        'recuperacion',
        correlationId,
        'cierre_inesperado',
      );
      if (r.ok) interrupted.push(r.value.run);
    }
    if (interrupted.length)
      await this.#d.audit({
        actor: 'sistema',
        action: 'ejecucion.recuperacion',
        details: { interrumpidas: interrupted.length },
      });
    return interrupted;
  }
}
