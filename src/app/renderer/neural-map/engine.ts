// NeuralMapEngine (ARCHITECTURE §23.4; DESIGN_SYSTEM §7): topología con semilla, proyección 3D y matemática de
// fusión portadas de docs/neural-map.js conservando su lógica (RF-UX-004, RF-UX-005), generalizadas a N redes y a la
// fusión de cualquier subconjunto (RF-UX-007). TypeScript puro: sin DOM, sin React y sin estado global (MAP-12).
import { t } from '../i18n/es';

export type Vec3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];

/** Constantes de referencia del prototipo (DESIGN_SYSTEM §7.2). */
export const MAP_DEFAULTS = {
  seed: 73189,
  agentOffset: 224,
  localTurnSeconds: 60,
  fusionDurationMs: 12_000,
  sphereHoldMs: 4_000,
  hubsPerAgent: 6,
  nodesPerHub: 24,
  sphereRadius: 164,
  sharedPoints: 72,
  dust: 105,
  zoomMin: 0.72,
  zoomMax: 1.85,
  zoomStep: 1.18,
  pitchLimit: 1.15,
  initialPitch: -0.075,
  frameIntervalMs: 31,
} as const;

const TAU = Math.PI * 2;
const GOLDEN = 2.399963229728653;

/** Colores del lienzo del prototipo; el lienzo es oscuro en los dos temas (DESIGN_SYSTEM §7.2). */
export const CANVAS_COLORS: Readonly<Record<string, RGB>> = {
  'agent.claude': [255, 164, 107],
  'agent.codex': [89, 201, 255],
  'agent.metis': [181, 161, 255],
};
const FALLBACK_COLORS: readonly RGB[] = [
  [126, 231, 186],
  [255, 206, 120],
  [255, 140, 170],
  [160, 220, 120],
];
export const SILVER: RGB = [215, 227, 255];

export function colorFor(token: string, index: number): RGB {
  return CANVAS_COLORS[token] ?? (FALLBACK_COLORS[index % FALLBACK_COLORS.length] as RGB);
}

type Role =
  | 'contexto'
  | 'arquitectura'
  | 'revision'
  | 'planificacion'
  | 'analisis'
  | 'propuesta'
  | 'implementacion'
  | 'pruebas'
  | 'validacion'
  | 'dependencias'
  | 'ejecucion'
  | 'resultado';

/** Roles de los hubs del prototipo, alternos por red; sus textos están en el catálogo (RNF-I18N-001). */
const ROLE_SETS: readonly (readonly Role[])[] = [
  ['contexto', 'arquitectura', 'revision', 'planificacion', 'analisis', 'propuesta'],
  ['implementacion', 'pruebas', 'validacion', 'dependencias', 'ejecucion', 'resultado'],
];

const HUB_ANCHORS: readonly Vec3[] = [
  [-82, -52, 16],
  [18, -67, -33],
  [107, -18, 24],
  [71, 58, -16],
  [-31, 69, 20],
  [-109, 29, -36],
];

export interface AgentSpec {
  readonly id: string;
  readonly name: string;
  readonly colorToken: string;
}

export type PointKind = 'root' | 'hub' | 'node';

export interface MapPoint {
  readonly agent: number;
  readonly kind: PointKind;
  /** Desplazamiento local respecto al centro de su red. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly title: string;
  readonly info: string;
  readonly phase: number;
  readonly r: number;
  /** Índice dentro de su red (0 = raíz). */
  readonly local: number;
  readonly parentHub: MapPoint | null;
  readonly layer: 0 | 1;
  readonly orbitSize: number;
  readonly orbitRate: number;
  tangent: Vec3;
  bitangent: Vec3;
  /** Destino en la esfera de fusión del subconjunto actual. */
  anchor: Vec3;
  entryDelay: number;
  // Estado por cuadro.
  mix: number;
  sx: number;
  sy: number;
  depth: number;
  f: number;
  tailX: number | null;
  tailY: number | null;
}

export interface MapEdge {
  readonly a: MapPoint;
  readonly b: MapPoint;
  readonly strength: number;
  readonly seed: number;
  readonly phase: number;
}

export interface FusedEdge {
  readonly a: MapPoint;
  readonly b: MapPoint;
  readonly phase: number;
}

export interface CoreRef {
  readonly kind: 'core';
  readonly title: string;
  readonly info: string;
  sx: number;
  sy: number;
}

export type Inspectable = MapPoint | CoreRef;

/** Generador congruencial del prototipo (semilla 73189). */
export function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function nodeMix(progress: number, delay: number): number {
  const t = Math.max(0, Math.min(1, (progress - delay) / 0.48));
  return t * t * (3 - 2 * t);
}

