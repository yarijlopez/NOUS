import { describe, expect, it } from 'vitest';
import { MAX_HOST_MESSAGE_BYTES } from '../../../src/shared/contracts/agent/host-protocol';
import type { AgentEvent } from '../../../src/shared/contracts/agent/v1';
import {
  AgentHostClient,
  type HostChannel,
} from '../../../src/modules/nexus/infrastructure/host/host-client';
import {
  createHostRuntime,
  type HostRuntime,
} from '../../../src/modules/nexus/infrastructure/host/host-runtime';
import { SimulatedAdapter } from '../../../src/modules/nexus/infrastructure/simulated/simulated-adapter';

const PROJECT = '9b2f6a1e-3c4d-4e5f-8a7b-1c2d3e4f5a6b';
const RUN = '1b2f6a1e-3c4d-4e5f-8a7b-1c2d3e4f5a6b';
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

/** Canal en memoria que conecta el cliente de main con un runtime de host en el mismo proceso. */
function inMemoryHost(opts: { heartbeatMs?: number; silent?: boolean } = {}) {
  const spawned: { runtime: HostRuntime; killed: boolean }[] = [];
  const spawn = (): HostChannel => {
    let toMain: (raw: unknown) => void = () => undefined;
    const exits: ((c: number | null) => void)[] = [];
    const state = { killed: false, runtime: null as unknown as HostRuntime };
    state.runtime = createHostRuntime({
      instanceId: uuid(),
      post: (text) => {
        if (!state.killed && !opts.silent) setTimeout(() => toMain(text), 0);
      },
      createAdapter: (kind) => (kind === 'simulated' ? new SimulatedAdapter() : null),
      availableKinds: ['simulated'],
      heartbeatMs: opts.heartbeatMs ?? 50,
      onFatal: () => {
        state.killed = true;
        exits.forEach((e) => e(0));
      },
    });
    spawned.push(state);
    setTimeout(() => state.runtime.start(), 0);
    return {
      post: (text) => setTimeout(() => !state.killed && state.runtime.receive(text), 0),
      onMessage: (cb) => (toMain = cb),
      onExit: (cb) => exits.push(cb),
      kill: () => {
        if (state.killed) return;
        state.killed = true;
        void state.runtime.stop(0);
        exits.forEach((e) => e(null));
      },
    };
  };
  return { spawn, spawned };
}

