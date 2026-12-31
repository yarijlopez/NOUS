import { describe, expect, it } from 'vitest';
import { memoryRunRepository } from '../../support/memory-fakes';
import type { AgentAdapter } from '../../../src/shared/contracts/agent/v1';
import {
  SimulatedAdapter,
  DEMO_PHASE_MS,
} from '../../../src/modules/nexus/infrastructure/simulated/simulated-adapter';
import { ModeTemplateRegistry, type AgentCandidate } from '../../../src/modules/core/domain/modes';
import { RunService, type RunStateChanged } from '../../../src/modules/core/application/run-service';
import {
  SimulationOrchestrator,
  type RunActivity,
  type SimParticipant,
} from '../../../src/modules/core/application/simulation-orchestrator';

const PROJECT = '9b2f6a1e-3c4d-4e5f-8a7b-1c2d3e4f5a6b';
let counter = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

function setup(slugs: string[]) {
  const repo = memoryRunRepository();
  const agents: AgentCandidate[] = slugs.map((s) => ({ id: `id-${s}`, enabled: true, simulated: true }));
  const states: RunStateChanged[] = [];
  const activity: RunActivity[] = [];
  const audit: unknown[] = [];
  const templates = new ModeTemplateRegistry();
  const runs = new RunService({
    runs: repo,
    templates,
    agents: () => Promise.resolve(agents),
    audit: (e) => Promise.resolve(audit.push(e)),
    publish: (e) => states.push(e),
    ids: { newId: uuid },
    clock: { now: () => Date.now() },
  });
  const adapters = new Map<string, AgentAdapter>();
  const orchestrator = new SimulationOrchestrator({
    runs,
    templates,
    adapterFor: (p) => {
      let a = adapters.get(p.slug);
      if (!a) adapters.set(p.slug, (a = new SimulatedAdapter()));
      return a;
    },
    publish: (a) => activity.push(a),
    newTurnId: () => `t${++counter}`,
    now: () => Date.now(),
    phaseMs: DEMO_PHASE_MS,
    separationMs: 12_000,
  });
  const participants: SimParticipant[] = slugs.map((s) => ({
    agentId: `id-${s}`,
    slug: s,
    kind: 'simulated',
  }));
  return { repo, runs, orchestrator, states, activity, participants, audit };
}