/**
 * Centros de las redes (DESIGN_SYSTEM §7.3). Hasta dos: los del prototipo (±agentOffset). Desde tres: un anillo
 * alrededor del núcleo con radio proporcional al número de redes; la escala de los nodos no cambia.
 */
export function layoutCenters(n: number, agentOffset: number = MAP_DEFAULTS.agentOffset): Vec3[] {
  if (n <= 0) return [];
  if (n === 1) return [[-agentOffset, 0, 0]];
  if (n === 2)
    return [
      [-agentOffset, 0, 0],
      [agentOffset, 0, 0],
    ];
  const rx = agentOffset * (1.12 + 0.16 * (n - 3));
  const ry = rx * 0.72;
  return Array.from({ length: n }, (_, k) => {
    const theta = Math.PI / 2 + (TAU * (k + 1)) / n;
    return [rx * Math.cos(theta), ry * Math.sin(theta), 0] as Vec3;
  });
}

export interface Topology {
  readonly agents: readonly AgentSpec[];
  readonly colors: readonly RGB[];
  readonly centers: readonly Vec3[];
  readonly points: readonly MapPoint[];
  readonly byAgent: readonly (readonly MapPoint[])[];
  readonly edges: readonly MapEdge[];
  readonly roots: readonly MapPoint[];
  readonly hubs: readonly (readonly MapPoint[])[];
  readonly titles: readonly Inspectable[];
  readonly core: CoreRef;
  readonly shared: readonly Vec3[];
  readonly shellEdges: readonly (readonly [number, number])[];
  readonly dust: readonly Vec3[];
  readonly agentSize: number;
}