describe('protocolo main ↔ agent-host', () => {
  it('[RF-NEXUS-002] saludo, inicialización, sesión, turno con eventos correlacionados y cierre ordenado', async () => {
    const h = inMemoryHost();
    const client = new AgentHostClient({ spawn: h.spawn, heartbeatTimeoutMs: 2_000 });
    expect(await client.start()).toBe(true);
    expect(client.state).toBe('listo');
    const a = client.adapter('codex', 'simulated');
    const info = await a.initialize({ agentSlug: 'codex', seed: 7, pace: 'rapida' });
    expect(info).toMatchObject({ ok: true, value: { kind: 'simulated', simulated: true } });
    const caps = await a.capabilities();
    expect(caps.ok && caps.value.cancellation).toBe('verificada');
    const session = await a.openSession({ projectId: PROJECT, runId: RUN, participantId: 'codex' });
    if (!session.ok) throw new Error('sin sesión');
    const events: AgentEvent[] = [];
    const done = new Promise<void>((resolve) => {
      void a.startTurn(
        {
          sessionId: session.value.sessionId,
          turnId: 't1',
          phase: 'independiente',
          role: 'participante',
          prompt: 'x',
        },
        (e) => {
          events.push(e);
          if (e.type === 'turn.completed') resolve();
          return true;
        },
      );
    });
    await done;
    expect(events[0]?.type).toBe('turn.started');
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
    await client.stop(200);
    expect(client.state).toBe('detenido');
  });

  it('[RF-SENTINEL-003] los mensajes no válidos o demasiado grandes se rechazan en ambos extremos', async () => {
    const h = inMemoryHost();
    const client = new AgentHostClient({ spawn: h.spawn });
    await client.start();
    const runtime = h.spawned[0]?.runtime;
    if (!runtime) throw new Error('sin runtime');
    runtime.receive('{"t":"request","id":"r1","agent":"codex","op":"borrarTodo","payload":{}}');
    runtime.receive('no es json');
    runtime.receive(`"${'x'.repeat(MAX_HOST_MESSAGE_BYTES + 10)}"`);
    expect(runtime.rejectedMessages).toBe(3);
    const big = await client.adapter('codex', 'simulated').initialize({ agentSlug: 'codex' });
    expect(big.ok).toBe(true);
    const tooBig = await client.request('codex', 'startTurn', {
      req: {
        sessionId: 's',
        turnId: 't',
        phase: 'independiente',
        role: 'r',
        prompt: 'x'.repeat(MAX_HOST_MESSAGE_BYTES),
      },
    });
    expect(!tooBig.ok && tooBig.code).toBe('E-VALIDATION');
    await client.stop(100);
  });

  it('[RF-NEXUS-002] un tipo de adaptador no disponible en M0 responde E-CONFIG', async () => {
    const h = inMemoryHost();
    const client = new AgentHostClient({ spawn: h.spawn });
    await client.start();
    const r = await client.adapter('codex', 'codex').initialize({ agentSlug: 'codex' });
    expect(!r.ok && r.code).toBe('E-CONFIG');
    await client.stop(100);
  });

  it('[RF-SENTINEL-014] sin latido el host se considera colgado y se reinicia de forma acotada', async () => {
    const h = inMemoryHost({ heartbeatMs: 10_000 });
    const states: string[] = [];
    const lost: string[] = [];
    const client = new AgentHostClient({
      spawn: h.spawn,
      heartbeatTimeoutMs: 150,
      maxRestarts: 1,
      onStateChange: (s) => states.push(s),
      onInstanceLost: (id) => lost.push(id),
    });
    await client.start();
    await new Promise((r) => setTimeout(r, 1_400));
    expect(states).toContain('colgado');
    expect(lost.length).toBeGreaterThanOrEqual(1);
    expect(h.spawned.length).toBe(2);
    await client.stop(50);
  });

  it('[RF-NEXUS-002] un host que no saluda no se usa', async () => {
    const h = inMemoryHost({ silent: true });
    const client = new AgentHostClient({ spawn: h.spawn, helloTimeoutMs: 100, maxRestarts: 0 });
    expect(await client.start()).toBe(false);
    const r = await client.request('codex', 'capabilities', {});
    expect(!r.ok && r.code).toBe('E-PROVIDER');
  });

  it('[RF-NEXUS-002] los eventos duplicados (misma clave de origen) o de otra instancia se descartan', async () => {
    let toMain: (raw: unknown) => void = () => undefined;
    const instanceId = uuid();
    const channel: HostChannel = {
      post: () => undefined,
      onMessage: (cb) => {
        toMain = cb;
        setTimeout(
          () =>
            cb(
              JSON.stringify({
                t: 'hello',
                protocol: 1,
                contractVersion: '1.0.0',
                instanceId,
                adapters: ['simulated'],
              }),
            ),
          0,
        );
      },
      onExit: () => undefined,
      kill: () => undefined,
    };
    const client = new AgentHostClient({ spawn: () => channel, heartbeatTimeoutMs: 60_000 });
    expect(await client.start()).toBe(true);
    const got: number[] = [];
    client.registerSink('codex', 't9', (e) => {
      got.push(e.seq);
      return true;
    });
    const ev = (seq: number, inst = instanceId) =>
      JSON.stringify({
        t: 'event',
        key: { instanceId: inst, agent: 'codex', sessionId: 's', turnId: 't9', seq },
        event: { type: 'activity', seq, turnId: 't9', intensity: 0.5, label: 'x' },
      });
    toMain(ev(1));
    toMain(ev(1));
    toMain(ev(2));
    toMain(ev(3, uuid()));
    expect(got).toEqual([1, 2]);
    expect(client.rejectedMessages).toBe(0);
    toMain('{"t":"event"}');
    expect(client.rejectedMessages).toBe(1);
    await client.stop(10);
  });
});
