// BM-04 (REQUIREMENTS §BM; DESIGN_SYSTEM PRF-02 y §7.3): ejecuta el motor y el renderizador reales del mapa neuronal en
// Chromium con N agentes sintéticos. Mide el tiempo de pintado en CPU por cuadro (el mismo que publica la aplicación en
// `data-frame-ms`) y deja un bucle con la cadencia real para medir el uso de CPU del renderer.
import { AnimationLoop } from '../../src/app/renderer/neural-map/animation-loop';
import { drawFrame } from '../../src/app/renderer/neural-map/canvas-renderer';
import {
  assignSphere,
  buildTopology,
  INITIAL_VIEW,
  MAP_DEFAULTS,
  makeProjection,
  positionPoints,
  smooth,
  type AgentSpec,
  type Topology,
} from '../../src/app/renderer/neural-map/engine';

export interface Bm04Stats {
  readonly agents: number;
  readonly fusion: number;
  readonly lod: number;
  readonly frames: number;
  readonly avgMs: number;
  readonly p95Ms: number;
  readonly maxMs: number;
}

const TOKENS = ['agent.claude', 'agent.codex', 'agent.metis'];
const W = 900;
const H = 560;

function setup(n: number) {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  document.body.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Sin contexto 2D');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const agents: AgentSpec[] = Array.from({ length: n }, (_, i) => ({
    id: `a${i}`,
    name: `Agente ${i + 1}`,
    colorToken: TOKENS[i % 3] ?? 'agent.codex',
  }));
  return { ctx, topo: buildTopology(agents) };
}

interface Scene {
  readonly ctx: CanvasRenderingContext2D;
  readonly topo: Topology;
  readonly all: readonly number[];
  readonly participants: ReadonlySet<number>;
  readonly fused: ReturnType<typeof assignSphere>;
}

/** Como en la aplicación, la esfera de fusión se asigna una vez por ejecución, no en cada cuadro. */
function scene(n: number, fusion: number): Scene {
  const { ctx, topo } = setup(n);
  const all = topo.agents.map((_, g) => g);
  return {
    ctx,
    topo,
    all,
    participants: new Set(fusion > 0 ? all : []),
    fused: fusion > 0 ? assignSphere(topo, all) : [],
  };
}

function frame(
  { ctx, topo, all, participants, fused }: Scene,
  fusion: number,
  lod: number,
  i: number,
): number {
  const t0 = performance.now();
  const F = smooth(fusion);
  const clock = (i * MAP_DEFAULTS.frameIntervalMs) / 1000;
  positionPoints(
    topo,
    makeProjection(W, H, INITIAL_VIEW, F, topo.centers),
    fusion,
    participants,
    clock,
    clock,
  );
  drawFrame(ctx, {
    topo,
    w: W,
    h: H,
    clock,
    fusion,
    F,
    separating: false,
    participants,
    activity: all.map(() => 1),
    busy: all.map(() => true),
    phase: fusion > 0 ? 'sintesis' : 'independiente',
    fused,
    choice: null,
    zoom: 1,
    yaw: 0,
    lod,
  });
  return performance.now() - t0;
}

/** Nivel de detalle inicial que aplica el mapa según el número de agentes (NeuralMap). */
export const baseLod = (n: number): number => (n > 6 ? 2 : n > 4 ? 1 : 0);

function measure(n: number, fusion: number, lod: number, frames: number): Bm04Stats {
  const sc = scene(n, fusion);
  for (let i = 0; i < 20; i++) frame(sc, fusion, lod, i); // calentamiento
  const times: number[] = [];
  for (let i = 0; i < frames; i++) times.push(frame(sc, fusion, lod, i));
  times.sort((a, b) => a - b);
  const avg = times.reduce((s, t) => s + t, 0) / times.length;
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return {
    agents: n,
    fusion,
    lod,
    frames,
    avgMs: r(avg),
    p95Ms: r(times[Math.floor(times.length * 0.95)] ?? 0),
    maxMs: r(times.at(-1) ?? 0),
  };
}

let loop: AnimationLoop | null = null;

function startLoop(n: number): void {
  stopLoop();
  const sc = scene(n, 0);
  let i = 0;
  loop = new AnimationLoop(() => frame(sc, 0, baseLod(n), i++), MAP_DEFAULTS.frameIntervalMs);
  loop.start();
}

function stopLoop(): void {
  loop?.stop();
  loop = null;
}

(window as unknown as { bm04: unknown }).bm04 = { measure, startLoop, stopLoop, baseLod };
