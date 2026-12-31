// Plantillas declarativas de los seis modos y su registro validado (ARCHITECTURE §14.2; RF-MODE-001; RN-007).
// Una plantilla es un valor: pasos, primitivas, roles, participantes mínimos y límites. Ninguna fija un máximo
// de participantes. En M0 solo se ejecutan de forma simulada; la ejecución real llega en la entrega de cada modo.

export const MODES = ['automatico', 'manual', 'comparar', 'fusion', 'revision_cruzada', 'consejo'] as const;
export type Mode = (typeof MODES)[number];

export const PRIMITIVES = [
  'enrutamiento',
  'ejecucion_independiente',
  'intercambio',
  'revision_estructurada',
  'rondas_acotadas',
  'sintesis',
] as const;
export type Primitive = (typeof PRIMITIVES)[number];

export interface StepTemplate {
  readonly id: string;
  readonly primitive: Primitive;
  readonly dependsOn: readonly string[];
  readonly role?: string;
}

export interface ModeLimits {
  readonly maxRounds: number;
  readonly stepTimeoutMs: number;
  readonly maxDelegationDepth: number;
}

export interface ModeTemplate {
  readonly mode: Mode;
  readonly minParticipants: number;
  /** El modo necesita además un sintetizador (Fusión). */
  readonly requiresSynthesizer: boolean;
  readonly roles: readonly string[];
  readonly steps: readonly StepTemplate[];
  readonly limits: ModeLimits;
  readonly delivery: 'M1' | 'M2' | 'M3';
}

const LIMITS: ModeLimits = { maxRounds: 3, stepTimeoutMs: 15 * 60_000, maxDelegationDepth: 1 };

export const MODE_TEMPLATES: readonly ModeTemplate[] = [
  {
    mode: 'manual',
    minParticipants: 1,
    requiresSynthesizer: false,
    roles: ['autor'],
    steps: [{ id: 'ejecucion', primitive: 'ejecucion_independiente', dependsOn: [], role: 'autor' }],
    limits: LIMITS,
    delivery: 'M1',
  },
  {
    mode: 'automatico',
    minParticipants: 1,
    requiresSynthesizer: false,
    roles: ['autor'],
    steps: [
      { id: 'enrutamiento', primitive: 'enrutamiento', dependsOn: [] },
      { id: 'ejecucion', primitive: 'ejecucion_independiente', dependsOn: ['enrutamiento'], role: 'autor' },
    ],
    limits: LIMITS,
    delivery: 'M3',
  },
  {
    mode: 'comparar',
    minParticipants: 2,
    requiresSynthesizer: false,
    roles: ['participante'],
    steps: [
      { id: 'independiente', primitive: 'ejecucion_independiente', dependsOn: [], role: 'participante' },
    ],
    limits: LIMITS,
    delivery: 'M2',
  },
  {
    mode: 'fusion',
    minParticipants: 2,
    requiresSynthesizer: true,
    roles: ['participante', 'sintetizador'],
    steps: [
      { id: 'independiente', primitive: 'ejecucion_independiente', dependsOn: [], role: 'participante' },
      { id: 'intercambio', primitive: 'intercambio', dependsOn: ['independiente'] },
      { id: 'rondas', primitive: 'rondas_acotadas', dependsOn: ['intercambio'] },
      { id: 'sintesis', primitive: 'sintesis', dependsOn: ['rondas'], role: 'sintetizador' },
    ],
    limits: LIMITS,
    delivery: 'M2',
  },
  {
    mode: 'revision_cruzada',
    minParticipants: 2,
    requiresSynthesizer: false,
    roles: ['autor', 'revisor'],
    steps: [
      { id: 'autor', primitive: 'ejecucion_independiente', dependsOn: [], role: 'autor' },
      { id: 'revision', primitive: 'revision_estructurada', dependsOn: ['autor'], role: 'revisor' },
      { id: 'ciclos', primitive: 'rondas_acotadas', dependsOn: ['revision'] },
    ],
    limits: LIMITS,
    delivery: 'M3',
  },
  {
    mode: 'consejo',
    minParticipants: 2,
    requiresSynthesizer: false,
    roles: ['posicion', 'moderador'],
    steps: [
      { id: 'independiente', primitive: 'ejecucion_independiente', dependsOn: [], role: 'posicion' },
      { id: 'intercambio', primitive: 'intercambio', dependsOn: ['independiente'] },
      { id: 'revision', primitive: 'revision_estructurada', dependsOn: ['intercambio'] },
      { id: 'rondas', primitive: 'rondas_acotadas', dependsOn: ['revision'] },
      { id: 'sintesis', primitive: 'sintesis', dependsOn: ['rondas'], role: 'moderador' },
    ],
    limits: LIMITS,
    delivery: 'M3',
  },
];

