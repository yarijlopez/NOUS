// CanvasRenderer (ARCHITECTURE §23.4): dibuja un cuadro del motor en Canvas 2D, con las técnicas del prototipo.
// Los pulsos, flujos y puentes solo se dibujan si el estado observable lo indica (MAP-13, MAP-14); el movimiento de
// reposo es decorativo. El nivel de detalle (0–3) reduce partículas, trazos secundarios y nodos (DESIGN_SYSTEM §7.3).
//
// Coste por cuadro (OBS-M0-12, BM-04): el lienzo no recibe una cadena `rgba(...)` nueva en cada trazo. Cada color se
// fija una sola vez como cadena opaca y la opacidad va en `globalAlpha`; los degradados se crean una vez por color en
// coordenadas unitarias y se colocan con la transformación. El resultado es el mismo que el del prototipo: un color
// sólido con opacidad α equivale a ese color opaco con `globalAlpha` α, y un degradado unitario transformado cubre los
// mismos píxeles que el degradado creado en su posición.
import { t } from '../i18n/es';
import {
  SILVER,
  type FusedEdge,
  type Inspectable,
  type MapPoint,
  type RGB,
  type Topology,
  type VisualPhase,
} from './engine';

const TAU = Math.PI * 2;
const WHITE: RGB = [248, 252, 255];

const solidCache = new WeakMap<RGB, string>();
/** Cadena opaca del color, calculada una vez por color. */
function solid(color: RGB): string {
  let s = solidCache.get(color);
  if (s === undefined) {
    s = `rgb(${color[0]},${color[1]},${color[2]})`;
    solidCache.set(color, s);
  }
  return s;
}

/** Opacidad acotada a [0, 1], como la que admite `rgba()`; `globalAlpha` ignora los valores fuera de rango. */
const opacity = (a: number): number => (a > 1 ? 1 : a > 0 ? a : 0);

/** Fija color y opacidad de relleno. */
function fillWith(c: CanvasRenderingContext2D, color: RGB, a: number): void {
  c.fillStyle = solid(color);
  c.globalAlpha = opacity(a);
}

/** Fija color y opacidad de trazo. */
function strokeWith(c: CanvasRenderingContext2D, color: RGB, a: number): void {
  c.strokeStyle = solid(color);
  c.globalAlpha = opacity(a);
}

interface Gradients {
  /** Halo radial de radio 1 centrado en el origen, con las paradas del prototipo a opacidad 1. */
  readonly radial: Map<RGB, CanvasGradient>;
  /** Estela de (0,0) a (1,0): de transparente al color. */
  readonly trail: Map<RGB, CanvasGradient>;
  /** Arista fusionada de (0,0) a (1,0) entre dos colores. */
  readonly pair: Map<RGB, Map<RGB, CanvasGradient>>;
}

const gradientCache = new WeakMap<CanvasRenderingContext2D, Gradients>();

function gradientsOf(c: CanvasRenderingContext2D): Gradients {
  let g = gradientCache.get(c);
  if (!g) {
    g = { radial: new Map(), trail: new Map(), pair: new Map() };
    gradientCache.set(c, g);
  }
  return g;
}

const stop = (color: RGB, a: number) => `rgba(${color[0]},${color[1]},${color[2]},${a})`;

function radialUnit(c: CanvasRenderingContext2D, color: RGB): CanvasGradient {
  const cache = gradientsOf(c).radial;
  let g = cache.get(color);
  if (!g) {
    g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, stop(color, 1));
    g.addColorStop(0.33, stop(color, 0.42));
    g.addColorStop(1, stop(color, 0));
    cache.set(color, g);
  }
  return g;
}

function trailUnit(c: CanvasRenderingContext2D, color: RGB): CanvasGradient {
  const cache = gradientsOf(c).trail;
  let g = cache.get(color);
  if (!g) {
    g = c.createLinearGradient(0, 0, 1, 0);
    g.addColorStop(0, stop(color, 0));
    g.addColorStop(1, stop(color, 1));
    cache.set(color, g);
  }
  return g;
}

function pairUnit(c: CanvasRenderingContext2D, from: RGB, to: RGB): CanvasGradient {
  const cache = gradientsOf(c).pair;
  let row = cache.get(from);
  if (!row) {
    row = new Map();
    cache.set(from, row);
  }
  let g = row.get(to);
  if (!g) {
    g = c.createLinearGradient(0, 0, 1, 0);
    g.addColorStop(0, stop(from, 1));
    g.addColorStop(1, stop(to, 1));
    row.set(to, g);
  }
  return g;
}

