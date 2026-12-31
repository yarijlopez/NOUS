import { describe, expect, it } from 'vitest';
import {
  assignSphere,
  buildTopology,
  fusionAt,
  IDLE_TIMELINE,
  INITIAL_VIEW,
  layoutCenters,
  makeProjection,
  nextInspectable,
  positionPoints,
  retarget,
  type AgentSpec,
} from './engine';

const agents = (n: number): AgentSpec[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `a${i}`,
    name: `Agente ${i}`,
    colorToken: ['agent.claude', 'agent.codex', 'agent.metis'][i % 3] ?? '',
  }));

describe('NeuralMapEngine', () => {
  it('[RF-UX-004] la topología es determinista con la semilla 73189: raíz, 6 hubs y 6 × 24 nodos por red', () => {
    const a = buildTopology(agents(2));
    const b = buildTopology(agents(2));
    expect(a.agentSize).toBe(1 + 6 + 6 * 24);
    expect(a.points.map((p) => [p.x, p.y, p.z, p.r])).toEqual(b.points.map((p) => [p.x, p.y, p.z, p.r]));
    expect(a.roots.map((r) => r.title)).toEqual(['Agente 0', 'Agente 1']);
    expect(a.hubs[0]?.map((h) => h.title)).toContain('Arquitectura');
  });

  it('[RF-UX-007] admite N redes: dos con la separación del prototipo y más en un anillo sin solaparse', () => {
    expect(layoutCenters(2)).toEqual([
      [-224, 0, 0],
      [224, 0, 0],
    ]);
    for (const n of [3, 4, 6, 8]) {
      const c = layoutCenters(n);
      expect(c).toHaveLength(n);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const [a, b] = [c[i], c[j]];
          if (!a || !b) throw new Error('centro ausente');
          expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(200);
        }
    }
    expect(buildTopology(agents(6)).points).toHaveLength(6 * 151);
  });

  it('[RF-UX-005] [MAP-08] en la fusión de un subconjunto solo migran sus participantes y cada nodo conserva su red', () => {
    const topo = buildTopology(agents(3));
    const fused = assignSphere(topo, [0, 2]);
    expect(fused.length).toBeGreaterThan(0);
    expect(fused.every((e) => e.a.agent !== 1 && e.b.agent !== 1)).toBe(true);
    const pr = makeProjection(800, 400, INITIAL_VIEW, 1, topo.centers);
    positionPoints(topo, pr, 1, new Set([0, 2]), 0, 0);
    expect(topo.byAgent[1]?.every((p) => p.mix === 0)).toBe(true);
    expect(topo.byAgent[0]?.every((p) => p.mix === 1 && p.agent === 0)).toBe(true);
    // Separación: al volver a 0 todos regresan a su red de origen.
    positionPoints(topo, pr, 0, new Set([0, 2]), 0, 0);
    expect(topo.points.every((p) => p.mix === 0)).toBe(true);
  });

  it('[MAP-15] la fusión sigue al tiempo real: mezcla, la esfera espera y la separación parte del valor actual', () => {
    let tl = retarget(IDLE_TIMELINE, 1, 1_000, 12_000);
    expect(fusionAt(tl, 7_000)).toBeCloseTo(0.5);
    expect(fusionAt(tl, 60_000)).toBe(1);
    // La síntesis termina antes: la separación arranca desde 0,25 y no desde 1.
    tl = retarget(tl, 0, 4_000, 12_000);
    expect(fusionAt(tl, 4_000)).toBeCloseTo(0.25);
    expect(fusionAt(tl, 10_000)).toBe(0);
  });

  it('[RF-UX-009] con movimiento reducido el valor salta al objetivo', () => {
    const tl = retarget(IDLE_TIMELINE, 1, 5_000, 0);
    expect(fusionAt(tl, 5_000)).toBe(1);
  });

  it('[RF-UX-006] la tecla N recorre los elementos con título y vuelve al principio', () => {
    const topo = buildTopology(agents(2));
    let current = nextInspectable(topo, null);
    const seen = new Set([current]);
    for (let i = 0; i < topo.titles.length - 1; i++) {
      current = nextInspectable(topo, current);
      seen.add(current);
    }
    expect(seen.size).toBe(topo.titles.length);
    expect(nextInspectable(topo, current)).toBe(topo.titles[0]);
  });
});
