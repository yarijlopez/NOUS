// Máquina de estados de la ejecución (REQUIREMENTS §13.1; ARCHITECTURE §14.3; RF-CORE-006; DP-17, AD-09).
// Tabla declarativa y función de transición pura: (estado, evento) → { nuevo estado, efectos } o un rechazo.
// No realiza E/S. Persistir la transición (y, desde M1, sus efectos en el outbox) es tarea del servicio.

export const RUN_STATES = [
  'borrador',
  'en_cola',
  'preparando_contexto',
  'en_ejecucion',
  'esperando_aprobacion',
  'aplicando_cambios',
  'cancelando',
  'interrumpida',
  'completada',
  'rechazada',
  'cancelada',
  'fallida',
] as const;
export type RunState = (typeof RUN_STATES)[number];

export const TERMINAL_STATES: readonly RunState[] = ['completada', 'rechazada', 'cancelada', 'fallida'];
export const ACTIVE_STATES: readonly RunState[] = [
  'preparando_contexto',
  'en_ejecucion',
  'esperando_aprobacion',
  'aplicando_cambios',
  'cancelando',
];
export const isTerminal = (s: RunState): boolean => TERMINAL_STATES.includes(s);
export const isActive = (s: RunState): boolean => ACTIVE_STATES.includes(s);

export type RunEventType =
  | 'enviar'
  | 'encolar'
  | 'recursos_disponibles'
  | 'contexto_listo'
  | 'decision_requerida'
  | 'fallo_no_recuperable'
  | 'accion_resuelta'
  | 'aprobar_cambios'
  | 'aprobar_sin_cambios'
  | 'rechazar_resultado'
  | 'aplicacion_verificada'
  | 'cancelar'
  | 'cancelacion_confirmada'
  | 'interrupcion_detectada'
  | 'reanudar'
  | 'restaurar_aprobacion'
  | 'cerrar';

/** Motivo por el que se pide una decisión a la usuaria (REQUIREMENTS §13.1, reglas 5 y 6). */
export type DecisionCause = 'resultado_listo' | 'accion_sensible' | 'presupuesto_duro' | 'autenticacion';

export type RunEvent =
  | { readonly type: Exclude<RunEventType, 'decision_requerida'> }
  | { readonly type: 'decision_requerida'; readonly cause: DecisionCause };

/** Descripción de un efecto: la función no los ejecuta. */
export type EffectSpec =
  | { readonly kind: 'preparar_contexto' }
  | { readonly kind: 'ejecutar_plan' }
  | { readonly kind: 'solicitar_aprobacion'; readonly cause: DecisionCause | 'restaurada' }
  | { readonly kind: 'propagar_cancelacion' }
  | { readonly kind: 'aplicar_cambios' }
  | { readonly kind: 'liberar_recursos' };

interface Transition {
  readonly from: RunState;
  readonly on: RunEventType;
  readonly to: RunState;
  readonly guard?: (event: RunEvent) => boolean;
  readonly effects?: (event: RunEvent) => readonly EffectSpec[];
}

const decisionFrom = (allowed: readonly DecisionCause[]) => (e: RunEvent) =>
  e.type === 'decision_requerida' && allowed.includes(e.cause);
const askApproval = (e: RunEvent): readonly EffectSpec[] =>
  e.type === 'decision_requerida' ? [{ kind: 'solicitar_aprobacion', cause: e.cause }] : [];
const release: readonly EffectSpec[] = [{ kind: 'liberar_recursos' }];