/** Transformación de base del cuadro (densidad de píxeles); se restaura tras cada figura local. */
type Base = DOMMatrix;

/** Aplica base × [a b c d e f]. */
function local(
  c: CanvasRenderingContext2D,
  m: Base,
  a: number,
  b: number,
  cc: number,
  d: number,
  e: number,
  f: number,
): void {
  c.setTransform(
    m.a * a + m.c * b,
    m.b * a + m.d * b,
    m.a * cc + m.c * d,
    m.b * cc + m.d * d,
    m.a * e + m.c * f + m.e,
    m.b * e + m.d * f + m.f,
  );
}

const restore = (c: CanvasRenderingContext2D, m: Base): void => c.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);

/**
 * Traza el segmento (x1,y1)→(x2,y2) con un degradado unitario de (0,0) a (1,0) y grosor `width` en unidades del
 * lienzo: el segmento se dibuja en un espacio local girado y escalado por su longitud.
 */
function gradientSegment(
  c: CanvasRenderingContext2D,
  m: Base,
  gradient: CanvasGradient,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  a: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return;
  local(c, m, dx, dy, -dy, dx, x1, y1);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(1, 0);
  c.strokeStyle = gradient;
  c.globalAlpha = opacity(a);
  c.lineWidth = width / len;
  c.stroke();
  restore(c, m);
}

const depthOrder = new WeakMap<Topology, MapPoint[]>();
const deeperFirst = (a: MapPoint, b: MapPoint) => a.depth - b.depth;
/**
 * Puntos de atrás hacia delante en un arreglo reutilizado por topología. Parte siempre del orden original para que
 * los empates se resuelvan igual que con una copia nueva (la ordenación es estable).
 */
function byDepth(topo: Topology): readonly MapPoint[] {
  let list = depthOrder.get(topo);
  if (!list) {
    list = [...topo.points];
    depthOrder.set(topo, list);
  }
  for (let k = 0; k < topo.points.length; k++) list[k] = topo.points[k] as MapPoint;
  return list.sort(deeperFirst);
}

export interface LabelBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly p: Inspectable;
}

export interface FrameInput {
  readonly topo: Topology;
  readonly w: number;
  readonly h: number;
  /** Reloj decorativo en segundos (partículas de las aristas). */
  readonly clock: number;
  /** Fusión lineal (0–1) y su versión suavizada. */
  readonly fusion: number;
  readonly F: number;
  readonly separating: boolean;
  readonly participants: ReadonlySet<number>;
  /** Intensidad por red: 1 disponible, 0,24 atenuada (no participa o no está disponible). */
  readonly activity: readonly number[];
  /** Redes con actividad real en curso (pulsos y halo en la raíz). */
  readonly busy: readonly boolean[];
  readonly phase: VisualPhase;
  readonly fused: readonly FusedEdge[];
  readonly choice: Inspectable | null;
  readonly zoom: number;
  readonly yaw: number;
  readonly lod: number;
}

const GUIDE: RGB = [148, 203, 230];
const LABEL_BG: RGB = [9, 19, 31];
const TAG_BG: RGB = [8, 17, 28];

/** Halo radial del prototipo: degradado unitario del color colocado en (x, y) con radio r. */
function glow(
  c: CanvasRenderingContext2D,
  m: Base,
  x: number,
  y: number,
  r: number,
  color: RGB,
  intensity: number,
): void {
  if (r <= 0 || intensity <= 0) return;
  local(c, m, r, 0, 0, r, x, y);
  c.fillStyle = radialUnit(c, color);
  c.globalAlpha = opacity(intensity);
  c.fillRect(-1, -1, 2, 2);
  restore(c, m);
}

function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
}

const isHighlighted = (choice: Inspectable | null, p: MapPoint) =>
  choice !== null && (p === choice || p.parentHub === choice);

