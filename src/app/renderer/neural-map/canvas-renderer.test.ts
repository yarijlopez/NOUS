import { describe, expect, it } from 'vitest';
import { drawFrame, type FrameInput } from './canvas-renderer';
import {
  assignSphere,
  buildTopology,
  INITIAL_VIEW,
  makeProjection,
  positionPoints,
  smooth,
  type AgentSpec,
} from './engine';

/** Contexto 2D falso que registra lo que el renderizador le pide (el entorno de Vitest no tiene lienzo). */
class RecordingContext {
  gradients = 0;
  styles = new Set<string>();
  alphas: number[] = [];
  #alpha = 1;
  #m = { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 };
  #fill: unknown = '#000';
  #stroke: unknown = '#000';
  lineWidth = 1;
  font = '';
  textAlign = 'start';
  textBaseline = 'alphabetic';

  get globalAlpha(): number {
    return this.#alpha;
  }
  set globalAlpha(v: number) {
    this.alphas.push(v);
    if (v >= 0 && v <= 1) this.#alpha = v;
  }
  get fillStyle(): unknown {
    return this.#fill;
  }
  set fillStyle(v: unknown) {
    if (typeof v === 'string') this.styles.add(v);
    this.#fill = v;
  }
  get strokeStyle(): unknown {
    return this.#stroke;
  }
  set strokeStyle(v: unknown) {
    if (typeof v === 'string') this.styles.add(v);
    this.#stroke = v;
  }
  getTransform() {
    return { ...this.#m };
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.#m = { a, b, c, d, e, f };
  }
  createRadialGradient() {
    this.gradients++;
    return { addColorStop: () => undefined };
  }
  createLinearGradient() {
    this.gradients++;
    return { addColorStop: () => undefined };
  }
  measureText(text: string) {
    return { width: text.length * 7 };
  }
  clearRect(): void {}
  fillRect(): void {}
  beginPath(): void {}
  moveTo(): void {}
  lineTo(): void {}
  bezierCurveTo(): void {}
  arc(): void {}
  roundRect(): void {}
  fill(): void {}
  stroke(): void {}
  fillText(): void {}
}

const agents = (n: number): AgentSpec[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `a${i}`,
    name: `Agente ${i}`,
    colorToken: ['agent.claude', 'agent.codex', 'agent.metis'][i % 3] ?? '',
  }));

function frame(n: number, fusion: number, clock: number): FrameInput {
  const topo = buildTopology(agents(n));
  const all = topo.agents.map((_, g) => g);
  const participants = new Set(fusion > 0 ? all : []);
  const F = smooth(fusion);
  positionPoints(
    topo,
    makeProjection(900, 560, INITIAL_VIEW, F, topo.centers),
    fusion,
    participants,
    clock,
    clock,
  );
  return {
    topo,
    w: 900,
    h: 560,
    clock,
    fusion,
    F,
    separating: false,
    participants,
    activity: all.map(() => 1),
    busy: all.map(() => true),
    phase: fusion > 0 ? 'sintesis' : 'intercambio',
    fused: fusion > 0 ? assignSphere(topo, all) : [],
    choice: null,
    zoom: 1,
    yaw: 0,
    lod: 0,
  };
}

describe('CanvasRenderer', () => {
  it('[RNF-PERF-004] tras el primer cuadro no crea degradados ni cadenas de color nuevas (OBS-M0-12)', () => {
    for (const fusion of [0, 0.5, 1]) {
      const ctx = new RecordingContext();
      const c = ctx as unknown as CanvasRenderingContext2D;
      const input = frame(3, fusion, 2);
      drawFrame(c, input);
      const gradients = ctx.gradients;
      const styles = new Set(ctx.styles);
      drawFrame(c, { ...input, clock: 3 });
      expect(ctx.gradients).toBe(gradients);
      expect(ctx.styles).toEqual(styles);
      // Un color por red y unas pocas constantes, no una cadena por trazo.
      expect(styles.size).toBeLessThan(12);
    }
  });

  it('[RNF-PERF-004] la opacidad queda en [0, 1] y el cuadro devuelve la transformación y la opacidad de base', () => {
    const ctx = new RecordingContext();
    drawFrame(ctx as unknown as CanvasRenderingContext2D, frame(5, 0.5, 4));
    expect(ctx.alphas.length).toBeGreaterThan(100);
    expect(ctx.alphas.every((a) => a >= 0 && a <= 1)).toBe(true);
    expect(ctx.globalAlpha).toBe(1);
    expect(ctx.getTransform()).toEqual({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 });
  });
});