/** La tabla es la de REQUIREMENTS §13.1, sin añadidos. */
export const TRANSITIONS: readonly Transition[] = [
  { from: 'borrador', on: 'encolar', to: 'en_cola' },
  {
    from: 'borrador',
    on: 'enviar',
    to: 'preparando_contexto',
    effects: () => [{ kind: 'preparar_contexto' }],
  },
  {
    from: 'en_cola',
    on: 'recursos_disponibles',
    to: 'preparando_contexto',
    effects: () => [{ kind: 'preparar_contexto' }],
  },
  {
    from: 'preparando_contexto',
    on: 'contexto_listo',
    to: 'en_ejecucion',
    effects: () => [{ kind: 'ejecutar_plan' }],
  },
  {
    from: 'preparando_contexto',
    on: 'decision_requerida',
    to: 'esperando_aprobacion',
    guard: decisionFrom(['autenticacion', 'presupuesto_duro']),
    effects: askApproval,
  },
  { from: 'preparando_contexto', on: 'fallo_no_recuperable', to: 'fallida', effects: () => release },
  {
    from: 'en_ejecucion',
    on: 'decision_requerida',
    to: 'esperando_aprobacion',
    guard: decisionFrom(['resultado_listo', 'accion_sensible', 'presupuesto_duro', 'autenticacion']),
    effects: askApproval,
  },
  { from: 'en_ejecucion', on: 'fallo_no_recuperable', to: 'fallida', effects: () => release },
  {
    from: 'esperando_aprobacion',
    on: 'accion_resuelta',
    to: 'en_ejecucion',
    effects: () => [{ kind: 'ejecutar_plan' }],
  },
  {
    from: 'esperando_aprobacion',
    on: 'aprobar_cambios',
    to: 'aplicando_cambios',
    effects: () => [{ kind: 'aplicar_cambios' }],
  },
  { from: 'esperando_aprobacion', on: 'aprobar_sin_cambios', to: 'completada', effects: () => release },
  { from: 'esperando_aprobacion', on: 'rechazar_resultado', to: 'rechazada', effects: () => release },
  { from: 'aplicando_cambios', on: 'aplicacion_verificada', to: 'completada', effects: () => release },
  { from: 'aplicando_cambios', on: 'fallo_no_recuperable', to: 'fallida', effects: () => release },
  ...(['en_cola', 'preparando_contexto', 'en_ejecucion', 'esperando_aprobacion'] as const).map(
    (from): Transition => ({
      from,
      on: 'cancelar',
      to: 'cancelando',
      effects: () => [{ kind: 'propagar_cancelacion' }],
    }),
  ),
  { from: 'cancelando', on: 'cancelacion_confirmada', to: 'cancelada', effects: () => release },
  ...ACTIVE_STATES.map((from): Transition => ({ from, on: 'interrupcion_detectada', to: 'interrumpida' })),
  {
    from: 'interrumpida',
    on: 'reanudar',
    to: 'preparando_contexto',
    effects: () => [{ kind: 'preparar_contexto' }],
  },
  {
    from: 'interrumpida',
    on: 'restaurar_aprobacion',
    to: 'esperando_aprobacion',
    effects: () => [{ kind: 'solicitar_aprobacion', cause: 'restaurada' }],
  },
  { from: 'interrumpida', on: 'cerrar', to: 'cancelada', effects: () => release },
];

export type RejectionReason =
  'estado_terminal' | 'aplicando_cambios_no_cancelable' | 'transicion_no_definida' | 'guarda_rechazada';

export type TransitionResult =
  | {
      readonly ok: true;
      readonly from: RunState;
      readonly to: RunState;
      readonly effects: readonly EffectSpec[];
    }
  | { readonly ok: false; readonly from: RunState; readonly reason: RejectionReason };

export function transition(state: RunState, event: RunEvent): TransitionResult {
  if (isTerminal(state)) return { ok: false, from: state, reason: 'estado_terminal' };
  const candidates = TRANSITIONS.filter((t) => t.from === state && t.on === event.type);
  if (candidates.length === 0) {
    // Regla 3: desde aplicando_cambios no se cancela; la cancelación surte efecto al terminar o fallar esa fase.
    if (state === 'aplicando_cambios' && event.type === 'cancelar')
      return { ok: false, from: state, reason: 'aplicando_cambios_no_cancelable' };
    return { ok: false, from: state, reason: 'transicion_no_definida' };
  }
  const t = candidates.find((c) => !c.guard || c.guard(event));
  if (!t) return { ok: false, from: state, reason: 'guarda_rechazada' };
  return { ok: true, from: state, to: t.to, effects: t.effects ? t.effects(event) : [] };
}

/** Eventos válidos en un estado (la interfaz solo ofrece acciones posibles). */
export function allowedEvents(state: RunState): RunEventType[] {
  if (isTerminal(state)) return [];
  return [...new Set(TRANSITIONS.filter((t) => t.from === state).map((t) => t.on))];
}

export const isRunState = (value: string): value is RunState =>
  (RUN_STATES as readonly string[]).includes(value);