export function drawFrame(c: CanvasRenderingContext2D, i: FrameInput): LabelBox[] {
  const { topo, w, h, F, clock: T } = i;
  const labels: LabelBox[] = [];
  const m = c.getTransform();
  c.globalAlpha = 1;
  c.clearRect(0, 0, w, h);
  const unitScale = Math.min(w / 940, h / 432) * i.zoom;
  const radius = Math.max(0.68, Math.min(1.25, Math.sqrt(unitScale)));

  // Partículas de fondo (decorativas): primer recorte del nivel de detalle.
  const dust = i.lod >= 1 ? topo.dust.slice(0, i.lod >= 2 ? 0 : 40) : topo.dust;
  c.fillStyle = solid(SILVER);
  for (const [x, y, p] of dust) {
    c.globalAlpha = opacity(0.13 + p * 0.25);
    const s = p > 0.86 ? 1.5 : 1;
    c.fillRect(x * w, y * h, s, s);
  }

  topo.roots.forEach((root, g) => {
    const col = topo.colors[g] as RGB;
    const a = i.activity[g] ?? 1;
    glow(c, m, root.sx, root.sy, Math.min(w * 0.25, h * 0.7), col, 0.12 * a);
    for (const hub of topo.hubs[g] ?? []) glow(c, m, hub.sx, hub.sy, 33 * radius, col, 0.11 * a);
    // Halo en la raíz solo con actividad real (DESIGN_SYSTEM §8.1).
    if (i.busy[g]) glow(c, m, root.sx, root.sy, 26 * radius, col, 0.32 + 0.12 * Math.sin(T * 4));
  });

  const centralRadius = Math.min(26, Math.max(12, w * 0.023)) * (0.9 + 0.21 * F) * i.zoom;
  guides(c, topo.core.sx, topo.core.sy, centralRadius);

  if (F < 0.999) {
    for (const e of topo.edges) {
      const { a, b } = e;
      const original = 1 - Math.max(a.mix, b.mix);
      if (original < 0.01) continue;
      if (i.lod >= 2 && e.strength < 1) continue;
      const g = a.agent;
      const col = topo.colors[g] as RGB;
      const act = i.activity[g] ?? 1;
      const depth = Math.max(0.48, Math.min(1.22, 1 + (a.depth + b.depth) / 550));
      const hi = isHighlighted(i.choice, a) || isHighlighted(i.choice, b);
      strokeWith(
        c,
        col,
        Math.min(0.95, (hi ? 0.91 : (0.22 + e.seed * 0.28) * e.strength) * depth * act * original),
      );
      c.lineWidth = (hi ? 1.5 : (0.42 + e.seed * 0.44) * e.strength) * radius;
      c.beginPath();
      c.moveTo(a.sx, a.sy);
      c.lineTo(b.sx, b.sy);
      c.stroke();
      // Pulsos a lo largo de las aristas: solo con actividad real del agente.
      if (i.busy[g] && e.seed > 0.85 && act > 0.5) {
        const u = (T * 0.46 + e.phase) % 1;
        fillWith(c, col, 0.65 * original);
        circle(c, a.sx + (b.sx - a.sx) * u, a.sy + (b.sy - a.sy) * u, 1.18 * radius);
        c.fill();
      }
    }
  }

  if (F < 0.99) bridges(c, m, i);
  if (F > 0.001) fusedMesh(c, m, i);

  const order = F > 0.01 ? byDepth(topo) : topo.points;
  for (const p of order) {
    if (i.lod >= 3 && p.kind === 'node' && p.local % 2 === 0) continue;
    const g = p.agent;
    const col = topo.colors[g] as RGB;
    const alpha = Math.max(0.3, Math.min(1, 0.78 + p.depth / 220)) * (i.activity[g] ?? 1);
    const pulse = p.kind === 'node' ? (i.busy[g] ? 1.16 + 0.12 * Math.sin(T * 1.5 + p.phase) : 1.16) : 1;
    const r = Math.max(0.75, p.r * radius * p.f) * pulse * (1 + F * 0.28);
    if (p.tailX !== null && p.tailY !== null && i.lod < 2)
      gradientSegment(c, m, trailUnit(c, col), p.tailX, p.tailY, p.sx, p.sy, r * 1.12, 0.67 * alpha);
    if (p.kind !== 'node' || p.r > 1.82)
      glow(c, m, p.sx, p.sy, r * (p.kind === 'node' ? 3.6 : 4.5), col, alpha * 0.46);
    circle(c, p.sx, p.sy, r);
    fillWith(c, col, alpha);
    c.fill();
    if (p.kind !== 'node' || (p.r > 1.78 && p.depth > 4)) {
      circle(c, p.sx, p.sy, r * 0.5);
      fillWith(c, WHITE, alpha);
      c.fill();
    }
  }

  center(c, m, i, centralRadius);
  annotate(c, i, labels);
  c.globalAlpha = 1;
  return labels;
}