/** Construye la topología estable. Misma semilla y mismos agentes ⇒ misma topología (MAP-02, MAP-03). */
export function buildTopology(agents: readonly AgentSpec[], seed: number = MAP_DEFAULTS.seed): Topology {
  const random = lcg(seed);
  const points: MapPoint[] = [];
  const byAgent: MapPoint[][] = [];
  const edges: MapEdge[] = [];
  const roots: MapPoint[] = [];
  const hubs: MapPoint[][] = [];
  const titles: Inspectable[] = [];
  const edge = (a: MapPoint, b: MapPoint, strength = 1) =>
    edges.push({ a, b, strength, seed: random(), phase: random() });

  agents.forEach((agent, g) => {
    const own: MapPoint[] = [];
    const side = g % 2 === 0 ? -1 : 1;
    const flipY = g % 2 === 0 ? 1 : -1;
    const roles = ROLE_SETS[g % ROLE_SETS.length] ?? [];
    const point = (
      x: number,
      y: number,
      z: number,
      kind: PointKind,
      title = '',
      info = '',
      parentHub: MapPoint | null = null,
    ) => {
      const local = own.length;
      const p: MapPoint = {
        agent: g,
        kind,
        x,
        y,
        z,
        title,
        info,
        phase: random() * TAU,
        r: kind === 'root' ? 4.3 : kind === 'hub' ? 2.7 : 0.75 + random() * 1.25,
        local,
        parentHub,
        layer: local % 5 >= 3 ? 1 : 0,
        orbitSize: 0,
        orbitRate: 0,
        tangent: [1, 0, 0],
        bitangent: [0, 1, 0],
        anchor: [0, 0, 0],
        entryDelay: 0,
        mix: 0,
        sx: 0,
        sy: 0,
        depth: 0,
        f: 1,
        tailX: null,
        tailY: null,
      };
      own.push(p);
      points.push(p);
      if (title) titles.push(p);
      return p;
    };
    const root = point(0, 0, 0, 'root', agent.name, t('mapa.red.info', { agente: agent.name }));
    roots.push(root);
    const hubList: MapPoint[] = [];
    HUB_ANCHORS.forEach(([ax, ay, az], h) => {
      const role = roles[h];
      const title = role ? t(`mapa.rol.${role}`) : t('mapa.nodo');
      const info = role ? t(`mapa.rol.${role}.info`, { agente: agent.name }) : '';
      const hub = point(ax * side, ay * flipY, az, 'hub', title, info);
      hubList.push(hub);
      edge(root, hub, 1.65);
      const cluster: MapPoint[] = [hub];
      for (let i = 0; i < MAP_DEFAULTS.nodesPerHub; i++) {
        const t = random() * TAU;
        const v = random() * 2 - 1;
        const q = Math.sqrt(1 - v * v);
        const radial = Math.cbrt(random());
        const rx = 80 + 13 * Math.sin(h * 2);
        const p = point(
          hub.x + Math.cos(t) * q * radial * rx,
          hub.y + Math.sin(t) * q * radial * 48,
          hub.z + v * radial * 73,
          'node',
          '',
          '',
          hub,
        );
        const close = cluster
          .map((other) => ({ other, d: (other.x - p.x) ** 2 + (other.y - p.y) ** 2 + (other.z - p.z) ** 2 }))
          .sort((a, b) => a.d - b.d);
        const c0 = close[0];
        const c1 = close[1];
        if (c0) edge(p, c0.other, 1.1);
        if (i > 1 && c1) edge(p, c1.other, 0.72);
        if (i % 3 === 0) edge(p, hub, 0.84);
        cluster.push(p);
      }
    });
    hubList.forEach((p, i) => edge(p, hubList[(i + 1) % hubList.length] as MapPoint, 1.1));
    hubs.push(hubList);
    byAgent.push(own);
  });

  // Parámetros de órbita por nodo (MAP-03), en orden de red para que no dependan del subconjunto fusionado.
  for (const p of points) {
    const orbitSize = (p.kind === 'hub' ? 13 : 21) + 12 * random();
    const direction = Math.sin(p.phase) < 0 ? -1 : 1;
    Object.assign(p, { orbitSize, orbitRate: (direction * TAU) / (8 + 6 * random()) });
  }

  const core: CoreRef = {
    kind: 'core',
    title: t('mapa.nucleo.titulo'),
    info: t('mapa.nucleo.info'),
    sx: 0,
    sy: 0,
  };
  titles.push(core);
  const shared: Vec3[] = [];
  for (let i = 0; i < MAP_DEFAULTS.sharedPoints; i++) {
    const y = 1 - (2 * (i + 0.5)) / MAP_DEFAULTS.sharedPoints;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    shared.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const shellEdges: [number, number][] = [];
  shared.forEach((a, i) =>
    shared.forEach((b, j) => {
      if (i < j && (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < 0.26)
        shellEdges.push([i, j]);
    }),
  );
  const dust: Vec3[] = Array.from(
    { length: MAP_DEFAULTS.dust },
    () => [random(), random(), random()] as Vec3,
  );

  const topo: Topology = {
    agents,
    colors: agents.map((a, i) => colorFor(a.colorToken, i)),
    centers: layoutCenters(agents.length),
    points,
    byAgent,
    edges,
    roots,
    hubs,
    titles,
    core,
    shared,
    shellEdges,
    dust,
    agentSize: byAgent[0]?.length ?? 0,
  };
  // Planos de órbita: los de la esfera con todas las redes; fijos aunque cambie el subconjunto fusionado.
  const all = agents.map((_, i) => i);
  assignSphere(topo, all, true);
  return topo;
}

/**
 * Distribuye en la esfera los puntos del subconjunto, alternando identidades para que ninguna ocupe un hemisferio
 * (prototipo). Devuelve las aristas de la red fusionada entre vecinos de la esfera.
 */
export function assignSphere(topo: Topology, subset: readonly number[], setOrbitPlanes = false): FusedEdge[] {
  const n = topo.agentSize;
  if (n === 0 || subset.length === 0) return [];
  const members = subset.flatMap((g) => topo.byAgent[g] ?? []);
  const layerSizes = [0, 0];
  for (const p of members) layerSizes[p.layer] = (layerSizes[p.layer] ?? 0) + 1;
  const layers = [0, 0];
  for (let i = 0; i < n; i++) {
    for (const g of subset) {
      const p = topo.byAgent[g]?.[i];
      if (!p) continue;
      const slot = layers[p.layer] ?? 0;
      layers[p.layer] = slot + 1;
      const size = layerSizes[p.layer] ?? 1;
      const latitude = 1 - (2 * (slot + 0.5)) / size;
      const azimuth = slot * GOLDEN + p.layer * 0.7;
      const horizontal = Math.sqrt(Math.max(0, 1 - latitude * latitude));
      const cos = Math.cos(azimuth);
      const sin = Math.sin(azimuth);
      const radius = p.layer
        ? 55 + 80 * (0.5 + 0.5 * Math.sin(p.phase))
        : MAP_DEFAULTS.sphereRadius + 5 * Math.sin(p.phase);
      p.entryDelay = (0.52 * ((i * 53) % n)) / Math.max(1, n - 1);
      p.anchor = [radius * horizontal * cos, radius * latitude, radius * horizontal * sin];
      if (setOrbitPlanes) {
        p.tangent = [-sin, 0, cos];
        p.bitangent = [latitude * cos, -horizontal, latitude * sin];
      }
    }
  }
  const fused: FusedEdge[] = [];
  const linked = new Set<number>();
  const total = topo.points.length;
  for (const p of members) {
    const nearest = members
      .filter((q) => q !== p)
      .map((q) => ({
        q,
        d:
          (p.anchor[0] - q.anchor[0]) ** 2 +
          (p.anchor[1] - q.anchor[1]) ** 2 +
          (p.anchor[2] - q.anchor[2]) ** 2,
      }))
      .sort((a, b) => a.d - b.d);
    const neighbors = nearest.slice(0, 4).map((x) => x.q);
    const other = nearest.find((x) => x.q.agent !== p.agent);
    if (other) neighbors.push(other.q);
    if (p.layer) {
      const inner = nearest.find((x) => !x.q.layer);
      if (inner) neighbors.push(inner.q);
    }
    const pi = topo.points.indexOf(p);
    for (const q of neighbors) {
      const qi = topo.points.indexOf(q);
      const key = Math.min(pi, qi) * total + Math.max(pi, qi);
      if (!linked.has(key)) {
        linked.add(key);
        fused.push({ a: p, b: q, phase: p.phase + q.phase });
      }
    }
  }
  return fused;
}

/** Fases visuales que el mapa sigue a partir de los eventos reales (DESIGN_SYSTEM §8.1). */
export type VisualPhase = 'reposo' | 'independiente' | 'intercambio' | 'revision' | 'sintesis' | 'separacion';

/**
 * Línea temporal de la fusión (MAP-15). El valor depende del tiempo real y no de los cuadros dibujados, así que el
 * mapa suspendido (fuera de pantalla, oculto o en pausa) retoma el punto correcto. Durante la síntesis la mezcla
 * avanza en `durationMs` y la esfera espera lo que dure la fase; al cambiar de fase se separa desde el valor actual.
 */
export interface FusionTimeline {
  readonly target: 0 | 1;
  readonly from: number;
  readonly at: number;
  readonly durationMs: number;
}

export const IDLE_TIMELINE: FusionTimeline = { target: 0, from: 0, at: 0, durationMs: 0 };

export function fusionAt(tl: FusionTimeline, now: number): number {
  const progress = tl.durationMs > 0 ? Math.max(0, now - tl.at) / tl.durationMs : 1;
  return tl.target === 1 ? Math.min(1, tl.from + progress) : Math.max(0, tl.from - progress);
}

/** Cambia el objetivo conservando el valor actual. Con movimiento reducido (`durationMs` 0) salta al objetivo. */
export function retarget(tl: FusionTimeline, target: 0 | 1, now: number, durationMs: number): FusionTimeline {
  if (tl.target === target && (durationMs > 0 || fusionAt(tl, now) === target)) return tl;
  return { target, from: fusionAt(tl, now), at: now, durationMs };
}

export const smooth = (x: number): number => x * x * (3 - 2 * x);

export interface ViewState {
  yaw: number;
  pitch: number;
  zoom: number;
}

export const INITIAL_VIEW: ViewState = { yaw: 0, pitch: MAP_DEFAULTS.initialPitch, zoom: 1 };

export function clampZoom(z: number): number {
  return Math.max(MAP_DEFAULTS.zoomMin, Math.min(MAP_DEFAULTS.zoomMax, z));
}
export function clampPitch(p: number): number {
  return Math.max(-MAP_DEFAULTS.pitchLimit, Math.min(MAP_DEFAULTS.pitchLimit, p));
}

export interface Projection {
  readonly w: number;
  readonly h: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly cy: number;
  readonly sy: number;
  readonly cp: number;
  readonly sp: number;
}

/**
 * Escalas de la proyección. Con dos redes o menos son las del prototipo; con más se ajusta el anillo al panel con
 * escala uniforme. Durante la fusión se interpola hacia la escala de la esfera.
 */
export function makeProjection(
  w: number,
  h: number,
  view: ViewState,
  F: number,
  centers: readonly Vec3[],
): Projection {
  const sphereScale = Math.min(h / 404, w / 412);
  let restX: number;
  let restY: number;
  if (centers.length <= 2) {
    restX = w / 940;
    restY = Math.min(h / 432, Math.max(0.65, w / 670));
  } else {
    const extX = Math.max(...centers.map((c) => Math.abs(c[0]))) + 215;
    const extY = Math.max(...centers.map((c) => Math.abs(c[1]))) + 140;
    restX = restY = Math.min(w / (2 * extX), h / (2 * extY));
  }
  return {
    w,
    h,
    scaleX: ((1 - F) * restX + F * sphereScale) * view.zoom,
    scaleY: ((1 - F) * restY + F * sphereScale) * view.zoom,
    cy: Math.cos(view.yaw),
    sy: Math.sin(view.yaw),
    cp: Math.cos(view.pitch),
    sp: Math.sin(view.pitch),
  };
}

export function project(pr: Projection, x: number, y: number, z: number): [number, number, number, number] {
  const X = x * pr.cy + z * pr.sy;
  const Z = z * pr.cy - x * pr.sy;
  const Y = y * pr.cp - Z * pr.sp;
  const depth = Z * pr.cp + y * pr.sp;
  const f = 1030 / (1030 - depth);
  return [pr.w * 0.5 + X * pr.scaleX * f, pr.h * 0.48 + Y * pr.scaleY * f, depth, f];
}

/**
 * Posiciona todos los puntos para un instante. `fusion` es el progreso lineal; `participants` marca qué redes
 * migran a la esfera. `spinClock` y `orbitClock` son decorativos (MAP-13) y se congelan con movimiento reducido.
 */
export function positionPoints(
  topo: Topology,
  pr: Projection,
  fusion: number,
  participants: ReadonlySet<number>,
  spinClock: number,
  orbitClock: number,
): void {
  const spin = (spinClock * TAU) / MAP_DEFAULTS.localTurnSeconds;
  const cosSpin = Math.cos(spin);
  const sinSpin = Math.sin(spin);
  for (const p of topo.points) {
    const center = topo.centers[p.agent] ?? [0, 0, 0];
    const localX = p.x * cosSpin + p.z * sinSpin;
    const localZ = p.z * cosSpin - p.x * sinSpin;
    const phase = orbitClock * p.orbitRate + p.phase;
    const radius = p.kind === 'root' ? 0 : p.orbitSize;
    const u = radius * Math.cos(phase);
    const v = radius * Math.sin(phase);
    const mix = participants.has(p.agent) ? nodeMix(fusion, p.entryDelay) : 0;
    p.mix = mix;
    const arc = Math.sin(Math.PI * mix);
    const baseX = (1 - mix) * (center[0] + localX) + mix * p.anchor[0];
    const baseY = (1 - mix) * (center[1] + p.y) + mix * p.anchor[1] + arc * 32 * Math.sin(p.phase);
    const baseZ = (1 - mix) * (center[2] + localZ) + mix * p.anchor[2] + arc * 42 * Math.cos(p.phase);
    const [sx, sy, depth, f] = project(
      pr,
      baseX + u * p.tangent[0] + v * p.bitangent[0],
      baseY + u * p.tangent[1] + v * p.bitangent[1],
      baseZ + u * p.tangent[2] + v * p.bitangent[2],
    );
    p.sx = sx;
    p.sy = sy;
    p.depth = depth;
    p.f = f;
    if (p.kind === 'node' && p.r > 1.4) {
      const prev = phase - 0.38 * p.orbitRate * (1 - 0.65 * fusion);
      const pu = radius * Math.cos(prev);
      const pv = radius * Math.sin(prev);
      const [tx, ty] = project(
        pr,
        baseX + pu * p.tangent[0] + pv * p.bitangent[0],
        baseY + pu * p.tangent[1] + pv * p.bitangent[1],
        baseZ + pu * p.tangent[2] + pv * p.bitangent[2],
      );
      p.tailX = tx;
      p.tailY = ty;
    } else {
      p.tailX = null;
      p.tailY = null;
    }
  }
  const [cx, cy] = project(pr, 0, 0, 0);
  topo.core.sx = cx;
  topo.core.sy = cy;
}

/** Nodo inspeccionable más cercano a un punto de la pantalla (los nodos simples remiten a su hub). */
export function hitTest(topo: Topology, x: number, y: number, maxDistance = 13): Inspectable | null {
  let best: { p: Inspectable; d: number } | null = null;
  for (const p of [...topo.points, topo.core] as Inspectable[]) {
    const d = Math.hypot(p.sx - x, p.sy - y);
    if (!best || d < best.d) best = { p, d };
  }
  if (!best || best.d >= maxDistance) return null;
  const p = best.p;
  return p.kind === 'node' ? p.parentHub : p;
}

/** Siguiente elemento de la inspección por teclado (tecla N). */
export function nextInspectable(topo: Topology, current: Inspectable | null): Inspectable | null {
  if (topo.titles.length === 0) return null;
  const i = current ? topo.titles.indexOf(current) : -1;
  return topo.titles[(i + 1) % topo.titles.length] ?? null;
}