async function waitFor(cond: () => boolean, ms = 5_000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe('SimulationOrchestrator', () => {
  it('[RF-MODE-001] [RN-007] Comparar con cuatro agentes simulados llega a esperando_aprobacion y se acepta', async () => {
    const s = setup(['codex', 'claude-code', 'metis', 'cuarto']);
    const r = await s.orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'comparar',
        description: 'Comparar',
        participants: s.participants,
        pace: 'rapida',
        seed: 1,
      },
      'c1',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await waitFor(() => s.repo.runsById.get(r.value.id)?.state === 'esperando_aprobacion');
    const agentsWithEvents = new Set(
      s.activity
        .filter((a) => a.kind === 'participant.event')
        .map((a) => (a.kind === 'participant.event' ? a.agent : '')),
    );
    expect(agentsWithEvents.size).toBe(4);
    const decided = await s.orchestrator.decide(PROJECT, r.value.id, 'aceptar', 'c2');
    expect(decided.ok && decided.value.state).toBe('completada');
    expect(s.repo.log.filter((t) => t.runId === r.value.id).map((t) => t.toState)).toEqual([
      'borrador',
      'preparando_contexto',
      'en_ejecucion',
      'esperando_aprobacion',
      'completada',
    ]);
    expect(s.repo.tasks[0]?.simulated).toBe(true);
  });

  it('[RF-NEXUS-018] Fusión con tres agentes: independiente → intercambio → síntesis → resultado → separación', async () => {
    const s = setup(['codex', 'claude-code', 'metis']);
    const r = await s.orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'fusion',
        description: 'Fusión',
        participants: s.participants,
        synthesizer: 'claude-code',
        pace: 'rapida',
        seed: 73189,
      },
      'c1',
    );
    if (!r.ok) throw new Error('no arrancó');
    await waitFor(() => s.repo.runsById.get(r.value.id)?.state === 'esperando_aprobacion');
    const phases = s.activity
      .filter((a) => a.kind === 'run.phase')
      .map((a) => (a.kind === 'run.phase' ? a.phase : ''));
    expect(phases).toEqual(['independiente', 'intercambio', 'sintesis', 'resultado', 'separacion']);
    const synthesis = s.activity.filter((a) => a.kind === 'participant.event' && a.phase === 'sintesis');
    expect(new Set(synthesis.map((a) => (a.kind === 'participant.event' ? a.agent : '')))).toEqual(
      new Set(['claude-code']),
    );
    const rejected = await s.orchestrator.decide(PROJECT, r.value.id, 'rechazar', 'c2');
    expect(rejected.ok && rejected.value.state).toBe('rechazada');
  });

  it('[RF-NEXUS-018] la misma semilla produce la misma secuencia de eventos', async () => {
    const run = async () => {
      const s = setup(['codex', 'metis']);
      const r = await s.orchestrator.start(
        {
          projectId: PROJECT,
          mode: 'comparar',
          description: 'x',
          participants: s.participants,
          pace: 'rapida',
          seed: 42,
        },
        'c',
      );
      if (!r.ok) throw new Error('no arrancó');
      await waitFor(() => s.repo.runsById.get(r.value.id)?.state === 'esperando_aprobacion');
      return s.activity
        .filter((a) => a.kind === 'participant.event')
        .map((a) =>
          a.kind === 'participant.event'
            ? `${a.agent}:${a.event.type}:${'intensity' in a.event ? a.event.intensity : ''}`
            : '',
        )
        .sort();
    };
    expect(await run()).toEqual(await run());
  });

  it('[RF-CORE-008] cancelar durante la ejecución propaga a los turnos y termina en cancelada', async () => {
    const s = setup(['codex', 'claude-code']);
    const r = await s.orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'fusion',
        description: 'x',
        participants: s.participants,
        synthesizer: 'codex',
        pace: 'demostracion',
        seed: 1,
      },
      'c',
    );
    if (!r.ok) throw new Error('no arrancó');
    await waitFor(() =>
      s.activity.some((a) => a.kind === 'participant.event' && a.event.type === 'activity'),
    );
    const c = await s.orchestrator.cancel(PROJECT, r.value.id, 'c2');
    expect(c.ok && c.value.state).toBe('cancelada');
    expect(s.activity.some((a) => a.kind === 'participant.event' && a.event.type === 'turn.cancelled')).toBe(
      true,
    );
    expect(s.orchestrator.isLive(r.value.id)).toBe(false);
  });

  it('[RF-CORE-008] [RN-021] solo hay una demostración activa: dos arranques simultáneos no se pisan', async () => {
    const s = setup(['codex', 'claude-code']);
    const req = {
      projectId: PROJECT,
      mode: 'fusion' as const,
      description: 'x',
      participants: s.participants,
      synthesizer: 'codex',
      pace: 'demostracion' as const,
      seed: 1,
    };
    // Las dos llamadas llegan a la vez, como dos IPC concurrentes.
    const [a, b] = await Promise.all([s.orchestrator.start(req, 'c1'), s.orchestrator.start(req, 'c2')]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    const rejected = a.ok ? b : a;
    expect(!rejected.ok && rejected.error.code).toBe('E-CONFLICT');
    expect(s.repo.runsById.size).toBe(1);
    // Al terminar la primera, se puede iniciar otra.
    const first = a.ok ? a.value : b.ok ? b.value : null;
    if (!first) throw new Error('ninguna arrancó');
    await s.orchestrator.cancel(PROJECT, first.id, 'c3');
    const again = await s.orchestrator.start(req, 'c4');
    expect(again.ok).toBe(true);
    if (again.ok) await s.orchestrator.cancel(PROJECT, again.value.id, 'c5');
  });

  it('[RF-CORE-009] una demostración cuyo fallo no se puede persistir no bloquea las siguientes y se informa una vez', async () => {
    const s = setup(['codex', 'claude-code']);
    const errors: string[] = [];
    const phases: string[] = [];
    const unavailable = {
      initialize: () =>
        Promise.resolve({ ok: false, error: { code: 'E-PROVIDER', message: 'x', correlationId: 'c' } }),
    } as unknown as AgentAdapter;
    // La base deja de responder al guardar el fallo: la excepción sale del repositorio real de RunService.
    const append = s.repo.appendTransition.bind(s.repo);
    s.repo.appendTransition = ((...args: Parameters<typeof append>) =>
      args[3].eventType === 'fallo_no_recuperable'
        ? Promise.reject(new Error('sin base'))
        : append(...args)) as typeof s.repo.appendTransition;
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown) => unhandled.push(e);
    process.on('unhandledRejection', onUnhandled);
    try {
      const orchestrator = new SimulationOrchestrator({
        runs: s.runs,
        templates: new ModeTemplateRegistry(),
        adapterFor: () => unavailable,
        publish: (a) => {
          if (a.kind === 'run.phase') phases.push(a.phase);
        },
        newTurnId: () => `t${++counter}`,
        now: () => Date.now(),
        phaseMs: DEMO_PHASE_MS,
        separationMs: 12_000,
        onError: (event) => errors.push(event),
      });
      const req = {
        projectId: PROJECT,
        mode: 'fusion' as const,
        description: 'x',
        participants: s.participants,
        synthesizer: 'codex',
        pace: 'rapida' as const,
        seed: 1,
      };
      const first = await orchestrator.start(req, 'c1');
      if (!first.ok) throw new Error('no arrancó');
      await waitFor(() => !orchestrator.isLive(first.value.id));
      await new Promise((r) => setTimeout(r, 20));
      // Un solo aviso y un solo cierre visible, sin rechazos sin manejar.
      expect(errors).toEqual(['simulacion.fallo_sin_registrar']);
      expect(phases.filter((p) => p === 'finalizada')).toHaveLength(1);
      expect(unhandled).toEqual([]);
      const second = await orchestrator.start(req, 'c2');
      expect(second.ok).toBe(true);
      if (second.ok) await waitFor(() => !orchestrator.isLive(second.value.id));
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('[RF-CORE-007] [RF-CORE-009] una cancelación que coincide con un fallo cierra la ejecución una sola vez', async () => {
    const s = setup(['codex', 'claude-code']);
    const errors: string[] = [];
    const phases: string[] = [];
    let initialized = false;
    let failInit: (v: unknown) => void = () => undefined;
    const slow = {
      initialize: () => {
        initialized = true;
        return new Promise((r) => (failInit = r));
      },
    } as unknown as AgentAdapter;
    const orchestrator = new SimulationOrchestrator({
      runs: s.runs,
      templates: new ModeTemplateRegistry(),
      adapterFor: () => slow,
      publish: (a) => {
        if (a.kind === 'run.phase') phases.push(a.phase);
      },
      newTurnId: () => `t${++counter}`,
      now: () => Date.now(),
      phaseMs: DEMO_PHASE_MS,
      separationMs: 12_000,
      onError: (event) => errors.push(event),
    });
    const started = await orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'fusion',
        description: 'x',
        participants: s.participants,
        synthesizer: 'codex',
        pace: 'rapida',
        seed: 1,
      },
      'c1',
    );
    if (!started.ok) throw new Error('no arrancó');
    await waitFor(() => initialized);
    // La usuaria cancela mientras el agente arranca, y después el arranque falla.
    expect((await orchestrator.cancel(PROJECT, started.value.id, 'c2')).ok).toBe(true);
    failInit({ ok: false, error: { code: 'E-PROVIDER', message: 'x', correlationId: 'c' } });
    await new Promise((r) => setTimeout(r, 30));
    expect(phases.filter((p) => p === 'finalizada')).toHaveLength(1);
    expect(errors).toEqual([]);
    expect(s.repo.runsById.get(started.value.id)?.state).toBe('cancelada');
  });

  it('[RF-CORE-007] [RF-CORE-009] un fallo que llega con la ejecución en «cancelando» no produce avisos espurios', async () => {
    const s = setup(['codex', 'claude-code']);
    const errors: string[] = [];
    const phases: string[] = [];
    let failSecond: (v: unknown) => void = () => undefined;
    let releaseClose: (v: unknown) => void = () => undefined;
    let secondStarted = false;
    let closing = false;
    const adapter = {
      initialize: (r: { agentSlug: string }) => {
        if (r.agentSlug === 'codex') return Promise.resolve({ ok: true, value: undefined });
        secondStarted = true;
        return new Promise((res) => (failSecond = res));
      },
      openSession: () => Promise.resolve({ ok: true, value: { sessionId: 'sesion-codex' } }),
      closeSession: () => {
        closing = true;
        return new Promise((res) => (releaseClose = res));
      },
    } as unknown as AgentAdapter;
    const orchestrator = new SimulationOrchestrator({
      runs: s.runs,
      templates: new ModeTemplateRegistry(),
      adapterFor: () => adapter,
      publish: (a) => {
        if (a.kind === 'run.phase') phases.push(a.phase);
      },
      newTurnId: () => `t${++counter}`,
      now: () => Date.now(),
      phaseMs: DEMO_PHASE_MS,
      separationMs: 12_000,
      onError: (event) => errors.push(event),
    });
    const started = await orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'fusion',
        description: 'x',
        participants: s.participants,
        synthesizer: 'codex',
        pace: 'rapida',
        seed: 1,
      },
      'c1',
    );
    if (!started.ok) throw new Error('no arrancó');
    await waitFor(() => secondStarted);
    // La cancelación queda a medias, en «cancelando», cerrando la sesión del primer agente…
    const cancelling = orchestrator.cancel(PROJECT, started.value.id, 'c2');
    await waitFor(() => closing);
    expect(s.repo.runsById.get(started.value.id)?.state).toBe('cancelando');
    // …y entonces falla el arranque del segundo.
    failSecond({ ok: false, error: { code: 'E-PROVIDER', message: 'x', correlationId: 'c' } });
    await new Promise((r) => setTimeout(r, 20));
    releaseClose({ ok: true, value: undefined });
    expect((await cancelling).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(errors).toEqual([]);
    expect(phases.filter((p) => p === 'finalizada')).toHaveLength(1);
    expect(s.repo.runsById.get(started.value.id)?.state).toBe('cancelada');
  });

  it('[RF-MODE-001] rechaza una selección por debajo del mínimo sin crear nada', async () => {
    const s = setup(['codex']);
    const r = await s.orchestrator.start(
      {
        projectId: PROJECT,
        mode: 'fusion',
        description: 'x',
        participants: s.participants,
        pace: 'rapida',
        seed: 1,
      },
      'c',
    );
    expect(!r.ok && r.error.code).toBe('E-VALIDATION');
    expect(s.repo.runsById.size).toBe(0);
  });

  it('[RF-CORE-009] la recuperación interrumpe las ejecuciones activas y conserva borrador; una transición inválida se rechaza y audita', async () => {
    const s = setup(['codex', 'metis']);
    const created = await s.runs.create(
      {
        projectId: PROJECT,
        mode: 'comparar',
        description: 'x',
        selection: { participants: ['id-codex', 'id-metis'] },
        simulated: true,
        createdVia: 'prueba',
      },
      'c',
    );
    const draft = await s.runs.create(
      {
        projectId: PROJECT,
        mode: 'comparar',
        description: 'y',
        selection: { participants: ['id-codex', 'id-metis'] },
        simulated: true,
        createdVia: 'prueba',
      },
      'c',
    );
    if (!created.ok || !draft.ok) throw new Error('no creó');
    await s.runs.apply(PROJECT, created.value.id, { type: 'enviar' }, 'sistema', 'c');
    const interrupted = await s.runs.recover('c');
    expect(interrupted.map((r) => r.id)).toEqual([created.value.id]);
    expect(s.repo.runsById.get(draft.value.id)?.state).toBe('borrador');
    const bad = await s.runs.apply(
      PROJECT,
      created.value.id,
      { type: 'aprobar_sin_cambios' },
      'usuaria',
      'c',
    );
    expect(!bad.ok && bad.error.code).toBe('E-VALIDATION');
    expect(JSON.stringify(s.audit)).toContain('ejecucion.transicion_rechazada');
    const closed = await s.orchestrator.close(PROJECT, created.value.id, 'c');
    expect(closed.ok && closed.value.state).toBe('cancelada');
  });

  it('[RF-MEMORY-002] una ejecución no es accesible desde otro proyecto', async () => {
    const s = setup(['codex', 'metis']);
    const created = await s.runs.create(
      {
        projectId: PROJECT,
        mode: 'comparar',
        description: 'x',
        selection: { participants: ['id-codex', 'id-metis'] },
        simulated: true,
        createdVia: 'prueba',
      },
      'c',
    );
    if (!created.ok) throw new Error('no creó');
    const other = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    expect(await s.runs.get(other, created.value.id)).toBeNull();
    const r = await s.runs.apply(other, created.value.id, { type: 'enviar' }, 'usuaria', 'c');
    expect(r.ok).toBe(false);
  });
});