function guides(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  strokeWith(c, GUIDE, 0.105);
  c.lineWidth = 0.65;
  for (const k of [1.8, 2.15, 3.1]) {
    circle(c, x, y, r * k);
    c.stroke();
  }
  // Las 48 marcas no se solapan: un solo trazo.
  c.beginPath();
  for (let j = 0; j < 48; j++) {
    const a = (j * TAU) / 48;
    const b = r * 2.18;
    const d = b + (j % 4 === 0 ? 4 : 1.6);
    c.moveTo(x + Math.cos(a) * b, y + Math.sin(a) * b);
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.stroke();
}

/** Puentes hacia el núcleo: intercambio, revisión y entrada en la síntesis de los participantes. */
function bridges(c: CanvasRenderingContext2D, m: Base, i: FrameInput): void {
  const flowing = i.phase === 'intercambio' || i.phase === 'revision' || i.phase === 'sintesis';
  if (!flowing) return;
  const { topo, F: f, clock: t } = i;
  const center = topo.core;
  topo.roots.forEach((root, g) => {
    if (!i.participants.has(g) || (i.activity[g] ?? 0) <= 0.55) return;
    const col = topo.colors[g] as RGB;
    const side = Math.max(-1, Math.min(1, (root.sx - center.sx) / 40));
    const strength = i.phase === 'sintesis' ? (0.12 + f * 0.7) * (1 - f) : 0.43;
    const hubs = topo.hubs[g] ?? [];
    for (let j = 0; j < 8; j++) {
      const a = j % 4 === 0 ? root : (hubs[j % 6] ?? root);
      const lane = (j - 3.5) * (i.w < 550 ? 3 : 5);
      const destX = center.sx + side * (4 + (j % 3));
      const destY = center.sy + lane * 0.45;
      const dx = destX - a.sx;
      const p1x = a.sx + dx * 0.38;
      const p1y = a.sy + lane * 1.65;
      const p2x = a.sx + dx * 0.69;
      const p2y = destY - lane * 0.7;
      c.beginPath();
      c.moveTo(a.sx, a.sy);
      c.bezierCurveTo(p1x, p1y, p2x, p2y, destX, destY);
      c.lineWidth = j % 3 === 0 ? 1.15 : 0.65;
      strokeWith(c, col, strength * (0.5 + (0.38 * (j % 3)) / 2));
      c.stroke();
      if (i.busy[g] && i.lod < 2) {
        let u = (t * 0.54 + j * 0.173) % 1;
        // En la revisión el flujo vuelve hacia el autor.
        if (i.phase === 'revision' && g % 2 === 1) u = 1 - u;
        const v = 1 - u;
        const x = v * v * v * a.sx + 3 * v * v * u * p1x + 3 * v * u * u * p2x + u * u * u * destX;
        const y = v * v * v * a.sy + 3 * v * v * u * p1y + 3 * v * u * u * p2y + u * u * u * destY;
        circle(c, x, y, 1.45);
        fillWith(c, col, 0.87 * (1 - f));
        c.fill();
        glow(c, m, x, y, 5, col, 0.55 * (1 - f));
      }
    }
  });
}

function fusedMesh(c: CanvasRenderingContext2D, m: Base, i: FrameInput): void {
  const { topo } = i;
  for (const { a, b, phase } of i.fused) {
    const mix = Math.min(a.mix, b.mix);
    if (mix < 0.01) continue;
    const near = Math.max(0.16, Math.min(1, 0.58 + (a.depth + b.depth) / 570));
    const bright = isHighlighted(i.choice, a) || isHighlighted(i.choice, b);
    const strength = mix * (bright ? 0.95 : 0.19 + 0.57 * near);
    const ac = topo.colors[a.agent] as RGB;
    const bc = topo.colors[b.agent] as RGB;
    const width = bright ? 1.6 : 0.45 + 0.5 * near;
    if (a.agent !== b.agent) {
      gradientSegment(c, m, pairUnit(c, ac, bc), a.sx, a.sy, b.sx, b.sy, width, strength);
    } else {
      strokeWith(c, ac, strength);
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a.sx, a.sy);
      c.lineTo(b.sx, b.sy);
      c.stroke();
    }
    if (a.agent !== b.agent && phase > 9.9 && i.lod < 2) {
      const t = (i.clock * 0.14 + phase) % 1;
      circle(c, a.sx + (b.sx - a.sx) * t, a.sy + (b.sy - a.sy) * t, 0.9 + near * 0.4);
      fillWith(c, SILVER, mix * near);
      c.fill();
    }
  }
}

