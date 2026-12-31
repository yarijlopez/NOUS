// EventHub: validación de cada evento con el contrato (COD-15) y barrera de secretos por evento (RF-SENTINEL-001).
import { describe, expect, it, vi } from 'vitest';
import type { EventBatch, NousEvent } from '../../../shared/contracts/ipc/channels';
import { EventBatchSchema } from '../../../shared/contracts/ipc/schemas';

const posted: EventBatch[] = [];
vi.mock('electron', () => ({
  MessageChannelMain: class {
    port1 = {
      start: () => undefined,
      close: () => undefined,
      postMessage: (b: EventBatch) => posted.push(b),
    };
    port2 = {};
  },
}));

const { EventHub } = await import('./event-hub');

const PROJECT = '00000000-0000-4000-8000-000000000001';
const RUN = '00000000-0000-4000-8000-000000000002';
const activity = (text: string | null): NousEvent => ({
  type: 'agent.activity',
  projectId: PROJECT,
  runId: RUN,
  agent: 'codex',
  phase: 'intercambio',
  kind: 'mensaje',
  intensity: 0.5,
  text,
  simulated: true,
});
const phase: NousEvent = {
  type: 'run.phase',
  projectId: PROJECT,
  runId: RUN,
  phase: 'sintesis',
  participants: ['codex', 'claude-code'],
  synthesizer: 'codex',
  at: 1,
  expectedMs: 4_000,
};

function hub(dropped: string[]) {
  const h = new EventHub({
    flushMs: 1_000_000,
    containsSecret: (s) => s.includes('VALOR-SECRETO-SINTETICO'),
    onDropped: (r) => dropped.push(r),
  });
  h.attach({ id: 1, once: () => undefined, postMessage: () => undefined } as never);
  return h;
}

describe('EventHub', () => {
  it('[RF-SENTINEL-001] [RF-SENTINEL-003] descarta solo el evento con un secreto o inválido y entrega el resto del lote', () => {
    posted.length = 0;
    const dropped: string[] = [];
    const h = hub(dropped);
    h.publish(phase);
    h.publish(activity('contiene VALOR-SECRETO-SINTETICO'));
    h.publish(activity('x'.repeat(501)));
    h.publish({ ...phase, runId: 'no-es-un-uuid' });
    h.publish(activity('texto normal'));
    h.flush();
    expect(dropped).toEqual(['secreto', 'invalido', 'invalido']);
    expect(posted).toHaveLength(1);
    const batch = posted[0];
    // Hubo descartes: el lote salta un número para que el renderer resincronice por IPC.
    expect(batch?.seq).toBe(2);
    expect(batch?.events.map((e) => e.type)).toEqual(['run.phase', 'agent.activity']);
    expect(JSON.stringify(batch)).not.toContain('VALOR-SECRETO-SINTETICO');
    // El lote cumple el contrato que recibe el renderer.
    expect(EventBatchSchema.safeParse(batch).success).toBe(true);
    h.close();
  });

  it('[RF-STUDIO-002] un descarte sin más eventos también deja un hueco en la secuencia', () => {
    posted.length = 0;
    const h = hub([]);
    h.publish(phase);
    h.flush();
    h.publish(activity('contiene VALOR-SECRETO-SINTETICO'));
    h.flush();
    h.publish(phase);
    h.flush();
    expect(posted.map((b) => [b.seq, b.events.length])).toEqual([
      [1, 1],
      [3, 0],
      [4, 1],
    ]);
    h.close();
  });

  it('[RF-STUDIO-002] la actividad descartada por cola llena también deja un hueco', () => {
    posted.length = 0;
    const dropped: string[] = [];
    const h = new EventHub({ flushMs: 1_000_000, maxQueue: 2, onDropped: (r) => dropped.push(r) });
    h.attach({ id: 1, once: () => undefined, postMessage: () => undefined } as never);
    h.publish(activity('a'));
    h.publish(activity('b'));
    h.publish(activity('c'));
    h.flush();
    expect(dropped).toEqual(['cola_llena']);
    expect(posted.map((b) => [b.seq, b.events.length])).toEqual([[2, 2]]);
    // Un cambio de estado con la cola llena desplaza la actividad: también es una pérdida.
    h.publish(activity('d'));
    h.publish(activity('e'));
    h.publish(phase);
    h.flush();
    expect(posted.map((b) => [b.seq, b.events.length])).toEqual([
      [2, 2],
      [4, 1],
    ]);
    h.close();
  });

  it('[RF-STUDIO-002] los lotes llevan una secuencia consecutiva', () => {
    posted.length = 0;
    const h = hub([]);
    h.publish(phase);
    h.flush();
    h.publish(phase);
    h.flush();
    expect(posted.map((b) => b.seq)).toEqual([1, 2]);
    h.close();
  });
});