export type TemplateProblem =
  | 'modo_desconocido'
  | 'sin_pasos'
  | 'paso_duplicado'
  | 'primitiva_desconocida'
  | 'dependencia_inexistente'
  | 'ciclo'
  | 'limites_invalidos'
  | 'minimo_invalido';

/** Validación de una plantilla al registrarse: grafo sin ciclos, primitivas conocidas, límites y mínimos. */
export function validateTemplate(t: ModeTemplate): TemplateProblem[] {
  const out: TemplateProblem[] = [];
  if (!(MODES as readonly string[]).includes(t.mode)) out.push('modo_desconocido');
  if (t.steps.length === 0) out.push('sin_pasos');
  const ids = new Set<string>();
  for (const s of t.steps) {
    if (ids.has(s.id)) out.push('paso_duplicado');
    ids.add(s.id);
    if (!(PRIMITIVES as readonly string[]).includes(s.primitive)) out.push('primitiva_desconocida');
  }
  for (const s of t.steps) for (const d of s.dependsOn) if (!ids.has(d)) out.push('dependencia_inexistente');
  // Detección de ciclos por ordenación topológica (Kahn).
  const indegree = new Map(t.steps.map((s) => [s.id, s.dependsOn.filter((d) => ids.has(d)).length]));
  const queue = [...indegree].filter(([, n]) => n === 0).map(([id]) => id);
  let visited = 0;
  while (queue.length) {
    const id = queue.shift() as string;
    visited++;
    for (const s of t.steps)
      if (s.dependsOn.includes(id)) {
        const n = (indegree.get(s.id) ?? 0) - 1;
        indegree.set(s.id, n);
        if (n === 0) queue.push(s.id);
      }
  }
  if (visited !== t.steps.length) out.push('ciclo');
  const l = t.limits;
  if (!(l.maxRounds >= 1 && l.stepTimeoutMs > 0 && l.maxDelegationDepth >= 0)) out.push('limites_invalidos');
  if (!Number.isInteger(t.minParticipants) || t.minParticipants < 1) out.push('minimo_invalido');
  return [...new Set(out)];
}

export class ModeTemplateRegistry {
  readonly #templates = new Map<Mode, ModeTemplate>();

  constructor(templates: readonly ModeTemplate[] = MODE_TEMPLATES) {
    for (const t of templates) this.register(t);
  }

  register(t: ModeTemplate): void {
    const problems = validateTemplate(t);
    if (problems.length) throw new Error(`Plantilla de modo no válida (${t.mode}): ${problems.join(', ')}`);
    this.#templates.set(t.mode, t);
  }

  get(mode: Mode): ModeTemplate {
    const t = this.#templates.get(mode);
    if (!t) throw new Error(`Modo sin plantilla: ${mode}`);
    return t;
  }

  list(): ModeTemplate[] {
    return [...this.#templates.values()];
  }
}

export interface AgentCandidate {
  readonly id: string;
  readonly enabled: boolean;
  readonly simulated: boolean;
}

export type ParticipantProblem =
  | 'participantes_insuficientes'
  | 'participante_duplicado'
  | 'participante_desconocido'
  | 'participante_deshabilitado'
  | 'sintetizador_requerido'
  | 'sintetizador_no_participa'
  | 'mezcla_simulado_real';

export interface ParticipantSelection {
  readonly participants: readonly string[];
  readonly synthesizer?: string;
}

/**
 * Validación de modo y participantes (RF-MODE-001). Sin máximo (RN-007). En M0 todos deben ser simulados
 * o todos reales; las ejecuciones simuladas nunca mezclan agentes reales (RN-021).
 */
export function validateParticipants(
  template: ModeTemplate,
  selection: ParticipantSelection,
  agents: readonly AgentCandidate[],
): ParticipantProblem[] {
  const out: ParticipantProblem[] = [];
  const byId = new Map(agents.map((a) => [a.id, a]));
  const ids = selection.participants;
  if (new Set(ids).size !== ids.length) out.push('participante_duplicado');
  if (new Set(ids).size < template.minParticipants) out.push('participantes_insuficientes');
  for (const id of ids) {
    const a = byId.get(id);
    if (!a) out.push('participante_desconocido');
    else if (!a.enabled) out.push('participante_deshabilitado');
  }
  const chosen = ids.map((id) => byId.get(id)).filter((a): a is AgentCandidate => a !== undefined);
  if (chosen.some((a) => a.simulated) && chosen.some((a) => !a.simulated)) out.push('mezcla_simulado_real');
  if (template.requiresSynthesizer) {
    if (!selection.synthesizer) out.push('sintetizador_requerido');
    else if (!ids.includes(selection.synthesizer)) out.push('sintetizador_no_participa');
  }
  return [...new Set(out)];
}