function center(c: CanvasRenderingContext2D, m: Base, i: FrameInput, r: number): void {
  const { topo } = i;
  const x = topo.core.sx;
  const y = topo.core.sy;
  const angle = i.yaw;
  glow(c, m, x, y, 3 * r, SILVER, 0.12 + 0.09 * i.fusion);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const mesh = topo.shared.map(([a, b, d]) => {
    const A = a * cos + d * sin;
    const D = d * cos - a * sin;
    return [x + A * r, y + (b * 0.91 - D * 0.41) * r, D * 0.91 + b * 0.41] as const;
  });
  c.lineWidth = 0.65;
  for (const [ai, bi] of topo.shellEdges) {
    const p = mesh[ai];
    const q = mesh[bi];
    if (!p || !q) continue;
    strokeWith(c, SILVER, 0.12 + (p[2] + q[2] + 2) * 0.12);
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
    c.stroke();
  }
  for (const [a, b, d] of mesh) {
    circle(c, a, b, 0.65 + (d + 1) * 0.4);
    fillWith(c, SILVER, 0.45 + (d + 1) * 0.25);
    c.fill();
  }
  c.lineWidth = 1.25;
  strokeWith(c, SILVER, 0.55);
  for (let n = 0; n < 3; n++) {
    const a = (n * TAU) / 3;
    c.beginPath();
    c.arc(x, y, r * 1.31, a, a + 0.62);
    c.stroke();
  }
  glow(c, m, x, y, r * 0.58, SILVER, 0.7);
  circle(c, x, y, 2.4);
  c.fillStyle = '#f7fcff';
  c.globalAlpha = 1;
  c.fill();
}

const overlaps = (labels: readonly LabelBox[], left: number, top: number, width: number, height: number) =>
  labels.some(
    (b) => left < b.x + b.w + 3 && left + width > b.x - 3 && top < b.y + b.h + 3 && top + height > b.y - 3,
  );

function annotate(c: CanvasRenderingContext2D, i: FrameInput, labels: LabelBox[]): void {
  const { topo, w, h } = i;
  const merged = i.participants.size > 0 && i.fusion >= 0.995;
  const coreTitle = i.separating
    ? t('mapa.nucleo.separando')
    : merged
      ? t('mapa.nucleo.fusionada')
      : t('mapa.nucleo');
  const primary: Inspectable[] = merged
    ? [...topo.roots.filter((r) => !i.participants.has(r.agent)), topo.core]
    : [...topo.roots, topo.core];
  for (const p of primary) {
    const isCore = p.kind === 'core';
    const col = isCore ? SILVER : (topo.colors[(p as MapPoint).agent] as RGB);
    const name = isCore ? coreTitle : p.title;
    c.font = isCore ? '600 11px Consolas, monospace' : `600 ${w < 520 ? 12 : 14}px system-ui, sans-serif`;
    const width = c.measureText(name).width + 18;
    const height = isCore ? 18 : 23;
    let left = Math.max(3, Math.min(w - width - 3, p.sx - width / 2));
    const top = Math.max(
      3,
      Math.min(h - height - 4, p.sy + (isCore ? Math.max(23, Math.min(45, w * 0.045)) * i.zoom : 12)),
    );
    if (isCore && overlaps(labels, left, top, width, height)) {
      left = Math.min(w - width - 3, Math.max(...labels.map((b) => b.x + b.w)) + 7);
    }
    c.lineWidth = 0.7;
    c.beginPath();
    c.roundRect(left, top, width, height, 5);
    fillWith(c, LABEL_BG, 0.9);
    c.fill();
    strokeWith(c, col, 0.4);
    c.stroke();
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    fillWith(c, col, 0.99);
    c.fillText(name, left + width / 2, top + height / 2 + 0.5);
    labels.push({ x: left, y: top, w: width, h: height, p });
  }
  const others: Inspectable[] = [];
  if (w > 640 && !merged && topo.roots.length <= 3) {
    topo.hubs.forEach((list, g) => {
      const pick = g % 2 === 0 ? [list[0], list[1]] : [list[1], list[2]];
      for (const p of pick) if (p) others.push(p);
    });
  }
  if (i.choice && !primary.includes(i.choice)) others.unshift(i.choice);
  for (const p of new Set(others)) {
    c.font = '11px Consolas, monospace';
    const width = c.measureText(p.title).width + 8;
    const left = p.sx - width / 2;
    const top = p.sy - 19;
    if (left < 2 || left + width > w || top < 0 || overlaps(labels, left, top, width, 15)) continue;
    const col = p.kind === 'core' ? SILVER : (topo.colors[p.agent] as RGB);
    fillWith(c, TAG_BG, 0.8);
    c.fillRect(left, top, width, 15);
    fillWith(c, col, 0.9);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(p.title, p.sx, top + 8);
    labels.push({ x: left, y: top, w: width, h: 15, p });
  }
  if (i.choice) {
    const p = i.choice;
    circle(c, p.sx, p.sy, p.kind === 'core' ? 28 : 8);
    c.strokeStyle = '#f4faff';
    c.globalAlpha = 1;
    c.lineWidth = 1;
    c.stroke();
  }
}
